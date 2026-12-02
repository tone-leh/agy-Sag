// agy-Sag — Settings Hub Tab: UI & Theme Studio (UMD, zero runtime deps)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSagSettingsTabUi = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  const localeChoices = (t) => [
      ['auto', t('hostI18nAuto', 'Auto Detect')],
      ['en', t('hostI18nOrig', 'English')],
      ['zh-CN', '简体中文 (zh-CN)'],
      ['zh-TW', '繁體中文 (zh-TW)'],
      ['ja', '日本語 (ja)'],
      ['ko', '한국어 (ko)'],
      ['es', 'Español (es)'],
      ['fr', 'Français (fr)'],
      ['de', 'Deutsch (de)'],
      ['ru', 'Русский (ru)'],
      ['pt-BR', 'Português (pt-BR)'],
    ];

  function renderUiTab(pane, ctx) {
    const {
      doc,
      win,
      coexist,
      i18n,
      options,
      cfg,
      t,
      el,
      btn: mkBtn,
      mkChip,
      mkSwitch,
      mkSuiteRow,
      updateConfig,
      resolveDep,
      downloadJsonPayload,
      getMountedRoots,
      uiState,
    } = ctx;
    const mkActionBtn = ctx.mkActionBtn || ((o) => mkChip({ ...o, active: false }));

    const sel = el('select', 'ag-sag-select', '', { 'data-testid': 'ag-sag-host-locale-select' },
      localeChoices(t).map(([code, label]) => el('option', '', label, { value: code, selected: (cfg.hostI18nLocale || 'auto') === code }))
    );
    sel.value = cfg.hostI18nLocale || 'auto';
    sel.addEventListener('change', (ev) => {
      const nextLoc = ev?.target?.value || sel.value || 'auto';
      updateConfig({ hostI18nLocale: nextLoc, modules: { ...cfg.modules, hostI18n: nextLoc !== 'en' } });
    });
    const langCtrl = el('div', 'ag-sag-ext-grid', '', null, [
      sel,
      mkChip({
        label: cfg.hostI18nConflictPolicy === 'takeover' ? t('conflictTakeover') : t('conflictYield'),
        active: cfg.hostI18nConflictPolicy === 'takeover',
        attr: 'data-ag-sag-i18n-policy',
        val: cfg.hostI18nConflictPolicy || 'yield',
        onClick: () => updateConfig({ hostI18nConflictPolicy: cfg.hostI18nConflictPolicy === 'takeover' ? 'yield' : 'takeover' }),
      }),
    ]);


    // 2. One-Click Visual Atmosphere Looks (8 curated combinations) + Auto Dark/Light Pairing
    const themeStudioMod = resolveDep('__agSagThemeStudio', './theme-studio.js');
    const themePresetMap = themeStudioMod?.THEME_PRESETS || {};
    let themeOn = Boolean(cfg.modules?.themeStudio);
    const pick = (patch) => {
      const current = ctx.getConfig();
      const motionReduced =
        current.themeStreamFade === false &&
        current.themeSmoothCaret === false &&
        (current.themeAmbientGlow || 'subtle') === 'off';
      const nextPatch = { ...patch };
      if (motionReduced && nextPatch.themeAmbientGlow !== undefined) {
        nextPatch.themeAmbientGlow = 'off';
      }
      const touchesTheme = Object.keys(nextPatch).some((k) => k !== 'themePreset');
      const isDisableNative = nextPatch.themePreset === 'native' && !touchesTheme;
      ctx.updateTheme({
        ...nextPatch,
        themeUserDisabled: isDisableNative,
        ...(nextPatch.themePreset && nextPatch.themePreset !== 'native' && nextPatch.themeAutoPair === undefined ? { themeAutoPair: false } : {}),
        modules: {
          ...current.modules,
          themeStudio: isDisableNative ? false : (nextPatch.themePreset !== undefined || touchesTheme || Boolean(current.modules?.themeStudio)),
        },
      });
    };
    const dotEl = (cls, hex) => {
      const s = el('span', cls);
      if (s.style && hex) s.style.background = hex;
      return s;
    };
    const lookDefs = [
      ['prism-obsidian', t('lookPrismObsidian', 'Obsidian Optics'), ['#0b0b0e', '#669df6']],
      ['claude-warm', t('lookClaudeWarm', 'Warm Study'), ['#141413', '#d97757']],
      ['daylight-studio', t('lookDaylightStudio', 'Daylight Crystal'), ['#f4f7fb', '#2563eb']],
      ['matcha-note', t('lookMatchaNote', 'Matcha Journal'), ['#f6f8f3', '#437352']],
      ['phantom-pop', t('lookPhantomPop', 'Phantom Pop'), ['#101014', '#e11d48']],
      ['doodle-ink', t('lookDoodleInk', 'Doodle Ink'), ['#fdfcf7', '#d43544']],
      ['pixel-geek', t('lookPixelGeek', 'Pixel Terminal'), ['#0e1117', '#38f28b']],
      ['aurora-liquid', t('lookAuroraLiquid', 'Aurora Liquid'), ['#0b1120', '#70d6ff']],
    ];
    const lookRow = el('div', 'ag-sag-look-row', '', null, lookDefs.map(([lid, lLbl, dots]) => {
      const patch = themeStudioMod?.resolveLookPresetPatch ? themeStudioMod.resolveLookPresetPatch(lid) : null;
      const isLookMatch = themeStudioMod?.matchesLookPreset ? themeStudioMod.matchesLookPreset(cfg, lid) : false;
      return mkBtn('ag-sag-look-chip', '', { 'data-ag-sag-look': lid, 'aria-pressed': String(isLookMatch) }, () => { if (patch) pick(patch); }, false, [
        el('span', 'ag-sag-swatch-dots', '', null, dots.map((c) => dotEl('ag-sag-swatch-dot', c))),
        el('span', '', lLbl),
      ]);
    }));
    // 3. Visual Theme Swatch Gallery (Standalone Restore Native + 15 grouped dark / light / stylized skins)
    const themeLabels = {
      native: t('themeNative', 'Native'),
      'obsidian-prism': t('themeObsidianPrism', 'Obsidian Dark'),
      'warm-basalt': t('themeWarmBasalt', 'Warm Basalt'),
      'midnight-ink': t('themeMidnight', 'Midnight Ink'),
      'nord-frost': t('themeNord', 'Nord Frost'),
      'oled-pure': t('themeOled', 'OLED Pure'),
      'tokyo-night': t('themeTokyoNight', 'Tokyo Night'),
      'catppuccin-mocha': t('themeCatppuccin', 'Catppuccin Mocha'),
      'crystal-day': t('themeCrystalDay', 'Crystal Day'),
      'warm-paper': t('themeWarmPaper', 'Warm Paper'),
      'rose-dawn': t('themeRoseDawn', 'Rosé Dawn'),
      'matcha-journal': t('themeMatchaJournal', 'Matcha Journal'),
      'phantom-crimson': t('themePhantomCrimson', 'Phantom Crimson'),
      'doodle-sketch': t('themeDoodleSketch', 'Doodle Sketch'),
      'pixel-terminal': t('themePixelTerminal', 'Pixel Terminal'),
      'aurora-glass': t('themeAuroraGlass', 'Aurora Glass'),
    };
    const gallerySections = [
      [t('themeGroupDark', 'Classic Dark'), ['obsidian-prism', 'warm-basalt', 'midnight-ink', 'nord-frost', 'oled-pure', 'tokyo-night', 'catppuccin-mocha']],
      [t('themeGroupLight', 'Classic Light'), ['crystal-day', 'warm-paper', 'rose-dawn']],
      [t('themeGroupStyle', 'Stylized Aesthetics'), ['matcha-journal', 'phantom-crimson', 'doodle-sketch', 'pixel-terminal', 'aurora-glass']],
    ];
    const galleryKids = [
      el('div', 'ag-sag-gallery-bar', '', null, [
        mkChip({
          label: t('themeNativeRestore', 'Restore Host Native'),
          active: !themeOn || (cfg.themePreset || 'native') === 'native',
          attr: 'data-ag-sag-theme',
          val: 'native',
          onClick: () => pick({ themePreset: 'native', themeAutoPair: false, themeAccent: 'follow' }),
        }),
      ]),
    ];
    for (const [grpTitle, ids] of gallerySections) {
      galleryKids.push(el('div', 'ag-sag-theme-group-label', grpTitle));
      galleryKids.push(el('div', 'ag-sag-swatch-grid', '', null, ids.map((tid) => {
        const swatches = themePresetMap[tid]?.swatches || ['#18181b', '#27272a', '#38bdf8'];
        return mkBtn('ag-sag-swatch-card', '', {
          'data-ag-sag-theme': tid,
          'aria-pressed': String(themeOn && (cfg.themePreset || 'native') === tid),
        }, () => pick({ themePreset: tid }), false, [
          el('span', 'ag-sag-swatch-dots', '', null, swatches.map((h) => dotEl('ag-sag-swatch-dot', h))),
          el('span', 'ag-sag-swatch-name', themeLabels[tid] || tid),
        ]);
      })));
    }
    const gallery = el('div', 'ag-sag-theme-gallery', '', null, galleryKids);
    const name = el('strong', '', '', { 'data-testid': 'ag-sag-current-theme', 'aria-live': 'polite' });
    const surfaceVars = ['--sidebar', '--content', '--card'];
    const previewPill = el('span', 'ag-sag-theme-preview-pill');
    const tiles = [
      el('span', 'ag-sag-theme-preview-col', '', null, [
        el('span', 'ag-sag-theme-preview-bar', '', { style: 'width:76%' }),
        el('span', 'ag-sag-theme-preview-bar', '', { style: 'width:58%' }),
        el('span', 'ag-sag-theme-preview-bar', '', { style: 'width:68%' }),
      ]),
      el('span', 'ag-sag-theme-preview-col', '', null, [
        el('span', 'ag-sag-theme-preview-bar', '', { style: 'width:82%' }),
        el('span', 'ag-sag-theme-preview-bar', '', { style: 'width:60%' }),
        previewPill,
      ]),
      el('span', 'ag-sag-theme-preview-col', '', null, [
        el('span', 'ag-sag-theme-preview-bar', '', { style: 'width:88%' }),
        el('span', 'ag-sag-theme-preview-bar', '', { style: 'width:54%' }),
      ]),
    ];
    const surfaces = el('div', 'ag-sag-theme-preview', '', { 'aria-hidden': 'true' }, tiles);
    const hint = el('span', '', '', { 'data-testid': 'ag-sag-pair-hint' });
    const preview = el('div', 'ag-sag-pack-ctrl ag-sag-theme-summary', '', null, [
      el('div', 'ag-sag-theme-summary-text', '', null, [name, hint]),
      surfaces,
    ]);
    const pairLabel = t('themeAutoPairLabel');
    const pair = mkSwitch({
      title: pairLabel,
      attr: 'data-ag-sag-theme-autopair', val: cfg.themeAutoPair ? '1' : '0',
      onClick: () => pick({ themeAutoPair: !ctx.getConfig().themeAutoPair }),
    });
    const pairRow = mkSuiteRow(
      pairLabel,
      t('themeAutoPairDesc', 'Switch light/dark variants automatically when choosing a skin'),
      pair,
      { searchExtra: 'themeAutoPair' }
    );
    const pairLabelSpan = pairRow.querySelector?.('.ag-sag-suite-label span');
    pane.appendChild(preview);
    pane.appendChild(pairRow);
    pane.appendChild(mkSuiteRow(t('hostI18nLabel'), t('hostI18nDesc'), langCtrl, { searchExtra: 'hostI18n locale language' }));
    pane.appendChild(
      mkSuiteRow(
        t('themeLabel'),
        t('themeSkinDesc', 'Changes window background, sidebar, cards, and accent color'),
        gallery,
        { stacked: true, searchExtra: 'theme' }
      )
    );
    pane.appendChild(
      mkSuiteRow(
        t('themeLookLabel'),
        t('themeLookDesc', 'One-click combo of color skin, card material, corners, and typography'),
        lookRow,
        { stacked: true, searchExtra: 'look' }
      )
    );

    const syncTheme = () => {
      const current = ctx.getConfig();
      Object.assign(cfg, current);
      themeOn = Boolean(current.modules?.themeStudio);
      const html = doc.documentElement;
      const active = html?.getAttribute?.('data-ag-sag-theme-colors') === 'active';
      const prism = themeStudioMod?.detectPrismTheme(doc) && !(active && current.themeConflictPolicy === 'takeover');
      const selectedPreset = themeOn ? (current.themePreset || 'native') : 'native';
      const effective = active ? html.getAttribute('data-ag-sag-theme-resolved') : 'native';
      const selectedName = themeLabels[selectedPreset] || selectedPreset;
      const effectiveName = prism ? 'Obsidian Prism' : themeLabels[effective] || themeLabels.native;
      if (prism) {
        name.textContent = i18n.formatTemplate(
          t('themePrismSelectedFmt', 'Selected: {selected} · Active: {active}'),
          { selected: selectedName, active: effectiveName }
        );
        hint.textContent = t('themePrismTypoNote', 'External theme plugin manages colors; typography, corners, and spacing below stay active.');
      } else if (active && selectedPreset !== effective) {
        name.textContent = i18n.formatTemplate(
          t('themePairedActiveFmt', 'Active: {effective} (auto-paired from {selected})'),
          { effective: effectiveName, selected: selectedName }
        );
        hint.textContent = t('themeManagedSag');
      } else {
        name.textContent = i18n.formatTemplate(t('themeUsing'), { name: effectiveName });
        hint.textContent = active
          ? t('themeManagedSag')
          : t('themeHintNativeDesc', 'Host default style is active; pick any skin or bundle below to customize.');
      }
      hint.hidden = !hint.textContent;
      if (pairLabelSpan) {
        const spec = themePresetMap[selectedPreset];
        const pairSpec = spec?.pairId ? themePresetMap[spec.pairId] : null;
        if (pairSpec) {
          const pName = themeLabels[pairSpec.id] || pairSpec.label || pairSpec.id;
          pairLabelSpan.textContent = `${t('themeAutoPairDesc')} (${i18n.formatTemplate(t('themeAutoPairPairFmt', 'Pairs: {a} ↔ {b}'), { a: selectedName, b: pName })})`;
        } else if (!themeOn || selectedPreset === 'native') {
          pairLabelSpan.textContent = `${t('themeAutoPairDesc')} (${t('themeAutoPairPickHint', 'Pick a color skin below to enable pairing')})`;
        } else {
          pairLabelSpan.textContent = t('themeAutoPairDesc');
        }
        pair.disabled = !pairSpec;
        pair.setAttribute('aria-disabled', String(!pairSpec));
      }
      const hasPairableSkin = Boolean(themePresetMap[selectedPreset]?.pairId);
      const vars = active && themeStudioMod.buildEffectiveVars(themePresetMap[effective], current.themeAccent,
        themeStudioMod.detectHostColorScheme(doc, win));
      tiles.forEach((tile, index) => {
        const key = surfaceVars[index];
        if (tile.style) tile.style.backgroundColor = vars?.[key] || `var(${key},var(--background))`;
      });
      if (previewPill.style) previewPill.style.backgroundColor = vars?.['--primary'] || 'var(--primary,#2563eb)';
      if (surfaces.style) surfaces.style.borderBottomColor = vars?.['--primary'] || 'var(--primary,#2563eb)';
      pair.setAttribute('aria-checked', String(themeOn && hasPairableSkin && Boolean(current.themeAutoPair)));
      pair.setAttribute('data-ag-sag-theme-autopair', hasPairableSkin && current.themeAutoPair ? '1' : '0');
      reduce.setAttribute('aria-checked', String(themeOn && current.themeStreamFade === false && current.themeSmoothCaret === false && current.themeAmbientGlow === 'off'));
      const values = {
        accent: current.themeAccent, surface: current.themeSurface, corners: current.themeCorners,
        density: current.themeDensity, 'code-font': current.themeCodeFont, 'chat-font': current.themeChatFont,
        glow: current.themeAmbientGlow,
      };
      for (const [key, value] of Object.entries(values)) {
        const attr = `data-ag-sag-theme-${key}`;
        for (const chip of appearance.querySelectorAll(`[${attr}]`)) {
          chip.setAttribute('aria-pressed', String(themeOn && chip.getAttribute(attr) === value));
        }
      }
      for (const [key, value] of [['ligatures', current.themeCodeLigatures], ['stream-fade', current.themeStreamFade !== false], ['smooth-caret', current.themeSmoothCaret !== false]]) {
        appearance.querySelector(`[data-ag-sag-theme-${key}]`)?.setAttribute('aria-pressed', String(themeOn && Boolean(value)));
      }
      for (const card of gallery.querySelectorAll('[data-ag-sag-theme]')) {
        card.setAttribute('aria-pressed', String(!prism && card.getAttribute('data-ag-sag-theme') === effective));
      }
      for (const chip of lookRow.querySelectorAll('[data-ag-sag-look]')) {
        const id = chip.getAttribute('data-ag-sag-look');
        const selected = !prism && themeStudioMod.matchesLookPreset(current, id) &&
          themeStudioMod.resolveLookPresetPatch(id).themePreset === effective;
        chip.setAttribute('aria-pressed', String(selected));
      }
    };

    // 4. Accent Tone Override (7 options with color dots)
    const appearance = ctx.fold('appearance', t('themeAdvSummary'));
    const accRow = el('div', 'ag-sag-ext-grid', '', null, [
      ['follow', t('accentFollow', 'Theme Default'), null],
      ['cobalt', t('accentCobalt', 'Cobalt'), '#3b82f6'],
      ['iris', t('accentIris', 'Iris'), '#8b5cf6'],
      ['amber', t('accentAmber', 'Amber'), '#f59e0b'],
      ['emerald', t('accentEmerald', 'Emerald'), '#10b981'],
      ['rose', t('accentRose', 'Rose'), '#f43f5e'],
      ['mono', t('accentMono', 'Titanium Mono'), '#94a3b8'],
    ].map(([aid, aLbl, hex]) => {
      const chip = mkChip({
        label: aLbl,
        active: themeOn && (cfg.themeAccent || 'follow') === aid,
        attr: 'data-ag-sag-theme-accent',
        val: aid,
        onClick: () =>
          updateConfig({
            themeAccent: aid,
            modules: { ...cfg.modules, themeStudio: true },
          }),
      });
      if (hex) {
        const dot = dotEl('ag-sag-accent-dot', hex);
        chip.insertBefore ? chip.insertBefore(dot, chip.firstChild) : chip.appendChild(dot);
      }
      return chip;
    }));
    appearance.appendChild(
      mkSuiteRow(t('themeAccentLabel', 'Accent Tone Override'), t('themeAccentDesc', ''), accRow, {
        stacked: true,
        searchExtra: 'themeAccent accent cobalt iris amber emerald rose mono',
      })
    );

    const mkLabeledSubRow = (subTitle, chips) =>
      el('div', 'ag-sag-subrow', '', null, [
        el('span', 'ag-sag-subrow-label', subTitle),
        el('div', 'ag-sag-ext-grid', '', null, chips),
      ]);

    const mkOptChips = (attr, key, cur, items, extraPatch = {}) =>
      items.map(([v, label]) =>
        mkChip({
          label,
          active: themeOn && cur === v,
          attr,
          val: v,
          onClick: () => updateConfig({ [key]: v, ...extraPatch, modules: { ...cfg.modules, themeStudio: true } }),
        })
      );

    // 5. Surface Material, Corners & Density
    const surfWrap = el('div', 'ag-sag-theme-gallery', '', null, [
      mkLabeledSubRow(
        t('themeSubSurface', 'Surface'),
        mkOptChips('data-ag-sag-theme-surface', 'themeSurface', cfg.themeSurface || 'smoked', [
          ['clean', t('surfaceClean', 'Clean Native')],
          ['smoked', t('surfaceSmoked', 'Smoked Facets')],
          ['paper', t('surfacePaper', 'Paper & Ink')],
          ['glass', t('surfaceGlass', 'Aurora Glass')],
        ])
      ),
      mkLabeledSubRow(
        t('themeSubCorners', 'Corners'),
        mkOptChips('data-ag-sag-theme-corners', 'themeCorners', cfg.themeCorners || 'balanced', [
          ['sharp', t('cornerSharp', 'Sharp')],
          ['balanced', t('cornerBalanced', 'Balanced')],
          ['soft', t('cornerSoft', 'Soft')],
          ['pill', t('cornerPill', 'Pill')],
        ])
      ),
      mkLabeledSubRow(
        t('themeSubDensity', 'Density'),
        mkOptChips('data-ag-sag-theme-density', 'themeDensity', cfg.themeDensity || 'balanced', [
          ['compact', t('densityCompact', 'Compact')],
          ['balanced', t('densityBalanced', 'Balanced')],
          ['comfortable', t('densityComfortable', 'Comfortable')],
        ])
      ),
    ]);
    appearance.appendChild(
      mkSuiteRow(t('themeSurfaceLabel', 'Surface Material, Corners & Density'), t('themeSurfaceDesc', ''), surfWrap, {
        stacked: true,
        searchExtra: 'themeSurface smoked paper glass themeCorners sharp balanced soft pill themeDensity',
      })
    );

    // 6. Code Font, Reading Motion Toggles & 0fps Horizon Glow
    const fmWrap = el('div', 'ag-sag-theme-gallery', '', null, [
      mkLabeledSubRow(
        t('themeSubCodeFont', 'Code Font'),
        mkOptChips('data-ag-sag-theme-code-font', 'themeCodeFont', cfg.themeCodeFont || 'default', [
          ['default', t('codeFontDefault', 'Default Mono')],
          ['jetbrains', t('codeFontJetbrains', 'JetBrains')],
          ['cascadia', t('codeFontCascadia', 'Cascadia')],
          ['fira', t('codeFontFira', 'Fira Code')],
          ['sfmono', t('codeFontSfmono', 'SF Mono')],
          ['sarasa', t('codeFontSarasa', 'Sarasa SC')],
        ])
      ),
      mkLabeledSubRow(t('themeSubMotion', 'Motion Toggles'), [
        ['data-ag-sag-theme-ligatures', 'themeCodeLigatures', Boolean(cfg.themeCodeLigatures), t('themeLigatures', 'Ligatures')],
        ['data-ag-sag-theme-stream-fade', 'themeStreamFade', cfg.themeStreamFade !== false, t('themeStreamFade', 'Smooth reply reveal')],
        ['data-ag-sag-theme-smooth-caret', 'themeSmoothCaret', cfg.themeSmoothCaret !== false, t('themeSmoothCaret', 'Smooth Caret')],
      ].map(([attr, key, on, label]) =>
        mkChip({
          label,
          active: themeOn && on,
          attr,
          val: on ? '1' : '0',
          onClick: () => updateConfig({ [key]: !on, modules: { ...cfg.modules, themeStudio: true } }),
        })
      )),
      mkLabeledSubRow(
        t('themeSubGlow', 'Horizon Glow'),
        mkOptChips('data-ag-sag-theme-glow', 'themeAmbientGlow', cfg.themeAmbientGlow || 'subtle', [
          ['off', t('themeGlowOff', 'Glow: Off')],
          ['subtle', t('themeGlowSubtle', 'Glow: Subtle')],
          ['vivid', t('themeGlowVivid', 'Glow: Vivid')],
        ])
      ),
    ]);
    appearance.appendChild(
      mkSuiteRow(t('themeFontMotionLabel', 'Code Font & Reading Motion'), t('themeFontMotionDesc', ''), fmWrap, {
        stacked: true,
        searchExtra: 'themeCodeFont jetbrains cascadia fira sfmono sarasa ligatures streamFade smoothCaret ambientGlow',
      })
    );

    // 7. Advanced Appearance (<details>)
    const advThemeBody = appearance;

    const chatFontRow = el('div', 'ag-sag-ext-grid', '', null, mkOptChips('data-ag-sag-theme-chat-font', 'themeChatFont', cfg.themeChatFont || 'default', [
      ['default', t('chatFontDefault', 'Default')],
      ['system', t('chatFontSystem', 'System Sans')],
      ['pingfang', t('chatFontPingfang', 'PingFang/CJK')],
      ['noto', t('chatFontNoto', 'Noto Sans')],
      ['serif', t('chatFontSerif', 'Serif')],
    ]));
    advThemeBody.appendChild(
      mkSuiteRow(t('themeSubChatFont', 'Chat Font'), '', chatFontRow, {
        stacked: true,
        searchExtra: 'themeChatFont system pingfang noto serif',
      })
    );

    advThemeBody.appendChild(
      mkSuiteRow(
        t('themeCjk', 'CJK Font Tuning'),
        '',
        mkSwitch({
          checked: cfg.themeCjkFont !== false,
          attr: 'data-ag-sag-theme-cjk',
          val: '1',
          title: t('themeCjk', 'CJK Font Tuning'),
          onClick: () =>
            updateConfig({
              themeCjkFont: cfg.themeCjkFont === false,
              modules: { ...cfg.modules, themeStudio: true },
            }),
        }),
        { searchExtra: 'themeCjkFont cjk' }
      )
    );

    advThemeBody.appendChild(
      mkSuiteRow(
        t('themeConflictPolicyLabel', 'External Theme Policy'),
        '',
        mkChip({
          label: cfg.themeConflictPolicy === 'takeover' ? t('conflictTakeover') : t('conflictYield'),
          active: cfg.themeConflictPolicy === 'takeover',
          attr: 'data-ag-sag-theme-policy',
          val: cfg.themeConflictPolicy || 'yield',
          onClick: () =>
            updateConfig({
              themeConflictPolicy: cfg.themeConflictPolicy === 'takeover' ? 'yield' : 'takeover',
              modules: { ...cfg.modules, themeStudio: true },
            }),
        }),
        { searchExtra: 'themeConflictPolicy yield takeover' }
      )
    );

    advThemeBody.appendChild(
      mkSuiteRow(
        t('themeCompactSidebarLabel', 'Compact Sidebar'),
        t('themeCompactSidebarDesc', ''),
        mkSwitch({
          checked: Boolean(cfg.themeCompactSidebar),
          attr: 'data-ag-sag-theme-compact-sidebar',
          val: '1',
          title: t('themeCompactSidebarLabel', 'Compact Sidebar'),
          onClick: () =>
            updateConfig({
              themeCompactSidebar: !cfg.themeCompactSidebar,
              modules: { ...cfg.modules, themeStudio: true },
            }),
        }),
        { searchExtra: 'themeCompactSidebar' }
      )
    );

    advThemeBody.appendChild(
      mkSuiteRow(
        t('themeWideReadableLabel', 'Wide Readable Layout'),
        t('themeWideReadableDesc', ''),
        mkSwitch({
          checked: Boolean(cfg.themeWideReadable),
          attr: 'data-ag-sag-theme-wide',
          val: '1',
          title: t('themeWideReadableLabel', 'Wide Readable Layout'),
          onClick: () =>
            updateConfig({
              themeWideReadable: !cfg.themeWideReadable,
              modules: { ...cfg.modules, themeStudio: true },
            }),
        }),
        { searchExtra: 'themeWideReadable' }
      )
    );

    const cssTa = el('textarea', 'ag-sag-pack-textarea', '', {
      'data-testid': 'ag-sag-theme-css-textarea',
      spellcheck: 'false',
      placeholder: t('themeCustomCssPlaceholder', ''),
      value: uiState.customCssDraftText !== null ? uiState.customCssDraftText : cfg.themeCustomCss || '',
    });
    cssTa.addEventListener('input', () => { uiState.customCssDraftText = cssTa.value; });
    const cssBtns = el('div', 'ag-sag-ext-grid', '', null, [
      mkActionBtn({
        label: t('themeCustomCssApply', 'Apply CSS'),
        tone: 'primary',
        testId: 'ag-sag-theme-css-apply',
        onClick: () => {
          const val = cssTa.value;
          uiState.customCssDraftText = val;
          const sanitized = typeof themeStudioMod?.sanitizeCustomCss === 'function' ? themeStudioMod.sanitizeCustomCss(val) : val.trim();
          if (val.trim() && !sanitized) {
            uiState.customCssStatusText = t('themeCustomCssRejected', 'Blocked: contains disallowed rules (such as @import or :has)');
            uiState.customCssStatusTone = 'error';
            ctx.refreshAllViews();
            return;
          }
          if (sanitized !== val.trim()) {
            uiState.customCssStatusText = t('themeCustomCssTrimmed', 'Filtered unsafe CSS rules and applied');
            uiState.customCssStatusTone = 'info';
          } else {
            uiState.customCssStatusText = val.trim() ? t('themeCustomCssApplied', 'Applied') : '';
            uiState.customCssStatusTone = 'ok';
          }
          updateConfig({ themeCustomCss: sanitized, modules: { ...cfg.modules, themeStudio: true } });
        },
      }),
      mkActionBtn({
        label: t('themeCustomCssClear', 'Clear CSS'),
        testId: 'ag-sag-theme-css-clear',
        onClick: () => {
          uiState.customCssDraftText = cssTa.value = uiState.customCssStatusText = '';
          uiState.customCssStatusTone = 'info';
          updateConfig({ themeCustomCss: '' });
        },
      }),
      uiState.customCssStatusText
        ? el('span', 'ag-sag-pack-status', uiState.customCssStatusText, { 'data-tone': uiState.customCssStatusTone || 'info' })
        : null,
    ]);
    const cssWrap = el('div', 'ag-sag-pack-ctrl', '', null, [cssTa, cssBtns]);
    const reduce = mkSwitch({
      title: t('themeReduceMotion'),
      attr: 'data-ag-sag-reduce-motion', val: '1',
      onClick: () => {
        const enableMotion = cfg.themeStreamFade === false && cfg.themeSmoothCaret === false && cfg.themeAmbientGlow === 'off';
        pick({ themeStreamFade: enableMotion, themeSmoothCaret: enableMotion, themeAmbientGlow: enableMotion ? 'subtle' : 'off' });
      },
    });
    appearance.appendChild(mkSuiteRow(t('themeReduceMotion'), '', reduce, { searchExtra: 'reduceMotion' }));
    const customStyles = ctx.fold('themeCustomCss', t('themeCustomCssLabel'));
    customStyles.appendChild(cssWrap);
    pane.appendChild(appearance);
    pane.appendChild(customStyles);
    syncTheme();
    ctx.onThemePreview(syncTheme);

    // 8. Custom Language Pack Tools (<details>)
    const packDetails = ctx.fold('customPack', t('customPackLabel'));
    packDetails.setAttribute('data-testid', 'ag-sag-adv-custom-pack');
    if (uiState.customPackEditorOpen || uiState.customPackStatusText) {
      packDetails.open = true;
    }
    const fileInput = el('input', '', '', { type: 'file', accept: 'application/json,.json', hidden: true, 'data-testid': 'ag-sag-pack-file-input' });
    const editorWrap = el('div', 'ag-sag-pack-editor', '', { 'data-testid': 'ag-sag-pack-editor-wrap', hidden: !uiState.customPackEditorOpen });
    const textarea = el('textarea', 'ag-sag-pack-textarea', '', {
      'data-testid': 'ag-sag-pack-textarea',
      spellcheck: 'false',
      placeholder: t('customPackPlaceholder', ''),
      value: uiState.customPackDraftText,
    });
    textarea.addEventListener('input', () => {
      uiState.customPackDraftText = textarea.value;
    });

    const statusEl = el('div', 'ag-sag-pack-status', uiState.customPackStatusText || '', {
      'data-testid': 'ag-sag-pack-status',
      'data-tone': uiState.customPackStatusText ? (uiState.customPackStatusTone || 'info') : false,
      hidden: !uiState.customPackStatusText,
    });

    const setPackStatus = (msg, tone = 'info') => {
      uiState.customPackStatusText = String(msg || '');
      uiState.customPackStatusTone = tone;
      const { mountedEl, drawerBodyEl } = getMountedRoots();
      const targets = new Set([
        statusEl,
        mountedEl?.querySelector?.('[data-testid="ag-sag-pack-status"]'),
        drawerBodyEl?.querySelector?.('[data-testid="ag-sag-pack-status"]'),
        doc.querySelector?.('[data-testid="ag-sag-pack-status"]'),
      ]);
      for (const target of targets) {
        if (!target) continue;
        target.textContent = uiState.customPackStatusText;
        target.setAttribute('data-tone', tone);
        target.hidden = !uiState.customPackStatusText;
      }
    };

    const importBtn = mkActionBtn({
      label: t('customPackImportBtn', 'Import JSON'),
      testId: 'ag-sag-pack-import-btn',
      onClick: () => fileInput.click?.(),
    });

    const toggleEditorBtn = mkChip({
      label: uiState.customPackEditorOpen ? t('customPackHideBtn', 'Hide Editor') : t('customPackEditBtn', 'Edit JSON'),
      active: uiState.customPackEditorOpen,
      testId: 'ag-sag-pack-toggle-btn',
      onClick: () => {
        uiState.customPackEditorOpen = !uiState.customPackEditorOpen;
        packDetails.open = true;
        editorWrap.hidden = !uiState.customPackEditorOpen;
        toggleEditorBtn.textContent = uiState.customPackEditorOpen ? t('customPackHideBtn', 'Hide') : t('customPackEditBtn', 'Edit');
        toggleEditorBtn.setAttribute('aria-pressed', String(uiState.customPackEditorOpen));
      },
    });

    fileInput.addEventListener('change', async () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      try {
        let text = '';
        if (typeof f.text === 'function') {
          text = await f.text();
        } else if (typeof win?.FileReader === 'function') {
          text = await new Promise((resolve, reject) => {
            const reader = new win.FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('File read error'));
            reader.readAsText(f);
          });
        }
        uiState.customPackDraftText = text;
        textarea.value = text;
        uiState.customPackEditorOpen = true;
        packDetails.open = true;
        editorWrap.hidden = false;
        toggleEditorBtn.textContent = t('customPackHideBtn', 'Hide');
        toggleEditorBtn.setAttribute('aria-pressed', 'true');
      } catch (err) {
        setPackStatus(err?.message || 'File read failed', 'error');
      } finally {
        try { fileInput.value = ''; } catch {}
      }
    });

    const exportBtn = mkActionBtn({
      label: t('customPackExportBtn', 'Export Custom Pack'),
      testId: 'ag-sag-pack-export-btn',
      onClick: () => {
        const all = typeof options.onExportCustomPacks === 'function' ? options.onExportCustomPacks() : {};
        const keys = Object.keys(all || {});
        if (keys.length === 0) {
          setPackStatus(t('customPackEmpty', 'Empty'), 'error');
          return;
        }
        const targetLoc = cfg.hostI18nLocale && all[cfg.hostI18nLocale] ? cfg.hostI18nLocale : keys[0];
        const payload = all[targetLoc] || all;
        downloadJsonPayload(`agy-sag-pack-${targetLoc}.json`, payload);
        setPackStatus(i18n.formatTemplate(t('customPackExported', 'Exported {locale}'), { locale: targetLoc }), 'ok');
      },
    });

    const collectMissingBtn = mkChip({
      label: t('customPackCollectBtn', 'Collect Missing'),
      active: Boolean(cfg.hostI18nCollectMissing),
      attr: 'data-ag-sag-collect-missing',
      val: cfg.hostI18nCollectMissing ? '1' : '0',
      onClick: () => updateConfig({ hostI18nCollectMissing: !cfg.hostI18nCollectMissing }),
    });

    const exportMissingBtn = mkActionBtn({
      label: t('customPackMissingBtn', 'Export Missing'),
      testId: 'ag-sag-pack-missing-btn',
      title: cfg.hostI18nCollectMissing ? undefined : t('customPackMissingTip', ''),
      disabled: !cfg.hostI18nCollectMissing,
      onClick: () => {
        if (!cfg.hostI18nCollectMissing) return;
        const tpl = typeof options.onExportMissingTemplate === 'function' ? options.onExportMissingTemplate() : null;
        const out = tpl || { meta: { locale: cfg.hostI18nLocale || 'zh-CN', schemaVersion: 2, count: 0 }, exact: {}, patterns: [] };
        const loc = out.meta?.locale || cfg.hostI18nLocale || 'zh-CN';
        downloadJsonPayload(`agy-sag-missing-template-${loc}.json`, out);
        setPackStatus(
          i18n.formatTemplate(t('customPackMissingExported', 'Exported {count}'), { count: out.meta?.count || 0 }),
          'ok'
        );
      },
    });

    const clearBtn = mkActionBtn({
      label: t('customPackClearBtn', 'Clear Custom Packs'),
      tone: 'danger',
      testId: 'ag-sag-pack-clear-btn',
      onClick: () => {
        if (typeof options.onClearCustomPacks === 'function') options.onClearCustomPacks();
        uiState.customPackDraftText = '';
        textarea.value = '';
        setPackStatus(t('customPackCleared', 'Cleared'), 'ok');
      },
    });

    const packBtnRow = el('div', 'ag-sag-ext-grid', '', null, [fileInput, importBtn, toggleEditorBtn, exportBtn, clearBtn]);
    const collect = ctx.fold('collectMissing', t('customPackCollectBtn'));
    collect.appendChild(el('div', 'ag-sag-ext-grid', '', null, [collectMissingBtn, exportMissingBtn]));

    const applyBtn = mkActionBtn({
      label: t('customPackApplyBtn', 'Apply'),
      tone: 'primary',
      testId: 'ag-sag-pack-apply-btn',
      onClick: () => {
        const rawText = textarea.value;
        uiState.customPackDraftText = rawText;
        const importer =
          typeof options.onImportCustomPack === 'function'
            ? options.onImportCustomPack
            : (v) => {
                const packsMod = resolveDep('__agSagHostI18nPacks', './host-i18n-packs.js');
                return packsMod?.sanitizeImportedPack
                  ? packsMod.sanitizeImportedPack(v)
                  : { ok: false, errors: ['Pack sanitizer unavailable'], stats: { exactCount: 0, patternCount: 0 } };
              };
        const res = importer(rawText);
        if (!res || !res.ok) {
          const msg = (res?.errors && res.errors.length ? res.errors : ['Invalid pack']).join('; ');
          setPackStatus(msg, 'error');
          return;
        }
        setPackStatus(
          i18n.formatTemplate(t('customPackApplied', 'Applied'), {
            exact: res.stats?.exactCount ?? Object.keys(res.pack?.exact || {}).length,
            patterns: res.stats?.patternCount ?? (res.pack?.patterns?.length || 0),
            locale: res.pack?.locale || '',
          }),
          'ok'
        );
      },
    });

    editorWrap.appendChild(textarea);
    editorWrap.appendChild(el('div', 'ag-sag-pack-actions', '', null, [applyBtn]));
    const packCtrl = el('div', 'ag-sag-pack-ctrl', '', null, [packBtnRow, editorWrap, statusEl]);
    packDetails.appendChild(mkSuiteRow(t('customPackLabel', 'Custom Language Pack'), t('customPackDesc', ''), packCtrl, { stacked: true, searchExtra: 'customPack import export collectMissing' }));
    pane.appendChild(packDetails);
    pane.appendChild(collect);

  }

  function renderReadingSettings(pane, ctx) {
    const { el, cfg, t, mkChip, mkSuiteRow, updateConfig } = ctx;
    const mkRadioGroup =
      ctx.mkRadioGroup ||
      (({ options: items = [], value, ariaLabel, onChange }) =>
        el(
          'div',
          'ag-sag-ext-grid',
          '',
          ariaLabel ? { 'aria-label': ariaLabel } : null,
          items.map((opt) =>
            mkChip({
              label: opt.label,
              active: opt.value === value,
              attr: opt.attr,
              val: opt.attrVal ?? opt.value,
              onClick: () => onChange?.(opt.value),
            })
          )
        ));
    const mkGroupCard = ctx.mkGroupCard || ((title, extra, rows = []) => el('div', 'ag-sag-group-card', '', null, [title ? el('strong', '', title) : null, extra, ...rows]));
    const rnGroup = mkRadioGroup({
      ariaLabel: t('uiReadingCollapseLabel', 'Code Fold Threshold'),
      value: cfg.readingCollapseLines || 40,
      options: [20, 40, 60, 80].map((nLines) => ({
        value: nLines,
        label: `${nLines}`,
        attr: 'data-ag-sag-rnav-lines',
        attrVal: String(nLines),
      })),
      onChange: (nLines) => updateConfig({ readingCollapseLines: nLines }),
    });
    pane.appendChild(
      mkGroupCard(t('convGroupReading', 'Reading & Code Folding'), null, [
        mkSuiteRow(t('uiReadingCollapseLabel', 'Code Fold Threshold'), t('uiReadingCollapseDesc', ''), rnGroup, {
          searchExtra: 'readingNav readingCollapseLines fold code',
        }),
      ])
    );
  }

  function renderThoughtSettings(pane, ctx) {
    const { doc, options, cfg, i18n, t, el, mkChip, mkSwitch, mkSuiteRow, updateConfig, getMountedRoots, resolveDep, syncStatusTarget, uiState } = ctx;
    const formatTpl =
      typeof i18n?.formatTemplate === 'function'
        ? i18n.formatTemplate
        : (tpl, vars) => String(tpl || '').replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) => (vars && Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : ''));
    const mkActionBtn = ctx.mkActionBtn || ((o) => mkChip({ ...o, active: false }));
    const mkRadioGroup =
      ctx.mkRadioGroup ||
      (({ options: items = [], value, ariaLabel, onChange }) =>
        el(
          'div',
          'ag-sag-ext-grid',
          '',
          ariaLabel ? { 'aria-label': ariaLabel } : null,
          items.map((opt) =>
            mkChip({
              label: opt.label,
              active: opt.value === value,
              attr: opt.attr,
              val: opt.attrVal ?? opt.value,
              onClick: () => onChange?.(opt.value),
            })
          )
        ));
    const thDetails = ctx.fold('thought', t('thoughtAdvSummary'));
    thDetails.setAttribute('data-testid', 'ag-sag-adv-thought');
    const thBody = el('div', 'ag-sag-details-body');

    const curEngine = cfg.thoughtEngine || 'mt';
    const isMt = curEngine === 'mt';
    const isOllama = curEngine === 'ollama';
    const engineGroup = mkRadioGroup({
      ariaLabel: t('thoughtEngineLabel', 'Translation Engine'),
      value: curEngine,
      options: [
        { value: 'mt', label: t('thoughtEngineMt', 'Online MT'), attr: 'data-ag-sag-thought-engine', attrVal: 'mt' },
        { value: 'openai', label: t('thoughtEngineOpenai', 'OpenAI'), attr: 'data-ag-sag-thought-engine', attrVal: 'openai' },
        { value: 'anthropic', label: t('thoughtEngineAnthropic', 'Anthropic'), attr: 'data-ag-sag-thought-engine', attrVal: 'anthropic' },
        { value: 'gemini', label: t('thoughtEngineGemini', 'Gemini'), attr: 'data-ag-sag-thought-engine', attrVal: 'gemini' },
        { value: 'ollama', label: t('thoughtEngineOllama', 'Local Ollama'), attr: 'data-ag-sag-thought-engine', attrVal: 'ollama' },
      ],
      onChange: (eid) => updateConfig({ thoughtEngine: eid }),
    });
    const engineNotice = el(
      'div',
      'ag-sag-badge-note',
      isOllama
        ? t('thoughtLocalHint', 'Runs on your local Ollama service')
        : t('thoughtSendHint', 'Sends thinking text to this translation service'),
      { 'data-testid': 'ag-sag-thought-engine-notice' }
    );
    thBody.appendChild(
      mkSuiteRow(
        t('thoughtEngineLabel', 'Translation Engine'),
        '',
        el('div', 'ag-sag-pack-ctrl', '', null, [engineGroup, engineNotice]),
        { stacked: true, searchExtra: 'thoughtTranslate engine mt openai anthropic gemini ollama' }
      )
    );

    const language = el('select', 'ag-sag-select', '', { 'aria-label': t('translationLanguage') },
      localeChoices(t).map(([id, label]) => el('option', '', label, { value: id }))
    );
    language.value = cfg.thoughtTargetLang || 'auto';
    language.addEventListener('change', () => updateConfig({ thoughtTargetLang: language.value }));
    thBody.appendChild(mkSuiteRow(t('translationLanguage'), '', language, { searchExtra: 'thoughtTargetLang' }));

    const triggerGroup = mkRadioGroup({
      ariaLabel: t('thoughtTriggerWhenLabel', 'When to translate thinking'),
      value: cfg.thoughtTrigger || 'auto',
      options: [
        { value: 'auto', label: t('thoughtTriggerAuto', 'Auto Translate'), attr: 'data-ag-sag-thought-trigger', attrVal: 'auto' },
        { value: 'manual', label: t('thoughtTriggerManual', 'Manual Click'), attr: 'data-ag-sag-thought-trigger', attrVal: 'manual' },
      ],
      onChange: (tk) => updateConfig({ thoughtTrigger: tk }),
    });
    const viewGroup = mkRadioGroup({
      ariaLabel: t('thoughtViewModeLabel', 'Display format'),
      value: cfg.thoughtViewMode || 'bilingual',
      options: [
        { value: 'bilingual', label: t('thoughtViewBilingual', 'Bilingual'), attr: 'data-ag-sag-thought-view', attrVal: 'bilingual' },
        { value: 'translated', label: t('thoughtViewTranslated', 'Translated Only'), attr: 'data-ag-sag-thought-view', attrVal: 'translated' },
      ],
      onChange: (vk) => updateConfig({ thoughtViewMode: vk }),
    });
    const titlesSwitch = mkSwitch({
      checked: Boolean(cfg.thoughtTranslateTitles),
      attr: 'data-ag-sag-thought-titles',
      val: cfg.thoughtTranslateTitles ? '1' : '0',
      title: t('thoughtTitlesToggle', 'Translate Sidebar Titles'),
      onClick: () => updateConfig({ thoughtTranslateTitles: !cfg.thoughtTranslateTitles }),
    });

    thBody.appendChild(
      mkSuiteRow(t('thoughtTriggerWhenLabel', 'When to Translate'), '', triggerGroup, {
        searchExtra: 'thoughtTrigger thoughtTriggerWhenLabel',
      })
    );
    thBody.appendChild(
      mkSuiteRow(t('thoughtViewModeLabel', 'Display Format'), '', viewGroup, {
        searchExtra: 'thoughtViewMode bilingual thoughtViewModeLabel',
      })
    );
    const titlesEngineNameMap = {
      mt: t('thoughtEngineMt', 'Machine translation'),
      openai: t('thoughtEngineOpenai', 'OpenAI-Compatible'),
      anthropic: t('thoughtEngineAnthropic', 'Anthropic'),
      gemini: t('thoughtEngineGemini', 'Gemini'),
      ollama: t('thoughtEngineOllama', 'Local Ollama'),
    };
    thBody.appendChild(
      mkSuiteRow(
        t('thoughtTitlesToggle', 'Translate Sidebar Titles'),
        formatTpl(
          t('thoughtTitlesDestDesc', 'Translate left-sidebar & history titles with "{engine}" while preserving originals on hover.'),
          { engine: titlesEngineNameMap[curEngine] || curEngine }
        ),
        titlesSwitch,
        {
          searchExtra: 'thoughtTranslateTitles thoughtTitlesToggle',
        }
      )
    );

    const provWrap = el('div', 'ag-sag-pack-ctrl');
    const cachedProv = uiState.thoughtProviderStatus?.providers?.[curEngine] || null;
    if (!uiState.thoughtStatusFetched && typeof options.onTranslatorStatus === 'function') {
      uiState.thoughtStatusFetched = true;
      Promise.resolve(options.onTranslatorStatus())
        .then((res) => {
          if (res?.ok && res.data) {
            uiState.thoughtProviderStatus = res.data;
            ctx.refreshAllViews?.();
          }
        })
        .catch(() => {});
    }

    const field = (id, label, initial, secret = false) => {
      const drafts = (uiState.thoughtFields ||= {})[curEngine] ||= {};
      const input = el('input', 'ag-sag-search-input', '', {
        type: secret ? 'password' : 'text',
        'data-testid': `ag-sag-thought-${id}`,
        autocomplete: secret ? 'new-password' : false,
        value: drafts[id] ?? initial ?? '',
      });
      input.addEventListener('input', () => { drafts[id] = input.value; });
      provWrap.appendChild(el('label', 'ag-sag-field', label, null, [input]));
      return input;
    };
    const baseInp = isMt ? null : field('baseurl', t('thoughtBaseUrlPh'), cachedProv?.baseUrl);
    const modelInp = isMt ? null : field('model', t('thoughtModelPh'), cachedProv?.model);
    const keyInp = isMt || isOllama ? null : field('apikey', t('thoughtApiKeyPh'), '', true);
    if (keyInp) {
      provWrap.appendChild(
        el('div', 'ag-sag-badge-note', `${t('thoughtPrivacyHint')}${cachedProv?.hasKey ? ' ' + t('thoughtKeyStored') : ''}`)
      );
    }

    const thStatusEl = el('div', 'ag-sag-pack-status', uiState.thoughtStatusText || '', {
      'data-testid': 'ag-sag-thought-status',
      'data-tone': uiState.thoughtStatusText ? (uiState.thoughtStatusTone || 'info') : false,
      hidden: !uiState.thoughtStatusText,
    });
    const setThStatus = (msg, tone = 'info') => {
      uiState.thoughtStatusText = String(msg || '');
      uiState.thoughtStatusTone = tone;
      if (typeof syncStatusTarget === 'function') {
        syncStatusTarget(thStatusEl, 'ag-sag-thought-status', uiState.thoughtStatusText, tone);
        return;
      }
      const { mountedEl, drawerBodyEl } = getMountedRoots();
      for (const node of new Set([
        thStatusEl,
        mountedEl?.querySelector?.('[data-testid="ag-sag-thought-status"]'),
        drawerBodyEl?.querySelector?.('[data-testid="ag-sag-thought-status"]'),
        doc?.querySelector?.('[data-testid="ag-sag-thought-status"]'),
      ])) {
        if (!node) continue;
        node.textContent = uiState.thoughtStatusText;
        node.setAttribute?.('data-tone', tone);
        node.hidden = !uiState.thoughtStatusText;
      }
    };

    const provBtns = el('div', 'ag-sag-ext-grid');
    if (!isMt) {
      provBtns.appendChild(
        mkChip({
          label: t('thoughtSaveBtn', 'Save Provider'),
          active: true,
          testId: 'ag-sag-thought-save-btn',
          onClick: () => {
            if (typeof options.onTranslatorSaveProvider !== 'function') {
              setThStatus(t('thoughtOfflineErr', 'Background service not ready'), 'error');
              return;
            }
            const req = {
              engine: curEngine,
              baseUrl: baseInp?.value?.trim() || '',
              model: modelInp?.value?.trim() || '',
              ...(keyInp?.value?.trim() ? { apiKey: keyInp.value.trim() } : {}),
            };
            Promise.resolve(options.onTranslatorSaveProvider(req))
              .then((res) => {
                if (res?.ok) {
                  if (res.data) uiState.thoughtProviderStatus = res.data;
                  if (keyInp && uiState.thoughtFields[curEngine].apikey?.trim() === req.apiKey) {
                    delete uiState.thoughtFields[curEngine].apikey;
                  }
                  setThStatus(t('thoughtSavedOk', 'Saved'), 'ok');
                  ctx.refreshAllViews?.();
                } else {
                  setThStatus(t('thoughtSaveErr', 'Failed to save translation settings'), 'error');
                }
              })
              .catch(() => setThStatus(t('thoughtSaveErr', 'Failed to save translation settings'), 'error'));
          },
        })
      );
      if (!isOllama) {
        provBtns.appendChild(
          mkChip({
            label: t('thoughtClearKeyBtn', 'Clear Key'),
            active: false,
            risk: 'high',
            testId: 'ag-sag-thought-clearkey-btn',
            onClick: () => {
              if (typeof options.onTranslatorSaveProvider !== 'function') {
                setThStatus(t('thoughtOfflineErr', 'Background service not ready'), 'error');
                return;
              }
              Promise.resolve(options.onTranslatorSaveProvider({ engine: curEngine, clearApiKey: true }))
                .then((res) => {
                  if (res?.ok) {
                    if (res.data) uiState.thoughtProviderStatus = res.data;
                    delete uiState.thoughtFields[curEngine].apikey;
                    setThStatus(t('thoughtSavedOk', 'Cleared'), 'ok');
                    ctx.refreshAllViews?.();
                  } else {
                    setThStatus(t('thoughtClearKeyErr', 'Failed to clear key'), 'error');
                  }
                })
                .catch(() => setThStatus(t('thoughtClearKeyErr', 'Failed to clear key'), 'error'));
            },
          })
        );
      }
    }
    const formatProvErr = (rawErr) => {
      const ttMod = typeof resolveDep === 'function' ? resolveDep('__agSagThoughtTranslator', './thought-translator.js') : null;
      const diag = typeof ttMod?.classifyTranslateError === 'function' ? ttMod.classifyTranslateError(rawErr, ctx.lang || 'zh-CN', i18n) : null;
      return diag?.message || t('thoughtErrUnknown', 'Translation unavailable, please retry');
    };
    provBtns.appendChild(
      mkActionBtn({
        label: t('thoughtTestBtn', 'Test Saved Connection'),
        testId: 'ag-sag-thought-test-btn',
        onClick: () => {
          if (typeof options.onTranslatorDiagnose !== 'function') {
            setThStatus(t('thoughtOfflineErr', 'Background service not ready'), 'error');
            return;
          }
          const unsavedEdit =
            !isMt &&
            ((baseInp && baseInp.value.trim() !== String(cachedProv?.baseUrl || '').trim()) ||
              (modelInp && modelInp.value.trim() !== String(cachedProv?.model || '').trim()) ||
              (keyInp && keyInp.value.trim().length > 0));
          const targetLang = cfg.thoughtTargetLang && cfg.thoughtTargetLang !== 'auto'
            ? cfg.thoughtTargetLang
            : cfg.hostI18nLocale && cfg.hostI18nLocale !== 'auto' && cfg.hostI18nLocale !== 'en'
              ? cfg.hostI18nLocale
              : 'zh-CN';
          setThStatus(t('thoughtTesting', 'Testing saved configuration…'), 'info');
          Promise.resolve(options.onTranslatorDiagnose({ engine: curEngine, targetLang }))
            .then((res) => {
              if (res?.ok && res.data) {
                const draftNote = unsavedEdit ? ` · ${t('thoughtUnsavedTestNote', 'Note: tested saved config; save changes to test edits')}` : '';
                const okLabel = i18n.formatTemplate(t('thoughtConnectedMsFmt', 'Connected ({ms}ms)'), {
                  ms: res.data.latencyMs ?? 0,
                });
                setThStatus(`${okLabel}: ${res.data.sample || ''}${draftNote}`, 'ok');
              } else {
                setThStatus(formatProvErr(res?.error), 'error');
              }
            })
            .catch((err) => setThStatus(formatProvErr(err?.message), 'error'));
        },
      })
    );
    if (typeof options.onTranslatorClearCache === 'function') {
      provBtns.appendChild(
        mkActionBtn({
          label: t('thoughtClearCacheBtn', 'Clear Cache'),
          testId: 'ag-sag-thought-clearcache-btn',
          onClick: () => {
            Promise.resolve(options.onTranslatorClearCache())
              .then((res) => {
                if (res?.ok) setThStatus(t('thoughtCacheCleared', 'Cache cleared'), 'ok');
                else setThStatus(t('thoughtClearCacheErr', 'Failed to clear cache'), 'error');
              })
              .catch(() => setThStatus(t('thoughtClearCacheErr', 'Failed to clear cache'), 'error'));
          },
        })
      );
    }
    if (!isMt) {
      const styleWrap = el('div', 'ag-sag-ext-grid');
      for (const [sid, sLbl] of [
        ['technical', t('thoughtStyleTech', 'Technical Notes')],
        ['concise', t('thoughtStyleConcise', 'Concise')],
      ]) {
        styleWrap.appendChild(
          mkChip({
            label: sLbl,
            active: (cfg.thoughtStylePreset || 'technical') === sid,
            attr: 'data-ag-sag-thought-style',
            val: sid,
            onClick: () => updateConfig({ thoughtStylePreset: sid }),
          })
        );
      }
      thBody.appendChild(
        mkSuiteRow(t('thoughtStyleLabel', 'Style Preset'), '', styleWrap, {
          searchExtra: 'thoughtStylePreset technical concise prompt',
        })
      );
    }
    provWrap.appendChild(provBtns);
    provWrap.appendChild(thStatusEl);
    thBody.appendChild(
      mkSuiteRow(isMt ? t('thoughtToolsLabel', 'Connection & Cache') : t('thoughtProviderLabel', 'Model & Endpoint Settings'), '', provWrap, {
        stacked: !isMt,
        searchExtra: 'thoughtTools apikey model baseUrl ollama openai anthropic gemini mt',
      })
    );

    thDetails.appendChild(thBody);
    pane.appendChild(thDetails);

  }

  return { renderUiTab, renderReadingSettings, renderThoughtSettings };
});
