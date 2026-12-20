// Page content for /tools/, /tools/go-live-check/ and /tools/m365-tenant-lookup/.

import { page, faqHtml, faqSchema, connectBlock, toolTable } from './page-layout.js';
import { VERSION } from './servers.js';

const ORG = { '@id': 'https://tcp123.uk/#organization' };
export const REPO = 'https://github.com/markkirby125/tcp123-mcp-servers';
export const UPDATED = '2026-12-18';
export const GLAMA = 'https://glama.ai/mcp/connectors/uk.tcp123';
export const MCPSERVERS_M365 = 'https://mcpservers.org/servers/tcp123-uk-tools-m365-tenant-lookup';
const GO_URL = 'https://tcp123.uk/mcp/go-live-check';
const M365_URL = 'https://tcp123.uk/mcp/m365-tenant-lookup';

function app({ path, name, description, features, listings = [] }) {
  return {
    '@type': 'SoftwareApplication',
    '@id': `https://tcp123.uk${path}#app`,
    name,
    url: `https://tcp123.uk${path}`,
    description,
    applicationCategory: 'DeveloperApplication',
    applicationSubCategory: 'MCP server',
    operatingSystem: 'Any (remote MCP server over HTTPS)',
    softwareVersion: VERSION,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' },
    featureList: features,
    publisher: ORG,
    provider: ORG,
    datePublished: '2026-12-18',
    dateModified: UPDATED,
    inLanguage: 'en-GB',
    sameAs: [REPO, ...listings],
    isBasedOn: {
      '@type': 'SoftwareSourceCode',
      codeRepository: REPO,
      programmingLanguage: 'JavaScript',
      license: 'https://opensource.org/licenses/MIT',
      runtimePlatform: 'Cloudflare Workers',
    },
  };
}

// ---------------- Go-Live Check ----------------

export const goFaqs = [
  { q: 'Is the Go-Live Check MCP server free?', a: 'Yes. There is no sign-up, no API key and no usage charge. TCP123 IT Services runs it as a free tool for developers and site owners.' },
  { q: 'Does it change anything on my site?', a: 'No. Every tool is read-only. It requests your home page, <code>/robots.txt</code> and <code>/.well-known/security.txt</code> the way a browser would, and reads public DNS records. It never logs in, submits forms or scans ports.' },
  { q: 'Which coding assistants does it work with?', a: 'Any client that supports remote MCP servers over Streamable HTTP, including Claude Code, Claude, Cursor, VS Code with GitHub Copilot, Windsurf and Cline.' },
  { q: 'Why does the Content-Security-Policy start in Report-Only mode?', a: 'An enforced CSP that misses one script or font source can break a live site. Report-Only shows what would be blocked without blocking it, so you can add the sources your site really uses and then switch to enforcing.' },
  { q: 'Does it check the TLS certificate expiry date?', a: 'It checks that the site loads over HTTPS with a certificate browsers accept. It does not read the expiry date, so keep automatic renewal switched on with your host.' },
  { q: 'Can TCP123 IT Services fix what it finds?', a: 'Yes. If you would rather not do it yourself, we set up security headers, DNS records and monitoring for small businesses. Call <a href="tel:+441344288008">(01344) 288008</a>.' },
];

export const goTools = [
  ['check_go_live', 'Runs every check and scores the site out of 100, with each problem, why it matters and how to fix it.'],
  ['check_security_headers', 'Reviews the security headers and cookies on any single URL, such as a login page.'],
  ['check_dns_hygiene', 'Checks CAA, DNSSEC, IPv6 and common subdomains for dangling CNAMEs that could allow a subdomain takeover.'],
  ['generate_security_headers', 'Returns recommended headers as ready-to-paste config for Cloudflare, Netlify, Vercel, Next.js, nginx, Apache, Caddy, Express, IIS or GitHub Pages.'],
];

