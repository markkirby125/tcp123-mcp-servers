// M365 Tenant Lookup: what Microsoft and public DNS say about a domain's
// Microsoft 365 / Entra ID set-up. Only public, unauthenticated endpoints are
// used, and nothing about individual user accounts is ever checked.

import { normaliseDomain, safeResolve } from './dns.js';

const PAGE_URL = 'https://tcp123.uk/tools/m365-tenant-lookup/';
const LOGIN = 'https://login.microsoftonline.com';
const UA = 'TCP123-M365TenantLookup/1.0 (+https://tcp123.uk/tools/m365-tenant-lookup/)';
const GUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

async function getJson(url) {
  const res = await fetch(url, { headers: { accept: 'application/json', 'user-agent': UA }, signal: AbortSignal.timeout(8000) });
  let json = null;
  try { json = await res.json(); } catch { json = null; }
  return { status: res.status, json };
}

export async function lookupTenant(input) {
  const domain = normaliseDomain(input);
  const [oidc, realm] = await Promise.all([
    getJson(`${LOGIN}/${encodeURIComponent(domain)}/v2.0/.well-known/openid-configuration`),
    getJson(`${LOGIN}/getuserrealm.srf?login=${encodeURIComponent(`user@${domain}`)}&json=1`),
  ]);

  const r = realm.json || {};
  const result = { domain, onMicrosoft365: false, reportUrl: PAGE_URL };

  if (oidc.status === 200 && oidc.json && oidc.json.issuer) {
    const tenantId = (oidc.json.issuer.match(GUID) || [])[0] || null;
    const cloud = oidc.json.cloud_instance_name || 'microsoftonline.com';
    Object.assign(result, {
      onMicrosoft365: true,
      tenantId,
      cloudInstance: cloud,
      tenantRegionScope: oidc.json.tenant_region_scope || null,
      tenantRegionSubScope: oidc.json.tenant_region_sub_scope || null,
      authority: `https://login.${cloud}/${tenantId}`,
      endpoints: {
        issuer: oidc.json.issuer,
        authorization: oidc.json.authorization_endpoint,
        token: oidc.json.token_endpoint,
        jwks: oidc.json.jwks_uri,
        openidConfiguration: `https://login.${cloud}/${tenantId}/v2.0/.well-known/openid-configuration`,
      },
    });
  }

  const ns = r.NameSpaceType || 'Unknown';
  result.signIn = ns === 'Managed' ? 'managed' : ns === 'Federated' ? 'federated' : 'unknown';
  if (r.FederationBrandName) result.organisationName = r.FederationBrandName;
  if (ns === 'Federated' && r.AuthURL) {
    try { result.federationHost = new URL(r.AuthURL).hostname; } catch { result.federationHost = null; }
    result.federationProvider = guessIdp(result.federationHost || r.AuthURL);
  }
  if (!result.onMicrosoft365 && ns !== 'Unknown') result.onMicrosoft365 = true; // realm known but OIDC blocked
  return result;
}

function guessIdp(host = '') {
  const h = host.toLowerCase();
  if (h.includes('okta')) return 'Okta';
  if (h.includes('ping')) return 'Ping Identity';
  if (h.includes('onelogin')) return 'OneLogin';
  if (h.includes('duo')) return 'Duo';
  if (h.includes('google')) return 'Google';
  if (h.includes('adfs') || h.includes('sts') || h.includes('fs.')) return 'AD FS (probably)';
  return 'another identity provider';
}

// ---------- DNS checks for Microsoft 365 services ----------

