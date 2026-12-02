/**
 * Adaptive-backoff CDP watch daemon reconciling host windows, bridge sessions,
 * dual-star state/feed synchronization, telemetry, storage audit, and translator RPCs.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  CORE_FILES,
  EXT_PACK_LOCALES,
  buildInjectExpression,
  computeCoreHash,
  readExtendedPackFile,
  resolveInjectExtLocale,
} from '../bundle.mjs';
import {
  buildConfigPatchFromOpts,
  mergeMigratedConfigPatch,
  readLocalSagConfig,
  validateHostLang,
  validatePresetName,
} from '../cdp/config-migration.mjs';
import { evalViaCdp } from '../cdp/eval-client.mjs';
import { discoverCdpPort } from '../cdp/port-discovery.mjs';
import { isAntigravityHostTarget, verifyLiveAntigravityHostTarget } from '../cdp/target-filter.mjs';
import {
  computeNovFeedSignature,
  handleBridgePayload,
  readNovFeed,
  readNovOpsTemplates,
  readNovState,
  resolveNovPaths,
} from '../nov-bridge.mjs';
import { SagDomainError, sanitizePublicErrorText } from '../shared/errors.mjs';
import { findSymlinkViolation, probeLstat, resolveRepoRoot } from '../shared/paths.mjs';
import { MAX_BRIDGE_PAYLOAD_BYTES } from '../shared/protocol.mjs';
import { httpGetJson } from '../shared/transport.mjs';
import { auditAntigravityStorage, readLocalTelemetrySnapshot, searchSanitizedSessions } from '../storage-doctor.mjs';
import { TranslatorService } from '../translator-service.mjs';
import { HostBridgeSession } from './host-bridge-session.mjs';
import { fetchLocalQuotaSummary } from './quota-summary.mjs';

const DEFAULT_REPO_ROOT = resolveRepoRoot(import.meta.url);
const CORE_SOURCES_DIR = path.join(DEFAULT_REPO_ROOT, 'packages', 'core');

const STORAGE_AUDIT_CACHE_TTL_MS = 15_000;
const QUOTA_SUMMARY_CACHE_TTL_MS = 60_000;
const MAX_ZOMBIE_BRIDGE_BIND_FAILURES = 3;

export const PROBE_EXPRESSION = `(() => {
  const owner = window.__agSagOwner || window.__agSessionGuardOwner;
  let locale = '';
  try {
    const rawCfg = localStorage.getItem('agSag.config.v1') || localStorage.getItem('agSessionGuard.config.v1');
    if (rawCfg) {
      const parsed = JSON.parse(rawCfg);
      if (parsed && typeof parsed.hostI18nLocale === 'string') locale = parsed.hostI18nLocale;
    }
  } catch {}
  if (!locale || locale === 'auto') {
    locale = document.documentElement?.getAttribute?.('data-ag-cs-lang') || navigator.language || 'en';
  }
  if (owner && owner !== 'standalone') return { state: 'yielded', owner, locale };
  if (window.__agSagManuallyRemoved) return { state: 'removed-by-user', locale };
  const api = window.__agSag || window.__agSessionGuard;
  if (api && !api.getDebugState?.()?.destroyed) {
    return { state: 'mounted', codeHash: api.__agSgHash || '', locale };
  }
  return { state: 'missing', locale };
})()`;

export function parseWatchArgs(argv) {
  const opts = {
    port: null,
    threshold: null,
    mode: null,
    intervalMs: 3000,
    maxBackoffMs: 30000,
    once: false,
    json: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = String(argv[i] ?? '');
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--once') opts.once = true;
    else if (a === '--json') opts.json = true;
    else if (a.startsWith('--port=')) {
      const p = Number(a.slice('--port='.length));
      if (!Number.isInteger(p) || p <= 0 || p > 65535) throw new Error(`Invalid --port value: ${a}`);
      opts.port = p;
    } else if (a.startsWith('--threshold=')) {
      const raw = a.slice('--threshold='.length).trim();
      if (raw === 'off') opts.threshold = 'off';
      else {
        const n = Number(raw);
        if (!Number.isFinite(n) || n < 50 || n > 98) {
          throw new Error(`Invalid --threshold (expected off or 50..98): ${a}`);
        }
        opts.threshold = Math.round(n);
      }
    } else if (a.startsWith('--mode=')) {
      const raw = a.slice('--mode='.length).trim();
      if (!['auto-silent', 'confirm', 'fill-only', 'auto-countdown'].includes(raw)) {
        throw new Error(`Invalid --mode (expected auto-silent|confirm|fill-only|auto-countdown): ${a}`);
      }
      opts.mode = raw;
    } else if (a.startsWith('--preset=')) {
      opts.preset = validatePresetName(a.slice('--preset='.length), a);
    } else if (a.startsWith('--lang=')) {
      opts.lang = validateHostLang(a.slice('--lang='.length), a);
    } else if (a.startsWith('--interval=')) {
      const n = Number(a.slice('--interval='.length));
      if (!Number.isFinite(n) || n < 500 || n > 60000) {
        throw new Error(`Invalid --interval (expected 500..60000 ms): ${a}`);
      }
      opts.intervalMs = Math.round(n);
    } else if (a.startsWith('--max-backoff=')) {
      const n = Number(a.slice('--max-backoff='.length));
      if (!Number.isFinite(n) || n < 500 || n > 300000) {
        throw new Error(`Invalid --max-backoff (expected 500..300000 ms): ${a}`);
      }
      opts.maxBackoffMs = Math.round(n);
    } else if (a) {
      throw new Error(`Unknown watch option: ${a}`);
    }
  }
  if (opts.maxBackoffMs < opts.intervalMs) {
    opts.maxBackoffMs = opts.intervalMs;
  }
  return opts;
}

export class SagWatchDaemon {
  constructor(options = {}) {
    this.explicitPort = options.port ?? null;
    this.config = options.config && Object.keys(options.config).length ? options.config : null;
    this.homeDir = options.homeDir || os.homedir();
    this.env = options.env || process.env;
    this.platform = options.platform || process.platform;
    this.intervalMs = Math.max(500, Number(options.intervalMs) || 3000);
    this.maxBackoffMs = Math.max(this.intervalMs, Number(options.maxBackoffMs) || 30000);
    this.discoverPort = options.discoverPort || ((p) => discoverCdpPort(p, this.platform, this.homeDir, this.env));
    this.listTargets = options.listTargets || ((port) => httpGetJson(`http://127.0.0.1:${port}/json/list`));
    const hasCustomEval = typeof options.evalTarget === 'function';
    this.evalTarget = options.evalTarget || ((wsUrl, expr) => evalViaCdp(wsUrl, expr));
    this.WebSocketImpl = options.WebSocketImpl || globalThis.WebSocket;
    this.enableHostBridge =
      typeof options.enableHostBridge === 'boolean'
        ? options.enableHostBridge
        : !hasCustomEval && typeof this.WebSocketImpl === 'function';
    this.deferExtPack = typeof options.deferExtPack === 'boolean' ? options.deferExtPack : this.enableHostBridge;
    this.storageDataDir = options.storageDataDir || undefined;
    this._customTranslatorService = Boolean(options.translatorService);
    this._translatorServiceFactory =
      typeof options.translatorServiceFactory === 'function' ? options.translatorServiceFactory : null;
    this._ownsCurrentTranslator = options.translatorService
      ? options.ownTranslatorService === true
      : true;
    this._currentTranslatorClosed = false;
    this._translatorOpts = {
      homeDir: this.homeDir,
      env: this.env,
      platform: this.platform,
      ...(options.translatorOpts || {}),
    };
    this.translatorService =
      options.translatorService ||
      (this._translatorServiceFactory ? this._translatorServiceFactory(this._translatorOpts) : new TranslatorService(this._translatorOpts));
    this._defaultInjectCache = new Map();
    this._storageAuditCache = new Map();
    this._quotaSummaryCache = null;
    this._quotaInFlight = null;
    this._quotaControllers = new Set();
    this.fetchQuotaSummary =
      typeof options.fetchQuotaSummary === 'function'
        ? options.fetchQuotaSummary
        : (opts = {}) => fetchLocalQuotaSummary({ nowFn: this.now, ...opts });
    this._novConfigStatCache = null;
    this.extPacksRepoRoot = options.extPacksRepoRoot || undefined;
    this.buildInject =
      options.buildInject ||
      (({ extLocale = null } = {}) => {
        const deferFlag = Boolean(this.deferExtPack);
        const rawLocale = deferFlag ? '' : String(extLocale || this.config?.hostI18nLocale || '');
        const normalizedLocale = deferFlag ? '' : (resolveInjectExtLocale(rawLocale) || '');
        const cfgKey = JSON.stringify(this.config ?? null);
        const srcSig = this._computeInjectSourceSignature(normalizedLocale);
        const cacheKey = `${deferFlag ? '1' : '0'}|${normalizedLocale}|${cfgKey}|${srcSig}`;
        const cached = this._defaultInjectCache.get(cacheKey);
        if (cached) return cached;
        const expression = buildInjectExpression(this.config, {
          source: 'standalone',
          extLocale: normalizedLocale || null,
          deferExtPack: deferFlag,
          respectManualRemove: true,
        });
        const hashMatch = expression.match(/const targetHash = "([a-f0-9]+)";/);
        const codeHash = hashMatch ? hashMatch[1] : computeCoreHash();
        const built = { codeHash, expression };
        if (this._defaultInjectCache.size >= 16) {
          const oldestKey = this._defaultInjectCache.keys().next().value;
          if (oldestKey !== undefined) this._defaultInjectCache.delete(oldestKey);
        }
        this._defaultInjectCache.set(cacheKey, built);
        return built;
      });
    this.onEvent = typeof options.onEvent === 'function' ? options.onEvent : () => {};
    this.now = options.now || (() => Date.now());
    this.setTimer = options.setTimer || ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = options.clearTimer || ((t) => clearTimeout(t));
    this.novBridgeOpts = {
      homeDir: this.homeDir,
      env: this.env,
      platform: this.platform,
      ...(options.novBridgeOpts || {}),
    };
    this.createBridgeSession = typeof options.createBridgeSession === 'function' ? options.createBridgeSession : null;

    this.running = false;
    this._stopped = false;
    this._runGen = 0;
    this.timer = null;
    this.currentDelayMs = this.intervalMs;
    this.lastPort = null;
    this.cycleCount = 0;
    this.attachedTargets = new Map();
    this.bridgeSessions = new Map();
    this.lastNovSignature = null;
    this._novSignatureInitialized = false;
    this.lastNovFeedSignature = null;
    this._novFeedSignatureInitialized = false;
  }

  emit(type, data = {}) {
    try {
      this.onEvent({ ts: new Date(this.now()).toISOString(), event: type, ...data });
    } catch {}
  }

  _bumpBackoff(factor = 1.5) {
    this.currentDelayMs = Math.min(this.maxBackoffMs, Math.round(this.currentDelayMs * factor));
    return this.currentDelayMs;
  }

  _resetBackoff() {
    this.currentDelayMs = this.intervalMs;
    return this.currentDelayMs;
  }

  _computeInjectSourceSignature(normalizedExtLocale = '') {
    const parts = [];
    for (const file of CORE_FILES) {
      try {
        const st = fs.statSync(path.join(CORE_SOURCES_DIR, file));
        parts.push(`${st.mtimeMs}:${st.size}`);
      } catch {
        parts.push('missing');
      }
    }
    if (normalizedExtLocale && EXT_PACK_LOCALES.includes(normalizedExtLocale)) {
      const repoRoot = this.extPacksRepoRoot ? path.resolve(this.extPacksRepoRoot) : DEFAULT_REPO_ROOT;
      const extPath = path.join(repoRoot, 'packages', 'core', 'locales', 'ext', `${normalizedExtLocale}.json`);
      try {
        const st = fs.statSync(extPath);
        parts.push(`ext:${st.mtimeMs}:${st.size}`);
      } catch {
        parts.push('ext:missing');
      }
    }
    return parts.join(',');
  }

  _statPluginFast(pluginDir) {
    if (!pluginDir) return 'none';
    const statOne = (p, expectDir = false) => {
      const probed = probeLstat(p);
      if (!probed.exists) return probed.code === 'ENOENT' ? 'missing' : 'unsafe';
      const st = probed.stat;
      if (st.isSymbolicLink()) return 'symlink';
      if (expectDir ? !st.isDirectory() : !st.isFile()) return 'invalid';
      return `${st.dev || 0}:${st.ino || 0}:${st.mtimeMs}:${st.size}`;
    };
    return [
      statOne(pluginDir, true),
      statOne(path.join(pluginDir, 'plugin.json'), false),
      statOne(path.join(pluginDir, 'package.json'), false),
    ].join(',');
  }

  _statConfigPathOnly(configPath) {
    if (!configPath) return 'missing';
    const probed = probeLstat(configPath);
    if (!probed.exists) return probed.code === 'ENOENT' ? 'missing' : 'unsafe';
    const st = probed.stat;
    if (st.isSymbolicLink()) return 'symlink';
    if (!st.isFile()) return 'invalid';
    return `${st.ino}:${st.mtimeMs}:${st.size}`;
  }

  _statNovConfigFast(configPath, pluginDir) {
    return `${this._statConfigPathOnly(configPath)}|${this._statPluginFast(pluginDir)}`;
  }

  _readNovStateWithStatFastPath({ forceRead = false } = {}) {
    const resolved = resolveNovPaths(this.novBridgeOpts);
    const homeDir = this.novBridgeOpts?.homeDir || null;
    const cached = this._novConfigStatCache;
    if (
      !forceRead &&
      cached &&
      cached.configPath === resolved.configPath &&
      cached.pluginDir === resolved.pluginDir &&
      cached.state?.installed === resolved.installed &&
      cached.state?.version === resolved.version &&
      cached.cfgSig &&
      cached.cfgSig !== 'missing' &&
      cached.cfgSig !== 'symlink' &&
      cached.cfgSig !== 'unsafe' &&
      cached.cfgSig !== 'invalid' &&
      resolved.dataDir &&
      !findSymlinkViolation(resolved.dataDir, homeDir) &&
      (!resolved.pluginDir || (resolved.pluginSignature && cached.pluginSig === resolved.pluginSignature && !findSymlinkViolation(resolved.pluginDir, homeDir)))
    ) {
      const curCfgSig = this._statConfigPathOnly(cached.configPath);
      const curPluginSig = this._statPluginFast(cached.pluginDir);
      if (curCfgSig === cached.cfgSig && (!resolved.pluginDir || curPluginSig === cached.pluginSig)) {
        return cached.state;
      }
    }
    const state = readNovState(this.novBridgeOpts);
    const configPath = state?.configPath || null;
    const pluginDir = state?.pluginDir || null;
    // Bind cached signatures strictly to fstat/probe signatures captured during discovery & readNovState,
    // never re-statting plugin manifests or config.json afterward so concurrent replacement cannot cache mismatched versions.
    const atomicCfgSig = state?.configExists && state?.signature ? state.signature : 'missing';
    const atomicPluginSig = pluginDir ? state?.pluginSignature || null : null;
    this._novConfigStatCache = {
      configPath,
      pluginDir,
      cfgSig: atomicCfgSig,
      pluginSig: atomicPluginSig,
      state,
    };
    return state;
  }

  _computeNovSignature(state) {
    if (!state) return 'none';
    return `${state.installed ? '1' : '0'}:${state.version || ''}:${state.configPath || ''}:${state.signature || 'none'}`;
  }

  _isSessionReady(session) {
    if (!session) return false;
    return typeof session.isMainContextReady === 'function'
      ? session.isMainContextReady()
      : Boolean(session.isOpen?.());
  }

  _pushInitialNovState(session, key) {
    if (this._stopped || !this.enableHostBridge || !session) return false;
    if (this.bridgeSessions.get(key) !== session) return false;
    let state;
    try {
      state = this._readNovStateWithStatFastPath({ forceRead: true });
    } catch {
      return false;
    }
    const sig = this._computeNovSignature(state);
    if (session.push?.('nov:state', { state, initial: true })) {
      session._lastNovStateSig = sig;
      this.lastNovSignature = sig;
      this._novSignatureInitialized = true;
      this.emit('nov-state-pushed', {
        signature: state.signature,
        preset: state.config?.preset || null,
        targets: 1,
        reason: 'initial',
      });
      try {
        const feedSig = computeNovFeedSignature(this.novBridgeOpts);
        if (session._lastNovFeedSig === undefined) {
          session._lastNovFeedSig = feedSig;
        }
        this.lastNovFeedSignature = feedSig;
        this._novFeedSignatureInitialized = true;
      } catch {}
      return true;
    }
    return false;
  }

  _handleHostBridgePayload(rawPayload, meta = {}) {
    if (this._stopped) {
      return { reqId: null, ok: false, error: 'Watch daemon is stopped' };
    }
    if (
      typeof rawPayload === 'string' &&
      rawPayload.length <= MAX_BRIDGE_PAYLOAD_BYTES &&
      Buffer.byteLength(rawPayload, 'utf8') <= MAX_BRIDGE_PAYLOAD_BYTES
    ) {
      try {
        const parsed = JSON.parse(rawPayload);
        if (parsed && typeof parsed === 'object' && parsed.type === 'sag:ext_pack') {
          const reqId = typeof parsed.reqId === 'string' && parsed.reqId.length <= 128 ? parsed.reqId : null;
          const loc = parsed.payload && typeof parsed.payload.locale === 'string' ? parsed.payload.locale : '';
          if (!EXT_PACK_LOCALES.includes(loc)) {
            return { reqId, ok: false, error: 'Unsupported or invalid extended pack locale' };
          }
          const pack = readExtendedPackFile(loc, this.extPacksRepoRoot);
          if (!pack) {
            return { reqId, ok: false, error: `Extended pack not found for locale: ${loc}` };
          }
          return { reqId, ok: true, data: { locale: loc, pack } };
        }
        if (parsed && typeof parsed === 'object' && parsed.type === 'sag:nov_templates') {
          const reqId = typeof parsed.reqId === 'string' && parsed.reqId.length <= 128 ? parsed.reqId : null;
          const tplRes = readNovOpsTemplates(this.novBridgeOpts);
          if (!tplRes.ok) {
            return {
              reqId,
              ok: false,
              error: sanitizePublicErrorText(tplRes.error, 'Failed to read agy-NOV templates'),
            };
          }
          return { reqId, ok: true, data: { available: tplRes.available, templates: tplRes.templates } };
        }
        if (parsed && typeof parsed === 'object' && parsed.type === 'sag:nov_feed') {
          const reqId = typeof parsed.reqId === 'string' && parsed.reqId.length <= 128 ? parsed.reqId : null;
          const feedRes = readNovFeed(this.novBridgeOpts);
          if (!feedRes.ok) {
            const rawErr = (feedRes.errors || ['Failed to read agy-NOV feed']).join('; ');
            return { reqId, ok: false, error: sanitizePublicErrorText(rawErr, 'Failed to read agy-NOV feed') };
          }
          return { reqId, ok: true, data: { available: feedRes.available, feed: feedRes.feed } };
        }
        if (parsed && typeof parsed === 'object' && parsed.type === 'sag:search_sessions') {
          const reqId = typeof parsed.reqId === 'string' && parsed.reqId.length <= 128 ? parsed.reqId : null;
          try {
            const q = String(parsed.payload?.query || '').trim().slice(0, 120);
            const rawLimit = Number(parsed.payload?.limit);
            const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(20, Math.floor(rawLimit))) : 20;
            const res = searchSanitizedSessions({
              ...(this.storageDataDir ? { dataDir: this.storageDataDir } : {}),
              query: q,
              limit,
            });
            return { reqId, ok: true, data: res };
          } catch {
            return { reqId, ok: false, error: 'Session search failed' };
          }
        }
        if (parsed && typeof parsed === 'object' && parsed.type === 'sag:storage_audit') {
          const reqId = typeof parsed.reqId === 'string' && parsed.reqId.length <= 128 ? parsed.reqId : null;
          try {
            const cacheKey = this.storageDataDir ? path.resolve(this.storageDataDir) : '__default__';
            const nowMs = this.now();
            const cached = this._storageAuditCache.get(cacheKey);
            if (cached && cached.expiresAt > nowMs) {
              return { reqId, ok: true, data: cached.data };
            }
            const rep = auditAntigravityStorage({
              ...(this.storageDataDir ? { dataDir: this.storageDataDir } : {}),
              topN: 5,
            });
            const data = {
              exists: Boolean(rep?.exists),
              totalBytes: Number(rep?.totalBytes) || 0,
              totalFiles: Number(rep?.totalFiles) || 0,
              brainSessionCount: Number(rep?.brain?.sessionCount) || 0,
              brainBytes: Number(rep?.brain?.totalBytes) || 0,
              conversationCount: Number(rep?.conversations?.fileCount) || 0,
              conversationBytes: Number(rep?.conversations?.totalBytes) || 0,
              walActive: Boolean(rep?.sqlite?.walActive),
              orphanCount: Array.isArray(rep?.orphans) ? rep.orphans.length : 0,
              corruptCount: Array.isArray(rep?.corruptFiles) ? rep.corruptFiles.length : 0,
              warningCount: Array.isArray(rep?.warnings) ? rep.warnings.length : 0,
            };
            if (this._storageAuditCache.size >= 8) {
              const oldestKey = this._storageAuditCache.keys().next().value;
              if (oldestKey !== undefined) this._storageAuditCache.delete(oldestKey);
            }
            this._storageAuditCache.set(cacheKey, {
              expiresAt: nowMs + STORAGE_AUDIT_CACHE_TTL_MS,
              data,
            });
            return { reqId, ok: true, data };
          } catch {
            return { reqId, ok: false, error: 'Storage audit failed' };
          }
        }
        if (parsed && typeof parsed === 'object' && parsed.type === 'sag:quota_summary') {
          const reqId = typeof parsed.reqId === 'string' && parsed.reqId.length <= 128 ? parsed.reqId : null;
          return this._fetchQuotaSummaryCoalesced().then((data) => ({ reqId, ok: true, data }));
        }
        if (parsed && typeof parsed === 'object' && parsed.type === 'sag:telemetry_snapshot') {
          const reqId = typeof parsed.reqId === 'string' && parsed.reqId.length <= 128 ? parsed.reqId : null;
          try {
            const cascadeId = typeof parsed.payload?.cascadeId === 'string' ? parsed.payload.cascadeId.slice(0, 128) : '';
            const novDirHint = this.novBridgeOpts?.explicitDataDir || this.novBridgeOpts?.dataDir || undefined;
            const snap = readLocalTelemetrySnapshot({
              ...(this.storageDataDir ? { dataDir: this.storageDataDir } : {}),
              cascadeId,
              ...(novDirHint ? { novDataDir: novDirHint } : {}),
            });
            return { reqId, ok: true, data: snap };
          } catch {
            return { reqId, ok: false, error: 'Telemetry snapshot failed' };
          }
        }
        if (
          parsed &&
          typeof parsed === 'object' &&
          (parsed.type === 'sag:translate_status' ||
            parsed.type === 'sag:translate_save_provider' ||
            parsed.type === 'sag:translate_save_config' ||
            parsed.type === 'sag:translate_text' ||
            parsed.type === 'sag:translate_cancel' ||
            parsed.type === 'sag:translate_batch_titles' ||
            parsed.type === 'sag:translate_diagnose' ||
            parsed.type === 'sag:translate_cache_stats' ||
            parsed.type === 'sag:translate_clear_cache' ||
            parsed.type === 'sag:translate_profiles' ||
            parsed.type === 'sag:translate_save_profile' ||
            parsed.type === 'sag:translate_delete_profile' ||
            parsed.type === 'sag:translate_set_active_profile')
        ) {
          const reqId = typeof parsed.reqId === 'string' && parsed.reqId.length <= 128 ? parsed.reqId : null;
          const payload = parsed.payload || {};
          const streamRequestId = typeof payload.requestId === 'string' ? payload.requestId.slice(0, 128) : '';
          const scopeKey = meta?.targetId ? String(meta.targetId) : '';
          const session = scopeKey ? this.bridgeSessions.get(scopeKey) : null;
          const bridgeOpts = {
            ...(scopeKey ? { scopeKey } : {}),
            ...(parsed.type === 'sag:translate_text' && streamRequestId && session?.push
              ? {
                  onChunk: ({ partial }) => {
                    try {
                      session.push('translate:chunk', { requestId: streamRequestId, partial });
                    } catch {}
                  },
                }
              : {}),
          };
          return Promise.resolve(this.translatorService.handleBridgeRequest(parsed.type, payload, bridgeOpts))
            .then((res) => {
              const out = { reqId, ...(res || { ok: false, error: 'Translator service error' }) };
              if (out.error) out.error = sanitizePublicErrorText(out.error, 'Translator service error');
              return out;
            })
            .catch((err) => ({
              reqId,
              ok: false,
              error:
                err instanceof SagDomainError && err.expose
                  ? sanitizePublicErrorText(err.message, 'Translator service error')
                  : 'Translator service error',
            }));
        }
      } catch {}
    }

    const res = handleBridgePayload(rawPayload, this.novBridgeOpts);
    if (res && typeof res === 'object' && res.error) {
      res.error = sanitizePublicErrorText(res.error, 'Bridge command failed');
    }
    if (res.ok && res._meta?.mutated && res.data) {
      this._novConfigStatCache = {
        configPath: res.data.configPath || null,
        pluginDir: res.data.pluginDir || null,
        cfgSig: res.data.configExists && res.data.signature ? res.data.signature : 'missing',
        pluginSig: res.data.pluginDir ? res.data.pluginSignature || null : null,
        state: res.data,
      };
      const nextSig = this._computeNovSignature(res.data);
      this.lastNovSignature = nextSig;
      this._novSignatureInitialized = true;
      let peersPushed = 0;
      for (const [key, session] of this.bridgeSessions.entries()) {
        if (key === meta.targetId || session?.targetId === meta.targetId) {
          if (session) session._lastNovStateSig = nextSig;
          continue;
        }
        if (session?.push?.('nov:state', { state: res.data })) {
          session._lastNovStateSig = nextSig;
          peersPushed += 1;
        }
      }
      if (peersPushed > 0) {
        this.emit('nov-state-pushed', {
          signature: res.data.signature,
          preset: res.data.config?.preset || null,
          targets: peersPushed,
        });
      }
    }
    return res;
  }

  _ensureBridgeSession(key, wsUrl, reInjected = false, pageId = null) {
    if (this._stopped || !this.enableHostBridge || !wsUrl) return null;
    const existing = this.bridgeSessions.get(key);
    if (existing && !existing.closed && existing.wsUrl === wsUrl) {
      const isReady = this._isSessionReady(existing);
      const isOpen = Boolean(existing.isOpen?.());
      if (reInjected) {
        existing.ensureBinding?.();
        if (isReady) {
          existing._unreadyBindAttempts = 0;
          this._pushInitialNovState(existing, key);
        }
        return existing;
      }
      if (isOpen && !isReady) {
        const failCount = (existing._unreadyBindAttempts || 0) + (existing._bindingFailureCount || 0);
        if (failCount >= MAX_ZOMBIE_BRIDGE_BIND_FAILURES) {
          try { existing.close?.(); } catch {}
          this.bridgeSessions.delete(key);
        } else {
          const hasInFlightFrameTree = existing._frameTreeReqId !== null && existing._frameTreeReqId !== undefined;
          if (!hasInFlightFrameTree) {
            existing._unreadyBindAttempts = (existing._unreadyBindAttempts || 0) + 1;
            existing.ensureBinding?.();
          }
          return existing;
        }
      } else {
        if (isReady) existing._unreadyBindAttempts = 0;
        return existing;
      }
    }
    if (existing) {
      try { existing.close?.(); } catch {}
      this.bridgeSessions.delete(key);
    }

    const sessionArgs = {
      targetId: pageId || key,
      wsUrl,
      WebSocketImpl: this.WebSocketImpl,
      onPayload: (rawPayload, meta) => this._handleHostBridgePayload(rawPayload, meta),
      onReady: (sess) => {
        this._pushInitialNovState(sess, key);
      },
      onClose: (sess) => {
        if (this.bridgeSessions.get(key) === sess) {
          this.bridgeSessions.delete(key);
        }
      },
      onEvent: (eventName, data) => this.emit(eventName, data),
    };

    const session = this.createBridgeSession
      ? this.createBridgeSession(sessionArgs)
      : new HostBridgeSession(sessionArgs);
    this.bridgeSessions.set(key, session);
    session.open?.();
    if (this._stopped) {
      this._closeBridgeSession(key);
      return null;
    }
    return session;
  }

  _closeBridgeSession(key) {
    const existing = this.bridgeSessions.get(key);
    if (!existing) return;
    this.bridgeSessions.delete(key);
    try { existing.close?.(); } catch {}
  }

  _closeAllBridgeSessions() {
    for (const [key, session] of [...this.bridgeSessions.entries()]) {
      this.bridgeSessions.delete(key);
      try { session.close?.(); } catch {}
    }
  }

  syncNovStateToBridges({ forcePush = false } = {}) {
    if (this._stopped || !this.enableHostBridge || this.bridgeSessions.size === 0) {
      return { pushed: 0, changed: false };
    }
    let state;
    try {
      state = this._readNovStateWithStatFastPath({ forceRead: Boolean(forcePush) });
    } catch {
      return { pushed: 0, changed: false };
    }
    const sig = this._computeNovSignature(state);
    const sessions = [...this.bridgeSessions.values()];
    const readySessions = sessions.filter((s) => this._isSessionReady(s));
    if (!forcePush && readySessions.length === 0) {
      return { pushed: 0, changed: false, signature: sig };
    }

    if (!this._novSignatureInitialized) {
      this.lastNovSignature = sig;
      this._novSignatureInitialized = true;
      if (!forcePush) {
        for (const s of readySessions) {
          if (s._lastNovStateSig === undefined) s._lastNovStateSig = sig;
        }
        return { pushed: 0, changed: false, signature: sig };
      }
    }

    const targetsToPush = forcePush
      ? sessions
      : readySessions.filter((s) => s._lastNovStateSig !== sig);

    if (targetsToPush.length === 0) {
      this.lastNovSignature = sig;
      return { pushed: 0, changed: false, signature: sig };
    }

    let pushed = 0;
    for (const session of targetsToPush) {
      if (session?.push?.('nov:state', { state })) {
        session._lastNovStateSig = sig;
        pushed += 1;
      }
    }
    if (pushed > 0 || forcePush) {
      this.lastNovSignature = sig;
    }
    if (pushed > 0) {
      this.emit('nov-state-pushed', {
        signature: state.signature,
        preset: state.config?.preset || null,
        targets: pushed,
      });
    }
    return { pushed, changed: pushed > 0 || forcePush, signature: sig };
  }

  syncNovFeedToBridges({ forcePush = false } = {}) {
    if (this._stopped || !this.enableHostBridge || this.bridgeSessions.size === 0) {
      return { pushed: 0, changed: false };
    }
    let sig;
    try {
      sig = computeNovFeedSignature(this.novBridgeOpts);
    } catch {
      return { pushed: 0, changed: false };
    }
    const sessions = [...this.bridgeSessions.values()];
    const readySessions = sessions.filter((s) => this._isSessionReady(s));
    if (!forcePush && readySessions.length === 0) {
      return { pushed: 0, changed: false, signature: sig };
    }

    if (!this._novFeedSignatureInitialized) {
      this.lastNovFeedSignature = sig;
      this._novFeedSignatureInitialized = true;
      if (!forcePush) {
        for (const s of readySessions) {
          if (s._lastNovFeedSig === undefined) s._lastNovFeedSig = sig;
        }
        return { pushed: 0, changed: false, signature: sig };
      }
    }

    const targetsToPush = forcePush
      ? sessions
      : readySessions.filter((s) => s._lastNovFeedSig !== sig);

    if (targetsToPush.length === 0) {
      this.lastNovFeedSignature = sig;
      return { pushed: 0, changed: false, signature: sig };
    }

    const feedRes = readNovFeed(this.novBridgeOpts);
    const readFailed = !feedRes.ok;
    const available = !readFailed && Boolean(feedRes.available);
    const errorMsg = readFailed
      ? sanitizePublicErrorText(
          Array.isArray(feedRes.errors) && feedRes.errors.length ? feedRes.errors.join('; ') : '',
          'Failed to read agy-NOV feed'
        )
      : null;

    let pushed = 0;
    for (const session of targetsToPush) {
      const payload = readFailed
        ? { available: false, stale: true, error: errorMsg, feed: null }
        : available
          ? { available: true, feed: feedRes.feed }
          : { available: false, stale: true, feed: null };
      if (session?.push?.('nov:feed', payload)) {
        session._lastNovFeedSig = sig;
        pushed += 1;
      }
    }
    if (pushed > 0 || forcePush) {
      this.lastNovFeedSignature = sig;
    }
    if (pushed > 0 && available) {
      this.emit('nov-feed-pushed', {
        signature: sig,
        writeLockActive: Boolean(feedRes.feed?.spec?.writeLockActive),
        targets: pushed,
      });
    }
    if (readFailed) {
      return { pushed, changed: pushed > 0 || forcePush, signature: sig, error: errorMsg };
    }
    return { pushed, changed: pushed > 0 || forcePush, signature: sig, available, feed: available ? feedRes.feed : null };
  }

  async reconcileOnce() {
    const cycleGen = this._runGen;
    const isAbortedCycle = () => this._stopped || this._runGen !== cycleGen;
    if (isAbortedCycle()) {
      return {
        status: 'stopped',
        port: null,
        attached: 0,
        reused: 0,
        yielded: 0,
        errors: 0,
        nextDelayMs: this.currentDelayMs,
      };
    }
    this.cycleCount += 1;
    const port = this.discoverPort(this.explicitPort);
    if (!port) {
      this.attachedTargets.clear();
      this._closeAllBridgeSessions();
      this.lastPort = null;
      const nextDelayMs = this.cycleCount === 1 ? this.currentDelayMs : this._bumpBackoff(2);
      const out = { status: 'no-port', port: null, attached: 0, reused: 0, yielded: 0, errors: 0, nextDelayMs };
      this.emit('waiting-port', out);
      return out;
    }

    let targets;
    try {
      targets = await this.listTargets(port);
    } catch (err) {
      if (isAbortedCycle()) {
        // Stale aborted cycles must NEVER clear shared attachedTargets/bridgeSessions created by a newer runGen
        return {
          status: 'stopped',
          port,
          attached: 0,
          reused: 0,
          yielded: 0,
          errors: 0,
          nextDelayMs: this.currentDelayMs,
        };
      }
      this.attachedTargets.clear();
      this._closeAllBridgeSessions();
      this.lastPort = null;
      const nextDelayMs = this._bumpBackoff(2);
      const out = {
        status: 'unreachable',
        port,
        error: err?.message || String(err),
        attached: 0,
        reused: 0,
        yielded: 0,
        errors: 1,
        nextDelayMs,
      };
      this.emit('port-unreachable', out);
      return out;
    }

    if (isAbortedCycle()) {
      return {
        status: 'stopped',
        port,
        attached: 0,
        reused: 0,
        yielded: 0,
        errors: 0,
        nextDelayMs: this.currentDelayMs,
      };
    }

    const portChanged = this.lastPort !== null && this.lastPort !== port;
    if (portChanged) {
      this.attachedTargets.clear();
      this._closeAllBridgeSessions();
    }
    this.lastPort = port;

    const hostPages = (Array.isArray(targets) ? targets : []).filter((t) => isAntigravityHostTarget(t, { expectedPort: port }));
    const activeKeys = new Set();
    let changed = portChanged;
    let attached = 0;
    let reused = 0;
    let yielded = 0;
    let errors = 0;

    const bundleCache = new Map();
    const getBundle = (extLocale = null) => {
      const cacheKey = String(extLocale || '');
      if (!bundleCache.has(cacheKey)) {
        bundleCache.set(cacheKey, this.buildInject(extLocale ? { extLocale } : undefined));
      }
      return bundleCache.get(cacheKey);
    };

    for (const page of hostPages) {
      if (isAbortedCycle()) break;
      const key = String(page.id || page.webSocketDebuggerUrl);
      activeKeys.add(key);
      const prev = this.attachedTargets.get(key);
      let probedLocale = null;

      try {
        let needsReinject = false;
        if (prev && prev.wsUrl === page.webSocketDebuggerUrl && prev.url === page.url) {
          const probe = await this.evalTarget(page.webSocketDebuggerUrl, PROBE_EXPRESSION);
          if (isAbortedCycle()) break;
          if (probe?.locale && typeof probe.locale === 'string') probedLocale = probe.locale;
          if (probe?.state === 'yielded' || probe?.state === 'removed-by-user') {
            yielded += 1;
            prev.status = probe.state === 'removed-by-user' ? 'removed-by-user' : 'yielded';
            prev.updatedAt = this.now();
            this._closeBridgeSession(key);
            continue;
          }
          if (probe?.state === 'mounted' && probe.codeHash && probe.codeHash === prev.codeHash) {
            reused += 1;
            prev.updatedAt = this.now();
            this._ensureBridgeSession(key, page.webSocketDebuggerUrl, false, page.id || null);
            continue;
          }
          needsReinject = true;
        }

        const liveCheck = await verifyLiveAntigravityHostTarget(page, this.evalTarget, { expectedPort: port });
        if (isAbortedCycle()) break;
        if (!liveCheck.ok) {
          errors += 1;
          this.attachedTargets.delete(key);
          this._closeBridgeSession(key);
          this.emit('target-skipped', { port, targetId: key, title: page.title || '', reason: liveCheck.reason });
          continue;
        }

        const bundle = getBundle(probedLocale);
        if (isAbortedCycle()) break;
        const res = await this.evalTarget(page.webSocketDebuggerUrl, bundle.expression);
        if (isAbortedCycle()) break;
        if (res?.yielded) {
          yielded += 1;
          const nextStatus = res.removedByUser ? 'removed-by-user' : 'yielded';
          if (
            !prev ||
            prev.status !== nextStatus ||
            prev.wsUrl !== page.webSocketDebuggerUrl ||
            prev.url !== page.url
          ) {
            changed = true;
          }
          this.attachedTargets.set(key, {
            codeHash: bundle.codeHash,
            url: page.url,
            wsUrl: page.webSocketDebuggerUrl,
            status: nextStatus,
            updatedAt: this.now(),
          });
          this._closeBridgeSession(key);
          this.emit('target-yielded', { port, targetId: key, title: page.title || '', url: page.url });
        } else if (res?.ok) {
          attached += 1;
          const nextCodeHash = res.codeHash || bundle.codeHash;
          if (
            !prev ||
            needsReinject ||
            prev.status !== 'attached' ||
            prev.codeHash !== nextCodeHash ||
            prev.wsUrl !== page.webSocketDebuggerUrl ||
            prev.url !== page.url
          ) {
            changed = true;
          }
          this.attachedTargets.set(key, {
            codeHash: nextCodeHash,
            url: page.url,
            wsUrl: page.webSocketDebuggerUrl,
            status: 'attached',
            updatedAt: this.now(),
          });
          this._ensureBridgeSession(key, page.webSocketDebuggerUrl, true, page.id || null);
          this.emit('target-attached', {
            port,
            targetId: key,
            title: page.title || '',
            reused: Boolean(res.reused),
            codeHash: nextCodeHash,
          });
        } else {
          errors += 1;
          this.attachedTargets.delete(key);
          this._closeBridgeSession(key);
          this.emit('target-skipped', { port, targetId: key, title: page.title || '', result: res });
        }
      } catch (err) {
        if (isAbortedCycle()) break;
        errors += 1;
        this.attachedTargets.delete(key);
        this._closeBridgeSession(key);
        this.emit('target-error', { port, targetId: key, title: page.title || '', error: err?.message || String(err) });
      }
    }

    if (isAbortedCycle()) {
      return {
        status: 'stopped',
        port,
        hostPages: hostPages.length,
        attached,
        reused,
        yielded,
        errors,
        nextDelayMs: this.currentDelayMs,
      };
    }

    for (const key of [...this.attachedTargets.keys()]) {
      if (!activeKeys.has(key)) {
        this.attachedTargets.delete(key);
        this._closeBridgeSession(key);
        changed = true;
        this.emit('target-closed', { port, targetId: key });
      }
    }
    for (const key of [...this.bridgeSessions.keys()]) {
      if (!activeKeys.has(key)) {
        this._closeBridgeSession(key);
      }
    }

    if (this.enableHostBridge && this.bridgeSessions.size > 0) {
      this.syncNovStateToBridges();
      this.syncNovFeedToBridges();
    }

    const nextDelayMs = changed ? this._resetBackoff() : this._bumpBackoff(1.5);
    const allTargetsFailed = hostPages.length > 0 && attached === 0 && reused === 0 && yielded === 0 && errors > 0;
    const status = hostPages.length === 0 ? 'no-host-windows' : allTargetsFailed ? 'all-failed' : 'ok';
    const ok = status === 'ok';
    const summary = {
      ok,
      status,
      port,
      hostPages: hostPages.length,
      attached,
      reused,
      yielded,
      errors,
      nextDelayMs,
    };
    this.emit('cycle', summary);
    return summary;
  }

  prepareForStart() {
    if (!this.translatorService || this._currentTranslatorClosed || this.translatorService._closed) {
      this.translatorService = this._translatorServiceFactory
        ? this._translatorServiceFactory(this._translatorOpts)
        : new TranslatorService(this._translatorOpts);
      this._ownsCurrentTranslator = true;
      this._currentTranslatorClosed = false;
    }
    this._stopped = false;
    this.running = true;
  }

  start() {
    if (this.running) return;
    this.prepareForStart();
    this._runGen += 1;
    const runGen = this._runGen;
    const tick = async () => {
      if (!this.running || this._stopped || this._runGen !== runGen) return;
      let nextDelayMs = this.currentDelayMs;
      try {
        const res = await this.reconcileOnce();
        if (res && typeof res.nextDelayMs === 'number' && Number.isFinite(res.nextDelayMs)) {
          nextDelayMs = res.nextDelayMs;
        }
      } catch (err) {
        if (!this.running || this._stopped || this._runGen !== runGen) return;
        nextDelayMs = this._bumpBackoff(2);
        this.emit('error', { error: err?.message || String(err), nextDelayMs });
      } finally {
        if (this.running && !this._stopped && this._runGen === runGen) {
          this.timer = this.setTimer(tick, nextDelayMs);
          this.timer?.unref?.();
        }
      }
    };
    void tick();
  }

  _fetchQuotaSummaryCoalesced() {
    const safeNow = () => {
      try {
        return this.now();
      } catch {
        return Date.now();
      }
    };
    const nowMs = this.now();
    if (this._quotaSummaryCache && this._quotaSummaryCache.expiresAt > nowMs) {
      return Promise.resolve(this._quotaSummaryCache.data);
    }
    if (this._stopped) {
      return Promise.resolve({
        available: false,
        reason: 'stopped',
        fetchedAt: safeNow(),
        groups: [],
      });
    }
    const reqGen = this._runGen;
    if (this._quotaInFlight && this._quotaInFlight.gen === reqGen) {
      return this._quotaInFlight.promise;
    }

    const controller = new AbortController();
    const entry = { gen: reqGen, controller, promise: null };
    let settled = false;
    let settleResolve = null;

    const finishWithResult = (data, ttlMs) => {
      if (settled) return;
      if (controller.signal.aborted || this._stopped || this._runGen !== reqGen) {
        settled = true;
        settleResolve?.({
          available: false,
          reason: 'stopped',
          fetchedAt: safeNow(),
          groups: [],
        });
        return;
      }
      const expiresAt = safeNow() + ttlMs;
      // Re-check generation and abort state after safeNow() in case the clock hook re-entered stop/start.
      if (settled || controller.signal.aborted || this._stopped || this._runGen !== reqGen) {
        if (!settled) {
          settled = true;
          settleResolve?.({
            available: false,
            reason: 'stopped',
            fetchedAt: safeNow(),
            groups: [],
          });
        }
        return;
      }
      settled = true;
      this._quotaSummaryCache = { expiresAt, data };
      settleResolve?.(data);
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      settleResolve?.({
        available: false,
        reason: 'stopped',
        fetchedAt: safeNow(),
        groups: [],
      });
    };

    const racedPromise = new Promise((resolve) => {
      settleResolve = resolve;
    }).finally(() => {
      controller.signal.removeEventListener('abort', onAbort);
      this._quotaControllers.delete(controller);
      if (this._quotaInFlight === entry) {
        this._quotaInFlight = null;
      }
    });

    entry.promise = racedPromise;
    this._quotaControllers.add(controller);
    this._quotaInFlight = entry;
    controller.signal.addEventListener('abort', onAbort, { once: true });

    let rawFetch;
    try {
      rawFetch = Promise.resolve(this.fetchQuotaSummary({ signal: controller.signal }));
    } catch (syncErr) {
      rawFetch = Promise.reject(syncErr);
    }
    rawFetch.catch(() => {});

    rawFetch.then(
      (summary) => {
        if (settled) return;
        try {
          const data =
            summary && typeof summary === 'object'
              ? summary
              : { available: false, fetchedAt: safeNow(), groups: [] };
          const ttl = Boolean(data.available) ? QUOTA_SUMMARY_CACHE_TTL_MS : 15000;
          finishWithResult(data, ttl);
        } catch {
          finishWithResult(
            {
              available: false,
              reason: 'fetch-failed',
              fetchedAt: safeNow(),
              groups: [],
            },
            15000
          );
        }
      },
      () => {
        finishWithResult(
          {
            available: false,
            reason: controller.signal.aborted ? 'stopped' : 'fetch-failed',
            fetchedAt: safeNow(),
            groups: [],
          },
          15000
        );
      }
    );

    return racedPromise;
  }

  stop() {
    this._runGen += 1;
    this._stopped = true;
    this.running = false;
    if (this.timer) {
      this.clearTimer(this.timer);
      this.timer = null;
    }
    const pendingQuotaCtrls = Array.from(this._quotaControllers);
    this._quotaControllers.clear();
    this._quotaInFlight = null;
    this._closeAllBridgeSessions();
    if (this._ownsCurrentTranslator) {
      try { this.translatorService?.close?.(); } catch {}
      this._currentTranslatorClosed = true;
      this.translatorService = null;
      this._ownsCurrentTranslator = false;
    }
    for (const ctrl of pendingQuotaCtrls) {
      try {
        ctrl.abort(new Error('Watch daemon stopped'));
      } catch {}
    }
    this.emit('stopped', { trackedTargets: this.attachedTargets.size });
  }

  getState() {
    return {
      running: this.running,
      lastPort: this.lastPort,
      currentDelayMs: this.currentDelayMs,
      cycleCount: this.cycleCount,
      bridgeSessions: this.bridgeSessions.size,
      trackedTargets: [...this.attachedTargets.entries()].map(([id, info]) => ({ id, ...info })),
    };
  }
}

export const SessionGuardWatchDaemon = SagWatchDaemon;

export async function startWatchDaemonCli(argv = process.argv.slice(2), deps = {}) {
  const opts = parseWatchArgs(argv);
  const out = deps.out || { stdout: (s) => console.log(s), stderr: (s) => console.error(s) };
  if (opts.help) {
    const usage = [
      'Usage: agy-sag watch [--port=<1024..65535>] [--preset=<name>] [--lang=<locale>] [--threshold=<50..98|off>] [--mode=<mode>] [--interval=<ms>] [--max-backoff=<ms>] [--once] [--json] [--help]',
    ].join('\n');
    out.stdout(usage);
    return { ok: true, help: true, data: usage };
  }

  const isMockedCall = Boolean(deps.discoverPort || deps.listTargets || deps.evalTarget);
  const shouldLoadLocal =
    deps.loadLocalConfig === true || (deps.loadLocalConfig !== false && !isMockedCall);
  const localCfg = shouldLoadLocal
    ? readLocalSagConfig({
        explicitPath: deps.localConfigPath || null,
        homeDir: deps.homeDir,
        env: deps.env,
        platform: deps.platform,
      })
    : null;
  const rawCliPatch = buildConfigPatchFromOpts(opts, localCfg);
  const cfgPatch = mergeMigratedConfigPatch(rawCliPatch, localCfg);

  const formatLog = (ev) => {
    if (opts.json) {
      if (opts.once) out.stderr(JSON.stringify(ev));
      else out.stdout(JSON.stringify(ev));
      return;
    }
    if (ev.event === 'waiting-port') {
      out.stdout(`[agy-Sag:watch] Waiting for Antigravity debug port... (retry in ${Math.round(ev.nextDelayMs / 1000)}s)`);
    } else if (ev.event === 'port-unreachable') {
      out.stdout(`[agy-Sag:watch] Port ${ev.port} unreachable (${ev.error}); retrying in ${Math.round(ev.nextDelayMs / 1000)}s`);
    } else if (ev.event === 'target-attached') {
      out.stdout(`[agy-Sag:watch] Attached -> "${ev.title || ev.targetId}" (port ${ev.port}, hash ${ev.codeHash})`);
    } else if (ev.event === 'target-yielded') {
      out.stdout(`[agy-Sag:watch] Yielded to host integrator on "${ev.title || ev.targetId}"`);
    } else if (ev.event === 'target-closed') {
      out.stdout(`[agy-Sag:watch] Target closed -> ${ev.targetId}`);
    } else if (ev.event === 'nov-state-pushed') {
      out.stdout(`[agy-Sag:watch] Synced agy-NOV state (preset=${ev.preset || 'custom'}) -> ${ev.targets} window(s)`);
    } else if (ev.event === 'target-error') {
      out.stderr(`[agy-Sag:watch] Target error (${ev.targetId}): ${ev.error}`);
    } else if (ev.event === 'stopped') {
      out.stdout('[agy-Sag:watch] Watch daemon stopped cleanly.');
    }
  };

  const daemon = new SagWatchDaemon({
    ...deps,
    port: opts.port ?? deps.port ?? null,
    config: Object.keys(cfgPatch).length ? cfgPatch : deps.config,
    intervalMs: opts.intervalMs,
    maxBackoffMs: opts.maxBackoffMs,
    enableHostBridge: opts.once ? false : deps.enableHostBridge,
    onEvent: deps.onEvent || formatLog,
  });

  if (opts.once) {
    const res = await daemon.reconcileOnce();
    if (opts.json) out.stdout(JSON.stringify(res));
    if (res.status !== 'ok' || res.ok === false) process.exitCode = 1;
    daemon.stop();
    return res;
  }

  const keepAliveHandle = setInterval(() => {}, 60_000);
  const baseStop = daemon.stop.bind(daemon);
  let cleaned = false;
  const onSig = () => {
    daemon.stop();
    process.exitCode = 0;
  };
  daemon.stop = () => {
    if (!cleaned) {
      cleaned = true;
      clearInterval(keepAliveHandle);
      process.off('SIGINT', onSig);
      process.off('SIGTERM', onSig);
    }
    baseStop();
  };
  process.on('SIGINT', onSig);
  process.on('SIGTERM', onSig);

  if (!opts.json) {
    out.stdout(
      `[agy-Sag:watch] Starting auto-attach watch daemon (interval=${opts.intervalMs}ms, maxBackoff=${opts.maxBackoffMs}ms). Press Ctrl+C to stop.`
    );
  }
  daemon.start();
  return daemon;
}
