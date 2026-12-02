/**
 * Bounded localhost HTTP and WebSocket transport helpers.
 */
import http from 'node:http';
import https from 'node:https';
import { BoundedIoError, ProtocolError } from './errors.mjs';
import { MAX_CDP_HTTP_BYTES, isLoopbackHostname } from './protocol.mjs';

export function buildLoopbackEndpointUrl(rawAddress, fixedPath, { allowHttps = false } = {}) {
  const s = String(rawAddress || '').trim();
  if (!s) throw new ProtocolError('Empty host address');
  if (s.includes('?') || s.includes('#') || s.includes('\\') || /[\s\0]/.test(s)) {
    throw new ProtocolError('Disallowed query, fragment, backslash, or whitespace in host address');
  }
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(s);
  const afterScheme = hasScheme ? s.slice(s.indexOf('://') + 3) : s;
  if (afterScheme.includes('@')) {
    throw new ProtocolError('Userinfo is not allowed in local endpoint');
  }
  const slashIdx = afterScheme.indexOf('/');
  if (slashIdx !== -1 && afterScheme.slice(slashIdx) !== '/') {
    throw new ProtocolError('Unexpected path in local base address');
  }

  let parsed;
  try {
    parsed = new URL(hasScheme ? s : `http://${s}`);
  } catch {
    throw new ProtocolError('Malformed host address');
  }
  if (parsed.protocol !== 'http:' && !(allowHttps && parsed.protocol === 'https:')) {
    throw new ProtocolError('Disallowed protocol for local endpoint');
  }
  if (parsed.username || parsed.password) {
    throw new ProtocolError('Userinfo is not allowed in local endpoint');
  }
  if (parsed.search || parsed.hash) {
    throw new ProtocolError('Query or fragment is not allowed in local endpoint');
  }
  if (parsed.pathname && parsed.pathname !== '/') {
    throw new ProtocolError('Unexpected path in local base address');
  }
  if (!isLoopbackHostname(parsed.hostname)) {
    throw new ProtocolError('Non-loopback host rejected');
  }
  const cleanPath = String(fixedPath || '/').startsWith('/') ? String(fixedPath) : `/${fixedPath}`;
  return `${parsed.origin}${cleanPath}`;
}

export function httpGetJson(url, timeoutMs = 2500, maxBytes = MAX_CDP_HTTP_BYTES) {
  return new Promise((resolve, reject) => {
    const byteLimit =
      Number.isFinite(Number(maxBytes)) && Number(maxBytes) > 0
        ? Math.floor(Number(maxBytes))
        : MAX_CDP_HTTP_BYTES;
    const totalMs =
      Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0 ? Math.floor(Number(timeoutMs)) : 2500;
    let settled = false;
    let req = null;
    let totalTimer = null;

    const finish = (ok, val) => {
      if (settled) return;
      settled = true;
      if (totalTimer !== null) {
        clearTimeout(totalTimer);
        totalTimer = null;
      }
      if (ok) resolve(val);
      else reject(val instanceof Error ? val : new Error(String(val)));
    };

    try {
      req = http.get(url, { timeout: totalMs }, (res) => {
        const statusCode = res.statusCode ?? 0;
        if (statusCode < 200 || statusCode >= 300) {
          finish(false, new Error(`HTTP ${statusCode}`));
          try { res.destroy(); } catch {}
          try { req.destroy(); } catch {}
          return;
        }
        const chunks = [];
        let totalBytes = 0;
        res.on('data', (chunk) => {
          if (settled) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          totalBytes += buf.length;
          if (totalBytes > byteLimit) {
            finish(false, new BoundedIoError(`HTTP response exceeds ${byteLimit} byte limit`, { code: 'ERR_SAG_OVERSIZE' }));
            try { res.destroy(); } catch {}
            try { req.destroy(); } catch {}
            return;
          }
          chunks.push(buf);
        });
        res.on('error', (err) => {
          finish(false, err instanceof Error ? err : new Error(String(err)));
        });
        res.on('aborted', () => {
          finish(false, new Error('HTTP response aborted'));
        });
        res.on('end', () => {
          if (settled) return;
          try {
            const rawText = Buffer.concat(chunks, totalBytes).toString('utf8');
            finish(true, JSON.parse(rawText));
          } catch (err) {
            finish(false, err instanceof Error ? err : new Error('Invalid JSON response'));
          }
        });
      });

      totalTimer = setTimeout(() => {
        finish(false, new Error('HTTP request timeout'));
        try { req?.destroy?.(); } catch {}
      }, totalMs);

      req.on('timeout', () => {
        finish(false, new Error('HTTP timeout'));
        try { req.destroy(); } catch {}
      });
      req.on('error', (err) => finish(false, err));
    } catch (err) {
      finish(false, err);
    }
  });
}