export async function checkM365Dns(input) {
  const domain = normaliseDomain(input);
  const q = (name, type) => safeResolve(name, type);
  const [mx, txt, autod, sel1, sel2, lync, sip, sipTls, sipFed, entReg, entEnr, dmarc, mtaSts] = await Promise.all([
    q(domain, 'MX'), q(domain, 'TXT'), q(`autodiscover.${domain}`, 'CNAME'),
    q(`selector1._domainkey.${domain}`, 'CNAME'), q(`selector2._domainkey.${domain}`, 'CNAME'),
    q(`lyncdiscover.${domain}`, 'CNAME'), q(`sip.${domain}`, 'CNAME'),
    q(`_sip._tls.${domain}`, 'SRV'), q(`_sipfederationtls._tcp.${domain}`, 'SRV'),
    q(`enterpriseregistration.${domain}`, 'CNAME'), q(`enterpriseenrollment.${domain}`, 'CNAME'),
    q(`_dmarc.${domain}`, 'TXT'), q(`_mta-sts.${domain}`, 'TXT'),
  ]);

  const checks = [];
  const add = (area, name, status, found, expected, note) => checks.push({ area, name, status, found, expected, note });
  const dashed = `${domain.replace(/\./g, '-')}.mail.protection.outlook.com`;

  // Mail routing
  const mxHosts = mx.answers.sort((a, b) => a.preference - b.preference).map((m) => m.exchange);
  const mailProvider = mxProvider(mxHosts);
  if (!mxHosts.length) {
    add('Mail', 'MX', 'missing', null, `0 ${dashed} (use the exact value from the Microsoft 365 admin centre)`, 'The domain cannot receive email.');
  } else if (mailProvider === 'Microsoft 365') {
    add('Mail', 'MX', 'ok', mxHosts.join(', '), null, 'Mail is delivered straight to Exchange Online.');
  } else {
    add('Mail', 'MX', 'info', mxHosts.join(', '), null, `Mail goes to ${mailProvider} first.${mailProvider === 'Google Workspace' ? '' : ' If that is a filtering gateway in front of Microsoft 365, this is expected.'}`);
  }

  const txts = txt.answers;
  const spf = txts.find((t) => /^v=spf1/i.test(t));
  const msVerify = txts.filter((t) => /^MS=ms\d+/i.test(t));
  if (!spf) {
    add('Mail', 'SPF', 'missing', null, 'v=spf1 include:spf.protection.outlook.com -all', 'Without SPF, receiving servers cannot tell which servers may send for the domain.');
  } else if (/include:spf\.protection\.outlook\.com/i.test(spf)) {
    add('Mail', 'SPF', 'ok', spf, null, 'Includes Microsoft 365.');
  } else {
    add('Mail', 'SPF', mailProvider === 'Microsoft 365' ? 'warning' : 'info', spf, 'add include:spf.protection.outlook.com', 'Microsoft 365 is not in the SPF record, so mail sent from Exchange Online may fail SPF.');
  }
  add('Tenant', 'Domain verification TXT', msVerify.length ? 'ok' : 'info', msVerify.join(', ') || null, null,
    msVerify.length ? 'An MS= verification record is still published. It can be removed once the domain shows as verified in the tenant.' : 'No MS= verification record (normal once a domain has been verified).');

  const autoTarget = autod.answers[autod.answers.length - 1];
  add('Mail', 'Autodiscover', autoTarget === 'autodiscover.outlook.com' ? 'ok' : (mailProvider === 'Microsoft 365' ? 'missing' : 'info'),
    autoTarget || null, `autodiscover.${domain} CNAME autodiscover.outlook.com`, 'Outlook uses this to find the mailbox settings automatically.');

  const dkimOk = (r) => r.answers.some((t) => /onmicrosoft\.com$|dkim\.mail\.microsoft$/i.test(t));
  const dkimFound = [...sel1.answers, ...sel2.answers];
  add('Mail', 'DKIM (selector1 / selector2)', dkimOk(sel1) && dkimOk(sel2) ? 'ok' : (mailProvider === 'Microsoft 365' ? 'missing' : 'info'),
    dkimFound.join(', ') || null,
    'CNAMEs shown in Microsoft Defender > Email authentication > DKIM for this domain',
    'Microsoft 365 signs with its own onmicrosoft.com key until these CNAMEs are added and DKIM is enabled for the domain.');

  const dmarcRec = dmarc.answers.find((t) => /^v=DMARC1/i.test(t));
  add('Mail', 'DMARC', dmarcRec ? (/p=(quarantine|reject)/i.test(dmarcRec) ? 'ok' : 'warning') : 'missing', dmarcRec || null,
    `_dmarc.${domain} TXT "v=DMARC1; p=none; rua=mailto:dmarc@${domain}" to start`,
    'For a scored SPF, DKIM and DMARC check, use Email Score UK: https://emailscore.uk/');
  add('Mail', 'MTA-STS', mtaSts.answers.some((t) => /^v=STSv1/i.test(t)) ? 'ok' : 'info', mtaSts.answers[0] || null, null,
    'Optional. Makes other servers use TLS when delivering mail to you. Exchange Online supports it for inbound mail.');

  // Teams / Skype for Business legacy records
  const lyncT = lync.answers[lync.answers.length - 1];
  const sipT = sip.answers[sip.answers.length - 1];
  const legacy = [
    lyncT && `lyncdiscover -> ${lyncT}`, sipT && `sip -> ${sipT}`,
    sipTls.answers[0] && `_sip._tls -> ${sipTls.answers[0].target}:${sipTls.answers[0].port}`,
    sipFed.answers[0] && `_sipfederationtls._tcp -> ${sipFed.answers[0].target}:${sipFed.answers[0].port}`,
  ].filter(Boolean);
  add('Teams', 'Skype for Business records', 'info', legacy.join('; ') || null, null,
    legacy.length ? 'Legacy Skype for Business records are present. Teams-only tenants do not need them; check they still point at Microsoft before removing.' : 'None found. Teams-only tenants do not need them.');

  // Device enrolment
  const regT = entReg.answers[entReg.answers.length - 1];
  const enrT = entEnr.answers[entEnr.answers.length - 1];
  add('Devices', 'enterpriseregistration', regT === 'enterpriseregistration.windows.net' ? 'ok' : 'info', regT || null,
    `enterpriseregistration.${domain} CNAME enterpriseregistration.windows.net`, 'Helps Windows devices register with Entra ID using the domain name.');
  add('Devices', 'enterpriseenrollment', enrT === 'enterpriseenrollment.manage.microsoft.com' ? 'ok' : 'info', enrT || null,
    `enterpriseenrollment.${domain} CNAME enterpriseenrollment.manage.microsoft.com`, 'Lets users enrol devices in Intune with just their email address.');

  return { domain, mailProvider, checks, reportUrl: PAGE_URL };
}