export function goLivePage() {
  const path = '/tools/go-live-check/';
  const description = 'Free MCP server for AI coding assistants: checks a website is ready to go live (HTTPS, security headers, CSP, cookies, noindex, CAA, DNSSEC, dangling CNAMEs) and returns fixes for your host.';
  return page({
    path,
    title: 'Go-Live Check MCP Server | Website Launch Security Check',
    ogTitle: 'Go-Live Check: free website launch check for AI coding assistants',
    description,
    breadcrumb: [{ name: 'Home', path: '/' }, { name: 'Free tools', path: '/tools/' }, { name: 'Go-Live Check', path }],
    schema: [
      app({ path, name: 'Go-Live Check MCP server', description, features: goTools.map(([n, d]) => `${n}: ${d}`), listings: ['https://mcptry.com/servers/uk.tcp123/go-live-check', `${GLAMA}/go-live-check`] }),
      faqSchema(goFaqs),
    ],
    body: `
        <h1 class="tools-h1">Go-Live Check: a launch check your AI coding assistant can run</h1>
        <p class="tools-lead">Before a site goes live, ask your assistant to check it. The Go-Live Check MCP server looks at HTTPS, security headers, cookies, leftover <strong>noindex</strong> tags from staging, and the DNS records attackers look for, then gives the fix in the config format your host uses.</p>
        <p class="tools-url"><span>Server address:</span> <code>${GO_URL}</code></p>
        <p class="tools-meta">Open source (MIT) on <a href="${REPO}">GitHub</a> &middot; Listed in the official MCP Registry as <code>uk.tcp123/go-live-check</code> &middot; <a href="${GLAMA}/go-live-check">Try it on Glama</a> &middot; Updated <time datetime="${UPDATED}">18 December 2026</time></p>
        <div class="tools-actions">
          <a href="#connect" class="btn btn-primary">Connect it</a>
          <a href="#tools" class="btn btn-secondary">See the tools</a>
        </div>
      </div>
    </section>

    <section class="tools-section alt" id="tools">
      <div class="container tools-prose">
        <h2>What it checks</h2>
        <p>Free, read-only and hosted: there is nothing to install and no API key. It works on any public domain.</p>
${toolTable(goTools)}
        <h3>The checks behind the score</h3>
        <ul>
          <li><strong>HTTPS</strong>: the site loads with a certificate browsers accept, plain HTTP redirects permanently to HTTPS, and the redirect chain is short.</li>
          <li><strong>Security headers</strong>: HSTS, Content-Security-Policy, X-Content-Type-Options, clickjacking protection (X-Frame-Options or frame-ancestors), Referrer-Policy and Permissions-Policy.</li>
          <li><strong>Leaks</strong>: Server and X-Powered-By headers that give away software versions, and cookies without Secure, HttpOnly or SameSite.</li>
          <li><strong>Launch leftovers</strong>: a noindex tag or header, a robots.txt that blocks everything, and images or scripts still loaded over plain HTTP.</li>
          <li><strong>DNS</strong>: CAA records, DNSSEC, IPv6, and CNAMEs on common subdomains that point at services which no longer exist.</li>
          <li><strong>security.txt</strong>: a contact for security reports, with an Expires date (RFC 9116).</li>
        </ul>
      </div>
    </section>

    <section class="tools-section" id="connect">
      <div class="container tools-prose">
        <h2>Connect it to your assistant</h2>
${connectBlock('go-live-check', GO_URL)}
      </div>
    </section>

    <section class="tools-section alt">
      <div class="container tools-prose">
        <h2>Things to ask</h2>
        <ul>
          <li>"Run a go-live check on staging.example.co.uk and fix what you can in this repo."</li>
          <li>"We're on Vercel. Give me the security headers for vercel.json and explain each one."</li>
          <li>"Check the headers on https://example.co.uk/login, especially the cookies."</li>
          <li>"Do any of our subdomains point at services we've deleted?"</li>
          <li>"Why isn't the new site showing up in Google?" (it catches leftover noindex tags and robots.txt blocks)</li>
        </ul>
        <p class="tools-note">For email security (SPF, DKIM and DMARC), use our sister server <a href="https://emailscore.uk/ai-assistants/">Email Score UK</a>.</p>
      </div>
    </section>

    <section class="section-padding faq-section" id="faq">
      <div class="container">
        <div class="section-header"><h2>Go-Live Check: questions</h2></div>
        <div class="faq-list" role="list">${faqHtml('golive', goFaqs)}
        </div>
      </div>
    </section>

    <section class="tools-section alt tools-cta">
      <div class="container">
        <h2>Want the fixes done for you?</h2>
        <p>TCP123 IT Services sets up security headers, DNS records and Microsoft 365 for small businesses and home workers in Ascot and East Berkshire, and remotely across the UK.</p>
        <div class="tools-actions">
          <a href="tel:+441344288008" class="btn btn-primary">Call (01344) 288008</a>
          <a href="/#quote-modal" class="btn btn-secondary">Get a quote &rarr;</a>
        </div>
      </div>
    </section>
`,
  });
}

// ---------------- M365 Tenant Lookup ----------------

export const m365Faqs = [
  { q: 'Is a Microsoft 365 tenant ID secret?', a: 'No. Microsoft publishes the tenant ID for every verified domain in its public sign-in metadata, because apps need it to sign users in. It does not give anyone access to the tenant.' },
  { q: 'Does this tool check whether email addresses or users exist?', a: 'No. It only reads Microsoft\'s public sign-in metadata for the domain and public DNS records. It never tests user names, passwords or individual accounts.' },
  { q: 'What does managed or federated sign-in mean?', a: 'Managed means Microsoft Entra ID checks passwords itself (cloud-only accounts, password hash sync or pass-through authentication). Federated means sign-in is handed to another identity provider such as AD FS or Okta.' },
  { q: 'Is it free?', a: 'Yes. No sign-up, no API key and no charge. TCP123 IT Services runs it as a free tool for developers and IT teams.' },
  { q: 'Can you help us move to Microsoft 365?', a: 'Yes. TCP123 IT Services plans and carries out Microsoft 365 and Azure migrations for small businesses, including DNS, mailboxes and devices. Call <a href="tel:+441344288008">(01344) 288008</a>.' },
];

