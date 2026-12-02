/**
 * SSRF protection, endpoint/proxy URL validation, macOS scutil proxy cache,
 * and HTTP/CONNECT tunnel transport with timeout & abort cleanup.
 */
import { execFileSync } from 'node:child_process';
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';
import { readResponseTextBounded } from '../shared/bounded-io.mjs';
import {
  BLOCKED_METADATA_HOSTS,
  DEFAULT_TIMEOUT_MS,
  MAC_PROXY_CACHE_TTL_MS,
  MAX_RESPONSE_BYTES,
  PROXY_MODES,
  getEnvCI,
} from './constants.mjs';

let macProxyCache = { at: 0, data: null };

export function isLoopbackHost(hostname) {
  const h = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return false;
  return h === 'localhost' || h === '::1' || h === '127.0.0.1' || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h);
}

function isBlockedIpv4Octets(a, b, c, d, { allowPrivateLocal = false, allowBenchmarkRange = false } = {}) {
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 100 && b === 100 && c === 100 && d === 200) return true; // Alibaba Cloud metadata
  if (a >= 224) return true; // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved/broadcast
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // 192.0.0.0/24, TEST-NET-1
  if (!allowBenchmarkRange && a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmarking (also used as TUN Fake-IP for proxies)
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (allowPrivateLocal) return false;

  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 10) return true; // 10.0.0.0/8 RFC1918
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 RFC1918
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 RFC1918
  return false;
}

function parseIpv6ToWords(bare) {
  const halves = bare.split('::');
  if (halves.length > 2) return null;
  const parseSide = (str) => {
    if (!str) return [];
    const parts = str.split(':');
    const out = [];
    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i];
      if (!part) return null;
      if (part.includes('.')) {
        if (i !== parts.length - 1 || !net.isIPv4(part)) return null;
        const oct = part.split('.').map(Number);
        out.push(((oct[0] << 8) | oct[1]) >>> 0, ((oct[2] << 8) | oct[3]) >>> 0);
      } else if (/^[0-9a-f]{1,4}$/i.test(part)) {
        out.push(Number.parseInt(part, 16));
      } else {
        return null;
      }
    }
    return out;
  };
  const left = parseSide(halves[0]);
  if (!left) return null;
  if (halves.length === 1) return left.length === 8 ? left : null;
  const right = parseSide(halves[1]);
  if (!right) return null;
  const fill = 8 - (left.length + right.length);
  if (fill < 1) return null;
  return [...left, ...new Array(fill).fill(0), ...right];
}

function isNat64Words(words) {
  return Boolean(
    Array.isArray(words) &&
      words.length === 8 &&
      words[0] === 0x0064 &&
      words[1] === 0xff9b &&
      words[2] === 0 &&
      words[3] === 0 &&
      words[4] === 0 &&
      words[5] === 0
  );
}

function extractEmbeddedIpv4Octets(words) {
  if (!Array.isArray(words) || words.length !== 8) return null;
  const isAllZeroPrefix5 =
    words[0] === 0 && words[1] === 0 && words[2] === 0 && words[3] === 0 && words[4] === 0;
  if ((isAllZeroPrefix5 && (words[5] === 0xffff || words[5] === 0)) || isNat64Words(words)) {
    return [
      (words[6] >>> 8) & 0xff,
      words[6] & 0xff,
      (words[7] >>> 8) & 0xff,
      words[7] & 0xff,
    ];
  }
  return null;
}

function isBenchmarkFakeIp(rawIp) {
  const bare = String(rawIp || '').trim().replace(/^\[|\]$/g, '').split('%')[0].toLowerCase();
  if (!bare) return false;
  if (net.isIPv4(bare)) {
    const [a, b] = bare.split('.').map(Number);
    return a === 198 && (b === 18 || b === 19);
  }
  if (!net.isIPv6(bare)) return false;
  const words = parseIpv6ToWords(bare);
  const embedded = extractEmbeddedIpv4Octets(words);
  return Boolean(embedded && embedded[0] === 198 && (embedded[1] === 18 || embedded[1] === 19));
}

