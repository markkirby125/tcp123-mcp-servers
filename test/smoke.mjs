// Offline smoke test: stubs fetch with fixtures, then drives the Worker
// through MCP initialize, tools/list and every tool, plus the pages.
// Run: npm run build && npm test

import assert from 'node:assert/strict';

const dns = {
  'example.co.uk|A': { Status: 0, AD: false, Answer: [{ type: 1, data: '93.184.216.34' }] },
  'example.co.uk|AAAA': { Status: 0, Answer: [] },
  'example.co.uk|CAA': { Status: 0, Answer: [{ type: 257, data: '\\# 19 00 05 69 73 73 75 65 6c 65 74 73 65 6e 63 72 79 70 74' }] },
  'blog.example.co.uk|CNAME': { Status: 0, Answer: [{ type: 5, data: 'old-blog.herokuapp.com.' }] },
  'old-blog.herokuapp.com|A': { Status: 3 },
  'old-blog.herokuapp.com|AAAA': { Status: 3 },
  'contoso.co.uk|MX': { Status: 0, Answer: [{ type: 15, data: '0 contoso-co-uk.mail.protection.outlook.com.' }] },
  'contoso.co.uk|TXT': { Status: 0, Answer: [{ type: 16, data: '"v=spf1 include:spf.protection.outlook.com -all"' }, { type: 16, data: '"MS=ms12345678"' }] },
  'autodiscover.contoso.co.uk|CNAME': { Status: 0, Answer: [{ type: 5, data: 'autodiscover.outlook.com.' }] },
  'selector1._domainkey.contoso.co.uk|CNAME': { Status: 0, Answer: [{ type: 5, data: 'selector1-contoso-co-uk._domainkey.contoso.onmicrosoft.com.' }] },
  '_dmarc.contoso.co.uk|TXT': { Status: 0, Answer: [{ type: 16, data: '"v=DMARC1; p=none"' }] },
};

const TENANT = '11111111-2222-3333-4444-555555555555';

function page(status, headers, body = '') {
  return new Response(body, { status, headers });
}

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url);
  if (url.hostname === 'cloudflare-dns.com') {
    const key = `${url.searchParams.get('name')}|${url.searchParams.get('type')}`;
    return Response.json(dns[key] || { Status: 0, Answer: [] });
  }
  if (url.hostname === 'login.microsoftonline.com') {
    if (url.pathname.startsWith('/contoso.co.uk/')) {
      return Response.json({ issuer: `https://login.microsoftonline.com/${TENANT}/v2.0`, token_endpoint: `https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`, authorization_endpoint: 'x', jwks_uri: 'y', tenant_region_scope: 'EU', cloud_instance_name: 'microsoftonline.com' });
    }
    if (url.pathname === '/getuserrealm.srf') {
      return url.searchParams.get('login').endsWith('contoso.co.uk')
        ? Response.json({ NameSpaceType: 'Managed', FederationBrandName: 'Contoso Ltd' })
        : Response.json({ NameSpaceType: 'Unknown' });
    }
    return Response.json({ error: 'invalid_tenant' }, { status: 400 });
  }
  if (url.hostname === 'example.co.uk') {
    if (url.protocol === 'http:') return page(302, { location: 'https://example.co.uk/' });
    if (url.pathname === '/') return page(200, { server: 'nginx/1.18.0', 'x-powered-by': 'PHP/8.1', 'set-cookie': 'sess=abc; Path=/' }, '<html><head><meta name="robots" content="noindex"></head><body><img src="http://example.co.uk/a.png"></body></html>');
    if (url.pathname === '/robots.txt') return page(200, { 'content-type': 'text/plain' }, 'User-agent: *\nDisallow: /\n');
    return page(404, {});
  }
  if (url.hostname === 'tcp123.uk') return page(404, {}, 'main site 404');
  throw new Error(`unexpected fetch ${url}`);
};

const { default: worker } = await import('../dist/worker.js');
const env = {};

async function rpc(path, body) {
  const res = await worker.fetch(new Request(`https://tcp123.uk${path}`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify(body) }), env);
  return { status: res.status, body: res.status === 202 ? null : await res.json() };
}

