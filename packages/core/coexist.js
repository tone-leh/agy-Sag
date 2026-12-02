// agy-Sag — Coexistence, Presets, Module Registry & Config Contract (UMD)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSgCoexist = factory(root);
    root.__agSagCoexist = root.__agSgCoexist;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function (globalRoot) {
  'use strict';

  const OWNER_GLOBAL = '__agSagOwner';
  const LEGACY_OWNER_GLOBAL = '__agSessionGuardOwner';
  const INSTANCE_GLOBAL = '__agSag';
  const LEGACY_INSTANCE_GLOBAL = '__agSessionGuard';
  const SAG_INSTANCE_GLOBAL = INSTANCE_GLOBAL; // deprecated alias
  const STORAGE_KEY = 'agSag.config.v1';
  const LEGACY_STORAGE_KEY = 'agSessionGuard.config.v1';
  const SAG_STORAGE_KEY = STORAGE_KEY; // deprecated alias
  const LEGACY_STORAGE_PREFIX = 'agSessionGuard.';
  const SAG_STORAGE_PREFIX = 'agSag.';
  const CUSTOM_PACKS_STORAGE_KEY = 'agSag.hostI18n.customPacks.v1';

  const ALLOWED_HOST_LOCALES = Object.freeze([
    'auto',
    'en',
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
  const ALLOWED_CONFLICT_POLICIES = Object.freeze(['yield', 'takeover']);
  const ALLOWED_AUTO_ACCEPT_POLICIES = Object.freeze(['readonly-safe', 'dev-flow', 'custom']);
  const ALLOWED_THEME_PRESETS = Object.freeze([
    'native',
    'obsidian-prism',
    'warm-basalt',
    'midnight-ink',
    'nord-frost',
    'oled-pure',
    'tokyo-night',
    'catppuccin-mocha',
    'crystal-day',
    'warm-paper',
    'rose-dawn',
    'matcha-journal',
    'phantom-crimson',
    'doodle-sketch',
    'pixel-terminal',
    'aurora-glass',
  ]);
  const ALLOWED_THEME_DENSITIES = Object.freeze(['compact', 'balanced', 'comfortable']);
  const ALLOWED_THEME_ACCENTS = Object.freeze(['follow', 'cobalt', 'iris', 'amber', 'emerald', 'rose', 'mono']);
  const ALLOWED_THEME_CORNERS = Object.freeze(['sharp', 'balanced', 'soft', 'pill']);
  const ALLOWED_THEME_SURFACES = Object.freeze(['clean', 'smoked', 'paper', 'glass']);
  const ALLOWED_THEME_CODE_FONTS = Object.freeze(['default', 'jetbrains', 'cascadia', 'fira', 'sfmono', 'sarasa']);
  const ALLOWED_THEME_CHAT_FONTS = Object.freeze(['default', 'system', 'pingfang', 'noto', 'serif']);
  const ALLOWED_THEME_AMBIENT_GLOWS = Object.freeze(['off', 'subtle', 'vivid']);
  const ALLOWED_RADAR_AUDIO_MODES = Object.freeze(['off', 'chime', 'tts', 'both']);
  const ALLOWED_THOUGHT_ENGINES = Object.freeze(['mt', 'openai', 'anthropic', 'gemini', 'ollama']);
  const ALLOWED_THOUGHT_TRIGGERS = Object.freeze(['auto', 'manual']);
  const ALLOWED_THOUGHT_VIEWS = Object.freeze(['bilingual', 'translated']);
  const ALLOWED_THOUGHT_STYLES = Object.freeze(['technical', 'concise']);
  const QUIET_HOURS_RE = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/;

  const MODULE_CATALOG = Object.freeze([
    Object.freeze({ id: 'hostI18n', category: 'ui', defaultEnabled: true, aggressive: false }),
    Object.freeze({ id: 'thoughtTranslate', category: 'ui', defaultEnabled: false, aggressive: false }),
    Object.freeze({ id: 'compactGuard', category: 'session', defaultEnabled: true, aggressive: false }),
    Object.freeze({ id: 'precompactExport', category: 'session', defaultEnabled: true, aggressive: false }),
    Object.freeze({ id: 'draftGuard', category: 'composer', defaultEnabled: true, aggressive: false }),
    Object.freeze({ id: 'promptQueue', category: 'composer', defaultEnabled: true, aggressive: false }),
    Object.freeze({ id: 'promptLibrary', category: 'composer', defaultEnabled: false, aggressive: false }),
    Object.freeze({ id: 'sessionWatchdog', category: 'session', defaultEnabled: true, aggressive: false }),
    Object.freeze({ id: 'outlineBookmarks', category: 'navigation', defaultEnabled: false, aggressive: false }),
    Object.freeze({ id: 'sessionRadar', category: 'navigation', defaultEnabled: false, aggressive: false }),
    Object.freeze({ id: 'safeAutoAccept', category: 'automation', defaultEnabled: false, aggressive: true }),
    Object.freeze({ id: 'themeStudio', category: 'ui', defaultEnabled: false, aggressive: false }),
    Object.freeze({ id: 'readingNav', category: 'ui', defaultEnabled: false, aggressive: false }),
    Object.freeze({ id: 'quotaPulse', category: 'telemetry', defaultEnabled: false, aggressive: false }),
  ]);

  const MODULE_GROUPS = Object.freeze([
    Object.freeze({ id: 'ui', layer: 'L1', settingsTab: 'ui' }),
    Object.freeze({ id: 'conversation', layer: 'L2', settingsTab: 'conversation' }),
    Object.freeze({ id: 'guard', layer: 'L3', settingsTab: 'guard' }),
  ]);

  const MODULE_META = Object.freeze({
    hostI18n: Object.freeze({ id: 'hostI18n', group: 'ui', layer: 'L1', settingsTab: 'ui', labelKey: 'modHostI18n', descKey: 'modDescHostI18n', defaultEnabled: true, aggressive: false, parentId: null }),
    themeStudio: Object.freeze({ id: 'themeStudio', group: 'ui', layer: 'L1', settingsTab: 'ui', labelKey: 'modThemeStudio', descKey: 'modDescThemeStudio', defaultEnabled: false, aggressive: false, parentId: null }),
    compactGuard: Object.freeze({ id: 'compactGuard', group: 'conversation', layer: 'L2', settingsTab: 'conversation', labelKey: 'modCompactGuard', descKey: 'modDescCompactGuard', defaultEnabled: true, aggressive: false, parentId: null }),
    precompactExport: Object.freeze({ id: 'precompactExport', group: 'conversation', layer: 'L2', settingsTab: 'conversation', labelKey: 'modPrecompactExport', descKey: 'modDescPrecompactExport', defaultEnabled: true, aggressive: false, parentId: 'compactGuard' }),
    draftGuard: Object.freeze({ id: 'draftGuard', group: 'conversation', layer: 'L2', settingsTab: 'conversation', labelKey: 'cfgModDraftGuard', descKey: 'modDescDraftGuard', defaultEnabled: true, aggressive: false, parentId: null }),
    promptQueue: Object.freeze({ id: 'promptQueue', group: 'conversation', layer: 'L2', settingsTab: 'conversation', labelKey: 'modPromptQueue', descKey: 'modDescPromptQueue', defaultEnabled: true, aggressive: false, parentId: null }),
    promptLibrary: Object.freeze({ id: 'promptLibrary', group: 'conversation', layer: 'L2', settingsTab: 'conversation', labelKey: 'modPromptLibrary', descKey: 'modDescPromptLibrary', defaultEnabled: false, aggressive: false, parentId: null }),
    outlineBookmarks: Object.freeze({ id: 'outlineBookmarks', group: 'conversation', layer: 'L2', settingsTab: 'conversation', labelKey: 'cfgModBookmarks', descKey: 'modDescBookmarks', defaultEnabled: false, aggressive: false, parentId: null }),
    readingNav: Object.freeze({ id: 'readingNav', group: 'conversation', layer: 'L2', settingsTab: 'conversation', labelKey: 'modReadingNav', descKey: 'modDescReadingNav', defaultEnabled: false, aggressive: false, parentId: null }),
    thoughtTranslate: Object.freeze({ id: 'thoughtTranslate', group: 'conversation', layer: 'L2', settingsTab: 'conversation', labelKey: 'modThoughtTranslate', descKey: 'modDescThoughtTranslate', defaultEnabled: false, aggressive: false, parentId: null }),
    sessionWatchdog: Object.freeze({ id: 'sessionWatchdog', group: 'guard', layer: 'L3', settingsTab: 'guard', labelKey: 'cfgModWatchdog', descKey: 'modDescWatchdog', defaultEnabled: true, aggressive: false, parentId: null }),
    sessionRadar: Object.freeze({ id: 'sessionRadar', group: 'guard', layer: 'L3', settingsTab: 'guard', labelKey: 'cfgModRadar', descKey: 'modDescRadar', defaultEnabled: false, aggressive: false, parentId: null }),
    safeAutoAccept: Object.freeze({ id: 'safeAutoAccept', group: 'guard', layer: 'L3', settingsTab: 'guard', labelKey: 'modSafeAutoAccept', descKey: 'modDescSafeAutoAccept', defaultEnabled: false, aggressive: true, parentId: null }),
    quotaPulse: Object.freeze({ id: 'quotaPulse', group: 'guard', layer: 'L3', settingsTab: 'guard', labelKey: 'modQuotaPulse', descKey: 'modDescQuotaPulse', defaultEnabled: false, aggressive: false, parentId: null }),
  });

  const DEFAULT_CONFIG = Object.freeze({
    compactThreshold: 80, // 'off' | 50..98 (recommended default: 80%)
    compactTriggerMode: 'auto-silent', // 'auto-silent' | 'confirm' | 'fill-only' | 'auto-countdown'
    compactFocusPreset: 'default', // 'default' | 'code-errors' | 'bookmarks' | 'custom'
    customCompactFocus: '', // custom focus instructions appended after /compact (<= 240 chars)
    countdownSeconds: 3, // 2..15 (snappy default: 3s)
    rearmDeltaPct: 10, // re-notify after dismiss if usage climbs another +10%
    resetDropPct: 10, // auto-reset dismiss state if usage drops by >=10% below threshold
    stallThresholdSeconds: 180, // 'off' | 60..900 (3 min default)
    radarNotifyMode: 'off', // 'off' | 'awaiting' | 'all' (opt-in blurred OS notifications)
    radarAudioMode: 'off', // 'off' | 'chime' | 'tts' | 'both' (opt-in zero-network WebAudio / local TTS)
    radarQuietHours: '', // '' | 'HH:MM-HH:MM' quiet window suppressing blurred alerts & audio
    hostI18nLocale: 'auto', // 'auto' | 'en' | 'zh-CN' | 'zh-TW' | 'ja' | 'ko' | 'es' | 'fr' | 'de' | 'ru' | 'pt-BR'
    hostI18nConflictPolicy: 'yield', // 'yield' | 'takeover'
    hostI18nCollectMissing: false, // opt-in collector for untranslated UI phrases
    thoughtEngine: 'mt', // 'mt' | 'openai' | 'anthropic' | 'gemini' | 'ollama'
    thoughtTargetLang: 'auto', // 'auto' | target locale code
    thoughtTrigger: 'auto', // 'auto' | 'manual'
    thoughtViewMode: 'bilingual', // 'bilingual' | 'translated'
    thoughtStylePreset: 'technical', // 'technical' | 'concise'
    thoughtTranslateTitles: false, // opt-in sidebar/breadcrumb title translation
    autoAcceptPolicy: 'readonly-safe', // 'readonly-safe' | 'dev-flow' | 'custom'
    autoAcceptCustomPatterns: Object.freeze([]), // string[] allow patterns (always subordinate to HARD_DENY_PATTERNS)
    autoAcceptDryRun: false, // audit-only simulation mode
    autoAcceptPaused: false, // persisted pause toggle when safeAutoAccept is enabled
    themeUserDisabled: false, // true when user explicitly turned off themeStudio
    themePreset: 'native', // 16 presets: native + 15 dark/light/stylized optical skins
    themeAutoPair: false, // opt-in automatic dark/light skin pairing with host color scheme
    themeAccent: 'follow', // 'follow' | 'cobalt' | 'iris' | 'amber' | 'emerald' | 'rose' | 'mono'
    themeCorners: 'balanced', // 'sharp' | 'balanced' | 'soft' | 'pill'
    themeSurface: 'smoked', // 'clean' | 'smoked' | 'paper' | 'glass'
    themeCodeFont: 'default', // 'default' | 'jetbrains' | 'cascadia' | 'fira' | 'sfmono' | 'sarasa'
    themeChatFont: 'default', // 'default' | 'system' | 'pingfang' | 'noto' | 'serif'
    themeCodeLigatures: false, // enable programming ligatures (calt/liga)
    themeAmbientGlow: 'subtle', // 'off' | 'subtle' | 'vivid' (0fps CSS semantic horizon glow)
    themeStreamFade: true, // CSS.highlights 5-step velvet stream feathering (zero DOM wrap)
    themeSmoothCaret: true, // FastDOM device-pixel smooth typing caret
    themeCjkFont: true, // CJK + monospace font stack polish
    themeDensity: 'balanced', // 'compact' | 'balanced' | 'comfortable'
    themeCompactSidebar: false,
    themeWideReadable: false,
    themeCustomCss: '', // sanitized custom CSS (<= 8192 chars)
    themeConflictPolicy: 'yield', // 'yield' | 'takeover'
    readingCollapseLines: 40, // 20..200 auto-fold threshold for long <pre> blocks
    quotaSoftTurns5h: 60, // 10..500 local soft budget warning
    quotaSoftTurns7d: 350, // 30..5000 local soft weekly warning
    modules: Object.freeze({
      hostI18n: true, // Zero-ASAR native UI multi-language translator
      thoughtTranslate: false, // strict opt-in: multi-engine thought & title translator (Node sidecar proxy)
      compactGuard: true,
      precompactExport: true,
      outlineBookmarks: false, // opt-in: adds bookmark icon beside Copy/Undo in user action bar
      draftGuard: true, // unsent composer draft auto-save & crash recovery
      promptQueue: true, // queue follow-up prompts while Agent is streaming
      promptLibrary: false, // opt-in: command palette with slash shortcuts, {{var}} snippets & read-only NOV templates
      sessionRadar: false, // opt-in sidebar attention filter + alerts
      sessionWatchdog: true, // burn-rate estimate + streaming stall detector
      safeAutoAccept: false, // strict opt-in: policy-gated auto-accept with hard deny blacklist
      themeStudio: false, // opt-in: zero-:has() optical themes & typography studio
      readingNav: false, // opt-in: long code folding, sticky copy bar & Alt+Up/Down turn rail
      quotaPulse: false, // opt-in: read-only 5h/weekly quota signal monitor
    }),
  });

  const PRESETS = Object.freeze({
    essential: Object.freeze({
      id: 'essential',
      modules: Object.freeze({
        hostI18n: true,
        thoughtTranslate: false,
        compactGuard: true,
        precompactExport: true,
        draftGuard: true,
        promptQueue: true,
        promptLibrary: false,
        sessionWatchdog: true,
        outlineBookmarks: false,
        sessionRadar: false,
        safeAutoAccept: false,
        themeStudio: false,
        readingNav: false,
        quotaPulse: false,
      }),
    }),
    'i18n-only': Object.freeze({
      id: 'i18n-only',
      modules: Object.freeze({
        hostI18n: true,
        thoughtTranslate: false,
        compactGuard: false,
        precompactExport: false,
        draftGuard: false,
        promptQueue: false,
        promptLibrary: false,
        sessionWatchdog: false,
        outlineBookmarks: false,
        sessionRadar: false,
        safeAutoAccept: false,
        themeStudio: false,
        readingNav: false,
        quotaPulse: false,
      }),
    }),
    power: Object.freeze({
      id: 'power',
      modules: Object.freeze({
        hostI18n: true,
        thoughtTranslate: false,
        compactGuard: true,
        precompactExport: true,
        draftGuard: true,
        promptQueue: true,
        promptLibrary: true,
        sessionWatchdog: true,
        outlineBookmarks: true,
        sessionRadar: false,
        safeAutoAccept: false,
        themeStudio: true,
        readingNav: true,
        quotaPulse: true,
      }),
    }),
    'full-auto': Object.freeze({
      id: 'full-auto',
      autoAcceptPolicy: 'readonly-safe',
      autoAcceptDryRun: true,
      modules: Object.freeze({
        hostI18n: true,
        thoughtTranslate: false,
        compactGuard: true,
        precompactExport: true,
        draftGuard: true,
        promptQueue: true,
        promptLibrary: true,
        sessionWatchdog: true,
        outlineBookmarks: true,
        sessionRadar: true,
        safeAutoAccept: true,
        themeStudio: true,
        readingNav: true,
        quotaPulse: true,
      }),
    }),
  });

  function hasCustomAppearanceLock(cfg) {
    if (!cfg || !cfg.modules?.themeStudio) return false;
    return (
      (cfg.themePreset || 'native') !== 'native' ||
      (cfg.themeAccent || 'follow') !== 'follow' ||
      (cfg.themeSurface || 'smoked') !== 'smoked' ||
      (cfg.themeCorners || 'balanced') !== 'balanced' ||
      (cfg.themeDensity || 'balanced') !== 'balanced' ||
      (cfg.themeCodeFont || 'default') !== 'default' ||
      (cfg.themeChatFont || 'default') !== 'default' ||
      Boolean(cfg.themeCodeLigatures) ||
      Boolean(cfg.themeAutoPair) ||
      cfg.themeCjkFont === false ||
      (cfg.themeAmbientGlow || 'subtle') !== 'subtle' ||
      cfg.themeStreamFade === false ||
      cfg.themeSmoothCaret === false ||
      Boolean(cfg.themeCompactSidebar) ||
      Boolean(cfg.themeWideReadable) ||
      Boolean(String(cfg.themeCustomCss || '').trim())
    );
  }

  function isAppearancePresetException(cfg) {
    return Boolean(
      hasCustomAppearanceLock(cfg) ||
        (cfg?.themeUserDisabled === true && !cfg?.modules?.themeStudio)
    );
  }

  function resolvePresetPatch(presetId, currentConfig = null) {
    const key = String(presetId || '').trim().toLowerCase();
    const spec = PRESETS[key];
    if (!spec) return null;
    const patch = { modules: { ...spec.modules } };
    if (currentConfig?.themeUserDisabled === true && !currentConfig?.modules?.themeStudio) {
      patch.modules.themeStudio = false;
    } else if (hasCustomAppearanceLock(currentConfig)) {
      patch.modules.themeStudio = true;
    }
    if (spec.autoAcceptPolicy) patch.autoAcceptPolicy = spec.autoAcceptPolicy;
    if (typeof spec.autoAcceptDryRun === 'boolean') patch.autoAcceptDryRun = spec.autoAcceptDryRun;
    return patch;
  }

  const strictBool = (value, fb) => (typeof value === 'boolean' ? value : fb);

  function sanitizeConfig(raw, fallback = DEFAULT_CONFIG) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    let threshold = fallback.compactThreshold;
    if (src.compactThreshold === 'off' || src.compactThreshold === false || src.compactThreshold === 0) {
      threshold = 'off';
    } else if (src.compactThreshold !== undefined && src.compactThreshold !== null && src.compactThreshold !== '') {
      const n = Number(src.compactThreshold);
      if (Number.isFinite(n) && n >= 50 && n <= 98) threshold = Math.round(n);
    }

    const allowedModes = ['auto-silent', 'confirm', 'fill-only', 'auto-countdown'];
    const mode = allowedModes.includes(src.compactTriggerMode) ? src.compactTriggerMode : fallback.compactTriggerMode;

    const allowedPresets = ['default', 'code-errors', 'bookmarks', 'custom'];
    const compactFocusPreset = allowedPresets.includes(src.compactFocusPreset)
      ? src.compactFocusPreset
      : fallback.compactFocusPreset || 'default';

    const customCompactFocus =
      typeof src.customCompactFocus === 'string'
        ? src.customCompactFocus.replace(/[\r\n]+/g, ' ').trim().slice(0, 240)
        : fallback.customCompactFocus || '';

    const cdRaw = Number(src.countdownSeconds);
    const countdownSeconds = Number.isFinite(cdRaw) ? Math.max(2, Math.min(15, Math.round(cdRaw))) : fallback.countdownSeconds;

    const rearmRaw = Number(src.rearmDeltaPct);
    const rearmDeltaPct = Number.isFinite(rearmRaw) ? Math.max(3, Math.min(30, Math.round(rearmRaw))) : fallback.rearmDeltaPct;

    const dropRaw = Number(src.resetDropPct);
    const resetDropPct = Number.isFinite(dropRaw) ? Math.max(5, Math.min(30, Math.round(dropRaw))) : fallback.resetDropPct;

    let stallThresholdSeconds = fallback.stallThresholdSeconds !== undefined ? fallback.stallThresholdSeconds : 180;
    if (src.stallThresholdSeconds === 'off' || src.stallThresholdSeconds === false || src.stallThresholdSeconds === 0) {
      stallThresholdSeconds = 'off';
    } else if (src.stallThresholdSeconds !== undefined && src.stallThresholdSeconds !== null && src.stallThresholdSeconds !== '') {
      const s = Number(src.stallThresholdSeconds);
      if (Number.isFinite(s) && s >= 30 && s <= 900) stallThresholdSeconds = Math.round(s);
    }

    const allowedNotify = ['off', 'awaiting', 'all'];
    const radarNotifyMode = allowedNotify.includes(src.radarNotifyMode) ? src.radarNotifyMode : fallback.radarNotifyMode;

    const radarAudioMode = ALLOWED_RADAR_AUDIO_MODES.includes(src.radarAudioMode)
      ? src.radarAudioMode
      : fallback.radarAudioMode || 'off';

    const rawQuiet = typeof src.radarQuietHours === 'string' ? src.radarQuietHours.trim() : null;
    const radarQuietHours =
      rawQuiet !== null
        ? (rawQuiet === '' || QUIET_HOURS_RE.test(rawQuiet) ? rawQuiet : fallback.radarQuietHours || '')
        : fallback.radarQuietHours || '';

    const hostI18nLocale = ALLOWED_HOST_LOCALES.includes(src.hostI18nLocale)
      ? src.hostI18nLocale
      : fallback.hostI18nLocale || 'auto';

    const hostI18nConflictPolicy = ALLOWED_CONFLICT_POLICIES.includes(src.hostI18nConflictPolicy)
      ? src.hostI18nConflictPolicy
      : fallback.hostI18nConflictPolicy || 'yield';

    const hostI18nCollectMissing = strictBool(src.hostI18nCollectMissing, Boolean(fallback.hostI18nCollectMissing));

    const thoughtEngine = ALLOWED_THOUGHT_ENGINES.includes(src.thoughtEngine)
      ? src.thoughtEngine
      : fallback.thoughtEngine || 'mt';

    const thoughtTargetLang = ALLOWED_HOST_LOCALES.includes(src.thoughtTargetLang)
      ? src.thoughtTargetLang
      : fallback.thoughtTargetLang || 'auto';

    const thoughtTrigger = ALLOWED_THOUGHT_TRIGGERS.includes(src.thoughtTrigger)
      ? src.thoughtTrigger
      : fallback.thoughtTrigger || 'auto';

    const thoughtViewMode = ALLOWED_THOUGHT_VIEWS.includes(src.thoughtViewMode)
      ? src.thoughtViewMode
      : fallback.thoughtViewMode || 'bilingual';

    const thoughtStylePreset = ALLOWED_THOUGHT_STYLES.includes(src.thoughtStylePreset)
      ? src.thoughtStylePreset
      : fallback.thoughtStylePreset || 'technical';

    const thoughtTranslateTitles = strictBool(src.thoughtTranslateTitles, Boolean(fallback.thoughtTranslateTitles));

    const autoAcceptPolicy = ALLOWED_AUTO_ACCEPT_POLICIES.includes(src.autoAcceptPolicy)
      ? src.autoAcceptPolicy
      : fallback.autoAcceptPolicy || 'readonly-safe';

    const autoAcceptCustomPatterns = Array.isArray(src.autoAcceptCustomPatterns)
      ? src.autoAcceptCustomPatterns
          .filter((item) => typeof item === 'string' && item.trim())
          .map((item) => item.trim().slice(0, 160))
          .slice(0, 30)
      : Array.isArray(fallback.autoAcceptCustomPatterns)
        ? [...fallback.autoAcceptCustomPatterns]
        : [];

    const autoAcceptDryRun = strictBool(src.autoAcceptDryRun, Boolean(fallback.autoAcceptDryRun));

    const autoAcceptPaused = strictBool(src.autoAcceptPaused, Boolean(fallback.autoAcceptPaused));

    const themeUserDisabled = strictBool(src.themeUserDisabled, Boolean(fallback.themeUserDisabled));

    const themePreset = ALLOWED_THEME_PRESETS.includes(src.themePreset)
      ? src.themePreset
      : fallback.themePreset || 'native';

    const themeAutoPair = strictBool(src.themeAutoPair, Boolean(fallback.themeAutoPair));

    const themeAccent = ALLOWED_THEME_ACCENTS.includes(src.themeAccent)
      ? src.themeAccent
      : fallback.themeAccent || 'follow';

    const themeCorners = ALLOWED_THEME_CORNERS.includes(src.themeCorners)
      ? src.themeCorners
      : fallback.themeCorners || 'balanced';

    const themeSurface = ALLOWED_THEME_SURFACES.includes(src.themeSurface)
      ? src.themeSurface
      : fallback.themeSurface || 'smoked';

    const themeCodeFont = ALLOWED_THEME_CODE_FONTS.includes(src.themeCodeFont)
      ? src.themeCodeFont
      : fallback.themeCodeFont || 'default';

    const themeChatFont = ALLOWED_THEME_CHAT_FONTS.includes(src.themeChatFont)
      ? src.themeChatFont
      : fallback.themeChatFont || 'default';

    const themeCodeLigatures = strictBool(src.themeCodeLigatures, Boolean(fallback.themeCodeLigatures));

    const themeAmbientGlow = ALLOWED_THEME_AMBIENT_GLOWS.includes(src.themeAmbientGlow)
      ? src.themeAmbientGlow
      : fallback.themeAmbientGlow || 'subtle';

    const themeStreamFade = strictBool(src.themeStreamFade, fallback.themeStreamFade !== false);

    const themeSmoothCaret = strictBool(src.themeSmoothCaret, fallback.themeSmoothCaret !== false);

    const themeCjkFont = strictBool(src.themeCjkFont, fallback.themeCjkFont !== false);

    const themeDensity = ALLOWED_THEME_DENSITIES.includes(src.themeDensity)
      ? src.themeDensity
      : fallback.themeDensity || 'balanced';

    const themeCompactSidebar = strictBool(src.themeCompactSidebar, Boolean(fallback.themeCompactSidebar));

    const themeWideReadable = strictBool(src.themeWideReadable, Boolean(fallback.themeWideReadable));

    const themeCustomCss =
      typeof src.themeCustomCss === 'string'
        ? src.themeCustomCss.slice(0, 8192)
        : typeof fallback.themeCustomCss === 'string'
          ? fallback.themeCustomCss.slice(0, 8192)
          : '';

    const themeConflictPolicy = ALLOWED_CONFLICT_POLICIES.includes(src.themeConflictPolicy)
      ? src.themeConflictPolicy
      : fallback.themeConflictPolicy || 'yield';

    const rLinesRaw = Number(src.readingCollapseLines);
    const readingCollapseLines = Number.isFinite(rLinesRaw)
      ? Math.max(20, Math.min(200, Math.round(rLinesRaw)))
      : fallback.readingCollapseLines || 40;

    const q5Raw = Number(src.quotaSoftTurns5h);
    const quotaSoftTurns5h = Number.isFinite(q5Raw)
      ? Math.max(10, Math.min(500, Math.round(q5Raw)))
      : fallback.quotaSoftTurns5h || 60;

    const q7Raw = Number(src.quotaSoftTurns7d);
    const quotaSoftTurns7d = Number.isFinite(q7Raw)
      ? Math.max(30, Math.min(5000, Math.round(q7Raw)))
      : fallback.quotaSoftTurns7d || 350;

    const mSrc = src.modules && typeof src.modules === 'object' && !Array.isArray(src.modules) ? src.modules : {};
    const fbMods = fallback.modules || DEFAULT_CONFIG.modules;
    const modules = {
      hostI18n: strictBool(mSrc.hostI18n, fbMods.hostI18n !== false),
      thoughtTranslate: strictBool(mSrc.thoughtTranslate, Boolean(fbMods.thoughtTranslate)),
      compactGuard: strictBool(mSrc.compactGuard, fbMods.compactGuard),
      precompactExport: strictBool(mSrc.precompactExport, fbMods.precompactExport),
      outlineBookmarks: strictBool(mSrc.outlineBookmarks, fbMods.outlineBookmarks),
      draftGuard: strictBool(mSrc.draftGuard, fbMods.draftGuard !== false),
      promptQueue: strictBool(mSrc.promptQueue, fbMods.promptQueue !== false),
      promptLibrary: strictBool(mSrc.promptLibrary, Boolean(fbMods.promptLibrary)),
      sessionRadar: strictBool(mSrc.sessionRadar, fbMods.sessionRadar),
      sessionWatchdog: strictBool(mSrc.sessionWatchdog, fbMods.sessionWatchdog !== false),
      safeAutoAccept: strictBool(mSrc.safeAutoAccept, Boolean(fbMods.safeAutoAccept)),
      themeStudio: strictBool(mSrc.themeStudio, Boolean(fbMods.themeStudio)),
      readingNav: strictBool(mSrc.readingNav, Boolean(fbMods.readingNav)),
      quotaPulse: strictBool(mSrc.quotaPulse, Boolean(fbMods.quotaPulse)),
    };

    return {
      compactThreshold: threshold,
      compactTriggerMode: mode,
      compactFocusPreset,
      customCompactFocus,
      countdownSeconds,
      rearmDeltaPct,
      resetDropPct,
      stallThresholdSeconds,
      radarNotifyMode,
      radarAudioMode,
      radarQuietHours,
      hostI18nLocale,
      hostI18nConflictPolicy,
      hostI18nCollectMissing,
      thoughtEngine,
      thoughtTargetLang,
      thoughtTrigger,
      thoughtViewMode,
      thoughtStylePreset,
      thoughtTranslateTitles,
      autoAcceptPolicy,
      autoAcceptCustomPatterns,
      autoAcceptDryRun,
      autoAcceptPaused,
      themeUserDisabled,
      themePreset,
      themeAutoPair,
      themeAccent,
      themeCorners,
      themeSurface,
      themeCodeFont,
      themeChatFont,
      themeCodeLigatures,
      themeAmbientGlow,
      themeStreamFade,
      themeSmoothCaret,
      themeCjkFont,
      themeDensity,
      themeCompactSidebar,
      themeWideReadable,
      themeCustomCss,
      themeConflictPolicy,
      readingCollapseLines,
      quotaSoftTurns5h,
      quotaSoftTurns7d,
      modules,
    };
  }

  const MAX_CUSTOM_ALLOW_RULES = 30;
  const MAX_CUSTOM_ALLOW_CHARS = 200;

  function _mkMask(all = false) {
    return all ? { m: [-1, -1, -1, -1], na: true } : { m: [0, 0, 0, 0], na: false };
  }

  function _setCode(mk, c, foldCase = false) {
    if (c >= 0 && c < 128) {
      mk.m[c >>> 5] |= 1 << (c & 31);
      if (foldCase) {
        if (c >= 65 && c <= 90) mk.m[(c + 32) >>> 5] |= 1 << ((c + 32) & 31);
        else if (c >= 97 && c <= 122) mk.m[(c - 32) >>> 5] |= 1 << ((c - 32) & 31);
      }
    } else if (c >= 128) mk.na = true;
  }

  function _foldMaskAsciiCase(mk) {
    if (!mk) return mk;
    for (let c = 65; c <= 90; c += 1) {
      const up = (mk.m[c >>> 5] & (1 << (c & 31))) !== 0;
      const lo = (mk.m[(c + 32) >>> 5] & (1 << ((c + 32) & 31))) !== 0;
      if (up || lo) {
        mk.m[c >>> 5] |= 1 << (c & 31);
        mk.m[(c + 32) >>> 5] |= 1 << ((c + 32) & 31);
      }
    }
    return mk;
  }

  function _addShort(mk, ch) {
    if (ch === 'd' || ch === 'w') for (let c = 48; c <= 57; c += 1) _setCode(mk, c);
    if (ch === 'w') {
      for (let c = 65; c <= 90; c += 1) _setCode(mk, c);
      for (let c = 97; c <= 122; c += 1) _setCode(mk, c);
      _setCode(mk, 95);
    } else if (ch === 's') {
      for (const c of [9, 10, 11, 12, 13, 32]) _setCode(mk, c);
      mk.na = true;
    } else if (ch === 'D' || ch === 'W' || ch === 'S') {
      const b = _mkMask(false);
      _addShort(b, ch.toLowerCase());
      for (let i = 0; i < 4; i += 1) mk.m[i] |= ~b.m[i];
      mk.na = true;
    } else _setCode(mk, ch.charCodeAt(0));
  }

  function _parseClassMask(src, idx) {
    let i = idx + 1;
    const neg = src[i] === '^';
    if (neg) i += 1;
    const mk = _mkMask(false);
    let prev = -1;
    let range = false;
    while (i < src.length) {
      const ch = src[i];
      if (ch === ']' && i > idx + (neg ? 2 : 1)) {
        if (neg) {
          for (let k = 0; k < 4; k += 1) mk.m[k] = ~mk.m[k];
          mk.na = true;
        }
        return { mk, end: i };
      }
      if (ch === '\\' && i + 1 < src.length) {
        const e = src[i + 1];
        i += 2;
        if ('dDwWsS'.includes(e)) {
          _addShort(mk, e);
          prev = -1;
          range = false;
        } else {
          const c = e === 'n' ? 10 : e === 'r' ? 13 : e === 't' ? 9 : e.charCodeAt(0);
          if (range && prev >= 0 && c >= prev) {
            for (let k = prev; k <= Math.min(127, c); k += 1) _setCode(mk, k);
            if (c >= 128) mk.na = true;
            range = false;
            prev = -1;
          } else {
            _setCode(mk, c);
            prev = c;
          }
        }
        continue;
      }
      if (ch === '-' && prev >= 0 && i + 1 < src.length && src[i + 1] !== ']') {
        range = true;
        i += 1;
        continue;
      }
      const c = ch.charCodeAt(0);
      if (range && prev >= 0 && c >= prev) {
        for (let k = prev; k <= Math.min(127, c); k += 1) _setCode(mk, k);
        if (c >= 128) mk.na = true;
        range = false;
        prev = -1;
      } else {
        _setCode(mk, c);
        prev = c;
      }
      i += 1;
    }
    return { mk: _mkMask(true), end: src.length - 1 };
  }

  function _masksHit(a, b) {
    if (!a || !b || (a.na && b.na)) return true;
    for (let i = 0; i < 4; i += 1) if ((a.m[i] & b.m[i]) !== 0) return true;
    return false;
  }

  function _readQuant(src, pos) {
    const ch = src[pos];
    if (ch === '*' || ch === '+') return { ex: true, v: true, u: true, n: src[pos + 1] === '?' ? pos + 2 : pos + 1 };
    if (ch === '?') return { ex: true, v: true, u: false, n: src[pos + 1] === '?' ? pos + 2 : pos + 1 };
    if (ch === '{') {
      const m = /^\{(\d+)(?:,(\d*))?\}/.exec(src.slice(pos));
      if (m) {
        const min = Number(m[1]);
        const max = m[2] === undefined || m[2] === '' ? (m[0].includes(',') ? Infinity : min) : Number(m[2]);
        const n = pos + m[0].length + (src[pos + m[0].length] === '?' ? 1 : 0);
        return { ex: true, v: max > min, u: max === Infinity, n };
      }
    }
    return { ex: false, v: false, u: false, n: pos };
  }

  function hasUnsafeCustomRegex(source, flags = 'i') {
    const foldCase = String(flags || '').includes('i');
    if (typeof source !== 'string' || !source || source.length > MAX_CUSTOM_ALLOW_CHARS) return true;
    if (/\([^)]*[+*][^)]*\)[+*?{]/.test(source) || /\([^)]*\{\d+,\d*\}[^)]*\)[+*?{]/.test(source)) return true;
    if (/(?:^|[^\\])\\[1-9]/.test(source)) return true;

    const stk = [{ q: false, alt: false, prev: null }];
    let wilds = 0;
    let i = 0;
    while (i < source.length) {
      const ch = source[i];
      const top = stk[stk.length - 1];
      if (ch === '(') {
        stk.push({ q: false, alt: false, prev: null });
        i += 1;
        if (source[i] === '?') {
          i += 1;
          if (':=!'.includes(source[i] || '')) i += 1;
          else if (source[i] === '<' && '=!'.includes(source[i + 1] || '')) i += 2;
        }
        continue;
      }
      if (ch === '|') { top.alt = true; top.prev = null; i += 1; continue; }
      if (ch === ')') {
        if (stk.length === 1) { i += 1; continue; }
        const f = stk.pop();
        const p = stk[stk.length - 1];
        const q = _readQuant(source, i + 1);
        if ((f.q && q.ex) || (f.alt && (q.v || q.u))) return true;
        if (stk.length > 1 && (f.q || q.v || q.u)) p.q = true;
        if (q.v && p.prev?.v) return true;
        p.prev = { v: q.v, mk: null };
        i = q.n;
        continue;
      }
      if (ch === '^' || ch === '$') { top.prev = null; i += 1; continue; }

      let mk = null;
      let wild = false;
      let end = i + 1;
      if (ch === '.') { wild = true; mk = _mkMask(true); }
      else if (ch === '[') { const p = _parseClassMask(source, i); mk = foldCase ? _foldMaskAsciiCase(p.mk) : p.mk; end = p.end + 1; }
      else if (ch === '\\') {
        if (i + 1 >= source.length) { i += 1; continue; }
        const e = source[i + 1];
        end = i + 2;
        if (e === 'b' || e === 'B') { top.prev = null; i = end; continue; }
        mk = _mkMask(false);
        _addShort(mk, e);
        if (foldCase) _foldMaskAsciiCase(mk);
      } else { mk = _mkMask(false); _setCode(mk, ch.charCodeAt(0), foldCase); }

      const q = _readQuant(source, end);
      if (wild && q.u && ++wilds >= 3) return true;
      if (stk.length > 1 && (q.v || q.u)) top.q = true;
      if (q.v && top.prev?.v && _masksHit(top.prev.mk, mk)) return true;
      top.prev = { v: q.v, mk };
      i = q.n;
    }
    return false;
  }

  function analyzeCustomAllowPattern(entry) {
    if (!entry) return { ok: false, reason: 'empty', normalized: '', regex: null };
    if (entry instanceof RegExp) {
      const flags = entry.flags.replace(/g/g, '');
      if (entry.source.length > MAX_CUSTOM_ALLOW_CHARS) return { ok: false, reason: 'too-long', normalized: entry.toString(), regex: null };
      if (hasUnsafeCustomRegex(entry.source, flags)) return { ok: false, reason: 'unsafe-regex', normalized: entry.toString(), regex: null };
      try {
        return { ok: true, reason: null, normalized: entry.toString(), regex: new RegExp(entry.source, flags) };
      } catch {
        return { ok: false, reason: 'invalid-regex', normalized: entry.toString(), regex: null };
      }
    }
    if (typeof entry !== 'string') return { ok: false, reason: 'not-string', normalized: '', regex: null };
    const trimmed = entry.trim();
    if (!trimmed) return { ok: false, reason: 'empty', normalized: '', regex: null };
    if (trimmed.length > MAX_CUSTOM_ALLOW_CHARS) return { ok: false, reason: 'too-long', normalized: trimmed, regex: null };

    const slashMatch = trimmed.match(/^\/(.+)\/([a-zA-Z]*)$/);
    const source = slashMatch ? slashMatch[1] : trimmed;
    const flags = slashMatch ? slashMatch[2].replace(/g/g, '') : 'i';
    if (hasUnsafeCustomRegex(source, flags)) {
      return { ok: false, reason: 'unsafe-regex', normalized: trimmed, regex: null };
    }
    try {
      return { ok: true, reason: null, normalized: trimmed, regex: new RegExp(source, flags) };
    } catch {
      return { ok: false, reason: 'invalid-regex', normalized: trimmed, regex: null };
    }
  }

  function compileCustomAllowPattern(entry) {
    const res = analyzeCustomAllowPattern(entry);
    return res.ok ? { raw: res.normalized, regex: res.regex } : null;
  }

  function validateCustomAllowPattern(entry) {
    return analyzeCustomAllowPattern(entry).ok;
  }

  function validateCustomAllowPatternList(rawList) {
    if (!Array.isArray(rawList)) {
      return { ok: false, reason: 'not-array', normalized: [], invalidItems: [{ index: -1, pattern: '', reason: 'not-array' }] };
    }
    if (rawList.some((item) => typeof item !== 'string')) {
      const idx = rawList.findIndex((item) => typeof item !== 'string');
      return { ok: false, reason: 'not-string', normalized: [], invalidItems: [{ index: idx, pattern: String(rawList[idx] ?? ''), reason: 'not-string' }] };
    }
    const normalized = [];
    const invalidItems = [];
    rawList.forEach((raw, idx) => {
      const s = raw.trim();
      if (!s) return;
      const check = analyzeCustomAllowPattern(s);
      if (!check.ok) invalidItems.push({ index: idx, pattern: s, reason: check.reason });
      else normalized.push(check.normalized);
    });
    if (invalidItems.length > 0) {
      return { ok: false, reason: invalidItems[0].reason || 'invalid-regex', normalized, invalidItems };
    }
    if (normalized.length > MAX_CUSTOM_ALLOW_RULES) {
      return {
        ok: false,
        reason: 'too-many',
        normalized,
        invalidItems: [{ index: MAX_CUSTOM_ALLOW_RULES, pattern: normalized[MAX_CUSTOM_ALLOW_RULES], reason: 'too-many' }],
      };
    }
    return { ok: true, reason: null, normalized, invalidItems: [] };
  }

  function inspectConfigPatch(rawObj, currentConfig = DEFAULT_CONFIG) {
    if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) {
      return { ok: false, errorType: 'not-object', validKeys: 0, invalidFields: [], invalidDetails: {}, changes: [], mergedConfig: null, enablesLiveAutoAccept: false };
    }
    const base = sanitizeConfig(currentConfig, DEFAULT_CONFIG);
    const keys = Object.keys(rawObj).filter((k) => k !== '__proto__' && k !== 'constructor' && k !== 'prototype');
    if (keys.length === 0) {
      return { ok: false, errorType: 'empty', validKeys: 0, invalidFields: [], invalidDetails: {}, changes: [], mergedConfig: null, enablesLiveAutoAccept: false };
    }
    const knownTopKeys = new Set(Object.keys(DEFAULT_CONFIG));
    const knownModKeys = new Set(Object.keys(DEFAULT_CONFIG.modules));
    const invalidFields = [];
    const invalidDetails = {};
    const acceptedPatch = {};
    let recognizedCount = 0;

    for (const k of keys) {
      if (!knownTopKeys.has(k)) {
        invalidFields.push(k);
        continue;
      }
      const val = rawObj[k];
      if (k === 'modules') {
        if (!val || typeof val !== 'object' || Array.isArray(val)) {
          invalidFields.push('modules');
          continue;
        }
        const modPatch = {};
        for (const [mk, mv] of Object.entries(val)) {
          if (!knownModKeys.has(mk) || typeof mv !== 'boolean') {
            invalidFields.push(`modules.${mk}`);
          } else {
            modPatch[mk] = mv;
            recognizedCount += 1;
          }
        }
        if (Object.keys(modPatch).length > 0) acceptedPatch.modules = modPatch;
        continue;
      }
      const defVal = DEFAULT_CONFIG[k];
      if (typeof defVal === 'boolean') {
        if (typeof val !== 'boolean') { invalidFields.push(k); continue; }
      } else if (k === 'compactThreshold') {
        if (val !== 'off' && (!Number.isFinite(Number(val)) || Number(val) < 50 || Number(val) > 98)) {
          invalidFields.push(k); continue;
        }
      } else if (k === 'stallThresholdSeconds') {
        if (val !== 'off' && (!Number.isFinite(Number(val)) || Number(val) < 30 || Number(val) > 900)) {
          invalidFields.push(k); continue;
        }
      } else if (k === 'quotaSoftTurns5h') {
        if (!Number.isFinite(Number(val)) || Number(val) < 10 || Number(val) > 500) { invalidFields.push(k); continue; }
      } else if (k === 'quotaSoftTurns7d') {
        if (!Number.isFinite(Number(val)) || Number(val) < 30 || Number(val) > 5000) { invalidFields.push(k); continue; }
      } else if (k === 'autoAcceptCustomPatterns') {
        const listCheck = validateCustomAllowPatternList(val);
        if (!listCheck.ok) {
          invalidFields.push(k);
          invalidDetails[k] = {
            reason: listCheck.reason,
            count: listCheck.normalized.length,
            invalidItems: listCheck.invalidItems,
          };
          continue;
        }
        acceptedPatch[k] = listCheck.normalized;
        recognizedCount += 1;
        continue;
      }
      acceptedPatch[k] = val;
      recognizedCount += 1;
    }

    if (recognizedCount === 0) {
      return {
        ok: false,
        errorType: invalidFields.length > 0 ? 'invalid-fields' : 'no-recognized',
        validKeys: 0,
        invalidFields,
        invalidDetails,
        changes: [],
        mergedConfig: null,
        enablesLiveAutoAccept: false,
      };
    }

    const mergedConfig = sanitizeConfig(
      {
        ...base,
        ...acceptedPatch,
        modules: acceptedPatch.modules ? { ...base.modules, ...acceptedPatch.modules } : { ...base.modules },
      },
      base
    );

    const changes = [];
    for (const k of Object.keys(DEFAULT_CONFIG)) {
      if (k === 'modules') {
        for (const mk of Object.keys(DEFAULT_CONFIG.modules)) {
          if (Boolean(base.modules[mk]) !== Boolean(mergedConfig.modules[mk])) {
            changes.push({ key: `modules.${mk}`, modId: mk, from: Boolean(base.modules[mk]), to: Boolean(mergedConfig.modules[mk]) });
          }
        }
        continue;
      }
      if (JSON.stringify(base[k]) !== JSON.stringify(mergedConfig[k])) {
        changes.push({ key: k, from: base[k], to: mergedConfig[k] });
      }
    }

    const evalTransition = evaluateLiveApprovalTransition(base, mergedConfig);
    const enablesLiveAutoAccept = evalTransition.needsConfirm;

    return {
      ok: true,
      errorType: null,
      validKeys: recognizedCount,
      invalidFields,
      invalidDetails,
      changes,
      mergedConfig,
      enablesLiveAutoAccept,
      approvalTransition: evalTransition,
    };
  }

  function evaluateLiveApprovalTransition(baseCfg, nextCfg) {
    const base = baseCfg && typeof baseCfg === 'object' ? baseCfg : DEFAULT_CONFIG;
    const next = nextCfg && typeof nextCfg === 'object' ? nextCfg : DEFAULT_CONFIG;
    const baseMods = base.modules || {};
    const nextMods = next.modules || {};
    const nextLive = Boolean(nextMods.safeAutoAccept && !next.autoAcceptDryRun && !next.autoAcceptPaused);
    if (!nextLive) {
      return { needsConfirm: false, reason: null, addedRules: [], removedRules: [] };
    }
    const baseLive = Boolean(baseMods.safeAutoAccept && !base.autoAcceptDryRun && !base.autoAcceptPaused);
    const baseRules = Array.isArray(base.autoAcceptCustomPatterns) ? base.autoAcceptCustomPatterns.map((x) => String(x)) : [];
    const nextRules = Array.isArray(next.autoAcceptCustomPatterns) ? next.autoAcceptCustomPatterns.map((x) => String(x)) : [];
    const baseSet = new Set(baseRules);
    const nextSet = new Set(nextRules);
    const addedRules = nextRules.filter((r) => !baseSet.has(r));
    const removedRules = baseRules.filter((r) => !nextSet.has(r));
    const rulesChanged = JSON.stringify(baseRules) !== JSON.stringify(nextRules);
    if (!baseLive) {
      return { needsConfirm: true, reason: 'enable-live', addedRules, removedRules };
    }
    if ((next.autoAcceptPolicy || 'readonly-safe') !== (base.autoAcceptPolicy || 'readonly-safe')) {
      return { needsConfirm: true, reason: 'widen-policy', addedRules, removedRules };
    }
    if ((next.autoAcceptPolicy || 'readonly-safe') === 'custom' && rulesChanged) {
      return { needsConfirm: true, reason: 'custom-rules-changed', addedRules, removedRules };
    }
    return { needsConfirm: false, reason: null, addedRules: [], removedRules: [] };
  }

  function readHostOwner(win) {
    const w = win || globalRoot;
    if (!w) return undefined;
    return w[OWNER_GLOBAL] || w[LEGACY_OWNER_GLOBAL];
  }

  function shouldYieldToHostIntegrator(win, source = 'standalone') {
    const owner = readHostOwner(win);
    if (source === 'standalone' && typeof owner === 'string' && owner && owner !== 'standalone') {
      return true;
    }
    return false;
  }

  function isWindowHibernated(doc, win, blurredFlag = false) {
    if (blurredFlag) return true;
    if (doc?.hidden) return true;
    if (doc?.documentElement?.getAttribute?.('data-ag-cs-win-blur') === '1') return true;
    if (win && typeof win.document?.hasFocus === 'function' && win.document.hidden) return true;
    return false;
  }

  function markOwnedNoTranslate(el) {
    if (!el || typeof el.setAttribute !== 'function') return el;
    el.setAttribute('data-ag-sg-owned', '1');
    el.setAttribute('data-ag-sag-owned', '1');
    el.setAttribute('data-ag-no-i18n', '1');
    el.setAttribute('translate', 'no');
    el.setAttribute('data-no-translate', 'true');
    el.setAttribute('data-ag-localization-skip', 'true');
    el.setAttribute('data-agy-no-translate', 'true');
    el.setAttribute('data-antigravity-zh-skip', '1');
    return el;
  }

  function readStoredConfig(storage) {
    try {
      const raw = storage?.getItem?.(STORAGE_KEY) || storage?.getItem?.(LEGACY_STORAGE_KEY);
      if (!raw) return null;
      return sanitizeConfig(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  function writeStoredConfig(storage, cfg) {
    if (!storage || typeof storage.setItem !== 'function') return false;
    try {
      const payload = JSON.stringify(sanitizeConfig(cfg));
      storage.setItem(STORAGE_KEY, payload);
      try {
        storage.removeItem?.(LEGACY_STORAGE_KEY);
      } catch {}
      return true;
    } catch {
      return false;
    }
  }

  function clearStoredConfig(storage) {
    if (!storage || typeof storage.removeItem !== 'function') return false;
    try {
      storage.removeItem(STORAGE_KEY);
      storage.removeItem(LEGACY_STORAGE_KEY);
      return true;
    } catch {
      return false;
    }
  }

  function migrateLegacyStorage(storage) {
    const res = { migrated: 0, skipped: 0, failed: 0 };
    if (
      !storage ||
      typeof storage.length !== 'number' ||
      typeof storage.key !== 'function' ||
      typeof storage.getItem !== 'function' ||
      typeof storage.setItem !== 'function' ||
      typeof storage.removeItem !== 'function'
    ) {
      return res;
    }
    const legacyKeys = [];
    try {
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (typeof k === 'string' && k.startsWith(LEGACY_STORAGE_PREFIX)) {
          legacyKeys.push(k);
        }
      }
    } catch {
      return res;
    }

    for (const oldKey of legacyKeys) {
      const newKey = SAG_STORAGE_PREFIX + oldKey.slice(LEGACY_STORAGE_PREFIX.length);
      try {
        const existingNew = storage.getItem(newKey);
        if (existingNew === null || existingNew === undefined) {
          const oldVal = storage.getItem(oldKey);
          if (oldVal !== null && oldVal !== undefined) {
            storage.setItem(newKey, oldVal);
            const verified = storage.getItem(newKey);
            if (verified !== null && verified !== undefined) {
              storage.removeItem(oldKey);
              res.migrated += 1;
            } else {
              res.failed += 1;
            }
          } else {
            storage.removeItem(oldKey);
            res.skipped += 1;
          }
        } else {
          // New key takes precedence; remove obsolete legacy key
          storage.removeItem(oldKey);
          res.skipped += 1;
        }
      } catch {
        res.failed += 1;
      }
    }
    return res;
  }

  function isOwnedNode(node, extraTestId) {
    if (!node) return false;
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el || el.nodeType !== 1) return false;
    if (el.closest) {
      if (el.closest('[data-ag-sg-owned="1"], [data-ag-sag-owned="1"]')) return true;
      if (extraTestId && el.closest(`[data-testid="${extraTestId}"]`)) return true;
    }
    let cur = el;
    while (cur) {
      if (
        cur.getAttribute?.('data-ag-sg-owned') === '1' ||
        cur.getAttribute?.('data-ag-sag-owned') === '1' ||
        (extraTestId && cur.getAttribute?.('data-testid') === extraTestId)
      ) {
        return true;
      }
      cur = cur.parentElement;
    }
    return false;
  }

  function isMutationOwnedOnly(records) {
    if (!Array.isArray(records) || records.length === 0) return true;
    for (let i = 0; i < records.length; i += 1) {
      const r = records[i];
      if (!r) continue;
      if (isOwnedNode(r.target)) continue;
      if (r.type === 'childList') {
        const added = r.addedNodes || [];
        const removed = r.removedNodes || [];
        if (added.length > 0 || removed.length > 0) {
          let allOwned = true;
          for (let j = 0; j < added.length; j += 1) {
            if (!isOwnedNode(added[j])) { allOwned = false; break; }
          }
          if (allOwned) {
            for (let j = 0; j < removed.length; j += 1) {
              if (!isOwnedNode(removed[j])) { allOwned = false; break; }
            }
          }
          if (allOwned) continue;
        }
      }
      return false;
    }
    return true;
  }

  function safeInsertBefore(parent, node, ref) {
    if (!parent || !node) return false;
    try {
      if (ref && ref.parentElement === parent && typeof parent.insertBefore === 'function') {
        parent.insertBefore(node, ref);
        return true;
      }
      if (typeof parent.appendChild === 'function') {
        parent.appendChild(node);
        return true;
      }
    } catch {}
    return false;
  }

  function safeAppendChild(parent, node) {
    if (!parent || !node || typeof parent.appendChild !== 'function') return false;
    try {
      parent.appendChild(node);
      return true;
    } catch {
      return false;
    }
  }

  function safeRemoveNode(node) {
    if (!node) return false;
    try {
      const parent = node.parentElement || node.parentNode;
      if (parent && typeof parent.removeChild === 'function') {
        parent.removeChild(node);
        return true;
      }
      if (typeof node.remove === 'function') {
        node.remove();
        return true;
      }
    } catch {}
    return false;
  }

  function el(doc, tag, cls, txt, attrs, chOrOwned = true) {
    if (!doc?.createElement) return null;
    const isKids = Array.isArray(chOrOwned);
    const node = doc.createElement(tag || 'div');
    if (isKids || chOrOwned !== false) markOwnedNoTranslate(node);
    if (cls) node.className = cls;
    if (txt != null && txt !== '') node.textContent = String(txt);
    if (attrs && typeof attrs === 'object') {
      const ks = Object.keys(attrs);
      for (let i = 0; i < ks.length; i += 1) {
        const k = ks[i];
        const v = attrs[k];
        if (k.startsWith('aria-') && typeof v === 'boolean') {
          node.setAttribute?.(k, v ? 'true' : 'false');
          continue;
        }
        if (v == null || v === false) continue;
        if (k === 'title') node.title = String(v);
        else if (k === 'value') node.value = String(v);
        else if (k === 'type') node.type = String(v);
        else if (k === 'disabled' || k === 'hidden' || k === 'selected') node[k] = true;
        else if (k === 'placeholder') node.placeholder = String(v);
        node.setAttribute?.(k, v === true ? '' : String(v));
      }
    }
    if (isKids && typeof node.appendChild === 'function') {
      for (let i = 0; i < chOrOwned.length; i += 1) {
        if (chOrOwned[i]) node.appendChild(chOrOwned[i]);
      }
    }
    return node;
  }

  function btn(doc, cls, txt, attrs, onClick, stop = false, chOrOwned = true) {
    const node = el(doc, 'button', cls, txt, attrs, chOrOwned);
    if (!node) return null;
    if (!attrs || attrs.type === undefined) node.type = 'button';
    if (typeof onClick === 'function' && typeof node.addEventListener === 'function') {
      node.addEventListener('click', (ev) => {
        if (stop) {
          ev?.preventDefault?.();
          ev?.stopPropagation?.();
        }
        return onClick(ev);
      });
    }
    return node;
  }

  function isVisibleNode(node) {
    if (!node || node.isConnected === false) return false;
    let cur = node;
    while (cur) {
      if (cur.hidden) return false;
      if (typeof cur.getAttribute === 'function' && cur.getAttribute('hidden') !== null) return false;
      if (cur.style && cur.style.display === 'none') return false;
      cur = cur.parentElement;
    }
    return true;
  }

  function getFocusableElements(container, selector = 'button, [href], input, select, textarea, summary, [tabindex]') {
    if (!container || typeof container.querySelectorAll !== 'function') return [];
    const nodes = Array.from(container.querySelectorAll(selector) || []);
    return nodes.filter((node) => {
      if (!node || node.disabled || !isVisibleNode(node)) return false;
      if (node.getAttribute?.('tabindex') === '-1') return false;
      if (node.getAttribute?.('type') === 'file' && node.hidden) return false;
      for (let cur = node.parentElement; cur && cur !== container; cur = cur.parentElement) {
        if (String(cur.tagName || '').toUpperCase() === 'DETAILS' && !cur.open && !node.closest?.('summary')) {
          return false;
        }
      }
      return true;
    });
  }

  function trapDialogTab(doc, container, ev, selector) {
    if (!container || !ev) return false;
    const list = getFocusableElements(container, selector);
    if (!list.length) {
      ev.preventDefault?.();
      return false;
    }
    const act = doc?.activeElement || null;
    const inside = Boolean(act && (container === act || container.contains?.(act)));
    const idx = inside ? list.indexOf(act) : -1;
    const targetIdx = ev.shiftKey
      ? (idx <= 0 ? list.length - 1 : idx - 1)
      : (idx < 0 || idx >= list.length - 1 ? 0 : idx + 1);
    ev.preventDefault?.();
    ev.stopPropagation?.();
    try { list[targetIdx]?.focus?.(); } catch {}
    return true;
  }

  function restoreFocusSafely(doc, targetEl) {
    if (!targetEl || targetEl.isConnected === false) return false;
    if (doc?.body && typeof doc.body.contains === 'function' && !doc.body.contains(targetEl)) {
      if (doc.documentElement && typeof doc.documentElement.contains === 'function' && !doc.documentElement.contains(targetEl)) {
        return false;
      }
    }
    try {
      targetEl.focus?.();
      return true;
    } catch {
      return false;
    }
  }

  function copyText(win, text, onCopyText) {
    const val = String(text ?? '');
    if (typeof onCopyText === 'function') {
      try {
        const res = onCopyText(val);
        if (res && typeof res.then === 'function') return res.then((v) => v !== false, () => false);
        return Promise.resolve(res !== false);
      } catch {
        return Promise.resolve(false);
      }
    }
    const writeFn = win?.navigator?.clipboard?.writeText;
    if (typeof writeFn === 'function') {
      try {
        return Promise.resolve(writeFn.call(win.navigator.clipboard, val)).then(() => true, () => false);
      } catch {
        return Promise.resolve(false);
      }
    }
    return Promise.resolve(false);
  }

  const domMutationBuses = new WeakMap();
  const htmlAttrBuses = new WeakMap();

  function resolveMO(doc, win) {
    return (
      win?.MutationObserver ||
      doc?.defaultView?.MutationObserver ||
      globalRoot?.MutationObserver ||
      (typeof MutationObserver !== 'undefined' ? MutationObserver : null)
    );
  }

  function getDomMutationBus(doc, win) {
    if (!doc || typeof doc !== 'object') {
      return {
        subscribe: () => () => {},
        getDebugState: () => ({ subscriberCount: 0, observing: false, dirtyWhileHibernated: false, configKey: '' }),
      };
    }
    let bus = domMutationBuses.get(doc);
    if (bus) {
      if (win) bus._setWin(win);
      return bus.api;
    }

    let winRef = win || doc.defaultView || globalRoot || null;
    const subscribers = new Map();
    let observer = null;
    let observingTarget = null;
    let observingConfigKey = '';
    let dirtyWhileHibernated = false;
    let resumeBound = false;
    let boundWin = null;

    const flushWake = () => {
      if (subscribers.size === 0 || !dirtyWhileHibernated) return;
      if (isWindowHibernated(doc, winRef)) return;
      dirtyWhileHibernated = false;
      for (const sub of Array.from(subscribers.values())) {
        if (sub.wakeOnResume === false) continue;
        try { sub.handler([], { woken: true }); } catch {}
      }
    };

    const onVis = () => {
      if (doc.hidden) return;
      flushWake();
    };

    const onFocus = () => {
      flushWake();
    };

    const bindResume = () => {
      if (resumeBound) return;
      resumeBound = true;
      boundWin = winRef;
      try { doc.addEventListener?.('visibilitychange', onVis); } catch {}
      try { boundWin?.addEventListener?.('focus', onFocus); } catch {}
    };

    const unbindResume = () => {
      if (!resumeBound) return;
      resumeBound = false;
      try { doc.removeEventListener?.('visibilitychange', onVis); } catch {}
      try { boundWin?.removeEventListener?.('focus', onFocus); } catch {}
      boundWin = null;
    };

    const teardown = () => {
      try { observer?.disconnect?.(); } catch {}
      observer = null;
      observingTarget = null;
      observingConfigKey = '';
      dirtyWhileHibernated = false;
      unbindResume();
    };

    const computeObserveConfig = () => {
      let needAttrs = false;
      let unfiltered = false;
      const filterSet = new Set();
      for (const sub of subscribers.values()) {
        if (!sub.attributes) continue;
        needAttrs = true;
        if (!sub.attributeFilter) {
          unfiltered = true;
        } else {
          for (let i = 0; i < sub.attributeFilter.length; i += 1) {
            filterSet.add(sub.attributeFilter[i]);
          }
        }
      }
      if (!needAttrs) {
        return { key: 'c', opts: { childList: true, subtree: true } };
      }
      if (unfiltered || filterSet.size === 0) {
        return { key: 'a:*', opts: { childList: true, subtree: true, attributes: true } };
      }
      const list = Array.from(filterSet).sort();
      return { key: `a:${list.join(',')}`, opts: { childList: true, subtree: true, attributes: true, attributeFilter: list } };
    };

    const ensureStarted = () => {
      if (subscribers.size === 0) {
        teardown();
        return;
      }
      bindResume();
      const target = doc.body || doc.documentElement;
      if (!target) return;
      const MO = resolveMO(doc, winRef);
      if (typeof MO !== 'function') return;
      const cfg = computeObserveConfig();
      if (observer && observingTarget === target && observingConfigKey === cfg.key) return;
      if (!observer) {
        observer = new MO((records) => {
          if (subscribers.size === 0) return;
          if (isWindowHibernated(doc, winRef)) {
            dirtyWhileHibernated = true;
            return;
          }
          if (isMutationOwnedOnly(records)) return;
          for (const sub of Array.from(subscribers.values())) {
            try { sub.handler(records, { woken: false }); } catch {}
          }
        });
      } else {
        try { observer.disconnect(); } catch {}
      }
      try {
        observer.observe(target, cfg.opts);
        observingTarget = target;
        observingConfigKey = cfg.key;
      } catch {}
    };

    const api = {
      subscribe(id, handler, opts = {}) {
        if (typeof handler !== 'function') return () => {};
        const key = String(id || `sub-${subscribers.size + 1}`);
        const filter =
          Array.isArray(opts?.attributeFilter) && opts.attributeFilter.length > 0
            ? opts.attributeFilter.map(String).filter(Boolean)
            : null;
        const entry = {
          id: key,
          handler,
          attributes: Boolean(opts?.attributes),
          attributeFilter: filter,
          wakeOnResume: opts?.wakeOnResume !== false,
        };
        subscribers.set(key, entry);
        ensureStarted();
        let active = true;
        return () => {
          if (!active) return;
          active = false;
          if (subscribers.get(key) === entry) {
            subscribers.delete(key);
            if (subscribers.size === 0) teardown();
            else ensureStarted();
          }
        };
      },
      getDebugState: () => ({
        subscriberCount: subscribers.size,
        observing: Boolean(observer),
        dirtyWhileHibernated,
        configKey: observingConfigKey,
      }),
    };

    bus = {
      api,
      _setWin(nextWin) {
        if (!nextWin || nextWin === winRef) return;
        const wasBound = resumeBound;
        if (wasBound) unbindResume();
        winRef = nextWin;
        if (wasBound && subscribers.size > 0) bindResume();
      },
    };
    domMutationBuses.set(doc, bus);
    return api;
  }

  function getHtmlAttrBus(doc, win) {
    if (!doc || typeof doc !== 'object') {
      return {
        subscribe: () => () => {},
        getDebugState: () => ({ subscriberCount: 0, observing: false, pendingAttrCount: 0, configKey: '' }),
      };
    }
    let bus = htmlAttrBuses.get(doc);
    if (bus) {
      if (win) bus._setWin(win);
      return bus.api;
    }

    let winRef = win || doc.defaultView || globalRoot || null;
    const subscribers = new Map();
    const pendingAttrs = new Set();
    let observer = null;
    let observingConfigKey = '';
    let resumeBound = false;
    let boundWin = null;

    const dispatchAttrs = (attrSet, woken) => {
      const wildcard = attrSet.has('*');
      for (const sub of Array.from(subscribers.values())) {
        if (woken && sub.wakeOnResume === false) continue;
        let matched;
        if (!sub.filterSet) {
          matched = new Set(attrSet);
        } else if (wildcard) {
          matched = new Set(sub.filterSet);
        } else {
          matched = new Set();
          for (const a of attrSet) {
            if (sub.filterSet.has(a)) matched.add(a);
          }
        }
        if (matched.size === 0) continue;
        try { sub.handler(matched, { woken }); } catch {}
      }
    };

    const flushWake = () => {
      if (subscribers.size === 0 || pendingAttrs.size === 0) return;
      if (isWindowHibernated(doc, winRef)) return;
      const toReplay = new Set(pendingAttrs);
      pendingAttrs.clear();
      dispatchAttrs(toReplay, true);
    };

    const onVis = () => {
      if (doc.hidden) return;
      flushWake();
    };

    const onFocus = () => {
      flushWake();
    };

    const bindResume = () => {
      if (resumeBound) return;
      resumeBound = true;
      boundWin = winRef;
      try { doc.addEventListener?.('visibilitychange', onVis); } catch {}
      try { boundWin?.addEventListener?.('focus', onFocus); } catch {}
    };

    const unbindResume = () => {
      if (!resumeBound) return;
      resumeBound = false;
      try { doc.removeEventListener?.('visibilitychange', onVis); } catch {}
      try { boundWin?.removeEventListener?.('focus', onFocus); } catch {}
      boundWin = null;
    };

    const teardown = () => {
      try { observer?.disconnect?.(); } catch {}
      observer = null;
      observingConfigKey = '';
      pendingAttrs.clear();
      unbindResume();
    };

    const computeObserveConfig = () => {
      let unfiltered = false;
      const filterSet = new Set();
      for (const sub of subscribers.values()) {
        if (!sub.filterSet) {
          unfiltered = true;
        } else {
          for (const a of sub.filterSet) filterSet.add(a);
        }
      }
      if (unfiltered || filterSet.size === 0) {
        return { key: '*', opts: { attributes: true } };
      }
      const list = Array.from(filterSet).sort();
      return { key: list.join(','), opts: { attributes: true, attributeFilter: list } };
    };

    const ensureStarted = () => {
      if (subscribers.size === 0) {
        teardown();
        return;
      }
      bindResume();
      const target = doc.documentElement;
      if (!target) return;
      const MO = resolveMO(doc, winRef);
      if (typeof MO !== 'function') return;
      const cfg = computeObserveConfig();
      if (observer && observingConfigKey === cfg.key) return;
      if (!observer) {
        observer = new MO((records) => {
          if (subscribers.size === 0) return;
          const changedAttrs = new Set();
          if (Array.isArray(records) && records.length > 0) {
            for (let i = 0; i < records.length; i += 1) {
              const name = records[i]?.attributeName;
              if (name) changedAttrs.add(String(name));
            }
          }
          if (changedAttrs.size === 0) changedAttrs.add('*');
          if (isWindowHibernated(doc, winRef)) {
            for (const a of changedAttrs) pendingAttrs.add(a);
            return;
          }
          if (pendingAttrs.size > 0) {
            for (const a of pendingAttrs) changedAttrs.add(a);
            pendingAttrs.clear();
          }
          dispatchAttrs(changedAttrs, false);
        });
      } else {
        try { observer.disconnect(); } catch {}
      }
      try {
        observer.observe(target, cfg.opts);
        observingConfigKey = cfg.key;
      } catch {}
    };

    const api = {
      subscribe(id, handler, opts = {}) {
        if (typeof handler !== 'function') return () => {};
        const key = String(id || `attr-${subscribers.size + 1}`);
        const filterList =
          Array.isArray(opts?.attributeFilter) && opts.attributeFilter.length > 0
            ? opts.attributeFilter.map(String).filter(Boolean)
            : null;
        const entry = {
          id: key,
          handler,
          filterSet: filterList ? new Set(filterList) : null,
          wakeOnResume: opts?.wakeOnResume !== false,
        };
        subscribers.set(key, entry);
        ensureStarted();
        let active = true;
        return () => {
          if (!active) return;
          active = false;
          if (subscribers.get(key) === entry) {
            subscribers.delete(key);
            if (subscribers.size === 0) teardown();
            else ensureStarted();
          }
        };
      },
      getDebugState: () => ({
        subscriberCount: subscribers.size,
        observing: Boolean(observer),
        pendingAttrCount: pendingAttrs.size,
        configKey: observingConfigKey,
      }),
    };

    bus = {
      api,
      _setWin(nextWin) {
        if (!nextWin || nextWin === winRef) return;
        const wasBound = resumeBound;
        if (wasBound) unbindResume();
        winRef = nextWin;
        if (wasBound && subscribers.size > 0) bindResume();
      },
    };
    htmlAttrBuses.set(doc, bus);
    return api;
  }

  const composing = new WeakSet();
  function watchComposition(doc) {
    let editor = null;
    const end = () => { if (editor) composing.delete(editor); editor = null; };
    const start = (event) => { end(); editor = event.target; if (editor) composing.add(editor); };
    doc?.addEventListener?.('compositionstart', start, true);
    doc?.addEventListener?.('compositionend', end, true);
    return () => {
      doc?.removeEventListener?.('compositionstart', start, true);
      doc?.removeEventListener?.('compositionend', end, true);
      end();
    };
  }
  const isComposing = (editor) => composing.has(editor);

  // Reference-counted <style> manager per document so destroying one module never strips styles for live siblings
  const styleRegistryByDoc = new WeakMap();
  const STYLE_MANAGED_ATTR = 'data-ag-sag-style-managed';
  function acquireStyleSheet(doc, styleId, cssText) {
    if (!doc || !styleId || typeof doc.createElement !== 'function') return () => {};
    let map = styleRegistryByDoc.get(doc);
    if (!map) {
      map = new Map();
      styleRegistryByDoc.set(doc, map);
    }
    let rec = map.get(styleId);
    if (!rec) {
      rec = { tokens: new Set(), el: null, owned: false };
      map.set(styleId, rec);
    }
    const token = Symbol(styleId);
    rec.tokens.add(token);

    let el = rec.el && rec.el.isConnected !== false ? rec.el : null;
    let blockedByExternal = false;
    if (!el) {
      const existing = doc.getElementById?.(styleId) || null;
      if (existing && existing.isConnected !== false) {
        if (existing.getAttribute?.(STYLE_MANAGED_ATTR) === '1' || isOwnedNode(existing)) {
          el = existing;
          rec.owned = true;
        } else {
          // Respect unmanaged external stylesheet sharing the same ID: never overwrite or remove it
          rec.el = null;
          rec.owned = false;
          blockedByExternal = true;
        }
      } else {
        el = markOwnedNoTranslate(doc.createElement('style'));
        el.setAttribute?.(STYLE_MANAGED_ATTR, '1');
        el.id = styleId;
        el.textContent = String(cssText || '');
        (doc.head || doc.documentElement || doc.body)?.appendChild?.(el);
        rec.owned = true;
      }
    }
    if (!blockedByExternal && el && rec.owned) {
      if (typeof cssText === 'string' && el.textContent !== cssText) {
        el.textContent = cssText;
      }
      rec.el = el;
    }

    let released = false;
    return () => {
      if (released) return;
      released = true;
      rec.tokens.delete(token);
      if (rec.tokens.size === 0) {
        if (rec.owned && rec.el) {
          const cur = doc.getElementById?.(styleId) || rec.el;
          if (cur === rec.el && (cur.getAttribute?.(STYLE_MANAGED_ATTR) === '1' || isOwnedNode(cur))) {
            safeRemoveNode(cur);
          } else if (rec.el.isConnected !== false && (rec.el.getAttribute?.(STYLE_MANAGED_ATTR) === '1' || isOwnedNode(rec.el))) {
            safeRemoveNode(rec.el);
          }
        }
        rec.el = null;
        rec.owned = false;
        map.delete(styleId);
      }
    };
  }

  function hasActiveStyleSheet(doc, styleId) {
    if (!doc || !styleId) return false;
    const rec = styleRegistryByDoc.get(doc)?.get(styleId);
    return Boolean(rec && rec.tokens.size > 0);
  }

  function ensureCoreStyle(doc, styles, state) {
    if (!doc || !styles || !state) return;
    if (state.releaseStyle) {
      if (!doc.getElementById || doc.getElementById(styles.STYLE_ID)) return;
      try { state.releaseStyle(); } catch {}
      state.releaseStyle = null;
    }
    state.releaseStyle = acquireStyleSheet(doc, styles.STYLE_ID, styles.CORE_CSS);
  }

  function releaseCoreStyle(state) {
    if (!state) return;
    if (state.releaseStyle) {
      try { state.releaseStyle(); } catch {}
      state.releaseStyle = null;
    }
    if (state.createdStyleEl) {
      safeRemoveNode(state.createdStyleEl);
      state.createdStyleEl = null;
    }
  }

  function isEditableEl(el) {
    if (!el) return false;
    const tag = String(el.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (el.getAttribute?.('contenteditable') === 'true') return true;
    return Boolean(el.closest?.('[contenteditable="true"], [data-lexical-editor="true"]'));
  }

  function getSafeStorage(options, win, kind = 'localStorage') {
    if (options && options.storage !== undefined) return options.storage;
    if (!win) return null;
    try {
      return win[kind] || null;
    } catch {
      return null;
    }
  }

  function writeComposerTextSafely(doc, win, ed, text, { replace = true } = {}) {
    if (!ed || isComposing(ed)) return false;
    try {
      ed.focus?.();
      const tag = String(ed.tagName || '').toUpperCase();
      if (tag === 'TEXTAREA' || tag === 'INPUT') {
        ed.value = replace ? text : String(ed.value || '') + text;
        try { ed.setSelectionRange?.(ed.value.length, ed.value.length); } catch {}
        ed.dispatchEvent?.(new (win?.Event || Event)('input', { bubbles: true }));
        return true;
      }
      const isLexical =
        ed?.getAttribute?.('data-lexical-editor') === 'true' ||
        Boolean(ed?.closest?.('[data-lexical-editor="true"]'));
      {
        let selected = false;
        if (typeof win?.getSelection === 'function' && typeof doc?.createRange === 'function') {
          try {
            const range = doc.createRange();
            range.selectNodeContents(ed);
            if (!replace) range.collapse(false);
            const sel = win.getSelection();
            if (!sel) return false;
            sel?.removeAllRanges?.();
            sel?.addRange?.(range);
            selected = true;
          } catch {}
        }
        if (!selected && isLexical && String(ed.textContent || '').trim()) return false;
      }
      const InputEv = win?.InputEvent || (typeof InputEvent === 'function' ? InputEvent : null);
      if (text === '') {
        let deleted = false;
        if (typeof doc?.execCommand === 'function') {
          try { deleted = Boolean(doc.execCommand('delete', false)); } catch {}
        }
        if (isLexical) {
          if (deleted || !String(ed.textContent || '').replace(/\u200B/g, '').trim()) {
            return true;
          }
          if (InputEv) {
            try {
              const ev = new InputEv('beforeinput', { bubbles: true, cancelable: true, inputType: 'deleteContentBackward' });
              const notCanceled = ed.dispatchEvent?.(ev);
              if (notCanceled === false) return true;
              ed.dispatchEvent?.(new InputEv('input', { bubbles: true, inputType: 'deleteContentBackward' }));
            } catch {}
          }
          return !String(ed.textContent || '').replace(/\u200B/g, '').trim();
        }
        if (String(ed.textContent || '').replace(/\u200B/g, '').trim()) {
          ed.textContent = '';
          ed.dispatchEvent?.(new (win?.Event || Event)('input', { bubbles: true }));
        }
        return true;
      }
      if (typeof doc?.execCommand === 'function' && doc.execCommand('insertText', false, text)) {
        return true;
      }
      if (isLexical) {
        if (InputEv) {
          try {
            const ev = new InputEv('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText', data: text });
            const notCanceled = ed.dispatchEvent?.(ev);
            if (notCanceled === false) return true;
          } catch {}
        }
        return false;
      }
      ed.textContent = replace ? text : String(ed.textContent || '') + text;
      ed.dispatchEvent?.(new (win?.Event || Event)('input', { bubbles: true }));
      return true;
    } catch {
      return false;
    }
  }

  return {
    OWNER_GLOBAL,
    LEGACY_OWNER_GLOBAL,
    INSTANCE_GLOBAL,
    LEGACY_INSTANCE_GLOBAL,
    SAG_INSTANCE_GLOBAL,
    STORAGE_KEY,
    LEGACY_STORAGE_KEY,
    SAG_STORAGE_KEY,
    LEGACY_STORAGE_PREFIX,
    SAG_STORAGE_PREFIX,
    CUSTOM_PACKS_STORAGE_KEY,
    ALLOWED_HOST_LOCALES,
    ALLOWED_CONFLICT_POLICIES,
    ALLOWED_AUTO_ACCEPT_POLICIES,
    ALLOWED_THEME_PRESETS,
    ALLOWED_THEME_DENSITIES,
    ALLOWED_THEME_ACCENTS,
    ALLOWED_THEME_CORNERS,
    ALLOWED_THEME_SURFACES,
    ALLOWED_THEME_CODE_FONTS,
    ALLOWED_THEME_CHAT_FONTS,
    ALLOWED_THEME_AMBIENT_GLOWS,
    ALLOWED_THOUGHT_STYLES,
    MODULE_CATALOG,
    MODULE_GROUPS,
    MODULE_META,
    PRESETS,
    DEFAULT_CONFIG,
    hasCustomAppearanceLock,
    isAppearancePresetException,
    resolvePresetPatch,
    sanitizeConfig,
    inspectConfigPatch,
    hasUnsafeCustomRegex,
    analyzeCustomAllowPattern,
    compileCustomAllowPattern,
    validateCustomAllowPattern,
    validateCustomAllowPatternList,
    evaluateLiveApprovalTransition,
    readHostOwner,
    shouldYieldToHostIntegrator,
    isWindowHibernated,
    markOwnedNoTranslate,
    isOwnedNode,
    isMutationOwnedOnly,
    safeInsertBefore,
    safeAppendChild,
    safeRemoveNode,
    el,
    btn,
    isVisibleNode,
    getFocusableElements,
    trapDialogTab,
    restoreFocusSafely,
    copyText,
    getDomMutationBus,
    getHtmlAttrBus,
    writeComposerTextSafely,
    watchComposition,
    isComposing,
    acquireStyleSheet,
    ensureCoreStyle,
    releaseCoreStyle,
    hasActiveStyleSheet,
    isEditableEl,
    getSafeStorage,
    readStoredConfig,
    writeStoredConfig,
    clearStoredConfig,
    migrateLegacyStorage,
  };
});
