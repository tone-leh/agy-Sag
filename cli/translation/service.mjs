/**
 * TranslatorService coordinator: concurrency pool, 0600 LRU disk cache,
 * profile resolution, batch title parsing, secret-redacted errors, and bridge RPCs.
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { assertNoSymlinkAncestors } from '../platform-utils.mjs';
import { sanitizePublicErrorText } from '../shared/errors.mjs';
import {
  CACHE_FLUSH_DEBOUNCE_MS,
  DEFAULT_PROVIDERS,
  DEFAULT_TIMEOUT_MS,
  LANG_NAME_MAP,
  MAX_BATCH_TITLES,
  MAX_CACHE_BYTES,
  MAX_CACHE_ENTRIES,
  MAX_CONCURRENT_REQUESTS,
  MAX_CUSTOM_PROMPT_CHARS,
  MAX_TRANSLATE_TEXT_CHARS,
  MAX_WAIT_QUEUE_SIZE,
  STYLE_PRESETS,
  TRANSLATOR_ENGINES,
  cleanStr,
} from './constants.mjs';
import { fitHttpErrorPreview, makeServiceClosedError, translateViaLlm, translateViaMt } from './providers.mjs';
import { validateEndpointUrl } from './proxy-ssrf.mjs';
import {
  getSafeProviderStatus,
  maskProfile,
  readProviderSecrets,
  resolveCachePath,
  updateProviderConfig,
  writeFileAtomic0600,
  writeProviderSecrets,
} from './secrets-store.mjs';

function parseNumberedBatchOutput(rawText, expectedCount) {
  const map = new Map();
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines) {
    const m = line.match(/^(?:\[(\d+)\]|(\d+)[.)])\s*(.+)$/);
    if (m) {
      const idx = Number(m[1] || m[2]) - 1;
      const val = m[3].trim();
      if (Number.isInteger(idx) && idx >= 0 && idx < expectedCount && val) {
        map.set(idx, val);
      }
    }
  }
  if (map.size === 0 && lines.length === expectedCount) {
    for (let i = 0; i < expectedCount; i += 1) {
      if (lines[i]) map.set(i, lines[i]);
    }
  }
  return map;
}

function redactErrorMessage(err) {
  const pre = String(err?.message || 'Translation failed')
    .replace(/(https?:\/\/)[^/\s:@]+:[^/\s@]+@/gi, '$1***@')
    .replace(/\bBasic\s+[A-Za-z0-9+/=._-]+/gi, 'Basic [REDACTED]')
    .replace(/\b(?:x-api-key|x-goog-api-key)[-_:=A-Za-z0-9]{6,}/gi, '[REDACTED_KEY]');
  const sanitized = sanitizePublicErrorText(pre, 'Translation failed');
  const httpMatch = sanitized.match(/^(HTTP \d+: )([\s\S]+)$/);
  if (httpMatch) {
    const fitted = fitHttpErrorPreview(httpMatch[2]);
    return fitted ? `${httpMatch[1]}${fitted}` : httpMatch[1].trimEnd().replace(/:$/, '');
  }
  return sanitized;
}

export class TranslatorService {
  constructor(options = {}) {
    this.options = options;
    this.hasCustomFetch = typeof options.fetchFn === 'function';
    this.fetchFn = options.fetchFn || globalThis.fetch;
    this.timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : DEFAULT_TIMEOUT_MS;
    this.nowFn = typeof options.nowFn === 'function' ? options.nowFn : Date.now;
    this.cachePath = resolveCachePath(options);
    this.cache = new Map();
    this._cacheFlushTimer = null;
    this._cacheDirty = false;
    this._persisted = false;
    this._lastPersistedHash = '';
    this._mtState = {
      cooldown: { google: 0, bing: 0 },
      bingToken: '',
      bingTokenExpiresAt: 0,
    };
    this.inFlight = 0;
    this.waitQueue = [];
    this._activeControllers = new Set();
    this._requestTracks = new Map();
    this._closed = false;
    this._loadDiskCache();
  }

  _loadDiskCache() {
    if (!this.cachePath) return;
    const platform = this.options.platform || process.platform;
    try {
      assertNoSymlinkAncestors(this.cachePath, { platform });
      const st = fs.lstatSync(this.cachePath);
      if (st.isSymbolicLink() || !st.isFile() || st.size > MAX_CACHE_BYTES * 2) {
        return;
      }
      const rawText = fs.readFileSync(this.cachePath, 'utf8');
      const parsed = JSON.parse(rawText);
      const entries = Array.isArray(parsed?.entries)
        ? parsed.entries
        : parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? Object.entries(parsed)
          : [];
      for (const item of entries) {
        if (!Array.isArray(item) || item.length < 2) continue;
        const [k, v] = item;
        if (typeof k === 'string' && k && typeof v === 'string' && v) {
          this.cache.set(k, v);
        }
      }
      this._trimCacheLimits();
      this._lastPersistedHash = crypto.createHash('sha256').update(this._serializeCachePayload()).digest('hex');
      this._persisted = true;
      this._cacheDirty = false;
    } catch {
      this.cache.clear();
      this._persisted = false;
      this._cacheDirty = false;
    }
  }

  _trimCacheLimits() {
    while (this.cache.size > MAX_CACHE_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest === undefined) break;
      this.cache.delete(oldest);
    }
    // Enforce byte ceiling (800 KB) by evicting oldest entries
    let serialized = this._serializeCachePayload();
    while (Buffer.byteLength(serialized, 'utf8') > MAX_CACHE_BYTES && this.cache.size > 0) {
      const oldest = this.cache.keys().next().value;
      if (oldest === undefined) break;
      this.cache.delete(oldest);
      serialized = this._serializeCachePayload();
    }
    return serialized;
  }

  _serializeCachePayload() {
    return JSON.stringify({ version: 1, entries: Array.from(this.cache.entries()) });
  }

  _scheduleCacheFlush() {
    if (!this.cachePath) return;
    if (this._cacheFlushTimer) clearTimeout(this._cacheFlushTimer);
    this._cacheFlushTimer = setTimeout(() => {
      this._cacheFlushTimer = null;
      this.flushCacheSync();
    }, CACHE_FLUSH_DEBOUNCE_MS);
    this._cacheFlushTimer?.unref?.();
  }

  flushCacheSync({ force = false } = {}) {
    if (this._cacheFlushTimer) {
      clearTimeout(this._cacheFlushTimer);
      this._cacheFlushTimer = null;
    }
    if (!this.cachePath) return { ok: false, persisted: false };
    try {
      const payload = this._trimCacheLimits();
      const hash = crypto.createHash('sha256').update(payload).digest('hex');
      if (!force && this._persisted && hash === this._lastPersistedHash && fs.existsSync(this.cachePath)) {
        this._cacheDirty = false;
        return { ok: true, persisted: true, skipped: true };
      }
      const platform = this.options.platform || process.platform;
      writeFileAtomic0600(this.cachePath, payload, { platform, prefix: '.translator-cache' });
      this._lastPersistedHash = hash;
      this._cacheDirty = false;
      this._persisted = true;
      return { ok: true, persisted: true, skipped: false };
    } catch {
      return { ok: false, persisted: false };
    }
  }

  clearCache() {
    if (this._cacheFlushTimer) {
      clearTimeout(this._cacheFlushTimer);
      this._cacheFlushTimer = null;
    }
    this.cache.clear();
    this._cacheDirty = true;
    let cacheFileExistsOnDisk = false;
    if (this.cachePath) {
      try {
        fs.lstatSync(this.cachePath);
        cacheFileExistsOnDisk = true;
      } catch (statErr) {
        if (statErr?.code !== 'ENOENT') {
          return {
            ok: false,
            error: `Failed to inspect translator disk cache: ${statErr?.code || statErr?.message || 'IO'}`,
            data: this.getCacheStats(),
          };
        }
      }
    }
    if (cacheFileExistsOnDisk) {
      const flushRes = this.flushCacheSync({ force: true });
      if (!flushRes?.ok) {
        return { ok: false, error: 'Failed to clear translator disk cache', data: this.getCacheStats() };
      }
    } else {
      this._cacheDirty = false;
    }
    return { ok: true, data: this.getCacheStats() };
  }

  close() {
    this._closed = true;
    if (this._cacheFlushTimer) {
      clearTimeout(this._cacheFlushTimer);
      this._cacheFlushTimer = null;
    }
    if (this._cacheDirty) {
      this.flushCacheSync({ force: true });
    }
    for (const controller of Array.from(this._activeControllers)) {
      try {
        controller.abort(makeServiceClosedError());
      } catch {}
    }
    this._activeControllers.clear();
    while (this.waitQueue.length > 0) {
      const entry = this.waitQueue.shift();
      try {
        entry?.abort?.(makeServiceClosedError());
      } catch {}
    }
  }

  getCacheStats() {
    return {
      entries: this.cache.size,
      persisted: Boolean(this._persisted && !this._cacheDirty),
      cachePath: this.cachePath || '',
    };
  }

  _cacheKey(engine, model, targetLang, kind, stylePreset, customPromptHash, text, endpointTag = '', profileId = '') {
    return crypto
      .createHash('sha256')
      .update(`${engine}|${profileId}|${endpointTag}|${model}|${targetLang}|${kind}|${stylePreset}|${customPromptHash}|${text}`)
      .digest('hex');
  }

  _buildEntryCacheKey(resolved, targetLang, kind, stylePreset, promptHash, text) {
    const pCfg = resolved?.providerCfg || {};
    const rawEp = String(pCfg.baseUrl || pCfg.endpoint || '').trim();
    const endpointTag = rawEp ? crypto.createHash('sha256').update(rawEp).digest('hex').slice(0, 8) : '';
    const modelTag = pCfg.model || rawEp || 'default';
    return this._cacheKey(
      resolved.engine,
      modelTag,
      targetLang,
      kind,
      stylePreset,
      promptHash,
      text,
      endpointTag,
      resolved.profileId || ''
    );
  }

  _getCached(key) {
    if (!this.cache.has(key)) return null;
    const val = this.cache.get(key);
    this.cache.delete(key);
    this.cache.set(key, val);
    return val;
  }

  _setCached(key, val) {
    const prev = this.cache.get(key);
    if (this.cache.has(key)) this.cache.delete(key);
    this.cache.set(key, val);
    if (prev !== val) {
      this._trimCacheLimits();
      this._cacheDirty = true;
      this._scheduleCacheFlush();
    }
  }

  _buildRequestCtx(store, track = null) {
    const activeControllers = track
      ? {
          add: (c) => {
            if (!c) return;
            this._activeControllers.add(c);
            track.controllers.add(c);
            if (track.aborted || this._closed) {
              try { c.abort(makeServiceClosedError()); } catch {}
            }
          },
          delete: (c) => {
            this._activeControllers.delete(c);
            track.controllers.delete(c);
          },
        }
      : this._activeControllers;
    return {
      fetchFn: this.fetchFn,
      hasCustomFetch: this.hasCustomFetch,
      proxyMode: store.proxyMode,
      customProxyUrl: store.customProxyUrl,
      trustProxyDns: Boolean(store.trustProxyDns),
      env: this.options.env || process.env,
      platform: this.options.platform || process.platform,
      execFileSyncFn: this.options.execFileSyncFn || execFileSync,
      lookupFn: typeof this.options.lookupFn === 'function' ? this.options.lookupFn : undefined,
      nowFn: this.nowFn,
      mtState: this._mtState,
      activeControllers,
      isClosed: () => this._closed || Boolean(track?.aborted),
    };
  }

  _makeTrackKey(requestId, scopeKey = '') {
    const id = typeof requestId === 'string' ? requestId.slice(0, 128) : '';
    if (!id) return '';
    const scope = typeof scopeKey === 'string' && scopeKey ? scopeKey.slice(0, 128) : '';
    return `${scope}:${id}`;
  }

  cancelRequest(requestId, scopeKey = '') {
    const id = typeof requestId === 'string' ? requestId.slice(0, 128) : '';
    const trackKey = this._makeTrackKey(id, scopeKey);
    if (!trackKey) return { ok: true, data: { cancelled: false } };
    const track = this._requestTracks.get(trackKey);
    if (!track) return { ok: true, data: { cancelled: false } };
    track.aborted = true;
    if (track.waitEntry) {
      const idx = this.waitQueue.indexOf(track.waitEntry);
      if (idx >= 0) this.waitQueue.splice(idx, 1);
      try { track.waitEntry.abort(Object.assign(new Error('Translation cancelled'), { code: 'ERR_SAG_CANCELLED' })); } catch {}
      track.waitEntry = null;
    }
    for (const c of Array.from(track.controllers)) {
      try { c.abort(Object.assign(new Error('Translation cancelled'), { code: 'ERR_SAG_CANCELLED' })); } catch {}
    }
    this._requestTracks.delete(trackKey);
    return { ok: true, data: { cancelled: true, requestId: id } };
  }

  _resolveEffectiveEngineAndConfig(store, requestedEngine, requestedProfileId) {
    const explicitProfileId = cleanStr(requestedProfileId, 64);
    let profile = null;
    if (explicitProfileId) {
      profile = store.profiles.find((p) => p.id === explicitProfileId) || null;
    } else if (store.activeProfileId) {
      const active = store.profiles.find((p) => p.id === store.activeProfileId) || null;
      if (active && (!requestedEngine || requestedEngine === active.engine)) {
        profile = active;
      }
    }

    if (profile) {
      return {
        engine: profile.engine,
        providerCfg: {
          endpoint: profile.engine === 'mt' ? profile.baseUrl : '',
          baseUrl: profile.baseUrl,
          model: profile.model,
          apiKey: profile.apiKey,
        },
        profileId: profile.id,
      };
    }
    const eng = TRANSLATOR_ENGINES.includes(requestedEngine) ? requestedEngine : 'mt';
    return {
      engine: eng,
      providerCfg: store.providers[eng] || {},
      profileId: '',
    };
  }

  async _withSlot(fn, track = null) {
    if (this._closed || track?.aborted) throw makeServiceClosedError();
    if (this.inFlight < MAX_CONCURRENT_REQUESTS) {
      this.inFlight += 1;
    } else {
      if (this.waitQueue.length >= MAX_WAIT_QUEUE_SIZE) {
        throw new Error('Translator queue busy');
      }
      const waitTimeoutMs = Math.max(1, Math.min(this.timeoutMs, 30000));
      await new Promise((resolve, reject) => {
        const entry = {
          settled: false,
          timer: null,
          grant: () => {
            if (entry.settled) return false;
            entry.settled = true;
            if (track && track.waitEntry === entry) track.waitEntry = null;
            if (entry.timer !== null) {
              clearTimeout(entry.timer);
              entry.timer = null;
            }
            resolve();
            return true;
          },
          abort: (err) => {
            if (entry.settled) return false;
            entry.settled = true;
            if (track && track.waitEntry === entry) track.waitEntry = null;
            if (entry.timer !== null) {
              clearTimeout(entry.timer);
              entry.timer = null;
            }
            reject(err || makeServiceClosedError());
            return true;
          },
        };
        if (track) track.waitEntry = entry;
        entry.timer = setTimeout(() => {
          if (entry.settled) return;
          entry.settled = true;
          entry.timer = null;
          if (track && track.waitEntry === entry) track.waitEntry = null;
          const idx = this.waitQueue.indexOf(entry);
          if (idx >= 0) this.waitQueue.splice(idx, 1);
          reject(new Error('Translator queue wait timed out'));
        }, waitTimeoutMs);
        this.waitQueue.push(entry);
      });
    }
    try {
      if (this._closed || track?.aborted) throw makeServiceClosedError();
      return await fn();
    } finally {
      let handedOff = false;
      while (!this._closed && this.waitQueue.length > 0) {
        const next = this.waitQueue.shift();
        if (next && next.grant()) {
          handedOff = true;
          break;
        }
      }
      if (!handedOff) {
        this.inFlight = Math.max(0, this.inFlight - 1);
      }
    }
  }

  getStatus() {
    return getSafeProviderStatus(this.options);
  }

  saveProvider(payload) {
    const res = updateProviderConfig(payload, this.options);
    if (res.ok) this.clearCache();
    return res;
  }

  saveConfig(payload) {
    return this.saveProvider(payload);
  }

  clearApiKey(engineOrPayload) {
    const engine =
      typeof engineOrPayload === 'string'
        ? engineOrPayload.trim().toLowerCase()
        : String(engineOrPayload?.engine || '').trim().toLowerCase();
    return this.saveProvider({ engine, clearApiKey: true });
  }

  listProfiles() {
    const store = readProviderSecrets(this.options);
    return store.profiles.map((p) => maskProfile(p, store.activeProfileId));
  }

  saveProfile(profileInput = {}) {
    if (!profileInput || typeof profileInput !== 'object') {
      return { ok: false, error: 'Invalid profile payload' };
    }
    const engine = cleanStr(profileInput.engine, 32).toLowerCase();
    if (!TRANSLATOR_ENGINES.includes(engine)) {
      return { ok: false, error: `Unsupported translator engine: ${engine}` };
    }
    const name = cleanStr(profileInput.name, 80);
    if (!name) return { ok: false, error: 'Profile name is required' };

    const store = readProviderSecrets(this.options);
    const reqId = cleanStr(profileInput.id, 64);
    const existingIdx = reqId ? store.profiles.findIndex((p) => p.id === reqId) : -1;
    const existing = existingIdx >= 0 ? store.profiles[existingIdx] : null;
    if (!existing && store.profiles.length >= 30) {
      return { ok: false, error: 'Maximum profile limit (30) reached' };
    }

    const def = DEFAULT_PROVIDERS[engine] || {};
    let baseUrl = cleanStr(profileInput.baseUrl, 512) || existing?.baseUrl || def.baseUrl || '';
    if (baseUrl) {
      const allowPrivate = engine === 'ollama' || engine === 'openai' || engine === 'mt';
      const v = validateEndpointUrl(baseUrl, { allowPrivateHttp: allowPrivate });
      if (!v.ok) return { ok: false, error: v.error };
      baseUrl = v.url;
    }
    const model = cleanStr(profileInput.model, 160) || existing?.model || def.model || '';
    const existingOrigin = (() => { try { return existing?.baseUrl ? new URL(existing.baseUrl).origin : ''; } catch { return ''; } })();
    const nextOrigin = (() => { try { return baseUrl ? new URL(baseUrl).origin : ''; } catch { return ''; } })();
    const sameValidatedOrigin = Boolean(existingOrigin && nextOrigin && existingOrigin === nextOrigin);
    const engineOrOriginChanged = Boolean(
      existing &&
        (engine !== existing.engine || (baseUrl !== (existing.baseUrl || '') && !sameValidatedOrigin))
    );
    let apiKey = existing?.apiKey || '';
    if (profileInput.clearApiKey === true) {
      apiKey = '';
    } else if (typeof profileInput.apiKey === 'string' && profileInput.apiKey.trim()) {
      apiKey = profileInput.apiKey.trim().slice(0, 512);
    } else if (engineOrOriginChanged) {
      apiKey = '';
    }

    const id = existing ? existing.id : reqId || `prof-${crypto.randomBytes(6).toString('hex')}`;
    const saved = { id, name, engine, baseUrl, model, apiKey };
    if (existingIdx >= 0) {
      store.profiles[existingIdx] = saved;
    } else {
      store.profiles.push(saved);
    }
    writeProviderSecrets(store, this.options);
    return {
      ok: true,
      data: {
        profile: maskProfile(saved, store.activeProfileId),
        profiles: store.profiles.map((p) => maskProfile(p, store.activeProfileId)),
        activeProfileId: store.activeProfileId,
      },
    };
  }

  deleteProfile(id) {
    const targetId = cleanStr(id, 64);
    if (!targetId) return { ok: false, error: 'Profile id is required' };
    const store = readProviderSecrets(this.options);
    const prevLen = store.profiles.length;
    store.profiles = store.profiles.filter((p) => p.id !== targetId);
    if (store.profiles.length === prevLen) {
      return { ok: false, error: `Profile not found: ${targetId}` };
    }
    if (store.activeProfileId === targetId) {
      store.activeProfileId = '';
    }
    writeProviderSecrets(store, this.options);
    return {
      ok: true,
      data: {
        activeProfileId: store.activeProfileId,
        profiles: store.profiles.map((p) => maskProfile(p, store.activeProfileId)),
      },
    };
  }

  setActiveProfile(id) {
    const targetId = cleanStr(id, 64);
    const store = readProviderSecrets(this.options);
    if (targetId && !store.profiles.some((p) => p.id === targetId)) {
      return { ok: false, error: `Profile not found: ${targetId}` };
    }
    store.activeProfileId = targetId;
    writeProviderSecrets(store, this.options);
    return {
      ok: true,
      data: {
        activeProfileId: store.activeProfileId,
        profiles: store.profiles.map((p) => maskProfile(p, store.activeProfileId)),
      },
    };
  }

  async translate(
    {
      requestId = '',
      scopeKey: reqScopeKey = '',
      engine,
      profileId = '',
      targetLang = 'zh-CN',
      kind = 'thought',
      text = '',
      force = false,
      stylePreset,
      customPrompt,
      onChunk: reqOnChunk,
    } = {},
    { onChunk: optOnChunk, scopeKey: optScopeKey = '' } = {}
  ) {
    if (this._closed) return { ok: false, error: 'Translator service closed' };
    const onChunk = typeof optOnChunk === 'function' ? optOnChunk : typeof reqOnChunk === 'function' ? reqOnChunk : null;
    const lang = Object.prototype.hasOwnProperty.call(LANG_NAME_MAP, targetLang) ? targetLang : 'zh-CN';
    const normKind = kind === 'title' ? 'title' : 'thought';
    const cleanText = String(text || '').trim();
    if (!cleanText) return { ok: false, error: 'Empty text' };
    if (cleanText.length > MAX_TRANSLATE_TEXT_CHARS) {
      return { ok: false, error: `Text exceeds ${MAX_TRANSLATE_TEXT_CHARS} char limit` };
    }
    if (typeof this.fetchFn !== 'function') {
      return { ok: false, error: 'Node fetch API unavailable' };
    }

    const store = readProviderSecrets(this.options);
    const resolved = this._resolveEffectiveEngineAndConfig(store, engine, profileId);
    const eng = resolved.engine;
    const pCfg = resolved.providerCfg;
    const effectiveStyle = STYLE_PRESETS.includes(stylePreset) ? stylePreset : store.stylePreset;
    const effectiveCustomPrompt =
      customPrompt !== undefined ? cleanStr(customPrompt, MAX_CUSTOM_PROMPT_CHARS) : store.customPrompt;
    const promptHash = effectiveCustomPrompt
      ? crypto.createHash('sha256').update(effectiveCustomPrompt).digest('hex').slice(0, 12)
      : '';
    const key = this._buildEntryCacheKey(resolved, lang, normKind, effectiveStyle, promptHash, cleanText);

    if (!force) {
      const hit = this._getCached(key);
      if (hit) {
        if (onChunk) {
          try { onChunk({ partial: hit, done: true }); } catch {}
        }
        return { ok: true, data: { translated: hit, engine: eng, model: pCfg.model || '', cached: true } };
      }
    }

    const reqId = typeof requestId === 'string' && requestId ? requestId.slice(0, 128) : '';
    const scope = optScopeKey || reqScopeKey || '';
    const trackKey = this._makeTrackKey(reqId, scope);
    const track = trackKey ? { aborted: false, controllers: new Set(), waitEntry: null } : null;
    if (trackKey) this._requestTracks.set(trackKey, track);

    const startedAt = Date.now();
    const deadline = startedAt + this.timeoutMs;
    const ctx = this._buildRequestCtx(store, track);
    const promptOpts = {
      targetLang: lang,
      kind: normKind,
      stylePreset: effectiveStyle,
      customPrompt: effectiveCustomPrompt,
    };

    try {
      const translated = await this._withSlot(async () => {
        if (eng === 'mt') return translateViaMt(cleanText, lang, pCfg, ctx, deadline);
        return translateViaLlm(eng, cleanText, promptOpts, pCfg, ctx, deadline, onChunk);
      }, track);
      this._setCached(key, translated);
      return {
        ok: true,
        data: {
          translated,
          engine: eng,
          model: pCfg.model || '',
          cached: false,
          latencyMs: Date.now() - startedAt,
        },
      };
    } catch (err) {
      return { ok: false, error: redactErrorMessage(err) };
    } finally {
      if (trackKey && this._requestTracks.get(trackKey) === track) {
        this._requestTracks.delete(trackKey);
      }
    }
  }

  async translateBatchTitles({
    items = [],
    engine,
    profileId = '',
    targetLang = 'zh-CN',
    force = false,
    stylePreset,
    customPrompt,
  } = {}) {
    if (this._closed) return { ok: false, error: 'Translator service closed' };
    if (!Array.isArray(items) || items.length === 0) {
      return { ok: true, data: { engine: engine || 'mt', model: '', results: [], latencyMs: 0 } };
    }
    if (typeof this.fetchFn !== 'function') {
      return { ok: false, error: 'Node fetch API unavailable' };
    }

    const lang = Object.prototype.hasOwnProperty.call(LANG_NAME_MAP, targetLang) ? targetLang : 'zh-CN';
    const store = readProviderSecrets(this.options);
    const resolved = this._resolveEffectiveEngineAndConfig(store, engine, profileId);
    const eng = resolved.engine;
    const pCfg = resolved.providerCfg;
    const effectiveStyle = STYLE_PRESETS.includes(stylePreset) ? stylePreset : store.stylePreset;
    const effectiveCustomPrompt =
      customPrompt !== undefined ? cleanStr(customPrompt, MAX_CUSTOM_PROMPT_CHARS) : store.customPrompt;
    const promptHash = effectiveCustomPrompt
      ? crypto.createHash('sha256').update(effectiveCustomPrompt).digest('hex').slice(0, 12)
      : '';
    const modelTag = pCfg.model || pCfg.endpoint || 'default';

    const normalized = items.slice(0, MAX_BATCH_TITLES).map((item, idx) => {
      if (typeof item === 'string') {
        return { index: idx, id: String(idx), original: item.trim() };
      }
      return {
        index: idx,
        id: item?.id !== undefined ? String(item.id) : String(idx),
        original: String(item?.text ?? item?.title ?? '').trim(),
      };
    });

    const results = normalized.map((n) => ({
      index: n.index,
      id: n.id,
      original: n.original,
      translated: '',
      cached: false,
      ok: false,
    }));

    const uncached = [];
    for (const item of normalized) {
      if (!item.original) continue;
      const key = this._buildEntryCacheKey(resolved, lang, 'title', effectiveStyle, promptHash, item.original);
      if (!force) {
        const hit = this._getCached(key);
        if (hit) {
          results[item.index] = {
            index: item.index,
            id: item.id,
            original: item.original,
            translated: hit,
            cached: true,
            ok: true,
          };
          continue;
        }
      }
      uncached.push({ ...item, cacheKey: key });
    }

    const startedAt = Date.now();
    if (uncached.length === 0) {
      return {
        ok: true,
        data: { engine: eng, model: pCfg.model || '', results, latencyMs: 0 },
      };
    }

    const deadline = startedAt + this.timeoutMs;
    const ctx = this._buildRequestCtx(store);
    const numberedPayload = uncached.map((u, i) => `[${i + 1}] ${u.original.replace(/\r?\n/g, ' ')}`).join('\n');

    const isAbortedOrClosed = (err) =>
      this._closed || ctx.isClosed?.() || (err?.httpStatus == null && err?.code === 'ERR_SAG_SERVICE_CLOSED');

    try {
      await this._withSlot(async () => {
        if (this._closed || ctx.isClosed?.()) {
          throw makeServiceClosedError();
        }
        let parsedMap = new Map();
        if (eng === 'mt') {
          try {
            const batchText = await translateViaMt(numberedPayload, lang, pCfg, ctx, deadline);
            parsedMap = parseNumberedBatchOutput(batchText, uncached.length);
          } catch (err) {
            if (isAbortedOrClosed(err)) throw err;
            parsedMap = new Map();
          }
        } else {
          const promptOpts = {
            targetLang: lang,
            kind: 'batch_title',
            stylePreset: effectiveStyle,
            customPrompt: effectiveCustomPrompt,
          };
          const batchText = await translateViaLlm(eng, numberedPayload, promptOpts, pCfg, ctx, deadline, null);
          parsedMap = parseNumberedBatchOutput(batchText, uncached.length);
        }

        // Fill parsed items and recover any missing items
        for (let i = 0; i < uncached.length; i += 1) {
          if (this._closed || ctx.isClosed?.()) {
            throw makeServiceClosedError();
          }
          const u = uncached[i];
          let tr = parsedMap.get(i) || '';
          if (!tr && deadline - Date.now() > 500) {
            try {
              if (eng === 'mt') {
                tr = await translateViaMt(u.original, lang, pCfg, ctx, deadline);
              } else {
                const singlePrompt = {
                  targetLang: lang,
                  kind: 'title',
                  stylePreset: effectiveStyle,
                  customPrompt: effectiveCustomPrompt,
                };
                tr = await translateViaLlm(eng, u.original, singlePrompt, pCfg, ctx, deadline, null);
              }
            } catch (err) {
              if (isAbortedOrClosed(err)) throw err;
              tr = '';
            }
          }
          if (tr) {
            this._setCached(u.cacheKey, tr);
            results[u.index] = {
              index: u.index,
              id: u.id,
              original: u.original,
              translated: tr,
              cached: false,
              ok: true,
            };
          } else {
            results[u.index] = {
              index: u.index,
              id: u.id,
              original: u.original,
              translated: '',
              cached: false,
              ok: false,
              error: 'Missing translated item',
            };
          }
        }
      });

      return {
        ok: true,
        data: {
          engine: eng,
          model: pCfg.model || '',
          results,
          latencyMs: Date.now() - startedAt,
        },
      };
    } catch (err) {
      return { ok: false, error: redactErrorMessage(err) };
    }
  }

  async diagnose({ engine = 'mt', targetLang = 'zh-CN', profileId = '' } = {}) {
    const res = await this.translate({
      engine,
      profileId,
      targetLang,
      kind: 'title',
      text: 'Refactor module structure',
      force: true,
    });
    if (!res.ok) {
      return { ok: false, error: res.error, engine };
    }
    return {
      ok: true,
      data: {
        engine: res.data.engine,
        model: res.data.model,
        sample: res.data.translated,
        latencyMs: res.data.latencyMs,
      },
    };
  }

  async testConnection(opts = {}) {
    return this.diagnose(opts);
  }

  async handleBridgeRequest(type, payload = {}, opts = {}) {
    let out;
    if (type === 'sag:translate_status') {
      out = { ok: true, data: this.getStatus() };
    } else if (type === 'sag:translate_save_provider' || type === 'sag:translate_save_config') {
      out = this.saveConfig(payload);
    } else if (type === 'sag:translate_text') {
      out = await this.translate(payload, opts);
    } else if (type === 'sag:translate_cancel') {
      out = this.cancelRequest(payload?.requestId, opts?.scopeKey || payload?.scopeKey || '');
    } else if (type === 'sag:translate_batch_titles') {
      out = await this.translateBatchTitles(payload);
    } else if (type === 'sag:translate_diagnose') {
      out = await this.diagnose(payload);
    } else if (type === 'sag:translate_cache_stats') {
      out = { ok: true, data: this.getCacheStats() };
    } else if (type === 'sag:translate_clear_cache') {
      out = this.clearCache();
    } else if (type === 'sag:translate_profiles') {
      out = { ok: true, data: { profiles: this.listProfiles(), activeProfileId: this.getStatus().activeProfileId } };
    } else if (type === 'sag:translate_save_profile') {
      out = this.saveProfile(payload);
    } else if (type === 'sag:translate_delete_profile') {
      out = this.deleteProfile(payload?.id);
    } else if (type === 'sag:translate_set_active_profile') {
      out = this.setActiveProfile(payload?.id);
    } else {
      out = { ok: false, error: 'Unsupported translator bridge action' };
    }
    if (out && typeof out === 'object' && out.error) {
      out.error = sanitizePublicErrorText(out.error, 'Translator service error');
    }
    return out;
  }
}
