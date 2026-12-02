/**
 * Bounded WebSocket Runtime.evaluate CDP client and one-shot attach CLI runner.
 */
import { REMOVE_EXPRESSION, buildInjectExpression } from '../bundle.mjs';
import { MAX_CDP_HTTP_BYTES, isLoopbackWsUrl } from '../shared/protocol.mjs';
import { decodeWsMessageData, httpGetJson } from '../shared/transport.mjs';
import {
  buildConfigPatchFromOpts,
  mergeMigratedConfigPatch,
  parseCliArgs,
  readLocalSagConfig,
} from './config-migration.mjs';
import { discoverCdpPort } from './port-discovery.mjs';
import { isAntigravityHostTarget, verifyLiveAntigravityHostTarget } from './target-filter.mjs';

function formatCdpExceptionDetails(exceptionDetails) {
  if (!exceptionDetails || typeof exceptionDetails !== 'object') {
    return 'Uncaught CDP evaluation exception';
  }
  const desc = exceptionDetails.exception?.description;
  if (typeof desc === 'string' && desc.trim()) return desc.trim();
  const val = exceptionDetails.exception?.value;
  if (typeof val === 'string' && val.trim()) return val.trim();
  const text = exceptionDetails.text;
  if (typeof text === 'string' && text.trim()) return text.trim();
  return 'Uncaught CDP evaluation exception';
}

export function evalViaCdp(wsUrl, expression, timeoutMs = 4000, WebSocketImpl = globalThis.WebSocket) {
  return new Promise((resolve, reject) => {
    if (!isLoopbackWsUrl(wsUrl)) {
      return reject(new Error(`Refusing non-loopback CDP WebSocket URL: ${wsUrl}`));
    }
    if (typeof WebSocketImpl !== 'function') {
      return reject(new Error('Node.js >= 22 global WebSocket is required'));
    }
    let ws;
    try {
      ws = new WebSocketImpl(wsUrl);
    } catch (err) {
      return reject(err instanceof Error ? err : new Error(String(err)));
    }
    let settled = false;
    let timer = null;
    const settle = (ok, val) => {
      if (settled) return;
      settled = true;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      try { ws.close(); } catch {}
      if (ok) resolve(val);
      else reject(val instanceof Error ? val : new Error(String(val)));
    };

    timer = setTimeout(() => {
      settle(false, new Error('CDP evaluation timeout'));
    }, timeoutMs);

    try {
      ws.addEventListener('open', () => {
        if (settled) return;
        try {
          ws.send(JSON.stringify({
            id: 1,
            method: 'Runtime.evaluate',
            params: { expression, returnByValue: true, awaitPromise: true },
          }));
        } catch (err) {
          settle(false, err instanceof Error ? err : new Error(String(err)));
        }
      });
      ws.addEventListener('message', (ev) => {
        if (settled) return;
        try {
          const raw = decodeWsMessageData(ev?.data ?? '{}', MAX_CDP_HTTP_BYTES);
          const msg = JSON.parse(raw || '{}');
          if (msg.id === 1) {
            if (msg.error) return settle(false, new Error(msg.error.message || 'CDP error'));
            if (msg.result?.exceptionDetails) {
              return settle(false, new Error(formatCdpExceptionDetails(msg.result.exceptionDetails)));
            }
            settle(true, msg.result?.result?.value ?? null);
          }
        } catch (err) {
          settle(false, err instanceof Error ? err : new Error(String(err)));
        }
      });
      ws.addEventListener('error', (err) => {
        settle(false, err instanceof Error ? err : new Error('WebSocket error'));
      });
      ws.addEventListener('close', () => {
        settle(false, new Error('CDP WebSocket closed before response'));
      });
    } catch (err) {
      settle(false, err instanceof Error ? err : new Error(String(err)));
    }
  });
}

