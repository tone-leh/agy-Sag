// agy-Sag — Settings Hub Tab: Guard & Alerts (UMD, zero runtime deps)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSagSettingsTabGuard = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  function renderGuardTab(pane, ctx) {
    const { i18n, options, cfg, t, el, mkChip, mkSuiteRow, updateConfig, uiState, STALL_PRESETS } = ctx;

    const stallGrid = el('div', 'ag-sag-ext-grid');
    const minutes = new Intl.NumberFormat(ctx.lang, { style: 'unit', unit: 'minute', unitDisplay: 'short' });
    for (const sec of STALL_PRESETS) {
      const b = mkChip({
        label: sec === 'off' ? t('cfgStallOff') : minutes.format(Math.round(sec / 60)),
        active: cfg.stallThresholdSeconds === sec,
        attr: 'data-ag-sag-stall',
        val: sec,
        onClick: () => updateConfig({ stallThresholdSeconds: sec }),
      });
      b.setAttribute('data-ag-sg-stall', String(sec));
      stallGrid.appendChild(b);
    }
    pane.appendChild(mkSuiteRow(t('cfgStall', 'Stall Alert'), t('guardWatchdogDesc', ''), stallGrid, { searchExtra: 'sessionWatchdog stallThresholdSeconds' }));

    const notifyGrid = el('div', 'ag-sag-ext-grid');
    for (const [nKey, nLbl] of [
      ['off', t('cfgNotifyOff', 'Off')],
      ['awaiting', t('cfgNotifyAwaiting', 'Awaiting Only')],
      ['all', t('cfgNotifyAll', 'Awaiting + Done')],
    ]) {
      const b = mkChip({
        label: nLbl,
        active: cfg.radarNotifyMode === nKey,
        attr: 'data-ag-sg-prism-notify',
        val: nKey,
        onClick: () => updateConfig({ radarNotifyMode: nKey }),
      });
      b.setAttribute('data-ag-sag-notify', nKey);
      notifyGrid.appendChild(b);
    }
    pane.appendChild(mkSuiteRow(t('cfgRadarNotify', 'Background Alerts'), t('guardRadarDesc', ''), notifyGrid, { searchExtra: 'sessionRadar radarNotifyMode' }));

    const audioGrid = el('div', 'ag-sag-ext-grid');
    for (const [aKey, aLbl] of [
      ['off', t('guardAudioOff', 'Off')],
      ['chime', t('guardAudioChime', 'Chime')],
      ['tts', t('guardAudioTts', 'Local TTS')],
      ['both', t('guardAudioBoth', 'Chime + TTS')],
    ]) {
      audioGrid.appendChild(
        mkChip({
          label: aLbl,
          active: (cfg.radarAudioMode || 'off') === aKey,
          attr: 'data-ag-sag-audio-mode',
          val: aKey,
          onClick: () => updateConfig({ radarAudioMode: aKey }),
        })
      );
    }
    if (typeof options.onTestRadarAudio === 'function') {
      audioGrid.appendChild(
        mkChip({
          label: t('guardAudioTestBtn', 'Test'),
          active: false,
          testId: 'ag-sag-audio-test-btn',
          onClick: () => options.onTestRadarAudio(),
        })
      );
    }
    const quietInp = el('input', 'ag-sag-search-input', '', {
      type: 'text',
      'aria-label': t('guardQuietLabel'),
      'data-testid': 'ag-sag-quiet-hours-input',
      placeholder: t('guardQuietPlaceholder', 'e.g. 22:00-08:00'),
      value: cfg.radarQuietHours || '',
    });
    quietInp.addEventListener('change', () => updateConfig({ radarQuietHours: quietInp.value.trim() }));
    const quietRow = el('div', 'ag-sag-ext-grid', '', null, [
      quietInp,
      cfg.radarQuietHours
        ? mkChip({
            label: t('guardQuietClear', 'Clear'),
            active: false,
            testId: 'ag-sag-quiet-hours-clear',
            onClick: () => {
              quietInp.value = '';
              updateConfig({ radarQuietHours: '' });
            },
          })
        : null,
    ]);
    pane.appendChild(
      mkSuiteRow(t('guardAudioLabel', 'Audio Chime & Local TTS'), t('guardAudioDesc', ''), el('div', 'ag-sag-pack-ctrl', '', null, [audioGrid, quietRow]), {
        stacked: true,
        searchExtra: 'radarAudioMode radarQuietHours chime tts audio quiet hours',
      })
    );

    const aaGrid = el('div', 'ag-sag-ext-grid');
    const enabled = Boolean(cfg.modules?.safeAutoAccept);
    const dryRunOn = enabled && Boolean(cfg.autoAcceptDryRun);
    const paused = enabled && Boolean(options.getAutoAcceptState?.()?.paused ?? cfg.autoAcceptPaused);
    for (const [mode, label] of [['off', t('cfgThresholdOff')], ['run', t('approvalEnable')]]) {
      const on = mode === 'run';
      aaGrid.appendChild(mkChip({
        label,
        active: on ? enabled && !cfg.autoAcceptDryRun : !enabled,
        attr: 'data-ag-sag-aa-mode',
        val: mode,
        risk: on ? 'high' : '',
        onClick: () => updateConfig({
          autoAcceptDryRun: on ? false : cfg.autoAcceptDryRun,
          autoAcceptPaused: on ? false : cfg.autoAcceptPaused,
          modules: { ...cfg.modules, safeAutoAccept: on },
        }),
      }));
    }
    aaGrid.appendChild(
      mkChip({
        label: t('autoAcceptDryRun', 'Dry Run'),
        active: dryRunOn,
        attr: 'data-ag-sag-aa-dryrun',
        val: '1',
        onClick: () => updateConfig({ autoAcceptDryRun: true, autoAcceptPaused: false, modules: { ...cfg.modules, safeAutoAccept: true } }),
      })
    );
    if (enabled && options.onPauseAutoAccept) {
      aaGrid.appendChild(mkChip({
        label: t(paused ? 'approvalResume' : 'approvalPause'),
        active: paused,
        attr: 'data-ag-sag-aa-pause',
        val: 'toggle',
        'aria-pressed': String(Boolean(paused)),
        onClick: () => {
          options.onPauseAutoAccept(!paused);
          ctx.refreshAllViews();
        },
      }));
    }
    for (const [pol, pLbl] of [
      ['readonly-safe', t('autoAcceptReadonly', 'Read-only Safe')],
      ['dev-flow', t('autoAcceptDevFlow', 'Dev Flow')],
      ['custom', t('cfgFocusCustom', 'Custom')],
    ]) {
      aaGrid.appendChild(
        mkChip({
          label: pLbl,
          active: (cfg.autoAcceptPolicy || 'readonly-safe') === pol,
          attr: 'data-ag-sag-aa-policy',
          val: pol,
          risk: enabled && !dryRunOn ? 'high' : '',
          onClick: () => updateConfig({ autoAcceptPolicy: pol }),
        })
      );
    }
    const aaDesc = !enabled
      ? t('autoAcceptOffHint', '')
      : paused
        ? t('approvalPausedHint', 'Paused — saved policy stays ready until resumed')
        : dryRunOn
          ? t('approvalDryRunHint', 'Dry run active — matches are recorded without clicking')
          : t('autoAcceptDesc', '');
    pane.appendChild(mkSuiteRow(t('autoAcceptLabel', 'Safe Auto-Accept Policy'), aaDesc, aaGrid, { searchExtra: 'safeAutoAccept autoAcceptPolicy dryRun' }));

    const aaTa = el('textarea', 'ag-sag-pack-textarea', '', {
      'data-testid': 'ag-sag-aa-custom-textarea',
      spellcheck: 'false',
      value: uiState.customPatternsDraftText !== null
        ? uiState.customPatternsDraftText
        : Array.isArray(cfg.autoAcceptCustomPatterns)
          ? cfg.autoAcceptCustomPatterns.join('\n')
          : '',
    });
    aaTa.addEventListener('input', () => { uiState.customPatternsDraftText = aaTa.value; });
    const aaAdv = el('details', 'ag-sag-details', '', { 'data-testid': 'ag-sag-adv-aa' }, [
      el('summary', '', t('guardAutoAcceptAdvSummary', 'Custom Allow Rules')),
      mkSuiteRow(t('guardAutoAcceptCustomLabel', 'Custom Allow Regex'), '', el('div', 'ag-sag-pack-ctrl', '', null, [
        aaTa,
        el('div', 'ag-sag-ext-grid', '', null, [
          mkChip({
            label: t('guardAutoAcceptCustomApply', 'Save Rules'),
            active: true,
            testId: 'ag-sag-aa-custom-apply',
            onClick: () => {
              const lines = aaTa.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 30);
              uiState.customPatternsDraftText = lines.join('\n');
              uiState.customPatternsStatusText = i18n.formatTemplate(t('guardAutoAcceptCustomSaved', 'Saved {n}'), { n: lines.length });
              updateConfig({ autoAcceptCustomPatterns: lines });
            },
          }),
          uiState.customPatternsStatusText ? el('span', 'ag-sag-badge-note', uiState.customPatternsStatusText) : null,
        ]),
      ]), { stacked: true, searchExtra: 'autoAcceptCustomPatterns' }),
    ]);
    if (cfg.autoAcceptPolicy === 'custom' || uiState.customPatternsStatusText) aaAdv.open = true;
    pane.appendChild(aaAdv);

    if (options.getAutoAcceptHistory) {
      const history = ctx.fold('approvalHistory', t('approvalHistory'));
      const records = options.getAutoAcceptHistory().slice(-20).reverse();
      const decisions = {
        accepted: 'approvalAccepted', 'dry-run': 'autoAcceptDryRun',
        'denied-hard': 'approvalBlocked', 'skipped-policy': 'approvalSkipped',
      };
      const items = records
        .map((entry) => typeof decisions[entry.decision] === 'string'
          ? el('li', '', `${new Date(entry.ts).toLocaleTimeString(ctx.lang)} · ${t(decisions[entry.decision])} · ${entry.snippet || ''}`)
          : null)
        .filter(Boolean);
      history.appendChild(items.length ? el('ul', '', '', null, items) : el('ul', '', t('approvalEmpty')));
      pane.appendChild(history);
    }

    const qCtrl = el('div', 'ag-sag-ext-grid');
    if (typeof options.getQuotaSummary === 'function' && cfg.modules?.quotaPulse) {
      const h = options.getQuotaSummary()?.health || 'ok';
      qCtrl.appendChild(
        el('span', 'ag-sag-badge-note',
          h === 'danger' || h === 'rate-limited' || h === 'limited'
            ? t('cardQuotaLow', 'Low Quota')
            : h === 'warn'
              ? t('cardQuotaTight', 'Running Low')
              : t('cardQuotaHealthy', 'Healthy'),
          { 'data-testid': 'ag-sag-quota-summary' }
        )
      );
    }
    pane.appendChild(
      mkSuiteRow(t('quotaLabel', 'Quota Pulse'), cfg.modules?.quotaPulse ? t('quotaDesc', '') : t('quotaOffHint', ''), qCtrl, { searchExtra: 'quotaPulse 5h 7d' })
    );

    const mkNumCtrl = (val, min, max, testId, ariaLabel, onSave) => {
      const inp = el('input', 'ag-sag-select', '', {
        type: 'number',
        min: String(min),
        max: String(max),
        'data-testid': testId,
        'aria-label': ariaLabel || false,
        value: String(val),
      });
      inp.addEventListener('change', () => {
        const n = Number(inp.value);
        if (Number.isFinite(n)) onSave(n);
      });
      return inp;
    };
    const q5Lbl = t('guardQuota5hLabel', '5h Turn Budget');
    const q7Lbl = t('guardQuota7dLabel', '7d Turn Budget');
    pane.appendChild(
      el('details', 'ag-sag-details', '', { 'data-testid': 'ag-sag-adv-quota' }, [
        el('summary', '', t('guardQuotaAdvSummary', 'Quota Soft Thresholds')),
        el('div', 'ag-sag-details-body', '', null, [
          mkSuiteRow(q5Lbl, '', mkNumCtrl(cfg.quotaSoftTurns5h || 60, 10, 500, 'ag-sag-quota-5h-input', q5Lbl, (n) => updateConfig({ quotaSoftTurns5h: n })), { searchExtra: 'quotaSoftTurns5h' }),
          mkSuiteRow(q7Lbl, '', mkNumCtrl(cfg.quotaSoftTurns7d || 350, 30, 5000, 'ag-sag-quota-7d-input', q7Lbl, (n) => updateConfig({ quotaSoftTurns7d: n })), { searchExtra: 'quotaSoftTurns7d' }),
        ]),
      ])
    );
  }

  return { renderGuardTab };
});