export function decodeWsMessageData(data, maxBytes = null) {
  const limit = Number.isFinite(Number(maxBytes)) && Number(maxBytes) > 0 ? Math.floor(Number(maxBytes)) : null;
  if (typeof data === 'string') {
    if (limit !== null && Buffer.byteLength(data, 'utf8') > limit) {
      throw new BoundedIoError(`WebSocket message exceeds ${limit} byte limit`, { code: 'ERR_SAG_OVERSIZE' });
    }
    return data;
  }
  if (Buffer.isBuffer(data)) {
    if (limit !== null && data.length > limit) {
      throw new BoundedIoError(`WebSocket message exceeds ${limit} byte limit`, { code: 'ERR_SAG_OVERSIZE' });
    }
    return data.toString('utf8');
  }
  if (data instanceof ArrayBuffer) {
    if (limit !== null && data.byteLength > limit) {
      throw new BoundedIoError(`WebSocket message exceeds ${limit} byte limit`, { code: 'ERR_SAG_OVERSIZE' });
    }
    return Buffer.from(data).toString('utf8');
  }
  if (ArrayBuffer.isView(data)) {
    if (limit !== null && data.byteLength > limit) {
      throw new BoundedIoError(`WebSocket message exceeds ${limit} byte limit`, { code: 'ERR_SAG_OVERSIZE' });
    }
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('utf8');
  }
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    if (limit !== null && data.size > limit) {
      throw new BoundedIoError(`WebSocket message exceeds ${limit} byte limit`, { code: 'ERR_SAG_OVERSIZE' });
    }
    throw new ProtocolError('Binary Blob WebSocket frame is not supported for synchronous JSON messages');
  }
  const str = String(data ?? '');
  if (limit !== null && Buffer.byteLength(str, 'utf8') > limit) {
    throw new BoundedIoError(`WebSocket message exceeds ${limit} byte limit`, { code: 'ERR_SAG_OVERSIZE' });
  }
  return str;
}

/**
 * Direct loopback-pinned HTTPS/HTTP POST transport using Node core http/https
 * modules without environment proxy agents or redirect following.
 */
