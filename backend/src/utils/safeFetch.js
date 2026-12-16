const dns = require('node:dns').promises;
const http = require('node:http');
const https = require('node:https');
const net = require('node:net');

const timeoutMs = () => Math.min(Math.max(Number(process.env.FETCH_TIMEOUT_MS) || 12000, 1000), 30000);
const maxBytes = 3 * 1024 * 1024;
const redirectLimit = 5;

function ipv4IsPublic(address) {
  const parts = address.split('.').map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b] = parts;
  return !(
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) ||
    (a === 192 && b === 88 && parts[2] === 99) ||
    (a === 198 && (b === 18 || b === 19)) || (a === 198 && b === 51 && parts[2] === 100) ||
    (a === 203 && b === 0 && parts[2] === 113)
  );
}

function ipv6IsPublic(address) {
  const value = address.toLowerCase().split('%')[0];
  if (value.startsWith('::ffff:')) {
    const mapped = value.slice(7);
    if (net.isIPv4(mapped)) return ipv4IsPublic(mapped);
    const hex = mapped.split(':');
    if (hex.length === 2) {
      const high = parseInt(hex[0], 16);
      const low = parseInt(hex[1], 16);
      return ipv4IsPublic(`${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`);
    }
    return false;
  }
  const [left, right = ''] = value.split('::');
  const leftSegments = left ? left.split(':') : [];
  const rightSegments = right ? right.split(':') : [];
  const gap = 8 - leftSegments.length - rightSegments.length;
  const segments = [...leftSegments, ...Array(Math.max(gap, 0)).fill('0'), ...rightSegments]
    .map((segment) => Number.parseInt(segment || '0', 16));
  if (segments.length !== 8 || segments.some((segment) => !Number.isInteger(segment))) return false;
  const firstSegment = segments[0];
  if (firstSegment < 0x2000 || firstSegment > 0x3fff) return false;
  if (firstSegment === 0x2001 && ((segments[1] & 0xfe00) === 0 || segments[1] === 0x0db8)) return false;
  if (firstSegment === 0x2002 || firstSegment === 0x3fff) return false;
  return true;
}

function isPublicAddress(address) {
  const family = net.isIP(address);
  if (family === 4) return ipv4IsPublic(address);
  if (family === 6) return ipv6IsPublic(address);
  return false;
}

async function resolvePublicHost(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (host === 'localhost' || ['.localhost', '.local', '.internal', '.test', '.invalid', '.example'].some((suffix) => host.endsWith(suffix))) {
    throw Object.assign(new Error('Internal network destinations are not allowed'), { status: 400 });
  }
  if (net.isIP(host)) {
    if (!isPublicAddress(host)) throw Object.assign(new Error('Private or reserved IP addresses are not allowed'), { status: 400 });
    return { address: host, family: net.isIP(host) };
  }
  let records;
  try {
    records = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    throw Object.assign(new Error('Host could not be resolved'), { status: 400 });
  }
  if (!records.length || records.some((record) => !isPublicAddress(record.address))) {
    throw Object.assign(new Error('Host resolves to a private or reserved address'), { status: 400 });
  }
  return records[0];
}

async function requestOnce(url, pinnedAddress, headers) {
  const transport = url.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const request = transport.request(url, {
      method: 'GET',
      headers,
      lookup: (hostname, options, callback) => {
        if (typeof options === 'function') {
          callback = options;
          options = {};
        }
        if (options?.all) callback(null, [pinnedAddress]);
        else callback(null, pinnedAddress.address, pinnedAddress.family);
      },
      agent: false,
    }, (response) => {
      const status = response.statusCode || 0;
      if (status >= 300 && status < 400 && response.headers.location) {
        response.resume();
        return resolve({ redirect: new URL(response.headers.location, url).toString() });
      }
      if (status < 200 || status >= 300) {
        response.resume();
        return reject(Object.assign(new Error(`Upstream returned HTTP ${status}`), { status: 502, upstreamStatus: status }));
      }
      const chunks = [];
      let total = 0;
      response.on('data', (chunk) => {
        total += chunk.length;
        if (total > maxBytes) {
          request.destroy(new Error('Upstream response exceeds the 3 MB limit'));
          return;
        }
        chunks.push(chunk);
      });
      response.on('end', () => resolve({
        body: Buffer.concat(chunks).toString('utf8'),
        contentType: response.headers['content-type'] || '',
        finalUrl: url.toString(),
      }));
      response.on('error', reject);
    });
    request.setTimeout(timeoutMs(), () => request.destroy(new Error('Upstream request timed out')));
    request.on('error', reject);
    request.end();
  });
}

async function safeFetch(input, headers = {}, redirects = 0) {
  let url;
  try {
    url = new URL(input);
  } catch {
    throw Object.assign(new Error('A valid absolute URL is required'), { status: 400 });
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw Object.assign(new Error('Only credential-free HTTP(S) URLs are allowed'), { status: 400 });
  }
  const address = await resolvePublicHost(url.hostname);
  const response = await requestOnce(url, address, {
    'user-agent': process.env.BOT_USER_AGENT || 'WebsiteUpdateAggregator/1.0',
    accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.5',
    ...headers,
  });
  if (response.redirect) {
    if (redirects >= redirectLimit) throw Object.assign(new Error('Too many upstream redirects'), { status: 502 });
    const target = new URL(response.redirect);
    const redirectHeaders = { ...headers };
    if (target.origin !== url.origin) {
      Object.keys(redirectHeaders).forEach((name) => {
        if (['authorization', 'cookie', 'proxy-authorization'].includes(name.toLowerCase())) delete redirectHeaders[name];
      });
    }
    return safeFetch(response.redirect, redirectHeaders, redirects + 1);
  }
  return response;
}

module.exports = { safeFetch, isPublicAddress, resolvePublicHost };
