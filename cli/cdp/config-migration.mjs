/**
 * CLI arg parsing, local agy-Sag config loading, preset/lang validation, and migration patch merging.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { assertNoSymlinkAncestors, expandTildePath } from '../platform-utils.mjs';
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
  try {
    const st = fs.lstatSync(filePath);
    if (!st || st.isSymbolicLink() || !st.isFile() || st.size <= 0 || st.size > 64 * 1024) {
      return null;
    }
    assertNoSymlinkAncestors(path.resolve(filePath));
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const clean = {};
    for (const key of Object.keys(parsed)) {
      if (!ALLOWED_LOCAL_CONFIG_KEYS.has(key)) continue;
      const val = parsed[key];
      if (typeof val === 'string' || typeof val === 'boolean' || (typeof val === 'number' && Number.isFinite(val))) {
        clean[key] = val;
      }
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
  } catch {
    return null;
  }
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
    if (base.modules?.thoughtTranslate === true && mergedMods.thoughtTranslate === false) {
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
  if (opts.preset) {
    const presetPatch = coexist.resolvePresetPatch?.(opts.preset, localCfg);
    if (presetPatch) {
      Object.assign(cfgPatch, presetPatch);
      if (presetPatch.modules) cfgPatch.modules = { ...presetPatch.modules };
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
  return cfgPatch;
}

export function parseCliArgs(argv) {
  const opts = {
    action: 'status',
    port: null,
    threshold: null,
    mode: null,
    dryRun: false,
    json: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--attach') opts.action = 'attach';
    else if (a === '--remove') opts.action = 'remove';
    else if (a === '--status') opts.action = 'status';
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
    }
  }
  return opts;
}
