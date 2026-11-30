// agy-Sag — Settings Hub Tab: Dual-Star agy-NOV Synergy (UMD, zero runtime deps)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSagSettingsTabNov = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  function renderNovTab(pane, ctx) {
    const {
      doc,
      win,
      i18n,
      options,
      cfg,
      isZh,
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
    } = ctx;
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
      Promise.resolve(novSynergy.refresh?.())
        .catch(() => {})
        .finally(() => {
          uiState.novAutoRefreshInFlight = false;
        });
    } else if (novConnected) {
      uiState.novAutoRefreshAttempted = false;
    }

    const novModulesMeta = novSynergyMod?.NOV_MODULES_META || [];
    const novCategoryMap = novSynergyMod?.NOV_MODULE_CATEGORIES || {};
    const novCategoryIds = novSynergyMod?.NOV_MODULE_CATEGORY_IDS || Object.keys(novCategoryMap);
    const novCategories = Array.isArray(novCategoryMap)
      ? novCategoryMap
      : novCategoryIds.map((id) => novCategoryMap[id]).filter(Boolean);
    const novPresetsMeta = novSynergyMod?.NOV_PRESETS_META || [];
    const installCmd = novSynergyMod?.NOV_INSTALL_CMD || 'agy plugin install https://github.com/tone-leh/agy-NOV';

    if (novConnected && novState) {
      const rawPresetId = novState.config?.preset || 'core';
      const matchedPreset = novPresetsMeta.find((p) => p && p.id === rawPresetId);
      const presetLabel =
        rawPresetId === 'custom'
          ? t('presetCustomTag', 'Custom')
          : matchedPreset
            ? (isZh ? matchedPreset.nameZh : matchedPreset.nameEn)
            : rawPresetId;
      const banner = el('div', 'ag-sag-nov-banner', '', null, [
        el('div', 'ag-sag-suite-label', '', null, [
          el('strong', '', t('novHeaderTitle', 'agy-NOV Control Hub')),
          el('span', 'ag-sag-nov-meta', i18n.formatTemplate(t('novConnectedMeta', 'v{ver} · {preset}'), {
            ver: novState.version || '0.5.0',
            preset: presetLabel,
          }), { 'data-testid': 'ag-sag-nov-meta' }),
        ]),
        typeof novSynergy?.refresh === 'function'
          ? mkChip({
              label: t('novRefreshBtn', 'Refresh'),
              active: false,
              attr: 'data-ag-nov-refresh',
              val: '1',
              onClick: () => {
                void novSynergy.refresh();
                void novSynergy.fetchFeed?.();
              },
            })
          : null,
      ]);
      pane.appendChild(banner);

      const novPresetGrid = el('div', 'ag-sag-ext-grid');
      for (const p of novPresetsMeta) {
        novPresetGrid.appendChild(
          mkChip({
            label: isZh ? p.nameZh : p.nameEn,
            title: isZh ? p.descZh : p.descEn,
            active: (novState.config?.preset || '') === p.id,
            attr: 'data-ag-nov-preset',
            val: p.id,
            risk: p.privacy === 'opt-in-network' ? 'high' : '',
            onClick: () => void novSynergy.applyPreset(p.id),
          })
        );
      }
      pane.appendChild(mkSuiteRow(t('novPresetLabel', 'agy-NOV Presets'), t('novPresetDesc', ''), novPresetGrid, { searchExtra: 'nov preset' }));

      const catContainer = el('div', 'ag-sag-pack-ctrl', '', { 'data-testid': 'ag-sag-nov-mod-grid' });
      const renderModuleCards = (mods) => {
        const modGrid = el('div', 'ag-sag-nov-grid');
        for (const m of mods) {
          const isOn = Boolean(novState.config?.modules?.[m.id]);
          const net = m.privacy === 'opt-in-network';
          modGrid.appendChild(
            btn(
              'ag-sag-nov-card',
              '',
              {
                'data-ag-nov-mod': m.id,
                'data-privacy': m.privacy,
                'aria-pressed': String(isOn),
                title: isZh ? m.descZh : m.descEn,
              },
              () => void novSynergy.setModule(m.id, !isOn),
              1,
              [
                el('div', 'ag-sag-nov-card-top', '', null, [
                  el('span', 'ag-sag-nov-card-name', isZh ? m.nameZh : m.nameEn),
                  el('span', 'ag-sag-nov-led', '', { 'aria-hidden': 'true' }),
                ]),
                el('div', 'ag-sag-nov-card-tags', '', null, [
                  el('span', 'ag-sag-nov-tag', i18n.formatTemplate(t('novToolsBadge', '{n} tools'), { n: m.toolCount })),
                  el('span', 'ag-sag-nov-tag', net ? t('novPrivacyNetwork', 'On-Demand') : t('novPrivacyOffline', 'Offline'), net ? { 'data-kind': 'network' } : null),
                ]),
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
          catContainer.appendChild(
            el('div', 'ag-sag-overview-group', '', { 'data-ag-nov-category': cat.id }, [
              el('div', 'ag-sag-group-title', isZh ? cat.nameZh : cat.nameEn),
              renderModuleCards(mods),
            ])
          );
        }
      } else {
        catContainer.appendChild(renderModuleCards(novModulesMeta));
      }
      pane.appendChild(mkSuiteRow(t('novModulesLabel', '13 Native Modules'), t('novModulesDesc', ''), catContainer, { stacked: true, searchExtra: 'nov modules' }));

      const synEffects = novSynergy?.getSynergyEffects
        ? novSynergy.getSynergyEffects(cfg)
        : novSynergyMod?.computeSynergyEffects
          ? novSynergyMod.computeSynergyEffects(cfg, novState, { bridgeConnected: true })
          : [];
      const synList = el('div', 'ag-sag-synergy-list');
      if (!synEffects.length) {
        synList.appendChild(el('span', 'ag-sag-badge-note', t('novSynergyEmpty', '')));
      } else {
        for (const eff of synEffects) {
          const act = eff.quickAction;
          synList.appendChild(
            el('div', 'ag-sag-synergy-item', '', { 'data-ag-synergy-id': eff.id, 'data-status': eff.status }, [
              el('span', 'ag-sag-synergy-text', isZh ? eff.descZh : eff.descEn),
              act
                ? btn(
                    'ag-sag-synergy-act',
                    isZh ? act.labelZh : act.labelEn,
                    { 'data-ag-synergy-action': act.type, 'data-ag-synergy-target': act.moduleId },
                    () => {
                      if (act.type === 'enable-nov-module' && novSynergy?.setModule) void novSynergy.setModule(act.moduleId, true);
                      else if (act.type === 'disable-sag-module') updateConfig({ modules: { ...cfg.modules, [act.moduleId]: false } });
                    },
                    1
                  )
                : null,
            ])
          );
        }
      }
      pane.appendChild(
        el('div', 'ag-sag-synergy-box', '', { 'data-testid': 'ag-sag-synergy-effects' }, [
          el('div', 'ag-sag-synergy-title', t('novSynergyTitle', 'Dual-Star Synergy')),
          synList,
        ])
      );

      const feed = typeof novSynergy?.getFeed === 'function' ? novSynergy.getFeed() : null;
      if (feed) {
        const parts = [];
        if (feed.guard?.blockedCount > 0 || feed.guard?.forceAskCount > 0 || feed.guard?.snapshotCount > 0 || feed.guard?.permissionMode) {
          const faTag = feed.guard.forceAskCount > 0 ? (isZh ? ` · 待确认 ${feed.guard.forceAskCount}` : ` · confirm ${feed.guard.forceAskCount}`) : '';
          parts.push(isZh ? `安全护盾 拦截 ${feed.guard.blockedCount}${faTag} · 快照 ${feed.guard.snapshotCount}` : `Guard blocked ${feed.guard.blockedCount}${faTag} · snapshots ${feed.guard.snapshotCount}`);
        }
        if (feed.spec?.writeLockActive) parts.push(isZh ? '规划写锁开启（排队已暂停）' : 'Spec write-lock active (queue paused)');
        if (feed.verify?.lastStatus === 'blocked') parts.push(isZh ? '校验门已拦截' : 'Verify gate blocked');
        else if (feed.verify?.lastStatus === 'fail') parts.push(isZh ? '校验未通过' : 'Verify gate failed');
        if (feed.healthSweep && typeof feed.healthSweep.score === 'number') parts.push(isZh ? `健康分 ${feed.healthSweep.score}` : `Health ${feed.healthSweep.score}`);
        if (feed.mem?.driftedCount > 0) parts.push(isZh ? `记忆待核对 ${feed.mem.driftedCount}` : `Memory drift ${feed.mem.driftedCount}`);
        if (feed.radar?.awaitingCount > 0) parts.push(isZh ? `后台待确认 ${feed.radar.awaitingCount}` : `Awaiting ${feed.radar.awaitingCount}`);
        if (parts.length > 0) {
          pane.appendChild(el('div', 'ag-sag-badge-note', `${isZh ? '联动动态：' : 'Live NOV Status: '}${parts.join(' · ')}`, { 'data-testid': 'ag-sag-nov-live-feed' }));
        }
      }
    } else if (novState?.installed && !novState.bridgeConnected) {
      pane.appendChild(
        el('div', 'ag-sag-nov-promo', '', { 'data-testid': 'ag-sag-nov-waiting' }, [
          el('div', 'ag-sag-nov-promo-title', t('novHeaderTitle', 'agy-NOV Control Hub')),
          el('div', 'ag-sag-nov-promo-desc', t('novBridgeWaiting', '')),
          typeof novSynergy?.refresh === 'function'
            ? mkChip({ label: t('novRefreshBtn', 'Refresh'), active: false, attr: 'data-ag-nov-refresh', val: '1', onClick: () => void novSynergy.refresh() })
            : null,
        ])
      );
    } else {
      const copy = mkChip({
        label: t('novPromoCopyBtn', 'Copy'),
        attr: 'data-ag-nov-copy-install',
        val: '1',
        onClick: async () => {
          try {
            if (options.onCopyText) await options.onCopyText(installCmd);
            else await win.navigator.clipboard.writeText(installCmd);
            copy.textContent = t('novPromoCopiedBtn', 'Copied');
          } catch {}
        },
      });
      pane.appendChild(
        mkSuiteRow('agy-NOV', t('novPromoDesc'), el('div', 'ag-sag-pack-ctrl', '', null, [
          el('code', 'ag-sag-nov-cmd-code', installCmd, { 'data-testid': 'ag-sag-nov-install-cmd' }),
          copy,
        ]), { testId: 'ag-sag-nov-promo', stacked: true })
      );
    }
  }

  return { renderNovTab };
});
