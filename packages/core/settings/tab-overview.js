// agy-Sag — Settings Hub Tab: Overview (UMD, zero runtime deps)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSagSettingsTabOverview = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  function renderOverviewTab(pane, ctx) {
    const { coexist, cfg, t, el, btn, mkSwitch, updateConfig, gotoTab } = ctx;
    const groups = coexist?.MODULE_GROUPS || [
      { id: 'ui', layer: 'L1', settingsTab: 'ui' },
      { id: 'conversation', layer: 'L2', settingsTab: 'conversation' },
      { id: 'guard', layer: 'L3', settingsTab: 'guard' },
    ];
    const allMeta = Object.values(coexist?.MODULE_META || {});
    const groupTitleMap = {
      ui: t('groupUi', 'Interface'),
      conversation: t('groupConversation', 'Conversation'),
      guard: t('groupGuard', 'Protection'),
    };
    const destinations = {
      themeStudio: ['ui', 'theme', 'goToTheme', 'Adjust theme'],
      hostI18n: ['ui', 'hostI18n', 'goToLanguage', 'Adjust language'],
      compactGuard: ['conversation', 'compactThreshold', 'goToCompact', 'Set compact rule'],
      draftGuard: ['conversation', 'draftGuard', 'goToDrafts', 'Check drafts'],
      promptQueue: ['conversation', 'promptQueue', 'goToQueue', 'Queue rules'],
      promptLibrary: ['conversation', 'promptLibrary', 'goToPrompts', 'Manage templates'],
      outlineBookmarks: ['conversation', 'outlineBookmarks', 'goToBookmarks', 'Bookmark actions'],
      readingNav: ['conversation', 'readingNav', 'goToReading', 'Code folding'],
      thoughtTranslate: ['conversation', 'thought', 'goToThought', 'Set translation'],
      precompactExport: ['conversation', 'precompactExport', 'goToExport', 'Export chat'],
      sessionWatchdog: ['guard', 'sessionWatchdog', 'goToWatchdog', 'Stall alerts'],
      sessionRadar: ['guard', 'sessionRadar', 'goToRadar', 'Completion alerts'],
      quotaPulse: ['guard', 'quotaPulse', 'goToQuota', 'Quota limits'],
      safeAutoAccept: ['guard', 'safeAutoAccept', 'goToAutoAccept', 'Approval scope'],
    };
    for (const grp of groups) {
      const grid = el('div', 'ag-sag-mod-grid');
      for (const m of allMeta.filter((x) => x.group === grp.id && !x.parentId)) {
        const isOn = Boolean(cfg.modules?.[m.id]);
        const mTitle = t(m.labelKey, m.id);
        const subMods = allMeta.filter((sub) => sub.parentId === m.id);
        const aaState = m.id === 'safeAutoAccept' && typeof ctx.options?.getAutoAcceptState === 'function' ? ctx.options.getAutoAcceptState() : null;
        const hasHostVerifier = aaState ? aaState.hasHostVerifier !== false : true;
        const effectiveDryRun = Boolean(aaState?.effectiveDryRun ?? (cfg.autoAcceptDryRun || !hasHostVerifier));
        const aaNote =
          m.id === 'safeAutoAccept' && isOn
            ? el('span', 'ag-sag-badge-note', cfg.autoAcceptPaused ? t('approvalPausedShort', 'Paused') : effectiveDryRun ? t('autoAcceptDryRun', 'Test mode') : t('aaStatusLiveShort', 'Auto active'))
            : null;
        const card = el('div', 'ag-sag-mod-card', '', { 'data-ag-sag-mod-card': m.id, 'data-active': isOn ? '1' : '0' }, [
          el('div', 'ag-sag-mod-card-head', '', { 'data-ag-sag-setting': m.id }, [
            el('span', 'ag-sag-mod-card-title', mTitle),
            mkSwitch({
              checked: isOn,
              attr: 'data-ag-sag-mod',
              val: m.id,
              risk: m.aggressive ? 'high' : '',
              title: mTitle,
              onClick: () =>
                updateConfig(
                  m.id === 'safeAutoAccept' && !isOn
                    ? { modules: { ...cfg.modules, safeAutoAccept: true }, autoAcceptDryRun: true }
                    : m.id === 'themeStudio'
                      ? { modules: { ...cfg.modules, themeStudio: !isOn }, themeUserDisabled: isOn }
                      : { modules: { ...cfg.modules, [m.id]: !isOn } }
                ),
            }),
          ]),
          el('div', 'ag-sag-mod-card-desc', t(m.descKey, '')),
          aaNote,
          ...subMods.map((sub) => {
            const subOn = Boolean(cfg.modules?.[sub.id]);
            const subLbl = t(sub.labelKey, sub.id);
            return el('div', 'ag-sag-mod-sub', '', { 'data-ag-sag-setting': sub.id }, [
              el('span', '', subLbl),
              mkSwitch({
                checked: subOn,
                attr: 'data-ag-sag-mod',
                val: sub.id,
                title: subLbl,
                onClick: () => updateConfig({ modules: { ...cfg.modules, [sub.id]: !subOn } }),
              }),
            ]);
          }),
          destinations[m.id]
            ? btn(
                'ag-sag-link-btn',
                t(destinations[m.id][2], destinations[m.id][3]),
                { 'data-ag-sag-goto': destinations[m.id][0] },
                () => gotoTab(destinations[m.id][0], destinations[m.id][1])
              )
            : null,
        ]);
        grid.appendChild(card);
      }
      pane.appendChild(
        el('div', 'ag-sag-overview-group', '', { 'data-ag-sag-group': grp.id }, [
          el('div', 'ag-sag-group-title', groupTitleMap[grp.id] || grp.id),
          grid,
        ])
      );
    }
  }

  return { renderOverviewTab };
});
