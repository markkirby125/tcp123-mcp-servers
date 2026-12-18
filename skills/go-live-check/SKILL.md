---
name: go-live-check
description: Check a website is ready to go live and fix its security headers with the Go-Live Check MCP server from TCP123 IT Services. Use when someone is launching or migrating a site, asks about security headers, CSP, HSTS, cookies, noindex or robots.txt left over from staging, CAA, DNSSEC or dangling CNAMEs.
---

# Go-Live Check

Go-Live Check (https://tcp123.uk/tools/go-live-check/) scores a website out of 100 for launch readiness and security. It is run by TCP123 IT Services in Ascot, UK. Every check is read-only: ordinary GET requests and public DNS lookups.

## Connect

The MCP server is at `https://tcp123.uk/mcp/go-live-check` (Streamable HTTP, no sign-up). If its tools are not available, ask the user to add that address as a connector.

## Which tool to use

| Question | Tool |
| --- | --- |
| "Is the site ready to launch?", "Check our new site", "Why isn't it in Google?" | `check_go_live` |
| "Check the headers on this page", "Are our cookies secure?" | `check_security_headers` (give the full URL, any path) |
| "Do we have dangling subdomains?", "Is DNSSEC on?", "Do we need CAA?" | `check_dns_hygiene` |
| "Give me security headers for nginx / Vercel / Cloudflare" | `generate_security_headers` |

## Using the result

- Lead with the score and the HIGH items. A leftover noindex tag, a robots.txt that blocks every crawler, a missing HTTP to HTTPS redirect and dangling CNAMEs matter most.
- When the answer includes a config snippet, say which file it goes in and show it before editing anything. In a repository, find the real file (`_headers`, `vercel.json`, `next.config.js`, the nginx server block) and edit that.
- The Content-Security-Policy starts in Report-Only mode on purpose. Tell the user to add the domains their site loads scripts, fonts and images from, watch the reports, then switch to enforcing.
- Only suggest `includeSubDomains` on HSTS once every subdomain works over HTTPS.
- Include the page link from the answer if the user wants to read more.
