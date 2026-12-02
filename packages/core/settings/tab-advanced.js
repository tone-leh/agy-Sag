// agy-Sag — Settings Hub Tab: Advanced, Diagnostics & Storage Audit (UMD, zero runtime deps)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSagSettingsTabAdvanced = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  function renderAdvancedTab(pane, ctx) {
    const {
      doc,
      win,
      coexist,
      i18n,
      options,
      cfg,
      t,
      el,
      mkSuiteRow,
      novConnected,
      novState,
      updateConfig,
      refreshAllViews,
      downloadJsonPayload,
      formatStorageBytes,
      getMountedRoots,
      isDestroyed,
      uiState,
    } = ctx;
    const mkChip = ctx.mkChip || ((o) => el('button', 'ag-sag-chip', o?.label || ''));
    const mkActionBtn = ctx.mkActionBtn || ((o) => mkChip({ ...o, active: false }));
    const mkGroupCard = ctx.mkGroupCard || ((title, extra, rows = []) => el('div', 'ag-sag-group-card', '', null, [title ? el('strong', '', title) : null, extra, ...rows]));

    const cfgStatusEl = el('div', 'ag-sag-pack-status', uiState.cfgStatusText || '', {
      'data-testid': 'ag-sag-cfg-status',
      'data-tone': uiState.cfgStatusText ? (uiState.cfgStatusTone || 'info') : false,
      hidden: !uiState.cfgStatusText,
    });
    const setCfgStatus = (msg, tone = 'ok') => {
      uiState.cfgStatusText = String(msg || '');
      uiState.cfgStatusTone = tone;
      if (typeof ctx.syncStatusTarget === 'function') {
        ctx.syncStatusTarget(cfgStatusEl, 'ag-sag-cfg-status', uiState.cfgStatusText, tone);
        return;
      }
      cfgStatusEl.textContent = uiState.cfgStatusText;
      cfgStatusEl.setAttribute('data-tone', tone);
      cfgStatusEl.hidden = !uiState.cfgStatusText;
    };

    const exportRow = mkSuiteRow(
      t('advExportLabel', 'Export Config'),
      t('advExportDesc', ''),
      mkActionBtn({
        label: t('advExportBtn', 'Export JSON'),
        testId: 'ag-sag-cfg-export-btn',
        onClick: () => {
          downloadJsonPayload('agy-sag-config.json', cfg);
          setCfgStatus(t('advExportDone', 'Exported'), 'ok');
        },
      }),
      { searchExtra: 'export config json' }
    );

    const impTa = el('textarea', 'ag-sag-pack-textarea', '', {
      'data-testid': 'ag-sag-cfg-import-textarea',
      spellcheck: 'false',
      placeholder: t('advImportPlaceholder', ''),
      value: uiState.cfgImportDraftText,
    });
    const previewBox = el('div', 'ag-sag-confirm-box', '', {
      'data-testid': 'ag-sag-cfg-preview',
      hidden: true,
    });

    const inspectDraft = (rawText) => {
      const s = String(rawText || '').trim();
      if (!s) return { ok: false, errorType: 'empty' };
      let parsed = null;
      try {
        parsed = JSON.parse(s);
      } catch {
        return { ok: false, errorType: 'parse' };
      }
      if (typeof coexist?.inspectConfigPatch === 'function') {
        return coexist.inspectConfigPatch(parsed, cfg);
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ok: false, errorType: 'object' };
      return { ok: true, validKeys: Object.keys(parsed), invalidFields: [], changes: [], mergedConfig: coexist.sanitizeConfig(parsed, cfg), enablesLiveAutoAccept: false };
    };

    const getImportBlockingError = (inspected) => {
      if (!inspected) return t('advImportErr', 'Invalid JSON');
      if (Array.isArray(inspected.invalidFields) && inspected.invalidFields.includes('autoAcceptCustomPatterns')) {
        const aaDetail = inspected.invalidDetails?.autoAcceptCustomPatterns;
        if (aaDetail?.reason === 'too-many') {
          return i18n.formatTemplate(
            t('aaCustomLimitExceeded', 'Not saved: at most 30 rules allowed ({n} entered); remove extra rules and save again'),
            { n: aaDetail.count ?? 31 }
          );
        }
        const detailList = Array.isArray(aaDetail?.invalidItems) && aaDetail.invalidItems.length > 0
          ? aaDetail.invalidItems
              .slice(0, 3)
              .map((item) => (item.index >= 0 ? `${item.index + 1}: ${String(item.pattern || '').slice(0, 32)}` : String(item.reason || 'invalid')))
              .join('; ')
          : 'autoAcceptCustomPatterns';
        return i18n.formatTemplate(
          t('advImportBadPatterns', 'Not imported: custom allow rules rejected ({list})'),
          { list: detailList }
        );
      }
      if (!inspected.ok) {
        const invalidList = Array.isArray(inspected.invalidFields) && inspected.invalidFields.length > 0
          ? inspected.invalidFields.join(', ')
          : '';
        return inspected.errorType === 'empty-patch'
          ? t('advImportNoValidKeys', 'No recognized setting keys found; nothing changed.')
          : inspected.errorType === 'invalid-fields' && invalidList
            ? i18n.formatTemplate(t('advImportInvalidFields', 'Not imported: invalid field values ({fields})'), { fields: invalidList })
            : t('advImportErr', 'Invalid JSON');
      }
      return '';
    };

    const syncImportPreview = () => {
      while (previewBox.firstChild) previewBox.removeChild(previewBox.firstChild);
      const raw = impTa.value.trim();
      if (!raw) {
        previewBox.hidden = true;
        return;
      }
      const res = inspectDraft(raw);
      const blockErr = getImportBlockingError(res);
      if (blockErr) {
        previewBox.hidden = false;
        previewBox.appendChild(el('div', 'ag-sag-field-err', blockErr));
        return;
      }
      previewBox.hidden = false;
      previewBox.appendChild(
        el(
          'strong',
          '',
          i18n.formatTemplate(t('advImportPreviewTitle', 'Will update {changed} settings (keeps all other settings)'), {
            changed: res.changes.length,
          })
        )
      );
      if (res.changes.length > 0) {
        previewBox.appendChild(
          el(
            'div',
            'ag-sag-badge-note',
            res.changes
              .slice(0, 6)
              .map((c) => `${c.key}: ${c.from} → ${c.to}`)
              .join(' · ') + (res.changes.length > 6 ? ' …' : '')
          )
        );
      } else {
        previewBox.appendChild(el('div', 'ag-sag-badge-note', t('advImportNoDiff', 'Values match your current settings.')));
      }
      if (res.invalidFields.length > 0) {
        previewBox.appendChild(
          el(
            'div',
            'ag-sag-field-err',
            i18n.formatTemplate(t('advImportIgnoredKeys', 'Ignored unknown or invalid fields: {keys}'), {
              keys: res.invalidFields.slice(0, 4).join(', '),
            })
          )
        );
      }
    };

    impTa.addEventListener('input', () => {
      uiState.cfgImportDraftText = impTa.value;
      uiState.cfgImportLiveConfirm = null;
      syncImportPreview();
    });
    if (uiState.cfgImportDraftText) syncImportPreview();

    const cfgFileInput = el('input', '', '', {
      type: 'file',
      accept: '.json,application/json',
      style: 'display:none',
      'data-testid': 'ag-sag-cfg-import-file',
    });
    const cfgPickFileBtn = mkActionBtn({
      label: t('convPlPickFileBtn', 'Choose JSON File'),
      testId: 'ag-sag-cfg-pick-file-btn',
      onClick: () => cfgFileInput.click?.(),
    });
    cfgFileInput.addEventListener('change', async () => {
      const f = cfgFileInput.files?.[0];
      if (!f) return;
      try {
        const text = typeof f.text === 'function' ? await f.text() : '';
        uiState.cfgImportDraftText = text;
        impTa.value = text;
        uiState.cfgImportLiveConfirm = null;
        syncImportPreview();
      } catch {
        setCfgStatus(t('advFileReadErr', 'Unable to read the selected file'), 'error');
      } finally {
        try { cfgFileInput.value = ''; } catch {}
      }
    });

    const applyInspectedImport = (inspected) => {
      uiState.cfgUndoSnapshot = {
        ...cfg,
        modules: { ...(cfg.modules || {}) },
        autoAcceptCustomPatterns: Array.isArray(cfg.autoAcceptCustomPatterns) ? cfg.autoAcceptCustomPatterns.slice() : [],
      };
      uiState.cfgImportLiveConfirm = null;
      updateConfig(inspected.mergedConfig);
      setCfgStatus(
        i18n.formatTemplate(t('advImportMergedOk', 'Merged {n} updated settings (other settings preserved)'), {
          n: inspected.changes.length || inspected.validKeys.length,
        }),
        'ok'
      );
    };

    const importBtn = mkActionBtn({
      label: t('advImportApplyBtn', 'Validate & Merge Import'),
      tone: 'primary',
      testId: 'ag-sag-cfg-import-btn',
      onClick: () => {
        uiState.cfgImportDraftText = impTa.value;
        const inspected = inspectDraft(impTa.value);
        const blockErr = getImportBlockingError(inspected);
        if (blockErr) {
          setCfgStatus(blockErr, 'error');
          return;
        }
        if (inspected.enablesLiveAutoAccept) {
          uiState.cfgImportLiveConfirm = inspected;
          refreshAllViews();
          return;
        }
        applyInspectedImport(inspected);
      },
    });

    const undoImportBtn = uiState.cfgUndoSnapshot
      ? mkActionBtn({
          label: t('advImportUndoBtn', 'Undo Last Import'),
          testId: 'ag-sag-cfg-undo-btn',
          onClick: () => {
            const snap = uiState.cfgUndoSnapshot;
            if (!snap) return;
            const transition = coexist?.evaluateLiveApprovalTransition?.(cfg, snap);
            if (transition?.needsConfirm) {
              uiState.cfgImportLiveConfirm = {
                ok: true,
                changes: [{ key: 'restore-snapshot' }],
                validKeys: 1,
                mergedConfig: snap,
                enablesLiveAutoAccept: true,
                approvalTransition: transition,
              };
              refreshAllViews();
              return;
            }
            uiState.cfgUndoSnapshot = null;
            updateConfig(snap);
            setCfgStatus(t('advImportUndone', 'Restored settings from before import'), 'ok');
          },
        })
      : null;

    let liveConfirmEl = null;
    if (uiState.cfgImportLiveConfirm) {
      const aaState = typeof options?.getAutoAcceptState === 'function' ? options.getAutoAcceptState() : null;
      const canLiveClick = aaState ? aaState.hasHostVerifier !== false : true;
      const tr = uiState.cfgImportLiveConfirm.approvalTransition;
      const ruleLines = [];
      for (const r of tr?.addedRules || []) ruleLines.push(`+ ${r}`);
      for (const r of tr?.removedRules || []) ruleLines.push(`- ${r}`);
      if (uiState.cfgImportLiveConfirm.mergedConfig?.autoAcceptPolicy) {
        const effRules = uiState.cfgImportLiveConfirm.mergedConfig.autoAcceptCustomPatterns || [];
        if (uiState.cfgImportLiveConfirm.mergedConfig.autoAcceptPolicy === 'custom' && ruleLines.length === 0 && effRules.length > 0) {
          for (const r of effRules) ruleLines.push(`= ${r}`);
        }
      }
      const ruleDiffText = ruleLines.length > 0 ? ` (${ruleLines.join(' ; ')})` : '';
      const confirmDesc = canLiveClick
        ? `${t('advImportLiveAaBody', 'Confirm applying this config, or keep auto-approval in log-only trial mode.')}${ruleDiffText}`
        : `${t('aaNoHostVerifierBanner', 'App request check unavailable — trial logs still work, live clicks stay manual until verified')}${ruleDiffText}`;
      liveConfirmEl = el('div', 'ag-sag-confirm-box', '', { 'data-testid': 'ag-sag-cfg-aa-confirm' }, [
        el(
          'strong',
          '',
          canLiveClick
            ? t('advImportLiveAaTitle', 'This import turns on live auto-approval')
            : t('advImportDryRunTitle', 'Host verification unavailable — apply as trial mode?')
        ),
        el('span', '', confirmDesc),
        el('div', 'ag-sag-ext-grid', '', null, [
          canLiveClick
            ? mkActionBtn({
                label: t('aaConfirmLiveBtn', 'Apply with live auto-approval'),
                tone: 'primary',
                testId: 'ag-sag-cfg-aa-confirm-yes',
                onClick: () => applyInspectedImport(uiState.cfgImportLiveConfirm),
              })
            : null,
          mkActionBtn({
            label: t('advImportDryRunInsteadBtn', 'Apply safely (trial mode)'),
            tone: canLiveClick ? '' : 'primary',
            testId: 'ag-sag-cfg-aa-confirm-safe',
            onClick: () => {
              const patched = { ...uiState.cfgImportLiveConfirm, mergedConfig: { ...uiState.cfgImportLiveConfirm.mergedConfig, autoAcceptDryRun: true } };
              applyInspectedImport(patched);
            },
          }),
          mkActionBtn({
            label: t('advResetCancelBtn', 'Cancel'),
            onClick: () => {
              uiState.cfgImportLiveConfirm = null;
              refreshAllViews();
            },
          }),
        ].filter(Boolean)),
      ]);
    }

    const importRow = mkSuiteRow(
      t('advImportLabel', 'Import Config'),
      t('advImportMergeDesc', 'Pick a file or paste partial JSON; only listed fields change and unrecognized fields are skipped'),
      el('div', 'ag-sag-pack-ctrl', '', null, [
        cfgFileInput,
        impTa,
        previewBox,
        liveConfirmEl,
        el('div', 'ag-sag-ext-grid', '', null, [cfgPickFileBtn, importBtn, undoImportBtn]),
      ]),
      { stacked: true, searchExtra: 'import config json' }
    );

    const resetCtrl = el('div', 'ag-sag-ext-grid');
    if (!uiState.resetConfirmPending) {
      resetCtrl.appendChild(
        mkActionBtn({
          label: t('advResetBtn', 'Reset Defaults'),
          tone: 'danger',
          testId: 'ag-sag-reset-btn',
          onClick: () => { uiState.resetConfirmPending = true; refreshAllViews(); },
        })
      );
    } else {
      resetCtrl.appendChild(
        mkActionBtn({
          label: t('advResetConfirmBtn', 'Confirm Reset?'),
          tone: 'danger',
          testId: 'ag-sag-reset-confirm',
          onClick: () => {
            uiState.resetConfirmPending = false;
            uiState.cfgUndoSnapshot = null;
            uiState.cfgImportLiveConfirm = null;
            uiState.customCssDraftText = uiState.customPatternsDraftText = null;
            uiState.customCssStatusText = uiState.customPatternsStatusText = uiState.cfgImportDraftText = uiState.plImportDraftText = uiState.plStatusText = '';
            uiState.diagCopiedFeedback = false;
            uiState.cfgStatusText = t('advResetDone', 'Restored defaults');
            uiState.cfgStatusTone = 'ok';
            const def = coexist.DEFAULT_CONFIG;
            updateConfig({ ...def, modules: { ...def.modules } });
          },
        })
      );
      resetCtrl.appendChild(
        mkActionBtn({
          label: t('advResetCancelBtn', 'Cancel'),
          testId: 'ag-sag-reset-cancel',
          onClick: () => { uiState.resetConfirmPending = false; refreshAllViews(); },
        })
      );
    }
    const resetRow = mkSuiteRow(t('advResetLabel', 'Reset to Defaults'), t('advResetDesc', ''), resetCtrl, { searchExtra: 'reset default' });
    pane.appendChild(mkGroupCard(t('advGroupBackup', 'Backup, Import & Reset'), null, [exportRow, importRow, resetRow]));
    pane.appendChild(cfgStatusEl);

    const { drawerOpen, mountedMode } = getMountedRoots();
    const enabledModules = Object.keys(coexist?.MODULE_META || {}).filter((id) => Boolean(cfg?.modules?.[id]));
    const diagObj = {
      mountedMode: drawerOpen ? 'drawer' : mountedMode,
      locale: cfg.hostI18nLocale || 'auto',
      enabledModules,
      hostI18n: typeof options.getHostI18nState === 'function' ? options.getHostI18nState() : null,
      novConnected,
      novPreset: novState?.config?.preset || null,
    };
    const copyTextSafe = ctx.copyTextSafe || (async (text) => {
      if (typeof options.onCopyText === 'function') return (await Promise.resolve(options.onCopyText(text))) !== false;
      if (typeof win?.navigator?.clipboard?.writeText === 'function') {
        await win.navigator.clipboard.writeText(text);
        return true;
      }
      return false;
    });
    const handleCopy = (text, onOk) =>
      Promise.resolve(copyTextSafe(text))
        .then((ok) => {
          if (isDestroyed()) return;
          if (ok) { onOk(); refreshAllViews(); }
          else setCfgStatus(t('advCopyErr', 'Clipboard unavailable — open details to copy'), 'error');
        })
        .catch(() => { if (!isDestroyed()) setCfgStatus(t('advCopyErr', 'Clipboard unavailable — open details to copy'), 'error'); });

    const locLabel = !cfg.hostI18nLocale || cfg.hostI18nLocale === 'auto' ? t('hostI18nAuto', 'Auto Detect') : cfg.hostI18nLocale;
    const modeLabel = drawerOpen
      ? t('advDiagModeDrawer', 'Drawer')
      : mountedMode === 'prism'
        ? t('advDiagModePrism', 'Embedded')
        : mountedMode === 'native'
          ? t('advDiagModeNative', 'Settings Panel')
          : t('advDiagModeNone', 'Background');
    const diagJson = JSON.stringify(diagObj, null, 2);
    const diagRow = mkSuiteRow(
      t('advDiagLabel', 'Status Summary'),
      t('advDiagDesc', ''),
      el('div', 'ag-sag-pack-ctrl', '', null, [
        el('div', 'ag-sag-ext-grid', '', null, [
          mkActionBtn({
            label: uiState.diagCopiedFeedback ? t('advDiagCopied', 'Copied') : t('advDiagCopyBtn', 'Copy Status Summary'),
            testId: 'ag-sag-diag-copy-btn',
            onClick: () => handleCopy(diagJson, () => { uiState.diagCopiedFeedback = true; }),
          }),
        ]),
        el('details', 'ag-sag-details', '', null, [
          el('summary', '', `${locLabel} · ${modeLabel}`),
          el('pre', 'ag-sag-pack-textarea', diagJson, { 'data-testid': 'ag-sag-diag-pre' }),
        ]),
      ]),
      { stacked: true, searchExtra: 'diagnostics debug' }
    );

    const backupCliCmd = 'node cli/sag-cli.mjs storage backup --out=./agy-backup --dry-run';
    let stText = uiState.storageAuditState?.message || t('advStorageIdleHint', 'Click "Check Storage" to inspect local cache size');
    if (uiState.storageAuditState?.status === 'ok' && uiState.storageAuditState.data) {
      const d = uiState.storageAuditState.data;
      stText = i18n.formatTemplate(
        t('advStorageSummary', 'Total {total} ({files} files) · {sessions} sessions · {convs} chats · DB {wal} · {orphans} leftover'),
        {
          total: formatStorageBytes(d.totalBytes),
          files: d.totalFiles ?? 0,
          sessions: d.brainSessionCount ?? 0,
          convs: d.conversationCount ?? 0,
          wal: d.walActive ? t('advStorageWalActive', 'In Use') : t('advStorageWalSafe', 'Idle'),
          orphans: d.orphanCount ?? 0,
        }
      );
    }
    const storageRow = mkSuiteRow(
      t('advStorageLabel', 'Local Cache Audit'),
      t('advStorageDesc', ''),
      el('div', 'ag-sag-pack-ctrl', '', { 'data-testid': 'ag-sag-storage-box' }, [
        el('div', 'ag-sag-ext-grid', '', null, [
          mkActionBtn({
            label: uiState.storageAuditState?.status === 'loading' ? t('advStorageScanning', 'Checking…') : t('advStorageAuditBtn', 'Check Storage'),
            tone: 'primary',
            disabled: uiState.storageAuditState?.status === 'loading',
            testId: 'ag-sag-storage-audit-btn',
            onClick: () => {
              if (typeof options.onRequestStorageAudit !== 'function') {
                uiState.storageAuditState = { status: 'offline', data: null, message: t('advStorageOffline', '') };
                refreshAllViews();
                return;
              }
              uiState.storageAuditState = { status: 'loading', data: uiState.storageAuditState?.data || null, message: '' };
              refreshAllViews();
              Promise.resolve(options.onRequestStorageAudit())
                .then((res) => {
                  if (isDestroyed()) return;
                  if (res?.ok && res.data) uiState.storageAuditState = { status: 'ok', data: res.data, message: '' };
                  else if (res?.reason === 'bridge-offline') uiState.storageAuditState = { status: 'offline', data: null, message: t('advStorageOffline', '') };
                  else uiState.storageAuditState = { status: 'error', data: null, message: res?.error || t('advStorageOffline', '') };
                  refreshAllViews();
                })
                .catch(() => {
                  if (isDestroyed()) return;
                  uiState.storageAuditState = { status: 'error', data: null, message: t('advStorageOffline', '') };
                  refreshAllViews();
                });
            },
          }),
          mkActionBtn({
            label: uiState.storageCmdCopied ? t('advStorageCopiedCmd', 'Command Copied') : t('advStorageCopyCmdBtn', 'Copy Backup Command'),
            testId: 'ag-sag-storage-copy-cmd',
            onClick: () => handleCopy(backupCliCmd, () => { uiState.storageCmdCopied = true; }),
          }),
        ]),
        el('div', 'ag-sag-badge-note', stText, { 'data-testid': 'ag-sag-storage-summary' }),
      ]),
      { stacked: true, searchExtra: 'storage doctor audit backup wal sqlite brain disk' }
    );
    pane.appendChild(mkGroupCard(t('advGroupMaintenance', 'Status & Local Storage'), null, [diagRow, storageRow]));
  }

  return { renderAdvancedTab };
});
