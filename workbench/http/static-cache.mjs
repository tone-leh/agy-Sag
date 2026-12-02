/**
 * Workbench HTTP server and dual independent script/bundle caches with stat signatures.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { CORE_FILES, buildInjectExpression, readCoreSources } from '../../cli/bundle.mjs';
import { readSafeTextFileNoFollow } from '../../cli/shared/bounded-io.mjs';
import { resolveRepoRoot } from '../../cli/shared/paths.mjs';
import { buildHtmlPage } from '../page/html-builder.mjs';

const REPO_ROOT = resolveRepoRoot(import.meta.url);
export const DEFAULT_PORT = 4179;
const EXT_LOCALE_ALLOWLIST = new Set(['zh-CN', 'zh-TW', 'ja', 'ko', 'es', 'fr', 'de', 'ru', 'pt-BR']);

let coreScriptCache = null;
let bundleScriptCache = null;

export function resetWorkbenchScriptCaches() {
  coreScriptCache = null;
  bundleScriptCache = null;
}

export function computeCoreSourcesSignature() {
  return CORE_FILES.map((file) => {
    try {
      const st = fs.statSync(path.join(REPO_ROOT, 'packages', 'core', file));
      return `${file}:${st.dev || 0}:${st.ino || 0}:${st.ctimeMs || 0}:${st.mtimeMs}:${st.size}`;
    } catch {
      return `${file}:0`;
    }
  }).join('|');
}

export function getWorkbenchCoreScript() {
  const sig = `core:${computeCoreSourcesSignature()}`;
  if (coreScriptCache?.key === sig) return coreScriptCache.code;
  const code = readCoreSources()
    .map((p) => `/* ${p.file} */\n${p.code}`)
    .join('\n;\n');
  coreScriptCache = { key: sig, code };
  return code;
}

export function getBundleInjectScript() {
  const sig = `bundle:${computeCoreSourcesSignature()}`;
  if (bundleScriptCache?.key === sig) return bundleScriptCache.code;
  const code = buildInjectExpression(null, { source: 'standalone', deferExtPack: true });
  bundleScriptCache = { key: sig, code };
  return code;
}

function isAllowedLoopbackHostHeader(hostHeader) {
  if (typeof hostHeader !== 'string') return false;
  const raw = hostHeader.trim().toLowerCase();
  if (!raw || raw.includes('/') || raw.includes('@')) return false;
  let hostname = raw;
  if (raw.startsWith('[')) {
    const closeIdx = raw.indexOf(']');
    if (closeIdx < 0) return false;
    hostname = raw.slice(1, closeIdx);
    const rest = raw.slice(closeIdx + 1);
    if (rest && !/^:\d+$/.test(rest)) return false;
  } else {
    const firstColon = raw.indexOf(':');
    if (firstColon >= 0) {
      if (raw.indexOf(':', firstColon + 1) >= 0) return false;
      const portPart = raw.slice(firstColon + 1);
      if (!/^\d+$/.test(portPart)) return false;
      hostname = raw.slice(0, firstColon);
    }
  }
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

export function startWorkbenchServer(port = DEFAULT_PORT) {
  const sendResponse = (res, method, status, headers, body = '') => {
    res.writeHead(status, headers);
    if (method === 'HEAD') {
      res.end();
      return;
    }
    res.end(body);
  };

  const server = http.createServer({ requireHostHeader: false }, (req, res) => {
    try {
      if (!isAllowedLoopbackHostHeader(req.headers?.host)) {
        sendResponse(res, req.method, 403, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Forbidden');
        return;
      }
      const method = String(req.method || 'GET').toUpperCase();
      if (method !== 'GET' && method !== 'HEAD') {
        sendResponse(
          res,
          'GET',
          405,
          { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' },
          'Method not allowed'
        );
        return;
      }

      const rawUrl = String(req.url || '/');
      const [urlPath, queryStr = ''] = rawUrl.split('?');
      if (urlPath === '/' || urlPath === '/index.html') {
        const bundleMode = /(?:^|&)mode=bundle(?:&|$)/.test(queryStr);
        const html = buildHtmlPage({ bundleMode });
        sendResponse(res, method, 200, { 'Content-Type': 'text/html; charset=utf-8' }, html);
        return;
      }
      if (urlPath === '/workbench-core.js') {
        const script = getWorkbenchCoreScript();
        sendResponse(res, method, 200, { 'Content-Type': 'application/javascript; charset=utf-8' }, script);
        return;
      }
      if (urlPath === '/bundle-inject.js') {
        const script = getBundleInjectScript();
        sendResponse(res, method, 200, { 'Content-Type': 'application/javascript; charset=utf-8' }, script);
        return;
      }
      const extMatch = urlPath.match(/^\/ext\/([A-Za-z-]+)\.json$/);
      if (extMatch) {
        const loc = extMatch[1];
        if (!EXT_LOCALE_ALLOWLIST.has(loc)) {
          sendResponse(
            res,
            method,
            400,
            { 'Content-Type': 'application/json; charset=utf-8' },
            JSON.stringify({ ok: false, error: 'Unsupported locale' })
          );
          return;
        }
        const extDir = path.join(REPO_ROOT, 'packages', 'core', 'locales', 'ext');
        const extPath = path.join(extDir, `${loc}.json`);
        const readRes = readSafeTextFileNoFollow(extPath, {
          maxBytes: 1024 * 1024,
          baseDir: extDir,
          homeDir: REPO_ROOT,
        });
        if (!readRes.ok && readRes.status !== 'missing') {
          sendResponse(
            res,
            method,
            500,
            { 'Content-Type': 'application/json; charset=utf-8' },
            JSON.stringify({ ok: false, error: 'Failed to load extended pack' })
          );
          return;
        }
        if (!readRes.exists || typeof readRes.text !== 'string') {
          sendResponse(
            res,
            method,
            404,
            { 'Content-Type': 'application/json; charset=utf-8' },
            JSON.stringify({ ok: false, error: 'Extended pack not found' })
          );
          return;
        }
        sendResponse(res, method, 200, { 'Content-Type': 'application/json; charset=utf-8' }, readRes.text);
        return;
      }
      sendResponse(res, method, 404, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Not found');
    } catch {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Internal server error');
      } else {
        try { res.destroy(); } catch {}
      }
    }
  });
  return new Promise((resolve, reject) => {
    const onError = (err) => reject(err);
    server.once('error', onError);
    server.listen(port, '127.0.0.1', () => {
      server.removeListener('error', onError);
      resolve(server);
    });
  });
}