// initialize + notifications
let r = await rpc('/mcp/go-live-check', { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
assert.equal(r.body.result.protocolVersion, '2025-06-18');
assert.equal(r.body.result.serverInfo.name, 'tcp123-go-live-check');
r = await rpc('/mcp/go-live-check', { jsonrpc: '2.0', method: 'notifications/initialized' });
assert.equal(r.status, 202);

r = await rpc('/mcp/go-live-check', { jsonrpc: '2.0', id: 2, method: 'tools/list' });
assert.deepEqual(r.body.result.tools.map((t) => t.name), ['check_go_live', 'check_security_headers', 'check_dns_hygiene', 'generate_security_headers']);

r = await rpc('/mcp/go-live-check', { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'check_go_live', arguments: { domain: 'https://Example.co.uk/path' } } });
const gl = r.body.result.structuredContent;
assert.equal(r.body.result.isError, false);
const ids = gl.findings.map((x) => x.id);
for (const id of ['hsts-missing', 'noindex', 'robots-block-all', 'mixed-content', 'http-temp-redirect', 'x-powered-by', 'server-version', 'cookie-sess', 'dangling-blog.example.co.uk', 'security-txt']) {
  assert.ok(ids.includes(id), `expected finding ${id}; got ${ids.join(', ')}`);
}
assert.equal(gl.fix.platform, 'nginx');
assert.deepEqual(gl.facts.caa, ['0 issue "letsencrypt"']);
console.log(r.body.result.content[0].text.split('\n').slice(0, 6).join('\n'), '\n...');

r = await rpc('/mcp/go-live-check', { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'generate_security_headers', arguments: { platform: 'vercel' } } });
assert.ok(JSON.parse(r.body.result.structuredContent.code).headers[0].headers.length >= 6);

r = await rpc('/mcp/go-live-check', { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'check_go_live', arguments: { domain: 'localhost' } } });
assert.equal(r.body.result.isError, true);
r = await rpc('/mcp/go-live-check', { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'check_go_live', arguments: { domain: '10.0.0.1' } } });
assert.equal(r.body.result.isError, true);
r = await rpc('/mcp/go-live-check', { jsonrpc: '2.0', id: 7, method: 'nope' });
assert.equal(r.body.error.code, -32601);

// M365
r = await rpc('/mcp/m365-tenant-lookup', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'lookup_tenant', arguments: { domain: 'contoso.co.uk' } } });
let t = r.body.result.structuredContent;
assert.equal(t.tenantId, TENANT);
assert.equal(t.signIn, 'managed');
assert.equal(t.organisationName, 'Contoso Ltd');
r = await rpc('/mcp/m365-tenant-lookup', { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'lookup_tenant', arguments: { domain: 'example.co.uk' } } });
assert.equal(r.body.result.structuredContent.onMicrosoft365, false);
r = await rpc('/mcp/m365-tenant-lookup', { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'check_m365_dns', arguments: { domain: 'contoso.co.uk' } } });
t = r.body.result.structuredContent;
assert.equal(t.mailProvider, 'Microsoft 365');
const st = Object.fromEntries(t.checks.map((c) => [c.name, c.status]));
assert.equal(st.MX, 'ok'); assert.equal(st.SPF, 'ok'); assert.equal(st.Autodiscover, 'ok');
assert.equal(st['DKIM (selector1 / selector2)'], 'missing'); assert.equal(st.DMARC, 'warning');
console.log(r.body.result.content[0].text.split('\n').slice(0, 5).join('\n'), '\n...');
r = await rpc('/mcp/m365-tenant-lookup', { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'get_entra_app_config', arguments: { domain: 'contoso.co.uk', language: 'python' } } });
assert.ok(r.body.result.content[0].text.includes(`authority="https://login.microsoftonline.com/${TENANT}"`));
r = await rpc('/mcp/m365-tenant-lookup', { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'get_entra_app_config', arguments: { domain: 'example.co.uk' } } });
assert.ok(r.body.result.content[0].text.includes('not linked'));

// batch
r = await rpc('/mcp/m365-tenant-lookup', [{ jsonrpc: '2.0', id: 1, method: 'ping' }, { jsonrpc: '2.0', method: 'notifications/initialized' }]);
assert.equal(r.body.length, 1);