export function postLoopbackJsonTextBounded(
  urlStr,
  headers = {},
  bodyText = '{}',
  { timeoutMs = 3000, maxBytes = MAX_CDP_HTTP_BYTES, signal = null } = {}
) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(String(urlStr || ''));
    } catch {
      reject(new ProtocolError('Malformed loopback endpoint URL'));
      return;
    }
    const isHttps = parsed.protocol === 'https:';
    if (!isHttps && parsed.protocol !== 'http:') {
      reject(new ProtocolError('Disallowed protocol for local endpoint'));
      return;
    }
    if (!isLoopbackHostname(parsed.hostname)) {
      reject(new ProtocolError('Non-loopback host rejected'));
      return;
    }
    const cleanHost = String(parsed.hostname || '').replace(/^\[(.*)\]$/, '$1').toLowerCase();
    const origHostname = String(parsed.hostname || '').replace(/^\[(.*)\]$/, '$1');
    const isIpv6Loopback = cleanHost === '::1';
    const pinnedIp = isIpv6Loopback ? '::1' : '127.0.0.1';
    const pinnedFamily = isIpv6Loopback ? 6 : 4;
    const isLiteralLoopback = isIpv6Loopback || cleanHost === '127.0.0.1';
    const defaultPort = isHttps ? 443 : 80;
    const port = parsed.port ? Number(parsed.port) : defaultPort;
    const byteLimit =
      Number.isFinite(Number(maxBytes)) && Number(maxBytes) > 0
        ? Math.floor(Number(maxBytes))
        : MAX_CDP_HTTP_BYTES;
    const totalMs =
      Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0
        ? Math.floor(Number(timeoutMs))
        : 3000;
    const payload = Buffer.from(String(bodyText ?? ''), 'utf8');

    if (signal?.aborted) {
      reject(new BoundedIoError('Request aborted', { code: 'ERR_SAG_ABORTED' }));
      return;
    }

    let settled = false;
    let req = null;
    let activeRes = null;
    let totalTimer = null;

    const cleanupSignal = () => {
      if (signal && typeof signal.removeEventListener === 'function') {
        try { signal.removeEventListener('abort', onAbort); } catch {}
      }
    };

    const finish = (ok, val) => {
      if (settled) return;
      settled = true;
      if (totalTimer !== null) {
        clearTimeout(totalTimer);
        totalTimer = null;
      }
      cleanupSignal();
      if (ok) resolve(val);
      else reject(val instanceof Error ? val : new Error(String(val)));
    };

    const onAbort = () => {
      finish(false, new BoundedIoError('Request aborted', { code: 'ERR_SAG_TIMEOUT' }));
      try { activeRes?.destroy?.(); } catch {}
      try { req?.destroy?.(); } catch {}
    };

    if (signal && typeof signal.addEventListener === 'function') {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    try {
      const transport = isHttps ? https : http;
      const reqHeaders = {
        Host: parsed.host,
        ...headers,
        'Content-Length': String(payload.length),
      };
      req = transport.request(
        {
          protocol: parsed.protocol,
          hostname: origHostname || pinnedIp,
          ...(isHttps && !isLiteralLoopback ? { servername: origHostname } : {}),
          port,
          path: `${parsed.pathname || '/'}${parsed.search || ''}`,
          method: 'POST',
          headers: reqHeaders,
          agent: false,
          timeout: totalMs,
          lookup: (_host, opts, cb) => {
            if (typeof opts === 'function') {
              opts(null, pinnedIp, pinnedFamily);
              return;
            }
            if (opts && opts.all) {
              cb(null, [{ address: pinnedIp, family: pinnedFamily }]);
              return;
            }
            cb(null, pinnedIp, pinnedFamily);
          },
        },
        (res) => {
          activeRes = res;
          const statusCode = res.statusCode ?? 0;
          if (statusCode < 200 || statusCode >= 300) {
            try { res.destroy(); } catch {}
            try { req.destroy(); } catch {}
            finish(true, { ok: false, status: statusCode, text: '' });
            return;
          }
          const contentLenRaw = res.headers?.['content-length'];
          if (contentLenRaw !== undefined && String(contentLenRaw).trim() !== '') {
            const contentLen = Number(contentLenRaw);
            if (Number.isFinite(contentLen) && contentLen > byteLimit) {
              try { res.destroy(); } catch {}
              try { req.destroy(); } catch {}
              finish(false, new BoundedIoError(`Upstream response exceeds ${byteLimit} byte limit`, { code: 'ERR_SAG_OVERSIZE' }));
              return;
            }
          }
          const chunks = [];
          let totalBytes = 0;
          res.on('data', (chunk) => {
            if (settled) return;
            const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            totalBytes += buf.length;
            if (totalBytes > byteLimit) {
              finish(false, new BoundedIoError(`Upstream response exceeds ${byteLimit} byte limit`, { code: 'ERR_SAG_OVERSIZE' }));
              try { res.destroy(); } catch {}
              try { req.destroy(); } catch {}
              return;
            }
            chunks.push(buf);
          });
          res.on('error', (err) => {
            finish(false, err instanceof Error ? err : new Error(String(err)));
          });
          res.on('aborted', () => {
            finish(false, new Error('HTTP response aborted'));
          });
          res.on('end', () => {
            if (settled) return;
            const text = Buffer.concat(chunks, totalBytes).toString('utf8');
            finish(true, { ok: true, status: statusCode, text });
          });
        }
      );

      totalTimer = setTimeout(() => {
        finish(false, new BoundedIoError('HTTP request timeout', { code: 'ERR_SAG_TIMEOUT' }));
        try { activeRes?.destroy?.(); } catch {}
        try { req?.destroy?.(); } catch {}
      }, totalMs);
      totalTimer?.unref?.();

      req.on('timeout', () => {
        finish(false, new BoundedIoError('HTTP timeout', { code: 'ERR_SAG_TIMEOUT' }));
        try { activeRes?.destroy?.(); } catch {}
        try { req?.destroy?.(); } catch {}
      });
      req.on('error', (err) => {
        finish(false, err instanceof Error ? err : new Error(String(err)));
      });
      req.end(payload);
    } catch (err) {
      finish(false, err);
    }
  });
}
