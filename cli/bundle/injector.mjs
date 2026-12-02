/**
 * Core bundle assembly, extended i18n pack preloading, hash calculation,
 * CDP inject/remove expression builders, and package version resolution.
 */
import crypto from 'node:crypto';
import path from 'node:path';
import vm from 'node:vm';
import { readSafeJsonFile, readSafeTextFileNoFollow } from '../shared/bounded-io.mjs';
import { resolveRepoRoot } from '../shared/paths.mjs';
import { buildDeflateDecoderSource, buildLzDecoderSource, deepEqualAcrossRealms, sqEsc } from './lz-ascii.mjs';
import {
  compactCorePart,
  encodeDictLiteral,
  hoistSharedStringLiterals,
  packExtExactLossless,
  stripBrowserUmdShell,
} from './pack-hoist.mjs';

const REPO_ROOT = resolveRepoRoot(import.meta.url);
const CORE_DIR = path.join(REPO_ROOT, 'packages', 'core');

let cachedPackageVersion = '';
function readPackageVersion(repoRoot = REPO_ROOT) {
  if (repoRoot === REPO_ROOT && cachedPackageVersion) return cachedPackageVersion;
  const res = readSafeJsonFile(path.join(repoRoot, 'package.json'), {
    maxBytes: 128 * 1024,
    baseDir: repoRoot,
    homeDir: repoRoot,
    rejectForbiddenKeys: false,
  });
  const ver = res.ok && res.exists && typeof res.data?.version === 'string' ? res.data.version.trim() : '';
  if (ver) {
    if (repoRoot === REPO_ROOT) cachedPackageVersion = ver;
    return ver;
  }
  return '0.0.0';
}

export const CORE_FILES = [
  'i18n.js',
  'coexist.js',
  'context-source.js',
  'precompact-export.js',
  'recovery-handoff.js',
  'bookmark-vault.js',
  'session-watchdog.js',
  'styles.js',
  'host-i18n-packs.js',
  'host-i18n.js',
  'thought-translator.js',
  'draft-guard.js',
  'prompt-queue.js',
  'prompt-library.js',
  'reading-nav.js',
  'safe-auto-accept.js',
  'theme-studio.js',
  'quota-pulse.js',
  'nov-synergy.js',
  'clean-slate.js',
  'status-pill.js',
  'settings/tab-overview.js',
  'settings/tab-ui.js',
  'settings/tab-conversation.js',
  'settings/tab-guard.js',
  'settings/tab-nov.js',
  'settings/tab-advanced.js',
  'prism-bridge.js',
  'outline-bookmarks.js',
  'compact-guard.js',
  'session-radar.js',
  'index.js',
];

const GLOBAL_KEYS = [
  '__agSag',
  '__agSagExtPacks',
  '__agSagCore',
  '__agSagCoexist',
  '__agSagHostI18nPacks',
  '__agSagHostI18n',
  '__agSagThoughtTranslator',
  '__agSagPromptQueue',
  '__agSagPromptLibrary',
  '__agSagReadingNav',
  '__agSagSafeAutoAccept',
  '__agSagThemeStudio',
  '__agSagQuotaPulse',
  '__agSagNovSynergy',
  '__agSagBridgeReceiver',
  '__agSagHostBridge',
  '__agSessionGuard',
  '__agSgCore',
  '__agSgI18n',
  '__agSgCoexist',
  '__agSgContextSource',
  '__agSgPrecompactExport',
  '__agSgRecoveryHandoff',
  '__agSgBookmarkVault',
  '__agSgSessionWatchdog',
  '__agSgDraftGuard',
  '__agSgCleanSlate',
  '__agSgStatusPill',
  '__agSagSettingsTabOverview',
  '__agSagSettingsTabUi',
  '__agSagSettingsTabConversation',
  '__agSagSettingsTabGuard',
  '__agSagSettingsTabNov',
  '__agSagSettingsTabAdvanced',
  '__agSgPrismBridge',
  '__agSgOutlineBookmarks',
  '__agSgStyles',
  '__agSgCompactGuard',
  '__agSgSessionRadar',
];

