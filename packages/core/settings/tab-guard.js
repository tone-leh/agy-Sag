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
    const {
      i18n,
      options,
      cfg,
      t,
      el,
      btn,
      fold,
      resolveDep,
      syncStatusTarget,
      mkChip,
      mkSuiteRow,
      updateConfig,
      refreshAllViews,
      uiState,
      STALL_PRESETS,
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
    const mkNumInput =
      ctx.mkNumInput ||
      (({ value, min = 1, max = 9999, testId, ariaLabel, onCommit }) => {
        const inp = el('input', 'ag-sag-select', '', {
          type: 'number',
          min: String(min),
          max: String(max),
          'data-testid': testId || false,
          'aria-label': ariaLabel || false,
          value: String(value ?? ''),
        });
        inp.addEventListener('change', () => {
          const n = Number(inp.value);
          if (Number.isInteger(n) && n >= min && n <= max) onCommit?.(n);
        });
        return { field: inp, input: inp };
      });

    const unitTurns = t('unitTurns', 'turns');
    const minutes = new Intl.NumberFormat(ctx.lang, { style: 'unit', unit: 'minute', unitDisplay: 'short' });

    const stallGroup = mkRadioGroup({
      ariaLabel: t('cfgStall', 'Stall Alert'),
      value: cfg.stallThresholdSeconds,
      options: STALL_PRESETS.map((sec) => ({
        value: sec,
        label: sec === 'off' ? t('cfgStallOff') : minutes.format(Math.round(sec / 60)),
        attr: 'data-ag-sag-stall',
        extraAttrs: { 'data-ag-sg-stall': String(sec) },
      })),
      onChange: (sec) => updateConfig({ stallThresholdSeconds: sec }),
    });
    const stallRow = mkSuiteRow(t('cfgStall', 'Stall Alert'), t('guardWatchdogDesc', ''), stallGroup, {
      searchExtra: 'sessionWatchdog stallThresholdSeconds',
    });

    const notifyGroup = mkRadioGroup({
      ariaLabel: t('cfgRadarNotify', 'Background Alerts'),
      value: cfg.radarNotifyMode,
      options: [
        { value: 'off', label: t('cfgNotifyOff', 'Off'), attr: 'data-ag-sg-prism-notify', extraAttrs: { 'data-ag-sag-notify': 'off' } },
        { value: 'awaiting', label: t('cfgNotifyAwaiting', 'Awaiting Only'), attr: 'data-ag-sg-prism-notify', extraAttrs: { 'data-ag-sag-notify': 'awaiting' } },
        { value: 'all', label: t('cfgNotifyAll', 'Awaiting + Done'), attr: 'data-ag-sg-prism-notify', extraAttrs: { 'data-ag-sag-notify': 'all' } },
      ],
      onChange: (nKey) => updateConfig({ radarNotifyMode: nKey }),
    });
    const notifyRow = mkSuiteRow(t('cfgRadarNotify', 'Background Alerts'), t('guardRadarDesc', ''), notifyGroup, {
      searchExtra: 'sessionRadar radarNotifyMode',
    });

    const audioGroup = mkRadioGroup({
      ariaLabel: t('guardAudioLabel', 'Audio Chime & Local TTS'),
      value: cfg.radarAudioMode || 'off',
      options: [
        { value: 'off', label: t('guardAudioOff', 'Off'), attr: 'data-ag-sag-audio-mode' },
        { value: 'chime', label: t('guardAudioChime', 'Chime'), attr: 'data-ag-sag-audio-mode' },
        { value: 'tts', label: t('guardAudioTts', 'Local TTS'), attr: 'data-ag-sag-audio-mode' },
        { value: 'both', label: t('guardAudioBoth', 'Chime + TTS'), attr: 'data-ag-sag-audio-mode' },
      ],
      onChange: (aKey) => updateConfig({ radarAudioMode: aKey }),
    });
    const audioTestBtn =
      typeof options.onTestRadarAudio === 'function'
        ? mkActionBtn({
            label: t('guardAudioTestBtn', 'Test sound'),
            testId: 'ag-sag-audio-test-btn',
            onClick: () => options.onTestRadarAudio(),
          })
        : null;
    const audioTopRow = el('div', 'ag-sag-ext-grid', '', null, [audioGroup, audioTestBtn]);

    const quietInp = el('input', 'ag-sag-search-input', '', {
      type: 'text',
      'aria-label': t('guardQuietLabel'),
      'data-testid': 'ag-sag-quiet-hours-input',
      placeholder: t('guardQuietPlaceholder', '22:00-08:00'),
      value: cfg.radarQuietHours || '',
    });
    const quietErrEl = el('div', 'ag-sag-field-err', '', {
      hidden: true,
      'data-testid': 'ag-sag-quiet-hours-err',
    });
    const isValidQuietRange = (raw) => {
      if (!raw) return true;
      const m = /^(\d{2}):(\d{2})\s*-\s*(\d{2}):(\d{2})$/.exec(raw);
      if (!m) return false;
      const h1 = Number(m[1]);
      const m1 = Number(m[2]);
      const h2 = Number(m[3]);
      const m2 = Number(m[4]);
      if (h1 > 23 || h2 > 23 || m1 > 59 || m2 > 59) return false;
      return h1 * 60 + m1 !== h2 * 60 + m2;
    };
    quietInp.addEventListener('input', () => {
      quietErrEl.hidden = true;
      quietErrEl.textContent = '';
    });
    quietInp.addEventListener('change', () => {
      const val = quietInp.value.trim();
      if (!isValidQuietRange(val)) {
        quietErrEl.textContent = t('guardQuietFormatErr', 'Use 24-hour format HH:MM-HH:MM (for example 22:00-08:00)');
        quietErrEl.hidden = false;
        return;
      }
      quietErrEl.hidden = true;
      updateConfig({ radarQuietHours: val.replace(/\s*-\s*/, '-') });
    });
    const quietClearBtn = cfg.radarQuietHours
      ? mkActionBtn({
          label: t('guardQuietClear', 'Clear'),
          testId: 'ag-sag-quiet-hours-clear',
          onClick: () => {
            quietInp.value = '';
            quietErrEl.hidden = true;
            updateConfig({ radarQuietHours: '' });
          },
        })
      : null;
    const quietRow = el('div', 'ag-sag-field', '', null, [
      el('div', 'ag-sag-ext-grid', '', null, [quietInp, quietClearBtn]),
      el('span', 'ag-sag-badge-note', t('guardQuietFormatHint', 'Quiet hours (HH:MM-HH:MM, optional)')),
      quietErrEl,
    ]);
    const audioRow = mkSuiteRow(
      t('guardAudioLabel', 'Audio Chime & Local TTS'),
      t('guardAudioDesc', ''),
      el('div', 'ag-sag-pack-ctrl', '', null, [audioTopRow, quietRow]),
      {
        stacked: true,
        searchExtra: 'radarAudioMode radarQuietHours chime tts audio quiet hours',
      }
    );
    pane.appendChild(mkGroupCard(t('guardGroupAlerts', 'Alerts & Quiet Hours'), null, [stallRow, notifyRow, audioRow]));

    const enabled = Boolean(cfg.modules?.safeAutoAccept);
    const aaState = typeof options.getAutoAcceptState === 'function' ? options.getAutoAcceptState() : null;
    const paused = enabled && Boolean(aaState?.paused ?? cfg.autoAcceptPaused);
    const hasHostVerifier = aaState ? aaState.hasHostVerifier !== false : true;
    const dryRunOn = enabled && Boolean(aaState?.effectiveDryRun ?? (cfg.autoAcceptDryRun || !hasHostVerifier));
    const aaModeVal = !enabled ? 'off' : dryRunOn ? 'dry-run' : 'run';
    const curPolicy = cfg.autoAcceptPolicy || 'readonly-safe';
    const policyLabelMap = {
      'readonly-safe': t('autoAcceptReadonly', 'Read-only Safe'),
      'dev-flow': t('autoAcceptDevFlow', 'Dev Flow'),
      custom: t('cfgFocusCustom', 'Custom'),
    };
    const aaStatusText = !enabled
      ? t('autoAcceptOffHint', 'Off: actions require manual confirmation')
      : paused
        ? t('approvalPausedHint', 'Paused — saved rules stay ready until resumed')
        : !hasHostVerifier
          ? t('aaNoHostVerifierBanner', 'App request check unavailable — trial logs record matches while real clicks stay manual')
          : dryRunOn
            ? t('approvalDryRunHint', 'Log-only trial — matches are recorded without clicking')
            : i18n.formatTemplate(t('aaStatusLiveTemplate', 'Running · {scope}'), {
                scope: policyLabelMap[curPolicy] || curPolicy,
              });

    const aaModeGroup = mkRadioGroup({
      ariaLabel: t('aaModeGroupLabel', 'Approval mode'),
      value: aaModeVal,
      options: [
        { value: 'off', label: t('cfgThresholdOff', 'Off'), attr: 'data-ag-sag-aa-mode', attrVal: 'off' },
        { value: 'dry-run', label: t('autoAcceptDryRun', 'Trial log only'), attr: 'data-ag-sag-aa-mode', attrVal: 'dry-run', extraAttrs: { 'data-ag-sag-aa-dryrun': '1' } },
        {
          value: 'run',
          label: t('approvalEnable', 'Enable'),
          risk: hasHostVerifier ? 'high' : '',
          disabled: !hasHostVerifier,
          title: !hasHostVerifier
            ? t('aaNoHostVerifierBanner', 'App request check unavailable — trial logs still work, live clicks stay manual until verified')
            : '',
          attr: 'data-ag-sag-aa-mode',
          attrVal: 'run',
        },
      ],
      onChange: (mode) => {
        if (mode === 'off') {
          uiState.confirmAutoAcceptAction = null;
          updateConfig({ modules: { ...cfg.modules, safeAutoAccept: false } });
          return;
        }
        if (mode === 'dry-run') {
          uiState.confirmAutoAcceptAction = null;
          updateConfig({ autoAcceptDryRun: true, autoAcceptPaused: false, modules: { ...cfg.modules, safeAutoAccept: true } });
          return;
        }
        if (!hasHostVerifier) return;
        if (aaModeVal === 'run') {
          updateConfig({ autoAcceptDryRun: false, autoAcceptPaused: false, modules: { ...cfg.modules, safeAutoAccept: true } });
          return;
        }
        uiState.confirmAutoAcceptAction = { kind: 'enable-live' };
        refreshAllViews();
      },
    });

    const aaPauseBtn =
      enabled && options.onPauseAutoAccept
        ? mkActionBtn({
            label: t(paused ? 'approvalResume' : 'approvalPause'),
            attr: 'data-ag-sag-aa-pause',
            val: 'toggle',
            onClick: () => {
              if (!paused) {
                uiState.confirmAutoAcceptAction = null;
                options.onPauseAutoAccept(true);
                refreshAllViews();
                return;
              }
              const coexistMod = ctx.coexist || resolveDep('__agSgCoexist', './coexist.js');
              const resumeTr = coexistMod?.evaluateLiveApprovalTransition?.(
                { ...cfg, autoAcceptPaused: true },
                { ...cfg, autoAcceptPaused: false }
              );
              if (!dryRunOn && resumeTr?.needsConfirm) {
                uiState.confirmAutoAcceptAction = { kind: 'resume-live', diff: resumeTr };
                refreshAllViews();
                return;
              }
              options.onPauseAutoAccept(false);
              refreshAllViews();
            },
          })
        : null;

    const aaPolicyGroup = mkRadioGroup({
      ariaLabel: t('aaPolicyGroupLabel', 'Allowed scope'),
      value: curPolicy,
      options: [
        { value: 'readonly-safe', label: t('autoAcceptReadonly', 'Read-only Safe'), attr: 'data-ag-sag-aa-policy', attrVal: 'readonly-safe' },
        { value: 'dev-flow', label: t('autoAcceptDevFlow', 'Dev Flow'), risk: enabled && !dryRunOn && hasHostVerifier ? 'high' : '', attr: 'data-ag-sag-aa-policy', attrVal: 'dev-flow' },
        { value: 'custom', label: t('cfgFocusCustom', 'Custom'), risk: enabled && !dryRunOn && hasHostVerifier ? 'high' : '', attr: 'data-ag-sag-aa-policy', attrVal: 'custom' },
      ],
      onChange: (pol) => {
        if (enabled && !dryRunOn && !paused && hasHostVerifier && pol !== 'readonly-safe' && pol !== curPolicy) {
          uiState.confirmAutoAcceptAction = { kind: 'widen-policy', policy: pol };
          refreshAllViews();
          return;
        }
        uiState.confirmAutoAcceptAction = null;
        updateConfig({ autoAcceptPolicy: pol });
      },
    });

    let aaConfirmBox = null;
    if (uiState.confirmAutoAcceptAction) {
      const act = uiState.confirmAutoAcceptAction;
      const isPolicy = act.kind === 'widen-policy';
      const isRules = act.kind === 'custom-rules';
      const isResume = act.kind === 'resume-live';
      const titleTxt = isRules
        ? t('aaConfirmRulesTitle', 'Confirm live custom allow rule changes?')
        : isResume
          ? t('aaConfirmResumeTitle', 'Resume live auto-approval with current rules?')
          : isPolicy
            ? i18n.formatTemplate(t('aaConfirmPolicyTitle', 'Expand auto-approval scope to "{scope}"?'), {
                scope: policyLabelMap[act.policy] || act.policy,
              })
            : t('aaConfirmLiveTitle', 'Turn on live auto-approval?');
      const diffParts = [];
      for (const r of act.diff?.addedRules || []) diffParts.push(`+ ${r}`);
      for (const r of act.diff?.removedRules || []) diffParts.push(`- ${r}`);
      if ((isResume || (!isRules && !diffParts.length)) && (act.policy || curPolicy) === 'custom') {
        const liveRules = Array.isArray(cfg.autoAcceptCustomPatterns) ? cfg.autoAcceptCustomPatterns : [];
        if (diffParts.length === 0 && liveRules.length > 0) {
          for (const r of liveRules) diffParts.push(`= ${r}`);
        }
      }
      const ruleDiffSummary = diffParts.length > 0
        ? i18n.formatTemplate(t('aaConfirmRulesDiffFmt', 'Added {added}, removed {removed}: {list}'), {
            added: act.diff?.addedRules?.length || 0,
            removed: act.diff?.removedRules?.length || 0,
            list: diffParts.join(' ; '),
          })
        : '';
      const bodyTxt = isRules
        ? `${t('aaConfirmRulesBody', 'Live auto-approval is active; these custom patterns apply immediately.')}${ruleDiffSummary ? ` (${ruleDiffSummary})` : ''}`
        : isResume
          ? `${t('aaConfirmResumeBody', 'Resuming live auto-approval enables the saved policy and custom rules for incoming cards.')}${ruleDiffSummary ? ` (${ruleDiffSummary})` : ''}`
          : isPolicy
            ? `${t('aaConfirmPolicyBody', 'While live auto-approval is active, matching developer commands or custom patterns will be approved automatically.')}${ruleDiffSummary ? ` (${ruleDiffSummary})` : ''}`
            : `${t('aaConfirmLiveBody', 'Safe checks in your chosen scope will be approved automatically. Dangerous commands always remain blocked.')}${ruleDiffSummary ? ` (${ruleDiffSummary})` : ''}`;
      const confirmBtns = [
        mkActionBtn({
          label: isRules
            ? t('aaConfirmRulesBtn', 'Apply rules live')
            : isResume
              ? t('approvalResume', 'Resume')
              : isPolicy
                ? t('aaConfirmPolicyBtn', 'Confirm scope')
                : t('aaConfirmLiveBtn', 'Confirm live auto-approval'),
          tone: 'primary',
          testId: 'ag-sag-aa-confirm-yes',
          onClick: () => {
            uiState.confirmAutoAcceptAction = null;
            if (isRules) {
              uiState.customPatternsStatusText = act.statusMsg || '';
              uiState.customPatternsStatusTone = act.statusTone || 'ok';
              updateConfig({ autoAcceptCustomPatterns: act.nextPatterns });
            } else if (isResume) {
              options.onPauseAutoAccept?.(false);
              refreshAllViews();
            } else if (isPolicy) {
              updateConfig({ autoAcceptPolicy: act.policy });
            } else {
              updateConfig({
                autoAcceptDryRun: false,
                autoAcceptPaused: false,
                modules: { ...cfg.modules, safeAutoAccept: true },
              });
            }
          },
        }),
        isRules || isResume
          ? mkActionBtn({
              label: t('advImportDryRunInsteadBtn', 'Apply safely (trial mode)'),
              testId: 'ag-sag-aa-confirm-dry',
              onClick: () => {
                uiState.confirmAutoAcceptAction = null;
                if (isRules) {
                  uiState.customPatternsStatusText = act.statusMsg || '';
                  uiState.customPatternsStatusTone = act.statusTone || 'ok';
                  updateConfig({ autoAcceptDryRun: true, autoAcceptCustomPatterns: act.nextPatterns });
                } else {
                  updateConfig({ autoAcceptDryRun: true, autoAcceptPaused: false });
                }
              },
            })
          : null,
        mkActionBtn({
          label: t('advResetCancelBtn', 'Cancel'),
          testId: 'ag-sag-aa-confirm-no',
          onClick: () => {
            uiState.confirmAutoAcceptAction = null;
            refreshAllViews();
          },
        }),
      ].filter(Boolean);
      aaConfirmBox = el('div', 'ag-sag-confirm-box', '', { 'data-testid': 'ag-sag-aa-confirm-box' }, [
        el('strong', '', titleTxt),
        el('span', '', bodyTxt),
        el('div', 'ag-sag-ext-grid', '', null, confirmBtns),
      ]);
    }

    const aaModeRow = mkSuiteRow(
      t('aaModeLabel', 'Run Mode'),
      aaStatusText,
      el('div', 'ag-sag-pack-ctrl', '', null, [
        el('div', 'ag-sag-ext-grid', '', null, [aaModeGroup, aaPauseBtn]),
        aaConfirmBox,
      ]),
      { searchExtra: 'safeAutoAccept autoAcceptDryRun' }
    );
    const aaPolicyRow = mkSuiteRow(
      t('aaPolicyGroupLabel', 'Allowed Scope'),
      t('autoAcceptDesc', ''),
      aaPolicyGroup,
      { searchExtra: 'autoAcceptPolicy' }
    );

    const aaTa = el('textarea', 'ag-sag-pack-textarea', '', {
      'data-testid': 'ag-sag-aa-custom-textarea',
      spellcheck: 'false',
      placeholder: t('guardAutoAcceptCustomPlaceholder', 'npm test\ngit status'),
      value:
        uiState.customPatternsDraftText !== null && uiState.customPatternsDraftText !== undefined
          ? uiState.customPatternsDraftText
          : Array.isArray(cfg.autoAcceptCustomPatterns)
            ? cfg.autoAcceptCustomPatterns.join('\n')
            : '',
    });
    aaTa.addEventListener('input', () => {
      uiState.customPatternsDraftText = aaTa.value;
    });
    const aaCustomStatus = el('div', 'ag-sag-pack-status', uiState.customPatternsStatusText || '', {
      'data-testid': 'ag-sag-aa-custom-status',
      'data-tone': uiState.customPatternsStatusText ? (uiState.customPatternsStatusTone || 'info') : false,
      hidden: !uiState.customPatternsStatusText,
    });
    const aaAdv = el('details', 'ag-sag-details', '', { 'data-testid': 'ag-sag-adv-aa' }, [
      el('summary', '', t('guardAutoAcceptAdvSummary', 'Custom Allow Rules')),
      mkSuiteRow(
        t('guardAutoAcceptCustomLabel', 'Custom Allow Rules'),
        t('guardAutoAcceptCustomDesc', ''),
        el('div', 'ag-sag-pack-ctrl', '', null, [
          aaTa,
          el('div', 'ag-sag-pack-actions', '', null, [
            mkActionBtn({
              label: t('guardAutoAcceptCustomApply', 'Save Rules'),
              tone: 'primary',
              testId: 'ag-sag-aa-custom-apply',
              onClick: () => {
                const validator = resolveDep('__agSagSafeAutoAccept', './safe-auto-accept.js')?.validateCustomPattern;
                const rawLines = aaTa.value.split(/\r?\n/);
                const validLines = [];
                const invalidLines = [];
                rawLines.forEach((raw, idx) => {
                  const s = raw.trim();
                  if (!s) return;
                  if (typeof validator === 'function' && !validator(s)) invalidLines.push(`${idx + 1}: ${s.slice(0, 36)}`);
                  else validLines.push(s);
                });
                uiState.customPatternsDraftText = aaTa.value;
                if (validLines.length > 30) {
                  const limitMsg = i18n.formatTemplate(
                    t('aaCustomLimitExceeded', 'Not saved: up to 30 rules allowed ({n} entered); remove extra lines and try again.'),
                    { n: validLines.length }
                  );
                  uiState.customPatternsStatusText = limitMsg;
                  uiState.customPatternsStatusTone = 'error';
                  syncStatusTarget(aaCustomStatus, 'ag-sag-aa-custom-status', limitMsg, 'error');
                  return;
                }
                const limited = validLines;
                if (invalidLines.length > 0 && limited.length === 0) {
                  const msg = i18n.formatTemplate(t('aaCustomAllInvalid', 'Not saved: invalid or unsafe pattern ({list})'), {
                    list: invalidLines.slice(0, 3).join('; '),
                  });
                  uiState.customPatternsStatusText = msg;
                  uiState.customPatternsStatusTone = 'error';
                  syncStatusTarget(aaCustomStatus, 'ag-sag-aa-custom-status', msg, 'error');
                  return;
                }
                const statusMsg =
                  invalidLines.length > 0
                    ? i18n.formatTemplate(t('aaCustomPartialSaved', 'Saved {n} rules (skipped invalid: {list})'), {
                        n: limited.length,
                        list: invalidLines.slice(0, 3).join('; '),
                      })
                    : i18n.formatTemplate(t('guardAutoAcceptCustomSaved', 'Saved {n} rules'), { n: limited.length });
                const statusTone = invalidLines.length > 0 ? 'error' : 'ok';
                const coexistMod = ctx.coexist || resolveDep('__agSgCoexist', './coexist.js');
                const ruleTransition = hasHostVerifier
                  ? coexistMod?.evaluateLiveApprovalTransition?.(cfg, {
                      ...cfg,
                      autoAcceptCustomPatterns: limited,
                    })
                  : null;
                if (ruleTransition?.needsConfirm) {
                  uiState.confirmAutoAcceptAction = {
                    kind: 'custom-rules',
                    nextPatterns: limited,
                    diff: ruleTransition,
                    statusMsg,
                    statusTone,
                  };
                  refreshAllViews();
                  return;
                }
                uiState.customPatternsStatusText = statusMsg;
                uiState.customPatternsStatusTone = statusTone;
                updateConfig({ autoAcceptCustomPatterns: limited });
                syncStatusTarget(aaCustomStatus, 'ag-sag-aa-custom-status', statusMsg, statusTone);
              },
            }),
            aaCustomStatus,
          ]),
        ]),
        { stacked: true, searchExtra: 'autoAcceptCustomPatterns' }
      ),
    ]);
    if (cfg.autoAcceptPolicy === 'custom' || uiState.customPatternsStatusText) aaAdv.open = true;

    pane.appendChild(mkGroupCard(t('guardGroupAutoAccept', 'Auto-Approval'), null, [aaModeRow, aaPolicyRow]));
    pane.appendChild(aaAdv);

      const aaConfirmNode = pane.querySelector?.('[data-testid="ag-sag-aa-confirm-box"]');
      if (aaAdv && !aaAdv.contains?.(aaConfirmNode) && uiState.confirmAutoAcceptAction?.kind === 'custom-rules') {
        aaAdv.open = true;
      }
      if (options.getAutoAcceptHistory) {
        const history = fold('approvalHistory', t('approvalHistory'));
        const records = options.getAutoAcceptHistory().slice(-20).reverse();
        const decisions = {
          accepted: 'approvalAccepted',
          dispatched: 'approvalDispatched',
          'dry-run': 'autoAcceptDryRun',
          'denied-hard': 'approvalBlocked',
          'skipped-policy': 'approvalSkipped',
          'click-failed': 'approvalClickFailed',
        };
        const formatReason = (reasonRaw) => {
          const r = String(reasonRaw || '');
          if (!r) return '';
          if (r.endsWith(':confirmed')) return t('aaReasonSettled', 'confirmed by host');
          if (r.endsWith(':dispatched-closed')) return t('aaReasonDispatchedClosed', 'clicked · dialog closed (unconfirmed)');
          if (r.endsWith(':dispatched')) return t('aaReasonDispatched', 'clicked · awaiting host confirmation');
          if (r === 'missing-request-id') return t('aaReasonMissingReqId', 'missing request id');
          if (r === 'missing-host-verifier') return t('aaReasonMissingVerifier', 'needs host verification (manual confirm kept)');
          if (r === 'host-verify-rejected') return t('aaReasonVerifyRejected', 'blocked by host check');
          if (r === 'host-verify-error') return t('aaReasonVerifyError', 'host verification error');
          if (r === 'workspace-unverified') return t('aaReasonWsUnverified', 'workspace not verified');
          if (r === 'cross-workspace-mismatch') return t('aaReasonWsMismatch', 'different workspace');
          if (r === 'request-changed-aborted') return t('aaReasonToctouAborted', 'changed before click');
          if (r === 'click-threw') return t('aaReasonClickErr', 'click failed');
          return r;
        };
        const items = records
          .map((entry) =>
            typeof decisions[entry.decision] === 'string'
              ? el('li', '', `${new Date(entry.ts).toLocaleTimeString(ctx.lang)} · ${t(decisions[entry.decision], entry.decision)}${entry.reason ? ` (${formatReason(entry.reason)})` : ''} · ${entry.snippet || ''}`)
              : null
          )
          .filter(Boolean);
      history.appendChild(items.length ? el('ul', '', '', null, items) : el('div', 'ag-sag-badge-note', t('approvalEmpty')));
      pane.appendChild(history);
    }

    const quotaSummary = typeof options.getQuotaSummary === 'function' ? options.getQuotaSummary() : null;
    const quotaOn = Boolean(cfg.modules?.quotaPulse);
    const localEst = quotaSummary?.localEstimate || {};
    const turns5hVal = Number.isFinite(Number(localEst.turns5h)) ? Number(localEst.turns5h) : 0;
    const turns7dVal = Number.isFinite(Number(localEst.turns7d)) ? Number(localEst.turns7d) : 0;
    const limit5h = cfg.quotaSoftTurns5h || 60;
    const limit7d = cfg.quotaSoftTurns7d || 350;
    const qText = !quotaOn
      ? t('quotaOffHint', '')
      : quotaSummary?.observed?.rateLimited
        ? t('quotaStatusLimited', 'Rate-limited · waiting for reset')
        : quotaSummary?.observed?.observedPct != null
          ? i18n.formatTemplate(t('quotaStatusObservedTemplate', 'Model quota · {pct}% used · Local: {t5h}/{l5h} turns (5h)'), {
              pct: Math.round(quotaSummary.observed.observedPct),
              t5h: turns5hVal,
              l5h: limit5h,
            })
          : i18n.formatTemplate(t('quotaStatusLocalTemplate', 'Local record · 5h: {t5h}/{l5h} turns · 7d: {t7d}/{l7d} turns'), {
              t5h: turns5hVal,
              l5h: limit5h,
              t7d: turns7dVal,
              l7d: limit7d,
            });
    const qStatusEl = el('div', 'ag-sag-badge-note', qText, { 'data-testid': 'ag-sag-quota-summary' });
    const q5Lbl = t('guardQuota5hLabel', '5h Turn Reminder');
    const q7Lbl = t('guardQuota7dLabel', '7d Turn Reminder');
    const q5Num = mkNumInput({
      value: limit5h,
      unit: unitTurns,
      min: 1,
      max: 9999,
      testId: 'ag-sag-quota-5h-input',
      ariaLabel: q5Lbl,
      errMessage: t('guardQuotaRangeErr', 'Enter an integer from 1 to 9999'),
      onCommit: (n) => updateConfig({ quotaSoftTurns5h: n }),
    });
    const q7Num = mkNumInput({
      value: limit7d,
      unit: unitTurns,
      min: 1,
      max: 9999,
      testId: 'ag-sag-quota-7d-input',
      ariaLabel: q7Lbl,
      errMessage: t('guardQuotaRangeErr', 'Enter an integer from 1 to 9999'),
      onCommit: (n) => updateConfig({ quotaSoftTurns7d: n }),
    });

    pane.appendChild(
      mkGroupCard(t('quotaLabel', 'Usage & Quota Alerts'), qStatusEl, [
        mkSuiteRow(q5Lbl, t('guardQuota5hDesc', 'Show a local reminder when 5-hour turns reach this threshold'), q5Num.field, {
          searchExtra: 'quotaSoftTurns5h quotaPulse',
        }),
        mkSuiteRow(q7Lbl, t('guardQuota7dDesc', 'Show a local reminder when 7-day turns reach this threshold'), q7Num.field, {
          searchExtra: 'quotaSoftTurns7d quotaPulse',
        }),
      ])
    );
  }

  return { renderGuardTab };
});
