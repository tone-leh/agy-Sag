// agy-Sag — Universal Control Center Hub & Settings Drawer (Native Settings + Prism Modules + Global Drawer, UMD)
// Single-Source-of-Truth IA:
//   - 6 mutually exclusive tabs: overview | ui | conversation | guard | nov | advanced
//   - Module master switches live strictly in "overview" (zero duplicate switches)
//   - Parameters live strictly in their layer tab; advanced controls fold inside <details>
//   - Same renderHub() powers native Settings, Prism embed, and Ctrl/Cmd+Alt+, Drawer
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSgPrismBridge = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function (globalRoot) {
  'use strict';

  const PRISM_SETTINGS_SEC_ID = 'ag-cs-settings-sec';
  const PRISM_MODULES_GROUP_SEL = '[data-ag-cs-group="modules"]';
  const EMBED_SECTION_TESTID = 'ag-sg-prism-settings-section';
  const NATIVE_SECTION_TESTID = 'ag-sg-native-settings-section';
  const DRAWER_BACKDROP_TESTID = 'ag-sag-drawer-backdrop';
  const DRAWER_TESTID = 'ag-sag-settings-drawer';
  const THRESHOLD_PRESETS = ['off', 75, 80, 85, 90];
  const STALL_PRESETS = ['off', 60, 180, 300, 600];
  const SUBTAB_IDS = ['overview', 'ui', 'conversation', 'guard', 'advanced'];
  const LEGACY_TAB_MAP = {
    all: 'overview',
    flow: 'conversation',
    auto: 'guard',
    nov: 'advanced',
  };
  const SETTINGS_APPEARANCE_TITLES = new Set([
    'Appearance',
    '外观',
    '外觀',
    '外観',
    '외관',
    '모양',
    'Apariencia',
    'Apparence',
    'Darstellung',
    'Erscheinungsbild',
    'Внешний вид',
    'Aparência',
  ]);

  function resolveDep(globalKey, relPath) {
    if (globalRoot && globalRoot[globalKey]) return globalRoot[globalKey];
    if (typeof require === 'function') return require(relPath);
    return null;
  }

  function detectPrismEnvironment(doc, win) {
    const html = doc?.documentElement || null;
    const styleAttr = html?.hasAttribute?.('data-ag-cs-style') || false;
    const settingsEl = doc?.getElementById?.(PRISM_SETTINGS_SEC_ID) || null;
    const modulesGroup = settingsEl?.querySelector?.(PRISM_MODULES_GROUP_SEL) || null;
    const metricsBridgePresent = Boolean(win?.__agPrismMetricsBridge && typeof win.__agPrismMetricsBridge.getMetrics === 'function');
    const pulseHostPresent = Boolean(win?.agPulseHost && typeof win.agPulseHost.getMetrics === 'function');
    const pulseBarPresent = Boolean(doc?.querySelector?.('#ag-prism-pulse-bar, [data-ag-prism-pulse-bar="true"]'));
    const outlinePopoverPresent = Boolean(doc?.querySelector?.('.ag-cs-nav-outline-popover'));
    const lang = html?.getAttribute?.('data-ag-cs-lang') || settingsEl?.getAttribute?.('data-ag-cs-lang') || '';
    const theme = html?.getAttribute?.('data-ag-cs-theme') || '';

    let versionHint = '';
    try {
      const aboutTxt = settingsEl?.querySelector?.('[data-ag-cs-about="1"]')?.textContent || '';
      const m = aboutTxt.match(/Obsidian\s+Prism\s+v([0-9]+\.[0-9]+\.[0-9]+(?:-(?:beta|alpha|rc)\.[0-9]+)?)/i);
      if (m && m[1]) versionHint = m[1];
    } catch {}

    const active = Boolean(styleAttr || settingsEl || metricsBridgePresent || pulseBarPresent);
    return {
      active,
      versionHint,
      settingsPanelMounted: Boolean(settingsEl),
      modulesGroupFound: Boolean(modulesGroup),
      metricsBridgePresent,
      pulseHostPresent,
      pulseBarPresent,
      outlinePopoverPresent,
      lang,
      theme,
    };
  }

  function findNativeSettingsAnchor(doc) {
    if (!doc || typeof doc.querySelectorAll !== 'function') return null;
    let panel = null;
    const headings = Array.from(doc.querySelectorAll('[role="dialog"] h2') || []);
    for (const h2 of headings) {
      if (SETTINGS_APPEARANCE_TITLES.has(String(h2.textContent || '').trim())) {
        panel = h2.closest?.('div.p-6') || h2.parentElement?.parentElement || null;
        if (panel) break;
      }
    }
    if (!panel) {
      for (const h2 of headings) {
        const dlg = h2.closest?.('[role="dialog"]');
        const aria = String(dlg?.getAttribute?.('aria-label') || '');
        if (/settings|设置|設定|설정|ajustes|paramètres|einstellungen|настройки|configurações/i.test(aria)) {
          const candidate = h2.closest?.('div.p-6') || h2.parentElement?.parentElement || null;
          if (candidate && candidate.id !== PRISM_SETTINGS_SEC_ID) {
            panel = candidate;
            break;
          }
        }
      }
    }
    if (!panel || typeof panel.querySelectorAll !== 'function') return null;
    const sections = Array.from(panel.querySelectorAll('div.space-y-2') || []).filter(
      (s) =>
        s.getAttribute?.('data-ag-sg-owned') !== '1' &&
        !String(s.id || '').startsWith('ag-cs-') &&
        !(s.parentElement && s.parentElement.closest?.('div.space-y-2'))
    );
    const anchor = sections[sections.length - 1] || null;
    if (!anchor || !anchor.parentElement) return null;
    return { panel, anchor, parent: anchor.parentElement };
  }

  // tab, label key, setting ID, and historical search terms
  const SETTINGS_INDEX = [
    'ui hostI18nLabel hostI18n locale language',
    'ui themeAutoPairLabel themeAutoPair autoPair',
    'ui themeLookLabel look preset obsidian matcha phantom doodle pixel aurora',
    'ui themeLabel theme skin palette obsidian warm midnight nord oled tokyo catppuccin crystal paper matcha phantom doodle pixel aurora 主题皮肤 配色',
    'ui themeAccentLabel themeAccent accent cobalt iris amber emerald rose mono',
    'ui themeSurfaceLabel themeSurface smoked paper glass themeCorners sharp balanced soft pill themeDensity',
    'ui themeFontMotionLabel themeCodeFont jetbrains cascadia fira sfmono sarasa ligatures streamFade smoothCaret ambientGlow',
    'ui themeSubChatFont themeChatFont system pingfang noto serif',
    'ui themeCjk themeCjkFont cjk',
    'ui themeConflictPolicyLabel themeConflictPolicy yield takeover',
    'ui themeCompactSidebarLabel themeCompactSidebar',
    'ui themeWideReadableLabel themeWideReadable',
    'ui themeCustomCssLabel themeCustomCss',
    'conversation uiReadingCollapseLabel readingNav readingCollapseLines fold code',
    'ui customPackLabel customPack import export 词库 译词',
    'ui customPackCollectBtn collectMissing 未翻译 待译',
    'ui themeReduceMotion reduceMotion 减少动画',
    'conversation thoughtEngineLabel thoughtTranslate engine mt openai anthropic gemini ollama',
    'conversation thoughtTriggerWhenLabel thoughtTrigger thoughtTriggerAuto thoughtTriggerManual',
    'conversation thoughtViewModeLabel thoughtViewMode bilingual thoughtViewBilingual thoughtViewTranslated',
    'conversation thoughtTitlesToggle thoughtTranslateTitles thoughtTitlesDesc',
    'conversation translationLanguage thoughtTargetLang 译文语言',
    'conversation thoughtToolsLabel thoughtTools apikey model baseUrl 服务地址 模型 密钥',
    'conversation thoughtStyleLabel thoughtStylePreset technical concise prompt',
    'conversation cfgThreshold compactThreshold percent 阈值',
    'conversation cfgMode compactTriggerMode silent confirm',
    'conversation cfgFocus compactFocusPreset customCompactFocus',
    'conversation convBookmarksLabel outlineBookmarks vault',
    'conversation convQueueLabel promptQueue',
    'conversation cfgModDraftGuard draftGuard',
    'conversation modPromptLibrary promptLibrary pl snippet template slash import export 提示词 词库',
    'conversation convExportChatLabel precompactExport export markdown chat archive download',
    'guard cfgStall sessionWatchdog stallThresholdSeconds',
    'guard cfgRadarNotify sessionRadar radarNotifyMode',
    'guard guardAudioLabel radarAudioMode radarQuietHours chime tts audio quiet hours',
    'guard autoAcceptLabel safeAutoAccept autoAcceptPolicy dryRun',
    'guard guardAutoAcceptCustomLabel autoAcceptCustomPatterns',
    'guard approvalHistory approvalHistory 确认记录',
    'guard quotaLabel quotaPulse 5h 7d',
    'guard guardQuota5hLabel quotaSoftTurns5h',
    'guard guardQuota7dLabel quotaSoftTurns7d',
    'advanced advExportLabel export config json',
    'advanced advImportLabel import config json',
    'advanced advResetLabel reset default',
    'advanced advDiagLabel diagnostics debug 诊断',
    'advanced advStorageLabel storage doctor audit backup wal sqlite brain disk 备份',
    'advanced companionPlugin nov agy-nov 配套插件 安装',
    'advanced scSheetTitle shortcuts 快捷键',
  ].map((row) => row.split(' '));

  function normalizeSubTab(rawTab) {
    const t = String(rawTab || '').trim();
    if (SUBTAB_IDS.includes(t)) return t;
    if (Object.prototype.hasOwnProperty.call(LEGACY_TAB_MAP, t)) return LEGACY_TAB_MAP[t];
    return 'overview';
  }

  function createPrismBridgeController(options = {}) {
    const win = options.win || globalRoot;
    const doc = options.doc || win?.document || null;
    const coexist = options.coexist || resolveDep('__agSgCoexist', './coexist.js');
    const uiEl = (tag, cls, txt, attrs, chOrOwned = true) => {
      if (coexist?.el) return coexist.el(doc, tag, cls, txt, attrs, chOrOwned);
      const isKids = Array.isArray(chOrOwned);
      const n = doc.createElement(tag || 'div');
      if ((isKids || chOrOwned !== false) && coexist?.markOwnedNoTranslate) coexist.markOwnedNoTranslate(n);
      if (cls) n.className = cls;
      if (txt != null && txt !== '') n.textContent = String(txt);
      if (attrs && typeof attrs === 'object') {
        for (const k of Object.keys(attrs)) {
          const v = attrs[k];
          if (v == null || v === false) continue;
          if (k === 'title') n.title = String(v);
          else if (k === 'value') n.value = String(v);
          else if (k === 'type') n.type = String(v);
          else if (k === 'disabled' || k === 'hidden' || k === 'selected') n[k] = true;
          else if (k === 'placeholder') n.placeholder = String(v);
          n.setAttribute?.(k, v === true ? '' : String(v));
        }
      }
      if (isKids && typeof n.appendChild === 'function') {
        for (let i = 0; i < chOrOwned.length; i += 1) if (chOrOwned[i]) n.appendChild(chOrOwned[i]);
      }
      return n;
    };
    const uiBtn = (cls, txt, attrs, onClick, stop = false, chOrOwned = true) => {
      if (coexist?.btn) return coexist.btn(doc, cls, txt, attrs, onClick, stop, chOrOwned);
      const n = uiEl('button', cls, txt, attrs, chOrOwned);
      if (!attrs || attrs.type === undefined) n.type = 'button';
      if (typeof onClick === 'function') {
        n.addEventListener?.('click', (ev) => {
          if (stop) {
            ev?.preventDefault?.();
            ev?.stopPropagation?.();
          }
          return onClick(ev);
        });
      }
      return n;
    };
    const i18n = options.i18n || resolveDep('__agSgI18n', './i18n.js');
    const styles = options.styles || resolveDep('__agSgStyles', './styles.js');
    const novSynergyMod = options.novSynergyMod || resolveDep('__agSagNovSynergy', './nov-synergy.js');
    const novSynergy = options.novSynergy || null;
    const uiStorage =
      options.storage ||
      (typeof coexist?.getSafeStorage === 'function'
        ? coexist.getSafeStorage(null, win)
        : (() => { try { return win?.localStorage || null; } catch { return null; } })()) ||
      null;

    const SUBTAB_STORAGE_KEY = 'agSag.ui.activeSubTab.v1';
    const EXPANDED_STORAGE_KEY = 'agSag.ui.panelExpanded.v1';

    function readUiState(key, fallback) {
      try {
        const val = uiStorage?.getItem?.(key);
        return val !== null && val !== undefined ? val : fallback;
      } catch {
        return fallback;
      }
    }

    function writeUiState(key, val) {
      try {
        uiStorage?.setItem?.(key, String(val));
      } catch {}
    }

    let destroyed = false;
    let mountedEl = null;
    let mountedMode = 'none'; // 'none' | 'prism' | 'native'
    let drawerBackdropEl = null;
    let drawerEl = null;
    let drawerBodyEl = null;
    let drawerOpen = false;
    let shortcutSheetEl = null;
    let shortcutSheetOpen = false;
    let settingsNavEl = null;
    const styleState = {};
    let drawerReturnFocus = null;
    let shortcutReturnFocus = null;
    let deferredHubRefresh = false;
    let domObserver = null;
    let domBusUnsub = null;
    let domDebounceTimer = null;
    let flashTimer = null;
    let flashTargetEl = null;
    let htmlObserver = null;
    let htmlBusUnsub = null;
    let htmlRaf = 0;
    let htmlSyncInFlight = false;
    let htmlSyncQueued = false;
    let keydownCleanup = null;
    let compositionCleanup = null;
    let imeComposing = false;
    let lastLang = '';
    let lastTheme = '';
    let applyingTheme = false;
    const themePreviews = new WeakMap();
    const themeSignature = () => ['data-ag-sag-theme-resolved', 'data-ag-sag-theme-colors', 'data-ag-cs-theme', 'data-ag-cs-style']
      .map((key) => doc?.documentElement?.getAttribute?.(key)).join('|');
    const refreshThemePreviews = () => {
      for (const root of [mountedEl, drawerBodyEl]) themePreviews.get(root)?.();
    };

    const savedRawTab = String(readUiState(SUBTAB_STORAGE_KEY, 'overview') || '').trim();
    let activeSubTab = normalizeSubTab(savedRawTab);
    if (savedRawTab && savedRawTab !== activeSubTab && Object.prototype.hasOwnProperty.call(LEGACY_TAB_MAP, savedRawTab)) {
      writeUiState(SUBTAB_STORAGE_KEY, activeSubTab);
    }

    const openDetails = new Set(savedRawTab === 'nov' ? ['nov'] : []);
    const savedExpanded = readUiState(EXPANDED_STORAGE_KEY, '1');
    let panelExpanded = savedExpanded !== '0';

    // Ephemeral UI draft states shared across modular Settings tab renderers (preserved across re-renders)
    let searchQuery = '';
    const uiState = {
      novAutoRefreshInFlight: false,
      novAutoRefreshAttempted: false,
      customPackEditorOpen: false,
      customPackDraftText: '',
      customPackStatusText: '',
      customPackStatusTone: 'info',
      customCssDraftText: null,
      customCssStatusText: '',
      customCssStatusTone: 'info',
      customPatternsDraftText: null,
      customPatternsStatusText: '',
      cfgImportDraftText: '',
      cfgStatusText: '',
      cfgStatusTone: 'info',
      plDetailsOpen: false,
      plImportDraftText: '',
      plStatusText: '',
      plStatusTone: 'info',
      resetConfirmPending: false,
      diagCopiedFeedback: false,
      storageAuditState: null, // { status: 'idle'|'loading'|'ok'|'offline'|'error', data, message }
      storageCmdCopied: false,
    };

    const tabOverviewMod = resolveDep('__agSagSettingsTabOverview', './settings/tab-overview.js');
    const tabUiMod = resolveDep('__agSagSettingsTabUi', './settings/tab-ui.js');
    const tabConversationMod = resolveDep('__agSagSettingsTabConversation', './settings/tab-conversation.js');
    const tabGuardMod = resolveDep('__agSagSettingsTabGuard', './settings/tab-guard.js');
    const tabNovMod = resolveDep('__agSagSettingsTabNov', './settings/tab-nov.js');
    const tabAdvancedMod = resolveDep('__agSagSettingsTabAdvanced', './settings/tab-advanced.js');

    function formatStorageBytes(bytes) {
      const n = Number(bytes);
      if (!Number.isFinite(n) || n <= 0) return '0 B';
      const units = ['B', 'KiB', 'MiB', 'GiB'];
      let idx = 0;
      let val = n;
      while (val >= 1024 && idx < units.length - 1) {
        val /= 1024;
        idx += 1;
      }
      return idx === 0 ? `${Math.round(val)} B` : `${val.toFixed(val >= 100 ? 0 : 1)} ${units[idx]}`;
    }

    function copyTextSafe(text) {
      if (typeof coexist?.copyText === 'function') {
        return coexist.copyText(win, text, options.onCopyText);
      }
      const val = String(text ?? '');
      if (typeof options.onCopyText === 'function') {
        try {
          const r = options.onCopyText(val);
          return r && typeof r.then === 'function' ? r.then((v) => v !== false, () => false) : Promise.resolve(r !== false);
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

    function downloadJsonPayload(filename, dataObj) {
      const jsonText = JSON.stringify(dataObj, null, 2);
      void copyTextSafe(jsonText);
      const BlobCtor = win?.Blob || (typeof Blob !== 'undefined' ? Blob : null);
      const UrlApi = win?.URL || (typeof URL !== 'undefined' ? URL : null);
      if (BlobCtor && UrlApi && typeof UrlApi.createObjectURL === 'function' && doc?.createElement) {
        let objectUrl = '';
        let a = null;
        try {
          const blob = new BlobCtor([jsonText], { type: 'application/json;charset=utf-8' });
          objectUrl = UrlApi.createObjectURL(blob);
          a = coexist.markOwnedNoTranslate(doc.createElement('a'));
          a.href = objectUrl;
          a.download = filename;
          a.setAttribute?.('download', filename);
          if (a.style) a.style.display = 'none';
          (doc.body || doc.documentElement)?.appendChild?.(a);
          a.click?.();
          const t = setTimeout(() => {
            try { UrlApi.revokeObjectURL?.(objectUrl); } catch {}
          }, 1000);
          t?.unref?.();
        } catch {
          if (objectUrl) {
            try { UrlApi.revokeObjectURL?.(objectUrl); } catch {}
          }
        } finally {
          safeRemove(a);
        }
      }
      return jsonText;
    }

    const getConfig = () => (typeof options.getConfig === 'function' ? options.getConfig() : coexist.DEFAULT_CONFIG);
    const updateConfig = (patch) => {
      if (typeof options.onUpdateConfig === 'function') return options.onUpdateConfig(patch);
      return getConfig();
    };
    const getLang = () => (typeof options.getLang === 'function' ? i18n.normalizeLang(options.getLang()) : i18n.detectLang(doc, win));
    const S = () => i18n.getStrings(getLang());
    const safeRemove = (node) => {
      if (typeof coexist?.safeRemoveNode === 'function') return coexist.safeRemoveNode(node);
      try { node?.remove?.(); return true; } catch { return false; }
    };

    function ensureStyle() {
      if (typeof coexist?.ensureCoreStyle === 'function') {
        coexist.ensureCoreStyle(doc, styles, styleState);
        return;
      }
      if (!doc || !styles) return;
      const existing = doc.getElementById?.(styles.STYLE_ID);
      if (existing) return;
      const el = doc.createElement('style');
      el.id = styles.STYLE_ID;
      el.textContent = styles.CORE_CSS;
      coexist.markOwnedNoTranslate(el);
      (doc.head || doc.documentElement || doc.body)?.appendChild?.(el);
      styleState.createdStyleEl = el;
    }

    function createHexBadgeSvg(letter, size = 15, testId = '') {
      const mkSvg = (tag) =>
        typeof doc.createElementNS === 'function' ? doc.createElementNS('http://www.w3.org/2000/svg', tag) : doc.createElement(tag);
      const svg = mkSvg('svg');
      svg.setAttribute('class', 'ag-sag-hex-icon');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('width', String(size));
      svg.setAttribute('height', String(size));
      svg.setAttribute('aria-hidden', 'true');
      if (testId) svg.setAttribute('data-testid', testId);

      const poly = mkSvg('polygon');
      poly.setAttribute('points', '12,2 21,7 21,17 12,22 3,17 3,7');
      poly.setAttribute('fill', 'var(--primary,#3265c8)');
      svg.appendChild(poly);

      const txt = mkSvg('text');
      txt.setAttribute('x', '12');
      txt.setAttribute('y', '16');
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('fill', '#ffffff');
      txt.setAttribute('font-size', '12');
      txt.setAttribute('font-weight', '800');
      txt.setAttribute('font-family', 'Inter,system-ui,sans-serif');
      txt.textContent = letter;
      svg.appendChild(txt);
      return svg;
    }

    function refreshAllViews() {
      if (destroyed) return;
      const activeComposing = Boolean(imeComposing || (doc?.activeElement && coexist?.isComposing?.(doc.activeElement)));
      if (activeComposing && (isUserEditingInside(mountedEl) || isUserEditingInside(drawerBodyEl))) {
        deferredHubRefresh = true;
        return;
      }
      deferredHubRefresh = false;
      renderIntoSettings();
      if (drawerOpen && drawerBodyEl) {
        renderHub(drawerBodyEl, { inPrism: false, inDrawer: true });
      }
    }

    const STABLE_FOCUS_ATTRS = [
      'data-testid',
      'data-ag-sag-subtab',
      'data-ag-sag-preset',
      'data-ag-sag-theme',
      'data-ag-sag-look',
      'data-ag-sag-accent',
      'data-ag-sag-theme-surface',
      'data-ag-sag-theme-corners',
      'data-ag-sag-theme-density',
      'data-ag-sag-theme-code-font',
      'data-ag-sag-theme-chat-font',
      'data-ag-sag-theme-glow',
      'data-ag-sag-theme-policy',
      'data-ag-sag-mod',
      'data-ag-sag-th',
      'data-ag-sag-mode',
      'data-ag-sag-stall',
      'data-ag-sag-notify',
      'data-ag-sag-audio-mode',
      'data-ag-sag-aa-mode',
      'data-ag-sag-aa-policy',
      'data-ag-sag-aa-dryrun',
      'data-ag-sag-aa-pause',
      'data-ag-sag-rnav-lines',
      'data-ag-sag-thought-engine',
      'data-ag-sag-thought-trigger',
      'data-ag-sag-thought-view',
      'data-ag-sag-thought-style',
      'data-ag-sag-i18n-policy',
      'data-ag-sag-theme-ligatures',
      'data-ag-sag-theme-stream-fade',
      'data-ag-sag-theme-smooth-caret',
      'data-ag-sag-theme-cjk',
      'data-ag-sag-reduce-motion',
      'data-ag-sag-goto',
      'data-ag-nov-preset',
      'data-ag-nov-mod',
    ];
    const PRESENCE_FOCUS_ATTRS = ['data-ag-sag-theme-autopair'];

    function captureSectionFocus(section) {
      if (!section || !doc?.activeElement || !isNodeInside(section, doc.activeElement)) return null;
      const act = doc.activeElement;
      for (const attr of STABLE_FOCUS_ATTRS) {
        const val = act.getAttribute?.(attr);
        if (val) {
          return {
            selector: `[${attr}="${String(val).replace(/"/g, '\\"')}"]`,
            selStart: typeof act.selectionStart === 'number' ? act.selectionStart : null,
            selEnd: typeof act.selectionEnd === 'number' ? act.selectionEnd : null,
          };
        }
      }
      for (const attr of PRESENCE_FOCUS_ATTRS) {
        if (act.hasAttribute?.(attr)) {
          return { selector: `[${attr}]`, selStart: null, selEnd: null };
        }
      }
      const settingKey = act.closest?.('[data-ag-sag-setting]')?.getAttribute?.('data-ag-sag-setting');
      if (settingKey) {
        return {
          selector: `[data-ag-sag-setting="${String(settingKey).replace(/"/g, '\\"')}"] ${String(act.tagName || 'button').toLowerCase()}`,
          selStart: typeof act.selectionStart === 'number' ? act.selectionStart : null,
          selEnd: typeof act.selectionEnd === 'number' ? act.selectionEnd : null,
        };
      }
      return null;
    }

    function restoreSectionFocus(section, cap) {
      if (!section || !cap?.selector) return false;
      const target = section.querySelector?.(cap.selector) || null;
      if (!target) return false;
      try {
        target.focus?.();
        if (typeof cap.selStart === 'number' && typeof target.setSelectionRange === 'function') {
          target.setSelectionRange(cap.selStart, typeof cap.selEnd === 'number' ? cap.selEnd : cap.selStart);
        }
        return true;
      } catch {
        return false;
      }
    }

    function buildCtx(inPrism, inDrawer, section) {
      const cfg = { ...getConfig() };
      const strings = S();
      const sagStrings = typeof i18n.getSagStrings === 'function' ? i18n.getSagStrings(getLang()) : {};
      const lang = getLang();
      const isZh = lang === 'zh-CN' || lang === 'zh-TW' || lang === 'yue';
      const isMac = /mac|iphone|ipad|ipod|darwin/i.test(String(win?.navigator?.platform || win?.navigator?.userAgent || ''));
      const novState = novSynergy?.getState ? novSynergy.getState() : null;
      const novConnected = Boolean(novState?.installed && novState?.bridgeConnected);
      const t = (key, fallback = '') => sagStrings?.[key] ?? strings?.[key] ?? fallback;

      const detectActiveSagPreset = () => {
        const presets = coexist?.PRESETS || {};
        const appearanceException = coexist?.isAppearancePresetException
          ? coexist.isAppearancePresetException(cfg)
          : Boolean(
              (cfg.themeUserDisabled === true && !cfg.modules?.themeStudio) ||
                (cfg.modules?.themeStudio && ((cfg.themePreset && cfg.themePreset !== 'native') || (cfg.themeAccent && cfg.themeAccent !== 'follow')))
            );
        for (const pid of ['essential', 'i18n-only', 'power', 'full-auto']) {
          const spec = presets[pid];
          if (!spec || !spec.modules) continue;
          const keys = Object.keys(spec.modules);
          if (
            keys.every((k) => {
              if (k === 'themeStudio' && appearanceException) return true;
              return Boolean(cfg.modules?.[k]) === Boolean(spec.modules[k]);
            })
          ) {
            return pid;
          }
        }
        return '';
      };

      const mkActionBtn = ({ label, tone = 'secondary', testId, disabled, title, attr, val, onClick }) => {
        const cls =
          tone === 'primary'
            ? 'ag-sag-btn ag-sag-btn-primary'
            : tone === 'danger'
              ? 'ag-sag-btn ag-sag-btn-danger'
              : 'ag-sag-btn';
        return uiBtn(
          cls,
          label,
          {
            title: title || false,
            'data-testid': testId || false,
            ...(attr && val !== undefined ? { [attr]: String(val) } : {}),
            disabled: Boolean(disabled),
          },
          onClick,
          1
        );
      };

      const mkRadioGroup = ({ options: items = [], value, ariaLabel, onChange }) => {
        const group = uiEl('div', 'ag-sag-seg-group', '', {
          role: 'radiogroup',
          'aria-label': ariaLabel || false,
        });
        const refs = items.map((opt) => {
          const optVal = opt.value;
          const b = uiBtn(
            'ag-sag-seg-opt',
            opt.label,
            {
              role: 'radio',
              'aria-checked': String(optVal === value),
              'data-risk': opt.risk || false,
              'data-testid': opt.testId || false,
              title: opt.title || false,
              ...(opt.attr ? { [opt.attr]: String(opt.attrVal ?? optVal) } : {}),
              disabled: Boolean(opt.disabled),
            },
            () => {
              if (!opt.disabled && typeof onChange === 'function') onChange(optVal);
            },
            1
          );
          if (opt.extraAttrs && typeof opt.extraAttrs === 'object') {
            for (const [k, v] of Object.entries(opt.extraAttrs)) {
              if (v !== undefined && v !== null && v !== false) b.setAttribute?.(k, String(v));
            }
          }
          group.appendChild(b);
          return { b, opt };
        });
        group.addEventListener?.('keydown', (ev) => {
          if (ev?.key !== 'ArrowRight' && ev?.key !== 'ArrowLeft') return;
          const curIdx = refs.findIndex((x) => x.b === doc.activeElement);
          if (curIdx < 0) return;
          ev?.preventDefault?.();
          const dir = ev.key === 'ArrowRight' ? 1 : -1;
          for (let step = 1; step <= refs.length; step += 1) {
            const cand = refs[(curIdx + dir * step + refs.length * 2) % refs.length];
            if (cand && !cand.opt.disabled) {
              cand.b.focus?.();
              if (typeof onChange === 'function') onChange(cand.opt.value);
              break;
            }
          }
        });
        return group;
      };

      const mkNumInput = ({ value, unit = '', min = 1, max = 9999, testId, ariaLabel, placeholder, errMessage, onCommit }) => {
        const field = uiEl('div', 'ag-sag-field');
        const wrap = uiEl('div', 'ag-sag-num-wrap');
        const inp = uiEl('input', 'ag-sag-num-input', '', {
          type: 'number',
          inputmode: 'numeric',
          min: String(min),
          max: String(max),
          'aria-label': ariaLabel || false,
          'data-testid': testId || false,
          placeholder: placeholder || false,
          value: String(value ?? ''),
        });
        const errEl = uiEl('div', 'ag-sag-field-err', '', {
          hidden: true,
          'data-testid': testId ? `${testId}-err` : false,
        });
        inp.addEventListener('input', () => {
          errEl.hidden = true;
          errEl.textContent = '';
        });
        inp.addEventListener('change', () => {
          const raw = String(inp.value || '').trim();
          const num = Number(raw);
          if (!raw || !Number.isFinite(num) || !Number.isInteger(num) || num < min || num > max) {
            errEl.textContent = errMessage || `${min}–${max}`;
            errEl.hidden = false;
            return;
          }
          errEl.hidden = true;
          errEl.textContent = '';
          if (typeof onCommit === 'function') onCommit(num);
        });
        wrap.appendChild(inp);
        if (unit) wrap.appendChild(uiEl('span', 'ag-sag-num-unit', unit));
        field.appendChild(wrap);
        field.appendChild(errEl);
        return { field, input: inp, errEl };
      };

      const mkGroupCard = (title, extraEl, rows = []) => {
        const card = uiEl('div', 'ag-sag-group-card');
        if (title || extraEl) {
          const head = uiEl('div', 'ag-sag-group-card-head');
          if (title) head.appendChild(uiEl('h4', '', title));
          if (extraEl) head.appendChild(extraEl);
          card.appendChild(head);
        }
        for (const r of rows) if (r) card.appendChild(r);
        return card;
      };

      const mkChip = ({ label, active, attr, val, risk, title, testId, disabled, onClick }) =>
        uiBtn('ag-sag-chip', label, {
          title: title || false,
          'data-testid': testId || false,
          'aria-pressed': String(Boolean(active)),
          ...(attr && val !== undefined ? { [attr]: String(val) } : {}),
          'data-risk': risk || false,
          disabled: Boolean(disabled),
        }, onClick, 1);

      const mkSwitch = ({ checked, attr, val, risk, title, testId, onClick }) =>
        uiBtn('ag-sag-switch', '', {
          role: 'switch',
          'aria-checked': String(Boolean(checked)),
          title: title || false,
          'aria-label': title || false,
          'data-testid': testId || false,
          ...(attr && val !== undefined ? { [attr]: String(val) } : {}),
          'data-risk': risk || false,
        }, onClick, 1);

      const mkSuiteRow = (labelText, descText, rightEl, opts = {}) =>
        uiEl('div', opts.stacked ? 'ag-sag-suite-row ag-sag-suite-row-stack' : 'ag-sag-suite-row', '', {
          'data-ag-sag-setting': opts.searchExtra ? opts.searchExtra.split(' ')[0] : false,
          'data-testid': opts.testId || false,
        }, [
          uiEl('div', 'ag-sag-suite-label', '', null, [
            uiEl('strong', '', labelText),
            descText ? uiEl('span', '', descText) : null,
          ]),
          rightEl,
        ]);

      return {
        doc,
        win,
        coexist,
        i18n,
        options,
        cfg,
        strings,
        sagStrings,
        lang,
        isZh,
        isMac,
        inPrism,
        inDrawer,
        novState,
        novConnected,
        novSynergy,
        novSynergyMod,
        t,
        activeSagPreset: detectActiveSagPreset(),
        el: uiEl,
        btn: uiBtn,
        mkActionBtn,
        mkRadioGroup,
        mkNumInput,
        mkGroupCard,
        mkChip,
        mkSwitch,
        mkSuiteRow,
        updateConfig,
        refreshAllViews,
        resolveDep,
        copyTextSafe,
        syncStatusTarget: (targetEl, testId, text, tone = 'ok') => {
          const msg = String(text || '');
          for (const node of new Set([
            targetEl,
            mountedEl?.querySelector?.(`[data-testid="${testId}"]`),
            drawerBodyEl?.querySelector?.(`[data-testid="${testId}"]`),
            doc.querySelector?.(`[data-testid="${testId}"]`),
          ])) {
            if (!node) continue;
            node.textContent = msg;
            if (tone) node.setAttribute?.('data-tone', tone);
            else node.removeAttribute?.('data-tone');
            node.hidden = !msg;
          }
        },
        downloadJsonPayload,
        formatStorageBytes,
        gotoTab: (tabId, key) => showSetting(tabId, key, section),
        fold: (id, label) => {
          const details = uiEl('details', 'ag-sag-details', '', { 'data-ag-sag-setting': id }, [uiEl('summary', '', label)]);
          details.open = openDetails.has(id);
          details.addEventListener('toggle', () => {
            if (details.isConnected === false) return;
            if (details.open) openDetails.add(id);
            else openDetails.delete(id);
          });
          return details;
        },
        getConfig,
        updateTheme: (patch) => {
          applyingTheme = true;
          try { updateConfig(patch); } finally { applyingTheme = false; }
          refreshThemePreviews();
        },
        onThemePreview: (fn) => themePreviews.set(section, fn),
        openShortcutSheet,
        getMountedRoots: () => ({ mountedEl, drawerBodyEl, drawerOpen, mountedMode }),
        isDestroyed: () => destroyed,
        uiState,
        THRESHOLD_PRESETS,
        STALL_PRESETS,
      };
    }

    function showSetting(tab, key, rootHost) {
      activeSubTab = normalizeSubTab(tab);
      searchQuery = '';
      if (tab === 'nov' || key === 'nov') {
        openDetails.add('nov');
        uiState.novAutoRefreshAttempted = false;
      }
      panelExpanded = true;
      writeUiState(EXPANDED_STORAGE_KEY, '1');
      writeUiState(SUBTAB_STORAGE_KEY, activeSubTab);
      refreshAllViews();
      if (!key) return;
      const targetHost =
        (rootHost && rootHost.isConnected !== false ? rootHost : null) ||
        (drawerOpen ? drawerBodyEl : null) ||
        mountedEl ||
        doc;
      const row =
        targetHost?.querySelector?.(`[data-ag-sag-setting="${key}"]`) ||
        targetHost?.querySelector?.(`[data-testid="ag-sag-${key}"]`) ||
        null;
      if (!row) return;
      for (let node = row; node && node !== targetHost; node = node.parentElement) {
        if (String(node.tagName || '').toUpperCase() === 'DETAILS') {
          node.open = true;
          const dKey = node.getAttribute?.('data-ag-sag-setting');
          if (dKey) openDetails.add(dKey);
          if (node.getAttribute?.('data-testid') === 'ag-sag-adv-pl') uiState.plDetailsOpen = true;
        }
      }
      if (flashTargetEl && flashTargetEl !== row) {
        try { flashTargetEl.removeAttribute?.('data-ag-sag-flash'); } catch {}
      }
      if (flashTimer) {
        clearTimeout(flashTimer);
        flashTimer = null;
      }
      flashTargetEl = row;
      try {
        row.setAttribute?.('data-ag-sag-flash', '1');
        flashTimer = setTimeout(() => {
          flashTimer = null;
          try { row.removeAttribute?.('data-ag-sag-flash'); } catch {}
          if (flashTargetEl === row) flashTargetEl = null;
        }, 1500);
        flashTimer?.unref?.();
      } catch {}
      const candidates =
        key === 'nov'
          ? [row.querySelector?.('summary')]
          : Array.from(row.querySelectorAll?.('textarea, select, input, button') || []).filter(
              (el) => el && !el.disabled && el.getAttribute?.('type') !== 'file' && isVisibleOverlayNode(el)
            );
      const control = candidates[0] || row.querySelector?.('summary') || row;
      if (!control.hasAttribute?.('tabindex') && !/^(BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY|A)$/i.test(String(control.tagName || ''))) {
        control.setAttribute?.('tabindex', '-1');
      }
      control.scrollIntoView?.({ block: 'nearest' });
      control.focus?.();
    }

    function renderHeader(suite, ctx) {
      const head = uiBtn('ag-sag-fold-head', '', {
        'data-testid': 'ag-sag-fold-head',
        'aria-expanded': String(panelExpanded),
      }, () => {
        const root = suite.parentElement;
        panelExpanded = !panelExpanded;
        writeUiState(EXPANDED_STORAGE_KEY, panelExpanded ? '1' : '0');
        refreshAllViews();
        root?.querySelector?.('[data-testid="ag-sag-fold-head"]')?.focus?.();
      }, false, [
        createHexBadgeSvg('S', 15, 'ag-sag-hex-logo'),
        uiEl('span', '', ctx.t('drawerTitle', 'agy-Sag settings')),
      ]);
      suite.appendChild(head);
    }

    function renderPresetRow(foldBody, ctx) {
      if (typeof options.onApplyPreset !== 'function') return;
      const { t, activeSagPreset, mkChip, mkActionBtn } = ctx;
      const presetDescs = {
        essential: t('presetDescEssential', 'Auto-compact, draft backup, UI translation & stall alerts'),
        'i18n-only': t('presetDescI18nOnly', 'UI language translation only (keeps your chosen or disabled theme)'),
        power: t('presetDescPower', 'All productivity, reading & bookmark helpers'),
        'full-auto': t('presetDescFullAuto', 'Adds prompt queue, session radar & trial auto-approval'),
      };
      foldBody.appendChild(
        uiEl('div', 'ag-sag-topdeck', '', { 'data-testid': 'ag-sag-topdeck' }, [
          uiEl('div', 'ag-sag-suite-label', '', null, [
            uiEl('strong', '', t('presetLabel', 'Presets')),
            uiEl(
              'span',
              '',
              uiState.confirmFullAuto
                ? t('presetFullAutoExplain', 'Confirm below to switch preset')
                : presetDescs[activeSagPreset] || t('presetDesc', 'Quickly switch recommended feature sets')
            ),
          ]),
          uiEl('div', 'ag-sag-ext-grid', '', null, [
            ...[
              ['essential', 'presetEssential', 'Essential'],
              ['i18n-only', 'presetI18nOnly', 'i18n Only'],
              ['power', 'presetPower', 'Power'],
              ['full-auto', 'presetFullAuto', 'Full Auto'],
            ].map(([pId, pKey, fb]) =>
              mkChip({
                label: t(pKey, fb),
                active: activeSagPreset === pId,
                attr: 'data-ag-sag-preset',
                val: pId,
                risk: pId === 'full-auto' ? 'high' : '',
                title: presetDescs[pId] || '',
                onClick: () => {
                  if (pId === 'full-auto' && activeSagPreset !== 'full-auto') {
                    uiState.confirmFullAuto = true;
                    refreshAllViews();
                    return;
                  }
                  uiState.confirmFullAuto = false;
                  options.onApplyPreset(pId);
                },
              })
            ),
            !activeSagPreset ? uiEl('span', 'ag-sag-meta-pill', t('presetCustomTag', 'Custom'), { 'data-testid': 'ag-sag-preset-custom' }) : null,
          ]),
        ])
      );
      if (uiState.confirmFullAuto) {
        foldBody.appendChild(
          uiEl('div', 'ag-sag-confirm-box', '', { 'data-testid': 'ag-sag-full-auto-confirm' }, [
            uiEl('strong', '', t('presetFullAutoConfirmTitle', 'Apply Full Productivity preset?')),
            uiEl(
              'span',
              '',
              t(
                'presetFullAutoConfirmBody',
                'Turns on Prompt Queue, Session Radar alerts, and Auto-Approval in safe log-only mode first. Automatic clicks stay off until you confirm them.'
              )
            ),
            uiEl('div', 'ag-sag-ext-grid', '', null, [
              mkActionBtn({
                label: t('presetFullAutoConfirmBtn', 'Apply preset'),
                tone: 'primary',
                testId: 'ag-sag-full-auto-confirm-yes',
                onClick: () => {
                  uiState.confirmFullAuto = false;
                  options.onApplyPreset('full-auto');
                },
              }),
              mkActionBtn({
                label: t('advResetCancelBtn', 'Cancel'),
                testId: 'ag-sag-full-auto-confirm-no',
                onClick: () => {
                  uiState.confirmFullAuto = false;
                  refreshAllViews();
                },
              }),
            ]),
          ])
        );
      }
    }

    function renderTabBar(foldBody, ctx, rootHost) {
      const { t, inDrawer } = ctx;
      const idPrefix = inDrawer ? 'ag-sag-d' : 'ag-sag-p';
      const subtabs = doc.createElement('div');
      subtabs.className = 'ag-sag-subtabs';
      subtabs.setAttribute('data-testid', 'ag-sag-subtabs');
      subtabs.setAttribute('role', 'tablist');

      const tabSpecs = [
        ['overview', 'tabOverview'], ['ui', 'tabUi'], ['conversation', 'tabConversation'],
        ['guard', 'tabGuard'], ['advanced', 'tabAdvanced'],
      ];
      const switchTab = (tabId, refocus) => {
        activeSubTab = tabId;
        searchQuery = '';
        writeUiState(SUBTAB_STORAGE_KEY, tabId);
        refreshAllViews();
        if (refocus) {
          rootHost?.querySelector?.(`[data-ag-sag-subtab="${tabId}"]`)?.focus?.();
        }
      };

      for (let idx = 0; idx < tabSpecs.length; idx += 1) {
        const [tabId, key] = tabSpecs[idx];
        const tabLabel = t(key);
        const tb = doc.createElement('button');
        tb.type = 'button';
        tb.id = `${idPrefix}-tab-${tabId}`;
        tb.className = 'ag-sag-subtab';
        tb.setAttribute('role', 'tab');
        tb.setAttribute('data-ag-sag-subtab', tabId);
        tb.setAttribute('aria-controls', `${idPrefix}-panel-${tabId}`);
        tb.setAttribute('aria-pressed', String(activeSubTab === tabId));
        tb.setAttribute('aria-selected', String(activeSubTab === tabId));
        tb.setAttribute('tabindex', activeSubTab === tabId ? '0' : '-1');
        tb.textContent = tabLabel;
        tb.addEventListener('click', (ev) => {
          ev?.preventDefault?.();
          ev?.stopPropagation?.();
          switchTab(tabId, doc.activeElement === tb);
        });
        tb.addEventListener('keydown', (ev) => {
          if (!ev) return;
          let nextIdx = -1;
          if (ev.key === 'ArrowRight') nextIdx = (idx + 1) % tabSpecs.length;
          else if (ev.key === 'ArrowLeft') nextIdx = (idx - 1 + tabSpecs.length) % tabSpecs.length;
          else if (ev.key === 'Home') nextIdx = 0;
          else if (ev.key === 'End') nextIdx = tabSpecs.length - 1;
          if (nextIdx < 0) return;
          ev.preventDefault?.();
          ev.stopPropagation?.();
          switchTab(tabSpecs[nextIdx][0], true);
        });
        subtabs.appendChild(tb);
      }
      foldBody.appendChild(subtabs);
    }

    const renderOverview = (pane, ctx) => tabOverviewMod?.renderOverviewTab?.(pane, ctx);
    const renderUiTab = (pane, ctx) => tabUiMod?.renderUiTab?.(pane, ctx);
    const renderConversationTab = (pane, ctx) => tabConversationMod?.renderConversationTab?.(pane, ctx);
    const renderGuardTab = (pane, ctx) => tabGuardMod?.renderGuardTab?.(pane, ctx);
    const renderNovTab = (pane, ctx) => tabNovMod?.renderNovTab?.(pane, ctx);
    const renderAdvancedTab = (pane, ctx) => tabAdvancedMod?.renderAdvancedTab?.(pane, ctx);

    function renderHub(section, { inPrism = false, inDrawer = false } = {}) {
      if (!section || !doc) return;
      if (imeComposing && isUserEditingInside(section)) {
        deferredHubRefresh = true;
        return;
      }
      if (inDrawer) {
        const strings = i18n.getSagStrings(getLang());
        const title = drawerEl?.querySelector?.('[data-testid="ag-sag-drawer-title"]');
        if (title) title.textContent = strings.drawerTitle;
        const close = drawerEl?.querySelector?.('[data-testid="ag-sag-drawer-close"]');
        if (close) close.textContent = strings.drawerClose;
      }
      const sagStrings = typeof i18n.getSagStrings === 'function' ? i18n.getSagStrings(getLang()) : null;
      if (!sagStrings) return;

      const focusCap = captureSectionFocus(section);
      const hadSearchFocus = doc.activeElement?.getAttribute?.('data-testid') === 'ag-sag-search-input' && isNodeInside(section, doc.activeElement);
      const ctx = buildCtx(inPrism, inDrawer, section);
      themePreviews.delete(section);
      while (section.firstChild) section.removeChild(section.firstChild);

      const suite = doc.createElement('div');
      suite.className = 'ag-sag-suite-panel';
      suite.setAttribute('data-testid', 'ag-sag-suite-panel');

      if (!inDrawer) renderHeader(suite, ctx);

      const foldBody = doc.createElement('div');
      foldBody.className = 'ag-sag-fold-body';
      foldBody.setAttribute('data-testid', 'ag-sag-fold-body');
      foldBody.hidden = inDrawer ? false : !panelExpanded;

      // Global Search Input (stays mounted in place during typing so focus is preserved)
      const searchWrap = doc.createElement('div');
      searchWrap.className = 'ag-sag-search-wrap';
      const searchInp = doc.createElement('input');
      searchInp.type = 'search';
      searchInp.className = 'ag-sag-search-input';
      searchInp.setAttribute('data-testid', 'ag-sag-search-input');
      searchInp.placeholder = ctx.t('searchPlaceholder', 'Search settings…');
      searchInp.setAttribute('aria-label', searchInp.placeholder);
      searchInp.value = searchQuery;

      const clearSearchBtn = ctx.mkActionBtn({
        label: ctx.t('searchClear', 'Clear'),
        testId: 'ag-sag-search-clear',
        onClick: () => {
          searchQuery = '';
          searchInp.value = '';
          updateSearchView();
          searchInp.focus?.();
        },
      });
      clearSearchBtn.hidden = !searchQuery.trim();
      searchWrap.appendChild(searchInp);
      searchWrap.appendChild(clearSearchBtn);

      const stickyWrap = doc.createElement('div');
      stickyWrap.className = 'ag-sag-suite-sticky';
      const tabsBarHost = doc.createElement('div');
      renderTabBar(tabsBarHost, ctx, section);
      stickyWrap.appendChild(searchWrap);
      stickyWrap.appendChild(tabsBarHost);
      foldBody.appendChild(stickyWrap);

      const presetAndTabsWrap = doc.createElement('div');
      presetAndTabsWrap.className = 'ag-sag-pane';

      const effectiveTab = activeSubTab;
      const panePrefix = inDrawer ? 'ag-sag-d' : 'ag-sag-p';
      const pane = doc.createElement('div');
      pane.id = `${panePrefix}-panel-${effectiveTab}`;
      pane.className = 'ag-sag-pane';
      pane.setAttribute('role', 'tabpanel');
      pane.setAttribute('aria-labelledby', `${panePrefix}-tab-${effectiveTab}`);
      pane.setAttribute('data-ag-sag-pane', effectiveTab);
      if (effectiveTab === 'overview') {
        renderPresetRow(pane, ctx);
        renderOverview(pane, ctx);
        pane.appendChild(
          ctx.mkActionBtn({
            label: ctx.t('companionPlugin'),
            testId: 'ag-sag-dual-star-pill',
            onClick: () => showSetting('nov', 'nov', section),
          })
        );
      }
      else if (effectiveTab === 'ui') renderUiTab(pane, ctx);
      else if (effectiveTab === 'conversation') renderConversationTab(pane, ctx);
      else if (effectiveTab === 'guard') renderGuardTab(pane, ctx);
      else if (effectiveTab === 'advanced') {
        const companion = ctx.fold('nov', ctx.t('companionPlugin'));
        const plugins = doc.createElement('div');
        plugins.className = 'ag-sag-details-body';
        renderNovTab(plugins, { ...ctx, allowNovAutoRefresh: companion.open });
        companion.appendChild(plugins);
        let wasCompanionOpen = Boolean(companion.open);
        companion.addEventListener('toggle', () => {
          const isOpen = Boolean(companion.open);
          const expandedByToggle = !wasCompanionOpen && isOpen;
          wasCompanionOpen = isOpen;
          if (!expandedByToggle || companion.isConnected === false || destroyed) return;
          const liveSt = novSynergy?.getState?.();
          if (liveSt?.bridgeConnected || uiState.novAutoRefreshInFlight || uiState.novAutoRefreshAttempted) return;
          uiState.novAutoRefreshAttempted = true;
          uiState.novAutoRefreshInFlight = true;
          Promise.resolve(novSynergy?.refresh?.())
            .catch(() => {})
            .finally(() => {
              uiState.novAutoRefreshInFlight = false;
            });
        });
        pane.appendChild(
          ctx.mkSuiteRow(
            ctx.t('scSheetTitle'),
            ctx.t('scSheetDesc', 'View active keyboard shortcuts for this workspace'),
            ctx.mkActionBtn({
              label: ctx.t('scOpenBtn', ctx.t('scBtnTitle', 'View shortcuts')),
              testId: 'ag-sag-shortcuts-open',
              onClick: openShortcutSheet,
            }),
            { searchExtra: 'shortcuts' }
          )
        );
        pane.appendChild(companion);
        renderAdvancedTab(pane, ctx);
      }
      presetAndTabsWrap.appendChild(pane);

      const searchResultsHost = doc.createElement('div');
      searchResultsHost.className = 'ag-sag-pane';
      searchResultsHost.setAttribute('data-testid', 'ag-sag-search-results');

      const tabLabelKeyMap = {
        overview: 'tabOverview',
        ui: 'tabUi',
        conversation: 'tabConversation',
        guard: 'tabGuard',
        advanced: 'tabAdvanced',
      };

      const updateSearchView = () => {
        const q = searchQuery.trim().toLowerCase();
        clearSearchBtn.hidden = !q;
        while (searchResultsHost.firstChild) searchResultsHost.removeChild(searchResultsHost.firstChild);
        if (!q) {
          tabsBarHost.hidden = false;
          presetAndTabsWrap.hidden = false;
          searchResultsHost.hidden = true;
          return;
        }
        tabsBarHost.hidden = true;
        presetAndTabsWrap.hidden = true;
        searchResultsHost.hidden = false;

        const terms = q.split(/\s+/);
        const modAliasesInIndex = new Set();
        for (const row of SETTINGS_INDEX) {
          for (let i = 2; i < row.length; i += 1) modAliasesInIndex.add(row[i]);
        }
        const index = SETTINGS_INDEX.slice();
        for (const m of Object.values(coexist.MODULE_META || {})) {
          if (!modAliasesInIndex.has(m.id)) index.push(['overview', m.labelKey, m.id, m.descKey]);
        }

        const listEl = doc.createElement('div');
        listEl.className = 'ag-sag-search-list';
        const seenKeys = new Set();
        for (const [tab, labelKey, id, ...aliases] of index) {
          const dedupKey = `${tab}:${labelKey}`;
          if (seenKeys.has(dedupKey)) continue;
          const label = ctx.t(labelKey, id);
          const tabTitle = ctx.t(tabLabelKeyMap[tab], tab);
          const keywords = [label, id, tabTitle, ...aliases.map((key) => ctx.t(key, key))].join(' ').toLowerCase();
          if (!terms.every((word) => keywords.includes(word))) continue;
          seenKeys.add(dedupKey);
          const descHint = aliases.find((a) => /Desc|Hint|Summary/.test(a));
          const rowDesc = descHint ? ctx.t(descHint, '') : '';
          const rowBtn = ctx.btn(
            'ag-sag-search-row',
            '',
            {
              'data-ag-sag-result': id,
              'data-ag-sag-search-jump': tab,
              'data-ag-sag-search-target': id,
            },
            () => showSetting(tab, id, section),
            1,
            [
              ctx.el('div', 'ag-sag-search-row-main', '', null, [
                ctx.el('span', 'ag-sag-search-row-title', label),
                rowDesc ? ctx.el('span', 'ag-sag-search-row-desc', rowDesc) : null,
              ]),
              ctx.el('span', 'ag-sag-search-row-tab', `${tabTitle} →`),
            ]
          );
          listEl.appendChild(rowBtn);
        }
        if (listEl.firstChild) {
          searchResultsHost.appendChild(listEl);
        } else {
          const hintWords = [
            ctx.t('searchHintTheme', 'Theme'),
            ctx.t('searchHintCompact', 'Compact'),
            ctx.t('searchHintTranslate', 'Translate'),
            ctx.t('searchHintApproval', 'Approval'),
            ctx.t('searchHintBackup', 'Backup'),
          ].filter(Boolean);
          const emptyEl = ctx.el('div', 'ag-sag-search-empty', '', { 'data-testid': 'ag-sag-search-empty' }, [
            ctx.el('span', '', ctx.t('searchEmpty', 'No matching settings')),
            ctx.el(
              'div',
              'ag-sag-search-hints',
              '',
              null,
              hintWords.map((hw) =>
                ctx.mkActionBtn({
                  label: hw,
                  onClick: () => {
                    searchQuery = hw;
                    searchInp.value = hw;
                    updateSearchView();
                    searchInp.focus?.();
                  },
                })
              )
            ),
          ]);
          searchResultsHost.appendChild(emptyEl);
        }
      };

      searchInp.addEventListener('input', () => {
        searchQuery = searchInp.value;
        updateSearchView();
      });

      updateSearchView();
      foldBody.appendChild(presetAndTabsWrap);
      foldBody.appendChild(searchResultsHost);
      suite.appendChild(foldBody);
      section.appendChild(suite);

      if (!restoreSectionFocus(section, focusCap) && hadSearchFocus) {
        try { searchInp.focus?.(); } catch {}
      }
    }

    function ensureDrawerDom() {
      if (!doc || !doc.body || destroyed) return null;
      ensureStyle();
      if (!drawerBackdropEl || !drawerBackdropEl.isConnected) {
        const getStr = () => (typeof i18n.getSagStrings === 'function' ? i18n.getSagStrings(getLang()) : null);
        drawerBodyEl = uiEl('div', 'ag-sag-drawer-body');
        drawerEl = uiEl('div', 'ag-sag-drawer', '', {
          role: 'dialog',
          'aria-modal': 'true',
          'aria-labelledby': 'ag-sag-drawer-title',
          'data-testid': DRAWER_TESTID,
        }, [
          uiEl('div', 'ag-sag-drawer-head', '', null, [
            uiEl('div', 'ag-sag-brand-badge', '', null, [
              createHexBadgeSvg('S', 16),
              uiEl('span', '', getStr()?.drawerTitle || 'agy-Sag', { id: 'ag-sag-drawer-title', 'data-testid': 'ag-sag-drawer-title' }),
            ]),
            uiEl('div', 'ag-sag-code-acts', '', null, [
              uiBtn('ag-sag-btn', getStr()?.drawerClose || 'Close', { 'data-testid': 'ag-sag-drawer-close' }, () => closeDrawer(), 1),
            ]),
          ]),
          drawerBodyEl,
        ]);
        drawerBackdropEl = uiEl('div', 'ag-sag-drawer-backdrop', '', { 'data-testid': DRAWER_BACKDROP_TESTID, hidden: true }, [drawerEl]);
        drawerBackdropEl.addEventListener('click', (ev) => {
          if (ev?.target === drawerBackdropEl) closeDrawer();
        });
        doc.body.appendChild(drawerBackdropEl);
      }
      return drawerBackdropEl;
    }

    function openDrawer(tabId, settingKey) {
      if (destroyed || !doc) return false;
      if (!drawerOpen) drawerReturnFocus = doc.activeElement || null;
      if (tabId) {
        activeSubTab = normalizeSubTab(tabId);
        if (tabId === 'nov' || settingKey === 'nov') openDetails.add('nov');
        if (settingKey === 'thought' || settingKey === 'thoughtTranslate') openDetails.add('thought');
        writeUiState(SUBTAB_STORAGE_KEY, activeSubTab);
      }
      drawerOpen = true;
      const bd = ensureDrawerDom();
      if (!bd || !drawerBodyEl) return false;
      bd.hidden = false;
      if (settingKey) {
        showSetting(activeSubTab, settingKey, drawerBodyEl);
      } else {
        renderHub(drawerBodyEl, { inPrism: false, inDrawer: true });
      }
      if (!doc.activeElement || !isNodeInside(drawerEl, doc.activeElement)) {
        try { drawerEl?.querySelector?.('[data-testid="ag-sag-search-input"], [data-testid="ag-sag-drawer-close"]')?.focus?.(); } catch {}
      }
      return true;
    }

    function closeDrawer() {
      const hadFocus = Boolean(drawerEl && doc?.activeElement && isNodeInside(drawerEl, doc.activeElement));
      const ret = drawerReturnFocus;
      drawerReturnFocus = null;
      drawerOpen = false;
      if (hadFocus && ret?.isConnected) {
        try { ret.focus?.(); } catch {}
      }
      if (drawerBackdropEl) {
        drawerBackdropEl.hidden = true;
      }
      return true;
    }

    function closeShortcutSheet() {
      const hadFocus = Boolean(shortcutSheetEl && doc?.activeElement && isNodeInside(shortcutSheetEl, doc.activeElement));
      const ret = shortcutReturnFocus;
      shortcutReturnFocus = null;
      shortcutSheetOpen = false;
      safeRemove(shortcutSheetEl);
      shortcutSheetEl = null;
      if (hadFocus && ret?.isConnected) {
        try { ret.focus?.(); } catch {}
      }
      return true;
    }

    function openShortcutSheet() {
      if (destroyed || !doc?.body) return false;
      closeShortcutSheet();
      shortcutReturnFocus = doc.activeElement || null;
      ensureStyle();
      const cfg = getConfig();
      const mods = cfg.modules || {};
      const sag = typeof i18n.getSagStrings === 'function' ? i18n.getSagStrings(getLang()) : {};
      const navPlat = String(win?.navigator?.platform || win?.navigator?.userAgent || '');
      const isMac = /mac|darwin/i.test(navPlat);
      const modKey = isMac ? 'Cmd' : navPlat ? 'Ctrl' : 'Ctrl/Cmd';
      const rows = [
        { keys: `${modKey} + Alt + ,`, desc: sag.scSettingsDrawer || 'Toggle agy-Sag Settings Drawer' },
        { keys: `${modKey} + Shift + Alt + /`, desc: sag.scShortcutSheet || 'Show Active Keyboard Shortcuts' },
      ];
      if (mods.promptLibrary) {
        rows.push({ keys: `${modKey} + Alt + P`, desc: sag.scPromptPalette || 'Open Prompt Library & Command Palette' });
        rows.push({ keys: sag.scSlashSlashKey || '// (empty composer)', desc: sag.scSlashSlash || 'Quick-open Prompt Library from composer' });
      }
      if (mods.readingNav) {
        rows.push({ keys: 'Alt + ↑ / ↓', desc: sag.scTurnJump || 'Jump to previous / next user turn' });
        rows.push({ keys: 'Alt + F', desc: sag.scOutlineSearch || 'Search turns in current conversation outline' });
      }
      if (mods.outlineBookmarks) {
        rows.push({ keys: `${modKey} + Shift + B`, desc: sag.scBookmarkVault || 'Open Cross-Session Bookmark Vault' });
      }
      if (mods.draftGuard !== false) {
        rows.push({ keys: 'Ctrl + ↑ / ↓', desc: sag.scSentHistory || 'Cycle recent sent prompts in empty composer' });
      }

      const closeBtn = uiBtn('ag-sag-btn', sag.drawerClose || 'Close', { 'data-testid': 'ag-sag-shortcuts-close' }, () => closeShortcutSheet());
      const bd = uiEl('div', 'ag-sag-shortcuts-modal', '', {
        'data-testid': 'ag-sag-shortcuts-modal',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'ag-sag-shortcuts-title',
      }, [
        uiEl('div', 'ag-sag-shortcuts-card', '', null, [
          uiEl('div', 'ag-sag-mermaid-head', '', null, [
            uiEl('strong', '', sag.scSheetTitle || 'agy-Sag Active Shortcuts', { id: 'ag-sag-shortcuts-title' }),
            closeBtn,
          ]),
          uiEl('div', 'ag-sag-shortcuts-list', '', null, rows.map((r) =>
            uiEl('div', 'ag-sag-shortcuts-row', '', null, [
              uiEl('kbd', 'ag-sag-kbd', r.keys),
              uiEl('span', '', r.desc),
            ])
          )),
        ]),
      ]);
      bd.addEventListener('click', (ev) => {
        if (ev?.target === bd) closeShortcutSheet();
      });
      doc.body.appendChild(bd);
      shortcutSheetEl = bd;
      shortcutSheetOpen = true;
      try { closeBtn.focus?.(); } catch {}
      return true;
    }

    function ensureNativeSettingsNavAnchor(sectionEl) {
      if (!doc || !sectionEl || destroyed) return;
      try {
        sectionEl.querySelectorAll?.('[data-testid="ag-sag-settings-nav-item"]')?.forEach?.((n) => safeRemove(n));
      } catch {}
      const dialog = sectionEl.closest?.('[role="dialog"]') || doc.querySelector?.('[role="dialog"]') || null;
      if (!dialog) return;
      const navCandidates =
        typeof dialog.querySelectorAll === 'function'
          ? Array.from(dialog.querySelectorAll('nav, aside') || [])
          : [dialog.querySelector?.('nav, aside')].filter(Boolean);
      const navHost =
        navCandidates.find((el) => el && !isNodeInside(sectionEl, el) && !el.closest?.('[data-ag-sag-owned="1"], .ag-sag-suite-panel')) ||
        null;
      if (!navHost) return;
      let navBtn = navHost.querySelector?.('[data-testid="ag-sag-settings-nav-item"]') || null;
      if (!navBtn) {
        navBtn = coexist.markOwnedNoTranslate(doc.createElement('button'));
        navBtn.type = 'button';
        navBtn.className = 'ag-sag-settings-nav-item';
        navBtn.setAttribute('data-testid', 'ag-sag-settings-nav-item');
        navBtn.textContent = 'agy-Sag';
        navBtn.addEventListener('click', (ev) => {
          ev?.preventDefault?.();
          ev?.stopPropagation?.();
          panelExpanded = true;
          writeUiState(EXPANDED_STORAGE_KEY, '1');
          refreshAllViews();
          try {
            mountedEl?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
          } catch {}
        });
        coexist.safeAppendChild(navHost, navBtn);
      }
      settingsNavEl = navBtn;
    }

    function isNodeInside(container, node) {
      if (!container || !node) return false;
      if (node === container) return true;
      if (typeof container.contains === 'function') {
        try {
          if (container.contains(node)) return true;
        } catch {}
      }
      let cur = node.parentElement || node.parentNode || null;
      let hops = 0;
      while (cur && hops < 64) {
        if (cur === container) return true;
        cur = cur.parentElement || cur.parentNode || null;
        hops += 1;
      }
      return false;
    }

    function isUserEditingInside(container) {
      if (!container || container.isConnected === false || !doc) return false;
      const act = doc.activeElement;
      if (!act || act === doc.body || act === doc.documentElement) return false;
      if (!isNodeInside(container, act)) return false;
      if (imeComposing) return true;
      const tag = String(act.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      return Boolean(act.isContentEditable || act.getAttribute?.('contenteditable') === 'true');
    }

    function renderIntoSettings({ fromObserver = false } = {}) {
      if (destroyed || !doc) return false;
      const settingsEl = doc.getElementById?.(PRISM_SETTINGS_SEC_ID);
      const modulesGroup = settingsEl?.querySelector?.(PRISM_MODULES_GROUP_SEL) || null;
      const prismAvailable = Boolean(settingsEl && modulesGroup);
      if (fromObserver && mountedEl && mountedEl.isConnected !== false) {
        const modeUnchanged =
          (mountedMode === 'prism' && prismAvailable && mountedEl.parentElement === modulesGroup) ||
          (mountedMode === 'native' && !prismAvailable);
        if (modeUnchanged) return true;
        if (isUserEditingInside(mountedEl)) return true;
      }
      ensureStyle();

      // Priority 1: Embed cleanly inside Obsidian Prism's Modules tab if #ag-cs-settings-sec exists
      if (prismAvailable) {
        doc.querySelectorAll?.(`[data-testid="${NATIVE_SECTION_TESTID}"]`)?.forEach?.((n) => safeRemove(n));
        safeRemove(settingsNavEl);
        settingsNavEl = null;
        let section = modulesGroup.querySelector?.(`[data-testid="${EMBED_SECTION_TESTID}"]`) || null;
        if (!section) {
          section = coexist.markOwnedNoTranslate(doc.createElement('div'));
          section.className = 'ag-sg-set-section';
          section.setAttribute('data-testid', EMBED_SECTION_TESTID);
          coexist.safeAppendChild(modulesGroup, section);
        }
        mountedEl = section;
        mountedMode = 'prism';
        if (fromObserver && isUserEditingInside(section)) return true;
        renderHub(section, { inPrism: true, inDrawer: false });
        return true;
      }

      // Priority 2: Standalone user -> mount cleanly in Antigravity's native Settings dialog
      const nativeAnchor = findNativeSettingsAnchor(doc);
      if (nativeAnchor) {
        let section = nativeAnchor.parent.querySelector?.(`[data-testid="${NATIVE_SECTION_TESTID}"]`) || null;
        if (!section) {
          section = coexist.markOwnedNoTranslate(doc.createElement('div'));
          section.className = 'space-y-2 ag-sg-native-section';
          section.setAttribute('data-testid', NATIVE_SECTION_TESTID);
          coexist.safeAppendChild(nativeAnchor.parent, section);
        }
        mountedEl = section;
        mountedMode = 'native';
        if (fromObserver && isUserEditingInside(section)) return true;
        renderHub(section, { inPrism: false, inDrawer: false });
        ensureNativeSettingsNavAnchor(section);
        return true;
      }

      const existingNative =
        mountedMode === 'native' && mountedEl && mountedEl.isConnected
          ? mountedEl
          : doc.querySelector?.(`[data-testid="${NATIVE_SECTION_TESTID}"]`) || null;
      if (existingNative && existingNative.isConnected) {
        mountedEl = existingNative;
        mountedMode = 'native';
        if (fromObserver && isUserEditingInside(existingNative)) return true;
        renderHub(existingNative, { inPrism: false, inDrawer: false });
        return true;
      }

      if (mountedEl && mountedEl.isConnected === false) {
        mountedEl = null;
        mountedMode = 'none';
      }
      return false;
    }

    function readHostLangSignature() {
      const html = doc?.documentElement;
      if (!html) return '';
      return [
        html.getAttribute?.('data-ag-cs-lang') || '',
        html.getAttribute?.('data-ag-sag-lang') || '',
        html.getAttribute?.('lang') || '',
      ].join('|');
    }

    function checkHostContextChange() {
      if (destroyed || !doc?.documentElement) return;
      const curLang = readHostLangSignature();
      const curTheme = themeSignature();
      if (curLang === lastLang && curTheme === lastTheme) return false;
      const languageChanged = curLang !== lastLang;
      lastLang = curLang;
      lastTheme = curTheme;
      try { options.onHostContextChange?.({ lang: curLang, theme: curTheme }); } catch {}
      lastLang = readHostLangSignature();
      if (languageChanged) refreshAllViews({ deferIfComposing: true });
      else refreshThemePreviews();
      return languageChanged;
    }

    function sync() {
      if (destroyed) return false;
      if (applyingTheme) return Boolean(mountedEl);
      if (!checkHostContextChange()) refreshAllViews({ deferIfComposing: true });
      return Boolean(mountedEl);
    }

    function isVisibleOverlayNode(node) {
      if (typeof coexist?.isVisibleNode === 'function') return coexist.isVisibleNode(node);
      return Boolean(node && node.isConnected !== false && !node.hidden && node.style?.display !== 'none');
    }

    function hasHigherOverlayOpen() {
      if (!doc || typeof doc.querySelectorAll !== 'function') return false;
      try {
        const specific = [
          '[data-testid="ag-sag-pl-backdrop"]',
          '[data-testid="ag-sag-vault-backdrop"]',
          '[data-testid="ag-sag-rnav-outline"]',
          '[data-testid="ag-sag-rnav-mermaid"]',
          '[data-testid="ag-sag-ctx-menu"]',
        ];
        for (const sel of specific) {
          const nodes = doc.querySelectorAll(sel) || [];
          for (let i = 0; i < nodes.length; i += 1) {
            if (isVisibleOverlayNode(nodes[i])) return true;
          }
        }
        const dialogs = doc.querySelectorAll('[role="dialog"][aria-modal="true"]') || [];
        for (let i = 0; i < dialogs.length; i += 1) {
          const d = dialogs[i];
          if (!isVisibleOverlayNode(d)) continue;
          if (d === drawerEl || d === shortcutSheetEl) continue;
          if (drawerEl?.contains?.(d) || shortcutSheetEl?.contains?.(d)) continue;
          return true;
        }
      } catch {}
      return false;
    }

    function trapTabKey(ev, container) {
      if (typeof coexist?.trapDialogTab === 'function') {
        coexist.trapDialogTab(doc, container, ev);
        return;
      }
      if (!container) return;
      const list = Array.from(container.querySelectorAll?.('button,[href],input,select,textarea,summary,[tabindex]') || [])
        .filter((el) => el && !el.disabled && el.getAttribute?.('tabindex') !== '-1' && isVisibleOverlayNode(el));
      if (!list.length) { ev.preventDefault?.(); return; }
      const idx = list.indexOf(doc?.activeElement);
      const nextIdx = ev.shiftKey ? (idx <= 0 ? list.length - 1 : idx - 1) : (idx < 0 || idx >= list.length - 1 ? 0 : idx + 1);
      ev.preventDefault?.(); ev.stopPropagation?.();
      try { list[nextIdx]?.focus?.(); } catch {}
    }

    function bindShortcuts() {
      if (!doc || typeof doc.addEventListener !== 'function') return;
      if (options.bindDrawerShortcut === false) return;
      const isImsComposingEv = (ev) => Boolean(ev?.isComposing || ev?.keyCode === 229 || imeComposing);
      const chordHandler = (ev) => {
        if (destroyed || !ev || ev.defaultPrevented || isImsComposingEv(ev)) return;
        if (ev.key === 'Tab' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
          if (shortcutSheetOpen && shortcutSheetEl) {
            trapTabKey(ev, shortcutSheetEl);
            return;
          }
          if (drawerOpen && drawerEl && !hasHigherOverlayOpen()) {
            trapTabKey(ev, drawerEl);
            return;
          }
        }
        if ((ev.ctrlKey || ev.metaKey) && ev.altKey && ev.shiftKey && (ev.key === '/' || ev.key === '?' || ev.code === 'Slash')) {
          ev.preventDefault?.();
          ev.stopPropagation?.();
          if (shortcutSheetOpen) closeShortcutSheet();
          else openShortcutSheet();
          return;
        }
        if ((ev.ctrlKey || ev.metaKey) && ev.altKey && !ev.shiftKey && (ev.key === ',' || ev.code === 'Comma')) {
          ev.preventDefault?.();
          ev.stopPropagation?.();
          if (drawerOpen) closeDrawer();
          else openDrawer();
        }
      };
      const escapeHandler = (ev) => {
        if (destroyed || !ev || ev.defaultPrevented || ev.key !== 'Escape' || isImsComposingEv(ev)) return;
        if (shortcutSheetOpen) {
          ev.preventDefault?.();
          ev.stopPropagation?.();
          closeShortcutSheet();
          return;
        }
        if (drawerOpen && !hasHigherOverlayOpen()) {
          ev.preventDefault?.();
          ev.stopPropagation?.();
          closeDrawer();
        }
      };
      doc.addEventListener('keydown', chordHandler, true);
      doc.addEventListener('keydown', escapeHandler, false);
      keydownCleanup = () => {
        doc.removeEventListener('keydown', chordHandler, true);
        doc.removeEventListener('keydown', escapeHandler, false);
      };
    }

    function bindCompositionGuards() {
      if (!doc || compositionCleanup || typeof doc.addEventListener !== 'function') return;
      const onCompStart = () => { imeComposing = true; };
      const onCompEnd = () => {
        imeComposing = false;
        if (deferredHubRefresh && !destroyed) {
          deferredHubRefresh = false;
          refreshAllViews();
        }
      };
      const onFocusOut = () => {
        if (imeComposing && !coexist?.isComposing?.(doc?.activeElement)) {
          imeComposing = false;
        }
        if (deferredHubRefresh && !destroyed && !imeComposing) {
          deferredHubRefresh = false;
          refreshAllViews();
        }
      };
      doc.addEventListener('compositionstart', onCompStart, true);
      doc.addEventListener('compositionend', onCompEnd, true);
      doc.addEventListener('focusout', onFocusOut, true);
      compositionCleanup = () => {
        doc.removeEventListener?.('compositionstart', onCompStart, true);
        doc.removeEventListener?.('compositionend', onCompEnd, true);
        doc.removeEventListener?.('focusout', onFocusOut, true);
      };
    }

    function startObservers() {
      if (!doc) return;
      bindCompositionGuards();
      const scheduleDomRender = () => {
        if (domDebounceTimer) clearTimeout(domDebounceTimer);
        domDebounceTimer = setTimeout(() => {
          domDebounceTimer = null;
          if (!destroyed && !coexist.isWindowHibernated(doc, win, false)) {
            renderIntoSettings({ fromObserver: true });
          }
        }, 250);
        domDebounceTimer?.unref?.();
      };
      const runHtmlSync = () => {
        if (destroyed || coexist.isWindowHibernated(doc, win, false)) return;
        if (htmlSyncInFlight) {
          htmlSyncQueued = true;
          return;
        }
        htmlSyncInFlight = true;
        try {
          checkHostContextChange();
        } finally {
          htmlSyncInFlight = false;
          if (htmlSyncQueued && !destroyed) {
            htmlSyncQueued = false;
            if (typeof queueMicrotask === 'function') queueMicrotask(runHtmlSync);
            else Promise.resolve().then(runHtmlSync);
          }
        }
      };
      const scheduleHtmlSync = () => {
        if (destroyed || coexist.isWindowHibernated(doc, win, false)) return;
        if (typeof win?.requestAnimationFrame === 'function') {
          if (htmlRaf) return;
          htmlRaf = win.requestAnimationFrame(() => {
            htmlRaf = 0;
            runHtmlSync();
          });
          return;
        }
        runHtmlSync();
      };
      const HTML_ATTR_FILTER = ['data-ag-sag-lang', 'data-ag-sag-theme-resolved', 'data-ag-sag-theme-colors', 'data-ag-cs-lang', 'data-ag-cs-theme', 'data-ag-cs-style', 'lang'];
      try {
        if (!domObserver && !domBusUnsub) {
          const domBus = coexist?.getDomMutationBus?.(doc, win);
          if (domBus && typeof domBus.subscribe === 'function') {
            try {
              domBusUnsub = domBus.subscribe(
                'prism-bridge-dom',
                (_muts, meta) => {
                  if (destroyed) return;
                  if (!meta?.woken && coexist.isWindowHibernated(doc, win, false)) return;
                  scheduleDomRender();
                },
                { wakeOnResume: true }
              );
            } catch {
              domBusUnsub = null;
            }
          }
          if (!domBusUnsub && typeof win?.MutationObserver === 'function') {
            domObserver = new win.MutationObserver((muts) => {
              if (destroyed || coexist.isWindowHibernated(doc, win, false)) return;
              if (typeof coexist.isMutationOwnedOnly === 'function') {
                if (coexist.isMutationOwnedOnly(muts)) return;
              } else {
                const relevant = (muts || []).some((m) => {
                  const t = m?.target;
                  if (
                    t?.getAttribute?.('data-ag-sg-owned') === '1' ||
                    t?.getAttribute?.('data-ag-sag-owned') === '1' ||
                    t?.closest?.('[data-ag-sg-owned="1"], [data-ag-sag-owned="1"]')
                  ) {
                    return false;
                  }
                  return true;
                });
                if (!relevant) return;
              }
              scheduleDomRender();
            });
            const rootNode = doc.body || doc.documentElement;
            if (rootNode) domObserver.observe(rootNode, { childList: true, subtree: true });
          }
        }
        if (!htmlObserver && !htmlBusUnsub && doc.documentElement) {
          const attrBus = coexist?.getHtmlAttrBus?.(doc, win);
          if (attrBus && typeof attrBus.subscribe === 'function') {
            try {
              htmlBusUnsub = attrBus.subscribe(
                'prism-bridge-html',
                (_changedAttrs, meta) => {
                  if (destroyed) return;
                  if (!meta?.woken && coexist.isWindowHibernated(doc, win, false)) return;
                  scheduleHtmlSync();
                },
                { attributeFilter: HTML_ATTR_FILTER, wakeOnResume: true }
              );
            } catch {
              htmlBusUnsub = null;
            }
          }
          if (!htmlBusUnsub && typeof win?.MutationObserver === 'function') {
            htmlObserver = new win.MutationObserver(() => {
              if (!destroyed && !coexist.isWindowHibernated(doc, win, false)) scheduleHtmlSync();
            });
            htmlObserver.observe(doc.documentElement, {
              attributes: true,
              attributeFilter: HTML_ATTR_FILTER,
            });
          }
        }
      } catch {}
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      drawerOpen = false;
      if (domDebounceTimer) {
        try { clearTimeout(domDebounceTimer); } catch {}
        domDebounceTimer = null;
      }
      if (flashTimer) {
        try { clearTimeout(flashTimer); } catch {}
        flashTimer = null;
      }
      if (flashTargetEl) {
        try { flashTargetEl.removeAttribute?.('data-ag-sag-flash'); } catch {}
        flashTargetEl = null;
      }
      if (htmlRaf && typeof win?.cancelAnimationFrame === 'function') {
        try { win.cancelAnimationFrame(htmlRaf); } catch {}
      }
      htmlRaf = 0;
      htmlSyncInFlight = false;
      htmlSyncQueued = false;
      if (keydownCleanup) {
        try { keydownCleanup(); } catch {}
        keydownCleanup = null;
      }
      if (compositionCleanup) {
        try { compositionCleanup(); } catch {}
        compositionCleanup = null;
      }
      imeComposing = false;
      if (domBusUnsub) {
        try { domBusUnsub(); } catch {}
        domBusUnsub = null;
      }
      if (htmlBusUnsub) {
        try { htmlBusUnsub(); } catch {}
        htmlBusUnsub = null;
      }
      try { domObserver?.disconnect?.(); } catch {}
      try { htmlObserver?.disconnect?.(); } catch {}
      domObserver = htmlObserver = null;
      safeRemove(mountedEl);
      safeRemove(drawerBackdropEl);
      closeShortcutSheet();
      safeRemove(settingsNavEl);
      settingsNavEl = null;
      if (typeof coexist?.releaseCoreStyle === 'function') coexist.releaseCoreStyle(styleState);
      else safeRemove(styleState.createdStyleEl);
      try {
        doc?.querySelectorAll?.(
          `[data-testid="${EMBED_SECTION_TESTID}"], [data-testid="${NATIVE_SECTION_TESTID}"], [data-testid="${DRAWER_BACKDROP_TESTID}"], [data-testid="ag-sag-shortcuts-modal"], [data-testid="ag-sag-settings-nav-item"]`
        )?.forEach?.((n) => safeRemove(n));
      } catch {}
      mountedEl = drawerBackdropEl = drawerEl = drawerBodyEl = null;
      mountedMode = 'none';
    }

    lastLang = readHostLangSignature();
    lastTheme = themeSignature();
    bindCompositionGuards();
    bindShortcuts();
    renderIntoSettings();
    if (options.autoObserve !== false) startObservers();

    return {
      sync,
      renderHub,
      openDrawer,
      closeDrawer,
      isDrawerOpen: () => drawerOpen,
      openShortcutSheet,
      closeShortcutSheet,
      isShortcutSheetOpen: () => shortcutSheetOpen,
      getActiveSubTab: () => activeSubTab,
      setActiveSubTab: (tabId) => {
        showSetting(tabId, tabId === 'nov' ? 'nov' : null, drawerOpen ? drawerBodyEl : mountedEl);
        return true;
      },
      isExpanded: () => panelExpanded,
      setExpanded: (expanded) => {
        panelExpanded = Boolean(expanded);
        writeUiState(EXPANDED_STORAGE_KEY, panelExpanded ? '1' : '0');
        refreshAllViews();
        return panelExpanded;
      },
      detectEnvironment: () => detectPrismEnvironment(doc, win),
      getDebugState: () => ({
        destroyed,
        embedded: Boolean(mountedEl && mountedEl.isConnected !== false),
        mountedMode: mountedEl && mountedEl.isConnected !== false ? mountedMode : 'none',
        drawerOpen,
        activeSubTab,
        panelExpanded,
        env: detectPrismEnvironment(doc, win),
      }),
      destroy,
    };
  }

  return {
    PRISM_SETTINGS_SEC_ID,
    PRISM_MODULES_GROUP_SEL,
    EMBED_SECTION_TESTID,
    NATIVE_SECTION_TESTID,
    DRAWER_BACKDROP_TESTID,
    DRAWER_TESTID,
    SUBTAB_IDS,
    LEGACY_TAB_MAP,
    normalizeSubTab,
    detectPrismEnvironment,
    findNativeSettingsAnchor,
    createPrismBridgeController,
  };
});