export const m365Tools = [
  ['lookup_tenant', 'Tells you whether a domain is on Microsoft 365 and gives its tenant ID, organisation name, managed or federated sign-in (and the identity provider), tenant region, cloud and authority endpoints.'],
  ['check_m365_dns', 'Checks MX, SPF, autodiscover, DKIM selectors, DMARC, MTA-STS, legacy Skype for Business records and Intune device enrolment CNAMEs, with the value to add for anything missing.'],
  ['get_entra_app_config', 'Returns app registration settings for the domain\'s tenant as .env lines and snippets for MSAL.js, MSAL Node, MSAL Python and Microsoft.Identity.Web (.NET).'],
];

export function m365Page() {
  const path = '/tools/m365-tenant-lookup/';
  const description = 'Free MCP server: find a domain\'s Microsoft 365 tenant ID, sign-in type and Entra ID authority, check its Microsoft 365 DNS records, and get MSAL config snippets in your AI coding assistant.';
  return page({
    path,
    title: 'M365 Tenant Lookup MCP Server | Tenant ID & Entra Config',
    ogTitle: 'M365 Tenant Lookup: tenant ID, DNS and MSAL config for AI coding assistants',
    description,
    breadcrumb: [{ name: 'Home', path: '/' }, { name: 'Free tools', path: '/tools/' }, { name: 'M365 Tenant Lookup', path }],
    schema: [
      app({ path, name: 'M365 Tenant Lookup MCP server', description, features: m365Tools.map(([n, d]) => `${n}: ${d}`), listings: [MCPSERVERS_M365, `${GLAMA}/m365-tenant-lookup`] }),
      faqSchema(m365Faqs),
    ],
    body: `
        <h1 class="tools-h1">M365 Tenant Lookup: tenant ID, DNS and Entra config in your assistant</h1>
        <p class="tools-lead">Building something that signs in with Microsoft, or planning a move to Microsoft 365? Ask your assistant. The M365 Tenant Lookup MCP server finds a domain's tenant ID and sign-in type, checks its Microsoft 365 DNS records, and writes the MSAL config for you.</p>
        <p class="tools-url"><span>Server address:</span> <code>${M365_URL}</code></p>
        <p class="tools-meta">Open source (MIT) on <a href="${REPO}">GitHub</a> &middot; Listed in the official MCP Registry as <code>uk.tcp123/m365-tenant-lookup</code> and on <a href="${MCPSERVERS_M365}">mcpservers.org</a> &middot; <a href="${GLAMA}/m365-tenant-lookup">Try it on Glama</a> &middot; Updated <time datetime="${UPDATED}">18 December 2026</time></p>
        <div class="tools-actions">
          <a href="#connect" class="btn btn-primary">Connect it</a>
          <a href="#tools" class="btn btn-secondary">See the tools</a>
        </div>
      </div>
    </section>

    <section class="tools-section alt" id="tools">
      <div class="container tools-prose">
        <h2>What it does</h2>
        <p>Free, read-only and hosted. It uses only public information: the sign-in metadata Microsoft publishes for every verified domain, and public DNS. It never checks user accounts.</p>
${toolTable(m365Tools)}
        <h3>Who it is for</h3>
        <ul>
          <li><strong>Developers</strong> registering an app in Entra ID who need the tenant ID and authority URL without logging in to the admin centre.</li>
          <li><strong>IT teams</strong> checking a domain's Microsoft 365 DNS before or after a migration.</li>
          <li><strong>Anyone</strong> wondering whether a supplier or customer uses Microsoft 365 or Google Workspace.</li>
        </ul>
      </div>
    </section>

    <section class="tools-section" id="connect">
      <div class="container tools-prose">
        <h2>Connect it to your assistant</h2>
${connectBlock('m365-tenant-lookup', M365_URL)}
      </div>
    </section>

    <section class="tools-section alt">
      <div class="container tools-prose">
        <h2>Things to ask</h2>
        <ul>
          <li>"What's the tenant ID for example.co.uk? Put it in our .env file."</li>
          <li>"Set up MSAL Python for a daemon app in example.co.uk's tenant."</li>
          <li>"We've just moved to Microsoft 365. Is our DNS right?"</li>
          <li>"Does example.co.uk use Microsoft 365 or Google Workspace for email?"</li>
          <li>"Is sign-in for example.co.uk federated, and to what?"</li>
        </ul>
        <p class="tools-note">For a scored email security check (SPF, DKIM, DMARC and blocklists), use our sister server <a href="https://emailscore.uk/ai-assistants/">Email Score UK</a>.</p>
      </div>
    </section>

    <section class="section-padding faq-section" id="faq">
      <div class="container">
        <div class="section-header"><h2>M365 Tenant Lookup: questions</h2></div>
        <div class="faq-list" role="list">${faqHtml('m365', m365Faqs)}
        </div>
      </div>
    </section>

    <section class="tools-section alt tools-cta">
      <div class="container">
        <h2>Moving to Microsoft 365?</h2>
        <p>TCP123 IT Services plans and carries out Microsoft 365 and Azure migrations for small businesses in Ascot and East Berkshire, and remotely across the UK.</p>
        <div class="tools-actions">
          <a href="tel:+441344288008" class="btn btn-primary">Call (01344) 288008</a>
          <a href="/#quote-modal" class="btn btn-secondary">Get a quote &rarr;</a>
        </div>
      </div>
    </section>
`,
  });
}

