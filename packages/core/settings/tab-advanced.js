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
      mkChip,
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

    const cfgStatusEl = el('div', 'ag-sag-pack-status', uiState.cfgStatusText || '', {
      'data-testid': 'ag-sag-cfg-status',
      'data-tone': uiState.cfgStatusText ? (uiState.cfgStatusTone || 'info') : false,
      hidden: !uiState.cfgStatusText,
    });
    const setCfgStatus = (msg, tone = 'ok') => {
      uiState.cfgStatusText = String(msg || '');
      uiState.cfgStatusTone = tone;
      const { mountedEl, drawerBodyEl } = getMountedRoots();
      for (const target of new Set([
        cfgStatusEl,
        mountedEl?.querySelector?.('[data-testid="ag-sag-cfg-status"]'),
        drawerBodyEl?.querySelector?.('[data-testid="ag-sag-cfg-status"]'),
        doc.querySelector?.('[data-testid="ag-sag-cfg-status"]'),
      ])) {
        if (!target) continue;
        target.textContent = uiState.cfgStatusText;
        target.setAttribute('data-tone', tone);
        target.hidden = !uiState.cfgStatusText;
      }
    };

    pane.appendChild(
      mkSuiteRow(
        t('advExportLabel', 'Export Config'),
        t('advExportDesc', ''),
        mkChip({
          label: t('advExportBtn', 'Export JSON'),
          active: false,
          testId: 'ag-sag-cfg-export-btn',
          onClick: () => {
            downloadJsonPayload('agy-sag-config.json', cfg);
            setCfgStatus(t('advExportDone', 'Exported'), 'ok');
          },
        }),
        { searchExtra: 'export config json' }
      )
    );

    const impTa = el('textarea', 'ag-sag-pack-textarea', '', {
      'data-testid': 'ag-sag-cfg-import-textarea',
      spellcheck: 'false',
      placeholder: t('advImportPlaceholder', ''),
      value: uiState.cfgImportDraftText,
    });
    impTa.addEventListener('input', () => { uiState.cfgImportDraftText = impTa.value; });
    pane.appendChild(
      mkSuiteRow(
        t('advImportLabel', 'Import Config'),
        t('advImportDesc', ''),
        el('div', 'ag-sag-pack-ctrl', '', null, [
          impTa,
          el('div', 'ag-sag-ext-grid', '', null, [
            mkChip({
              label: t('advImportApplyBtn', 'Validate & Import'),
              active: true,
              testId: 'ag-sag-cfg-import-btn',
              onClick: () => {
                uiState.cfgImportDraftText = impTa.value;
                try {
                  const parsed = JSON.parse(impTa.value.trim());
                  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Must be a JSON object');
                  updateConfig(coexist.sanitizeConfig(parsed, coexist.DEFAULT_CONFIG));
                  setCfgStatus(t('advImportOk', 'Imported'), 'ok');
                } catch {
                  setCfgStatus(t('advImportErr', 'Invalid JSON'), 'error');
                }
              },
            }),
          ]),
        ]),
        { stacked: true, searchExtra: 'import config json' }
      )
    );

    const resetCtrl = el('div', 'ag-sag-ext-grid');
    if (!uiState.resetConfirmPending) {
      resetCtrl.appendChild(
        mkChip({
          label: t('advResetBtn', 'Reset Defaults'),
          active: false,
          risk: 'high',
          testId: 'ag-sag-reset-btn',
          onClick: () => { uiState.resetConfirmPending = true; refreshAllViews(); },
        })
      );
    } else {
      resetCtrl.appendChild(
        mkChip({
          label: t('advResetConfirmBtn', 'Confirm Reset?'),
          active: true,
          risk: 'high',
          testId: 'ag-sag-reset-confirm',
          onClick: () => {
            uiState.resetConfirmPending = false;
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
        mkChip({
          label: t('advResetCancelBtn', 'Cancel'),
          active: false,
          testId: 'ag-sag-reset-cancel',
          onClick: () => { uiState.resetConfirmPending = false; refreshAllViews(); },
        })
      );
    }
    pane.appendChild(mkSuiteRow(t('advResetLabel', 'Reset to Defaults'), t('advResetDesc', ''), resetCtrl, { searchExtra: 'reset default' }));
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
    const copyTextSafe = async (text) => {
      if (typeof options.onCopyText === 'function') return (await Promise.resolve(options.onCopyText(text))) !== false;
      if (typeof win?.navigator?.clipboard?.writeText === 'function') {
        await win.navigator.clipboard.writeText(text);
        return true;
      }
      return false;
    };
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
    pane.appendChild(
      mkSuiteRow(
        t('advDiagLabel', 'Diagnostics'),
        t('advDiagDesc', ''),
        el('div', 'ag-sag-pack-ctrl', '', null, [
          el('div', 'ag-sag-ext-grid', '', null, [
            mkChip({
              label: uiState.diagCopiedFeedback ? t('advDiagCopied', 'Copied') : t('advDiagCopyBtn', 'Copy Diagnostics'),
              active: false,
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
      )
    );

    const backupCliCmd = 'node cli/sag-cli.mjs storage backup --out=./agy-backup --dry-run';
    let stText = uiState.storageAuditState?.message || t('advStorageIdleHint', 'Click "Audit Storage" to inspect local cache usage (read-only)');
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
    pane.appendChild(
      mkSuiteRow(
        t('advStorageLabel', 'Local Storage Audit (Read-Only)'),
        t('advStorageDesc', ''),
        el('div', 'ag-sag-pack-ctrl', '', { 'data-testid': 'ag-sag-storage-box' }, [
          el('div', 'ag-sag-ext-grid', '', null, [
            mkChip({
              label: uiState.storageAuditState?.status === 'loading' ? t('advStorageScanning', 'Scanning…') : t('advStorageAuditBtn', 'Audit Storage'),
              active: uiState.storageAuditState?.status === 'ok',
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
            mkChip({
              label: uiState.storageCmdCopied ? t('advStorageCopiedCmd', 'CLI Copied') : t('advStorageCopyCmdBtn', 'Copy Backup CLI'),
              active: false,
              testId: 'ag-sag-storage-copy-cmd',
              onClick: () => handleCopy(backupCliCmd, () => { uiState.storageCmdCopied = true; }),
            }),
          ]),
          el('div', 'ag-sag-badge-note', stText, { 'data-testid': 'ag-sag-storage-summary' }),
        ]),
        { stacked: true, searchExtra: 'storage doctor audit backup wal sqlite brain disk' }
      )
    );
  }

  return { renderAdvancedTab };
});
