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
      themeStudio: ['ui', 'theme', 'themeLabel'],
      compactGuard: ['conversation', 'compactThreshold', 'cfgThreshold'],
      thoughtTranslate: ['conversation', 'thought', 'thoughtAdvSummary'],
      hostI18n: ['ui', 'hostI18n', 'hostI18nLabel'],
      readingNav: ['conversation', 'readingNav', 'uiReadingCollapseLabel'],
      sessionWatchdog: ['guard', 'sessionWatchdog', 'cfgStall'],
      sessionRadar: ['guard', 'sessionRadar', 'cfgRadarNotify'],
      quotaPulse: ['guard', 'quotaPulse', 'quotaLabel'],
      safeAutoAccept: ['guard', 'safeAutoAccept', 'autoAcceptLabel'],
      promptLibrary: ['conversation', 'promptLibrary', 'modPromptLibrary'],
    };
    for (const grp of groups) {
      const grid = el('div', 'ag-sag-mod-grid');
      for (const m of allMeta.filter((x) => x.group === grp.id && !x.parentId)) {
        const isOn = Boolean(cfg.modules?.[m.id]);
        const mTitle = t(m.labelKey, m.id);
        const subMods = allMeta.filter((sub) => sub.parentId === m.id);
        const card = el('div', 'ag-sag-mod-card', '', { 'data-ag-sag-mod-card': m.id, 'data-active': isOn ? '1' : '0' }, [
          el('div', 'ag-sag-mod-card-head', '', { 'data-ag-sag-setting': m.id }, [
            el('span', 'ag-sag-mod-card-title', mTitle),
            mkSwitch({
              checked: isOn,
              attr: 'data-ag-sag-mod',
              val: m.id,
              risk: m.aggressive ? 'high' : '',
              title: mTitle,
              onClick: () => updateConfig({ modules: { ...cfg.modules, [m.id]: !isOn } }),
            }),
          ]),
          el('div', 'ag-sag-mod-card-desc', t(m.descKey, '')),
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
            ? btn('ag-sag-link-btn', t(destinations[m.id][2]), { 'data-ag-sag-goto': destinations[m.id][0] }, () => gotoTab(destinations[m.id][0], destinations[m.id][1]))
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