export const REMOVE_EXPRESSION = `(() => {
  const curOwner = window.__agSagOwner || window.__agSessionGuardOwner;
  if (curOwner && curOwner !== 'standalone') {
    return { ok: true, status: 'yielded', owner: curOwner };
  }
  try { window.__agSag?.destroy?.(); } catch {}
  try { window.__agSessionGuard?.destroy?.(); } catch {}
  try { delete window.__agSagBridgeReceiver; } catch {}
  try { delete window.__agSagHostBridge; } catch {}
  try { delete window.__agSagNovSynergy; } catch {}
  try { document.getElementById('ag-sg-core-css')?.remove(); } catch {}
  try { document.getElementById('ag-sag-theme-css')?.remove(); } catch {}
  try { document.getElementById('ag-sag-queue-css')?.remove(); } catch {}
  try { document.querySelectorAll('[data-ag-sg-owned="1"], [data-ag-sag-owned="1"], .ag-sag-smooth-caret, .ag-sag-ambient-glow, .ag-sag-ctx-toast').forEach((n) => n.remove()); } catch {}
  try { document.querySelectorAll('[data-ag-sag-code-folded], [data-ag-sag-code-enhanced], [data-ag-sag-code-wrap], [data-ag-sag-smooth-caret], [data-ag-sag-caret-host], [data-ag-sag-thought-hidden]').forEach((n) => { n.removeAttribute('data-ag-sag-code-folded'); n.removeAttribute('data-ag-sag-code-enhanced'); n.removeAttribute('data-ag-sag-code-wrap'); n.removeAttribute('data-ag-sag-smooth-caret'); n.removeAttribute('data-ag-sag-caret-host'); if (n.hasAttribute('data-ag-sag-thought-hidden')) { n.removeAttribute('data-ag-sag-thought-hidden'); if (n.style) n.style.display = ''; } }); } catch {}
  try { if (typeof CSS !== 'undefined' && CSS.highlights && CSS.highlights.delete) { for (const h of ['ag-sag-sf0','ag-sag-sf1','ag-sag-sf2','ag-sag-sf3','ag-sag-sf4']) CSS.highlights.delete(h); } } catch {}
  try { document.querySelectorAll('#ag-prism-pulse-bar, [data-ag-prism-pulse-bar="true"], #ag-pulse-status-bar, [data-ag-pulse-bar="true"]').forEach((h) => { h?.shadowRoot?.querySelectorAll?.('[data-ag-sg-owned="1"], [data-ag-sag-owned="1"]')?.forEach?.((n) => n.remove()); }); } catch {}
  try {
    const html = document.documentElement;
    if (html) {
      const toRemove = [];
      if (html.attributes && typeof html.attributes.length === 'number') {
        for (let i = 0; i < html.attributes.length; i++) {
          const name = html.attributes[i]?.name;
          if (name && name.startsWith('data-ag-sag-')) toRemove.push(name);
        }
      }
      for (const fallbackAttr of [
        'data-ag-sag-host-i18n',
        'data-ag-sag-lang',
        'data-ag-sag-theme',
        'data-ag-sag-theme-preset',
        'data-ag-sag-theme-resolved',
        'data-ag-sag-theme-scheme',
        'data-ag-sag-theme-density',
        'data-ag-sag-theme-accent',
        'data-ag-sag-theme-corners',
        'data-ag-sag-theme-surface',
        'data-ag-sag-theme-code-font',
        'data-ag-sag-theme-chat-font',
        'data-ag-sag-theme-ligatures',
        'data-ag-sag-theme-glow',
        'data-ag-sag-theme-policy',
        'data-ag-sag-theme-colors',
        'data-ag-sag-theme-cjk',
        'data-ag-sag-theme-sidebar',
        'data-ag-sag-theme-wide',
        'data-ag-sag-conv-state',
        'data-ag-sag-hibernated',
      ]) {
        if (!toRemove.includes(fallbackAttr)) toRemove.push(fallbackAttr);
      }
      for (const attr of toRemove) {
        try { html.removeAttribute(attr); } catch {}
      }
    }
  } catch {}
  for (const k of ${JSON.stringify(GLOBAL_KEYS)}) {
    try { delete window[k]; } catch {}
    try { delete globalThis[k]; } catch {}
  }
  try { window.__agSagManuallyRemoved = true; } catch {}
  return { ok: true, status: 'removed' };
})()`;