function mxProvider(hosts) {
  const all = hosts.join(' ');
  if (/mail\.protection\.outlook\.com|mx\.microsoft/i.test(all)) return 'Microsoft 365';
  if (/google\.com|googlemail\.com/i.test(all)) return 'Google Workspace';
  if (/mimecast/i.test(all)) return 'Mimecast';
  if (/pphosted|proofpoint/i.test(all)) return 'Proofpoint';
  if (/barracuda/i.test(all)) return 'Barracuda';
  if (/messagelabs|symantec/i.test(all)) return 'Symantec Email Security';
  if (/mx\.cloudflare\.net/i.test(all)) return 'Cloudflare Email Routing';
  if (/zoho/i.test(all)) return 'Zoho Mail';
  if (/secureserver\.net/i.test(all)) return 'GoDaddy';
  if (/ionos|1and1/i.test(all)) return 'IONOS';
  return hosts.length ? 'another provider' : 'nobody';
}

// ---------- Entra app registration config ----------

export async function entraAppConfig(input, { language = 'all', multi_tenant: multiTenant = false } = {}) {
  const t = await lookupTenant(input);
  if (!t.tenantId && !multiTenant) {
    return { ...t, error: `${t.domain} is not linked to a Microsoft Entra ID (Microsoft 365) tenant, so there is no tenant ID to use. For an app that any work or school account can sign in to, ask again with multi_tenant set to true.` };
  }
  const tenantSegment = multiTenant ? 'organizations' : t.tenantId;
  const cloud = t.cloudInstance || 'microsoftonline.com';
  const authority = `https://login.${cloud}/${tenantSegment}`;
  const snippets = {
    env: `AZURE_TENANT_ID=${tenantSegment}\nAZURE_CLIENT_ID=<application (client) ID from the app registration>\nAZURE_AUTHORITY=${authority}\n# AZURE_CLIENT_SECRET=<only for confidential apps; keep it out of source control>`,
    javascript: `// @azure/msal-browser (single-page app)\nexport const msalConfig = {\n  auth: {\n    clientId: '<application (client) ID>',\n    authority: '${authority}',\n    redirectUri: window.location.origin,\n  },\n  cache: { cacheLocation: 'sessionStorage' },\n};\nexport const loginRequest = { scopes: ['User.Read'] };`,
    node: `// @azure/msal-node (server or daemon app)\nimport { ConfidentialClientApplication } from '@azure/msal-node';\n\nconst cca = new ConfidentialClientApplication({\n  auth: {\n    clientId: process.env.AZURE_CLIENT_ID,\n    authority: '${authority}',\n    clientSecret: process.env.AZURE_CLIENT_SECRET,\n  },\n});\nconst token = await cca.acquireTokenByClientCredential({ scopes: ['https://graph.microsoft.com/.default'] });`,
    python: `# msal (pip install msal)\nimport os, msal\n\napp = msal.ConfidentialClientApplication(\n    os.environ["AZURE_CLIENT_ID"],\n    authority="${authority}",\n    client_credential=os.environ["AZURE_CLIENT_SECRET"],\n)\nresult = app.acquire_token_for_client(scopes=["https://graph.microsoft.com/.default"])`,
    dotnet: `// appsettings.json for Microsoft.Identity.Web\n{\n  "AzureAd": {\n    "Instance": "https://login.${cloud}/",\n    "TenantId": "${tenantSegment}",\n    "ClientId": "<application (client) ID>",\n    "CallbackPath": "/signin-oidc"\n  }\n}`,
  };
  const lang = String(language || 'all').toLowerCase();
  const chosen = lang === 'all' ? snippets : (snippets[lang] ? { [lang]: snippets[lang] } : null);
  if (!chosen) throw new Error(`Unknown language "${language}". Use one of: all, ${Object.keys(snippets).join(', ')}.`);
  return { ...t, multiTenant, authority, snippets: chosen };
}

