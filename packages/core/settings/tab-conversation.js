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
    const mkActionBtn = ctx.mkActionBtn || ((o) => mkChip({ ...o, active: false }));
    const mkGroupCard = ctx.mkGroupCard || ((title, extra, rows = []) => el('div', 'ag-sag-group-card', '', null, [title ? el('strong', '', title) : null, extra, ...rows]));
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
              risk: opt.risk,
              attr: opt.attr,
              val: opt.attrVal ?? opt.value,
              testId: opt.testId,
              title: opt.title,
              disabled: opt.disabled,
              onClick: () => !opt.disabled && onChange?.(opt.value),
            })
          )
        ));

    const thGroup = mkRadioGroup({
      ariaLabel: t('cfgThreshold', 'Auto-Compact Threshold'),
      value: cfg.compactThreshold,
      options: THRESHOLD_PRESETS.map((preset) => ({
        value: preset,
        label: preset === 'off' ? t('cfgThresholdOff', 'Off') : `${preset}%`,
        attr: 'data-ag-sag-th',
        extraAttrs: { 'data-ag-sg-th': String(preset) },
      })),
      onChange: (preset) => updateConfig({ compactThreshold: preset }),
    });
    const thRow = mkSuiteRow(t('cfgThreshold', 'Auto-Compact Threshold'), t('convThresholdsDesc', ''), thGroup, {
      searchExtra: 'compactThreshold percent',
    });

    const curMode = cfg.compactTriggerMode || 'auto-silent';
    const modeGroup = mkRadioGroup({
      ariaLabel: t('cfgMode', 'Trigger Mode'),
      value: curMode,
      options: [
        { value: 'auto-silent', label: t('cfgModeSilent', 'Silent Auto'), attr: 'data-ag-sg-mode', extraAttrs: { 'data-ag-sag-mode': 'auto-silent' } },
        { value: 'confirm', label: t('cfgModeConfirm', 'Confirm Bar'), attr: 'data-ag-sg-mode', extraAttrs: { 'data-ag-sag-mode': 'confirm' } },
        { value: 'fill-only', label: t('cfgModeFill', 'Fill Only'), attr: 'data-ag-sg-mode', extraAttrs: { 'data-ag-sag-mode': 'fill-only' } },
        { value: 'auto-countdown', label: t('cfgModeCountdown', 'Auto (3s)'), attr: 'data-ag-sg-mode', extraAttrs: { 'data-ag-sag-mode': 'auto-countdown' } },
      ],
      onChange: (mKey) => updateConfig({ compactTriggerMode: mKey }),
    });
    const modeHints = {
      'auto-silent': 'setModeHintSilent',
      confirm: 'setModeHintConfirm',
      'fill-only': 'setModeHintFill',
      'auto-countdown': 'setModeHintCountdown',
    };
    const modeRow = mkSuiteRow(
      t('cfgMode', 'Trigger Mode'),
      t(modeHints[curMode] || 'setDescMode', t('setDescMode', '')),
      modeGroup,
      {
        searchExtra: 'compactTriggerMode silent confirm',
      }
    );

    const focusGroup = mkRadioGroup({
      ariaLabel: t('cfgFocus', 'Preserve Focus'),
      value: cfg.compactFocusPreset || 'default',
      options: [
        { value: 'default', label: t('cfgFocusDefault', 'Default'), attr: 'data-ag-sg-focus' },
        { value: 'code-errors', label: t('cfgFocusCode', 'Code & Errors'), attr: 'data-ag-sg-focus' },
        { value: 'bookmarks', label: t('cfgFocusBookmarks', 'Bookmarks'), attr: 'data-ag-sg-focus' },
        { value: 'custom', label: t('cfgFocusCustom', 'Custom'), attr: 'data-ag-sg-focus' },
      ],
      onChange: (fKey) => updateConfig({ compactFocusPreset: fKey }),
    });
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
    const focusRow = mkSuiteRow(
      t('cfgFocus', 'Preserve Focus'),
      t('convFocusDesc', 'Choose what stays prioritized when summarizing history'),
      el('div', 'ag-sag-pack-ctrl', '', null, [focusGroup, focusInp]),
      {
        stacked: cfg.compactFocusPreset === 'custom',
        searchExtra: 'compactFocusPreset customCompactFocus',
      }
    );
    pane.appendChild(mkGroupCard(t('convGroupCompact', 'Long Conversation Compression'), null, [thRow, modeRow, focusRow]));

    const bmState = typeof options.getBookmarkState === 'function' ? options.getBookmarkState() : null;
    const bmRow = mkSuiteRow(
      t('convBookmarksLabel', 'Turn Bookmarks & Vault'),
      t('convBookmarksDesc', ''),
      el('div', 'ag-sag-ext-grid', '', null, [
        el('span', 'ag-sag-badge-note', i18n.formatTemplate(t('convBmCount', '{n} saved'), { n: bmState?.bookmarkCount ?? 0 })),
        typeof options.onOpenVault === 'function'
          ? mkActionBtn({
              label: t('convOpenVaultBtn', 'Open Bookmark Vault'),
              testId: 'ag-sag-open-vault-btn',
              onClick: () => options.onOpenVault(),
            })
          : null,
      ]),
      { searchExtra: 'outlineBookmarks vault' }
    );

    const pqState = typeof options.getQueueState === 'function' ? options.getQueueState() : null;
    const pqRow = mkSuiteRow(
      t('convQueueLabel', 'Prompt Queue'),
      t('convQueueDesc', ''),
      el('span', 'ag-sag-badge-note', i18n.formatTemplate(t('cardChipQueue', '{n} queued'), { n: pqState?.itemCount ?? 0 })),
      { searchExtra: 'promptQueue' }
    );

    const dgState = typeof options.getDraftState === 'function' ? options.getDraftState() : null;
    const dgRow = mkSuiteRow(
      t('cfgModDraftGuard', 'Draft Guard'),
      t('convDraftDesc', ''),
      el('span', 'ag-sag-badge-note', i18n.formatTemplate(t('convDraftCount', '{n} drafts'), { n: dgState?.savedDraftCount ?? 0 })),
      { searchExtra: 'draftGuard' }
    );
    pane.appendChild(mkGroupCard(t('convGroupAssist', 'Bookmarks, Queue & Drafts'), null, [bmRow, pqRow, dgRow]));

    const ui = ctx.resolveDep('__agSagSettingsTabUi', './settings/tab-ui.js');
    ui?.renderReadingSettings(pane, ctx);
    ui?.renderThoughtSettings(pane, ctx);

    const plState = typeof options.getPromptLibraryState === 'function' ? options.getPromptLibraryState() : null;
    const plCountEl = el(
      'span',
      'ag-sag-badge-note',
      i18n.formatTemplate(t('convPlCountBadge', '{user} custom · {nov} from NOV'), {
        user: plState?.userSnippetCount ?? 0,
        nov: plState?.novTemplateCount ?? 0,
      })
    );
    const plOpenBtn =
      typeof options.onOpenPromptLibrary === 'function'
        ? mkActionBtn({
            label: t('convPlOpenBtn', 'Open Palette'),
            tone: 'primary',
            testId: 'ag-sag-pl-open-from-settings',
            disabled: !cfg.modules?.promptLibrary,
            onClick: () => options.onOpenPromptLibrary(),
          })
        : null;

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

    const plImpTa = el('textarea', 'ag-sag-pack-textarea', '', {
      'data-testid': 'ag-sag-pl-import-textarea',
      spellcheck: 'false',
      placeholder: t('convPlImportPlaceholder', ''),
      value: uiState.plImportDraftText,
    });
    plImpTa.addEventListener('input', () => { uiState.plImportDraftText = plImpTa.value; });

    const plFileInput = el('input', '', '', {
      type: 'file',
      accept: '.json,application/json',
      style: 'display:none',
      'data-testid': 'ag-sag-pl-import-file',
    });
    const plPickFileBtn = mkActionBtn({
      label: t('convPlPickFileBtn', 'Choose JSON File'),
      testId: 'ag-sag-pl-pick-file-btn',
      onClick: () => plFileInput.click?.(),
    });
    plFileInput.addEventListener('change', async () => {
      const f = plFileInput.files?.[0];
      if (!f) return;
      try {
        const text = typeof f.text === 'function' ? await f.text() : '';
        uiState.plImportDraftText = text;
        plImpTa.value = text;
        plDetails.open = true;
        uiState.plDetailsOpen = true;
      } catch (err) {
        setPlStatus(err?.message || 'File read error', 'error');
      } finally {
        try { plFileInput.value = ''; } catch {}
      }
    });

    const plActionRow = el('div', 'ag-sag-ext-grid', '', null, [plPickFileBtn]);
    if (typeof options.onExportPromptSnippets === 'function') {
      plActionRow.appendChild(
        mkActionBtn({
          label: t('convPlExportBtn', 'Export Snippets JSON'),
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

    const plImportBtn =
      typeof options.onImportPromptSnippets === 'function'
        ? mkActionBtn({
            label: t('convPlImportBtn', 'Validate & Import Snippets'),
            tone: 'primary',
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
        : null;

    const plMainRow = mkSuiteRow(
      t('modPromptLibrary', 'Prompt Library'),
      t('modDescPromptLibrary', ''),
      el('div', 'ag-sag-ext-grid', '', null, [plCountEl, plOpenBtn]),
      { searchExtra: 'modPromptLibrary pl promptLibrary snippet template slash' }
    );
    const plDetails = el('details', 'ag-sag-details', '', { 'data-testid': 'ag-sag-adv-pl' }, [
      el('summary', '', t('convPlManageSummary', 'Import or export saved templates')),
      mkSuiteRow(
        t('convPlManageLabel', 'Template Backup & Import'),
        t('convPlManageDesc', 'Export saved templates or import a JSON file'),
        el('div', 'ag-sag-pack-ctrl', '', null, [
          plFileInput,
          plActionRow,
          plImpTa,
          el('div', 'ag-sag-pack-actions', '', null, [plImportBtn, plStatus]),
        ]),
        {
          stacked: true,
          searchExtra: 'promptLibrary snippet template slash import export',
        }
      ),
    ]);
    if (uiState.plDetailsOpen || uiState.plStatusText) plDetails.open = true;
    plDetails.addEventListener('toggle', () => { uiState.plDetailsOpen = Boolean(plDetails.open); });

    pane.appendChild(mkGroupCard(t('convGroupPrompts', 'Prompt Templates'), null, [plMainRow]));
    pane.appendChild(plDetails);

    if (typeof options.onExportSession === 'function') {
      pane.appendChild(
        mkGroupCard(t('convGroupExport', 'Export Conversation'), null, [
          mkSuiteRow(
            t('convExportChatLabel', 'Export Current Chat'),
            t('convExportChatDesc', 'Download a redacted Markdown copy of this conversation.'),
            mkActionBtn({
              label: t('cardExportMdBtn', 'Export MD'),
              testId: 'ag-sag-conv-export-md-btn',
              onClick: () => options.onExportSession(),
            }),
            { searchExtra: 'precompactExport export markdown chat archive download' }
          ),
        ])
      );
    }
  }

  return { renderConversationTab };
});