export function readCoreSources(coreDir = CORE_DIR) {
  const baseHome = path.dirname(path.resolve(coreDir));
  return CORE_FILES.map((file) => {
    const filePath = path.join(coreDir, file);
    const res = readSafeTextFileNoFollow(filePath, {
      maxBytes: 1024 * 1024,
      baseDir: coreDir,
      homeDir: baseHome,
    });
    if (!res.ok || !res.exists || typeof res.text !== 'string') {
      throw new Error(res.error || `Failed to read core module: ${file}`);
    }
    return { file, code: res.text };
  });
}

export const EXT_PACK_LOCALES = Object.freeze([
  'zh-CN',
  'zh-TW',
  'ja',
  'ko',
  'es',
  'fr',
  'de',
  'ru',
  'pt-BR',
]);

export function resolveInjectExtLocale(rawLocale, navigatorLang = '') {
  const candidate = String(rawLocale || '').trim();
  const effective = !candidate || candidate.toLowerCase() === 'auto' ? String(navigatorLang || '').trim() : candidate;
  if (!effective) return null;
  const s = effective.toLowerCase().replace(/_/g, '-');
  if (s === 'en' || s.startsWith('en-')) return null;
  if (/^zh-(?:tw|hk|mo|hant)/.test(s) || /^yue\b/.test(s)) return 'zh-TW';
  if (s === 'zh' || s.startsWith('zh-')) return 'zh-CN';
  if (s === 'ja' || s.startsWith('ja-') || s === 'jp') return 'ja';
  if (s === 'ko' || s.startsWith('ko-') || s === 'kr') return 'ko';
  if (s === 'es' || s.startsWith('es-')) return 'es';
  if (s === 'fr' || s.startsWith('fr-')) return 'fr';
  if (s === 'de' || s.startsWith('de-')) return 'de';
  if (s === 'ru' || s.startsWith('ru-')) return 'ru';
  if (s === 'pt' || s.startsWith('pt-')) return 'pt-BR';
  return null;
}

export function readExtendedPackFile(locale, repoRoot = REPO_ROOT, opts = {}) {
  if (!EXT_PACK_LOCALES.includes(locale)) return null;
  const extDir = opts?.extDir
    ? path.resolve(opts.extDir)
    : path.join(repoRoot, 'packages', 'core', 'locales', 'ext');
  const homeBase = opts?.extDir ? path.dirname(extDir) : repoRoot;
  const filePath = path.join(extDir, `${locale}.json`);
  const res = readSafeJsonFile(filePath, {
    maxBytes: 1024 * 1024,
    baseDir: extDir,
    homeDir: homeBase,
    rejectForbiddenKeys: false,
  });
  if (!res.ok || !res.exists) {
    if (opts?.strict) {
      throw new Error(`Extended pack validation failed for ${locale}: ${res.error || res.status || 'missing'}`);
    }
    return null;
  }
  if (!res.data || typeof res.data !== 'object' || Array.isArray(res.data)) {
    if (opts?.strict) {
      throw new Error(`Extended pack ${locale} must be a JSON object`);
    }
    return null;
  }
  return res.data;
}

