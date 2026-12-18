// Ready-to-paste security header configuration for common hosting platforms.

export const PLATFORMS = [
  'cloudflare', 'netlify', 'vercel', 'nginx', 'apache', 'caddy', 'nextjs', 'express', 'iis', 'github-pages',
];

export function recommendedHeaders({ allowFraming = false, cspMode = 'report-only' } = {}) {
  const frameAncestors = allowFraming ? "'self' https:" : "'self'";
  const csp = [
    "default-src 'self'",
    "img-src 'self' data: https:",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self'",
    "font-src 'self' data:",
    "connect-src 'self'",
    `frame-ancestors ${frameAncestors}`,
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
  const headers = [
    ['Strict-Transport-Security', 'max-age=31536000; includeSubDomains'],
    ['X-Content-Type-Options', 'nosniff'],
    ['Referrer-Policy', 'strict-origin-when-cross-origin'],
    ['Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()'],
    [cspMode === 'enforce' ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only', csp],
  ];
  if (!allowFraming) headers.splice(2, 0, ['X-Frame-Options', 'SAMEORIGIN']);
  return headers;
}

export function snippetFor(platform, headers) {
  const p = (platform || '').toLowerCase();
  const esc = (v) => v.replace(/"/g, '\\"');
  switch (p) {
    case 'cloudflare':
    case 'netlify':
      return {
        file: p === 'cloudflare' ? '_headers (in the static assets folder of a Worker or Pages project)' : '_headers (in the publish folder) or netlify.toml',
        language: 'text',
        code: `/*\n${headers.map(([k, v]) => `  ${k}: ${v}`).join('\n')}`,
        note: p === 'cloudflare'
          ? 'A _headers file applies to static assets only. For responses built in Worker code, set the same headers on the Response object. HSTS can also be switched on under SSL/TLS > Edge Certificates.'
          : undefined,
      };
    case 'vercel':
      return {
        file: 'vercel.json',
        language: 'json',
        code: JSON.stringify({ headers: [{ source: '/(.*)', headers: headers.map(([key, value]) => ({ key, value })) }] }, null, 2),
      };
    case 'nextjs':
      return {
        file: 'next.config.js',
        language: 'javascript',
        code: `const securityHeaders = ${JSON.stringify(headers.map(([key, value]) => ({ key, value })), null, 2)};\n\nmodule.exports = {\n  async headers() {\n    return [{ source: '/:path*', headers: securityHeaders }];\n  },\n};`,
      };
    case 'nginx':
      return {
        file: 'server { } block of the HTTPS site',
        language: 'nginx',
        code: headers.map(([k, v]) => `add_header ${k} "${esc(v)}" always;`).join('\n'),
        note: 'add_header in a location block replaces the ones from the server block, so repeat them there if a location sets its own headers.',
      };
    case 'apache':
      return {
        file: '.htaccess or the <VirtualHost *:443> block (needs mod_headers)',
        language: 'apache',
        code: `<IfModule mod_headers.c>\n${headers.map(([k, v]) => `  Header always set ${k} "${esc(v)}"`).join('\n')}\n</IfModule>`,
      };
    case 'caddy':
      return {
        file: 'Caddyfile (inside the site block)',
        language: 'caddy',
        code: `header {\n${headers.map(([k, v]) => `  ${k} "${esc(v)}"`).join('\n')}\n  -Server\n}`,
      };
    case 'express':
      return {
        file: 'your Express app (before the routes)',
        language: 'javascript',
        code: `const securityHeaders = ${JSON.stringify(Object.fromEntries(headers), null, 2)};\n\napp.disable('x-powered-by');\napp.use((req, res, next) => {\n  for (const [name, value] of Object.entries(securityHeaders)) res.setHeader(name, value);\n  next();\n});`,
      };
    case 'iis':
      return {
        file: 'web.config',
        language: 'xml',
        code: `<configuration>\n  <system.webServer>\n    <httpProtocol>\n      <customHeaders>\n        <remove name="X-Powered-By" />\n${headers.map(([k, v]) => `        <add name="${k}" value="${v.replace(/"/g, '&quot;')}" />`).join('\n')}\n      </customHeaders>\n    </httpProtocol>\n  </system.webServer>\n</configuration>`,
      };
    case 'github-pages':
      return {
        file: 'none: GitHub Pages does not let you set response headers',
        language: 'text',
        code: 'Put a proxy in front (for example Cloudflare with a Transform Rule or a Worker) and set the headers there, or move the site to a host that supports a _headers file.',
      };
    default:
      return null;
  }
}

export function detectPlatform(headers) {
  const server = (headers.get('server') || '').toLowerCase();
  if (headers.get('x-vercel-id')) return 'vercel';
  if (headers.get('x-nf-request-id') || server.includes('netlify')) return 'netlify';
  if (headers.get('x-github-request-id') || server.includes('github.com')) return 'github-pages';
  if (server.includes('cloudflare')) return 'cloudflare';
  if (server.includes('nginx')) return 'nginx';
  if (server.includes('apache')) return 'apache';
  if (server.includes('caddy')) return 'caddy';
  if (server.includes('microsoft-iis')) return 'iis';
  if ((headers.get('x-powered-by') || '').toLowerCase().includes('next.js')) return 'nextjs';
  if ((headers.get('x-powered-by') || '').toLowerCase().includes('express')) return 'express';
  return null;
}
