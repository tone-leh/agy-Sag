/**
 * Isolated 0600 translator secrets & profile persistence with symlink-free
 * ancestor verification, atomic writes, and masked status projections.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  assertNoSymlinkAncestors,
  atomicRenameWithRetry,
  canonicalRealpathSync,
  expandTildePath,
  isPathWithinBase,
  safeChmodSync,
} from '../platform-utils.mjs';
import {
  DEFAULT_PROVIDERS,
  MAX_CUSTOM_PROMPT_CHARS,
  PROXY_MODES,
  STYLE_PRESETS,
  TRANSLATOR_ENGINES,
  cleanStr,
  getEnvCI,
} from './constants.mjs';
import { maskProxyUrl, validateEndpointUrl, validateProxyUrl } from './proxy-ssrf.mjs';
import { readSafeJsonFile } from '../shared/bounded-io.mjs';

let atomicWriteCounter = 0;

export function resolveSagConfigDir({
  platform = process.platform,
  homeDir = os.homedir(),
  env = process.env,
} = {}) {
  if (platform === 'win32') {
    const rawHome = String(homeDir || os.homedir());
    const winHome = /^[A-Za-z]:[\\/]/.test(rawHome) || rawHome.includes('\\') ? rawHome : path.win32.resolve(rawHome);
    const appData = getEnvCI(env, 'APPDATA') || path.win32.join(winHome, 'AppData', 'Roaming');
    return path.win32.join(appData, 'agy-sag');
  }
  const resolvedHome = path.resolve(String(homeDir || os.homedir()));
  const xdgConfig = getEnvCI(env, 'XDG_CONFIG_HOME')
    ? expandTildePath(getEnvCI(env, 'XDG_CONFIG_HOME'), resolvedHome)
    : path.join(resolvedHome, '.config');
  return path.join(path.resolve(xdgConfig), 'agy-sag');
}

export function resolveSecretsPath({
  platform = process.platform,
  homeDir = os.homedir(),
  env = process.env,
  explicitPath = null,
  secretsPath = null,
} = {}) {
  const overridePath = explicitPath || secretsPath;
  if (overridePath) {
    return path.resolve(expandTildePath(String(overridePath), homeDir));
  }
  const cfgDir = resolveSagConfigDir({ platform, homeDir, env });
  const pathMod = platform === 'win32' ? path.win32 : path;
  return pathMod.join(cfgDir, 'translator-secrets.json');
}

export function resolveCachePath(opts = {}) {
  if (opts.cachePath === false) return '';
  const homeDir = opts.homeDir || os.homedir();
  if (typeof opts.cachePath === 'string' && opts.cachePath.trim()) {
    return path.resolve(expandTildePath(opts.cachePath.trim(), homeDir));
  }
  const secPath = resolveSecretsPath(opts);
  const pathMod = opts.platform === 'win32' ? path.win32 : path;
  return pathMod.join(pathMod.dirname(secPath), 'translator-cache.json');
}

export function maskApiKey(rawKey) {
  const s = String(rawKey || '').trim();
  if (!s) return '';
  if (s.length <= 8) return `${s.slice(0, 2)}***`;
  return `${s.slice(0, 4)}...${s.slice(-4)}`;
}

function normalizeProfileEntry(raw, idx = 0) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const engine = cleanStr(raw.engine, 32).toLowerCase();
  if (!TRANSLATOR_ENGINES.includes(engine)) return null;
  const id = cleanStr(raw.id, 64) || `prof-${idx + 1}`;
  const name = cleanStr(raw.name, 80) || `${engine} profile`;
  const def = DEFAULT_PROVIDERS[engine] || {};
  return {
    id,
    name,
    engine,
    baseUrl: cleanStr(raw.baseUrl, 512) || def.baseUrl || '',
    model: cleanStr(raw.model, 160) || def.model || '',
    apiKey: cleanStr(raw.apiKey, 512),
  };
}

export function maskProfile(p, activeProfileId) {
  return {
    id: p.id,
    name: p.name,
    engine: p.engine,
    baseUrl: p.baseUrl,
    model: p.model,
    hasKey: Boolean(p.apiKey),
    maskedKey: maskApiKey(p.apiKey),
    active: Boolean(activeProfileId && p.id === activeProfileId),
  };
}

function normalizeProviderStore(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const prov = src.providers && typeof src.providers === 'object' ? src.providers : {};
  const proxyMode = PROXY_MODES.includes(src.proxyMode) ? src.proxyMode : 'auto';
  const customProxyCheck = validateProxyUrl(src.customProxyUrl || '');
  const customProxyUrl = customProxyCheck.ok ? customProxyCheck.url : '';
  const stylePreset = STYLE_PRESETS.includes(src.stylePreset) ? src.stylePreset : 'technical';
  const customPrompt = cleanStr(src.customPrompt, MAX_CUSTOM_PROMPT_CHARS);

  const profiles = [];
  const seenIds = new Set();
  if (Array.isArray(src.profiles)) {
    for (let i = 0; i < src.profiles.length && profiles.length < 30; i += 1) {
      const p = normalizeProfileEntry(src.profiles[i], i);
      if (!p || seenIds.has(p.id)) continue;
      seenIds.add(p.id);
      profiles.push(p);
    }
  }
  const activeProfileId =
    typeof src.activeProfileId === 'string' && seenIds.has(src.activeProfileId.trim())
      ? src.activeProfileId.trim()
      : '';

  return {
    version: 1,
    proxyMode,
    customProxyUrl,
    trustProxyDns: src.trustProxyDns === true,
    stylePreset,
    customPrompt,
    activeProfileId,
    profiles,
    providers: {
      mt: {
        endpoint: cleanStr(prov.mt?.endpoint, 512),
      },
      openai: {
        baseUrl: cleanStr(prov.openai?.baseUrl, 512) || DEFAULT_PROVIDERS.openai.baseUrl,
        model: cleanStr(prov.openai?.model, 160) || DEFAULT_PROVIDERS.openai.model,
        apiKey: cleanStr(prov.openai?.apiKey, 512),
      },
      anthropic: {
        baseUrl: cleanStr(prov.anthropic?.baseUrl, 512) || DEFAULT_PROVIDERS.anthropic.baseUrl,
        model: cleanStr(prov.anthropic?.model, 160) || DEFAULT_PROVIDERS.anthropic.model,
        apiKey: cleanStr(prov.anthropic?.apiKey, 512),
      },
      gemini: {
        baseUrl: cleanStr(prov.gemini?.baseUrl, 512) || DEFAULT_PROVIDERS.gemini.baseUrl,
        model: cleanStr(prov.gemini?.model, 160) || DEFAULT_PROVIDERS.gemini.model,
        apiKey: cleanStr(prov.gemini?.apiKey, 512),
      },
      ollama: {
        baseUrl: cleanStr(prov.ollama?.baseUrl, 512) || DEFAULT_PROVIDERS.ollama.baseUrl,
        model: cleanStr(prov.ollama?.model, 160) || DEFAULT_PROVIDERS.ollama.model,
        apiKey: cleanStr(prov.ollama?.apiKey, 512),
      },
    },
  };
}

export function writeFileAtomic0600(filePath, payload, { platform = process.platform, prefix = '.translator' } = {}) {
  const dir = path.dirname(filePath);
  assertNoSymlinkAncestors(filePath, { platform });
  fs.mkdirSync(dir, { recursive: true });
  safeChmodSync(dir, 0o700, { platform });
  assertNoSymlinkAncestors(filePath, { platform });

  const realDir = canonicalRealpathSync(dir);
  atomicWriteCounter += 1;
  const randomSuffix = crypto.randomBytes(6).toString('hex');
  const tmpPath = path.join(dir, `${prefix}.${process.pid}.${Date.now()}.${atomicWriteCounter}.${randomSuffix}.tmp`);
  if (!isPathWithinBase(tmpPath, dir, platform)) {
    throw new Error('Security violation: temp file path escapes config directory');
  }
  const existing = (() => {
    try { return fs.lstatSync(filePath); } catch { return null; }
  })();
  if (existing && (existing.isSymbolicLink() || !existing.isFile())) {
    throw new Error('Security violation: refusing symlink or non-file target');
  }

  fs.writeFileSync(tmpPath, payload, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
  try {
    safeChmodSync(tmpPath, 0o600, { platform });
    const realTmpParent = canonicalRealpathSync(path.dirname(tmpPath));
    if (!isPathWithinBase(realTmpParent, realDir, platform)) {
      throw new Error('Security violation: temp file parent escaped directory');
    }
    atomicRenameWithRetry(tmpPath, filePath, { platform });
    safeChmodSync(filePath, 0o600, { platform });
  } catch (err) {
    try { fs.unlinkSync(tmpPath); } catch {}
    throw err;
  }
}

export function readProviderSecrets(opts = {}) {
  const filePath = resolveSecretsPath(opts);
  const platform = opts.platform || process.platform;
  const resolvedHome = path.resolve(expandTildePath(String(opts.homeDir || os.homedir())));
  const dir = path.dirname(path.resolve(filePath));
  const res = readSafeJsonFile(filePath, {
    maxBytes: 256 * 1024,
    baseDir: dir,
    homeDir: resolvedHome,
    platform,
    rejectForbiddenKeys: true,
    deepForbiddenCheck: true,
  });
  if (!res.ok || !res.exists || !res.data || typeof res.data !== 'object' || Array.isArray(res.data)) {
    return normalizeProviderStore(null);
  }
  return normalizeProviderStore(res.data);
}

export function writeProviderSecrets(nextStore, opts = {}) {
  const filePath = resolveSecretsPath(opts);
  const platform = opts.platform || process.platform;
  const normalized = normalizeProviderStore(nextStore);
  const payload = JSON.stringify(normalized, null, 2) + '\n';
  writeFileAtomic0600(filePath, payload, { platform, prefix: '.translator-secrets' });
  return { ok: true, filePath, store: normalized };
}

export function getSafeProviderStatus(opts = {}) {
  const store = readProviderSecrets(opts);
  const out = {};
  for (const eng of TRANSLATOR_ENGINES) {
    const p = store.providers[eng] || {};
    if (eng === 'mt') {
      out.mt = {
        endpoint: p.endpoint || '',
        configured: true,
        needsKey: false,
      };
    } else if (eng === 'ollama') {
      out.ollama = {
        baseUrl: p.baseUrl || DEFAULT_PROVIDERS.ollama.baseUrl,
        model: p.model || DEFAULT_PROVIDERS.ollama.model,
        hasKey: Boolean(p.apiKey),
        maskedKey: maskApiKey(p.apiKey),
        configured: Boolean(p.baseUrl && p.model),
        needsKey: false,
      };
    } else {
      const def = DEFAULT_PROVIDERS[eng];
      const baseUrl = p.baseUrl || def.baseUrl;
      const model = p.model || def.model;
      const isLocalOpenAi = eng === 'openai' && validateEndpointUrl(baseUrl, { allowPrivateHttp: true }).isLocal;
      out[eng] = {
        baseUrl,
        model,
        hasKey: Boolean(p.apiKey),
        maskedKey: maskApiKey(p.apiKey),
        configured: Boolean(baseUrl && model && (p.apiKey || isLocalOpenAi)),
        needsKey: !isLocalOpenAi,
      };
    }
  }
  const env = opts.env || process.env;
  const proxyEnvDetected = Boolean(
    getEnvCI(env, 'HTTPS_PROXY') || getEnvCI(env, 'HTTP_PROXY') || getEnvCI(env, 'ALL_PROXY')
  );
  return {
    secretsPathDisplay: resolveSecretsPath(opts),
    proxyEnvDetected,
    proxyMode: store.proxyMode,
    customProxyUrl: maskProxyUrl(store.customProxyUrl),
    trustProxyDns: Boolean(store.trustProxyDns),
    stylePreset: store.stylePreset,
    customPrompt: store.customPrompt,
    activeProfileId: store.activeProfileId,
    profiles: store.profiles.map((p) => maskProfile(p, store.activeProfileId)),
    providers: out,
  };
}

export function updateProviderConfig(payload, opts = {}) {
  const store = readProviderSecrets(opts);
  let touched = false;

  if (payload && typeof payload === 'object') {
    if (payload.proxyMode !== undefined) {
      const mode = String(payload.proxyMode || '').trim().toLowerCase();
      if (!PROXY_MODES.includes(mode)) {
        return { ok: false, error: `Unsupported proxyMode: ${mode}` };
      }
      store.proxyMode = mode;
      touched = true;
    }
    if (payload.customProxyUrl !== undefined) {
      const v = validateProxyUrl(payload.customProxyUrl);
      if (!v.ok) return { ok: false, error: v.error };
      store.customProxyUrl = v.url;
      touched = true;
    }
    if (payload.trustProxyDns !== undefined) {
      if (typeof payload.trustProxyDns !== 'boolean') {
        return { ok: false, error: 'trustProxyDns must be a boolean' };
      }
      store.trustProxyDns = payload.trustProxyDns;
      touched = true;
    }
    if (payload.stylePreset !== undefined) {
      const sp = String(payload.stylePreset || '').trim().toLowerCase();
      if (!STYLE_PRESETS.includes(sp)) {
        return { ok: false, error: `Unsupported stylePreset: ${sp}` };
      }
      store.stylePreset = sp;
      touched = true;
    }
    if (payload.customPrompt !== undefined) {
      store.customPrompt = cleanStr(payload.customPrompt, MAX_CUSTOM_PROMPT_CHARS);
      touched = true;
    }
  }

  const rawEngine = payload?.engine !== undefined ? String(payload.engine || '').trim().toLowerCase() : '';
  if (rawEngine || !touched) {
    const engine = rawEngine;
    if (!TRANSLATOR_ENGINES.includes(engine)) {
      return { ok: false, error: `Unsupported translator engine: ${engine}` };
    }
    const cur = { ...(store.providers[engine] || {}) };
    if (engine === 'mt') {
      const ep = typeof payload?.endpoint === 'string' ? payload.endpoint.trim() : cur.endpoint || '';
      if (ep) {
        const v = validateEndpointUrl(ep, { allowPrivateHttp: true });
        if (!v.ok) return { ok: false, error: v.error };
        cur.endpoint = v.url;
      } else {
        cur.endpoint = '';
      }
    } else {
      if (typeof payload?.baseUrl === 'string' && payload.baseUrl.trim()) {
        const allowPrivate = engine === 'ollama' || engine === 'openai';
        const v = validateEndpointUrl(payload.baseUrl.trim(), { allowPrivateHttp: allowPrivate });
        if (!v.ok) return { ok: false, error: v.error };
        const prevOrigin = (() => { try { return cur.baseUrl ? new URL(cur.baseUrl).origin : ''; } catch { return ''; } })();
        const nextOrigin = (() => { try { return new URL(v.url).origin; } catch { return ''; } })();
        const hasNewKey = typeof payload?.apiKey === 'string' && Boolean(payload.apiKey.trim());
        const sameValidatedOrigin = Boolean(prevOrigin && nextOrigin && prevOrigin === nextOrigin);
        if (v.url !== cur.baseUrl && !sameValidatedOrigin && !hasNewKey) {
          cur.apiKey = '';
        }
        cur.baseUrl = v.url;
      }
      if (typeof payload?.model === 'string' && payload.model.trim()) {
        cur.model = payload.model.trim().slice(0, 160);
      }
      if (payload?.clearApiKey === true) {
        cur.apiKey = '';
      } else if (typeof payload?.apiKey === 'string' && payload.apiKey.trim()) {
        cur.apiKey = payload.apiKey.trim().slice(0, 512);
      }
    }
    store.providers[engine] = cur;
  }

  writeProviderSecrets(store, opts);
  return { ok: true, data: getSafeProviderStatus(opts) };
}
