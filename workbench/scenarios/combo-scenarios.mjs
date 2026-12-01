/**
 * Reusable 4-scenario workbench controller (also embedded into browser HTML via `.toString()`).
 * Keep this function strictly self-contained with zero external module closure dependencies.
 */
export function registerWorkbenchScenarios(ctx) {
  const {
    doc,
    win,
    guard,
    hostLangSel,
    themeStudioSel,
    simMainPane,
    simNov,
    renderConversation,
    pushSimNovState,
    refreshModuleHuds,
    appendLog,
    getActiveCid,
    getSimPrismCoexistOn,
    simDispatchedQueueIds,
    triggerStreamThought,
  } = ctx;

  const results = (win.__agSagScenarioResults = win.__agSagScenarioResults || {});
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let novScenarioPhase = 0;

  async function runI18n9Scenario() {
    const targetLangs = ['de', 'ru', 'es', 'fr', 'pt-BR', 'ja', 'ko', 'zh-CN', 'zh-TW'];
    const cur = guard.getConfig();
    if (!cur.modules?.hostI18n) {
      guard.updateConfig({ modules: { ...cur.modules, hostI18n: true } });
    }
    const syncExt = doc.getElementById('sim-ui-sync-ext');
    // Reset to English first so each locale starts from the original text baseline
    if (hostLangSel) {
      hostLangSel.value = 'en';
      hostLangSel.dispatchEvent(new Event('change'));
    } else {
      guard.setHostLocale('en');
    }
    for (let i = 0; i < 20; i += 1) {
      await sleep(25);
      const t = syncExt ? String(syncExt.textContent || '').trim() : '';
      if (t === 'Compact conversation history to free up context' || guard.hostI18n?.getDebugState?.()?.locale === 'en') break;
    }

    const perLang = {};
    const timedOutLocales = [];
    for (const loc of targetLangs) {
      const prevTxt = syncExt ? String(syncExt.textContent || '').trim() : '';
      if (hostLangSel) {
        hostLangSel.value = loc;
        hostLangSel.dispatchEvent(new Event('change'));
      } else {
        guard.setHostLocale(loc);
      }
      let txt = '';
      let matched = false;
      for (let i = 0; i < 40; i += 1) {
        await sleep(25);
        const dbg = guard.hostI18n?.getDebugState?.();
        txt = syncExt ? String(syncExt.textContent || '').trim() : '';
        if (
          dbg?.locale === loc &&
          dbg?.extendedPackLoaded !== false &&
          txt &&
          txt !== prevTxt &&
          txt !== 'Compact conversation history to free up context'
        ) {
          matched = true;
          break;
        }
      }
      perLang[loc] = matched ? txt : '';
      if (!matched) {
        timedOutLocales.push(loc);
        // Reset back to English baseline so next locale never inherits an un-reset stale label
        if (hostLangSel) {
          hostLangSel.value = 'en';
          hostLangSel.dispatchEvent(new Event('change'));
        } else {
          guard.setHostLocale('en');
        }
        await sleep(25);
      }
    }

    if (hostLangSel) {
      hostLangSel.value = 'de';
      hostLangSel.dispatchEvent(new Event('change'));
    } else {
      guard.setHostLocale('de');
    }
    for (let i = 0; i < 30; i += 1) {
      await sleep(25);
      const dbg = guard.hostI18n?.getDebugState?.();
      const t = syncExt ? String(syncExt.textContent || '').trim() : '';
      if (dbg?.locale === 'de' && dbg?.extendedPackLoaded !== false && t && t !== 'Compact conversation history to free up context') {
        break;
      }
    }
    results.i18nLong = perLang;
    results.i18nLongMeta = {
      perLang,
      timedOutLocales,
      allReady: timedOutLocales.length === 0,
    };
    appendLog(
      timedOutLocales.length > 0
        ? '[SCENARIO 1 · 9 LANGS TIMEOUT] timedOut=' + timedOutLocales.join(',') + ' | ' + JSON.stringify(perLang)
        : '[SCENARIO 1 · 9 LANGS] 已依次实测 9 国长文案翻译（停驻 de）: ' + JSON.stringify(perLang)
    );
    return perLang;
  }

  async function runNarrowCodeThoughtScenario() {
    const btn360 = doc.querySelector?.('[data-pane-w="360"]');
    if (btn360) btn360.click();
    renderConversation?.('11111111-2222-4333-8444-555555555555');
    const cur = guard.getConfig();
    guard.updateConfig({
      modules: { ...cur.modules, readingNav: true, thoughtTranslate: true },
      readingCollapseLines: 40,
    });
    guard.readingNav?.sync?.();
    await guard.evaluateNow?.();
    if (typeof triggerStreamThought === 'function') await triggerStreamThought();
    else doc.getElementById('btn-sim-stream-thought')?.click();
    for (let i = 0; i < 35; i += 1) {
      const card = doc.querySelector?.('[data-ag-sag-thought-card="1"], [data-testid="thinking-panel"]');
      if (card && String(card.textContent || '').includes('避免流式输出期间触发布局重算')) break;
      await sleep(40);
    }
    const mainRect = simMainPane?.getBoundingClientRect?.() || { width: 360 };
    const thoughtCard = doc.querySelector?.('[data-ag-sag-thought-card="1"], [data-testid="thinking-panel"]');
    const thoughtFinalRendered = Boolean(thoughtCard && String(thoughtCard.textContent || '').includes('避免流式输出期间触发布局重算'));
    results.narrowCodeThought = {
      paneWidthPx: Math.round(mainRect.width),
      mainPaneOverflow: simMainPane ? simMainPane.scrollWidth > simMainPane.clientWidth + 2 : false,
      activeCid: typeof getActiveCid === 'function' ? getActiveCid() : '',
      collapsedBlocks: doc.querySelectorAll?.('[data-ag-sag-code-folded="1"]')?.length || 0,
      thoughtTranslated: thoughtFinalRendered,
      thoughtFinalRendered,
    };
    appendLog('[SCENARIO 2 · 360px CODE+THOUGHT] ' + JSON.stringify(results.narrowCodeThought));
    return results.narrowCodeThought;
  }

  async function runPrismHotScenario() {
    if (themeStudioSel) {
      themeStudioSel.value = 'obsidian-prism';
      themeStudioSel.dispatchEvent(new Event('change'));
    } else {
      const cur = guard.getConfig();
      guard.updateConfig({ themePreset: 'obsidian-prism', modules: { ...cur.modules, themeStudio: true } });
    }
    doc.getElementById('btn-toggle-prism-coexist')?.click();
    for (let i = 0; i < 15; i += 1) {
      await sleep(30);
      const coexistOnNow = typeof getSimPrismCoexistOn === 'function' ? Boolean(getSimPrismCoexistOn()) : false;
      const hasShadow = Boolean(doc.getElementById('ag-prism-pulse-bar')?.shadowRoot?.querySelector?.('[data-testid="ag-sg-pv-sec"]'));
      const hasOutsidePill = Boolean(doc.querySelector?.('[data-testid="ag-sg-status-pill"]'));
      if ((coexistOnNow && hasShadow) || (!coexistOnNow && hasOutsidePill && !hasShadow)) break;
    }
    const sec = doc.getElementById('ag-cs-settings-sec');
    const shadowBar = doc.getElementById('ag-prism-pulse-bar');
    const coexistOnNow = typeof getSimPrismCoexistOn === 'function' ? Boolean(getSimPrismCoexistOn()) : false;
    results.prismHot = {
      coexistOn: coexistOnNow,
      shadowBarMounted: Boolean(shadowBar),
      sagEmbeddedInShadow: Boolean(shadowBar?.shadowRoot?.querySelector?.('[data-testid="ag-sg-pv-sec"]')),
      settingsSecMounted: Boolean(sec),
      sagEmbeddedInSettings: Boolean(sec?.querySelector?.('[data-testid="ag-sag-suite-panel"], .ag-sag-suite-panel')),
      pillRestoredOutside: !coexistOnNow && Boolean(doc.querySelector?.('[data-testid="ag-sg-status-pill"]')),
    };
    appendLog('[SCENARIO 3 · PRISM HOT] ' + JSON.stringify(results.prismHot));
    return results.prismHot;
  }

  async function runNovFaultScenario() {
    novScenarioPhase = novScenarioPhase === 1 ? 2 : 1;
    if (novScenarioPhase === 1) {
      simNov.bridgeOffline = false;
      simNov.installed = false;
      pushSimNovState?.('场景 4-A：切换至未安装 agy-NOV');
      const feedRes = await guard.novSynergy.fetchFeed();
      results.novUninstalled = {
        installed: simNov.installed,
        feedOk: Boolean(feedRes?.ok),
        error: feedRes?.error || null,
        feedStale: Boolean(feedRes?.feed?.stale),
      };
      appendLog('[SCENARIO 4-A · NOV UNINSTALLED] ' + JSON.stringify(results.novUninstalled));
      return results.novUninstalled;
    }

    simNov.bridgeOffline = false;
    simNov.installed = true;
    pushSimNovState?.('场景 4-B：恢复安装并模拟 writeLockActive=true + 断连');
    win.__agSagBridgeReceiver?.onPush?.({
      event: 'nov:feed',
      available: true,
      feed: { spec: { available: true, writeLockActive: true, activeSpecId: 'sim-spec', activeSpecTitle: 'WriteLock Guard' } },
    });
    simNov.bridgeOffline = true;
    win.__agSagBridgeReceiver?.onPush?.({ event: 'nov:disconnected', error: 'Simulated bridge disconnected' });

    const cur = guard.getConfig();
    if (!cur.modules?.promptQueue) guard.updateConfig({ modules: { ...cur.modules, promptQueue: true } });
    const hadPaused = Boolean(guard.promptQueue?.getDebugState?.()?.paused);
    const existingIdsBefore = new Set((guard.promptQueue?.getItems?.() || []).map((x) => x.id));

    // Probe queue capacity BEFORE unpausing so a full (20/20) paused user queue never gets unpaused or drained
    const blockedItem = guard.promptQueue?.enqueue?.('[Scenario4] WriteLock blocked smoke item');
    if (!blockedItem?.id) {
      const feedNow = guard?.novSynergy?.getFeed?.();
      results.novDisconnected = {
        connected: Boolean(guard?.novSynergy?.isConnected?.()),
        stale: Boolean(feedNow?.stale),
        writeLockActive: Boolean(feedNow?.spec?.writeLockActive),
        queueBlocked: null,
        unlockedDispatched: null,
        queueFullSkipped: true,
        preservedUserItems: true,
        skipReason: 'queue-full',
      };
      refreshModuleHuds?.();
      appendLog('[SCENARIO 4-B · NOV DISCONNECT LOCK] queue full (20/20), skipped without altering paused user queue');
      return results.novDisconnected;
    }

    guard.promptQueue?.setPaused?.(false);
    guard.promptQueue?.sync?.();
    await sleep(460);

    const feedWhileLocked = guard?.novSynergy?.getFeed?.();
    const connectedWhileLocked = Boolean(guard?.novSynergy?.isConnected?.());
    const pqDbg = guard?.promptQueue?.getDebugState?.();
    const queueBlocked = Boolean(
      !pqDbg?.paused &&
        pqDbg?.lastSkipReason === 'spec-write-lock' &&
        !simDispatchedQueueIds.has(blockedItem.id)
    );
    guard.promptQueue?.remove?.(blockedItem.id);

    // Enqueue positive-control item BEFORE clearing writeLock so a failed enqueue never unblocks user items
    const ctrlItem = guard.promptQueue?.enqueue?.('[Scenario4] Unlocked dispatch control');
    let unlockedDispatched = false;
    let queueFullSkipped = false;
    if (!ctrlItem?.id) {
      queueFullSkipped = true;
      if (hadPaused) guard.promptQueue?.setPaused?.(true);
    } else {
      guard.promptQueue?.moveToTop?.(ctrlItem.id);
      simNov.bridgeOffline = false;
      win.__agSagBridgeReceiver?.onPush?.({
        event: 'nov:feed',
        available: true,
        feed: { spec: { available: true, writeLockActive: false, activeSpecId: 'sim-spec', activeSpecTitle: 'Unlocked' } },
      });
      guard.promptQueue?.sync?.();

      for (let i = 0; i < 65; i += 1) {
        if (simDispatchedQueueIds.has(ctrlItem.id)) {
          unlockedDispatched = true;
          break;
        }
        await sleep(20);
      }
      if (hadPaused) guard.promptQueue?.setPaused?.(true);
      if (!unlockedDispatched) guard.promptQueue?.remove?.(ctrlItem.id);
    }

    const remainingIdsAfter = new Set((guard.promptQueue?.getItems?.() || []).map((x) => x.id));
    let preservedUserItems = true;
    for (const uid of existingIdsBefore) {
      if (!remainingIdsAfter.has(uid)) preservedUserItems = false;
    }

    results.novDisconnected = {
      connected: connectedWhileLocked,
      stale: Boolean(feedWhileLocked?.stale),
      writeLockActive: Boolean(feedWhileLocked?.spec?.writeLockActive),
      queueBlocked,
      unlockedDispatched: queueFullSkipped ? null : unlockedDispatched,
      queueFullSkipped,
      preservedUserItems,
      skipReason: pqDbg?.lastSkipReason || null,
    };
    refreshModuleHuds?.();
    appendLog('[SCENARIO 4-B · NOV DISCONNECT LOCK] ' + JSON.stringify(results.novDisconnected));
    return results.novDisconnected;
  }

  async function runPromptQueueOutlineScenario() {
    const btn320 = doc.querySelector?.('[data-pane-w="320"]');
    if (btn320) btn320.click();
    renderConversation?.('11111111-2222-4333-8444-555555555555');
    const cur = guard.getConfig();
    guard.updateConfig({
      modules: { ...cur.modules, promptLibrary: true, promptQueue: true, readingNav: true },
    });
    guard.readingNav?.sync?.();
    await guard.evaluateNow?.();

    guard.promptLibrary?.open?.();
    await sleep(30);
    const slashTab = doc.querySelector?.('[data-ag-sag-pl-tab="slash"]');
    if (slashTab) {
      slashTab.click();
      await sleep(20);
    }
    const enqueueBtn = doc.querySelector?.('[data-ag-sag-pl-enqueue]');
    const beforeQueueCount = (guard.promptQueue?.getItems?.() || []).length;
    if (enqueueBtn) enqueueBtn.click();
    await sleep(30);
    const afterItems = guard.promptQueue?.getItems?.() || [];
    const enqueuedFromPl = afterItems.length > beforeQueueCount;
    const addedItem = enqueuedFromPl ? afterItems[afterItems.length - 1] : null;

    // Cross-session switch inside open Prompt Library modal -> re-open in A, switch to C, click enqueue -> toast rebind button
    guard.promptLibrary?.open?.();
    await sleep(30);
    renderConversation?.('cccccccc-3333-4333-8333-333333333333');
    await sleep(20);
    const enqueueAgain = doc.querySelector?.('[data-ag-sag-pl-enqueue]');
    if (enqueueAgain) enqueueAgain.click();
    await sleep(30);
    const rebindBtn = doc.querySelector?.('[data-testid="ag-sag-pl-rebind-btn"]');
    const hasRebindBtn = Boolean(rebindBtn);
    if (rebindBtn) rebindBtn.click();
    await sleep(20);
    guard.promptLibrary?.close?.();
    if (addedItem?.id) guard.promptQueue?.remove?.(addedItem.id);
    renderConversation?.('11111111-2222-4333-8444-555555555555');
    guard.readingNav?.sync?.();
    await sleep(30);

    // ReadingNav outline at narrow/desktop viewports + empty state reset
    guard.readingNav?.openOutlineSearch?.();
    await sleep(30);
    const mainRect = simMainPane?.getBoundingClientRect?.() || { width: 320 };
    const outlineEl = doc.querySelector?.('.ag-sag-rnav-outline');
    const outlineRect = outlineEl?.getBoundingClientRect?.() || { left: 0, right: 0, width: 0 };
    const closeBtnEl = outlineEl?.querySelector?.('[data-testid="ag-sag-rnav-outline-close"]');
    const inputEl = outlineEl?.querySelector?.('[data-testid="ag-sag-rnav-outline-input"]');
    const headBtns = Array.from(outlineEl?.querySelectorAll?.('.ag-sag-rnav-outline-head button') || []);
    const viewportWidthPx = Number(win?.innerWidth) > 0 ? Math.round(Number(win.innerWidth)) : (Math.round(mainRect.width) || 320);
    const checkChildBounds = (child) => {
      const r = child?.getBoundingClientRect?.();
      if (!r || !(r.width > 0)) return false;
      return (
        r.left >= outlineRect.left - 1 &&
        r.right <= outlineRect.right + 1 &&
        r.left >= 0 &&
        r.right <= viewportWidthPx
      );
    };
    const outlineMaxWidthOk = Boolean(
      outlineEl &&
      outlineRect.width > 0 &&
      outlineRect.width <= 320 &&
      outlineRect.left >= 0 &&
      outlineRect.right <= viewportWidthPx &&
      closeBtnEl &&
      inputEl &&
      headBtns.length > 0 &&
      checkChildBounds(closeBtnEl) &&
      checkChildBounds(inputEl) &&
      headBtns.every(checkChildBounds)
    );
    const searchInput = inputEl;
    let outlineEmptyResetOk = false;
    if (searchInput) {
      searchInput.value = '__no_such_turn_999__';
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      await sleep(20);
      const resetBtn = outlineEl.querySelector?.('[data-testid="ag-sag-rnav-outline-clear"]');
      if (resetBtn) {
        resetBtn.click();
        await sleep(20);
        outlineEmptyResetOk = searchInput.value === '';
      }
    }
    results.plQueueOutline = {
      paneWidthPx: Math.round(mainRect.width),
      viewportWidthPx,
      mainPaneOverflow: simMainPane ? simMainPane.scrollWidth > simMainPane.clientWidth + 2 : false,
      enqueuedFromPl,
      hasRebindBtn,
      outlineMaxWidthOk,
      outlineEmptyResetOk,
    };
    refreshModuleHuds?.();
    appendLog('[SCENARIO 5 · 320px PL->QUEUE & OUTLINE] ' + JSON.stringify(results.plQueueOutline));
    return results.plQueueOutline;
  }

  doc.getElementById?.('btn-scenario-i18n-9')?.addEventListener?.('click', runI18n9Scenario);
  doc.getElementById?.('btn-scenario-narrow-code-thought')?.addEventListener?.('click', runNarrowCodeThoughtScenario);
  doc.getElementById?.('btn-scenario-prism-hot')?.addEventListener?.('click', runPrismHotScenario);
  doc.getElementById?.('btn-scenario-nov-fault')?.addEventListener?.('click', runNovFaultScenario);
  doc.getElementById?.('btn-scenario-pl-queue-outline')?.addEventListener?.('click', runPromptQueueOutlineScenario);

  return {
    runI18n9Scenario,
    runNarrowCodeThoughtScenario,
    runPrismHotScenario,
    runNovFaultScenario,
    runPromptQueueOutlineScenario,
  };
}