export function isBlockedResolvedIp(rawIp, { allowPrivateLocal = false, allowBenchmarkRange = false } = {}) {
  const str = String(rawIp || '').trim().replace(/^\[|\]$/g, '');
  if (!str) return true;
  const zoneIdx = str.indexOf('%');
  const hasZone = zoneIdx >= 0;
  const bare = (hasZone ? str.slice(0, zoneIdx) : str).toLowerCase();
  if (!bare) return true;

  if (net.isIPv4(bare)) {
    const [a, b, c, d] = bare.split('.').map(Number);
    return isBlockedIpv4Octets(a, b, c, d, { allowPrivateLocal, allowBenchmarkRange });
  }
  if (!net.isIPv6(bare)) return true;

  const words = parseIpv6ToWords(bare);
  if (!words) return true;

  const isAllZeroPrefix5 = words[0] === 0 && words[1] === 0 && words[2] === 0 && words[3] === 0 && words[4] === 0;
  if (isAllZeroPrefix5 && words[5] === 0 && words[6] === 0 && words[7] === 0) return true; // ::
  if (isAllZeroPrefix5 && words[5] === 0 && words[6] === 0 && words[7] === 1) {
    return !allowPrivateLocal; // ::1 loopback
  }
  const embedded = extractEmbeddedIpv4Octets(words);
  if (embedded) {
    // NAT64 (64:ff9b::/96) translates remote addresses and must never inherit allowPrivateLocal.
    const allowEmbeddedPrivate = isNat64Words(words) ? false : allowPrivateLocal;
    return isBlockedIpv4Octets(embedded[0], embedded[1], embedded[2], embedded[3], {
      allowPrivateLocal: allowEmbeddedPrivate,
      allowBenchmarkRange,
    });
  }
  if ((words[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((words[0] & 0xff00) === 0xff00) return true; // ff00::/8 multicast
  if (hasZone) return !allowPrivateLocal;
  if (words[0] === 0x2001 && words[1] === 0x0db8) return true; // 2001:db8::/32 documentation
  if ((words[0] & 0xfe00) === 0xfc00) return !allowPrivateLocal; // fc00::/7 ULA
  return false;
}

export function isLoopbackOrPrivateHost(hostname) {
  const h = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return false;
  if (isLoopbackHost(h)) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  const m172 = h.match(/^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (m172) {
    const oct = Number(m172[1]);
    if (oct >= 16 && oct <= 31) return true;
  }
  if (net.isIPv6(h) && isBlockedResolvedIp(h, { allowPrivateLocal: true }) === false && isBlockedResolvedIp(h, { allowPrivateLocal: false }) === true) {
    return true;
  }
  return false;
}

function isBlockedMetadataHost(rawHost) {
  const host = String(rawHost || '').toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  return (
    !host ||
    BLOCKED_METADATA_HOSTS.has(host) ||
    host.startsWith('169.254.') ||
    /^fe[89ab][0-9a-f]:/i.test(host) ||
    host.startsWith('::ffff:169.254.') ||
    host.startsWith('::ffff:a9fe:') ||
    host === '::ffff:100.100.100.200' ||
    host === '::ffff:6464:64c8' ||
    host === '::ffff:0.0.0.0' ||
    host === '::ffff:0:0'
  );
}

export function validateEndpointUrl(rawUrl, { allowPrivateHttp = false } = {}) {
  const str = String(rawUrl || '').trim();
  if (!str || str.length > 512) {
    return { ok: false, error: 'Invalid or empty endpoint URL' };
  }
  let parsed;
  try {
    parsed = new URL(str);
  } catch {
    return { ok: false, error: 'Malformed endpoint URL' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: `Unsupported URL protocol: ${parsed.protocol}` };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Embedded URL credentials are not allowed' };
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (isBlockedMetadataHost(host)) {
    return { ok: false, error: `Blocked unsafe host: ${host}` };
  }
  const isLocal = isLoopbackOrPrivateHost(host);
  if (net.isIP(host) > 0) {
    const allowLocalIp = Boolean(allowPrivateHttp && isLocal);
    if (isBlockedResolvedIp(host, { allowPrivateLocal: allowLocalIp })) {
      return { ok: false, error: `Blocked unsafe host: ${host}` };
    }
  }
  if (parsed.protocol === 'http:' && !(allowPrivateHttp && isLocal)) {
    return { ok: false, error: 'HTTPS is required for non-local endpoints' };
  }
  return { ok: true, url: parsed.toString().replace(/\/+$/, ''), parsed, isLocal };
}

export function maskProxyUrl(rawUrl) {
  const str = String(rawUrl || '').trim();
  if (!str) return '';
  try {
    const parsed = new URL(str);
    if (parsed.username || parsed.password) {
      return `${parsed.protocol}//***@${parsed.host}${parsed.pathname === '/' ? '' : parsed.pathname}`;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return str.replace(/(https?:\/\/)[^/\s@]+@/gi, '$1***@');
  }
}

export function validateProxyUrl(rawUrl) {
  const str = String(rawUrl || '').trim();
  if (!str) return { ok: true, url: '' };
  if (str.length > 512 || /[\r\n\0]/.test(str)) {
    return { ok: false, error: 'Invalid proxy URL' };
  }
  let parsed;
  try {
    parsed = new URL(str);
  } catch {
    return { ok: false, error: 'Malformed proxy URL' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: `Unsupported proxy protocol: ${parsed.protocol} (only http:// or https:// allowed)` };
  }
  try {
    if (parsed.username) decodeURIComponent(parsed.username);
    if (parsed.password) decodeURIComponent(parsed.password);
  } catch {
    return { ok: false, error: 'Malformed percent-encoding in proxy credentials' };
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (isBlockedMetadataHost(host)) {
    return { ok: false, error: `Blocked unsafe proxy host: ${host}` };
  }
  return { ok: true, url: parsed.toString().replace(/\/+$/, ''), parsed };
}

function matchesNoProxy(targetParsed, noProxyRaw) {
  const raw = String(noProxyRaw || '').trim();
  if (!raw) return false;
  const targetHost = targetParsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const targetPort = targetParsed.port || (targetParsed.protocol === 'https:' ? '443' : '80');
  const entries = raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  for (const entry of entries) {
    if (entry === '*') return true;
    let hostPattern = entry;
    let portPattern = '';
    const bracketMatch = entry.match(/^\[([^\]]+)\](?::(\d+))?$/);
    if (bracketMatch) {
      hostPattern = bracketMatch[1];
      portPattern = bracketMatch[2] || '';
    } else if (entry.includes(':')) {
      const idx = entry.lastIndexOf(':');
      if (/^\d+$/.test(entry.slice(idx + 1))) {
        hostPattern = entry.slice(0, idx);
        portPattern = entry.slice(idx + 1);
      }
    }
    if (portPattern && portPattern !== targetPort) continue;
    const cleanPattern = hostPattern.replace(/^\*\./, '.');
    if (cleanPattern.startsWith('.')) {
      const bare = cleanPattern.slice(1);
      if (targetHost === bare || targetHost.endsWith(cleanPattern)) return true;
    } else if (targetHost === cleanPattern || targetHost.endsWith(`.${cleanPattern}`)) {
      return true;
    }
  }
  return false;
}

export function parseMacScutilProxyOutput(stdout) {
  const text = String(stdout || '');
  if (!text.trim()) return null;
  const readVal = (key) => {
    const m = text.match(new RegExp(`^\\s*${key}\\s*:\\s*(.+)$`, 'm'));
    return m ? m[1].trim() : '';
  };
  const httpEnable = readVal('HTTPEnable') === '1';
  const httpHost = readVal('HTTPProxy');
  const httpPort = readVal('HTTPPort');
  const httpsEnable = readVal('HTTPSEnable') === '1';
  const httpsHost = readVal('HTTPSProxy');
  const httpsPort = readVal('HTTPSPort');
  const httpUrl = httpEnable && httpHost && /^\d+$/.test(httpPort) ? `http://${httpHost}:${httpPort}` : '';
  const httpsUrl = httpsEnable && httpsHost && /^\d+$/.test(httpsPort) ? `http://${httpsHost}:${httpsPort}` : '';
  return { httpUrl, httpsUrl };
}

function readMacSystemProxy({ execFileSyncFn = execFileSync, nowFn = Date.now, bypassCache = false } = {}) {
  const now = nowFn();
  if (!bypassCache && macProxyCache.at > 0 && now - macProxyCache.at < MAC_PROXY_CACHE_TTL_MS) {
    return macProxyCache.data;
  }
  try {
    const out = execFileSyncFn('scutil', ['--proxy'], {
      encoding: 'utf8',
      timeout: 1500,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const parsed = parseMacScutilProxyOutput(out);
    if (!bypassCache) macProxyCache = { at: now, data: parsed };
    return parsed;
  } catch {
    if (!bypassCache) macProxyCache = { at: now, data: null };
    return null;
  }
}

export function resolveProxyForUrl(targetUrl, opts = {}) {
  const proxyMode = PROXY_MODES.includes(opts.proxyMode) ? opts.proxyMode : 'auto';
  if (proxyMode === 'off') return null;

  let targetParsed;
  try {
    targetParsed = targetUrl instanceof URL ? targetUrl : new URL(String(targetUrl || ''));
  } catch {
    return null;
  }
  // Keep loopback endpoints (e.g., local Ollama/LM Studio) direct in all proxy modes
  if (isLoopbackHost(targetParsed.hostname)) return null;

  if (proxyMode === 'custom') {
    const customRaw = String(opts.customProxyUrl || '').trim();
    if (!customRaw) return null;
    const v = validateProxyUrl(customRaw);
    return v.ok && v.url ? v.url : null;
  }

  const env = opts.env || process.env;
  const noProxy = getEnvCI(env, 'NO_PROXY');
  if (matchesNoProxy(targetParsed, noProxy)) return null;

  const isHttps = targetParsed.protocol === 'https:';
  const envCandidates = isHttps
    ? [getEnvCI(env, 'HTTPS_PROXY'), getEnvCI(env, 'ALL_PROXY'), getEnvCI(env, 'HTTP_PROXY')]
    : [getEnvCI(env, 'HTTP_PROXY'), getEnvCI(env, 'ALL_PROXY'), getEnvCI(env, 'HTTPS_PROXY')];
  for (const cand of envCandidates) {
    if (!cand) continue;
    const v = validateProxyUrl(cand);
    if (v.ok && v.url) return v.url;
  }

  const platform = opts.platform || process.platform;
  if (platform === 'darwin') {
    const sys = readMacSystemProxy({
      execFileSyncFn: opts.execFileSyncFn || execFileSync,
      nowFn: opts.nowFn || Date.now,
      bypassCache: Boolean(opts.execFileSyncFn),
    });
    if (sys) {
      const candidate = isHttps ? sys.httpsUrl || sys.httpUrl : sys.httpUrl;
      if (candidate) {
        const v = validateProxyUrl(candidate);
        if (v.ok && v.url) return v.url;
      }
    }
  }
  return null;
}

function defaultDnsLookupAll(hostname, opts) {
  return dns.promises.lookup(hostname, { all: true, verbatim: true, ...(opts || {}) });
}

export async function resolveVerifiedDnsAddress(
  hostname,
  { allowPrivateLocal = false, lookupFn = defaultDnsLookupAll } = {}
) {
  const hostBare = String(hostname || '').trim().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (!hostBare) {
    throw new Error('SSRF blocked: empty target host');
  }
  const ipKind = net.isIP(hostBare);
  if (ipKind > 0) {
    if (isBlockedResolvedIp(hostBare, { allowPrivateLocal })) {
      throw new Error(`SSRF blocked: target IP ${hostBare} is not allowed`);
    }
    return { address: hostBare, family: ipKind };
  }

  let records;
  try {
    const raw = await lookupFn(hostBare, { all: true, verbatim: true });
    records = Array.isArray(raw) ? raw : raw && raw.address ? [raw] : [];
  } catch (err) {
    throw new Error(`DNS resolution failed for ${hostBare}: ${err?.message || String(err)}`);
  }
  if (records.length === 0) {
    throw new Error(`DNS resolution returned no addresses for ${hostBare}`);
  }
  for (const rec of records) {
    const addr = String(rec?.address || '').trim();
    if (!addr || isBlockedResolvedIp(addr, { allowPrivateLocal })) {
      throw new Error(`SSRF blocked: resolved IP ${addr || 'unknown'} is not permitted for ${hostBare}`);
    }
  }
  const first = records[0];
  const addr = String(first.address).trim();
  const fam = Number(first.family) || net.isIP(addr) || 4;
  return { address: addr, family: fam };
}

function buildStreamResponseWrapper(
  res,
  {
    status,
    maxBytes,
    finishBodyLifecycle,
    setAbortBodyHandler,
    onAbortStream,
    unexpectedCloseMessage = 'Upstream stream closed unexpectedly',
  }
) {
  const headersApi = {
    get(name) {
      const key = String(name || '').toLowerCase();
      const val = res.headers?.[key];
      if (Array.isArray(val)) return val.join(', ');
      return val === undefined ? null : String(val);
    },
  };

  let totalBytes = 0;
  let streamClosed = false;
  const webStream = new ReadableStream({
    start(controller) {
      setAbortBodyHandler((err) => {
        if (streamClosed) return;
        streamClosed = true;
        finishBodyLifecycle(true);
        onAbortStream();
        try { controller.error(err); } catch {}
      });
      res.on('data', (chunk) => {
        if (streamClosed) return;
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalBytes += buf.length;
        if (totalBytes > maxBytes) {
          streamClosed = true;
          finishBodyLifecycle(true);
          try { res.destroy(); } catch {}
          controller.error(new Error(`Upstream response exceeds ${maxBytes} byte limit`));
          return;
        }
        controller.enqueue(buf);
      });
      res.on('end', () => {
        if (streamClosed) return;
        streamClosed = true;
        finishBodyLifecycle(true);
        try { controller.close(); } catch {}
      });
      res.on('close', () => {
        if (streamClosed) return;
        streamClosed = true;
        finishBodyLifecycle(true);
        try { controller.error(new Error(unexpectedCloseMessage)); } catch {}
      });
      res.on('error', (err) => {
        if (streamClosed) return;
        streamClosed = true;
        finishBodyLifecycle(true);
        try { controller.error(err); } catch {}
      });
    },
    cancel() {
      streamClosed = true;
      finishBodyLifecycle(true);
      onAbortStream();
    },
  });

  return {
    ok: status >= 200 && status < 300,
    status,
    headers: headersApi,
    body: webStream,
    async text() {
      return readResponseTextBounded({ headers: headersApi, body: webStream }, maxBytes);
    },
  };
}

export async function requestViaHttpProxy(
  targetUrl,
  init = {},
  {
    proxyUrl,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxBytes = MAX_RESPONSE_BYTES,
    allowPrivateHttp = true,
    tlsOptions = null,
    lookupFn = defaultDnsLookupAll,
    requireLocalDnsForProxy = false,
    trustProxyDns = false,
  } = {}
) {
  const targetVal = validateEndpointUrl(targetUrl, { allowPrivateHttp });
  if (!targetVal.ok) {
    return Promise.reject(new Error(targetVal.error));
  }
  const proxyVal = validateProxyUrl(proxyUrl);
  if (!proxyVal.ok || !proxyVal.parsed) {
    return Promise.reject(new Error(proxyVal.error || 'Invalid proxy URL'));
  }

  const target = targetVal.parsed;
  const proxy = proxyVal.parsed;
  const proxyHostBare = proxy.hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (net.isIP(proxyHostBare) > 0 && isBlockedResolvedIp(proxyHostBare, { allowPrivateLocal: true })) {
    return Promise.reject(new Error(`SSRF blocked: unsafe proxy IP ${proxyHostBare}`));
  }

  const isTrustedPolicyProxy = trustProxyDns === true;

  const targetHostBarePre = target.hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  let pinnedConnectIp = null;
  if (!isLoopbackOrPrivateHost(targetHostBarePre)) {
    if (net.isIP(targetHostBarePre) > 0) {
      if (isBlockedResolvedIp(targetHostBarePre, { allowPrivateLocal: false })) {
        return Promise.reject(new Error(`SSRF blocked: resolved IP ${targetHostBarePre} is not permitted via proxy`));
      }
      pinnedConnectIp = targetHostBarePre;
    } else {
      let records = null;
      let dnsErr = null;
      try {
        const raw = await lookupFn(targetHostBarePre, { all: true, verbatim: true });
        records = Array.isArray(raw) ? raw : raw && raw.address ? [raw] : [];
      } catch (err) {
        dnsErr = err;
      }

      if (dnsErr) {
        const errCode = String(dnsErr?.code || '');
        const canDelegateDns =
          !requireLocalDnsForProxy && isTrustedPolicyProxy && (errCode === 'ENOTFOUND' || errCode === 'EAI_AGAIN');
        if (!canDelegateDns) {
          return Promise.reject(
            new Error(`DNS resolution failed for proxy target ${targetHostBarePre}: ${dnsErr?.message || String(dnsErr)}`)
          );
        }
      } else if (!records || records.length === 0) {
        return Promise.reject(new Error(`SSRF blocked: empty DNS resolution for proxy target ${targetHostBarePre}`));
      } else {
        let firstVerifiedPublicIp = null;
        for (const rec of records) {
          const addr = String(rec?.address || '').trim();
          if (!addr || isBlockedResolvedIp(addr, { allowPrivateLocal: false, allowBenchmarkRange: true })) {
            return Promise.reject(
              new Error(`SSRF blocked: resolved IP ${addr || 'unknown'} is not permitted via proxy for ${targetHostBarePre}`)
            );
          }
          if (isBenchmarkFakeIp(addr)) {
            if (!isTrustedPolicyProxy) {
              return Promise.reject(
                new Error(`SSRF blocked: resolved Fake-IP ${addr} requires an explicitly trusted proxy (trustProxyDns)`)
              );
            }
          } else if (!firstVerifiedPublicIp) {
            firstVerifiedPublicIp = addr;
          }
        }
        // Prefer pinning a verified public IP whenever any non-Fake-IP record exists;
        // only fall back to delegating the hostname when every record is a Fake-IP under trustProxyDns.
        if (firstVerifiedPublicIp) {
          pinnedConnectIp = firstVerifiedPublicIp;
        }
      }
    }
  }
  const method = String(init.method || 'GET').toUpperCase();
  const headers = { ...(init.headers || {}) };
  const bodyBuf =
    init.body === undefined || init.body === null
      ? null
      : Buffer.isBuffer(init.body)
        ? init.body
        : Buffer.from(String(init.body), 'utf8');
  if (bodyBuf && !Object.keys(headers).some((k) => k.toLowerCase() === 'content-length')) {
    headers['Content-Length'] = String(bodyBuf.length);
  }
  let proxyAuth = '';
  if (proxy.username || proxy.password) {
    try {
      proxyAuth = `Basic ${Buffer.from(`${decodeURIComponent(proxy.username)}:${decodeURIComponent(proxy.password)}`).toString('base64')}`;
    } catch {
      return Promise.reject(new Error('Malformed proxy credentials'));
    }
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let timedOut = false;
    let proxyReq = null;
    let upstreamReq = null;
    let tunnelSocket = null;
    let tlsSocket = null;
    let timer = null;
    let abortBodyHandler = null;
    const signal = init.signal || null;

    const cleanupSockets = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (signal && onAbort) {
        try { signal.removeEventListener('abort', onAbort); } catch {}
      }
      try { upstreamReq?.destroy(); } catch {}
      try { proxyReq?.destroy(); } catch {}
      try { tlsSocket?.destroy(); } catch {}
      try { tunnelSocket?.destroy(); } catch {}
    };

    const fail = (err) => {
      const errorObj = err instanceof Error ? err : new Error(String(err || 'Proxy request failed'));
      if (settled) {
        if (abortBodyHandler) {
          const fn = abortBodyHandler;
          abortBodyHandler = null;
          fn(errorObj);
        } else {
          cleanupSockets();
        }
        return;
      }
      settled = true;
      cleanupSockets();
      reject(errorObj);
    };

    const onAbort = () => {
      fail(new Error(timedOut ? 'Request timed out' : 'Request aborted'));
    };

    if (signal?.aborted) {
      fail(new Error('Request aborted'));
      return;
    }
    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
    timer = setTimeout(() => {
      timedOut = true;
      fail(new Error('Request timed out'));
    }, Math.max(1, Number(timeoutMs) || DEFAULT_TIMEOUT_MS));

    const wrapIncomingResponse = (res) => {
      const status = Number(res.statusCode || 0);
      if (status >= 300 && status < 400) {
        try { res.destroy(); } catch {}
        fail(new Error(`Upstream redirect blocked (HTTP ${status})`));
        return;
      }
      const clHeader = res.headers?.['content-length'];
      if (clHeader !== undefined && clHeader !== null && String(clHeader).trim() !== '') {
        const cl = Number(clHeader);
        if (Number.isFinite(cl) && cl > maxBytes) {
          try { res.destroy(); } catch {}
          fail(new Error(`Upstream response exceeds ${maxBytes} byte limit`));
          return;
        }
      }

      if (settled) return;
      settled = true;
      // Keep timer and signal active until body completes so hanging streams abort and release sockets
      const finishBodyLifecycle = (destroyTunnel = false) => {
        abortBodyHandler = null;
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        if (signal && onAbort) {
          try { signal.removeEventListener('abort', onAbort); } catch {}
        }
        if (destroyTunnel) {
          try { tlsSocket?.destroy(); } catch {}
          try { tunnelSocket?.destroy(); } catch {}
        }
      };

      resolve(
        buildStreamResponseWrapper(res, {
          status,
          maxBytes,
          finishBodyLifecycle,
          setAbortBodyHandler: (fn) => {
            abortBodyHandler = fn;
          },
          onAbortStream: () => {
            try { res.destroy(); } catch {}
            try { upstreamReq?.destroy(); } catch {}
          },
          unexpectedCloseMessage: 'Upstream proxy stream closed unexpectedly',
        })
      );
    };

    try {
      const proxyPort = Number(proxy.port || (proxy.protocol === 'https:' ? 443 : 80));
      const proxyTransport = proxy.protocol === 'https:' ? https : http;

      if (target.protocol === 'http:') {
        const reqHeaders = { ...headers, Host: target.host };
        if (proxyAuth) reqHeaders['Proxy-Authorization'] = proxyAuth;
        let forwardUrl = target.toString();
        if (pinnedConnectIp) {
          const pinnedParsed = new URL(forwardUrl);
          pinnedParsed.hostname = pinnedConnectIp.includes(':') ? `[${pinnedConnectIp}]` : pinnedConnectIp;
          forwardUrl = pinnedParsed.toString();
        }
        upstreamReq = proxyTransport.request(
          {
            host: proxy.hostname.replace(/^\[|\]$/g, ''),
            port: proxyPort,
            method,
            path: forwardUrl,
            headers: reqHeaders,
            ...(tlsOptions && proxy.protocol === 'https:' ? tlsOptions : {}),
          },
          wrapIncomingResponse
        );
        upstreamReq.on('error', fail);
        if (bodyBuf) upstreamReq.write(bodyBuf);
        upstreamReq.end();
        return;
      }

      // HTTPS target via HTTP CONNECT tunnel
      const targetPort = Number(target.port || 443);
      const targetHostBare = target.hostname.replace(/^\[|\]$/g, '');
      const connectHost = pinnedConnectIp || targetHostBare;
      const authority = `${connectHost.includes(':') ? `[${connectHost}]` : connectHost}:${targetPort}`;
      const connectHeaders = { Host: authority };
      if (proxyAuth) connectHeaders['Proxy-Authorization'] = proxyAuth;

      proxyReq = proxyTransport.request({
        host: proxy.hostname.replace(/^\[|\]$/g, ''),
        port: proxyPort,
        method: 'CONNECT',
        path: authority,
        headers: connectHeaders,
        ...(tlsOptions && proxy.protocol === 'https:' ? tlsOptions : {}),
      });

      proxyReq.on('connect', (res, socket, head) => {
        try {
          tunnelSocket = socket;
          if (res.statusCode !== 200) {
            fail(new Error(`Proxy CONNECT failed with HTTP ${res.statusCode}`));
            return;
          }
          if (head && head.length > 0) {
            socket.unshift(head);
          }
          tlsSocket = tls.connect({
            socket,
            servername: net.isIP(targetHostBare) ? undefined : targetHostBare,
            ...(tlsOptions || {}),
          });
          tlsSocket.on('error', fail);
          let tunnelConsumed = false;
          const tunnelAgent = new https.Agent({ keepAlive: false });
          tunnelAgent.createConnection = () => {
            if (tunnelConsumed) {
              throw new Error('Proxy tunnel socket already consumed');
            }
            tunnelConsumed = true;
            return tlsSocket;
          };
          upstreamReq = https.request(
            {
              agent: tunnelAgent,
              hostname: targetHostBare,
              port: targetPort,
              path: `${target.pathname}${target.search}`,
              method,
              headers: { ...headers, Host: target.host },
            },
            wrapIncomingResponse
          );
          upstreamReq.on('error', fail);
          if (bodyBuf) upstreamReq.write(bodyBuf);
          upstreamReq.end();
        } catch (err) {
          fail(err);
        }
      });

      proxyReq.on('error', fail);
      proxyReq.end();
    } catch (syncErr) {
      fail(syncErr);
    }
  });
}

export async function requestDirectSafe(
  targetUrl,
  init = {},
  {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxBytes = MAX_RESPONSE_BYTES,
    tlsOptions = null,
    allowPrivateHttp = true,
    allowPrivateLocal = null,
    lookupFn = defaultDnsLookupAll,
  } = {}
) {
  const urlCheck = validateEndpointUrl(targetUrl, { allowPrivateHttp });
  if (!urlCheck.ok) {
    throw new Error(urlCheck.error || 'Invalid target URL');
  }
  const target = urlCheck.parsed;
  const hostBare = target.hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  const permitPrivate =
    typeof allowPrivateLocal === 'boolean' ? allowPrivateLocal : Boolean(urlCheck.isLocal);
  const pinned = await resolveVerifiedDnsAddress(hostBare, {
    allowPrivateLocal: permitPrivate,
    lookupFn,
  });

  const method = String(init.method || 'GET').toUpperCase();
  const headers = { ...(init.headers || {}) };
  let bodyBuf = null;
  if (init.body !== undefined && init.body !== null) {
    bodyBuf = Buffer.isBuffer(init.body) ? init.body : Buffer.from(String(init.body), 'utf8');
    if (headers['Content-Length'] === undefined && headers['content-length'] === undefined) {
      headers['Content-Length'] = String(bodyBuf.length);
    }
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let timedOut = false;
    let upstreamReq = null;
    let agent = null;
    let timer = null;
    let abortBodyHandler = null;
    const signal = init.signal || null;

    const cleanup = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (signal && onAbort) {
        try { signal.removeEventListener('abort', onAbort); } catch {}
      }
      try { upstreamReq?.destroy(); } catch {}
      try { agent?.destroy(); } catch {}
    };

    const fail = (err) => {
      const errorObj = err instanceof Error ? err : new Error(String(err || 'Upstream request failed'));
      if (settled) {
        if (abortBodyHandler) {
          const fn = abortBodyHandler;
          abortBodyHandler = null;
          fn(errorObj);
        } else {
          cleanup();
        }
        return;
      }
      settled = true;
      cleanup();
      reject(errorObj);
    };

    const onAbort = () => {
      fail(new Error(timedOut ? 'Request timed out' : 'Request aborted'));
    };

    if (signal?.aborted) {
      fail(new Error('Request aborted'));
      return;
    }
    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
    timer = setTimeout(() => {
      timedOut = true;
      fail(new Error('Request timed out'));
    }, Math.max(1, Number(timeoutMs) || DEFAULT_TIMEOUT_MS));

    const pinnedLookup = (_hostname, lookupOpts, cb) => {
      const callback = typeof lookupOpts === 'function' ? lookupOpts : cb;
      const optsObj = typeof lookupOpts === 'object' && lookupOpts ? lookupOpts : {};
      if (optsObj.all) {
        process.nextTick(() => callback(null, [{ address: pinned.address, family: pinned.family }]));
      } else {
        process.nextTick(() => callback(null, pinned.address, pinned.family));
      }
    };

    try {
      const isHttps = target.protocol === 'https:';
      const transport = isHttps ? https : http;
      const targetPort = Number(target.port || (isHttps ? 443 : 80));
      agent = new transport.Agent({ keepAlive: false });
      upstreamReq = transport.request(
        {
          agent,
          hostname: hostBare,
          port: targetPort,
          path: `${target.pathname}${target.search}`,
          method,
          headers: { ...headers, Host: target.host },
          lookup: pinnedLookup,
          ...(isHttps && !net.isIP(hostBare) ? { servername: hostBare } : {}),
          ...(isHttps && tlsOptions ? tlsOptions : {}),
        },
        (res) => {
          const status = Number(res.statusCode || 0);
          if (status >= 300 && status < 400) {
            try { res.destroy(); } catch {}
            fail(new Error(`Upstream redirect blocked (HTTP ${status})`));
            return;
          }
          const clHeader = res.headers?.['content-length'];
          if (clHeader !== undefined && clHeader !== null && String(clHeader).trim() !== '') {
            const cl = Number(clHeader);
            if (Number.isFinite(cl) && cl > maxBytes) {
              try { res.destroy(); } catch {}
              fail(new Error(`Upstream response exceeds ${maxBytes} byte limit`));
              return;
            }
          }
          if (settled) return;
          settled = true;

          const finishBodyLifecycle = (destroyAgent = false) => {
            abortBodyHandler = null;
            if (timer) {
              clearTimeout(timer);
              timer = null;
            }
            if (signal && onAbort) {
              try { signal.removeEventListener('abort', onAbort); } catch {}
            }
            if (destroyAgent) {
              try { agent?.destroy(); } catch {}
            }
          };

          resolve(
            buildStreamResponseWrapper(res, {
              status,
              maxBytes,
              finishBodyLifecycle,
              setAbortBodyHandler: (fn) => {
                abortBodyHandler = fn;
              },
              onAbortStream: () => {
                try { res.destroy(); } catch {}
                try { upstreamReq?.destroy(); } catch {}
              },
              unexpectedCloseMessage: 'Upstream response stream closed unexpectedly',
            })
          );
        }
      );
      upstreamReq.on('error', fail);
      if (bodyBuf) upstreamReq.write(bodyBuf);
      upstreamReq.end();
    } catch (syncErr) {
      fail(syncErr);
    }
  });
}
