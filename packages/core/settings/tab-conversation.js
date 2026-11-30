// agy-Sag — Settings Hub Tab: Conversation (UMD, zero runtime deps)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSagSettingsTabConversation = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  function renderConversationTab(pane, ctx) {
    const {
      doc,
      i18n,
      options,
      cfg,
      t,
      el,
      mkChip,
      mkSuiteRow,
      updateConfig,
      downloadJsonPayload,
      getMountedRoots,
      uiState,
      THRESHOLD_PRESETS,
    } = ctx;

    const thGrid = el('div', 'ag-sag-ext-grid');
    for (const preset of THRESHOLD_PRESETS) {
      const b = mkChip({
        label: preset === 'off' ? t('cfgThresholdOff', 'Off') : `${preset}%`,
        active: cfg.compactThreshold === preset,
        attr: 'data-ag-sag-th',
        val: preset,
        onClick: () => updateConfig({ compactThreshold: preset }),
      });
      b.setAttribute('data-ag-sg-th', String(preset));
      thGrid.appendChild(b);
    }
    pane.appendChild(mkSuiteRow(t('cfgThreshold', 'Auto-Compact Threshold'), t('convThresholdsDesc', ''), thGrid, { searchExtra: 'compactThreshold percent' }));

    const modeGrid = el('div', 'ag-sag-ext-grid');
    const curMode = cfg.compactTriggerMode || 'auto-silent';
    for (const [mKey, mLbl] of [
      ['auto-silent', t('cfgModeSilent', 'Silent Auto')],
      ['confirm', t('cfgModeConfirm', 'Confirm Bar')],
      ['fill-only', t('cfgModeFill', 'Fill Only')],
      ['auto-countdown', t('cfgModeCountdown', 'Auto (3s)')],
    ]) {
      const b = mkChip({
        label: mLbl,
        active: curMode === mKey,
        attr: 'data-ag-sg-mode',
        val: mKey,
        onClick: () => updateConfig({ compactTriggerMode: mKey }),
      });
      b.setAttribute('data-ag-sag-mode', mKey);
      modeGrid.appendChild(b);
    }
    const modeHints = {
      'auto-silent': 'setModeHintSilent',
      confirm: 'setModeHintConfirm',
      'fill-only': 'setModeHintFill',
      'auto-countdown': 'setModeHintCountdown',
    };
    pane.appendChild(
      mkSuiteRow(t('cfgMode', 'Trigger Mode'), t(modeHints[curMode] || 'setDescMode', t('setDescMode', '')), modeGrid, {
        searchExtra: 'compactTriggerMode silent confirm',
      })
    );

    const focusGrid = el('div', 'ag-sag-ext-grid');
    for (const [fKey, fLbl] of [
      ['default', t('cfgFocusDefault', 'Default')],
      ['code-errors', t('cfgFocusCode', 'Code & Errors')],
      ['bookmarks', t('cfgFocusBookmarks', 'Bookmarks')],
      ['custom', t('cfgFocusCustom', 'Custom')],
    ]) {
      const b = mkChip({
        label: fLbl,
        active: (cfg.compactFocusPreset || 'default') === fKey,
        attr: 'data-ag-sg-focus',
        val: fKey,
        onClick: () => updateConfig({ compactFocusPreset: fKey }),
      });
      b.setAttribute('data-ag-sag-focus', fKey);
      focusGrid.appendChild(b);
    }
    let focusInp = null;
    if (cfg.compactFocusPreset === 'custom') {
      focusInp = el('input', 'ag-sag-search-input', '', {
        type: 'text',
        'data-ag-sg-custom-focus': '1',
        placeholder: t('cfgFocusCustomPlaceholder', ''),
        value: cfg.customCompactFocus || '',
      });
      focusInp.addEventListener('input', () => updateConfig({ customCompactFocus: focusInp.value }));
    }
    pane.appendChild(
      mkSuiteRow(t('cfgFocus', 'Preserve Focus'), '', el('div', 'ag-sag-pack-ctrl', '', null, [focusGrid, focusInp]), {
        stacked: cfg.compactFocusPreset === 'custom',
        searchExtra: 'compactFocusPreset customCompactFocus',
      })
    );

    const bmState = typeof options.getBookmarkState === 'function' ? options.getBookmarkState() : null;
    pane.appendChild(
      mkSuiteRow(
        t('convBookmarksLabel', 'Turn Bookmarks & Vault'),
        t('convBookmarksDesc', ''),
        el('div', 'ag-sag-ext-grid', '', null, [
          el('span', 'ag-sag-badge-note', `${bmState?.bookmarkCount ?? 0} ★`),
          typeof options.onOpenVault === 'function'
            ? mkChip({
                label: t('convOpenVaultBtn', 'Open Bookmark Vault'),
                active: false,
                testId: 'ag-sag-open-vault-btn',
                onClick: () => options.onOpenVault(),
              })
            : null,
        ]),
        { searchExtra: 'outlineBookmarks vault' }
      )
    );

    const pqState = typeof options.getQueueState === 'function' ? options.getQueueState() : null;
    pane.appendChild(
      mkSuiteRow(
        t('convQueueLabel', 'Prompt Queue'),
        t('convQueueDesc', ''),
        el('span', 'ag-sag-badge-note', i18n.formatTemplate(t('cardChipQueue', '{n} queued'), { n: pqState?.itemCount ?? 0 })),
        { searchExtra: 'promptQueue' }
      )
    );

    const dgState = typeof options.getDraftState === 'function' ? options.getDraftState() : null;
    pane.appendChild(
      mkSuiteRow(
        t('cfgModDraftGuard', 'Draft Guard'),
        t('convDraftDesc', ''),
        el('span', 'ag-sag-badge-note', i18n.formatTemplate(t('convDraftCount', '{n} drafts'), { n: dgState?.savedDraftCount ?? 0 })),
        { searchExtra: 'draftGuard' }
      )
    );

    const ui = ctx.resolveDep('__agSagSettingsTabUi', './settings/tab-ui.js');
    ui?.renderReadingSettings(pane, ctx);
    ui?.renderThoughtSettings(pane, ctx);

    const plDetails = el('details', 'ag-sag-details', '', { 'data-testid': 'ag-sag-adv-pl' }, [
      el('summary', '', t('convPlAdvSummary', 'Prompt Library Management')),
    ]);
    if (uiState.plDetailsOpen || uiState.plStatusText) plDetails.open = true;
    plDetails.addEventListener('toggle', () => { uiState.plDetailsOpen = Boolean(plDetails.open); });

    const plState = typeof options.getPromptLibraryState === 'function' ? options.getPromptLibraryState() : null;
    const plBtnRow = el('div', 'ag-sag-ext-grid', '', null, [
      el('span', 'ag-sag-badge-note', i18n.formatTemplate(t('convPlCountBadge', '{user} custom · {nov} NOV read-only'), {
        user: plState?.userSnippetCount ?? 0,
        nov: plState?.novTemplateCount ?? 0,
      })),
      typeof options.onOpenPromptLibrary === 'function'
        ? mkChip({
            label: t('convPlOpenBtn', 'Open Palette'),
            active: false,
            testId: 'ag-sag-pl-open-from-settings',
            disabled: !cfg.modules?.promptLibrary,
            onClick: () => options.onOpenPromptLibrary(),
          })
        : null,
    ]);

    const plStatus = el('div', 'ag-sag-pack-status', uiState.plStatusText || '', {
      'data-testid': 'ag-sag-pl-cfg-status',
      'data-tone': uiState.plStatusText ? (uiState.plStatusTone || 'info') : false,
      hidden: !uiState.plStatusText,
    });
    const setPlStatus = (msg, tone = 'ok') => {
      uiState.plStatusText = String(msg || '');
      uiState.plStatusTone = tone;
      const { mountedEl, drawerBodyEl } = getMountedRoots();
      for (const target of new Set([
        plStatus,
        mountedEl?.querySelector?.('[data-testid="ag-sag-pl-cfg-status"]'),
        drawerBodyEl?.querySelector?.('[data-testid="ag-sag-pl-cfg-status"]'),
        doc.querySelector?.('[data-testid="ag-sag-pl-cfg-status"]'),
      ])) {
        if (!target) continue;
        target.textContent = uiState.plStatusText;
        target.setAttribute('data-tone', tone);
        target.hidden = !uiState.plStatusText;
      }
    };

    if (typeof options.onExportPromptSnippets === 'function') {
      plBtnRow.appendChild(
        mkChip({
          label: t('convPlExportBtn', 'Export Snippets JSON'),
          active: false,
          testId: 'ag-sag-pl-export-btn',
          onClick: () => {
            uiState.plDetailsOpen = true;
            const rawJson = options.onExportPromptSnippets();
            let parsed = null;
            try { parsed = JSON.parse(rawJson); } catch {}
            downloadJsonPayload('agy-sag-prompt-snippets.json', parsed || { version: 1, snippets: [] });
            setPlStatus(i18n.formatTemplate(t('convPlExportDone', 'Exported ({n})'), { n: Array.isArray(parsed?.snippets) ? parsed.snippets.length : 0 }), 'ok');
          },
        })
      );
    }

    const plImpTa = el('textarea', 'ag-sag-pack-textarea', '', {
      'data-testid': 'ag-sag-pl-import-textarea',
      spellcheck: 'false',
      placeholder: t('convPlImportPlaceholder', ''),
      value: uiState.plImportDraftText,
    });
    plImpTa.addEventListener('input', () => { uiState.plImportDraftText = plImpTa.value; });

    if (typeof options.onImportPromptSnippets === 'function') {
      plBtnRow.appendChild(
        mkChip({
          label: t('convPlImportBtn', 'Validate & Import Snippets'),
          active: true,
          testId: 'ag-sag-pl-import-btn',
          onClick: () => {
            uiState.plDetailsOpen = true;
            const rawVal = plImpTa.value;
            uiState.plImportDraftText = rawVal;
            const res = options.onImportPromptSnippets(rawVal);
            if (!res || !res.ok) {
              setPlStatus((res?.errors || [t('convPlImportErr', 'Invalid JSON')]).join('; '), 'error');
              return;
            }
            uiState.plImportDraftText = '';
            const { mountedEl, drawerBodyEl } = getMountedRoots();
            for (const liveTa of new Set([
              plImpTa,
              mountedEl?.querySelector?.('[data-testid="ag-sag-pl-import-textarea"]'),
              drawerBodyEl?.querySelector?.('[data-testid="ag-sag-pl-import-textarea"]'),
              doc.querySelector?.('[data-testid="ag-sag-pl-import-textarea"]'),
            ])) {
              if (liveTa) liveTa.value = '';
            }
            setPlStatus(
              i18n.formatTemplate(t('convPlImportOk', 'Imported {count} ({total} total)'), {
                count: res.count ?? 0,
                total: res.total ?? 0,
              }),
              'ok'
            );
          },
        })
      );
    }

    plDetails.appendChild(
      mkSuiteRow(t('modPromptLibrary', 'Prompt Library'), t('modDescPromptLibrary', ''), el('div', 'ag-sag-pack-ctrl', '', null, [plBtnRow, plImpTa, plStatus]), {
        stacked: true,
        searchExtra: 'promptLibrary snippet template slash import export',
      })
    );
    pane.appendChild(plDetails);

    if (typeof options.onExportSession === 'function') {
      pane.appendChild(
        mkSuiteRow(
          t('convExportChatLabel', 'Export Current Chat'),
          t('convExportChatDesc', 'Download a redacted Markdown copy of this conversation.'),
          mkChip({
            label: t('cardExportMdBtn', 'Export MD'),
            testId: 'ag-sag-conv-export-md-btn',
            onClick: () => options.onExportSession(),
          }),
          { searchExtra: 'export markdown chat archive download' }
        )
      );
    }
  }

  return { renderConversationTab };
});