// GET on MCP endpoint, pages, redirects, passthrough
let res = await worker.fetch(new Request('https://tcp123.uk/mcp/go-live-check'), env);
assert.equal(res.status, 405);
const EXPECTED_PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=()';
const EXPECTED_CSP = "default-src 'self'; script-src 'self' https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.google-analytics.com https://*.googletagmanager.com; font-src 'self'; connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com; base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'self'; upgrade-insecure-requests; report-uri /api/csp-report; report-to csp-endpoint";
for (const p of ['/tools/', '/tools/go-live-check/', '/tools/m365-tenant-lookup/']) {
  res = await worker.fetch(new Request(`https://tcp123.uk${p}`), env);
  assert.equal(res.status, 200, p);
  assert.equal(res.headers.get('permissions-policy'), EXPECTED_PERMISSIONS_POLICY, `${p} permissions-policy`);
  assert.equal(res.headers.get('content-security-policy'), EXPECTED_CSP, `${p} csp`); assert.equal(res.headers.get('content-security-policy-report-only'), null, `${p} no report-only`);
  assert.equal(res.headers.get('reporting-endpoints'), 'csp-endpoint="https://tcp123.uk/api/csp-report"', `${p} reporting-endpoints`);
  const html = await res.text();
  assert.ok(html.includes('<h1'), p);
  const slug = p.split('/')[2];
  if (slug) {
    assert.ok(html.includes(`<a href="https://glama.ai/mcp/connectors/uk.tcp123/${slug}">Try it on Glama</a>`), `${p} glama link`);
    assert.ok(JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'].some((n) => n.sameAs?.includes(`https://glama.ai/mcp/connectors/uk.tcp123/${slug}`)), `${p} glama sameAs`);
    if (slug === 'm365-tenant-lookup') {
      assert.ok(html.includes('<a href="https://mcpservers.org/servers/tcp123-uk-tools-m365-tenant-lookup">mcpservers.org</a>'), `${p} mcpservers.org link`);
      assert.ok(JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'].some((n) => n.sameAs?.includes('https://mcpservers.org/servers/tcp123-uk-tools-m365-tenant-lookup')), `${p} mcpservers.org sameAs`);
    }
  }
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.ok(ld['@graph'].length >= 2);
  for (const bad of ['guarantee', 'SMEs', 'SMBs', 'Cyber Essentials', '24/7', 'over 25 years', 'over 20 years']) assert.ok(!html.includes(bad), `${p} contains banned wording "${bad}"`);
}
res = await worker.fetch(new Request('https://tcp123.uk/tools/go-live-check'), env);
assert.equal(res.status, 301);
assert.equal(res.headers.get('location'), 'https://tcp123.uk/tools/go-live-check/');
res = await worker.fetch(new Request('https://tcp123.uk/tools'), env);
assert.equal(res.headers.get('location'), 'https://tcp123.uk/tools/');
res = await worker.fetch(new Request('https://tcp123.uk/tools/nothing-here/'), env);
assert.equal(res.status, 404);
res = await worker.fetch(new Request('https://tcp123.uk/tools/tools.css'), env);
assert.equal(res.headers.get('content-type'), 'text/css; charset=utf-8');

console.log('\nAll smoke tests passed.');

// robots.txt parsing: named-bot blocks must not count as blocking everyone
const { robotsBlocksAll } = await import('../src/go-live.js');
assert.equal(robotsBlocksAll('User-agent: *\nAllow: /\n\nUser-agent: CCBot\nDisallow: /\n'), false);
assert.equal(robotsBlocksAll('User-agent: *\nDisallow: /private\n'), false);
assert.equal(robotsBlocksAll('User-agent: Googlebot\nUser-agent: *\nDisallow: /\n'), true);
assert.equal(robotsBlocksAll('# staging\nUser-agent: *\nDisallow: /\n'), true);
console.log('robots.txt parser tests passed.');

// Markdown mirrors for AI crawlers
for (const p of ['/tools/', '/tools/go-live-check/', '/tools/m365-tenant-lookup/']) {
  let m = await worker.fetch(new Request(`https://tcp123.uk${p}index.md`), env);
  assert.equal(m.status, 200, p);
  assert.ok(m.headers.get('content-type').startsWith('text/markdown'));
  const md = await m.text();
  assert.ok(md.startsWith('# '), p);
  assert.ok(md.includes('github.com/markkirby125/tcp123-mcp-servers'), p);
  if (p.split('/')[2]) assert.ok(md.includes(`- Glama connector: https://glama.ai/mcp/connectors/uk.tcp123/${p.split('/')[2]}\n`), `${p} markdown glama line`);
  if (p === '/tools/m365-tenant-lookup/') assert.ok(md.includes('- mcpservers.org listing: https://mcpservers.org/servers/tcp123-uk-tools-m365-tenant-lookup\n'), `${p} markdown mcpservers.org line`);
  assert.ok(!/<[a-z]+[ >]/.test(md.replace(/<application[^>]*>/g, '')), `${p} markdown contains HTML`);
  m = await worker.fetch(new Request(`https://tcp123.uk${p}`, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; GPTBot/1.2)' } }), env);
  assert.ok(m.headers.get('content-type').startsWith('text/markdown'), `${p} GPTBot gets markdown`);
  m = await worker.fetch(new Request(`https://tcp123.uk${p}`), env);
  assert.ok(m.headers.get('link').includes('rel="alternate"; type="text/markdown"'));
  assert.equal(m.headers.get('vary'), 'Accept, User-Agent');
  const html = await m.text();
  assert.ok(html.includes('type="text/markdown"'));
}
console.log('Markdown mirror tests passed.');