function combineCoreParts(parts, useCompact) {
  const lzFn = useCompact ? '_sagLz' : '';
  const infFn = useCompact ? '_sagInf' : '';
  const bodyParts = parts.map((p) => {
    if (!useCompact) return `/* ${p.file} */\n${p.code}`;
    const c = compactCorePart(p, { lzFn, infFn });
    return stripBrowserUmdShell(c);
  });
  let body = bodyParts.join('\n;\n');
  if (!useCompact) return body;
  const hoisted = hoistSharedStringLiterals(body, { lzFn, infFn });
  body = hoisted.body;
  const prelude = [];
  const needsLz = body.includes(`${lzFn}(`) || (hoisted.poolStmt && hoisted.poolStmt.includes(`${lzFn}(`));
  const needsInf = body.includes(`${infFn}(`) || (hoisted.poolStmt && hoisted.poolStmt.includes(`${infFn}(`));
  if (needsLz) prelude.push(buildLzDecoderSource(lzFn));
  if (needsInf) prelude.push(buildDeflateDecoderSource(infFn));
  if (hoisted.poolStmt) prelude.push(hoisted.poolStmt);
  if (body.includes('_u(') || body.includes('_d;')) {
    prelude.push(
      "const _r=typeof globalThis!=='undefined'?globalThis:typeof window!=='undefined'?window:this,_d=k=>_r[k]||null,_u=(f,...ks)=>{const a=f(_r);if(typeof module==='object'&&module.exports)module.exports=a;else for(const k of ks)_r[k]=a;};"
    );
  }
  return prelude.length ? `${prelude.join('\n')}\n${body}` : body;
}

export function computeCoreHash(parts = readCoreSources(), opts = {}) {
  const useCompact = opts.compact !== false;
  const combined = combineCoreParts(parts, useCompact);
  return crypto.createHash('sha256').update(combined).digest('hex').slice(0, 16);
}

