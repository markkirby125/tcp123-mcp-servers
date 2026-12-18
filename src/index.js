// tcp123-tools Worker. Runs on Workers routes tcp123.uk/tools* and tcp123.uk/mcp*,
// which take precedence over the tcp123uk-web-main Custom Domain for those paths only.

import { handleMcp } from './mcp.js';
import { goLiveServer, m365Server } from './servers.js';
import { hubPage, goLivePage, m365Page, UPDATED } from './page-content.js';
import { CSS } from './page-layout.js';
import { MARKDOWN } from './page-markdown.js';

const BASE_URL = 'https://tcp123.uk';

const MCP_ROUTES = {
  '/mcp/go-live-check': goLiveServer,
  '/mcp/m365-tenant-lookup': m365Server,
};

const PAGES = {
  '/tools/': hubPage,
  '/tools/go-live-check/': goLivePage,
  '/tools/m365-tenant-lookup/': m365Page,
};

// Same crawler list as the main site Worker: these get the markdown version.
const AI_CRAWLER_REGEX = /(GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|PerplexityBot)/i;
const LAST_MODIFIED = new Date(`${UPDATED}T00:00:00Z`).toUTCString();

const BASE_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'SAMEORIGIN',
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'content-security-policy': "default-src 'self'; script-src 'self' https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.google-analytics.com https://*.googletagmanager.com; font-src 'self'; connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com; base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'self'; upgrade-insecure-requests; report-uri /api/csp-report; report-to csp-endpoint",
  'reporting-endpoints': 'csp-endpoint="https://tcp123.uk/api/csp-report"',
  'last-modified': LAST_MODIFIED,
  vary: 'Accept, User-Agent',
};

// Pages are built once per isolate.
const cache = new Map();
const render = (key, build) => {
  if (!cache.has(key)) cache.set(key, build());
  return cache.get(key);
};

function wantsMarkdown(request) {
  const accept = request.headers.get('accept') || '';
  if (accept.includes('text/markdown')) return true;
  return AI_CRAWLER_REGEX.test(request.headers.get('user-agent') || '');
}

function markdownResponse(request, pagePath) {
  return new Response(request.method === 'HEAD' ? null : render(`md:${pagePath}`, MARKDOWN[pagePath]), {
    headers: {
      ...BASE_HEADERS,
      'content-type': 'text/markdown; charset=utf-8',
      'cache-control': 'public, max-age=3600',
      link: `<${BASE_URL}${pagePath}>; rel="canonical"`,
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // MCP endpoints (allow a trailing slash)
    const mcpPath = path.replace(/\/+$/, '');
    if (MCP_ROUTES[mcpPath]) {
      if (request.method === 'POST' && env.RATE_LIMITER) {
        const ip = request.headers.get('cf-connecting-ip') || 'unknown';
        const { success } = await env.RATE_LIMITER.limit({ key: `${mcpPath}:${ip}` });
        if (!success) {
          return new Response(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Too many requests. Please wait a minute and try again.' } }), {
            status: 429, headers: { 'content-type': 'application/json', 'retry-after': '60', 'access-control-allow-origin': '*' },
          });
        }
      }
      return handleMcp(request, MCP_ROUTES[mcpPath]);
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    }

    if (path === '/tools/tools.css') {
      return new Response(CSS, { headers: { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
    }

    // Markdown mirrors: /tools/go-live-check/index.md and so on.
    if (path.endsWith('/index.md') && MARKDOWN[path.slice(0, -8)]) {
      return markdownResponse(request, path.slice(0, -8));
    }

    // Trailing-slash canonical form, matching the main site.
    if (path === '/tools' || PAGES[`${path}/`]) {
      return Response.redirect(`${url.origin}${path === '/tools' ? '/tools/' : `${path}/`}${url.search}`, 301);
    }
    if (path.endsWith('/index.html') && PAGES[path.slice(0, -10)]) {
      return Response.redirect(`${url.origin}${path.slice(0, -10)}`, 301);
    }

    if (PAGES[path]) {
      if (wantsMarkdown(request)) return markdownResponse(request, path);
      return new Response(request.method === 'HEAD' ? null : render(path, PAGES[path]), {
        headers: {
          ...BASE_HEADERS,
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'public, max-age=300',
          link: `<${BASE_URL}${path}index.md>; rel="alternate"; type="text/markdown"`,
        },
      });
    }

    // Anything else under /tools/ or /mcp: hand back to the main site so its own 404 handling applies.
    return fetch(request);
  },
};
