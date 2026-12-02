// agy-Sag — Settings Hub Tab: Dual-Star agy-NOV Synergy (UMD, zero runtime deps)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSagSettingsTabNov = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  const pascal = (s) => String(s || '').split('-').map((w) => w ? w[0].toUpperCase() + w.slice(1) : '').join('');

  function renderNovTab(pane, ctx) {
    const {
      i18n,
      options,
      cfg,
      t,
      novState,
      novConnected,
      novSynergy,
      novSynergyMod,
      el,
      btn,
      mkChip,
      mkSuiteRow,
      updateConfig,
      uiState,
      copyTextSafe,
      syncStatusTarget,
    } = ctx;
    const mkActionBtn = ctx.mkActionBtn || ((o) => mkChip({ ...o, active: false }));
    pane.setAttribute('data-testid', 'ag-sag-nov-panel');

    if (
      ctx.allowNovAutoRefresh !== false &&
      !novState?.bridgeConnected &&
      typeof novSynergy?.isBridgeAvailable === 'function' &&
      novSynergy.isBridgeAvailable() &&
      !uiState.novAutoRefreshInFlight &&
      !uiState.novAutoRefreshAttempted
    ) {
      uiState.novAutoRefreshInFlight = true;
      uiState.novAutoRefreshAttempted = true;
      Promise.resolve(novSynergy.refresh?.()).catch(() => {}).finally(() => { uiState.novAutoRefreshInFlight = false; });
    } else if (novConnected) {
      uiState.novAutoRefreshAttempted = false;
    }

    const novModulesMeta = novSynergyMod?.NOV_MODULES_META || [];
    const novCategoryMap = novSynergyMod?.NOV_MODULE_CATEGORIES || {};
    const novCategoryIds = novSynergyMod?.NOV_MODULE_CATEGORY_IDS || Object.keys(novCategoryMap);
    const novCategories = Array.isArray(novCategoryMap) ? novCategoryMap : novCategoryIds.map((id) => novCategoryMap[id]).filter(Boolean);
    const novPresetsMeta = novSynergyMod?.NOV_PRESETS_META || [];
    const installCmd = novSynergyMod?.NOV_INSTALL_CMD || 'agy plugin install https://github.com/tone-leh/agy-NOV';

    if (novConnected && novState) {
      const feed = typeof novSynergy?.getFeed === 'function' ? novSynergy.getFeed() : null;
      const syncStatus = typeof novSynergy?.getConfigSyncStatus === 'function' ? novSynergy.getConfigSyncStatus() : null;
      const writeOpts = novState.updatedAt ? { expectedUpdatedAt: novState.updatedAt } : undefined;
      const writeStatusEl = el('div', 'ag-sag-pack-status', uiState.novWriteStatusText || '', {
        'data-testid': 'ag-sag-nov-sync-status',
        'data-tone': uiState.novWriteStatusText ? (uiState.novWriteStatusTone || 'info') : false,
        hidden: !uiState.novWriteStatusText,
      });
      const setWriteStatus = (msg, tone = 'info') => {
        uiState.novWriteStatusText = String(msg || '');
        uiState.novWriteStatusTone = tone;
        if (typeof syncStatusTarget === 'function') syncStatusTarget(writeStatusEl, 'ag-sag-nov-sync-status', uiState.novWriteStatusText, tone);
        else { writeStatusEl.textContent = uiState.novWriteStatusText; writeStatusEl.setAttribute('data-tone', tone); writeStatusEl.hidden = !uiState.novWriteStatusText; }
      };
      const runNovWrite = (promise) =>
        Promise.resolve(promise).then((res) => {
          if (res && res.ok === false) {
            if (res.lockBusy) setWriteStatus(t('novLockBusyErr'), 'error');
            else if (res.conflict) { setWriteStatus(t('novSyncConflictErr'), 'error'); void novSynergy.refresh?.(); void novSynergy.fetchFeed?.(); }
            else if (res.error) setWriteStatus(res.error, 'error');
          } else if (uiState.novWriteStatusText) setWriteStatus('', '');
          return res;
        });

      const rawPresetId = novState.config?.preset || 'core';
      const matchedPreset = novPresetsMeta.find((p) => p && p.id === rawPresetId);
      const presetLabel = rawPresetId === 'custom' ? t('presetCustomTag') : t(`novPreset${pascal(rawPresetId)}`, matchedPreset?.nameEn || rawPresetId);
      const doRefresh = () => { setWriteStatus('', ''); void novSynergy.refresh(); void novSynergy.fetchFeed?.(); };
      pane.appendChild(
        el('div', 'ag-sag-nov-banner', '', null, [
          el('div', 'ag-sag-suite-label', '', null, [
            el('strong', '', t('novHeaderTitle')),
            el('span', 'ag-sag-nov-meta', i18n.formatTemplate(t('novConnectedMeta'), { ver: novState.version || '0.5.0', preset: presetLabel }), { 'data-testid': 'ag-sag-nov-meta' }),
          ]),
          typeof novSynergy?.refresh === 'function' ? mkActionBtn({ label: t('novRefreshBtn'), attr: 'data-ag-nov-refresh', val: '1', onClick: doRefresh }) : null,
        ])
      );
      if (syncStatus?.stale) {
        pane.appendChild(
          el('div', 'ag-sag-synergy-item', '', { 'data-testid': 'ag-sag-nov-sync-alert', 'data-status': 'warn' }, [
            el('span', 'ag-sag-synergy-text', t('novSyncStaleHint')),
            mkActionBtn({ label: t('novRefreshBtn'), attr: 'data-ag-nov-sync-refresh', val: '1', onClick: doRefresh }),
          ])
        );
      }
      pane.appendChild(writeStatusEl);

      const novPresetGrid = el('div', 'ag-sag-ext-grid');
      for (const p of novPresetsMeta) {
        const pk = `novPreset${pascal(p.id)}`;
        novPresetGrid.appendChild(
          mkChip({
            label: t(pk, p.nameEn),
            title: t(`${pk}Desc`, p.descEn),
            active: (novState.config?.preset || '') === p.id,
            attr: 'data-ag-nov-preset',
            val: p.id,
            risk: p.privacy === 'opt-in-network' ? 'high' : '',
            onClick: () => void runNovWrite(novSynergy.applyPreset(p.id, writeOpts)),
          })
        );
      }
      pane.appendChild(mkSuiteRow(t('novPresetLabel'), t('novPresetDesc'), novPresetGrid, { searchExtra: 'nov preset' }));

      const setupStates = feed?.setupStates || {};
      const catContainer = el('div', 'ag-sag-pack-ctrl', '', { 'data-testid': 'ag-sag-nov-mod-grid' });
      const renderModuleCards = (mods) => {
        const modGrid = el('div', 'ag-sag-nov-grid');
        for (const m of mods) {
          const isOn = Boolean(novState.config?.modules?.[m.id]);
          const net = m.privacy === 'opt-in-network';
          const modSetup = setupStates[m.id] || (m.id === 'spec' ? feed?.spec?.setupState : m.id === 'remote' ? feed?.remote?.setupState : null);
          const mk = pascal(m.id);
          modGrid.appendChild(
            btn(
              'ag-sag-nov-card',
              '',
              { 'data-ag-nov-mod': m.id, 'data-privacy': m.privacy, 'data-ag-nov-setup': modSetup || false, 'aria-pressed': String(isOn), title: t(`novModDesc${mk}`, m.descEn) },
              () => void runNovWrite(novSynergy.setModule(m.id, !isOn, writeOpts)),
              1,
              [
                el('div', 'ag-sag-nov-card-top', '', null, [el('span', 'ag-sag-nov-card-name', t(`novMod${mk}`, m.nameEn)), el('span', 'ag-sag-nov-led', '', { 'aria-hidden': 'true' })]),
                el('div', 'ag-sag-badge-note', t(`novModDesc${mk}`, m.descEn)),
                net || modSetup === 'needs_setup'
                  ? el('div', 'ag-sag-nov-card-tags', '', null, [
                      net ? el('span', 'ag-sag-nov-tag', t('novPrivacyNetwork'), { 'data-kind': 'network' }) : null,
                      modSetup === 'needs_setup' ? el('span', 'ag-sag-nov-tag', t('novSetupNeeds'), { 'data-testid': `ag-sag-nov-needs-${m.id}` }) : null,
                    ])
                  : null,
              ]
            )
          );
        }
        return modGrid;
      };

      if (novCategories.length > 0) {
        for (const cat of novCategories) {
          const mods = novModulesMeta.filter((m) => m.category === cat.id);
          if (!mods.length) continue;
          catContainer.appendChild(el('div', 'ag-sag-overview-group', '', { 'data-ag-nov-category': cat.id }, [el('div', 'ag-sag-group-title', t(`novCat${pascal(cat.id)}`, cat.nameEn)), renderModuleCards(mods)]));
        }
      } else {
        catContainer.appendChild(renderModuleCards(novModulesMeta));
      }
      pane.appendChild(mkSuiteRow(t('novModulesLabel'), t('novModulesDesc'), catContainer, { stacked: true, searchExtra: 'nov modules' }));

      const synEffects = novSynergy?.getSynergyEffects
        ? novSynergy.getSynergyEffects(cfg)
        : novSynergyMod?.computeSynergyEffects
          ? novSynergyMod.computeSynergyEffects(cfg, novState, { bridgeConnected: true })
          : [];
      const synDescKey = (eff) =>
        eff.id === 'dual-shield' ? (eff.status === 'active' ? (eff.verifyActive ? 'novSynDualShieldVerify' : 'novSynDualShield') : 'novSynRecGuard')
        : eff.id === 'context-memory' ? (eff.status === 'active' ? 'novSynCtxMemActive' : 'novSynRecMem')
        : eff.id === 'radar-dedup' ? 'novSynRadarDup'
        : eff.id === 'verify-watchdog' ? 'novSynVerifyWatchdog'
        : eff.id === 'spec-queue' ? 'novSynSpecQueue'
        : eff.id === 'dual-star-hub' ? 'novSynHubReady' : '';
      const synActKey = { guard: 'novSynActGuard', mem: 'novSynActMem', xray: 'novSynActXray', sessionRadar: 'novSynActDisableRadar' };
      const synList = el('div', 'ag-sag-synergy-list');
      if (!synEffects.length) synList.appendChild(el('span', 'ag-sag-badge-note', t('novSynergyEmpty')));
      else {
        for (const eff of synEffects) {
          const act = eff.quickAction;
          const k = synDescKey(eff);
          const txt = eff.id === 'dual-star-hub' ? i18n.formatTemplate(t(k, eff.descEn), { ver: novState.version || '' }).replace(/\s+v\s+/, ' ') : (k ? t(k, eff.descEn) : eff.descEn);
          synList.appendChild(
            el('div', 'ag-sag-synergy-item', '', { 'data-ag-synergy-id': eff.id, 'data-status': eff.status }, [
              el('span', 'ag-sag-synergy-text', txt),
              act ? btn('ag-sag-synergy-act', t(synActKey[act.moduleId] || '', act.labelEn), { 'data-ag-synergy-action': act.type, 'data-ag-synergy-target': act.moduleId }, () => {
                if (act.type === 'enable-nov-module' && novSynergy?.setModule) void runNovWrite(novSynergy.setModule(act.moduleId, true, writeOpts));
                else if (act.type === 'disable-sag-module') updateConfig({ modules: { ...cfg.modules, [act.moduleId]: false } });
              }, 1) : null,
            ])
          );
        }
      }
      pane.appendChild(el('div', 'ag-sag-synergy-box', '', { 'data-testid': 'ag-sag-synergy-effects' }, [el('div', 'ag-sag-synergy-title', t('novSynergyTitle')), synList]));

      if (feed) {
        const feedRows = [];
        if (feed.guard?.blockedCount > 0 || feed.guard?.forceAskCount > 0 || feed.guard?.snapshotCount > 0 || feed.guard?.permissionMode) {
          const faTag = feed.guard.forceAskCount > 0 ? i18n.formatTemplate(t('novFeedGuardConfirm'), { n: feed.guard.forceAskCount }) : '';
          feedRows.push([t('novModGuard', 'Guard'), i18n.formatTemplate(t('novFeedGuard'), { blocked: feed.guard.blockedCount, snaps: feed.guard.snapshotCount }) + faTag]);
        }
        if (feed.spec?.writeLockActive) feedRows.push([t('novModSpec', 'Spec Flow'), t('novFeedSpecLock')]);
        else if (feed.spec?.specsCount > 0) feedRows.push([t('novModSpec', 'Spec Flow'), i18n.formatTemplate(t('novFeedSpecCount'), { n: feed.spec.specsCount })]);
        if (feed.verify?.lastStatus === 'blocked') feedRows.push([t('novModVerify', 'Verify'), t('novFeedVerifyBlocked')]);
        else if (feed.verify?.lastStatus === 'fail') feedRows.push([t('novModVerify', 'Verify'), t('novFeedVerifyFail')]);
        else if (typeof feed.verify?.enabledCommandsCount === 'number' && feed.verify.enabledCommandsCount > 0) {
          feedRows.push([t('novModVerify', 'Verify'), i18n.formatTemplate(t('novFeedVerifyCmds'), { n: feed.verify.enabledCommandsCount })]);
        }
        if (feed.mem?.driftedCount > 0) feedRows.push([t('novModMem', 'Memory'), i18n.formatTemplate(t('novFeedMemDrift'), { n: feed.mem.driftedCount })]);
        else if ((feed.mem?.totalMemories ?? feed.mem?.totalCount) > 0) feedRows.push([t('novModMem', 'Memory'), i18n.formatTemplate(t('novFeedMemTotal'), { n: feed.mem.totalMemories ?? feed.mem.totalCount })]);
        if (feed.remote?.enabled || novState.config?.modules?.remote) {
          const bindMap = { public: 'novRemoteBindPublic', lan: 'novRemoteBindLan', local: 'novRemoteBindLocal', loopback: 'novRemoteBindLocal' };
          const chNum = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : Array.isArray(v) ? v.length : 0);
          feedRows.push([
            t('novModRemote', 'Remote'),
            i18n.formatTemplate(t('novRemoteSummary'), {
              state: t(feed.remote?.running ? 'novRemoteRunning' : 'novRemoteStopped'),
              bind: t(bindMap[feed.remote?.bindMode] || 'novRemoteBindLocal'),
              en: chNum(feed.remote?.enabledChannels),
              cfg: chNum(feed.remote?.configuredChannels),
            }),
          ]);
        }
        if (feedRows.length > 0) {
          pane.appendChild(
            el(
              'div',
              'ag-sag-flow-list',
              '',
              { 'data-testid': 'ag-sag-nov-live-feed' },
              feedRows.map(([kLbl, vText]) => el('div', 'ag-sag-flow-card', '', null, [el('strong', '', kLbl), el('span', '', vText)]))
            )
          );
        }
      }
    } else if (novState?.installed && !novState.bridgeConnected) {
      pane.appendChild(
        el('div', 'ag-sag-nov-promo', '', { 'data-testid': 'ag-sag-nov-waiting' }, [
          el('div', 'ag-sag-nov-promo-title', t('novHeaderTitle')),
          el('div', 'ag-sag-nov-promo-desc', t('novBridgeWaiting')),
          typeof novSynergy?.refresh === 'function' ? mkActionBtn({ label: t('novRefreshBtn'), attr: 'data-ag-nov-refresh', val: '1', onClick: () => void novSynergy.refresh() }) : null,
        ])
      );
    } else {
      const copy = mkActionBtn({
        label: t('novPromoCopyBtn'),
        attr: 'data-ag-nov-copy-install',
        val: '1',
        onClick: () => {
          const p = typeof copyTextSafe === 'function' ? copyTextSafe(installCmd) : options.onCopyText ? Promise.resolve(options.onCopyText(installCmd)).then((v) => v !== false, () => false) : Promise.resolve(false);
          p.then((ok) => { if (ok) copy.textContent = t('novPromoCopiedBtn'); });
        },
      });
      pane.appendChild(
        mkSuiteRow('agy-NOV', t('novPromoDesc'), el('div', 'ag-sag-pack-ctrl', '', null, [el('code', 'ag-sag-nov-cmd-code', installCmd, { 'data-testid': 'ag-sag-nov-install-cmd' }), copy]), { testId: 'ag-sag-nov-promo', stacked: true })
      );
    }
  }

  return { renderNovTab };
});