// ---------------- Hub ----------------

export function hubPage() {
  const path = '/tools/';
  const description = 'Free MCP servers from TCP123 IT Services for Claude, Cursor, VS Code and other AI assistants: website go-live checks, Microsoft 365 tenant lookup and email security scoring.';
  return page({
    path,
    title: 'Free MCP Servers for AI Coding Assistants | TCP123 IT Services',
    description,
    breadcrumb: [{ name: 'Home', path: '/' }, { name: 'Free tools', path }],
    schema: [{
      '@type': 'CollectionPage',
      '@id': 'https://tcp123.uk/tools/#page',
      name: 'Free MCP servers from TCP123 IT Services',
      url: 'https://tcp123.uk/tools/',
      description,
      publisher: ORG,
      hasPart: [{ '@id': 'https://tcp123.uk/tools/go-live-check/#app' }, { '@id': 'https://tcp123.uk/tools/m365-tenant-lookup/#app' }],
      dateModified: UPDATED,
      inLanguage: 'en-GB',
    }],
    body: `
        <h1 class="tools-h1">Free tools for AI coding assistants</h1>
        <p class="tools-lead">Hosted MCP servers that give Claude, Cursor, VS Code and other assistants the IT checks we run for our own clients. Free, read-only, and no sign-up or API key.</p>
      </div>
    </section>

    <section class="tools-section alt">
      <div class="container">
        <div class="tools-grid">
          <article class="tools-card">
            <h2>Go-Live Check</h2>
            <p>Checks a website is ready to launch: HTTPS, security headers, cookies, leftover noindex tags, CAA, DNSSEC and dangling CNAMEs, with fixes for your host.</p>
            <a href="/tools/go-live-check/" class="btn btn-primary">Go-Live Check &rarr;</a>
          </article>
          <article class="tools-card">
            <h2>M365 Tenant Lookup</h2>
            <p>Finds a domain's Microsoft 365 tenant ID and sign-in type, checks its Microsoft 365 DNS, and writes MSAL config for Entra ID apps.</p>
            <a href="/tools/m365-tenant-lookup/" class="btn btn-primary">M365 Tenant Lookup &rarr;</a>
          </article>
          <article class="tools-card">
            <h2>Email Score UK</h2>
            <p>Scores a domain's SPF, DKIM and DMARC out of 100, checks two blocklists and says what to fix. Our sister site.</p>
            <a href="https://emailscore.uk/ai-assistants/" class="btn btn-secondary">Email Score UK ↗</a>
          </article>
        </div>
      </div>
    </section>

    <section class="tools-section">
      <div class="container tools-prose">
        <h2>What is an MCP server?</h2>
        <p>The Model Context Protocol (MCP) is an open standard that lets AI assistants call outside tools. Add a server's address to your assistant once, and it can run that server's checks whenever they are useful, then explain the results and make the fixes in your code.</p>
        <p>Our servers are remote, so there is nothing to install. Each tool page shows how to connect it to Claude Code, Claude, Cursor, VS Code and others. The source code is open (MIT licence) on <a href="${REPO}">GitHub</a>, and both servers are listed in the official MCP Registry.</p>
      </div>
    </section>

    <section class="tools-section alt tools-cta">
      <div class="container">
        <h2>Need a hand with the results?</h2>
        <p>TCP123 IT Services looks after IT, Microsoft 365 and cyber security for small businesses and home workers in Ascot and East Berkshire.</p>
        <div class="tools-actions">
          <a href="tel:+441344288008" class="btn btn-primary">Call (01344) 288008</a>
          <a href="/#services" class="btn btn-secondary">Our services &rarr;</a>
        </div>
      </div>
    </section>
`,
  });
}
