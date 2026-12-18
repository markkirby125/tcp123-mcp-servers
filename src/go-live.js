// Go-Live Check: the security and launch checks a site should pass before
// (and after) it goes live. Read-only: it makes ordinary GET requests and
// public DNS lookups, the same as a visitor's browser would.

import { normaliseDomain, safeResolve, RCODE } from './dns.js';
import { recommendedHeaders, snippetFor, detectPlatform, PLATFORMS } from './header-snippets.js';

const UA = 'TCP123-GoLiveCheck/1.0 (+https://tcp123.uk/tools/go-live-check/)';
const PAGE_URL = 'https://tcp123.uk/tools/go-live-check/';
const PENALTY = { high: 15, medium: 8, low: 3, info: 0 };
const MAX_BODY = 400_000;
const SELF_ZONE = /(^|\.)tcp123\.uk$/;
const SUBDOMAINS = ['www', 'blog', 'shop', 'app', 'dev', 'staging', 'test', 'docs', 'help', 'status', 'cdn', 'mail'];

// ---------- HTTP helpers ----------

async function get(url, { timeoutMs = 8000, readBody = false } = {}) {
  const res = await fetch(url, {
    redirect: 'manual',
    headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml;q=0.9,text/plain;q=0.8' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  let body = '';
  if (readBody && res.body) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    try {
      while (body.length < MAX_BODY) {
        const { done, value } = await reader.read();
        if (done) break;
        body += decoder.decode(value, { stream: true });
      }
    } finally {
      reader.cancel().catch(() => {});
    }
  } else if (res.body) {
    res.body.cancel().catch(() => {});
  }
  return { status: res.status, headers: res.headers, location: res.headers.get('location'), body };
}

// Follow up to 5 redirects by hand so the chain can be reported.
async function follow(url, opts = {}) {
  const chain = [];
  let current = url;
  for (let i = 0; i < 6; i += 1) {
    const r = await get(current, opts);
    chain.push({ url: current, status: r.status });
    if (r.status >= 300 && r.status < 400 && r.location) {
      current = new URL(r.location, current).toString();
      continue;
    }
    return { ...r, finalUrl: current, chain };
  }
  throw new Error(`Too many redirects starting at ${url}`);
}

function errText(err) {
  const msg = String(err && (err.message || err));
  if (/timed? ?out|aborted/i.test(msg)) return 'the request timed out';
  return msg.replace(/^Error: ?/, '');
}

// ---------- header analysis (shared with check_security_headers) ----------

export function analyseHeaders(headers) {
  const findings = [];
  const h = (n) => headers.get(n);

  const hsts = h('strict-transport-security');
  if (!hsts) {
    findings.push(f('hsts-missing', 'high', 'No HSTS header', 'Browsers can still be tricked into loading the site over plain HTTP on a first visit.', 'Strict-Transport-Security'));
  } else {
    const age = Number((hsts.match(/max-age\s*=\s*"?(\d+)/i) || [])[1] || 0);
    if (age < 15_552_000) findings.push(f('hsts-short', 'medium', `HSTS max-age is short (${age} seconds)`, 'Use at least 6 months (15552000); a year (31536000) is the usual choice.', 'Strict-Transport-Security'));
    if (!/includesubdomains/i.test(hsts)) findings.push(f('hsts-subdomains', 'low', 'HSTS does not cover subdomains', 'Add includeSubDomains once every subdomain works over HTTPS.', 'Strict-Transport-Security'));
  }

  const csp = h('content-security-policy');
  const cspRo = h('content-security-policy-report-only');
  if (!csp && !cspRo) {
    findings.push(f('csp-missing', 'medium', 'No Content-Security-Policy', 'A CSP limits what an injected script can do. Start in Report-Only mode so nothing breaks, then enforce it.', 'Content-Security-Policy'));
  } else if (!csp && cspRo) {
    findings.push(f('csp-report-only', 'low', 'CSP is in Report-Only mode', 'Good first step. Switch to an enforced Content-Security-Policy once the reports are clean.', 'Content-Security-Policy'));
  } else if (/script-src[^;]*'unsafe-inline'/i.test(csp) && !/'nonce-|'sha(256|384|512)-|'strict-dynamic'/i.test(csp)) {
    findings.push(f('csp-unsafe-inline', 'low', "CSP allows 'unsafe-inline' scripts", 'This removes most of the protection against injected scripts. Use nonces or hashes instead.', 'Content-Security-Policy'));
  }

  if ((h('x-content-type-options') || '').toLowerCase() !== 'nosniff') {
    findings.push(f('nosniff-missing', 'medium', 'X-Content-Type-Options: nosniff is missing', 'Stops browsers guessing a file type and running an upload as a script.', 'X-Content-Type-Options'));
  }

  const xfo = h('x-frame-options');
  const frameAncestors = /frame-ancestors/i.test(csp || '');
  if (!xfo && !frameAncestors) {
    findings.push(f('clickjacking', 'medium', 'The site can be framed by any other site', "Without X-Frame-Options or CSP frame-ancestors, a page can be loaded invisibly inside another site (clickjacking).", 'X-Frame-Options'));
  }

  if (!h('referrer-policy')) {
    findings.push(f('referrer-policy', 'low', 'No Referrer-Policy header', 'Browsers default to strict-origin-when-cross-origin, but setting it states your intent and covers older browsers.', 'Referrer-Policy'));
  }
  if (!h('permissions-policy')) {
    findings.push(f('permissions-policy', 'low', 'No Permissions-Policy header', 'Turn off browser features the site does not use (camera, microphone, location).', 'Permissions-Policy'));
  }

  const server = h('server') || '';
  if (/\d/.test(server) && !/cloudflare/i.test(server)) {
    findings.push(f('server-version', 'low', `Server header reveals a version (${server})`, 'Version numbers help attackers match known vulnerabilities. Hide them in the web server settings.'));
  }
  const powered = h('x-powered-by');
  if (powered) {
    findings.push(f('x-powered-by', 'low', `X-Powered-By header reveals ${powered}`, 'Remove it; it tells attackers what software and version you run.'));
  }

  const cookies = typeof headers.getSetCookie === 'function' ? headers.getSetCookie() : (h('set-cookie') ? [h('set-cookie')] : []);
  for (const c of cookies) {
    const name = c.split('=')[0].trim();
    const missing = [];
    if (!/;\s*secure/i.test(c)) missing.push('Secure');
    if (!/;\s*httponly/i.test(c)) missing.push('HttpOnly');
    if (!/;\s*samesite/i.test(c)) missing.push('SameSite');
    if (missing.length) {
      findings.push(f(`cookie-${name}`, missing.includes('Secure') ? 'medium' : 'low', `Cookie "${name}" is missing ${missing.join(', ')}`, 'Session cookies should be Secure and HttpOnly with SameSite=Lax or Strict. Leave HttpOnly off only for cookies your own JavaScript must read.'));
    }
  }
  return findings;
}

function f(id, severity, title, detail, header) {
  return header ? { id, severity, title, detail, header } : { id, severity, title, detail };
}

// ---------- DNS hygiene ----------

export async function dnsHygiene(domain) {
  const findings = [];
  const facts = {};
  const [a, aaaa, caa, ds] = await Promise.all([
    safeResolve(domain, 'A'), safeResolve(domain, 'AAAA'), safeResolve(domain, 'CAA'), safeResolve(domain, 'DS'),
  ]);

  facts.ipv4 = a.answers;
  facts.ipv6 = aaaa.answers;
  facts.dnssec = a.ad ? 'validated' : (ds.answers.length ? 'DS record present but answers not validated' : 'not enabled');
  if (a.status === RCODE.NXDOMAIN) {
    findings.push(f('nxdomain', 'high', `${domain} does not exist in DNS`, 'Check the spelling, or that the domain is registered and its nameservers are set.'));
    return { findings, facts };
  }
  if (!aaaa.answers.length) {
    findings.push(f('no-ipv6', 'info', 'No IPv6 (AAAA) address', 'Not a fault. Most UK mobile networks reach IPv4 sites without trouble, but IPv6 is easy to add on most modern hosts.'));
  }
  if (!a.ad) {
    findings.push(f('dnssec', 'low', 'DNSSEC is not enabled', 'DNSSEC stops DNS answers being forged. Most registrars and Cloudflare can switch it on in a few clicks.'));
  }

  // CAA applies from the closest name upwards, so check the parent too.
  let caaRecords = caa.answers;
  let caaAt = domain;
  if (!caaRecords.length && domain.split('.').length > 2) {
    const parent = domain.split('.').slice(1).join('.');
    const p = await safeResolve(parent, 'CAA');
    if (p.answers.length) { caaRecords = p.answers; caaAt = parent; }
  }
  facts.caa = caaRecords.map((r) => `${r.flags} ${r.tag} "${r.value}"`);
  if (!caaRecords.length) {
    findings.push(f('caa-missing', 'low', 'No CAA record', `CAA lists which certificate authorities may issue certificates for ${domain}. Example: ${domain}. CAA 0 issue "letsencrypt.org" (add one line per authority your host uses).`));
  } else {
    facts.caaAt = caaAt;
  }

  // Dangling CNAMEs: a common subdomain pointing at a name that no longer exists
  // can be claimed by someone else (subdomain takeover).
  const base = domain.startsWith('www.') ? domain.slice(4) : domain;
  const checks = await Promise.all(SUBDOMAINS.map(async (sub) => {
    const host = `${sub}.${base}`;
    const c = await safeResolve(host, 'CNAME');
    if (!c.answers.length) return null;
    const target = c.answers[c.answers.length - 1];
    const t = await safeResolve(target, 'A');
    const t6 = t.answers.length ? t : await safeResolve(target, 'AAAA');
    return { host, target, dangling: t.status === RCODE.NXDOMAIN && !t6.answers.length };
  }));
  facts.cnames = checks.filter(Boolean).map(({ host, target }) => ({ host, target }));
  for (const c of checks.filter((x) => x && x.dangling)) {
    findings.push(f(`dangling-${c.host}`, 'high', `${c.host} points at ${c.target}, which no longer exists`, 'Someone could register that name on the provider and serve content on your subdomain. Delete the CNAME record or point it at a live service.'));
  }
  return { findings, facts };
}

// ---------- the full go-live check ----------

export async function checkGoLive(input, { platform } = {}) {
  const domain = normaliseDomain(input);
  const findings = [];
  const facts = { domain };

  const [httpsRes, httpRes, dns, secTxt, robots] = await Promise.all([
    follow(`https://${domain}/`, { readBody: true }).catch((e) => ({ error: errText(e) })),
    get(`http://${domain}/`).catch((e) => ({ error: errText(e) })),
    dnsHygiene(domain),
    follow(`https://${domain}/.well-known/security.txt`, { readBody: true }).catch(() => null),
    follow(`https://${domain}/robots.txt`, { readBody: true }).catch(() => null),
  ]);

  findings.push(...dns.findings);
  Object.assign(facts, dns.facts);
  if (dns.findings.some((x) => x.id === 'nxdomain')) return finish(domain, findings, facts, platform);

  // HTTPS
  if (httpsRes.error) {
    findings.push(f('https-failed', 'high', 'The site does not load over HTTPS', `Fetching https://${domain}/ failed: ${httpsRes.error}. Check the certificate is valid and covers ${domain}.`));
  } else {
    facts.https = { status: httpsRes.status, finalUrl: httpsRes.finalUrl, redirects: httpsRes.chain.length - 1 };
    if (httpsRes.status >= 400) {
      findings.push(f('https-status', httpsRes.status >= 500 ? 'high' : 'medium', `The home page returns HTTP ${httpsRes.status}`, `https://${domain}/ ended at ${httpsRes.finalUrl} with status ${httpsRes.status}.`));
    }
    if (httpsRes.finalUrl.startsWith('http://')) {
      findings.push(f('https-downgrade', 'high', 'HTTPS redirects back to plain HTTP', `The redirect chain ends at ${httpsRes.finalUrl}.`));
    }
    if (httpsRes.chain.length > 3) {
      findings.push(f('redirect-chain', 'low', `Long redirect chain (${httpsRes.chain.length - 1} hops)`, 'Each hop slows the first visit. Redirect straight to the final address.'));
    }
    findings.push(...analyseHeaders(httpsRes.headers));
    facts.detectedPlatform = detectPlatform(httpsRes.headers);

    // Launch leftovers that stop a site being found.
    const xRobots = httpsRes.headers.get('x-robots-tag') || '';
    const metaNoindex = /<meta[^>]+name=["']?robots["']?[^>]*content=["'][^"']*noindex/i.test(httpsRes.body)
      || /<meta[^>]+content=["'][^"']*noindex[^"']*["'][^>]*name=["']?robots/i.test(httpsRes.body);
    if (/noindex/i.test(xRobots) || metaNoindex) {
      findings.push(f('noindex', 'high', 'The home page tells search engines not to index it', `Found ${/noindex/i.test(xRobots) ? 'an X-Robots-Tag: noindex header' : 'a robots noindex meta tag'}. This is often left over from a staging site. Remove it if the site is meant to appear in Google.`));
    }
    const mixed = [...httpsRes.body.matchAll(/<(script|link|img|iframe|source|video|audio)\b[^>]*\s(?:src|href)=["']http:\/\/[^"']+/gi)];
    if (mixed.length) {
      findings.push(f('mixed-content', mixed.some((m) => /script|iframe/i.test(m[1])) ? 'high' : 'medium', `${mixed.length} resource${mixed.length > 1 ? 's' : ''} loaded over plain HTTP`, `Browsers block or warn about these. First one: ${mixed[0][0].slice(0, 160)}`));
    }
  }

  // HTTP -> HTTPS redirect
  if (httpRes.error) {
    facts.http = { error: httpRes.error };
  } else if (SELF_ZONE.test(domain) && httpRes.status === 200) {
    // Requests from this Worker to its own zone skip that zone's edge redirects, so this cannot be judged from here.
    facts.http = { status: httpRes.status, note: 'not checked: same Cloudflare zone as this tool' };
  } else {
    facts.http = { status: httpRes.status, location: httpRes.location };
    const goesSecure = httpRes.status >= 300 && httpRes.status < 400 && /^https:\/\//i.test(httpRes.location || '');
    if (!goesSecure) {
      findings.push(f('http-no-redirect', 'high', 'Plain HTTP does not redirect to HTTPS', `http://${domain}/ answered ${httpRes.status}${httpRes.location ? ` with a redirect to ${httpRes.location}` : ''}. Add a permanent (301 or 308) redirect to https://.`));
    } else if (httpRes.status === 302 || httpRes.status === 307) {
      findings.push(f('http-temp-redirect', 'low', 'The HTTP to HTTPS redirect is temporary', `It uses ${httpRes.status}. Use 301 or 308 so browsers and search engines remember it.`));
    }
  }

  // security.txt (RFC 9116)
  const sec = secTxt && secTxt.status === 200 && /^\s*contact\s*:/im.test(secTxt.body) ? secTxt : null;
  if (!sec) {
    findings.push(f('security-txt', 'low', 'No /.well-known/security.txt', 'A security.txt file (RFC 9116) tells people how to report a security problem to you. It needs a Contact: line and an Expires: date.'));
  } else {
    const exp = (sec.body.match(/^\s*expires\s*:\s*(\S+)/im) || [])[1];
    if (!exp) findings.push(f('security-txt-expires', 'low', 'security.txt has no Expires field', 'RFC 9116 requires an Expires: date, ideally under a year ahead.'));
    else if (Date.parse(exp) < Date.now()) findings.push(f('security-txt-expired', 'low', `security.txt expired on ${exp.slice(0, 10)}`, 'Update the Expires: date.'));
  }

  // robots.txt
  if (robots && robots.status === 200 && /text\/plain/i.test(robots.headers.get('content-type') || 'text/plain')) {
    if (robotsBlocksAll(robots.body)) findings.push(f('robots-block-all', 'high', 'robots.txt blocks the whole site', 'It contains "Disallow: /" for every crawler, usually left over from staging. Search engines will not crawl the site.'));
    if (!/^\s*sitemap\s*:/im.test(robots.body)) findings.push(f('robots-no-sitemap', 'info', 'robots.txt does not list a sitemap', 'Add a line such as Sitemap: https://' + domain + '/sitemap.xml'));
  } else {
    findings.push(f('robots-missing', 'info', 'No robots.txt', 'Not required, but a robots.txt with a Sitemap: line helps search engines find your pages.'));
  }

  return finish(domain, findings, facts, platform);
}

// True when the group for all crawlers (User-agent: *) disallows the whole site.
// Groups for named bots (for example AI training crawlers) are ignored.
export function robotsBlocksAll(body) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === 'user-agent') {
      if (!current || !lastWasAgent) { current = { agents: [], rules: [] }; groups.push(current); }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (current && (key === 'allow' || key === 'disallow')) current.rules.push({ key, value });
    }
  }
  return groups.filter((g) => g.agents.includes('*')).some((g) =>
    g.rules.some((r) => r.key === 'disallow' && r.value === '/') && !g.rules.some((r) => r.key === 'allow' && r.value === '/'));
}

function finish(domain, findings, facts, platform) {
  const score = Math.max(0, 100 - findings.reduce((s, x) => s + PENALTY[x.severity], 0));
  const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';
  const order = { high: 0, medium: 1, low: 2, info: 3 };
  findings.sort((x, y) => order[x.severity] - order[y.severity]);
  const usePlatform = platform || facts.detectedPlatform || null;
  const needsHeaders = findings.some((x) => x.header);
  const fix = needsHeaders && usePlatform ? { platform: usePlatform, ...snippetFor(usePlatform, recommendedHeaders()) } : null;
  return { domain, score, grade, findings, facts, fix, reportUrl: PAGE_URL };
}

export async function checkSecurityHeaders(input, { platform } = {}) {
  let url = String(input || '').trim();
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  let parsed;
  try { parsed = new URL(url); } catch { throw new Error(`"${input}" is not a valid URL.`); }
  const host = normaliseDomain(parsed.hostname);
  parsed.hostname = host;
  const res = await follow(parsed.toString());
  const findings = analyseHeaders(res.headers).sort((a, b) => ({ high: 0, medium: 1, low: 2, info: 3 })[a.severity] - ({ high: 0, medium: 1, low: 2, info: 3 })[b.severity]);
  const present = {};
  for (const name of ['strict-transport-security', 'content-security-policy', 'content-security-policy-report-only', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy', 'server', 'x-powered-by']) {
    const v = res.headers.get(name);
    if (v) present[name] = v;
  }
  const usePlatform = platform || detectPlatform(res.headers);
  const fix = findings.some((x) => x.header) && usePlatform ? { platform: usePlatform, ...snippetFor(usePlatform, recommendedHeaders()) } : null;
  return { url: res.finalUrl, status: res.status, headers: present, findings, fix, detectedPlatform: detectPlatform(res.headers), reportUrl: PAGE_URL };
}

export function generateHeaders({ platform, allow_framing: allowFraming = false, csp_mode: cspMode = 'report-only' } = {}) {
  const p = String(platform || '').toLowerCase();
  if (!PLATFORMS.includes(p)) throw new Error(`Unknown platform "${platform}". Use one of: ${PLATFORMS.join(', ')}.`);
  const headers = recommendedHeaders({ allowFraming, cspMode });
  return { platform: p, headers: Object.fromEntries(headers), ...snippetFor(p, headers), reportUrl: PAGE_URL };
}

// ---------- plain-text rendering for the MCP text content ----------

const ICON = { high: 'HIGH', medium: 'MEDIUM', low: 'LOW', info: 'INFO' };

export function renderGoLive(r) {
  const lines = [`Go-Live Check for ${r.domain}: ${r.score}/100 (grade ${r.grade})`, ''];
  const real = r.findings.filter((x) => x.severity !== 'info');
  if (!real.length) lines.push('No problems found. The site passes every check.');
  for (const x of r.findings) lines.push(`- [${ICON[x.severity]}] ${x.title}. ${x.detail}`);
  lines.push('', 'Facts:');
  if (r.facts.https) lines.push(`- HTTPS: status ${r.facts.https.status}, final URL ${r.facts.https.finalUrl}`);
  if (r.facts.http && !r.facts.http.error) lines.push(`- HTTP: status ${r.facts.http.status}${r.facts.http.location ? ` -> ${r.facts.http.location}` : ''}`);
  lines.push(`- DNSSEC: ${r.facts.dnssec}`);
  lines.push(`- CAA: ${r.facts.caa && r.facts.caa.length ? r.facts.caa.join('; ') : 'none'}`);
  if (r.facts.detectedPlatform) lines.push(`- Hosting looks like: ${r.facts.detectedPlatform}`);
  if (r.fix) {
    lines.push('', `Suggested headers for ${r.fix.platform} (${r.fix.file}):`, '```' + r.fix.language, r.fix.code, '```');
    if (r.fix.note) lines.push(r.fix.note);
    lines.push('The CSP starts in Report-Only mode so nothing breaks; tighten it to your own scripts and fonts, then enforce it.');
  } else if (r.findings.some((x) => x.header)) {
    lines.push('', 'Call generate_security_headers with your platform for ready-to-paste header config.');
  }
  lines.push('', `About this check: ${r.reportUrl}`);
  if (r.score < 75) lines.push('Want someone to fix and keep an eye on this? TCP123 IT Services (Ascot, UK) does this for small businesses: https://tcp123.uk/');
  return lines.join('\n');
}

export function renderHeaders(r) {
  const lines = [`Security headers for ${r.url} (HTTP ${r.status})`, ''];
  if (!r.findings.length) lines.push('All the recommended security headers are set.');
  for (const x of r.findings) lines.push(`- [${ICON[x.severity]}] ${x.title}. ${x.detail}`);
  lines.push('', 'Headers found:');
  for (const [k, v] of Object.entries(r.headers)) lines.push(`- ${k}: ${v}`);
  if (r.fix) lines.push('', `Suggested config for ${r.fix.platform} (${r.fix.file}):`, '```' + r.fix.language, r.fix.code, '```');
  lines.push('', `About this check: ${r.reportUrl}`);
  return lines.join('\n');
}

export function renderDns(domain, r) {
  const lines = [`DNS hygiene for ${domain}`, ''];
  if (!r.findings.length) lines.push('No problems found.');
  for (const x of r.findings) lines.push(`- [${ICON[x.severity]}] ${x.title}. ${x.detail}`);
  lines.push('', `- DNSSEC: ${r.facts.dnssec}`, `- CAA: ${r.facts.caa && r.facts.caa.length ? r.facts.caa.join('; ') : 'none'}`);
  lines.push(`- IPv4: ${(r.facts.ipv4 || []).join(', ') || 'none'}`, `- IPv6: ${(r.facts.ipv6 || []).join(', ') || 'none'}`);
  if (r.facts.cnames && r.facts.cnames.length) lines.push(`- CNAMEs checked: ${r.facts.cnames.map((c) => `${c.host} -> ${c.target}`).join('; ')}`);
  lines.push('', `Subdomains checked for dangling CNAMEs: ${SUBDOMAINS.join(', ')}. Others are not checked.`);
  lines.push(`About this check: ${PAGE_URL}`);
  return lines.join('\n');
}

export function renderSnippet(r) {
  return [`Recommended security headers for ${r.platform} (${r.file}):`, '```' + r.language, r.code, '```', r.note || '',
    'The CSP is a starting point. Add the domains your site loads scripts, fonts and images from, watch the Report-Only results, then switch to enforcing. HSTS with includeSubDomains only once every subdomain works over HTTPS.',
    `About this tool: ${r.reportUrl}`].filter(Boolean).join('\n');
}
