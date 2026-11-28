// agy-Sag — Outline & Turn Bookmarks Controller + Native Jump Drawer (Module D, UMD)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSgOutlineBookmarks = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function (globalRoot) {
  'use strict';

  function resolveDep(globalKey, relPath) {
    if (globalRoot && globalRoot[globalKey]) return globalRoot[globalKey];
    if (typeof require === 'function') return require(relPath);
    return null;
  }

  function createOutlineBookmarksController(options = {}) {
    const win = options.win || globalRoot;
    const doc = options.doc || win?.document || null;
    const storage = options.storage !== undefined ? options.storage : win?.localStorage || null;
    const coexist = options.coexist || resolveDep('__agSgCoexist', './coexist.js');
    const ctxSrc = options.contextSource || resolveDep('__agSgContextSource', './context-source.js');
    const exporter = options.exporter || resolveDep('__agSgPrecompactExport', './precompact-export.js');
    const handoff = options.handoff || resolveDep('__agSgRecoveryHandoff', './recovery-handoff.js');
    const vault = options.vault || resolveDep('__agSgBookmarkVault', './bookmark-vault.js');
    const i18n = options.i18n || resolveDep('__agSgI18n', './i18n.js');

    let enabled = options.enabled !== undefined ? Boolean(options.enabled) : true;
    let onlyBookmarkedFilter = false;
    let drawerOpen = false;
    let destroyed = false;
    let currentCid = '';
    let bookmarks = new Set();
    let observer = null;
    let domBusUnsub = null;
    let observerTimer = null;
    let idleDecorateHandle = null;
    let idleDecorateType = 'none'; // 'none' | 'ric' | 'timeout'
    let vaultSyncTimer = null;
    let vaultSyncDirty = false;
    let lastVaultBubbleCount = -1;
    let dockEl = null;
    let chipBtn = null;
    let drawerEl = null;
    let rewindMenuEl = null;
    let pulseTimer = null;
    let pulsedEl = null;
    let activePaneEl = null;
    let decoratedBubbles = new WeakSet();
    const bubbleMeta = new WeakMap();
    const MAX_DECORATE_PER_SYNC = 120;
    const VAULT_SYNC_DEBOUNCE_MS = 2500;
    const OBSERVER_DEBOUNCE_MS = 220;
    const ownedNodes = new Set();
    const listeners = [];

    const safeAppend = (parent, node) => {
      if (typeof coexist?.safeAppendChild === 'function') return coexist.safeAppendChild(parent, node);
      try { parent?.appendChild?.(node); return true; } catch { return false; }
    };
    const safeInsert = (parent, node, ref) => {
      if (typeof coexist?.safeInsertBefore === 'function') return coexist.safeInsertBefore(parent, node, ref);
      try {
        if (ref && ref.parentElement === parent && typeof parent.insertBefore === 'function') parent.insertBefore(node, ref);
        else parent?.appendChild?.(node);
        return true;
      } catch { return false; }
    };
    const safeRemove = (node) => {
      if (typeof coexist?.safeRemoveNode === 'function') return coexist.safeRemoveNode(node);
      try { node?.remove?.(); return true; } catch { return false; }
    };

    function clearVaultSyncTimer() {
      if (vaultSyncTimer) {
        clearTimeout(vaultSyncTimer);
        vaultSyncTimer = null;
      }
    }

    function clearObserverTimer() {
      if (observerTimer) {
        clearTimeout(observerTimer);
        observerTimer = null;
      }
    }

    function clearIdleDecorate() {
      if (idleDecorateHandle !== null) {
        if (idleDecorateType === 'ric' && typeof win?.cancelIdleCallback === 'function') {
          try { win.cancelIdleCallback(idleDecorateHandle); } catch {}
        } else if (idleDecorateType === 'timeout') {
          try { clearTimeout(idleDecorateHandle); } catch {}
        }
        idleDecorateHandle = null;
        idleDecorateType = 'none';
      }
    }

    function scheduleIdleDecorate() {
      if (idleDecorateHandle !== null || destroyed || !enabled) return;
      if (coexist?.isWindowHibernated?.(doc, win, false)) return;
      const run = () => {
        idleDecorateHandle = null;
        idleDecorateType = 'none';
        if (destroyed || !enabled) return;
        if (coexist?.isWindowHibernated?.(doc, win, false)) return;
        decorateUserTurns();
      };
      if (typeof win?.requestIdleCallback === 'function') {
        idleDecorateType = 'ric';
        idleDecorateHandle = win.requestIdleCallback(run, { timeout: 500 });
      } else {
        idleDecorateType = 'timeout';
        idleDecorateHandle = setTimeout(run, 120);
        idleDecorateHandle?.unref?.();
      }
    }

    function pruneDetachedOwnedNodes() {
      for (const n of Array.from(ownedNodes)) {
        if (!n || n.isConnected === false) ownedNodes.delete(n);
      }
    }

    function closeRewindMenu() {
      safeRemove(rewindMenuEl);
      rewindMenuEl = null;
    }

    function openTurnRewindMenu(turnNum, snippet, anchorEl = null) {
      if (destroyed || !doc?.body) return false;
      closeRewindMenu();
      const owner = ctxSrc.conversationOwner(doc, win, getScope());
      const sagStr = typeof i18n?.getSagStrings === 'function' ? i18n.getSagStrings(getLang()) : {};
      const menu = coexist.markOwnedNoTranslate(doc.createElement('div'));
      menu.className = 'ag-sag-ctx-menu';
      menu.setAttribute('data-testid', 'ag-sag-rewind-menu');
      menu.setAttribute('role', 'menu');
      menu.setAttribute('data-ag-sag-rewind-for', String(turnNum));
      const rect = typeof anchorEl?.getBoundingClientRect === 'function' ? anchorEl.getBoundingClientRect() : null;
      if (menu.style && rect) {
        menu.style.left = `${Math.max(12, Math.round(rect.left || 24))}px`;
        menu.style.top = `${Math.max(12, Math.round((rect.bottom || 40) + 4))}px`;
      }

      const addAct = (label, act, fn) => {
        const b = doc.createElement('button');
        b.type = 'button';
        b.className = 'ag-sag-ctx-item';
        b.setAttribute('role', 'menuitem');
        b.setAttribute('data-ag-sag-rewind-act', act);
        b.textContent = label;
        b.addEventListener('click', (ev) => {
          ev?.preventDefault?.();
          ev?.stopPropagation?.();
          closeRewindMenu();
          if (ctxSrc.sameConversation(owner, ctxSrc.conversationOwner(doc, win))) fn();
        });
        menu.appendChild(b);
      };

      const canNovRollback =
        typeof options.onRollbackTurn === 'function' &&
        (typeof options.isRollbackAvailable !== 'function' || Boolean(options.isRollbackAvailable()));
      if (canNovRollback) {
        addAct(sagStr.fillRollback, 'nov-rollback', () => {
          options.onRollbackTurn({ turnNum, snippet, owner });
        });
      }
      if (typeof options.onCompactFromTurn === 'function') {
        addAct(sagStr.rewindCompactFocus || 'Fill /compact focusing on this turn', 'compact-focus', () => {
          options.onCompactFromTurn({ turnNum, snippet, owner });
        });
      }
      addAct(sagStr.rewindCopyHandoff || 'Copy handoff brief up to this turn', 'copy-handoff', () => {
        const turns = exporter.extractConversationTurns(doc, getScope()).filter((t) => t.turnNum <= turnNum);
        const brief =
          handoff?.buildNewSessionHandoff
            ? handoff.buildNewSessionHandoff({
                turns,
                bookmarks: new Set([...bookmarks].filter((n) => n <= turnNum)),
                cascadeId: currentCid,
                lang: getLang(),
              })?.prompt || ''
            : `Continue from turn #${turnNum}: ${snippet}`;
        if (brief) {
          if (typeof options.onCopyHandoff === 'function') options.onCopyHandoff(brief);
          else void exporter.copyRecapToClipboard(brief, win);
        }
      });

      safeAppend(doc.body, menu);
      rewindMenuEl = menu;
      return true;
    }

    const getLang = () => (typeof options.getLang === 'function' ? i18n.normalizeLang(options.getLang()) : i18n.detectLang(doc, win));
    const S = () => i18n.getStrings(getLang());
    const getScope = () => (ctxSrc.resolveActivePaneScope ? ctxSrc.resolveActivePaneScope(doc, activePaneEl) : doc);
    const getConv = () => (ctxSrc.resolveActiveConversationView ? ctxSrc.resolveActiveConversationView(doc, getScope()) : doc?.querySelector?.('[data-testid="conversation-view"]') || null);

    function clearPulse() {
      if (pulseTimer) {
        clearTimeout(pulseTimer);
        pulseTimer = null;
      }
      if (pulsedEl) {
        try { pulsedEl.removeAttribute?.('data-ag-sg-pulse'); } catch {}
        pulsedEl = null;
      }
    }

    function syncVaultMetaNow(bubbleCount = -1) {
      clearVaultSyncTimer();
      if (destroyed || !enabled || !vault || bookmarks.size === 0) {
        vaultSyncDirty = false;
        return;
      }
      try {
        const turns = exporter.extractConversationTurns(doc, getScope());
        const title = vault.detectConversationTitle(doc, currentCid);
        vault.syncSessionMeta({ storage, cascadeId: currentCid, bookmarks, turns, title });
        lastVaultBubbleCount = bubbleCount >= 0 ? bubbleCount : getUserBubbles().length;
        vaultSyncDirty = false;
      } catch {}
    }

    function scheduleVaultSync(bubbleCount) {
      if (destroyed || !enabled || !vault || bookmarks.size === 0) {
        clearVaultSyncTimer();
        vaultSyncDirty = false;
        return;
      }
      if (bubbleCount === lastVaultBubbleCount) return;
      vaultSyncDirty = true;
      clearVaultSyncTimer();
      vaultSyncTimer = setTimeout(() => {
        vaultSyncTimer = null;
        if (destroyed || !enabled || !vault || bookmarks.size === 0) return;
        if (coexist?.isWindowHibernated?.(doc, win, false)) {
          vaultSyncDirty = true;
          return;
        }
        syncVaultMetaNow(getUserBubbles().length);
      }, VAULT_SYNC_DEBOUNCE_MS);
      vaultSyncTimer?.unref?.();
    }

    let lastCascadeChanged = false;
    function refreshCascade() {
      const nextCid = ctxSrc.detectCascadeId(doc, win, getScope());
      if (nextCid !== currentCid) {
        currentCid = nextCid;
        bookmarks = exporter.loadBookmarks(storage, currentCid);
        onlyBookmarkedFilter = false;
        drawerOpen = false;
        lastVaultBubbleCount = -1;
        vaultSyncDirty = false;
        clearVaultSyncTimer();
        clearIdleDecorate();
        lastCascadeChanged = true;
      } else {
        lastCascadeChanged = false;
      }
      return currentCid;
    }

    function toggleBookmark(turnNum) {
      const n = Number(turnNum);
      if (!Number.isInteger(n) || n <= 0) return false;
      refreshCascade();
      let active = false;
      if (bookmarks.has(n)) {
        bookmarks.delete(n);
      } else {
        bookmarks.add(n);
        active = true;
      }
      if (bookmarks.size === 0) drawerOpen = false;
      exporter.saveBookmarks(storage, currentCid, bookmarks);
      if (vault) {
        clearVaultSyncTimer();
        const turns = exporter.extractConversationTurns(doc, getScope());
        const title = vault.detectConversationTitle(doc, currentCid);
        vault.syncSessionMeta({ storage, cascadeId: currentCid, bookmarks, turns, title });
        lastVaultBubbleCount = getUserBubbles().length;
      }
      sync();
      if (typeof options.onBookmarksChange === 'function') {
        try { options.onBookmarksChange({ cascadeId: currentCid, bookmarks: [...bookmarks] }); } catch {}
      }
      return active;
    }

    function getUserBubbles() {
      const conv = getConv();
      if (!conv || typeof conv.querySelectorAll !== 'function') return [];
      return Array.from(conv.querySelectorAll('[data-testid="user-message-bubble"]'));
    }

    function jumpToTurn(turnNum) {
      const n = Number(turnNum);
      if (!Number.isInteger(n) || n <= 0) return false;
      const bubbles = getUserBubbles();
      const target = bubbles[n - 1];
      if (!target) return false;
      if (enabled && !destroyed) {
        const ctx = getDecorationContext();
        ensureBubbleDecorated(target, n, ctx);
      }
      clearPulse();
      try {
        target.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      } catch {}
      target.setAttribute?.('data-ag-sg-pulse', '1');
      pulsedEl = target;
      pulseTimer = setTimeout(() => {
        clearPulse();
      }, 950);
      pulseTimer?.unref?.();
      drawerOpen = false;
      renderNativeJumpDock(bubbles);
      return true;
    }

    async function exportBookmarked({ download = false } = {}) {
      const strings = S();
      const scope = getScope();
      const turns = exporter.extractConversationTurns(doc, scope);
      const cid = currentCid || ctxSrc.detectCascadeId(doc, win, scope);
      const built = exporter.buildRecapMarkdown({
        turns,
        bookmarks,
        onlyBookmarked: true,
        cascadeId: cid,
        strings,
      });
      if (!built.ok) return built;
      if (download) {
        const filename = exporter.buildRecapFilename(cid, new Date(), { onlyBookmarked: true });
        const dl = exporter.downloadRecapMarkdown(built.markdown, filename, win, doc);
        const payload = { ...built, filename, downloaded: dl.ok };
        if (typeof options.onDownloadMarkdown === 'function') {
          try { options.onDownloadMarkdown(payload); } catch {}
        }
        if (typeof options.onExportMarkdown === 'function') {
          try { options.onExportMarkdown(payload); } catch {}
        }
        return payload;
      }
      await exporter.copyRecapToClipboard(built.markdown, win);
      if (typeof options.onExportMarkdown === 'function') {
        try { options.onExportMarkdown(built); } catch {}
      }
      return built;
    }

    async function copyNewSessionHandoff() {
      if (!handoff?.buildNewSessionHandoff) return { ok: false, prompt: '' };
      const strings = S();
      const scope = getScope();
      const turns = exporter.extractConversationTurns(doc, scope);
      const cid = currentCid || ctxSrc.detectCascadeId(doc, win, scope);
      const title = vault?.detectConversationTitle?.(doc, cid) || '';
      const built = handoff.buildNewSessionHandoff({
        turns,
        bookmarks,
        cascadeId: cid,
        title,
        strings,
      });
      if (!built.ok) return built;
      await exporter.copyRecapToClipboard(built.prompt, win);
      if (typeof options.onCopyHandoff === 'function') {
        try { options.onCopyHandoff(built); } catch {}
      }
      return built;
    }

    function clearOwned() {
      clearPulse();
      closeRewindMenu();
      clearVaultSyncTimer();
      clearIdleDecorate();
      vaultSyncDirty = false;
      for (const n of ownedNodes) {
        safeRemove(n);
      }
      ownedNodes.clear();
      decoratedBubbles = new WeakSet();
      lastVaultBubbleCount = -1;
      dockEl = chipBtn = drawerEl = null;
      drawerOpen = false;
      // Unhide any outline rows filtered by onlyBookmarkedFilter
      try {
        doc?.querySelectorAll?.('.ag-cs-nav-outline-item[data-ag-sg-outline-hidden="1"]')?.forEach?.((row) => {
          row.removeAttribute?.('data-ag-sg-outline-hidden');
        });
      } catch {}
    }

    function renderNativeJumpDock(bubbles) {
      const conv = getConv();
      if (!conv) return;
      const dockHost = conv.querySelector?.('[data-testid="autoscroll-viewport"]') || conv;
      const owner = ctxSrc.conversationOwner(doc, win, getScope());

      const sorted = [...bookmarks].sort((a, b) => a - b);
      if (sorted.length === 0) {
        if (dockEl) dockEl.hidden = true;
        drawerOpen = false;
        if (drawerEl) drawerEl.hidden = true;
        return;
      }

      if (!dockEl || dockEl.parentElement !== dockHost) {
        if (dockEl) {
          safeRemove(dockEl);
          ownedNodes.delete(dockEl);
        }
        dockEl = coexist.markOwnedNoTranslate(doc.createElement('div'));
        dockEl.className = 'ag-sg-bm-dock';
        dockEl.setAttribute('data-testid', 'ag-sg-bm-dock');

        const inner = doc.createElement('div');
        inner.className = 'ag-sg-bm-dock-inner';

        chipBtn = doc.createElement('button');
        chipBtn.type = 'button';
        chipBtn.className = 'ag-sg-bm-chip';
        chipBtn.setAttribute('data-ag-sg-act', 'bm-drawer-toggle');
        chipBtn.addEventListener('click', (ev) => {
          ev?.preventDefault?.();
          ev?.stopPropagation?.();
          drawerOpen = !drawerOpen;
          renderNativeJumpDock(getUserBubbles());
        });

        drawerEl = doc.createElement('div');
        drawerEl.className = 'ag-sg-bm-drawer';
        drawerEl.setAttribute('data-testid', 'ag-sg-bm-drawer');
        drawerEl.hidden = true;

        inner.appendChild(chipBtn);
        inner.appendChild(drawerEl);
        dockEl.appendChild(inner);

        const mountedDock = dockHost.firstChild
          ? safeInsert(dockHost, dockEl, dockHost.firstChild)
          : safeAppend(dockHost, dockEl);
        if (mountedDock) {
          ownedNodes.add(dockEl);
        } else {
          dockEl = chipBtn = drawerEl = null;
          return;
        }
      }

      const strings = S();
      dockEl.hidden = false;
      chipBtn.textContent = `★ ${sorted.length}`;
      chipBtn.title = strings.bmChipTitle;
      chipBtn.setAttribute('aria-expanded', String(drawerOpen));
      drawerEl.hidden = !drawerOpen;
      if (!drawerOpen) return;

      while (drawerEl.firstChild) drawerEl.removeChild(drawerEl.firstChild);

      const head = doc.createElement('div');
      head.className = 'ag-sg-bm-drawer-head';
      const headTitle = doc.createElement('span');
      headTitle.textContent = i18n.formatTemplate(strings.bmDrawerTitle, { n: sorted.length });
      head.appendChild(headTitle);
      if (typeof options.onOpenVault === 'function') {
        const vaultBtn = doc.createElement('button');
        vaultBtn.type = 'button';
        vaultBtn.className = 'ag-sg-btn';
        vaultBtn.setAttribute('data-ag-sg-act', 'bm-open-vault');
        vaultBtn.textContent = strings.bmOpenVaultBtn;
        vaultBtn.addEventListener('click', (ev) => {
          ev?.preventDefault?.();
          ev?.stopPropagation?.();
          drawerOpen = false;
          renderNativeJumpDock(getUserBubbles());
          options.onOpenVault();
        });
        head.appendChild(vaultBtn);
      }
      drawerEl.appendChild(head);

      const list = doc.createElement('div');
      list.className = 'ag-sg-bm-list';

      for (const turnNum of sorted) {
        const bubble = bubbles[turnNum - 1];
        const rawSnippet = bubble ? exporter.extractNodeTextWithoutOwned(bubble) : '';
        const cleanSnippet = exporter.redactSecrets(rawSnippet).replace(/\s+/g, ' ').trim();
        const snippet = cleanSnippet.length > 56 ? `${cleanSnippet.slice(0, 56)}…` : cleanSnippet || '—';

        const row = doc.createElement('div');
        row.className = 'ag-sg-bm-item';
        row.setAttribute('role', 'button');
        row.setAttribute('tabindex', '0');
        row.setAttribute('data-ag-sg-jump', String(turnNum));
        row.addEventListener('click', (ev) => {
          ev?.preventDefault?.();
          ev?.stopPropagation?.();
          if (ctxSrc.sameConversation(owner, ctxSrc.conversationOwner(doc, win))) jumpToTurn(turnNum);
        });

        const num = doc.createElement('span');
        num.className = 'ag-sg-bm-num';
        num.textContent = i18n.formatTemplate(strings.bmTurnPrefix, { n: turnNum });

        const txt = doc.createElement('span');
        txt.className = 'ag-sg-bm-snippet';
        txt.textContent = snippet;

        const rm = doc.createElement('button');
        rm.type = 'button';
        rm.className = 'ag-sg-bm-unstar';
        rm.setAttribute('data-ag-sg-unstar', String(turnNum));
        rm.title = strings.bmUnstarTitle;
        rm.textContent = '×';
        rm.addEventListener('click', (ev) => {
          ev?.preventDefault?.();
          ev?.stopPropagation?.();
          toggleBookmark(turnNum);
        });

        row.appendChild(num);
        row.appendChild(txt);
        row.appendChild(rm);
        list.appendChild(row);
      }
      drawerEl.appendChild(list);

      const foot = doc.createElement('div');
      foot.className = 'ag-sg-bm-foot';

      const copyBtn = doc.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'ag-sg-btn';
      copyBtn.setAttribute('data-ag-sg-act', 'bm-copy-md');
      copyBtn.textContent = strings.bmCopyStars;
      copyBtn.addEventListener('click', (ev) => {
        ev?.preventDefault?.();
        ev?.stopPropagation?.();
        void exportBookmarked({ download: false });
      });

      const handoffBtn = doc.createElement('button');
      handoffBtn.type = 'button';
      handoffBtn.className = 'ag-sg-btn';
      handoffBtn.setAttribute('data-ag-sg-act', 'bm-copy-handoff');
      handoffBtn.textContent = strings.btnCopyHandoff;
      handoffBtn.title = strings.btnCopyHandoffTitle;
      handoffBtn.addEventListener('click', (ev) => {
        ev?.preventDefault?.();
        ev?.stopPropagation?.();
        void copyNewSessionHandoff();
      });

      const dlBtn = doc.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'ag-sg-btn ag-sg-btn-primary';
      dlBtn.setAttribute('data-ag-sg-act', 'bm-download-md');
      dlBtn.textContent = strings.bmDownloadStars;
      dlBtn.addEventListener('click', (ev) => {
        ev?.preventDefault?.();
        ev?.stopPropagation?.();
        void exportBookmarked({ download: true });
      });

      foot.appendChild(copyBtn);
      foot.appendChild(handoffBtn);
      foot.appendChild(dlBtn);
      drawerEl.appendChild(foot);
    }

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const BOOKMARK_PATH_OUTLINE =
      'M200-120v-640q0-33 23.5-56.5T280-840h400q33 0 56.5 23.5T760-760v640L480-240 200-120Zm80-122 200-86 200 86v-518H280v518Zm0-518h400-400Z';
    const BOOKMARK_PATH_FILLED =
      'M200-120v-640q0-33 23.5-56.5T280-840h400q33 0 56.5 23.5T760-760v640L480-240 200-120Z';

    function resolveTurnActionSlot(bubble) {
      const step = bubble?.closest?.('[data-testid="user-input-step"]') || null;
      const actions = step?.querySelector?.('[data-testid="user-message-actions"]') || null;
      if (!actions) return null;
      const revertBtn = actions.querySelector?.('[data-testid="revert-button"]') || null;
      if (revertBtn?.parentElement && revertBtn.parentElement !== actions) return revertBtn.parentElement;
      const firstBtn = actions.querySelector?.('button:not(.ag-sg-bm-star)') || null;
      if (firstBtn?.parentElement && firstBtn.parentElement !== actions) return firstBtn.parentElement;
      return actions;
    }

    function renderBookmarkIcon(btn, starred) {
      if (typeof doc?.createElementNS === 'function') {
        let svg = btn.querySelector?.('svg');
        let pathEl = svg?.firstChild || null;
        if (!svg || !pathEl) {
          while (btn.firstChild) btn.removeChild(btn.firstChild);
          svg = doc.createElementNS(SVG_NS, 'svg');
          svg.setAttribute('width', '16');
          svg.setAttribute('height', '16');
          svg.setAttribute('viewBox', '0 -960 960 960');
          svg.setAttribute('fill', 'currentColor');
          svg.setAttribute('aria-hidden', 'true');
          pathEl = doc.createElementNS(SVG_NS, 'path');
          svg.appendChild(pathEl);
          btn.appendChild(svg);
        }
        pathEl.setAttribute('d', starred ? BOOKMARK_PATH_FILLED : BOOKMARK_PATH_OUTLINE);
      } else {
        btn.textContent = starred ? '★' : '☆';
      }
    }

    function getDecorationContext() {
      const lang = getLang();
      const strings = S();
      const sagStr = typeof i18n?.getSagStrings === 'function' ? i18n.getSagStrings(lang) : {};
      const rollbackEnabled =
        typeof options.onRollbackTurn === 'function' &&
        (typeof options.isRollbackAvailable !== 'function' || Boolean(options.isRollbackAvailable()));
      return { lang, strings, sagStr, rollbackEnabled };
    }

    function ensureBubbleDecorated(bubble, turnNum, ctx) {
      if (!bubble) return { mounted: false, wasNew: false };
      const { lang, strings, sagStr, rollbackEnabled } = ctx;
      const starred = bookmarks.has(turnNum);
      const actionSlot = resolveTurnActionSlot(bubble);
      const expectedHost = actionSlot || bubble;

      if (decoratedBubbles.has(bubble)) {
        const meta = bubbleMeta.get(bubble);
        if (
          meta &&
          meta.host === expectedHost &&
          meta.btn &&
          meta.btn.isConnected !== false &&
          meta.host &&
          meta.host.isConnected !== false &&
          meta.btn.parentElement === meta.host &&
          meta.rollbackEnabled === rollbackEnabled
        ) {
          if (meta.turnNum !== turnNum || meta.starred !== starred || meta.lang !== lang) {
            meta.btn.setAttribute('data-ag-sg-turn', String(turnNum));
            meta.btn.setAttribute('aria-pressed', String(starred));
            meta.btn.setAttribute('data-starred', starred ? '1' : '0');
            const tip = starred ? strings.bmUnstarTitle : strings.bmStarTitle;
            meta.btn.title = tip;
            meta.btn.setAttribute('aria-label', tip);
            meta.btn.setAttribute('data-tip', tip);
            renderBookmarkIcon(meta.btn, starred);
            if (meta.rbBtn) meta.rbBtn.setAttribute('data-ag-sag-rollback-turn', String(turnNum));
            if (meta.rwBtn) meta.rwBtn.setAttribute('data-ag-sag-rewind-turn', String(turnNum));
            meta.turnNum = turnNum;
            meta.starred = starred;
            meta.lang = lang;
          }
          return { mounted: true, wasNew: false };
        }
        if (meta && meta.host && meta.host !== expectedHost) {
          for (const oldBtn of [meta.btn, meta.rbBtn, meta.rwBtn]) {
            if (oldBtn && oldBtn.parentElement !== expectedHost) {
              safeRemove(oldBtn);
              ownedNodes.delete(oldBtn);
            }
          }
        }
        decoratedBubbles.delete(bubble);
      }

      const host = expectedHost;
      // Migrate away from legacy/outer placement when native action slot changes
      if (actionSlot) {
        const stepRoot = bubble.closest?.('[data-testid="user-input-step"]') || null;
        const scanRoots = stepRoot ? [bubble, stepRoot] : [bubble];
        const legacyBtns = new Set();
        for (const root of scanRoots) {
          for (const el of root.querySelectorAll?.('.ag-sg-bm-star') || []) legacyBtns.add(el);
          for (const el of root.querySelectorAll?.('.ag-sag-turn-rollback') || []) legacyBtns.add(el);
          for (const el of root.querySelectorAll?.('.ag-sag-turn-rewind') || []) legacyBtns.add(el);
        }
        for (const legacyBtn of legacyBtns) {
          if (legacyBtn.parentElement === actionSlot) continue;
          safeRemove(legacyBtn);
          ownedNodes.delete(legacyBtn);
        }
      }

      const hostStars = host.querySelectorAll?.('.ag-sg-bm-star') || [];
      let btn = null;
      for (const el of hostStars) {
        if (!el.classList?.contains?.('ag-sag-turn-rollback') && !el.classList?.contains?.('ag-sag-turn-rewind')) {
          btn = el;
          break;
        }
      }
      let btnMounted = Boolean(btn);
      if (!btn) {
        btn = coexist.markOwnedNoTranslate(doc.createElement('button'));
        btn.type = 'button';
        btn.className = 'ag-sg-bm-star';
        btn.setAttribute('data-ag-sg-turn', String(turnNum));
        btn.addEventListener('click', (ev) => {
          ev?.preventDefault?.();
          ev?.stopPropagation?.();
          const liveTurn = Number(btn.getAttribute('data-ag-sg-turn')) || turnNum;
          toggleBookmark(liveTurn);
        });
        btnMounted = safeAppend(host, btn);
        if (btnMounted) {
          ownedNodes.add(btn);
        } else {
          return { mounted: false, wasNew: true };
        }
      }
      if (actionSlot) btn.setAttribute('data-inline-action', '1');
      else btn.removeAttribute?.('data-inline-action');
      btn.setAttribute('data-ag-sg-turn', String(turnNum));
      btn.setAttribute('aria-pressed', String(starred));
      btn.setAttribute('data-starred', starred ? '1' : '0');
      const tip = starred ? strings.bmUnstarTitle : strings.bmStarTitle;
      btn.title = tip;
      btn.setAttribute('aria-label', tip);
      btn.setAttribute('data-tip', tip);
      renderBookmarkIcon(btn, starred);

      // Optional dual-star agy-NOV guard rollback prompt filler (visible only when NOV guard connected)
      let rbBtn = host.querySelector?.('.ag-sag-turn-rollback') || null;
      if (rollbackEnabled) {
        if (!rbBtn) {
          rbBtn = coexist.markOwnedNoTranslate(doc.createElement('button'));
          rbBtn.type = 'button';
          rbBtn.className = 'ag-sg-bm-star ag-sag-turn-rollback';
          rbBtn.setAttribute('data-ag-sag-rollback-turn', String(turnNum));
          rbBtn.textContent = '↺';
          rbBtn.title = i18n.getSagStrings(getLang()).fillRollback;
          rbBtn.setAttribute('aria-label', rbBtn.title);
          rbBtn.addEventListener('click', (ev) => {
            ev?.preventDefault?.();
            ev?.stopPropagation?.();
            const liveTurn = Number(rbBtn.getAttribute('data-ag-sag-rollback-turn')) || turnNum;
            const rawSnippet = exporter.extractNodeTextWithoutOwned(bubble);
            const snippet = exporter.redactSecrets(rawSnippet).replace(/\s+/g, ' ').trim().slice(0, 64);
            const owner = ctxSrc.conversationOwner(doc, win);
            if (ctxSrc.ownsNode(owner.view, bubble) && owner.cid === currentCid) {
              options.onRollbackTurn({ turnNum: liveTurn, snippet, owner });
            }
          });
          if (safeAppend(host, rbBtn)) {
            ownedNodes.add(rbBtn);
          } else {
            rbBtn = null;
          }
        } else {
          rbBtn.setAttribute('data-ag-sag-rollback-turn', String(turnNum));
        }
        if (rbBtn) {
          if (actionSlot) rbBtn.setAttribute('data-inline-action', '1');
          else rbBtn.removeAttribute?.('data-inline-action');
        }
      } else if (rbBtn) {
        safeRemove(rbBtn);
        ownedNodes.delete(rbBtn);
        rbBtn = null;
      }

      // Per-turn 3-way Rewind / Compact / Handoff micro-menu button (works with or without agy-NOV)
      let rwBtn = host.querySelector?.('.ag-sag-turn-rewind') || null;
      if (!rwBtn) {
        rwBtn = coexist.markOwnedNoTranslate(doc.createElement('button'));
        rwBtn.type = 'button';
        rwBtn.className = 'ag-sag-turn-rewind';
        rwBtn.setAttribute('data-ag-sag-rewind-turn', String(turnNum));
        rwBtn.textContent = '⤺';
        rwBtn.title = sagStr.rewindBtnTitle || 'Turn recovery options (Compact / Handoff / Rollback)';
        rwBtn.setAttribute('aria-label', rwBtn.title);
        rwBtn.addEventListener('click', (ev) => {
          ev?.preventDefault?.();
          ev?.stopPropagation?.();
          const liveTurn = Number(rwBtn.getAttribute('data-ag-sag-rewind-turn')) || turnNum;
          const rawSnippet = exporter.extractNodeTextWithoutOwned(bubble);
          const snippet = exporter.redactSecrets(rawSnippet).replace(/\s+/g, ' ').trim().slice(0, 64);
          if (rewindMenuEl && rewindMenuEl.getAttribute('data-ag-sag-rewind-for') === String(liveTurn)) {
            closeRewindMenu();
          } else {
            openTurnRewindMenu(liveTurn, snippet, rwBtn);
          }
        });
        if (safeAppend(host, rwBtn)) {
          ownedNodes.add(rwBtn);
        } else {
          rwBtn = null;
        }
      } else {
        rwBtn.setAttribute('data-ag-sag-rewind-turn', String(turnNum));
      }
      if (rwBtn) {
        if (actionSlot) rwBtn.setAttribute('data-inline-action', '1');
        else rwBtn.removeAttribute?.('data-inline-action');
      }

      if (btnMounted) {
        decoratedBubbles.add(bubble);
        bubbleMeta.set(bubble, { btn, rbBtn, rwBtn, host, turnNum, starred, rollbackEnabled, lang });
      }
      return { mounted: btnMounted, wasNew: true };
    }

    function decorateUserTurns() {
      const bubbles = getUserBubbles();
      if (bubbles.length === 0) {
        clearIdleDecorate();
        renderNativeJumpDock(bubbles);
        return 0;
      }
      const ctx = getDecorationContext();
      let newDecorated = 0;
      let hasUndecoratedRemaining = false;

      // Process newest turns first and cap new mounts per pass to avoid blocking 3,000-step sessions
      for (let idx = bubbles.length - 1; idx >= 0; idx -= 1) {
        const bubble = bubbles[idx];
        if (!bubble) continue;
        const turnNum = idx + 1;

        if (!decoratedBubbles.has(bubble)) {
          if (newDecorated >= MAX_DECORATE_PER_SYNC) {
            hasUndecoratedRemaining = true;
            continue;
          }
          newDecorated += 1;
        } else {
          const meta = bubbleMeta.get(bubble);
          const expectedHost = resolveTurnActionSlot(bubble) || bubble;
          const needsRemount =
            !meta ||
            meta.host !== expectedHost ||
            !meta.btn ||
            meta.btn.isConnected === false ||
            !meta.host ||
            meta.host.isConnected === false ||
            meta.btn.parentElement !== meta.host ||
            meta.rollbackEnabled !== ctx.rollbackEnabled;
          if (needsRemount) {
            if (newDecorated >= MAX_DECORATE_PER_SYNC) {
              hasUndecoratedRemaining = true;
              continue;
            }
            newDecorated += 1;
          }
        }

        ensureBubbleDecorated(bubble, turnNum, ctx);
      }
      if (hasUndecoratedRemaining) {
        scheduleIdleDecorate();
      } else {
        clearIdleDecorate();
      }
      renderNativeJumpDock(bubbles);
      return bubbles.length;
    }

    function decoratePrismOutlinePopover() {
      if (!doc || typeof doc.querySelector !== 'function') return;
      const pop = doc.querySelector('.ag-cs-nav-outline-popover');
      if (!pop) return;
      const strings = S();
      const head = pop.querySelector?.('.ag-cs-nav-outline-head');
      if (head) {
        let filterBtn = head.querySelector?.('.ag-sg-outline-bm-filter');
        if (!filterBtn) {
          filterBtn = coexist.markOwnedNoTranslate(doc.createElement('button'));
          filterBtn.type = 'button';
          filterBtn.className = 'ag-sg-btn ag-sg-outline-bm-filter';
          filterBtn.setAttribute('data-ag-sg-act', 'bm-filter');
          filterBtn.addEventListener('click', (ev) => {
            ev?.preventDefault?.();
            ev?.stopPropagation?.();
            onlyBookmarkedFilter = !onlyBookmarkedFilter;
            sync();
          });
          if (safeAppend(head, filterBtn)) {
            ownedNodes.add(filterBtn);
          } else {
            filterBtn = null;
          }
        }
        if (filterBtn) {
          filterBtn.setAttribute('aria-pressed', String(onlyBookmarkedFilter));
          filterBtn.textContent = `★ ${bookmarks.size}`;
          filterBtn.title = strings.bmFilterTitle;
        }
      }

      const rows = Array.from(pop.querySelectorAll?.('.ag-cs-nav-outline-item') || []);
      for (const row of rows) {
        const turnNum = Number(row.getAttribute?.('data-turn-num') || 0);
        if (!Number.isInteger(turnNum) || turnNum <= 0) continue;
        const starred = bookmarks.has(turnNum);
        let star = row.querySelector?.('.ag-sg-outline-star');
        if (!star) {
          star = coexist.markOwnedNoTranslate(doc.createElement('span'));
          star.className = 'ag-sg-outline-star';
          star.setAttribute('role', 'button');
          star.setAttribute('tabindex', '0');
          star.addEventListener('click', (ev) => {
            ev?.preventDefault?.();
            ev?.stopPropagation?.();
            toggleBookmark(turnNum);
          });
          if (safeAppend(row, star)) {
            ownedNodes.add(star);
          } else {
            star = null;
          }
        }
        if (star) {
          star.setAttribute('data-starred', starred ? '1' : '0');
          star.textContent = starred ? '★' : '☆';
        }

        if (onlyBookmarkedFilter && !starred) {
          row.setAttribute('data-ag-sg-outline-hidden', '1');
        } else if (row.getAttribute?.('data-ag-sg-outline-hidden') === '1') {
          row.removeAttribute?.('data-ag-sg-outline-hidden');
        }
      }
    }

    function sync() {
      if (destroyed) return;
      if (!enabled) {
        clearOwned();
        return;
      }
      pruneDetachedOwnedNodes();
      refreshCascade();
      bookmarks = exporter.loadBookmarks(storage, currentCid);
      if (bookmarks.size === 0) drawerOpen = false;
      const bubbleCount = decorateUserTurns();
      decoratePrismOutlinePopover();
      if (vault && bookmarks.size > 0) {
        if (lastCascadeChanged) {
          lastCascadeChanged = false;
          syncVaultMetaNow(bubbleCount);
        } else if (bubbleCount !== lastVaultBubbleCount) {
          scheduleVaultSync(bubbleCount);
        }
      } else {
        clearVaultSyncTimer();
      }
    }

    const onPaneFocus = (ev) => {
      if (destroyed || !enabled || !ev?.target || !ctxSrc.findPaneRootForNode) return;
      const rootPane = ctxSrc.findPaneRootForNode(ev.target, doc);
      if (rootPane && rootPane !== activePaneEl) {
        activePaneEl = rootPane;
        sync();
      }
    };
    if (doc && typeof doc.addEventListener === 'function') {
      const onOutsideRewindDismiss = (ev) => {
        if (!rewindMenuEl) return;
        const target = ev?.target;
        if (target && (rewindMenuEl.contains?.(target) || target === rewindMenuEl)) return;
        if (target?.classList?.contains?.('ag-sag-turn-rewind') || target?.closest?.('.ag-sag-turn-rewind')) return;
        closeRewindMenu();
      };
      const onRewindEscape = (ev) => {
        if (!rewindMenuEl) return;
        if (ev?.key === 'Escape') {
          ev.preventDefault?.();
          closeRewindMenu();
        }
      };
      doc.addEventListener('pointerdown', onPaneFocus, true);
      doc.addEventListener('focusin', onPaneFocus, true);
      doc.addEventListener('click', onOutsideRewindDismiss, true);
      doc.addEventListener('keydown', onRewindEscape, true);
      listeners.push(() => doc.removeEventListener?.('pointerdown', onPaneFocus, true));
      listeners.push(() => doc.removeEventListener?.('focusin', onPaneFocus, true));
      listeners.push(() => doc.removeEventListener?.('click', onOutsideRewindDismiss, true));
      listeners.push(() => doc.removeEventListener?.('keydown', onRewindEscape, true));

      const onVisibilityWake = () => {
        if (!doc.hidden) handleWakeup(false);
      };
      doc.addEventListener('visibilitychange', onVisibilityWake);
      listeners.push(() => doc.removeEventListener?.('visibilitychange', onVisibilityWake));
    }
    if (win && typeof win.addEventListener === 'function') {
      const onFocusWake = () => handleWakeup(false);
      win.addEventListener('focus', onFocusWake);
      listeners.push(() => win.removeEventListener?.('focus', onFocusWake));
    }

    function handleWakeup(forceSync = true) {
      if (destroyed || !enabled) return;
      if (coexist?.isWindowHibernated?.(doc, win, false)) return;
      if (vaultSyncDirty && vault && bookmarks.size > 0) {
        syncVaultMetaNow(getUserBubbles().length);
      }
      if (forceSync) sync();
    }

    function scheduleObserverSync() {
      clearObserverTimer();
      observerTimer = setTimeout(() => {
        observerTimer = null;
        if (!destroyed && enabled && !coexist?.isWindowHibernated?.(doc, win, false)) sync();
      }, OBSERVER_DEBOUNCE_MS);
      observerTimer?.unref?.();
    }

    function stopObserver() {
      clearObserverTimer();
      if (domBusUnsub) {
        try { domBusUnsub(); } catch {}
        domBusUnsub = null;
      }
      if (observer) {
        try { observer.disconnect(); } catch {}
        observer = null;
      }
    }

    function startObserver() {
      if (observer || domBusUnsub || !doc) return;
      const bus = coexist?.getDomMutationBus?.(doc, win);
      if (bus && typeof bus.subscribe === 'function') {
        try {
          domBusUnsub = bus.subscribe(
            'outline-bookmarks',
            (_muts, meta) => {
              if (destroyed || !enabled) return;
              if (meta?.woken) {
                handleWakeup(true);
                return;
              }
              scheduleObserverSync();
            },
            { wakeOnResume: true }
          );
          return;
        } catch {
          domBusUnsub = null;
        }
      }
      if (typeof win?.MutationObserver !== 'function') return;
      try {
        observer = new win.MutationObserver((muts) => {
          if (destroyed || !enabled) return;
          if (coexist?.isWindowHibernated?.(doc, win, false)) return;
          if (typeof coexist?.isMutationOwnedOnly === 'function') {
            if (coexist.isMutationOwnedOnly(muts)) return;
          } else {
            const relevant = muts.some((m) => {
              const t = m?.target;
              if (
                t?.getAttribute?.('data-ag-sg-owned') === '1' ||
                t?.getAttribute?.('data-ag-sag-owned') === '1' ||
                t?.closest?.('[data-ag-sg-owned="1"], [data-ag-sag-owned="1"]')
              ) {
                return false;
              }
              return true;
            });
            if (!relevant) return;
          }
          scheduleObserverSync();
        });
        const rootNode = doc.body || doc.documentElement;
        if (rootNode) observer.observe(rootNode, { childList: true, subtree: true });
      } catch {}
    }

    function setEnabled(v) {
      if (destroyed) return;
      enabled = Boolean(v);
      if (!enabled) {
        stopObserver();
        clearIdleDecorate();
        clearVaultSyncTimer();
        vaultSyncDirty = false;
        clearOwned();
      } else {
        sync();
        if (options.autoObserve !== false) startObserver();
      }
    }

    function getBookmarks() {
      refreshCascade();
      return [...bookmarks].sort((a, b) => a - b);
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      enabled = false;
      stopObserver();
      clearIdleDecorate();
      clearVaultSyncTimer();
      vaultSyncDirty = false;
      closeRewindMenu();
      while (listeners.length) {
        try { listeners.pop()(); } catch {}
      }
      activePaneEl = null;
      clearOwned();
      bookmarks.clear();
    }

    if (enabled) {
      sync();
      if (options.autoObserve !== false) startObserver();
    }

    return {
      sync,
      toggleBookmark,
      jumpToTurn,
      getBookmarks,
      setDrawerOpen: (v) => { drawerOpen = Boolean(v); renderNativeJumpDock(getUserBubbles()); },
      setOnlyBookmarkedFilter: (v) => { onlyBookmarkedFilter = Boolean(v); sync(); },
      setEnabled,
      getDebugState: () => ({
        enabled,
        destroyed,
        cascadeId: currentCid,
        bookmarkCount: bookmarks.size,
        bookmarks: [...bookmarks].sort((a, b) => a - b),
        onlyBookmarkedFilter,
        drawerOpen,
      }),
      destroy,
    };
  }

  return { createOutlineBookmarksController };
});
