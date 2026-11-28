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
    const { doc, coexist, cfg, t, mkSwitch, updateConfig, gotoTab } = ctx;
    const groups = coexist?.MODULE_GROUPS || [
      { id: 'ui', layer: 'L1', settingsTab: 'ui' },
      { id: 'conversation', layer: 'L2', settingsTab: 'conversation' },
      { id: 'guard', layer: 'L3', settingsTab: 'guard' },
    ];
    const metaMap = coexist?.MODULE_META || {};
    const allMeta = Object.values(metaMap);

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
    };
    for (const grp of groups) {
      const grpBox = doc.createElement('div');
      grpBox.className = 'ag-sag-overview-group';
      grpBox.setAttribute('data-ag-sag-group', grp.id);

      const gHead = doc.createElement('div');
      gHead.className = 'ag-sag-group-title';
      gHead.textContent = groupTitleMap[grp.id] || grp.id;
      grpBox.appendChild(gHead);

      const grid = doc.createElement('div');
      grid.className = 'ag-sag-mod-grid';

      const topMods = allMeta.filter((m) => m.group === grp.id && !m.parentId);
      for (const m of topMods) {
        const isOn = Boolean(cfg.modules?.[m.id]);
        const card = doc.createElement('div');
        card.className = 'ag-sag-mod-card';
        card.setAttribute('data-ag-sag-mod-card', m.id);
        card.setAttribute('data-active', isOn ? '1' : '0');

        const mTitle = t(m.labelKey, m.id);
        const mDesc = t(m.descKey, '');
        const subMods = allMeta.filter((sub) => sub.parentId === m.id);
        const head = doc.createElement('div');
        head.className = 'ag-sag-mod-card-head';
        const titleEl = doc.createElement('span');
        titleEl.className = 'ag-sag-mod-card-title';
        titleEl.textContent = mTitle;
        head.appendChild(titleEl);
        head.appendChild(
          mkSwitch({
            checked: isOn,
            attr: 'data-ag-sag-mod',
            val: m.id,
            risk: m.aggressive ? 'high' : '',
            title: mTitle,
            onClick: () => updateConfig({ modules: { ...cfg.modules, [m.id]: !isOn } }),
          })
        );
        card.appendChild(head);
        head.setAttribute('data-ag-sag-setting', m.id);

        const descEl = doc.createElement('div');
        descEl.className = 'ag-sag-mod-card-desc';
        descEl.textContent = mDesc;
        card.appendChild(descEl);

        // Child module switch (e.g., precompactExport inside compactGuard)
        for (const sub of subMods) {
          const subOn = Boolean(cfg.modules?.[sub.id]);
          const subRow = doc.createElement('div');
          subRow.className = 'ag-sag-mod-sub';
          subRow.setAttribute('data-ag-sag-setting', sub.id);
          const subLbl = doc.createElement('span');
          subLbl.textContent = t(sub.labelKey, sub.id);
          subRow.appendChild(subLbl);
          subRow.appendChild(
            mkSwitch({
              checked: subOn,
              attr: 'data-ag-sag-mod',
              val: sub.id,
              title: t(sub.labelKey, sub.id),
              onClick: () => updateConfig({ modules: { ...cfg.modules, [sub.id]: !subOn } }),
            })
          );
          card.appendChild(subRow);
        }

        const target = destinations[m.id];
        if (target) {
          const [tab, id, label] = target;
          const button = doc.createElement('button');
          button.type = 'button';
          button.className = 'ag-sag-link-btn';
          button.setAttribute('data-ag-sag-goto', tab);
          button.textContent = t(label);
          button.addEventListener('click', () => gotoTab(tab, id));
          card.appendChild(button);
        }
        grid.appendChild(card);
      }

      grpBox.appendChild(grid);
      pane.appendChild(grpBox);
    }
  }

  return { renderOverviewTab };
});
