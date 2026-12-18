// The two MCP servers: tool definitions and the code each tool runs.

import { normaliseDomain } from './dns.js';
import {
  checkGoLive, checkSecurityHeaders, dnsHygiene, generateHeaders,
  renderGoLive, renderHeaders, renderDns, renderSnippet,
} from './go-live.js';
import { PLATFORMS } from './header-snippets.js';
import {
  lookupTenant, checkM365Dns, entraAppConfig, renderTenant, renderM365Dns, renderEntra,
} from './m365.js';

export const VERSION = '1.0.1';

const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const domainProp = { type: 'string', description: 'A domain name such as example.co.uk. A full URL or email address also works; only the domain part is used.' };
const platformProp = { type: 'string', enum: PLATFORMS, description: 'Where the site is hosted. Leave out to have it detected from the response headers.' };

export const goLiveServer = {
  info: {
    name: 'tcp123-go-live-check',
    title: 'Go-Live Check by TCP123 IT Services',
    version: VERSION,
    websiteUrl: 'https://tcp123.uk/tools/go-live-check/',
  },
  instructions: 'Use these tools before and after a website goes live. check_go_live runs every check and scores the site out of 100; the other tools look at one area. Every tool is read-only: it makes ordinary requests and public DNS lookups, like a visitor would. When a result includes a config snippet, show it to the user and say which file it goes in before changing any files.',
  tools: [
    {
      name: 'check_go_live',
      title: 'Go-live check',
      description: 'Checks a website is ready to go live and scores it out of 100: HTTPS and the HTTP to HTTPS redirect, security headers (HSTS, CSP, nosniff, clickjacking, Referrer-Policy, Permissions-Policy), cookie flags, version leaks, mixed content, leftover noindex or robots.txt blocks from staging, security.txt, CAA, DNSSEC and dangling CNAMEs on common subdomains. Returns each problem with how to fix it, plus ready-to-paste header config for the hosting platform.',
      inputSchema: { type: 'object', properties: { domain: domainProp, platform: platformProp }, required: ['domain'], additionalProperties: false },
      annotations: { title: 'Go-live check', ...readOnly },
      async run({ domain, platform }) {
        const r = await checkGoLive(domain, { platform });
        return { text: renderGoLive(r), data: r };
      },
    },
    {
      name: 'check_security_headers',
      title: 'Check security headers',
      description: 'Fetches one URL (any path, following redirects) and reviews its HTTP security headers and cookies: HSTS, Content-Security-Policy, X-Content-Type-Options, X-Frame-Options or frame-ancestors, Referrer-Policy, Permissions-Policy, Server and X-Powered-By leaks, and Secure/HttpOnly/SameSite cookie flags.',
      inputSchema: { type: 'object', properties: { url: { type: 'string', description: 'The page to check, for example https://example.co.uk/login' }, platform: platformProp }, required: ['url'], additionalProperties: false },
      annotations: { title: 'Check security headers', ...readOnly },
      async run({ url, platform }) {
        const r = await checkSecurityHeaders(url, { platform });
        return { text: renderHeaders(r), data: r };
      },
    },
    {
      name: 'check_dns_hygiene',
      title: 'Check DNS hygiene',
      description: 'Checks the DNS side of a site: CAA records (which certificate authorities may issue certificates), DNSSEC, IPv6, and dangling CNAMEs on common subdomains (www, blog, shop, app, dev, staging, test, docs, help, status, cdn, mail) that could allow a subdomain takeover.',
      inputSchema: { type: 'object', properties: { domain: domainProp }, required: ['domain'], additionalProperties: false },
      annotations: { title: 'Check DNS hygiene', ...readOnly },
      async run({ domain }) {
        const d = normaliseDomain(domain);
        const r = await dnsHygiene(d);
        return { text: renderDns(d, r), data: { domain: d, ...r } };
      },
    },
    {
      name: 'generate_security_headers',
      title: 'Generate security headers',
      description: `Returns recommended security headers as ready-to-paste config for a hosting platform or framework: ${PLATFORMS.join(', ')}. The Content-Security-Policy starts in Report-Only mode unless csp_mode is "enforce". Does not contact any site.`,
      inputSchema: {
        type: 'object',
        properties: {
          platform: { type: 'string', enum: PLATFORMS, description: 'Hosting platform or framework.' },
          allow_framing: { type: 'boolean', description: 'Set true if other sites must be able to show your pages in an iframe. Default false.' },
          csp_mode: { type: 'string', enum: ['report-only', 'enforce'], description: 'report-only (default) or enforce.' },
        },
        required: ['platform'],
        additionalProperties: false,
      },
      annotations: { title: 'Generate security headers', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      async run(args) {
        const r = generateHeaders(args);
        return { text: renderSnippet(r), data: r };
      },
    },
  ],
};

export const m365Server = {
  info: {
    name: 'tcp123-m365-tenant-lookup',
    title: 'M365 Tenant Lookup by TCP123 IT Services',
    version: VERSION,
    websiteUrl: 'https://tcp123.uk/tools/m365-tenant-lookup/',
  },
  instructions: 'Use these tools to find out whether a domain uses Microsoft 365, get its Entra ID tenant ID and authority URL for app registrations (MSAL, Microsoft Graph), and check the Microsoft 365 DNS records (MX, SPF, autodiscover, DKIM, device enrolment). Only public information is used: Microsoft\'s published sign-in metadata and public DNS. No user accounts are ever checked.',
  tools: [
    {
      name: 'lookup_tenant',
      title: 'Look up Microsoft 365 tenant',
      description: 'Finds out whether a domain belongs to a Microsoft 365 / Entra ID tenant and returns the tenant ID, the organisation name Microsoft shows, whether sign-in is managed or federated (and to which identity provider), the tenant region, the cloud (commercial or government), and the authority, token and JWKS endpoints.',
      inputSchema: { type: 'object', properties: { domain: domainProp }, required: ['domain'], additionalProperties: false },
      annotations: { title: 'Look up Microsoft 365 tenant', ...readOnly },
      async run({ domain }) {
        const r = await lookupTenant(domain);
        return { text: renderTenant(r), data: r };
      },
    },
    {
      name: 'check_m365_dns',
      title: 'Check Microsoft 365 DNS',
      description: 'Checks the DNS records Microsoft 365 relies on and says which are missing or wrong, with the value to add: MX (and who handles mail), SPF, MS= verification, autodiscover, DKIM selector1/selector2, DMARC, MTA-STS, legacy Skype for Business records, and Intune/Entra device enrolment CNAMEs. Useful before or after a migration to Microsoft 365.',
      inputSchema: { type: 'object', properties: { domain: domainProp }, required: ['domain'], additionalProperties: false },
      annotations: { title: 'Check Microsoft 365 DNS', ...readOnly },
      async run({ domain }) {
        const r = await checkM365Dns(domain);
        return { text: renderM365Dns(r), data: r };
      },
    },
    {
      name: 'get_entra_app_config',
      title: 'Get Entra ID app config',
      description: 'Looks up the tenant for a domain and returns ready-to-use Entra ID (Azure AD) app registration settings: tenant ID, authority URL, and config snippets for .env files, MSAL.js (browser), MSAL Node, MSAL Python and Microsoft.Identity.Web (.NET). Set multi_tenant to true for apps any work or school account can use.',
      inputSchema: {
        type: 'object',
        properties: {
          domain: domainProp,
          language: { type: 'string', enum: ['all', 'env', 'javascript', 'node', 'python', 'dotnet'], description: 'Which snippet to return. Default all.' },
          multi_tenant: { type: 'boolean', description: 'Use the "organizations" authority for a multi-tenant app. Default false.' },
        },
        required: ['domain'],
        additionalProperties: false,
      },
      annotations: { title: 'Get Entra ID app config', ...readOnly },
      async run(args) {
        const r = await entraAppConfig(args.domain, args);
        return { text: renderEntra(r), data: r };
      },
    },
  ],
};
