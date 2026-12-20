// Markdown versions of the /tools/ pages for AI crawlers and assistants.
// Served at <page>/index.md and to requests that ask for text/markdown or come
// from known AI crawlers, matching how the main tcp123.uk Worker does it.

import { goFaqs, goTools, m365Faqs, m365Tools, REPO, UPDATED, GLAMA, MCPSERVERS_M365 } from './page-content.js';

const plain = (html) => html.replace(/<code>(.*?)<\/code>/g, '`$1`').replace(/<a href="([^"]+)">(.*?)<\/a>/g, '[$2]($1)')
  .replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&rarr;/g, '->').replace(/&rsaquo;/g, '>');

const table = (rows) => ['| Tool | What it does |', '| --- | --- |', ...rows.map(([n, d]) => `| \`${n}\` | ${plain(d)} |`)].join('\n');
const faqs = (list) => list.map((f) => `### ${f.q}\n\n${plain(f.a)}`).join('\n\n');

const connect = (slug, url) => `## Connect it to your assistant

Claude Code:

\`\`\`
claude mcp add --transport http ${slug} ${url}
\`\`\`

Claude (web, desktop and mobile): Settings > Connectors > Add custom connector, then paste \`${url}\`.

Cursor (\`.cursor/mcp.json\`):

\`\`\`json
{ "mcpServers": { "${slug}": { "url": "${url}" } } }
\`\`\`

VS Code with GitHub Copilot (\`.vscode/mcp.json\`):

\`\`\`json
{ "servers": { "${slug}": { "type": "http", "url": "${url}" } } }
\`\`\`

Windsurf, Cline, ChatGPT and others: add a remote MCP server using the Streamable HTTP transport and the address \`${url}\`.`;

const footer = `## About TCP123 IT Services

TCP123 IT Services provides managed IT support, Microsoft 365 and cyber security for home workers and small businesses in Ascot and East Berkshire, and remote support across the UK. Phone (01344) 288008. Website: https://tcp123.uk/

Last updated: ${UPDATED}`;

export const MARKDOWN = {
  '/tools/go-live-check/': () => `# Go-Live Check: a launch check your AI coding assistant can run

> Free, read-only, hosted MCP server from TCP123 IT Services. It checks a website is ready to go live (HTTPS, security headers, CSP, cookies, leftover noindex tags, robots.txt, security.txt, CAA, DNSSEC and dangling CNAMEs) and returns the fixes as ready-to-paste config for the site's host.

- Server address: \`https://tcp123.uk/mcp/go-live-check\` (Streamable HTTP, no sign-up, no API key)
- Web page: https://tcp123.uk/tools/go-live-check/
- Official MCP Registry name: \`uk.tcp123/go-live-check\`
- Glama connector: ${GLAMA}/go-live-check
- Source code (MIT): ${REPO}

## Tools

${table(goTools)}

## The checks behind the score

- HTTPS: the site loads with a certificate browsers accept, plain HTTP redirects permanently to HTTPS, and the redirect chain is short.
- Security headers: HSTS, Content-Security-Policy, X-Content-Type-Options, clickjacking protection (X-Frame-Options or frame-ancestors), Referrer-Policy and Permissions-Policy.
- Leaks: Server and X-Powered-By headers that give away software versions, and cookies without Secure, HttpOnly or SameSite.
- Launch leftovers: a noindex tag or header, a robots.txt that blocks every crawler, and images or scripts still loaded over plain HTTP.
- DNS: CAA records, DNSSEC, IPv6, and CNAMEs on common subdomains that point at services which no longer exist.
- security.txt: a contact for security reports, with an Expires date (RFC 9116).

${connect('go-live-check', 'https://tcp123.uk/mcp/go-live-check')}

## Things to ask

- "Run a go-live check on staging.example.co.uk and fix what you can in this repo."
- "We're on Vercel. Give me the security headers for vercel.json and explain each one."
- "Check the headers on https://example.co.uk/login, especially the cookies."
- "Do any of our subdomains point at services we've deleted?"
- "Why isn't the new site showing up in Google?"

## Questions

${faqs(goFaqs)}

## Related

- M365 Tenant Lookup MCP server: https://tcp123.uk/tools/m365-tenant-lookup/
- Email Score UK MCP server (SPF, DKIM, DMARC): https://emailscore.uk/ai-assistants/

${footer}
`,

  '/tools/m365-tenant-lookup/': () => `# M365 Tenant Lookup: tenant ID, DNS and Entra config in your assistant

> Free, read-only, hosted MCP server from TCP123 IT Services. It finds a domain's Microsoft 365 / Entra ID tenant ID and sign-in type, checks its Microsoft 365 DNS records, and returns MSAL and Microsoft.Identity.Web config for app registrations. Only public information is used; no user accounts are checked.

- Server address: \`https://tcp123.uk/mcp/m365-tenant-lookup\` (Streamable HTTP, no sign-up, no API key)
- Web page: https://tcp123.uk/tools/m365-tenant-lookup/
- Official MCP Registry name: \`uk.tcp123/m365-tenant-lookup\`
- Glama connector: ${GLAMA}/m365-tenant-lookup
- mcpservers.org listing: ${MCPSERVERS_M365}
- Source code (MIT): ${REPO}

## Tools

${table(m365Tools)}

## Who it is for

- Developers registering an app in Entra ID who need the tenant ID and authority URL without logging in to the admin centre.
- IT teams checking a domain's Microsoft 365 DNS before or after a migration.
- Anyone wondering whether a supplier or customer uses Microsoft 365 or Google Workspace.

${connect('m365-tenant-lookup', 'https://tcp123.uk/mcp/m365-tenant-lookup')}

## Things to ask

- "What's the tenant ID for example.co.uk? Put it in our .env file."
- "Set up MSAL Python for a daemon app in example.co.uk's tenant."
- "We've just moved to Microsoft 365. Is our DNS right?"
- "Does example.co.uk use Microsoft 365 or Google Workspace for email?"
- "Is sign-in for example.co.uk federated, and to what?"

## Questions

${faqs(m365Faqs)}

## Related

- Go-Live Check MCP server: https://tcp123.uk/tools/go-live-check/
- Email Score UK MCP server (SPF, DKIM, DMARC): https://emailscore.uk/ai-assistants/

${footer}
`,

  '/tools/': () => `# Free MCP servers for AI coding assistants

> Hosted MCP servers from TCP123 IT Services that give Claude, Cursor, VS Code and other AI assistants the IT checks we run for our own clients. Free, read-only, and no sign-up or API key. Source code (MIT): ${REPO}

## Servers

- [Go-Live Check](https://tcp123.uk/tools/go-live-check/): checks a website is ready to launch (HTTPS, security headers, cookies, leftover noindex tags, CAA, DNSSEC, dangling CNAMEs) with fixes for the host. Address: \`https://tcp123.uk/mcp/go-live-check\`
- [M365 Tenant Lookup](https://tcp123.uk/tools/m365-tenant-lookup/): finds a domain's Microsoft 365 tenant ID and sign-in type, checks its Microsoft 365 DNS and writes MSAL config for Entra ID apps. Address: \`https://tcp123.uk/mcp/m365-tenant-lookup\`
- [Email Score UK](https://emailscore.uk/ai-assistants/): scores a domain's SPF, DKIM and DMARC out of 100 and checks two blocklists. Address: \`https://emailscore.uk/mcp\`

## What is an MCP server?

The Model Context Protocol (MCP) is an open standard that lets AI assistants call outside tools. Add a server's address to your assistant once, and it can run that server's checks whenever they are useful, then explain the results and make the fixes in your code.

${footer}
`,
};
