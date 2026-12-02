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
    const coexist = options.coexist || resolveDep('__agSgCoexist', './coexist.js');
    const uiEl = (tag, cls, txt, attrs, ch) => {
      if (coexist?.el) return coexist.el(doc, tag, cls, txt, attrs, ch);
      const n = doc.createElement(tag || 'div');
      if (cls) n.className = cls;
      if (txt != null && txt !== '') n.textContent = String(txt);
      if (attrs) for (const k in attrs) { const v = attrs[k]; if (v != null && v !== false) { if (k === 'disabled' || k === 'hidden') n[k] = true; else n.setAttribute?.(k, v === true ? '' : String(v)); } }
      if (Array.isArray(ch)) ch.forEach((c) => c && n.appendChild(c));
      return n;
    };
    const uiBtn = (cls, txt, attrs, fn, stop, ch) => coexist?.btn ? coexist.btn(doc, cls, txt, attrs, fn, stop, ch) : (() => {
      const n = uiEl('button', cls, txt, { type: 'button', ...attrs }, ch);
      if (typeof fn === 'function') n.addEventListener?.('click', (e) => { if (stop) { e?.preventDefault?.(); e?.stopPropagation?.(); } return fn(e); });
      return n;
    })();
    const storage =
      typeof coexist?.getSafeStorage === 'function'
        ? coexist.getSafeStorage(options, win)
        : options.storage !== undefined
          ? options.storage
          : (() => { try { return win?.localStorage || null; } catch { return null; } })();
    const rawCtx = options.contextSource || resolveDep('__agSgContextSource', './context-source.js');
    const ctxSrc = {
      detectCascadeId: () => '',
      conversationOwner: (_d, _w, s) => ({ cid: '', view: null, scope: s || doc }),
      sameConversation: () => false,
      ownsNode: () => false,
      resolveActivePaneScope: (d) => d,
      resolveActiveConversationView: () => null,
      findPaneRootForNode: () => null,
      ...rawCtx,
    };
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

    const markOwned = (n) => (coexist?.markOwnedNoTranslate ? coexist.markOwnedNoTranslate(n) : (n?.setAttribute?.('data-ag-sag-owned', '1'), n));
    const safeAppend = (p, n) => (coexist?.safeAppendChild ? coexist.safeAppendChild(p, n) : Boolean(p && n && (p.appendChild(n), 1)));
    const safeInsert = (p, n, r) => (coexist?.safeInsertBefore ? coexist.safeInsertBefore(p, n, r) : Boolean(p && n && (p.insertBefore(n, r?.parentNode === p ? r : null), 1)));
    const safeRemove = (n) => (coexist?.safeRemoveNode ? coexist.safeRemoveNode(n) : Boolean(n && (n.remove ? n.remove() : n.parentNode?.removeChild?.(n), 1)));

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
      const menu = markOwned(doc.createElement('div'));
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

    const getLang = () => (typeof options.getLang === 'function' ? (i18n?.normalizeLang ? i18n.normalizeLang(options.getLang()) : String(options.getLang() || 'en')) : (i18n?.detectLang ? i18n.detectLang(doc, win) : 'en'));
    const S = () => (i18n?.getStrings ? i18n.getStrings(getLang()) : {});
    const getScope = () => (ctxSrc?.resolveActivePaneScope ? ctxSrc.resolveActivePaneScope(doc, activePaneEl) : doc);
    const getConv = () => (ctxSrc?.resolveActiveConversationView ? ctxSrc.resolveActiveConversationView(doc, getScope()) : doc?.querySelector?.('[data-testid="conversation-view"]') || null);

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
    const pendingBookmarksByScope = new WeakMap();
    function refreshCascade() {
      const scope = getScope();
      const nextCid = ctxSrc.detectCascadeId(doc, win, scope);
      if (!nextCid) {
        if (currentCid !== '') {
          currentCid = '';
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
        const pend = pendingBookmarksByScope.get(scope);
        bookmarks = pend ? new Set(pend) : new Set();
        return '';
      }
      if (nextCid !== currentCid) {
        currentCid = nextCid;
        bookmarks = exporter.loadBookmarks(storage, currentCid);
        const pend = pendingBookmarksByScope.get(scope);
        if (pend && pend.size > 0) {
          for (const n of pend) bookmarks.add(n);
          pendingBookmarksByScope.delete(scope);
          exporter.saveBookmarks(storage, currentCid, bookmarks);
        }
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
      const scope = getScope();
      const cid = refreshCascade();
      let active = false;
      if (bookmarks.has(n)) {
        bookmarks.delete(n);
      } else {
        bookmarks.add(n);
        active = true;
      }
      if (bookmarks.size === 0) drawerOpen = false;
      if (!cid) {
        pendingBookmarksByScope.set(scope, new Set(bookmarks));
        sync();
        if (typeof options.onBookmarksChange === 'function') {
          try { options.onBookmarksChange({ cascadeId: '', bookmarks: [...bookmarks], pendingIdentity: true }); } catch {}
        }
        return active;
      }
      exporter.saveBookmarks(storage, cid, bookmarks);
      if (vault) {
        clearVaultSyncTimer();
        const turns = exporter.extractConversationTurns(doc, getScope());
        const title = vault.detectConversationTitle(doc, cid);
        vault.syncSessionMeta({ storage, cascadeId: cid, bookmarks, turns, title });
        lastVaultBubbleCount = getUserBubbles().length;
      }
      sync();
      if (typeof options.onBookmarksChange === 'function') {
        try { options.onBookmarksChange({ cascadeId: cid, bookmarks: [...bookmarks] }); } catch {}
      }
      return active;
    }

    function getUserBubbles() {
      const conv = getConv();
      if (!conv || typeof conv.querySelectorAll !== 'function') return [];
      return Array.from(conv.querySelectorAll('[data-testid="user-message-bubble"]'));
    }

    function resolveTurnBubble(turnNum, bubbles) {
      const n = Number(turnNum);
      if (!Number.isInteger(n) || n <= 0 || !bubbles.length) return null;
      const direct = bubbles[n - 1] || null;
      const meta = vault?.loadSessionMeta?.(storage, currentCid);
      const savedSnip = String(meta?.items?.[String(n)]?.snippet || '').trim();
      if (!savedSnip) return direct;
      const norm = (el) =>
        exporter.redactSecrets(exporter.extractNodeTextWithoutOwned(el)).replace(/\s+/g, ' ').trim();
      if (direct && norm(direct).startsWith(savedSnip.slice(0, 32))) return direct;
      const probe = savedSnip.slice(0, 32);
      return bubbles.find((b) => norm(b).startsWith(probe)) || direct;
    }

    function jumpToTurn(turnNum) {
      const n = Number(turnNum);
      if (!Number.isInteger(n) || n <= 0) return false;
      const bubbles = getUserBubbles();
      const target = resolveTurnBubble(n, bubbles);
      if (!target) return false;
      const actualTurn = bubbles.indexOf(target) + 1 || n;
      if (enabled && !destroyed) {
        const ctx = getDecorationContext();
        ensureBubbleDecorated(target, actualTurn, ctx);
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
        if (dl.ok && typeof options.onDownloadMarkdown === 'function') {
          try { options.onDownloadMarkdown(payload); } catch {}
        }
        if (dl.ok && typeof options.onExportMarkdown === 'function') {
          try { options.onExportMarkdown(payload); } catch {}
        }
        return payload;
      }
      const copied = await exporter.copyRecapToClipboard(built.markdown, win);
      if (copied === false) return { ...built, ok: false, copied: false };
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
      const copied = await exporter.copyRecapToClipboard(built.prompt, win);
      if (copied === false) return { ...built, ok: false, copied: false };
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

    function positionDrawerInViewport() {
      if (!drawerOpen || !drawerEl?.style || !chipBtn) return;
      const vw = Number(win?.innerWidth) || 0;
      const vh = Number(win?.innerHeight) || 0;
      const chipRect = typeof chipBtn.getBoundingClientRect === 'function' ? chipBtn.getBoundingClientRect() : null;
      if (!(vw > 0 && chipRect && chipRect.width > 0)) return;
      const drawerW = Math.min(304, Math.max(200, vw - 20));
      const safeLeft = Math.round(Math.max(10, Math.min(chipRect.right - drawerW, vw - drawerW - 10)));
      const maxH = vh > 0 ? Math.min(340, Math.max(160, vh - 56)) : 340;
      drawerEl.style.width = `${drawerW}px`;
      drawerEl.style.left = `${safeLeft}px`;
      drawerEl.style.right = 'auto';
      drawerEl.style.maxHeight = `${maxH}px`;
      const measuredH = Math.min(maxH, Number(drawerEl.offsetHeight) || Number(drawerEl.getBoundingClientRect?.().height) || 180);
      let safeTop = chipRect.bottom + 6;
      if (vh > 0 && safeTop + measuredH > vh - 8) {
        const aboveTop = chipRect.top - measuredH - 6;
        safeTop = aboveTop >= 8 ? aboveTop : Math.max(8, vh - measuredH - 8);
      }
      drawerEl.style.top = `${Math.round(Math.max(8, safeTop))}px`;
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
        chipBtn = uiBtn('ag-sg-bm-chip', '', { 'data-ag-sg-act': 'bm-drawer-toggle' }, () => {
          drawerOpen = !drawerOpen;
          if (drawerOpen) {
            try {
              const rnavOut = doc?.querySelector?.('[data-testid="ag-sag-rnav-outline"]');
              if (rnavOut) {
                rnavOut.querySelector?.('[data-testid="ag-sag-rnav-outline-close"]')?.click?.();
              }
            } catch {}
          }
          renderNativeJumpDock(getUserBubbles());
        }, 1);
        drawerEl = uiEl('div', 'ag-sg-bm-drawer', '', { 'data-testid': 'ag-sg-bm-drawer', hidden: true });
        dockEl = uiEl('div', 'ag-sg-bm-dock', '', { 'data-testid': 'ag-sg-bm-dock' }, [
          uiEl('div', 'ag-sg-bm-dock-inner', '', null, [chipBtn, drawerEl]),
        ]);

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
      // Populate contents first so offsetHeight reflects real rendered drawer height
      while (drawerEl.firstChild) drawerEl.removeChild(drawerEl.firstChild);

      drawerEl.appendChild(
        uiEl('div', 'ag-sg-bm-drawer-head', '', null, [
          uiEl('span', '', i18n?.formatTemplate ? i18n.formatTemplate(strings.bmDrawerTitle, { n: sorted.length }) : `★ ${sorted.length}`),
          typeof options.onOpenVault === 'function'
            ? uiBtn('ag-sg-btn', strings.bmOpenVaultBtn, { 'data-ag-sg-act': 'bm-open-vault' }, () => {
                drawerOpen = false;
                renderNativeJumpDock(getUserBubbles());
                options.onOpenVault();
              }, 1)
            : null,
        ])
      );

      const list = uiEl('div', 'ag-sg-bm-list');

      for (const turnNum of sorted) {
        const bubble = bubbles[turnNum - 1];
        const rawSnippet = bubble ? exporter.extractNodeTextWithoutOwned(bubble) : '';
        const cleanSnippet = exporter.redactSecrets(rawSnippet).replace(/\s+/g, ' ').trim();
        const snippet = cleanSnippet.length > 56 ? `${cleanSnippet.slice(0, 56)}…` : cleanSnippet || '—';

        const row = uiEl('div', 'ag-sg-bm-row');
        const jumpBtn = uiBtn('ag-sg-bm-item', '', {
          'data-ag-sg-jump': String(turnNum),
        }, () => {
          if (ctxSrc.sameConversation(owner, ctxSrc.conversationOwner(doc, win))) jumpToTurn(turnNum);
        }, 1, [
          uiEl('span', 'ag-sg-bm-num', i18n?.formatTemplate ? i18n.formatTemplate(strings.bmTurnPrefix, { n: turnNum }) : `#${turnNum}`),
          uiEl('span', 'ag-sg-bm-snippet', snippet),
        ]);
        const rm = uiBtn('ag-sg-bm-unstar', '×', {
          'data-ag-sg-unstar': String(turnNum),
          title: strings.bmUnstarTitle,
          'aria-label': strings.bmUnstarTitle,
        }, () => toggleBookmark(turnNum), 1);

        row.appendChild(jumpBtn);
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
      foot.appendChild(copyBtn);
      foot.appendChild(
        uiBtn('ag-sg-btn', strings.btnCopyHandoff, {
          'data-ag-sg-act': 'bm-copy-handoff',
          title: strings.btnCopyHandoffTitle,
        }, () => void copyNewSessionHandoff(), 1)
      );
      foot.appendChild(
        uiBtn('ag-sg-btn ag-sg-btn-primary', strings.bmDownloadStars, { 'data-ag-sg-act': 'bm-download-md' }, () => void exportBookmarked({ download: true }), 1)
      );
      drawerEl.appendChild(foot);
      positionDrawerInViewport();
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
        btn = markOwned(doc.createElement('button'));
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
          rbBtn = markOwned(doc.createElement('button'));
          rbBtn.type = 'button';
          rbBtn.className = 'ag-sg-bm-star ag-sag-turn-rollback';
          rbBtn.setAttribute('data-ag-sag-rollback-turn', String(turnNum));
          rbBtn.textContent = '↺';
          rbBtn.title = i18n?.getSagStrings?.(getLang())?.fillRollback || 'Fill rollback';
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
        rwBtn = markOwned(doc.createElement('button'));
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
          filterBtn = markOwned(doc.createElement('button'));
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
          star = markOwned(doc.createElement('span'));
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
      if (currentCid) {
        bookmarks = exporter.loadBookmarks(storage, currentCid);
      }
      if (bookmarks.size === 0) drawerOpen = false;
      const bubbleCount = decorateUserTurns();
      decoratePrismOutlinePopover();
      if (vault && currentCid && bookmarks.size > 0) {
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
      const onResizeReposition = () => { if (drawerOpen) positionDrawerInViewport(); };
      win.addEventListener('focus', onFocusWake);
      win.addEventListener('resize', onResizeReposition);
      listeners.push(() => win.removeEventListener?.('focus', onFocusWake));
      listeners.push(() => win.removeEventListener?.('resize', onResizeReposition));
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