// ---------- plain-text rendering ----------

export function renderTenant(t) {
  if (!t.onMicrosoft365) {
    return [`${t.domain} is not linked to a Microsoft 365 / Entra ID tenant.`, '',
      'Microsoft does not recognise the domain, so it is not a verified domain in any tenant. It may use Google Workspace or another provider (check_m365_dns shows where its mail goes).',
      '', `About this tool: ${t.reportUrl}`].join('\n');
  }
  const lines = [`${t.domain} is on Microsoft 365.`, ''];
  if (t.organisationName) lines.push(`- Organisation name in Microsoft: ${t.organisationName}`);
  if (t.tenantId) lines.push(`- Tenant ID: ${t.tenantId}`);
  lines.push(`- Sign-in: ${t.signIn === 'managed' ? 'managed (passwords checked by Entra ID: cloud-only, password hash sync or pass-through)' : t.signIn === 'federated' ? `federated to ${t.federationProvider}${t.federationHost ? ` (${t.federationHost})` : ''}` : 'unknown'}`);
  if (t.tenantRegionScope) lines.push(`- Tenant region scope: ${t.tenantRegionScope}${t.tenantRegionSubScope ? ` / ${t.tenantRegionSubScope}` : ''}`);
  if (t.cloudInstance && t.cloudInstance !== 'microsoftonline.com') lines.push(`- Cloud: ${t.cloudInstance} (national or government cloud)`);
  if (t.authority) lines.push(`- Authority URL: ${t.authority}`);
  if (t.endpoints) lines.push(`- OpenID configuration: ${t.endpoints.openidConfiguration}`, `- Token endpoint: ${t.endpoints.token}`, `- JWKS: ${t.endpoints.jwks}`);
  lines.push('', 'All of this is public information that Microsoft publishes for any verified domain.', `About this tool: ${t.reportUrl}`);
  return lines.join('\n');
}

export function renderM365Dns(r) {
  const label = { ok: 'OK', missing: 'MISSING', warning: 'CHECK', info: 'INFO' };
  const lines = [`Microsoft 365 DNS for ${r.domain} (mail handled by ${r.mailProvider})`, ''];
  let area = '';
  for (const c of r.checks) {
    if (c.area !== area) { area = c.area; lines.push(`${area}:`); }
    lines.push(`- [${label[c.status]}] ${c.name}${c.found ? `: ${c.found}` : ''}. ${c.note}${c.status !== 'ok' && c.expected ? ` Expected: ${c.expected}` : ''}`);
  }
  lines.push('', `About this tool: ${r.reportUrl}`);
  if (r.checks.some((c) => c.status === 'missing' && c.area === 'Mail')) {
    lines.push('Moving to Microsoft 365 or tidying up after a move? TCP123 IT Services (Ascot, UK) does Microsoft 365 migrations: https://tcp123.uk/');
  }
  return lines.join('\n');
}

export function renderEntra(r) {
  if (r.error) return `${r.error}\n\nAbout this tool: ${r.reportUrl}`;
  const lines = [`Entra ID app config for ${r.domain}${r.multiTenant ? ' (multi-tenant: any work or school account)' : ''}`, ''];
  if (r.tenantId) lines.push(`Tenant ID: ${r.tenantId}`);
  lines.push(`Authority: ${r.authority}`, '');
  const fence = { env: 'bash', javascript: 'javascript', node: 'javascript', python: 'python', dotnet: 'json' };
  for (const [k, v] of Object.entries(r.snippets)) lines.push(`${k}:`, '```' + fence[k], v, '```', '');
  lines.push('Replace <application (client) ID> with the value from Entra admin centre > App registrations. Never commit client secrets.');
  lines.push(`About this tool: ${r.reportUrl}`);
  return lines.join('\n');
}
