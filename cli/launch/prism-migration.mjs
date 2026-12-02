/**
 * Read-only inspection and atomic zero-leak migration from Obsidian Prism configs.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { canonicalizeAllowMissingSync, isPathWithinBase } from '../platform-utils.mjs';
import { readSafeTextFileNoFollow } from '../shared/bounded-io.mjs';
import { findSymlinkViolation } from '../shared/paths.mjs';
import { resolveSagConfigDir } from '../translation/secrets-store.mjs';
import { validateProxyUrl } from '../translation/proxy-ssrf.mjs';
import { PROXY_MODES, STYLE_PRESETS } from '../translation/constants.mjs';
import { assertNoSymlinkPath, readJsonFileRejectSymlink, writeJsonAtomic0600 } from './circuit-state.mjs';

function normalizeAllowedString(value, allowedList) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim().toLowerCase();
  return trimmed && allowedList.includes(trimmed) ? trimmed : '';
}

const PRISM_PALETTE_MAP = Object.freeze({
  native: 'native',
  obsidian: 'obsidian-prism',
  'obsidian-prism': 'obsidian-prism',
  prism: 'obsidian-prism',
  warm: 'warm-basalt',
  'warm-basalt': 'warm-basalt',
  claude: 'warm-basalt',
  midnight: 'midnight-ink',
  'midnight-ink': 'midnight-ink',
  nord: 'nord-frost',
  'nord-frost': 'nord-frost',
  oled: 'oled-pure',
  'oled-pure': 'oled-pure',
  tokyo: 'tokyo-night',
  'tokyo-night': 'tokyo-night',
  catppuccin: 'catppuccin-mocha',
  'catppuccin-mocha': 'catppuccin-mocha',
  crystal: 'crystal-day',
  'crystal-day': 'crystal-day',
  daylight: 'crystal-day',
  paper: 'warm-paper',
  'warm-paper': 'warm-paper',
  rose: 'rose-dawn',
  'rose-dawn': 'rose-dawn',
  matcha: 'matcha-journal',
  'matcha-journal': 'matcha-journal',
  phantom: 'phantom-crimson',
  crimson: 'phantom-crimson',
  'phantom-crimson': 'phantom-crimson',
  doodle: 'doodle-sketch',
  'doodle-sketch': 'doodle-sketch',
  pixel: 'pixel-terminal',
  'pixel-terminal': 'pixel-terminal',
  aurora: 'aurora-glass',
  'aurora-glass': 'aurora-glass',
});

const PRISM_ACCENT_ALLOWED = new Set(['follow', 'cobalt', 'iris', 'amber', 'emerald', 'rose', 'mono']);
const PRISM_CORNER_ALLOWED = new Set(['sharp', 'balanced', 'soft', 'pill']);

function mapPrismPaletteToSagPreset(raw) {
  const key = String(raw || '').trim().toLowerCase();
  if (!key) return null;
  return Object.prototype.hasOwnProperty.call(PRISM_PALETTE_MAP, key) ? PRISM_PALETTE_MAP[key] : null;
}

function isPlainObject(v) {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function readFirstExistingJsonNoSymlink(candidates, { homeDir = null } = {}) {
  for (const filePath of candidates) {
    if (!filePath) continue;
    const resolved = path.resolve(filePath);
    const violation = findSymlinkViolation(resolved, homeDir);
    if (violation) {
      return {
        path: resolved,
        ok: false,
        exists: true,
        symlinkRejected: true,
        error: violation,
        data: null,
      };
    }
    const res = readJsonFileRejectSymlink(resolved, { homeDir });
    if (res.exists || res.symlinkRejected) {
      return { path: resolved, ...res };
    }
  }
  return {
    path: candidates[0] ? path.resolve(candidates[0]) : null,
    ok: false,
    exists: false,
    symlinkRejected: false,
    error: null,
    data: null,
  };
}

function extractRawThoughtProfiles(thoughtCfg) {
  if (!thoughtCfg || typeof thoughtCfg !== 'object') return [];
  const rawProfiles = thoughtCfg.profiles;
  const list = [];
  if (Array.isArray(rawProfiles)) {
    for (const item of rawProfiles) {
      if (!item || typeof item !== 'object') continue;
      list.push({
        id: String(item.id || '').trim(),
        name: String(item.name || item.id || '').trim(),
        baseUrl: String(item.baseUrl || item.endpoint || item.url || '').trim(),
        model: String(item.model || '').trim(),
        apiKey: typeof item.apiKey === 'string' ? item.apiKey : '',
      });
    }
  } else if (rawProfiles && typeof rawProfiles === 'object') {
    for (const [k, item] of Object.entries(rawProfiles)) {
      if (!item || typeof item !== 'object') continue;
      list.push({
        id: String(item.id || k || '').trim(),
        name: String(item.name || k || '').trim(),
        baseUrl: String(item.baseUrl || item.endpoint || item.url || '').trim(),
        model: String(item.model || '').trim(),
        apiKey: typeof item.apiKey === 'string' ? item.apiKey : '',
      });
    }
  }
  return list.filter((p) => p.name || p.baseUrl || p.model);
}

function buildPrismMigrationPlan({
  prismPluginDir,
  prismConfigDir,
  sagConfigDir,
  homeDir = os.homedir(),
  launchAgentsDir = null,
  platform = process.platform,
  env = process.env,
} = {}) {
  const resolvedHome = path.resolve(homeDir || os.homedir());
  const resolvedPluginDir = path.resolve(
    prismPluginDir || path.join(resolvedHome, '.gemini', 'config', 'plugins', 'obsidian-prism')
  );
  const resolvedPrismCfgDir = path.resolve(
    prismConfigDir || path.join(resolvedHome, '.gemini', 'config')
  );
  const resolvedSagCfgDir = path.resolve(
    sagConfigDir || resolveSagConfigDir({ platform, homeDir: resolvedHome, env })
  );
  const resolvedLaunchAgentsDir = path.resolve(
    launchAgentsDir || path.join(resolvedHome, 'Library', 'LaunchAgents')
  );

  const prismConfigCandidates = [
    path.join(resolvedPluginDir, 'config.json'),
    path.join(resolvedPrismCfgDir, 'obsidian-prism', 'config.json'),
  ];
  if (resolvedPrismCfgDir !== resolvedPluginDir) {
    prismConfigCandidates.push(path.join(resolvedPrismCfgDir, 'config.json'));
  }
  const thoughtConfigCandidates = [
    path.join(resolvedPrismCfgDir, 'obsidian-prism-thought.json'),
    path.join(resolvedPluginDir, 'obsidian-prism-thought.json'),
  ];

  const mainRes = readFirstExistingJsonNoSymlink(prismConfigCandidates, { homeDir: resolvedHome });
  const thoughtRes = readFirstExistingJsonNoSymlink(thoughtConfigCandidates, { homeDir: resolvedHome });

  const mainCfgRaw = mainRes.ok && isPlainObject(mainRes.data) ? mainRes.data : null;
  const thoughtCfgRaw = thoughtRes.ok && isPlainObject(thoughtRes.data) ? thoughtRes.data : null;
  const mainCfg = mainCfgRaw || {};
  const thoughtCfg = thoughtCfgRaw || {};

  function extractCorePrismConfig(cfg) {
    const suggested = {};
    const modules = {};
    let verifiedCount = 0;

    if (!cfg || !isPlainObject(cfg)) {
      return { suggested, modules, verifiedCount, mappedPalette: null, hasCoreMarker: false };
    }

    if (cfg.hostLocalization !== undefined) {
      if (typeof cfg.hostLocalization === 'boolean') {
        suggested.hostI18n = cfg.hostLocalization;
        modules.hostI18n = cfg.hostLocalization;
        verifiedCount += 1;
      } else if (typeof cfg.hostLocalization === 'string' && cfg.hostLocalization.trim()) {
        const rawLoc = cfg.hostLocalization.trim();
        const enabledLoc = rawLoc.toLowerCase() !== 'off';
        suggested.hostI18n = enabledLoc;
        modules.hostI18n = enabledLoc;
        if (enabledLoc && rawLoc.toLowerCase() !== 'on') {
          suggested.hostI18nLocale = rawLoc;
        }
        verifiedCount += 1;
      } else if (isPlainObject(cfg.hostLocalization)) {
        const hasValidEnabled = typeof cfg.hostLocalization.enabled === 'boolean';
        const hasValidLoc =
          typeof cfg.hostLocalization.locale === 'string' && cfg.hostLocalization.locale.trim().length > 0;
        if (hasValidEnabled || hasValidLoc) {
          const enabledLoc = hasValidEnabled ? cfg.hostLocalization.enabled : true;
          suggested.hostI18n = enabledLoc;
          modules.hostI18n = enabledLoc;
          if (hasValidLoc) {
            suggested.hostI18nLocale = cfg.hostLocalization.locale.trim();
          }
          verifiedCount += 1;
        }
      }
    }
    const explicitLang =
      typeof cfg.language === 'string' && cfg.language.trim()
        ? cfg.language.trim()
        : typeof cfg.lang === 'string' && cfg.lang.trim()
          ? cfg.lang.trim()
          : '';
    if (explicitLang && !suggested.hostI18nLocale) {
      suggested.hostI18nLocale = explicitLang;
      verifiedCount += 1;
    }

    const mappedPalette = typeof cfg.palette === 'string' ? mapPrismPaletteToSagPreset(cfg.palette) : null;
    if (mappedPalette) {
      suggested.themePreset = mappedPalette;
      if (mappedPalette !== 'native') modules.themeStudio = true;
      verifiedCount += 1;
    }
    if (cfg.lightPreset !== undefined) {
      const rawLight = typeof cfg.lightPreset === 'string' ? cfg.lightPreset.trim().toLowerCase() : '';
      const mappedLight = rawLight ? mapPrismPaletteToSagPreset(rawLight) : null;
      if (typeof cfg.lightPreset === 'boolean' || rawLight === 'off' || mappedLight) {
        suggested.themeAutoPair =
          typeof cfg.lightPreset === 'boolean' ? cfg.lightPreset : Boolean(rawLight && rawLight !== 'off');
        if (mappedLight && !suggested.themePreset) {
          suggested.themePreset = mappedLight;
        }
        verifiedCount += 1;
      }
    }
    if (typeof cfg.accentTone === 'string') {
      const acc = cfg.accentTone.trim().toLowerCase();
      if (PRISM_ACCENT_ALLOWED.has(acc)) {
        suggested.themeAccent = acc;
        verifiedCount += 1;
      }
    }
    if (typeof cfg.cornerStyle === 'string') {
      const cor = cfg.cornerStyle.trim().toLowerCase();
      if (PRISM_CORNER_ALLOWED.has(cor)) {
        suggested.themeCorners = cor;
        verifiedCount += 1;
      }
    }
    if (typeof cfg.smoothCaret === 'boolean') {
      suggested.themeSmoothCaret = cfg.smoothCaret;
      verifiedCount += 1;
    }

    const rawThoughtMode = typeof cfg.thoughtTranslate === 'string' ? cfg.thoughtTranslate.trim().toLowerCase() : '';
    const validThoughtMode =
      typeof cfg.thoughtTranslate === 'boolean' ||
      ['off', 'ai', 'llm', 'openai', 'mt', 'machine', 'on'].includes(rawThoughtMode);
    if (validThoughtMode && cfg.thoughtTranslate !== undefined) {
      const enabled = typeof cfg.thoughtTranslate === 'boolean' ? cfg.thoughtTranslate : rawThoughtMode !== 'off';
      suggested.thoughtTranslate = enabled;
      modules.thoughtTranslate = enabled;
      if (enabled) {
        suggested.thoughtEngine = ['mt', 'machine'].includes(rawThoughtMode) ? 'mt' : 'openai';
      }
      verifiedCount += 1;
    }
    if (typeof cfg.thoughtView === 'string' && cfg.thoughtView.trim()) {
      const v = cfg.thoughtView.trim().toLowerCase();
      if (['immersive', 'translated', 'bilingual'].includes(v)) {
        suggested.thoughtViewMode = v === 'immersive' || v === 'translated' ? 'translated' : 'bilingual';
        verifiedCount += 1;
      }
    }
    if (typeof cfg.translateTitles === 'boolean') {
      suggested.thoughtTranslateTitles = cfg.translateTitles;
      verifiedCount += 1;
    }

    const hasCoreMarker = Boolean(
      suggested.hostI18n !== undefined ||
        mappedPalette !== null ||
        suggested.themeAutoPair !== undefined ||
        typeof suggested.themeAccent === 'string' ||
        typeof suggested.themeCorners === 'string' ||
        typeof suggested.themeSmoothCaret === 'boolean' ||
        suggested.thoughtTranslate !== undefined ||
        typeof suggested.thoughtViewMode === 'string'
    );
    return { suggested, modules, verifiedCount, mappedPalette, hasCoreMarker };
  }

  function applySharedThoughtOptions(srcCfg, targetObj) {
    let matched = 0;
    const validStyle = normalizeAllowedString(srcCfg.stylePreset, STYLE_PRESETS);
    if (validStyle) {
      targetObj.thoughtStylePreset = validStyle;
      matched += 1;
    }
    const validProxy = normalizeAllowedString(srcCfg.proxyMode, PROXY_MODES);
    if (validProxy) {
      targetObj.thoughtProxyMode = validProxy;
      matched += 1;
    }
    const activeProf =
      typeof srcCfg.activeProfileId === 'string' && srcCfg.activeProfileId.trim()
        ? srcCfg.activeProfileId.trim()
        : typeof srcCfg.activeProfile === 'string' && srcCfg.activeProfile.trim()
          ? srcCfg.activeProfile.trim()
          : '';
    if (activeProf) {
      targetObj.thoughtActiveProfile = activeProf;
      matched += 1;
    }
    return matched;
  }

  // Extract nested plugin settings first (lower precedence), then apply top-level mainCfg overrides.
  const nestedPrismObj = isPlainObject(mainCfg?.plugins?.['obsidian-prism'])
    ? mainCfg.plugins['obsidian-prism']
    : null;
  const nestedCore = nestedPrismObj ? extractCorePrismConfig(nestedPrismObj) : null;
  const mainSuggested = {};
  const mainModules = {};
  let verifiedMainMappings = 0;

  if (nestedCore) {
    Object.assign(mainSuggested, nestedCore.suggested);
    Object.assign(mainModules, nestedCore.modules);
    verifiedMainMappings += nestedCore.verifiedCount;
    verifiedMainMappings += applySharedThoughtOptions(nestedPrismObj, mainSuggested);
    if (nestedPrismObj.enabled === true && verifiedMainMappings === 0) {
      verifiedMainMappings += 1;
    }
  }

  const coreMain = extractCorePrismConfig(mainCfg);
  Object.assign(mainSuggested, coreMain.suggested);
  Object.assign(mainModules, coreMain.modules);
  if (coreMain.suggested.hostI18n === false && coreMain.suggested.hostI18nLocale === undefined) {
    delete mainSuggested.hostI18nLocale;
  }
  if (coreMain.suggested.thoughtTranslate === false && coreMain.suggested.thoughtEngine === undefined) {
    delete mainSuggested.thoughtEngine;
  }
  if (coreMain.suggested.themePreset === 'native') {
    delete mainModules.themeStudio;
  }
  verifiedMainMappings += coreMain.verifiedCount;
  verifiedMainMappings += applySharedThoughtOptions(mainCfg, mainSuggested);

  // Require at least one validated core Obsidian Prism setting across all main config candidates
  // so generic/empty plugin stubs or files containing only proxyMode/stylePreset never trigger false migration.
  const hasValidNestedPrismPlugin = Boolean(
    nestedPrismObj &&
      (typeof nestedPrismObj.enabled === 'boolean' || nestedCore?.hasCoreMarker)
  );
  const hasExplicitPrismMarker = hasValidNestedPrismPlugin || coreMain.hasCoreMarker;
  const prismConfigFound = Boolean(mainCfgRaw && verifiedMainMappings > 0 && hasExplicitPrismMarker);

  // Independently validate & build thoughtCfg fields
  const thoughtSuggested = {};
  const thoughtModules = {};
  let verifiedThoughtMappings = 0;

  if (typeof thoughtCfg.enabled === 'boolean') {
    thoughtSuggested.thoughtTranslate = thoughtCfg.enabled;
    thoughtModules.thoughtTranslate = thoughtCfg.enabled;
    if (thoughtCfg.enabled) thoughtSuggested.thoughtEngine = 'openai';
    verifiedThoughtMappings += 1;
  }
  const thoughtViewVal =
    typeof thoughtCfg.viewMode === 'string'
      ? thoughtCfg.viewMode
      : typeof thoughtCfg.thoughtView === 'string'
        ? thoughtCfg.thoughtView
        : null;
  if (typeof thoughtViewVal === 'string' && thoughtViewVal.trim()) {
    const v = thoughtViewVal.trim().toLowerCase();
    if (['immersive', 'translated', 'bilingual'].includes(v)) {
      thoughtSuggested.thoughtViewMode = v === 'immersive' || v === 'translated' ? 'translated' : 'bilingual';
      verifiedThoughtMappings += 1;
    }
  }
  if (typeof thoughtCfg.translateTitles === 'boolean') {
    thoughtSuggested.thoughtTranslateTitles = thoughtCfg.translateTitles;
    verifiedThoughtMappings += 1;
  }
  verifiedThoughtMappings += applySharedThoughtOptions(thoughtCfg, thoughtSuggested);

  const rawThoughtProxyUrl = typeof thoughtCfg.customProxyUrl === 'string' ? thoughtCfg.customProxyUrl.trim() : '';
  const validThoughtProxyCheck = rawThoughtProxyUrl ? validateProxyUrl(rawThoughtProxyUrl) : null;
  const validThoughtProxyUrl = validThoughtProxyCheck && validThoughtProxyCheck.ok ? validThoughtProxyCheck.url : '';
  if (validThoughtProxyUrl) {
    verifiedThoughtMappings += 1;
  }

  const validThoughtPrompt =
    typeof thoughtCfg.customPrompt === 'string' && thoughtCfg.customPrompt.trim()
      ? thoughtCfg.customPrompt.trim().slice(0, 600)
      : '';
  if (validThoughtPrompt) {
    verifiedThoughtMappings += 1;
  }

  const rawProfiles = thoughtCfgRaw ? extractRawThoughtProfiles(thoughtCfgRaw) : [];
  if (rawProfiles.length > 0) verifiedThoughtMappings += rawProfiles.length;
  const thoughtConfigFound = Boolean(thoughtCfgRaw && verifiedThoughtMappings > 0);

  // Merge strictly from validated sources only
  const suggestedConfig = {};
  const suggestedModules = {};
  if (prismConfigFound) {
    Object.assign(suggestedConfig, mainSuggested);
    Object.assign(suggestedModules, mainModules);
  }
  if (thoughtConfigFound) {
    for (const [k, v] of Object.entries(thoughtSuggested)) {
      if (
        k === 'thoughtStylePreset' ||
        k === 'thoughtProxyMode' ||
        k === 'thoughtActiveProfile' ||
        suggestedConfig[k] === undefined
      ) {
        suggestedConfig[k] = v;
      }
    }
    for (const [mk, mv] of Object.entries(thoughtModules)) {
      if (suggestedModules[mk] === undefined) suggestedModules[mk] = mv;
    }
  }
  if (prismConfigFound || thoughtConfigFound) {
    suggestedModules.quotaPulse = true;
    suggestedConfig.modules = suggestedModules;
  }

  const resolvedActiveProfile = suggestedConfig.thoughtActiveProfile || null;
  const resolvedProxyMode = suggestedConfig.thoughtProxyMode || '';
  const resolvedStylePreset = suggestedConfig.thoughtStylePreset || '';

  const sanitizedProfiles = rawProfiles.map((p, idx) => ({
    id: p.id || `prism_${idx + 1}`,
    name: p.name,
    baseUrl: p.baseUrl,
    model: p.model,
    hasApiKey: Boolean(p.apiKey && p.apiKey.trim().length > 0),
    active: Boolean(resolvedActiveProfile && (p.id === resolvedActiveProfile || p.name === resolvedActiveProfile)),
  }));

  const prismWatchPlistPath = path.join(resolvedLaunchAgentsDir, 'local.antigravity-prism-watch.plist');
  let prismWatchDetected = false;
  try {
    const st = fs.lstatSync(prismWatchPlistPath);
    prismWatchDetected = Boolean(st && !st.isSymbolicLink() && st.isFile());
  } catch {
    prismWatchDetected = false;
  }

  const recommendations = [];
  if (prismWatchDetected) {
    recommendations.push(
      'Detected local.antigravity-prism-watch LaunchAgent: disable Prism watch agent (do NOT delete obsidian-prism/plugin.json to preserve rollback) or switch to agy-Sag LaunchAgent via buildLaunchAgentPlist().'
    );
  } else if (mainRes.exists || thoughtRes.exists) {
    recommendations.push(
      'To avoid duplicate CDP injection, disable Obsidian Prism in Antigravity plugins (keep obsidian-prism/plugin.json intact) or run agy-Sag LaunchAgent.'
    );
  }
  if (sanitizedProfiles.some((p) => p.hasApiKey)) {
    recommendations.push(
      'Thought translation API keys are never returned in inspect output and must only be written to an isolated private secrets file outside ~/.gemini/antigravity/.'
    );
  }

  return {
    publicReport: {
      ok: true,
      readOnly: true,
      sources: {
        prismConfigPath: mainRes.exists ? mainRes.path : null,
        prismConfigFound,
        thoughtConfigPath: thoughtRes.exists ? thoughtRes.path : null,
        thoughtConfigFound,
        symlinkRejected: Boolean(mainRes.symlinkRejected || thoughtRes.symlinkRejected),
      },
      sagConfigDir: resolvedSagCfgDir,
      suggestedConfig,
      thoughtProfiles: sanitizedProfiles,
      prismWatchDetected,
      prismWatchPlistPath,
      recommendations,
    },
    internalSecrets: {
      activeProfile: resolvedActiveProfile,
      proxyMode: resolvedProxyMode,
      customProxyUrl: thoughtConfigFound ? validThoughtProxyUrl : '',
      stylePreset: resolvedStylePreset,
      customPrompt: thoughtConfigFound ? validThoughtPrompt : '',
      profiles: rawProfiles,
    },
  };
}

export function inspectPrismMigration(options = {}) {
  return buildPrismMigrationPlan(options).publicReport;
}

function prepareMigrationTargetSnapshot(
  filePath,
  maxBytes = 512 * 1024,
  platform = process.platform,
  homeDir = os.homedir()
) {
  const resolved = path.resolve(filePath);
  const violation = findSymlinkViolation(resolved, homeDir);
  if (violation) {
    throw new Error(`Security violation: ${violation}`);
  }
  const dir = path.dirname(resolved);
  const res = readSafeTextFileNoFollow(resolved, {
    maxBytes,
    baseDir: dir,
    homeDir,
    platform,
  });
  if (!res.exists && res.status === 'missing') {
    return { exists: false, raw: null };
  }
  if (!res.ok || typeof res.text !== 'string') {
    throw new Error(res.error || `Failed to read target file safely: ${filePath}`);
  }
  return { exists: true, raw: res.text };
}

function rollbackTargetSnapshot(filePath, snapshot, { platform = process.platform, writeJsonFn = writeJsonAtomic0600 } = {}) {
  if (!snapshot?.exists) {
    try {
      fs.unlinkSync(filePath);
    } catch (err) {
      if (err?.code !== 'ENOENT') throw err;
    }
    return;
  }
  const parsed = JSON.parse(snapshot.raw);
  writeJsonFn(filePath, parsed, { platform });
}

export function applyPrismMigration({
  prismPluginDir,
  prismConfigDir,
  sagConfigDir,
  sagSecretsPath,
  dryRun = true,
  homeDir = os.homedir(),
  launchAgentsDir = null,
  platform = process.platform,
  env = process.env,
  writeJsonFn = writeJsonAtomic0600,
} = {}) {
  const resolvedHome = path.resolve(homeDir || os.homedir());
  const plan = buildPrismMigrationPlan({
    prismPluginDir,
    prismConfigDir,
    sagConfigDir,
    homeDir: resolvedHome,
    launchAgentsDir,
    platform,
    env,
  });
  const report = plan.publicReport;
  const resolvedConfigPath = path.join(report.sagConfigDir, 'config.json');
  const resolvedSecretsPath = path.resolve(
    sagSecretsPath || path.join(report.sagConfigDir, 'translator-secrets.json')
  );

  // Never allow writing secrets into ~/.gemini/antigravity/
  const forbiddenAgDir = path.join(resolvedHome, '.gemini', 'antigravity');
  if (
    isPathWithinBase(canonicalizeAllowMissingSync(resolvedSecretsPath, platform), canonicalizeAllowMissingSync(forbiddenAgDir, platform), platform) ||
    isPathWithinBase(canonicalizeAllowMissingSync(resolvedConfigPath, platform), canonicalizeAllowMissingSync(forbiddenAgDir, platform), platform)
  ) {
    throw new Error(`Security violation: refusing to write migration files inside ${forbiddenAgDir}`);
  }

  const isDryRun = dryRun !== false;
  if (isDryRun) {
    return {
      ...report,
      dryRun: true,
      written: false,
      configPath: resolvedConfigPath,
      secretsPath: resolvedSecretsPath,
      prismFilesModified: false,
    };
  }

  if (report.sources.symlinkRejected) {
    throw new Error('Security violation: refusing Prism migration from symlinked source config');
  }
  if (!report.sources.prismConfigFound && !report.sources.thoughtConfigFound) {
    throw new Error('No valid Obsidian Prism or thought translation configuration found to migrate');
  }

  // Validate and build both payloads BEFORE writing either file
  const configSnapshot = prepareMigrationTargetSnapshot(resolvedConfigPath, 512 * 1024, platform, resolvedHome);
  let existingConfig = null;
  if (configSnapshot.exists) {
    let parsedCfg;
    try {
      parsedCfg = JSON.parse(configSnapshot.raw);
    } catch (err) {
      throw new Error(`Refusing to overwrite corrupted config file at ${resolvedConfigPath}: ${err?.message || String(err)}`);
    }
    if (!parsedCfg || typeof parsedCfg !== 'object' || Array.isArray(parsedCfg)) {
      throw new Error(`Refusing to overwrite malformed config file at ${resolvedConfigPath}`);
    }
    existingConfig = parsedCfg;
  }

  const nextConfigPayload = {
    ...(existingConfig || {}),
    version: 1,
    migratedFrom: 'obsidian-prism',
    migratedAt: new Date().toISOString(),
    ...report.suggestedConfig,
    modules: {
      ...(existingConfig?.modules && typeof existingConfig.modules === 'object' && !Array.isArray(existingConfig.modules)
        ? existingConfig.modules
        : {}),
      ...(report.suggestedConfig?.modules || {}),
    },
  };

  let secretsSnapshot = null;
  let nextSecretsPayload = null;
  const hasThoughtSecretsUpdates =
    plan.internalSecrets.profiles.length > 0 ||
    Boolean(
      plan.internalSecrets.activeProfile ||
        plan.internalSecrets.proxyMode ||
        plan.internalSecrets.stylePreset ||
        plan.internalSecrets.customProxyUrl ||
        plan.internalSecrets.customPrompt
    );
  if (hasThoughtSecretsUpdates) {
    secretsSnapshot = prepareMigrationTargetSnapshot(resolvedSecretsPath, 256 * 1024, platform, resolvedHome);
    let existingStore = null;
    if (secretsSnapshot.exists) {
      let parsed;
      try {
        parsed = JSON.parse(secretsSnapshot.raw);
      } catch (err) {
        throw new Error(`Refusing to overwrite corrupted secrets store at ${resolvedSecretsPath}: ${err?.message || String(err)}`);
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error(`Refusing to overwrite malformed secrets store at ${resolvedSecretsPath}`);
      }
      existingStore = parsed;
    }

    const existingProfiles = Array.isArray(existingStore?.profiles) ? existingStore.profiles : [];
    const existingProviders =
      existingStore?.providers && typeof existingStore.providers === 'object' ? existingStore.providers : {};

    let mergedProfiles = existingProfiles;
    let activeProfileIdOut = plan.internalSecrets.activeProfile || existingStore?.activeProfileId || '';
    let nextProviders = existingProviders;

    if (plan.internalSecrets.profiles.length > 0) {
      const mappedProfiles = plan.internalSecrets.profiles.map((p, idx) => ({
        id: p.id || `prism_${idx + 1}`,
        name: p.name || `Prism ${idx + 1}`,
        engine: 'openai',
        baseUrl: p.baseUrl || '',
        model: p.model || '',
        apiKey: p.apiKey || '',
      }));
      const mappedIds = new Set(mappedProfiles.map((p) => p.id));
      mergedProfiles = [
        ...existingProfiles.filter((p) => p && typeof p === 'object' && p.id && !mappedIds.has(p.id)),
        ...mappedProfiles,
      ];
      const activeObj =
        mappedProfiles.find(
          (p) =>
            plan.internalSecrets.activeProfile &&
            (p.id === plan.internalSecrets.activeProfile || p.name === plan.internalSecrets.activeProfile)
        ) ||
        mappedProfiles.find((p) => p.apiKey) ||
        mappedProfiles[0];

      const normUrl = (u) => {
        const s = String(u || '').trim().replace(/\/+$/, '');
        if (!s) return '';
        try {
          const parsed = new URL(s);
          return `${parsed.protocol}//${parsed.host}${parsed.pathname.replace(/\/+$/, '')}${parsed.search}`;
        } catch {
          return s;
        }
      };
      const prevBaseUrl = existingProviders.openai?.baseUrl || 'https://api.openai.com/v1';
      const nextBaseUrl = activeObj?.baseUrl || existingProviders.openai?.baseUrl || 'https://api.openai.com/v1';
      const sameEndpoint = Boolean(prevBaseUrl && normUrl(nextBaseUrl) === normUrl(prevBaseUrl));
      const nextApiKey = activeObj?.apiKey
        ? activeObj.apiKey
        : sameEndpoint
          ? (existingProviders.openai?.apiKey || '')
          : '';

      activeProfileIdOut = activeObj?.id || activeProfileIdOut;
      nextProviders = {
        ...existingProviders,
        openai: {
          baseUrl: nextBaseUrl,
          model: activeObj?.model || existingProviders.openai?.model || 'gpt-4o-mini',
          apiKey: nextApiKey,
        },
      };
    }

    nextSecretsPayload = {
      ...(existingStore || {}),
      version: 1,
      migratedFrom: 'obsidian-prism-thought',
      migratedAt: new Date().toISOString(),
      proxyMode: plan.internalSecrets.proxyMode || existingStore?.proxyMode || 'auto',
      customProxyUrl: plan.internalSecrets.customProxyUrl || existingStore?.customProxyUrl || '',
      stylePreset: plan.internalSecrets.stylePreset || existingStore?.stylePreset || 'technical',
      customPrompt: plan.internalSecrets.customPrompt || existingStore?.customPrompt || '',
      activeProfileId: activeProfileIdOut,
      profiles: mergedProfiles,
      providers: nextProviders,
    };
  }

  let secretsWritten = false;
  if (nextSecretsPayload) {
    writeJsonFn(resolvedSecretsPath, nextSecretsPayload, { platform });
    secretsWritten = true;
  }
  try {
    writeJsonFn(resolvedConfigPath, nextConfigPayload, { platform });
  } catch (err) {
    const rollbackErrors = [];
    if (secretsWritten) {
      try {
        rollbackTargetSnapshot(resolvedSecretsPath, secretsSnapshot, { platform, writeJsonFn });
      } catch (rbErr) {
        rollbackErrors.push(`secrets(${resolvedSecretsPath}): ${rbErr?.message || String(rbErr)}`);
      }
    }
    if (configSnapshot.exists) {
      try {
        rollbackTargetSnapshot(resolvedConfigPath, configSnapshot, { platform, writeJsonFn });
      } catch (rbErr) {
        rollbackErrors.push(`config(${resolvedConfigPath}): ${rbErr?.message || String(rbErr)}`);
      }
    }
    if (rollbackErrors.length > 0) {
      throw new Error(`Migration failed (${err?.message || String(err)}); rollback failed: ${rollbackErrors.join('; ')}`);
    }
    throw err;
  }

  return {
    ...report,
    readOnly: false,
    dryRun: false,
    written: true,
    configWritten: true,
    secretsWritten,
    configPath: resolvedConfigPath,
    secretsPath: resolvedSecretsPath,
    prismFilesModified: false,
  };
}
