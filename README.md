# Free MCP servers: Go-Live Check and M365 Tenant Lookup

[![mcptry](https://mcptry.com/badge/uk.tcp123/go-live-check)](https://mcptry.com/servers/uk.tcp123/go-live-check)

<!-- mcp-name: uk.tcp123/go-live-check -->
<!-- mcp-name: uk.tcp123/m365-tenant-lookup -->

Two free, hosted MCP servers for Claude Code, Claude, Cursor, VS Code with GitHub Copilot and other AI coding assistants, from [TCP123 IT Services](https://tcp123.uk/), an IT support company in Ascot, Berkshire, UK.

- **[Go-Live Check MCP server](https://tcp123.uk/tools/go-live-check/)**: checks a website is ready to go live (HTTPS, security headers, Content-Security-Policy, cookies, leftover noindex tags, robots.txt, security.txt, CAA, DNSSEC and dangling CNAMEs), scores it out of 100 and returns the fixes as ready-to-paste config for your host.
- **[M365 Tenant Lookup MCP server](https://tcp123.uk/tools/m365-tenant-lookup/)**: finds a domain's Microsoft 365 / Entra ID tenant ID and sign-in type, checks its Microsoft 365 DNS records, and writes MSAL and Microsoft.Identity.Web config for app registrations.

Both are remote servers: there is nothing to install, no sign-up and no API key. Every tool is read-only and uses only public information. Both are listed in the [official MCP Registry](https://registry.modelcontextprotocol.io/) as `uk.tcp123/go-live-check` and `uk.tcp123/m365-tenant-lookup`. See all our [free MCP servers for AI coding assistants](https://tcp123.uk/tools/).

| Server | Address (Streamable HTTP) | Docs |
| --- | --- | --- |
| Go-Live Check | `https://tcp123.uk/mcp/go-live-check` | [tcp123.uk/tools/go-live-check](https://tcp123.uk/tools/go-live-check/) |
| M365 Tenant Lookup | `https://tcp123.uk/mcp/m365-tenant-lookup` | [tcp123.uk/tools/m365-tenant-lookup](https://tcp123.uk/tools/m365-tenant-lookup/) |

## Connect

**Claude Code** (plugin with both servers and a skill for each):

```
/plugin marketplace add markkirby125/tcp123-mcp-servers
/plugin install tcp123-it-tools@tcp123-mcp-servers
```

Or add the servers on their own:

```
claude mcp add --transport http go-live-check https://tcp123.uk/mcp/go-live-check
claude mcp add --transport http m365-tenant-lookup https://tcp123.uk/mcp/m365-tenant-lookup
```

**Claude (web, desktop, mobile):** Settings > Connectors > Add custom connector, then paste a server address.

**Cursor** (`.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "go-live-check": { "url": "https://tcp123.uk/mcp/go-live-check" },
    "m365-tenant-lookup": { "url": "https://tcp123.uk/mcp/m365-tenant-lookup" }
  }
}
```

**VS Code with GitHub Copilot** (`.vscode/mcp.json`):

```json
{
  "servers": {
    "go-live-check": { "type": "http", "url": "https://tcp123.uk/mcp/go-live-check" },
    "m365-tenant-lookup": { "type": "http", "url": "https://tcp123.uk/mcp/m365-tenant-lookup" }
  }
}
```

**Windsurf, Cline, ChatGPT and others:** add a remote MCP server with the Streamable HTTP transport and one of the addresses above.

## Go-Live Check

A pre-launch website security check your assistant can run before (and after) a site goes live. [Full guide and FAQ](https://tcp123.uk/tools/go-live-check/).

| Tool | What it does |
| --- | --- |
| `check_go_live` | Runs every check and scores the site out of 100, with each problem, why it matters and how to fix it |
| `check_security_headers` | Reviews the security headers and cookies on any single URL, such as a login page |
| `check_dns_hygiene` | Checks CAA, DNSSEC, IPv6 and common subdomains for dangling CNAMEs that could allow a subdomain takeover |
| `generate_security_headers` | Returns recommended headers as config for Cloudflare, Netlify, Vercel, Next.js, nginx, Apache, Caddy, Express, IIS or GitHub Pages |

What the score covers:

- **HTTPS**: the site loads with a certificate browsers accept, plain HTTP redirects permanently to HTTPS, and the redirect chain is short.
- **Security headers**: HSTS, Content-Security-Policy, X-Content-Type-Options, clickjacking protection (X-Frame-Options or `frame-ancestors`), Referrer-Policy and Permissions-Policy.
- **Leaks**: `Server` and `X-Powered-By` headers that give away versions, and cookies without Secure, HttpOnly or SameSite.
- **Launch leftovers**: a noindex tag or header, a robots.txt that blocks every crawler, and mixed content.
- **DNS**: CAA records, DNSSEC, IPv6 and dangling CNAMEs.
- **security.txt**: a contact for security reports with an Expires date (RFC 9116).

Things to ask:

- "Run a go-live check on staging.example.co.uk and fix what you can in this repo."
- "We're on Vercel. Give me the security headers for vercel.json and explain each one."
- "Do any of our subdomains point at services we've deleted?"
- "Why isn't the new site showing up in Google?"

## M365 Tenant Lookup

Microsoft 365 and Entra ID details for any domain, from Microsoft's public sign-in metadata and public DNS. [Full guide and FAQ](https://tcp123.uk/tools/m365-tenant-lookup/).

| Tool | What it does |
| --- | --- |
| `lookup_tenant` | Whether a domain is on Microsoft 365, plus its tenant ID, organisation name, managed or federated sign-in (and the identity provider), tenant region, cloud and authority endpoints |
| `check_m365_dns` | Checks MX, SPF, autodiscover, DKIM selectors, DMARC, MTA-STS, legacy Skype for Business records and Intune enrolment CNAMEs, with the value to add for anything missing |
| `get_entra_app_config` | Tenant ID, authority URL and config snippets for `.env`, MSAL.js, MSAL Node, MSAL Python and Microsoft.Identity.Web (.NET) |

Things to ask:

- "What's the tenant ID for example.co.uk? Put it in our .env file."
- "Set up MSAL Python for a daemon app in example.co.uk's tenant."
- "We've just moved to Microsoft 365. Is our DNS right?"
- "Does example.co.uk use Microsoft 365 or Google Workspace?"

It never checks whether user accounts or email addresses exist.

## Questions

**Are they really free?** Yes. TCP123 IT Services runs them as free tools. If you would rather someone fixed what they find, we offer [managed IT support for small businesses](https://tcp123.uk/it-support-small-businesses/), including Microsoft 365 migrations and security set-up.

**Is there a limit?** 30 calls a minute per IP address for each server.

**Is my data stored?** No. The servers fetch public information and answer; they don't save the domains you check or the results.

**Email security too?** For SPF, DKIM and DMARC, use our sister server [Email Score UK](https://emailscore.uk/ai-assistants/) at `https://emailscore.uk/mcp`.

## Source and self-hosting

This repository is the source of the hosted servers: one Cloudflare Worker that serves both MCP endpoints and their pages. No dependencies at run time.

```
src/index.js            router for /mcp/* and /tools/*
src/mcp.js              stateless Streamable HTTP MCP handler (JSON responses)
src/servers.js          tool definitions for both servers
src/go-live.js          Go-Live Check checks
src/header-snippets.js  security header config per platform
src/m365.js             M365 Tenant Lookup checks
src/dns.js              DNS over HTTPS helpers
servers/*/server.json   official MCP Registry entries
skills/                 Claude skills that explain when to use each tool
```

```bash
npm install
npm run build && npm test     # offline tests with stubbed network calls
npx wrangler deploy           # change the routes in wrangler.jsonc first
```

## Licence

MIT. Made by [TCP123 IT Services](https://tcp123.uk/), Ascot, Berkshire.
