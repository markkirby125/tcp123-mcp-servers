// Shared page shell for the /tools/ pages. Markup mirrors the main tcp123.uk
// pages (header, drawer, footer) and loads the main site's CSS and JS, which
// are still served by the tcp123uk-web-main Worker on the same hostname.

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const PHONE_SVG = '<svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1.02l-2.2 2.2z"/></svg>';
const CHEVRON = '<svg class="faq-chevron" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 9l-7 7-7-7"/></svg>';

export function faqHtml(prefix, faqs) {
  return faqs.map((q, i) => `
          <div class="faq-item" role="listitem">
            <button class="faq-question" aria-expanded="false" aria-controls="${prefix}-faq-${i + 1}">
              ${esc(q.q)}
              ${CHEVRON}
            </button>
            <div class="faq-answer" id="${prefix}-faq-${i + 1}" hidden>
              <p>${q.a}</p>
            </div>
          </div>`).join('');
}

export function faqSchema(faqs) {
  const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((q) => ({ '@type': 'Question', name: q.q, acceptedAnswer: { '@type': 'Answer', text: strip(q.a) } })),
  };
}

export function page({ path, title, description, ogTitle, breadcrumb, schema, body }) {
  const url = `https://tcp123.uk${path}`;
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      ...schema,
      {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumb.map((b, i) => ({ '@type': 'ListItem', position: i + 1, name: b.name, item: `https://tcp123.uk${b.path}` })),
      },
    ],
  };
  const crumbs = breadcrumb.map((b, i) => (i === breadcrumb.length - 1 ? esc(b.name) : `<a href="${b.path}">${esc(b.name)}</a>`)).join(' &rsaquo; ');
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${url}">
  <link rel="alternate" type="text/markdown" href="${url}index.md" title="Markdown version for AI assistants">
  <meta name="author" content="TCP123 IT Services">
  <link rel="alternate" hreflang="en-GB" href="${url}">
  <link rel="alternate" hreflang="x-default" href="${url}">
  <link rel="icon" type="image/png" href="/assets/favicon.png">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${esc(ogTitle || title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="https://tcp123.uk/assets/tcp_logo.png">
  <meta property="og:locale" content="en_GB">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(ogTitle || title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <link rel="stylesheet" href="/css/site.094ac8057c.css">
  <link rel="stylesheet" href="/css/local-seo.css">
  <link rel="stylesheet" href="/css/blog.css">
  <link rel="stylesheet" href="/tools/tools.css">
  <script type="application/ld+json">${JSON.stringify(graph).replace(/</g, '\\u003c')}</script>
  <script type="module" src="/js/app.js"></script>
  <link rel="preload" href="/assets/fonts/plus-jakarta-sans-5.3.0-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <script type="module" src="/js/analytics.js"></script>
  <script type="module" src="/js/consent-banner.js"></script>
</head>
<body>
  <a href="#main-content" class="skip-link">Skip to main content</a>

  <div class="emergency-bar">
    <div class="container">
      <div class="emergency-status">
        <a href="/status/" class="tools-status-link">
          <span class="status-dot" aria-hidden="true"></span>
          <span><strong>Exchange Status:</strong> Indicative Berkshire Core Exchange Checks ↗</span>
        </a>
      </div>
      <div class="emergency-contact">
        <span>Need IT help? Call us:</span>
        <a href="tel:+441344288008">${PHONE_SVG} (01344) 288008</a>
      </div>
    </div>
  </div>

  <header class="header-nav" id="main-header">
    <div class="container">
      <div class="nav-wrapper">
        <a href="/" class="brand-logo" aria-label="TCP123 IT Services Home Page">
          <img src="/assets/tcp_logo.png" alt="TCP123 IT Services for Home Workers and Small Businesses" width="160" height="42" fetchpriority="high" decoding="async">
        </a>
        <nav aria-label="Primary Navigation">
          <ul class="nav-links">
            <li><a href="/#services">SERVICES</a></li>
            <li><a href="/#pricing">PRICING</a></li>
            <li><a href="/it-support-home-workers/">HOME WORKERS</a></li>
            <li><a href="/it-support-small-businesses/">SMALL BUSINESS</a></li>
            <li><a href="/tools/">FREE TOOLS</a></li>
          </ul>
        </nav>
        <div class="nav-actions">
          <button class="theme-toggle-btn" id="theme-toggle" aria-label="Toggle Light or Dark Theme">
            <span id="theme-toggle-icon">
              <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"></path></svg>
            </span>
          </button>
          <a href="/client-portal/" class="btn btn-secondary btn-sm">CLIENT PORTAL</a>
          <a href="tel:+441344288008" class="btn btn-primary">CALL (01344) 288008</a>
        </div>
        <button class="hamburger-btn" id="hamburger-toggle" aria-label="Toggle Navigation Menu" aria-expanded="false">
          <svg width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"></path></svg>
        </button>
      </div>
    </div>
    <div class="mobile-drawer" id="mobile-drawer">
      <ul class="mobile-drawer-links">
        <li><a href="/#services">SERVICES</a></li>
        <li><a href="/#pricing">PRICING</a></li>
        <li><a href="/it-support-home-workers/">IT SUPPORT FOR HOME WORKERS</a></li>
        <li><a href="/it-support-small-businesses/">IT SUPPORT FOR SMALL BUSINESSES</a></li>
        <li><a href="/it-support-accountants/">IT SUPPORT FOR ACCOUNTANTS</a></li>
        <li><a href="/tools/">FREE TOOLS FOR AI ASSISTANTS</a></li>
        <li><a href="/client-portal/" class="tools-drawer-portal">CLIENT PORTAL ↗</a></li>
        <li class="tools-drawer-call">
          <a href="tel:+441344288008" class="btn btn-primary">CALL (01344) 288008</a>
        </li>
      </ul>
    </div>
  </header>

  <main id="main-content">
    <section class="location-hero">
      <div class="container">
        <nav class="location-breadcrumb" aria-label="Breadcrumb">${crumbs}</nav>
${body}
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div class="footer-col">
          <img src="/assets/tcp_logo.png" alt="TCP123 IT Services Logo" class="footer-logo" width="44" height="44" loading="lazy" decoding="async">
          <p class="tools-footer-text">Managed IT support, Microsoft 365 and cyber security for home workers and small businesses in Ascot and East Berkshire.</p>
        </div>
        <div class="footer-col">
          <h3>Free tools</h3>
          <ul class="footer-links">
            <li><a href="/tools/go-live-check/">GO-LIVE CHECK (MCP)</a></li>
            <li><a href="/tools/m365-tenant-lookup/">M365 TENANT LOOKUP (MCP)</a></li>
            <li><a href="https://emailscore.uk/ai-assistants/">EMAIL SCORE UK (MCP) ↗</a></li>
            <li><a href="/outage-monitor/">BERKSHIRE OUTAGE MONITOR</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3>Contact</h3>
          <p class="tools-footer-text">TCP123 IT Services<br>Ascot, Berkshire, SL5<br>United Kingdom</p>
          <p class="tools-footer-text">Tel: <a href="tel:+441344288008">(01344) 288008</a></p>
        </div>
      </div>
      <div class="footer-bottom">
        <span>&copy; 2026 TCP123 IT Services. All rights reserved.</span>
        <div class="tools-footer-links">
          <a href="/legal/">Legal</a>
          <a href="/privacy-policy/">Privacy Policy</a>
        </div>
      </div>
    </div>
  </footer>
</body>
</html>
`;
}

export function connectBlock(slug, url) {
  return `
        <div class="tools-connect">
          <h3>Claude Code</h3>
          <pre><code>claude mcp add --transport http ${slug} ${url}</code></pre>
          <h3>Claude (web, desktop and mobile)</h3>
          <p>Settings &rsaquo; Connectors &rsaquo; Add custom connector, then paste <code>${url}</code>.</p>
          <h3>Cursor (<code>.cursor/mcp.json</code>)</h3>
          <pre><code>{ "mcpServers": { "${slug}": { "url": "${url}" } } }</code></pre>
          <h3>VS Code with GitHub Copilot (<code>.vscode/mcp.json</code>)</h3>
          <pre><code>{ "servers": { "${slug}": { "type": "http", "url": "${url}" } } }</code></pre>
          <h3>Windsurf, Cline, ChatGPT and others</h3>
          <p>Add a remote MCP server using the Streamable HTTP transport and the address <code>${url}</code>. ChatGPT supports this where your plan allows custom connectors.</p>
        </div>`;
}

export function toolTable(rows) {
  return `
        <div class="blog-table-scroll" role="region" aria-label="Tools" tabindex="0">
          <table class="blog-table">
            <thead><tr><th scope="col">Tool</th><th scope="col">What it does</th></tr></thead>
            <tbody>
${rows.map(([n, d]) => `              <tr><th scope="row"><code>${n}</code></th><td>${d}</td></tr>`).join('\n')}
            </tbody>
          </table>
        </div>`;
}

export const CSS = `.tools-status-link { color: inherit; text-decoration: none; display: inline-flex; align-items: center; gap: 0.4rem; }
.tools-drawer-portal { color: var(--color-brand-blue); font-weight: 700; }
.tools-drawer-call { margin-top: 1rem; }
.tools-drawer-call .btn { width: 100%; text-align: center; display: block; }
.tools-footer-text { font-size: 0.9rem; margin-bottom: 0.5rem; }
.tools-footer-links { display: flex; gap: 1.25rem; align-items: center; }
.tools-h1 { font-size: clamp(2rem, 5vw, 3rem); font-weight: 800; margin-bottom: 1rem; color: var(--color-primary); }
.tools-lead { font-size: 1.15rem; color: var(--color-text-muted); max-width: 760px; line-height: 1.7; margin-bottom: 1.5rem; }
.tools-actions { display: flex; gap: 1rem; flex-wrap: wrap; align-items: center; }
.tools-url { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin: 0 0 1.5rem; padding: 0.85rem 1rem; border: 1px solid var(--color-border); border-radius: 10px; background: var(--color-bg-surface); max-width: 760px; }
.tools-url span { font-weight: 700; }
.tools-url code { font-size: 1rem; word-break: break-all; }
.tools-meta { font-size: 0.9rem; color: var(--color-text-muted); margin: -0.75rem 0 1.5rem; max-width: 760px; }
.tools-section { padding: 3rem 0; }
.tools-section.alt { background-color: var(--color-bg-surface); }
.tools-prose > * { max-width: 820px; }
.tools-prose p, .tools-prose li { line-height: 1.7; color: var(--color-text-main); }
.tools-prose ul { padding-left: 1.25rem; margin: 0 0 1.25rem; }
.tools-prose h2 { margin: 0 0 1rem; }
.tools-prose h3 { margin: 1.5rem 0 0.5rem; font-size: 1.1rem; }
.tools-connect h3 { margin: 1.25rem 0 0.4rem; font-size: 1rem; }
.tools-connect pre, .tools-prose pre { background: #0b132b; color: #e2e8f0; padding: 0.9rem 1rem; border-radius: 8px; overflow-x: auto; font-size: 0.9rem; line-height: 1.5; margin: 0 0 0.75rem; }
.tools-prose code, .tools-connect code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.92em; }
.tools-prose pre code, .tools-connect pre code { color: inherit; }
.tools-grid { display: grid; gap: 1.25rem; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); margin-top: 1.5rem; }
.tools-card { border: 1px solid var(--color-border); border-radius: 12px; padding: 1.5rem; background: var(--color-bg-surface); display: flex; flex-direction: column; gap: 0.75rem; }
.tools-card h2, .tools-card h3 { margin: 0; font-size: 1.25rem; }
.tools-card p { margin: 0; color: var(--color-text-muted); line-height: 1.6; }
.tools-card .btn { align-self: flex-start; min-height: 44px; }
.tools-note { font-size: 0.9rem; color: var(--color-text-muted); }
.tools-cta { text-align: center; }
.tools-cta p { color: var(--color-text-muted); max-width: 640px; margin: 0 auto 1.5rem; }
.tools-cta .tools-actions { justify-content: center; }
`;
