/**
 * SSRF protection, endpoint/proxy URL validation, macOS scutil proxy cache,
 * and HTTP/CONNECT tunnel transport with timeout & abort cleanup.
 */
import { execFileSync } from 'node:child_process';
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

function isLoopbackOrPrivateHost(hostname) {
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

export function requestViaHttpProxy(
  targetUrl,
  init = {},
  {
    proxyUrl,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxBytes = MAX_RESPONSE_BYTES,
    allowPrivateHttp = true,
    tlsOptions = null,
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
      const headersApi = {
        get(name) {
          const key = String(name || '').toLowerCase();
          const val = res.headers?.[key];
          if (Array.isArray(val)) return val.join(', ');
          return val === undefined ? null : String(val);
        },
      };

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

      let totalBytes = 0;
      let streamClosed = false;
      const webStream = new ReadableStream({
        start(controller) {
          abortBodyHandler = (err) => {
            if (streamClosed) return;
            streamClosed = true;
            finishBodyLifecycle(true);
            try { res.destroy(); } catch {}
            try { upstreamReq?.destroy(); } catch {}
            try { controller.error(err); } catch {}
          };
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
            try { controller.error(new Error('Upstream proxy stream closed unexpectedly')); } catch {}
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
          try { res.destroy(); } catch {}
          try { upstreamReq?.destroy(); } catch {}
        },
      });

      resolve({
        ok: status >= 200 && status < 300,
        status,
        headers: headersApi,
        body: webStream,
        async text() {
          return readResponseTextBounded({ headers: headersApi, body: webStream }, maxBytes);
        },
      });
    };

    try {
      const proxyPort = Number(proxy.port || (proxy.protocol === 'https:' ? 443 : 80));
      const proxyTransport = proxy.protocol === 'https:' ? https : http;

      if (target.protocol === 'http:') {
        const reqHeaders = { ...headers, Host: target.host };
        if (proxyAuth) reqHeaders['Proxy-Authorization'] = proxyAuth;
        upstreamReq = proxyTransport.request(
          {
            host: proxy.hostname.replace(/^\[|\]$/g, ''),
            port: proxyPort,
            method,
            path: target.toString(),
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
      const authority = `${targetHostBare.includes(':') ? `[${targetHostBare}]` : targetHostBare}:${targetPort}`;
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
