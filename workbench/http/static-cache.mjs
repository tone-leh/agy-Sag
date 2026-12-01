/**
 * Workbench HTTP server and dual independent script/bundle caches with stat signatures.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { CORE_FILES, buildInjectExpression, readCoreSources } from '../../cli/bundle.mjs';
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

export function startWorkbenchServer(port = DEFAULT_PORT) {
  const server = http.createServer((req, res) => {
    try {
      const rawUrl = String(req.url || '/');
      const [urlPath, queryStr = ''] = rawUrl.split('?');
      if (urlPath === '/' || urlPath === '/index.html') {
        const bundleMode = /(?:^|&)mode=bundle(?:&|$)/.test(queryStr);
        const html = buildHtmlPage({ bundleMode });
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }
      if (urlPath === '/workbench-core.js' && req.method === 'GET') {
        const script = getWorkbenchCoreScript();
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
        res.end(script);
        return;
      }
      if (urlPath === '/bundle-inject.js' && req.method === 'GET') {
        const script = getBundleInjectScript();
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
        res.end(script);
        return;
      }
      const extMatch = urlPath.match(/^\/ext\/([A-Za-z-]+)\.json$/);
      if (extMatch && req.method === 'GET') {
        const loc = extMatch[1];
        if (!EXT_LOCALE_ALLOWLIST.has(loc)) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'Unsupported locale' }));
          return;
        }
        const extPath = path.join(REPO_ROOT, 'packages', 'core', 'locales', 'ext', `${loc}.json`);
        let extBody;
        try {
          extBody = fs.readFileSync(extPath, 'utf8');
        } catch (readErr) {
          if (readErr?.code === 'ENOENT') {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'Extended pack not found' }));
            return;
          }
          throw readErr;
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(extBody);
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
    } catch (err) {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Internal error: ${err?.message || 'unknown'}`);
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