export async function runCdpAttachCli(argv = process.argv.slice(2), deps = {}) {
  const opts = parseCliArgs(argv, { fixedAction: deps.fixedAction || null });
  const discoverFn = deps.discoverPort || ((p) => discoverCdpPort(p, deps.platform, deps.homeDir, deps.env));
  const listFn = deps.listTargets || ((port) => httpGetJson(`http://127.0.0.1:${port}/json/list`));
  const evalFn = deps.evalTarget || ((wsUrl, expr) => evalViaCdp(wsUrl, expr));
  const logOut = deps.log || ((s) => console.log(s));
  const logErr = deps.error || ((s) => console.error(s));

  if (opts.help) {
    const usage = [
      'Usage:',
      '  agy-sag attach [--port=<port>] [--preset=<name>] [--lang=<locale>] [--threshold=<50..98|off>] [--mode=<mode>] [--dry-run] [--json]',
      '  agy-sag status [--port=<port>] [--json]',
      '  agy-sag remove [--port=<port>] [--dry-run] [--json]',
    ].join('\n');
    logOut(usage);
    return { ok: true, help: true, data: usage };
  }

  const port = discoverFn(opts.port);
  if (!port) {
    logErr('[agy-Sag] No active Antigravity CDP port found. Start Antigravity with --remote-debugging-port=0 or pass --port=<PORT>.');
    process.exitCode = 1;
    return { ok: false, reason: 'no-port' };
  }

  const targets = await listFn(port);
  const hostPages = (Array.isArray(targets) ? targets : []).filter((t) => isAntigravityHostTarget(t, { expectedPort: port }));

  const isMockedCall = Boolean(deps.discoverPort || deps.listTargets || deps.evalTarget);
  const shouldLoadLocal =
    deps.loadLocalConfig === true || (deps.loadLocalConfig !== false && !isMockedCall);
  const localCfg = shouldLoadLocal
    ? readLocalSagConfig({
        explicitPath: deps.localConfigPath || null,
        platform: deps.platform,
        homeDir: deps.homeDir,
        env: deps.env,
      })
    : null;
  const rawCliPatch = buildConfigPatchFromOpts(opts, localCfg);
  const cfgPatch = mergeMigratedConfigPatch(rawCliPatch, localCfg);

  if (opts.dryRun) {
    const out = {
      ok: true,
      dryRun: true,
      action: opts.action,
      port,
      ...(Object.keys(cfgPatch).length ? { configPatch: cfgPatch } : {}),
      hostPages: hostPages.map((p) => ({ title: p.title, url: p.url })),
    };
    logOut(JSON.stringify(out, null, 2));
    return out;
  }

  if (hostPages.length === 0 && (opts.action === 'attach' || opts.action === 'remove')) {
    const summary = {
      ok: false,
      reason: 'no-host-windows',
      action: opts.action,
      port,
      targets: [],
    };
    logOut(JSON.stringify(summary, null, 2));
    process.exitCode = 1;
    return summary;
  }

  const expr =
    opts.action === 'remove'
      ? REMOVE_EXPRESSION
      : opts.action === 'status'
        ? '(() => (window.__agSag || window.__agSessionGuard)?.getDebugState?.() || { mounted: false })()'
        : buildInjectExpression(Object.keys(cfgPatch).length ? cfgPatch : null, {
            source: 'standalone',
            extLocale: opts.lang || cfgPatch.hostI18nLocale || null,
          });

  const results = [];
  let failedCount = 0;
  for (const page of hostPages) {
    try {
      const liveCheck = await verifyLiveAntigravityHostTarget(page, evalFn, { expectedPort: port });
      if (!liveCheck.ok) {
        failedCount += 1;
        results.push({ title: page.title, ok: false, error: `Refused target (${liveCheck.reason})`, result: null });
        continue;
      }
      const res = await evalFn(page.webSocketDebuggerUrl, expr);
      const targetFailed =
        (opts.action === 'attach' || opts.action === 'remove') &&
        (!res || typeof res !== 'object' || res.ok !== true);
      if (targetFailed) failedCount += 1;
      results.push({ title: page.title, ok: !targetFailed, result: res });
    } catch (err) {
      failedCount += 1;
      results.push({ title: page.title, ok: false, error: err?.message || String(err), result: null });
    }
  }
  const ok = failedCount === 0;
  const summary = {
    ok,
    action: opts.action,
    port,
    ...(failedCount > 0 ? { failedCount } : {}),
    targets: results,
  };
  logOut(JSON.stringify(summary, null, 2));
  if (!ok) process.exitCode = 1;
  return summary;
}
