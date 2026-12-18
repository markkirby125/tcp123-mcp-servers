// DNS over HTTPS helpers (Cloudflare 1.1.1.1 JSON API).
// Every lookup is bounded by a timeout and never throws for NXDOMAIN:
// callers get { status, ad, answers } and decide what a missing record means.

const TYPE_CODES = {
  A: 1, NS: 2, CNAME: 5, SOA: 6, MX: 15, TXT: 16, AAAA: 28, SRV: 33, DS: 43, CAA: 257,
};

const DOH_URL = 'https://cloudflare-dns.com/dns-query';

export const RCODE = { NOERROR: 0, SERVFAIL: 2, NXDOMAIN: 3 };

export async function resolve(name, type, timeoutMs = 5000) {
  const url = `${DOH_URL}?name=${encodeURIComponent(name)}&type=${type}&do=1`;
  const res = await fetch(url, {
    headers: { accept: 'application/dns-json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`DNS lookup for ${name} (${type}) failed with HTTP ${res.status}`);
  const json = await res.json();
  const code = TYPE_CODES[type];
  const records = (json.Answer || []).filter((a) => a.type === code);
  return {
    status: json.Status,
    ad: Boolean(json.AD),
    answers: records.map((a) => cleanData(type, a.data)),
    chain: json.Answer || [],
  };
}

// Same as resolve() but returns an empty result instead of throwing.
export async function safeResolve(name, type) {
  try {
    return await resolve(name, type);
  } catch (err) {
    return { status: -1, ad: false, answers: [], chain: [], error: String(err.message || err) };
  }
}

function cleanData(type, data) {
  if (type === 'TXT') {
    // "part one" "part two" -> part onepart two
    return data.replace(/^"|"$/g, '').replace(/"\s+"/g, '');
  }
  if (type === 'CNAME' || type === 'NS') return data.replace(/\.$/, '').toLowerCase();
  if (type === 'MX') {
    const [pref, host] = data.split(/\s+/);
    return { preference: Number(pref), exchange: (host || '').replace(/\.$/, '').toLowerCase() };
  }
  if (type === 'SRV') {
    const [priority, weight, port, target] = data.split(/\s+/);
    return { priority: Number(priority), weight: Number(weight), port: Number(port), target: (target || '').replace(/\.$/, '').toLowerCase() };
  }
  if (type === 'CAA') return parseCaa(data);
  return data;
}

// CAA comes back either in presentation form (0 issue "letsencrypt.org")
// or as RFC 3597 hex (\# 22 00 05 69 73 73 75 65 ...). Handle both.
function parseCaa(data) {
  const hex = data.match(/^\\#\s+\d+\s+([0-9a-fA-F\s]+)$/);
  if (hex) {
    const bytes = hex[1].replace(/\s+/g, '').match(/.{2}/g).map((h) => parseInt(h, 16));
    const flags = bytes[0];
    const tagLen = bytes[1];
    const tag = String.fromCharCode(...bytes.slice(2, 2 + tagLen));
    const value = String.fromCharCode(...bytes.slice(2 + tagLen));
    return { flags, tag: tag.toLowerCase(), value };
  }
  const m = data.match(/^(\d+)\s+(\S+)\s+"?(.*?)"?$/);
  if (m) return { flags: Number(m[1]), tag: m[2].toLowerCase(), value: m[3] };
  return { flags: 0, tag: 'unknown', value: data };
}

// Normalise user input ("https://www.Example.co.uk/path") to a bare hostname,
// and refuse anything that is not a public DNS name.
export function normaliseDomain(input) {
  if (typeof input !== 'string' || !input.trim()) {
    throw new Error('Please give a domain name, for example example.co.uk.');
  }
  let host = input.trim().toLowerCase();
  host = host.replace(/^[a-z][a-z0-9+.-]*:\/\//, ''); // scheme
  host = host.replace(/^[^@/]*@/, ''); // user@ or email address
  host = host.split(/[/?#]/)[0]; // path, query, fragment
  host = host.replace(/:\d+$/, ''); // port
  host = host.replace(/\.$/, '');
  if (host.length > 253) throw new Error('That domain name is too long.');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':') || host.startsWith('[')) {
    throw new Error('Please give a domain name, not an IP address.');
  }
  const labels = host.split('.');
  const labelOk = (l) => /^(?!-)[a-z0-9-]{1,63}(?<!-)$/.test(l) || /^xn--[a-z0-9-]{1,59}$/.test(l);
  if (labels.length < 2 || !labels.every(labelOk) || /^\d+$/.test(labels[labels.length - 1])) {
    throw new Error(`"${input}" is not a valid domain name.`);
  }
  const blocked = ['localhost', 'local', 'internal', 'lan', 'home', 'corp', 'test', 'invalid', 'example', 'onion'];
  if (blocked.includes(labels[labels.length - 1])) {
    throw new Error(`"${host}" is not a public domain name.`);
  }
  return host;
}