export function buildInjectExpression(config = null, opts = {}) {
  const targetRepoRoot = opts.repoRoot ? path.resolve(opts.repoRoot) : REPO_ROOT;
  const targetCoreDir = path.join(targetRepoRoot, 'packages', 'core');
  const parts = Array.isArray(opts.parts) ? opts.parts : readCoreSources(targetCoreDir);
  const useCompact = opts.compact !== false;
  const combined = combineCoreParts(parts, useCompact);
  const codeHash = crypto.createHash('sha256').update(combined).digest('hex').slice(0, 16);
  const cfgJson = JSON.stringify(config && typeof config === 'object' ? config : null);
  const sourceJson = JSON.stringify(typeof opts.source === 'string' && opts.source ? opts.source : 'standalone');
  const fallbackVersionJson = JSON.stringify(readPackageVersion(targetRepoRoot));

  const resolvedExtLoc = opts.deferExtPack
    ? null
    : resolveInjectExtLocale(
        opts.extLocale ?? (config && typeof config === 'object' ? config.hostI18nLocale : null),
        opts.navigatorLang || ''
      );
  const extPack = resolvedExtLoc
    ? readExtendedPackFile(resolvedExtLoc, targetRepoRoot, {
        strict: Boolean(opts.strictExtPack),
        extDir: opts.extDir || null,
      })
    : null;
  if (opts.strictExtPack && resolvedExtLoc && !extPack) {
    throw new Error(`Strict extended pack check failed: ${resolvedExtLoc} was not loaded`);
  }
  let extPrelude = '';
  if (extPack) {
    const compactPatterns = Array.isArray(extPack.patterns)
      ? extPack.patterns.map((p) => (p?.flags && p.flags !== 'i' ? [p.source, p.replace, p.flags] : [p?.source || '', p?.replace || '']))
      : [];
    const exactObj = extPack.exact && typeof extPack.exact === 'object' ? extPack.exact : {};
    const packedExact = packExtExactLossless(exactObj);
    let packedPrelude = '';
    if (packedExact) {
      const metaJson = JSON.stringify({ locale: extPack.meta?.locale || resolvedExtLoc });
      const dictSrc = encodeDictLiteral(packedExact.d);
      const patSrc = JSON.stringify(compactPatterns);
      const candidatePrelude = `(()=>{const _k=${sqEsc(packedExact.k)},_d=${dictSrc},_p=${patSrc};let _s=${sqEsc(packedExact.s)};for(let i=_d.length-1;i>=0;i--)_s=_s.split(_k[i]).join(_d[i]);window.__agSagExtPacks=window.__agSagExtPacks||{};window.__agSagExtPacks[${JSON.stringify(resolvedExtLoc)}]={meta:${metaJson},exact:JSON.parse(_s),patterns:_p.map(x=>({source:x[0],flags:x[2]||'i',replace:x[1]}))};})();`;
      try {
        const probeBox = { window: {} };
        vm.runInNewContext(candidatePrelude, probeBox, { timeout: 2000 });
        if (deepEqualAcrossRealms(probeBox.window.__agSagExtPacks?.[resolvedExtLoc]?.exact, exactObj)) {
          packedPrelude = candidatePrelude;
        }
      } catch {}
    }
    if (packedPrelude) {
      extPrelude = packedPrelude;
    } else {
      const wirePack = {
        meta: { locale: extPack.meta?.locale || resolvedExtLoc },
        exact: exactObj,
        p: compactPatterns,
      };
      extPrelude = `(()=>{const _w=${JSON.stringify(wirePack)};window.__agSagExtPacks=window.__agSagExtPacks||{};window.__agSagExtPacks[${JSON.stringify(resolvedExtLoc)}]={meta:_w.meta,exact:_w.exact,patterns:_w.p.map(x=>({source:x[0],flags:x[2]||'i',replace:x[1]}))};})();`;
    }
  }

  return `(() => {
  try {
    if (window.self !== window.top) return { ok: false, status: 'skipped-subframe' };
  } catch {
    return { ok: false, status: 'skipped-subframe' };
  }
  const targetHash = ${JSON.stringify(codeHash)};
  const bootCfg = ${cfgJson};
  const source = ${sourceJson};
  const respectManualRemove = ${JSON.stringify(Boolean(opts.respectManualRemove))};
  const curOwner = window.__agSagOwner || window.__agSessionGuardOwner;
  if (curOwner && curOwner !== source) {
    return { ok: true, yielded: true, owner: curOwner, codeHash: targetHash, brand: 'agy-Sag' };
  }
  if (respectManualRemove && window.__agSagManuallyRemoved) {
    return { ok: true, yielded: true, removedByUser: true, codeHash: targetHash, brand: 'agy-Sag' };
  }
  try { delete window.__agSagManuallyRemoved; } catch {}
  ${extPrelude}
  const prev = window.__agSag || window.__agSessionGuard;
  if (prev && !prev.getDebugState?.()?.destroyed && prev.__agSgHash === targetHash) {
    if (typeof prev.syncExtPacks === 'function') prev.syncExtPacks();
    if (bootCfg && typeof prev.updateConfig === 'function') prev.updateConfig(bootCfg);
    if (typeof prev.evaluateNow === 'function') void prev.evaluateNow();
    return { ok: true, reused: true, codeHash: targetHash, brand: 'agy-Sag' };
  }
  ${combined}
  const api = (window.__agSagCore || window.__agSgCore)?.mountSag?.({
    win: window,
    doc: document,
    source,
    ...(bootCfg ? { config: bootCfg } : {}),
  }) || (window.__agSagCore || window.__agSgCore)?.mountSessionGuard?.({
    win: window,
    doc: document,
    source,
    ...(bootCfg ? { config: bootCfg } : {}),
  });
  if (api) api.__agSgHash = targetHash;
  return { ok: Boolean(api), yielded: Boolean(api?.yielded), codeHash: targetHash, brand: 'agy-Sag', version: api?.version || ${fallbackVersionJson} };
})()`;
}
