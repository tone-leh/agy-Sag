/**
 * CLI arg parsing, local agy-Sag config loading, preset/lang validation, and migration patch merging.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { expandTildePath } from '../platform-utils.mjs';
import { readSafeJsonFile } from '../shared/bounded-io.mjs';
import { resolveRepoRoot } from '../shared/paths.mjs';

const require = createRequire(import.meta.url);
const REPO_ROOT = resolveRepoRoot(import.meta.url);
const coexist = require(path.join(REPO_ROOT, 'packages', 'core', 'coexist.js'));

const ALLOWED_PRESETS = Object.keys(coexist.PRESETS || {});
const ALLOWED_HOST_LOCALES = Array.isArray(coexist.ALLOWED_HOST_LOCALES) ? coexist.ALLOWED_HOST_LOCALES : [];
const ALLOWED_MODULE_KEYS = new Set(Object.keys(coexist.DEFAULT_CONFIG?.modules || {}));
const ALLOWED_LOCAL_CONFIG_KEYS = new Set(
  Object.keys(coexist.DEFAULT_CONFIG || {}).filter((k) => k !== 'modules' && k !== 'themeCustomCss')
);

const PRESET_DEFAULT_THOUGHT_OFF_SYM = Symbol('sagPresetDefaultThoughtOff');
const SANITIZE_S1 = '__sag_probe_s1__';
const SANITIZE_S2 = '__sag_probe_s2__';

function buildSentinelConfig(boolVal, numVal, strVal) {
  const cfg = {};
  for (const [k, def] of Object.entries(coexist.DEFAULT_CONFIG || {})) {
    if (k === 'modules' || k === 'themeCustomCss') continue;
    if (Array.isArray(def)) cfg[k] = [strVal];
    else if (typeof def === 'boolean') cfg[k] = boolVal;
    else if (typeof def === 'number') cfg[k] = numVal;
    else cfg[k] = strVal;
  }
  cfg.modules = {};
  return cfg;
}

const SANITIZE_PROBE_A = buildSentinelConfig(true, -9991, SANITIZE_S1);
const SANITIZE_PROBE_B = buildSentinelConfig(false, -9992, SANITIZE_S2);
const OFFABLE_NUMERIC_KEYS = new Set(['compactThreshold', 'stallThresholdSeconds']);

function validateMigratedFieldValue(key, val) {
  const def = coexist.DEFAULT_CONFIG?.[key];
  if (Array.isArray(def)) {
    if (!Array.isArray(val)) return { ok: false };
    const cleanArr = coexist.sanitizeConfig({ [key]: val }, coexist.DEFAULT_CONFIG)[key];
    return { ok: true, value: Array.isArray(cleanArr) ? cleanArr : [] };
  }
  if (typeof def === 'boolean') {
    return typeof val === 'boolean' ? { ok: true, value: val } : { ok: false };
  }
  if (typeof def === 'number') {
    const isOff = OFFABLE_NUMERIC_KEYS.has(key) && (val === 'off' || val === false);
    if (!isOff && (typeof val !== 'number' || !Number.isFinite(val))) {
      return { ok: false };
    }
  } else if (typeof val !== 'string') {
    return { ok: false };
  }

  const probeInput = { [key]: val };
  const resA = coexist.sanitizeConfig(probeInput, SANITIZE_PROBE_A)[key];
  const resB = coexist.sanitizeConfig(probeInput, SANITIZE_PROBE_B)[key];
  if (resA !== resB) return { ok: false };
  return { ok: true, value: resA };
}

export function resolveLocalSagConfigPath({
  platform = process.platform,
  homeDir = os.homedir(),
  env = process.env,
  explicitPath = null,
} = {}) {
  if (explicitPath) {
    return path.resolve(expandTildePath(String(explicitPath), homeDir));
  }
  const resolvedHome = path.resolve(String(homeDir || os.homedir()));
  if (platform === 'win32') {
    const appData = env?.APPDATA || env?.appdata || path.win32.join(resolvedHome, 'AppData', 'Roaming');
    const winCandidate = path.win32.join(appData, 'agy-sag', 'config.json');
    if (fs.existsSync(winCandidate)) return winCandidate;
    return path.join(resolvedHome, '.config', 'agy-sag', 'config.json');
  }
  const xdg = typeof env?.XDG_CONFIG_HOME === 'string' && env.XDG_CONFIG_HOME.trim()
    ? expandTildePath(env.XDG_CONFIG_HOME.trim(), resolvedHome)
    : path.join(resolvedHome, '.config');
  return path.join(path.resolve(xdg), 'agy-sag', 'config.json');
}

export function readLocalSagConfig(opts = {}) {
  const filePath = resolveLocalSagConfigPath(opts);
  const resolvedHome = path.resolve(expandTildePath(String(opts.homeDir || os.homedir())));
  const res = readSafeJsonFile(filePath, {
    maxBytes: 64 * 1024,
    baseDir: path.dirname(filePath),
    homeDir: resolvedHome,
    platform: opts.platform || process.platform,
    rejectForbiddenKeys: true,
    deepForbiddenCheck: true,
  });
  if (!res.ok || !res.exists || !res.data || typeof res.data !== 'object' || Array.isArray(res.data)) {
    return null;
  }
  const parsed = res.data;
  const clean = {};
  for (const key of Object.keys(parsed)) {
    if (!ALLOWED_LOCAL_CONFIG_KEYS.has(key)) continue;
    const checked = validateMigratedFieldValue(key, parsed[key]);
    if (checked.ok) clean[key] = checked.value;
  }
  if (parsed.modules && typeof parsed.modules === 'object' && !Array.isArray(parsed.modules)) {
    const mods = {};
    for (const [mk, mv] of Object.entries(parsed.modules)) {
      if (ALLOWED_MODULE_KEYS.has(mk) && typeof mv === 'boolean') {
        mods[mk] = mv;
      }
    }
    if (Object.keys(mods).length > 0) clean.modules = mods;
  }
  return Object.keys(clean).length > 0 ? clean : null;
}

export function mergeMigratedConfigPatch(cliPatch = {}, localCfg = null) {
  if (!localCfg || typeof localCfg !== 'object') {
    return cliPatch && typeof cliPatch === 'object' ? { ...cliPatch } : {};
  }
  const base = { ...localCfg };
  const cli = cliPatch && typeof cliPatch === 'object' ? cliPatch : {};
  const merged = { ...base, ...cli };
  if (base.modules || cli.modules) {
    const mergedMods = { ...(base.modules || {}), ...(cli.modules || {}) };
    const preserveMigratedThought = Boolean(cli.modules?.[PRESET_DEFAULT_THOUGHT_OFF_SYM]);
    if (preserveMigratedThought && base.modules?.thoughtTranslate === true && mergedMods.thoughtTranslate === false) {
      mergedMods.thoughtTranslate = true;
    }
    merged.modules = mergedMods;
  }
  return merged;
}

export function validatePresetName(raw, flagText = `--preset=${raw}`) {
  const val = String(raw ?? '').trim().toLowerCase();
  if (!val || !Object.prototype.hasOwnProperty.call(coexist.PRESETS || {}, val)) {
    throw new Error(`Invalid --preset (expected ${ALLOWED_PRESETS.join('|')}): ${flagText}`);
  }
  return val;
}

export function validateHostLang(raw, flagText = `--lang=${raw}`) {
  const val = String(raw ?? '').trim();
  if (!val || !ALLOWED_HOST_LOCALES.includes(val)) {
    throw new Error(`Invalid --lang (expected ${ALLOWED_HOST_LOCALES.join('|')}): ${flagText}`);
  }
  return val;
}

export function buildConfigPatchFromOpts(opts = {}, localCfg = null) {
  const cfgPatch = {};
  let preserveMigratedThought = false;
  if (opts.preset) {
    const presetPatch = coexist.resolvePresetPatch?.(opts.preset, localCfg);
    if (presetPatch) {
      Object.assign(cfgPatch, presetPatch);
      if (presetPatch.modules) {
        cfgPatch.modules = { ...presetPatch.modules };
        const presetId = String(opts.preset).trim().toLowerCase();
        preserveMigratedThought = presetId !== 'i18n-only' && cfgPatch.modules.thoughtTranslate === false;
      }
    }
  }
  if (opts.threshold !== null && opts.threshold !== undefined) {
    cfgPatch.compactThreshold = opts.threshold;
  }
  if (opts.mode !== null && opts.mode !== undefined) {
    cfgPatch.compactTriggerMode = opts.mode;
  }
  if (opts.lang) {
    cfgPatch.hostI18nLocale = opts.lang;
    cfgPatch.modules = {
      ...(cfgPatch.modules || {}),
      hostI18n: opts.lang !== 'en',
    };
  }
  if (preserveMigratedThought && cfgPatch.modules && cfgPatch.modules.thoughtTranslate === false) {
    Object.defineProperty(cfgPatch.modules, PRESET_DEFAULT_THOUGHT_OFF_SYM, {
      value: true,
      enumerable: false,
      configurable: true,
    });
  }
  return cfgPatch;
}

export function parseCliArgs(argv = [], { fixedAction = null } = {}) {
  const opts = {
    action: fixedAction || 'status',
    port: null,
    threshold: null,
    mode: null,
    dryRun: false,
    json: false,
  };
  let seenAction = fixedAction || null;
  const setAction = (next, flag) => {
    if (seenAction && seenAction !== next) {
      throw new Error(`Conflicting action flag "${flag}" (action already set to "${seenAction}")`);
    }
    seenAction = next;
    opts.action = next;
  };
  for (let i = 0; i < argv.length; i++) {
    const a = String(argv[i] ?? '');
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--attach') setAction('attach', a);
    else if (a === '--remove') setAction('remove', a);
    else if (a === '--status') setAction('status', a);
    else if (a === '--dry-run') opts.dryRun = true;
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
        if (!Number.isFinite(n) || n < 50 || n > 98) throw new Error(`Invalid --threshold (expected off or 50..98): ${a}`);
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
    } else if (a) {
      throw new Error(`Unknown option: ${a}`);
    }
  }
  if (
    !opts.help &&
    (opts.action === 'status' || opts.action === 'remove') &&
    (opts.preset !== undefined || opts.lang !== undefined || opts.threshold !== null || opts.mode !== null)
  ) {
    throw new Error(`Configuration flags (--preset/--lang/--threshold/--mode) are not valid with "${opts.action}"`);
  }
  return opts;
}
