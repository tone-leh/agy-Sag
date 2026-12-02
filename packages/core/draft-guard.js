// agy-Sag — Composer Draft Auto-Save & Crash/Switch Recovery (UMD, zero runtime deps)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSgDraftGuard = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function (globalRoot) {
  'use strict';

  const DRAFT_STORAGE_PREFIX = 'agSag.draft.v1:';
  const HISTORY_STORAGE_PREFIX = 'agSag.sentHistory.v1:';
  const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
  const MAX_DRAFT_CHARS = 16000;
  const MIN_DRAFT_CHARS = 2;
  const MAX_HISTORY_ITEMS = 30;
  const MAX_HISTORY_ITEM_CHARS = 4000;
  const HYDRATION_GRACE_MS = 350;

  function resolveDep(globalKey, relPath) {
    if (globalRoot && globalRoot[globalKey]) return globalRoot[globalKey];
    if (typeof require === 'function') return require(relPath);
    return null;
  }

  function storageKeys(storage) {
    if (!storage) return [];
    if (typeof storage.length === 'number' && typeof storage.key === 'function') {
      const out = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (typeof k === 'string') out.push(k);
      }
      return out;
    }
    if (typeof storage.keys === 'function') {
      try { return Array.from(storage.keys()).filter((k) => typeof k === 'string'); } catch {}
    }
    try { return Object.keys(storage); } catch { return []; }
  }

  function isSaveableDraft(text) {
    const cleaned = String(text || '').replace(/\u200B/g, '').trim();
    if (cleaned.length < MIN_DRAFT_CHARS) return false;
    // Do not cache transient /compact or /clear commands as unsent user drafts
    if (/^\/(?:compact|clear)(?:\s|$)/i.test(cleaned)) return false;
    return true;
  }

  function loadDraft(storage, cascadeId, nowTs = Date.now()) {
    if (!storage || !cascadeId) return null;
    try {
      const raw = storage.getItem(DRAFT_STORAGE_PREFIX + cascadeId);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || typeof parsed.text !== 'string') return null;
      if (!isSaveableDraft(parsed.text)) return null;
      const savedAtMs = Number(parsed.savedAtMs) || Date.parse(parsed.savedAt || '') || 0;
      if (savedAtMs > 0 && nowTs - savedAtMs > DRAFT_TTL_MS) {
        try { storage.removeItem(DRAFT_STORAGE_PREFIX + cascadeId); } catch {}
        return null;
      }
      const attCount = Number.isInteger(parsed.attachmentCount) && parsed.attachmentCount > 0 ? parsed.attachmentCount : 0;
      return {
        cascadeId,
        text: parsed.text,
        charCount: parsed.text.length,
        attachmentCount: attCount,
        savedAt: parsed.savedAt || new Date(savedAtMs || nowTs).toISOString(),
        savedAtMs: savedAtMs || nowTs,
      };
    } catch {
      return null;
    }
  }

  function saveDraft(storage, cascadeId, text, nowTs = Date.now(), meta = null) {
    if (!storage || !cascadeId) return null;
    const rawClean = String(text || '').replace(/\u200B/g, '');
    if (!isSaveableDraft(rawClean)) return null;
    const truncated = rawClean.length > MAX_DRAFT_CHARS;
    const clipped = truncated ? rawClean.slice(0, MAX_DRAFT_CHARS) : rawClean;
    const rawAtt = Number(meta?.attachmentCount);
    const attachmentCount = Number.isFinite(rawAtt) && rawAtt > 0 ? Math.min(99, Math.floor(rawAtt)) : 0;
    const payload = {
      cascadeId,
      text: clipped,
      charCount: clipped.length,
      ...(truncated ? { truncated: true, origChars: rawClean.length } : {}),
      ...(attachmentCount > 0 ? { attachmentCount } : {}),
      savedAt: new Date(nowTs).toISOString(),
      savedAtMs: nowTs,
    };
    try {
      storage.setItem(DRAFT_STORAGE_PREFIX + cascadeId, JSON.stringify(payload));
      return payload;
    } catch {
      return null;
    }
  }

  function clearDraft(storage, cascadeId) {
    if (!storage || !cascadeId) return false;
    try {
      storage.removeItem(DRAFT_STORAGE_PREFIX + cascadeId);
      return true;
    } catch {
      return false;
    }
  }

  function loadSentHistory(storage, cascadeId, nowTs = Date.now()) {
    if (!storage || !cascadeId) return [];
    try {
      const raw = storage.getItem(HISTORY_STORAGE_PREFIX + cascadeId);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.items)) return [];
      const savedAtMs = Number(parsed.savedAtMs) || 0;
      if (savedAtMs > 0 && nowTs - savedAtMs > DRAFT_TTL_MS) {
        try { storage.removeItem(HISTORY_STORAGE_PREFIX + cascadeId); } catch {}
        return [];
      }
      return parsed.items
        .filter((s) => typeof s === 'string' && s.trim().length > 0)
        .slice(0, MAX_HISTORY_ITEMS);
    } catch {
      return [];
    }
  }

  function pushSentHistory(storage, cascadeId, rawText, nowTs = Date.now(), redactor = null) {
    if (!storage || !cascadeId) return [];
    const cleaned = String(rawText || '').replace(/\u200B/g, '').trim();
    if (cleaned.length < MIN_DRAFT_CHARS) return loadSentHistory(storage, cascadeId, nowTs);
    if (/^\/(?:compact|clear)(?:\s|$)/i.test(cleaned)) return loadSentHistory(storage, cascadeId, nowTs);
    const safeText = typeof redactor === 'function' ? redactor(cleaned) : cleaned;
    const clipped = safeText.length > MAX_HISTORY_ITEM_CHARS ? safeText.slice(0, MAX_HISTORY_ITEM_CHARS) : safeText;
    const prev = loadSentHistory(storage, cascadeId, nowTs);
    // Avoid consecutive duplicate entries; newest at index 0
    const next = [clipped, ...prev.filter((x) => x !== clipped)].slice(0, MAX_HISTORY_ITEMS);
    try {
      storage.setItem(
        HISTORY_STORAGE_PREFIX + cascadeId,
        JSON.stringify({ cascadeId, savedAtMs: nowTs, items: next })
      );
    } catch {}
    return next;
  }

  function listSavedDrafts(storage, nowTs = Date.now()) {
    if (!storage) return [];
    const drafts = [];
    for (const k of storageKeys(storage)) {
      if (!k.startsWith(DRAFT_STORAGE_PREFIX)) continue;
      const cid = k.slice(DRAFT_STORAGE_PREFIX.length);
      const d = loadDraft(storage, cid, nowTs);
      if (d) drafts.push(d);
    }
    drafts.sort((a, b) => (b.savedAtMs || 0) - (a.savedAtMs || 0));
    return drafts;
  }

  function pruneExpiredDrafts(storage, nowTs = Date.now()) {
    if (!storage) return 0;
    let removed = 0;
    for (const k of storageKeys(storage)) {
      if (!k.startsWith(DRAFT_STORAGE_PREFIX)) continue;
      const cid = k.slice(DRAFT_STORAGE_PREFIX.length);
      const before = storage.getItem(k);
      const loaded = loadDraft(storage, cid, nowTs);
      if (before && !loaded) {
        try { storage.removeItem(k); } catch {}
        removed += 1;
      }
    }
    return removed;
  }

  function createDraftGuardController(options = {}) {
    const win = options.win || globalRoot;
    const doc = options.doc || win?.document || null;
    const coexist = options.coexist || resolveDep('__agSgCoexist', './coexist.js');
    const storage =
      typeof coexist?.getSafeStorage === 'function'
        ? coexist.getSafeStorage(options, win)
        : options.storage !== undefined
          ? options.storage
          : (() => { try { return win?.localStorage || null; } catch { return null; } })();
    const rawCtx = options.contextSource || resolveDep('__agSgContextSource', './context-source.js');
    const ctxSrc = {
      detectCascadeId: () => '',
      findComposerEditor: () => null,
      ownsNode: () => false,
      readComposerDraft: () => '',
      findMainComposerBox: () => null,
      conversationOwner: (_d, _w, s) => ({ cid: '', view: null, scope: s || doc }),
      sameConversation: () => false,
      userTurns: () => [],
      hasSentTurn: () => false,
      resolveActivePaneScope: (d) => d,
      findPaneRootForNode: () => null,
      isSidebarOrAuxiliaryNode: () => false,
      ...rawCtx,
    };
    const exporter = options.exporter || resolveDep('__agSgPrecompactExport', './precompact-export.js');
    const i18n = options.i18n || resolveDep('__agSgI18n', './i18n.js');
    const styles = options.styles || resolveDep('__agSgStyles', './styles.js');
    const nowFn = typeof options.now === 'function' ? options.now : () => Date.now();
    const debounceMs = Math.max(0, Number(options.debounceMs ?? 450));
    const hydrationGraceMs = Math.max(0, Number(options.hydrationGraceMs ?? HYDRATION_GRACE_MS));

    let enabled = options.enabled !== undefined ? Boolean(options.enabled) : true;
    let destroyed = false;
    let activePaneEl = null;
    let currentCid = '';
    let lastLiveDraftByCid = new Map();
    const pendingDraftByScope = new WeakMap();
    const composerDraftOwners = new WeakMap();
    let dismissedCids = new Set();
    let saveTimer = null;
    let cidSwitchedAtMs = 0;
    let hydrationTimer = null;
    let boundEditor = null;
    let boundEditorOff = null;
    let isComposing = false;
    let pendingSend = null;
    let discardedUndo = null;
    let undoTimer = null;
    let errorBannerText = '';
    let barEl = null;
    let msgEl = null;
    let restoreBtn = null;
    let discardBtn = null;
    const styleState = { releaseStyle: null, createdStyleEl: null };
    const listeners = [];

    const clearUndo = () => {
      if (undoTimer) {
        clearTimeout(undoTimer);
        undoTimer = null;
      }
      discardedUndo = null;
    };

    const getLang = () => (typeof options.getLang === 'function' ? (i18n?.normalizeLang ? i18n.normalizeLang(options.getLang()) : String(options.getLang() || 'en')) : (i18n?.detectLang ? i18n.detectLang(doc, win) : 'en'));
    const S = () => i18n?.getStrings?.(getLang()) || {};
    const getScope = () => (ctxSrc.resolveActivePaneScope ? ctxSrc.resolveActivePaneScope(doc, activePaneEl) : doc);
    const safeInsert = (p, n, r) => (coexist?.safeInsertBefore ? coexist.safeInsertBefore(p, n, r) : Boolean(p && n && (p.insertBefore(n, r?.parentNode === p ? r : null), 1)));
    const safeRemove = (n) => (coexist?.safeRemoveNode ? coexist.safeRemoveNode(n) : Boolean(n && (n.remove ? n.remove() : n.parentNode?.removeChild?.(n), 1)));

    function clearHydrationTimer() {
      if (hydrationTimer) {
        clearTimeout(hydrationTimer);
        hydrationTimer = null;
      }
    }

    function isInHydrationGrace() {
      return hydrationGraceMs > 0 && cidSwitchedAtMs > 0 && Date.now() - cidSwitchedAtMs < hydrationGraceMs;
    }

    function enterHydrationGrace(prevCid) {
      if (prevCid) {
        lastLiveDraftByCid.delete(prevCid);
      }
      if (hydrationGraceMs <= 0) {
        cidSwitchedAtMs = 0;
        clearHydrationTimer();
        return;
      }
      cidSwitchedAtMs = Date.now();
      clearHydrationTimer();
      hydrationTimer = setTimeout(() => {
        hydrationTimer = null;
        cidSwitchedAtMs = 0;
        if (!destroyed && enabled) sync();
      }, hydrationGraceMs);
      hydrationTimer?.unref?.();
    }

    const ensureStyle = () => coexist?.ensureCoreStyle?.(doc, styles, styleState);

    function writeIntoComposer(text, { allowOverwrite = false } = {}) {
      const scope = getScope();
      const cid = ctxSrc.detectCascadeId(doc, win, scope);
      const existing = readOwnedDraft(scope, cid);
      if (existing === null) return { ok: false, reason: 'no-editor' };
      if (!allowOverwrite && existing && existing !== text) {
        return { ok: false, reason: 'draft-present' };
      }
      const ed = ctxSrc.findComposerEditor(doc, scope);
      if (!ed || !ctxSrc.ownsNode(scope, ed)) return { ok: false, reason: 'no-editor' };
      if (typeof coexist?.writeComposerTextSafely === 'function') {
        const ok = coexist.writeComposerTextSafely(doc, win, ed, text, { replace: true });
        return ok ? { ok: true } : { ok: false, reason: 'insert-failed' };
      }
      try {
        ed.focus?.();
        const tag = String(ed.tagName || '').toUpperCase();
        if (tag === 'TEXTAREA' || tag === 'INPUT') {
          ed.value = text;
          ed.dispatchEvent?.(new (win.Event || Event)('input', { bubbles: true }));
        } else {
          const isLexical = ed.getAttribute?.('data-lexical-editor') === 'true';
          // Lexical / contenteditable: select editor contents before overwriting to avoid concatenation
          if (allowOverwrite && existing) {
            let scopedSelect = false;
            if (typeof win?.getSelection === 'function' && typeof doc.createRange === 'function') {
              try {
                const range = doc.createRange();
                range.selectNodeContents(ed);
                const sel = win.getSelection();
                sel?.removeAllRanges?.();
                sel?.addRange?.(range);
                scopedSelect = true;
              } catch {}
            }
            if (!scopedSelect && typeof doc.execCommand === 'function') {
              try { doc.execCommand('selectAll', false); } catch {}
            }
          }
          if (text === '') {
            let cleared = false;
            if (typeof doc.execCommand === 'function') {
              try {
                doc.execCommand('delete', false);
                cleared = !ctxSrc.readComposerDraft(doc, scope);
              } catch {}
            }
            if (!cleared) {
              if (isLexical) return { ok: false, reason: 'insert-failed' };
              ed.textContent = '';
              ed.dispatchEvent?.(new (win.Event || Event)('input', { bubbles: true }));
            }
          } else if (typeof doc.execCommand === 'function' && doc.execCommand('insertText', false, text)) {
            // inserted/replaced via execCommand
          } else {
            if (isLexical) return { ok: false, reason: 'insert-failed' };
            ed.textContent = text;
            ed.dispatchEvent?.(new (win.Event || Event)('input', { bubbles: true }));
          }
        }
        return { ok: true };
      } catch {
        return { ok: false, reason: 'insert-failed' };
      }
    }

    function findBarAnchor(scope = getScope()) {
      if (!doc) return null;
      if (typeof ctxSrc?.findMainComposerBox === 'function') {
        const mainBox = ctxSrc.findMainComposerBox(doc, scope);
        if (mainBox) return mainBox;
      }
      const pick = (root) => {
        if (!root || typeof root.querySelectorAll !== 'function') return null;
        const list = root.querySelectorAll('[data-testid="agent-input-box"], .surface-composer-card') || [];
        for (let i = 0; i < list.length; i += 1) {
          if (!ctxSrc?.isSidebarOrAuxiliaryNode?.(list[i])) return list[i];
        }
        return null;
      };
      return pick(scope) || (scope !== doc ? pick(doc) : null);
    }

    function ensureBar() {
      if (!doc) return null;
      const anchor = findBarAnchor();
      if (!anchor || !anchor.parentElement) return null;
      ensureStyle();
      if (barEl && barEl.isConnected !== false) {
        if (barEl.parentElement !== anchor.parentElement) {
          safeInsert(anchor.parentElement, barEl, anchor);
        }
        return barEl;
      }

      const { el, btn } = coexist;
      msgEl = el(doc, 'span', 'ag-sg-msg');
      restoreBtn = btn(doc, 'ag-sg-btn ag-sg-btn-primary', '', { 'data-ag-sg-act': 'draft-restore' }, () => {
        const mode = barEl?.getAttribute?.('data-mode') || 'draft';
        if (mode === 'undo') {
          undoDiscardDraft();
          return;
        }
        if (mode === 'history') {
          exitHistoryBrowse();
          return;
        }
        restoreCurrentDraft();
      }, 1);
      discardBtn = btn(doc, 'ag-sg-btn', '', { 'data-ag-sg-act': 'draft-discard' }, () => {
        const mode = barEl?.getAttribute?.('data-mode') || 'draft';
        if (mode === 'undo' || mode === 'history') {
          clearUndo();
          errorBannerText = '';
          hideBar();
          return;
        }
        discardCurrentDraft();
      }, 1);
      const bar = el(doc, 'div', 'ag-sg-draft-bar', '', { role: 'status', 'data-testid': 'ag-sg-draft-bar', hidden: true }, [
        el(doc, 'div', 'ag-sg-left', '', null, [
          el(doc, 'span', 'ag-sg-draft-dot', '', { 'aria-hidden': 'true' }),
          msgEl,
        ]),
        el(doc, 'div', 'ag-sg-actions', '', null, [restoreBtn, discardBtn]),
      ], 1);

      safeInsert(anchor.parentElement, bar, anchor);
      barEl = bar;
      return barEl;
    }

    function hideBar() {
      if (barEl) barEl.hidden = true;
    }

    function countComposerAttachments(scope) {
      const box = findBarAnchor(scope);
      if (!box || typeof box.querySelectorAll !== 'function') return 0;
      const nodes = box.querySelectorAll(
        '[data-testid*="attachment"],[data-testid*="image-preview"],[data-testid*="media-chip"],[data-attachment-id],img[src^="blob:"],img[src^="data:image/"]'
      );
      let count = 0;
      for (const n of nodes || []) {
        if (!n || n.closest?.('[data-ag-sg-owned="1"],[data-ag-sag-owned="1"]')) continue;
        count += 1;
      }
      return Math.min(99, count);
    }

    function confirmSend(scope, cid, liveText) {
      if (!pendingSend || pendingSend.cid !== cid || pendingSend.editor !== ctxSrc.findComposerEditor(doc, scope)) return false;
      const owner = ctxSrc.conversationOwner(doc, win, scope);
      if (liveText || isInHydrationGrace() || !ctxSrc.sameConversation(pendingSend.owner, owner) ||
          !ctxSrc.hasSentTurn(owner, pendingSend.turns, pendingSend.text, exporter.extractNodeTextWithoutOwned)) return false;
      const sentText = pendingSend.text;
      pendingSend = null;
      markCurrentSent(cid, sentText);
      return true;
    }

    function noteSend(scope, editor) {
      const cid = ctxSrc.detectCascadeId(doc, win, scope);
      const text = readOwnedDraft(scope, cid);
      if (!editor || !text || /^\/(?:compact|clear)(?:\s|$)/i.test(text)) return;
      const owner = ctxSrc.conversationOwner(doc, win, scope);
      if (editor !== findScopedEditor(scope) || coexist?.isComposing?.(editor)) return;
      pendingSend = { cid, editor, text, owner, turns: ctxSrc.userTurns(owner) };
      flushNow(cid);
    }

    function findScopedEditor(scope) {
      const editor = ctxSrc.findComposerEditor(doc, scope);
      return ctxSrc.ownsNode(scope, editor) ? editor : null;
    }

    function readOwnedDraft(scope, cid) {
      const editor = findScopedEditor(scope);
      if (!editor) return null;
      const text = ctxSrc.readComposerDraft(doc, scope);
      const previous = composerDraftOwners.get(editor);
      // The host can publish the new conversation ID before clearing its reused editor.
      if (text && previous && previous.cid !== cid && previous.text === text) return null;
      composerDraftOwners.set(editor, { cid, text });
      return text;
    }

    function flushNow(explicitCid = null) {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      if (destroyed || !enabled) return null;
      const scope = getScope();
      const prevCid = currentCid;
      const cid = ctxSrc.detectCascadeId(doc, win, scope);
      if (explicitCid && explicitCid !== cid) return null;
      currentCid = cid;
      if (prevCid && cid && cid !== prevCid) {
        enterHydrationGrace(prevCid);
      }
      const liveText = readOwnedDraft(scope, cid);
      if (liveText === null) {
        hideBar();
        return null;
      }
      if (!cid) {
        if (isSaveableDraft(liveText) && scope) {
          pendingDraftByScope.set(scope, { text: liveText, attachmentCount: countComposerAttachments(scope) });
        } else if (scope) {
          pendingDraftByScope.delete(scope);
        }
        hideBar();
        return null;
      }
      if (confirmSend(scope, cid, liveText)) return null;

      if (isSaveableDraft(liveText)) {
        clearHydrationTimer();
        cidSwitchedAtMs = 0;
        if (scope) pendingDraftByScope.delete(scope);
        lastLiveDraftByCid.set(cid, liveText);
        dismissedCids.delete(cid);
        const saved = saveDraft(storage, cid, liveText, nowFn(), {
          attachmentCount: countComposerAttachments(scope),
        });
        hideBar();
        return saved;
      }

      return null;
    }

    function scheduleFlush(cidOverride = null) {
      if (destroyed || !enabled) return;
      if (saveTimer) clearTimeout(saveTimer);
      const scope = getScope();
      const capturedCid = cidOverride !== null ? cidOverride : ctxSrc.detectCascadeId(doc, win, scope);
      const capturedText = readOwnedDraft(scope, capturedCid);
      if (capturedText === null) return;
      if (!capturedCid) {
        if (isSaveableDraft(capturedText) && scope) {
          pendingDraftByScope.set(scope, { text: capturedText, attachmentCount: countComposerAttachments(scope) });
        } else if (scope) {
          pendingDraftByScope.delete(scope);
        }
        return;
      }
      if (debounceMs === 0) {
        flushNow(capturedCid);
        return;
      }
      saveTimer = setTimeout(() => {
        saveTimer = null;
        if (destroyed || !enabled) return;
        const activeCid = ctxSrc.detectCascadeId(doc, win, getScope());
        if (capturedCid && activeCid && activeCid !== capturedCid) {
          // Tab switched during debounce: persist captured draft to original cid without clobbering the new tab
          if (isSaveableDraft(capturedText)) {
            saveDraft(storage, capturedCid, capturedText, nowFn(), {
              attachmentCount: countComposerAttachments(scope),
            });
          }
          lastLiveDraftByCid.delete(capturedCid);
          return;
        }
        flushNow(capturedCid);
      }, debounceMs);
      saveTimer?.unref?.();
    }

    const historyCursorByCid = new Map(); // cid -> 0..N-1 browsing index (-1 absent)
    const preBrowseDraftByCid = new Map();
    const historyAppliedByCid = new Map(); // cid -> { editor, text }
    const getHistoryCursor = (cid) => (historyCursorByCid.has(cid) ? historyCursorByCid.get(cid) : -1);
    let suppressHistoryReset = false;

    function resolveHistoryCid(cidOverride = null, scope = getScope()) {
      if (cidOverride !== null && cidOverride !== undefined) return cidOverride;
      const detected = ctxSrc.detectCascadeId(doc, win, scope);
      return detected === '' ? '' : detected || currentCid || '';
    }

    function recordSentPrompt(cid, text) {
      if (!text) return;
      const targetCid = resolveHistoryCid(cid);
      if (!targetCid) return;
      pushSentHistory(storage, targetCid, text, nowFn(), exporter?.redactSecrets);
      historyCursorByCid.delete(targetCid);
      preBrowseDraftByCid.delete(targetCid);
      historyAppliedByCid.delete(targetCid);
    }

    function getSentHistory(cid = null) {
      const targetCid = resolveHistoryCid(cid);
      return targetCid ? loadSentHistory(storage, targetCid, nowFn()) : [];
    }

    function cycleSentHistory(delta) {
      if (destroyed || !enabled) return { ok: false, reason: 'disabled' };
      if (isComposing) return { ok: false, reason: 'composing' };
      const scope = getScope();
      const cid = resolveHistoryCid(null, scope);
      if (!cid) return { ok: false, reason: 'session-unready' };
      const list = loadSentHistory(storage, cid, nowFn());
      if (!list.length) return { ok: false, reason: 'empty-history' };

      const ed = findScopedEditor(scope);
      const liveText = ctxSrc.readComposerDraft(doc, scope);
      let curCursor = getHistoryCursor(cid);
      if (curCursor >= 0) {
        const applied = historyAppliedByCid.get(cid);
        if (!applied || applied.editor !== ed || applied.text !== liveText) {
          historyCursorByCid.delete(cid);
          preBrowseDraftByCid.delete(cid);
          historyAppliedByCid.delete(cid);
          curCursor = -1;
        }
      }
      // Only enter history browsing from empty composer or while already browsing history
      if (curCursor === -1 && liveText.length > 0) {
        return { ok: false, reason: 'composer-occupied' };
      }
      if (curCursor === -1 && delta > 0) {
        return { ok: false, reason: 'not-browsing' };
      }

      if (delta < 0) {
        // Older prompt (Ctrl+ArrowUp)
        const preDraft = curCursor === -1 ? liveText : preBrowseDraftByCid.get(cid) || '';
        const nextIdx = curCursor < 0 ? 0 : Math.min(list.length - 1, curCursor + 1);
        suppressHistoryReset = true;
        try {
          const res = writeIntoComposer(list[nextIdx], { allowOverwrite: true });
          if (res.ok) {
            if (curCursor === -1) preBrowseDraftByCid.set(cid, preDraft);
            historyCursorByCid.set(cid, nextIdx);
            historyAppliedByCid.set(cid, { editor: res.editor || ed, text: list[nextIdx] });
            renderBar();
          }
          return { ok: res.ok, index: nextIdx, total: list.length, text: list[nextIdx] };
        } finally {
          suppressHistoryReset = false;
        }
      }
      // Newer prompt (Ctrl+ArrowDown)
      if (curCursor <= 0) {
        const restoreText = preBrowseDraftByCid.get(cid) || '';
        suppressHistoryReset = true;
        try {
          const res = writeIntoComposer(restoreText, { allowOverwrite: true });
          if (res.ok) {
            historyCursorByCid.delete(cid);
            preBrowseDraftByCid.delete(cid);
            historyAppliedByCid.delete(cid);
            renderBar();
          }
          return { ok: res.ok, index: -1, total: list.length, text: restoreText };
        } finally {
          suppressHistoryReset = false;
        }
      }
      const nextCursor = curCursor - 1;
      suppressHistoryReset = true;
      try {
        const res = writeIntoComposer(list[nextCursor], { allowOverwrite: true });
        if (res.ok) {
          historyCursorByCid.set(cid, nextCursor);
          historyAppliedByCid.set(cid, { editor: res.editor || ed, text: list[nextCursor] });
          renderBar();
        }
        return { ok: res.ok, index: nextCursor, total: list.length, text: list[nextCursor] };
      } finally {
        suppressHistoryReset = false;
      }
    }

    function exitHistoryBrowse() {
      const scope = getScope();
      const cid = resolveHistoryCid(null, scope);
      if (!cid || getHistoryCursor(cid) < 0) return false;
      const restoreText = preBrowseDraftByCid.get(cid) || '';
      suppressHistoryReset = true;
      try {
        const res = writeIntoComposer(restoreText, { allowOverwrite: true });
        if (res.ok) {
          historyCursorByCid.delete(cid);
          preBrowseDraftByCid.delete(cid);
          historyAppliedByCid.delete(cid);
          renderBar();
        }
        return Boolean(res.ok);
      } finally {
        suppressHistoryReset = false;
      }
    }

    function markCurrentSent(cid = null, sentTextOverride = null) {
      const targetCid = cid || currentCid || ctxSrc.detectCascadeId(doc, win, getScope());
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      const sentText =
        typeof sentTextOverride === 'string' && sentTextOverride.trim()
          ? sentTextOverride
          : (targetCid ? lastLiveDraftByCid.get(targetCid) : '') ||
            ctxSrc.readComposerDraft(doc, getScope()) ||
            (targetCid ? loadDraft(storage, targetCid, nowFn())?.text : '') ||
            '';
      if (sentText) recordSentPrompt(targetCid, sentText);
      if (targetCid) {
        clearDraft(storage, targetCid);
        lastLiveDraftByCid.delete(targetCid);
        dismissedCids.delete(targetCid);
      }
      hideBar();
    }

    function bindEditor() {
      const scope = getScope();
      const ed = findScopedEditor(scope);
      if (ed === boundEditor) return;
      if (boundEditorOff) {
        try { boundEditorOff(); } catch {}
        boundEditorOff = null;
        boundEditor = null;
      }
      if (!ed || typeof ed.addEventListener !== 'function') return;
      const onCompStart = () => { isComposing = true; };
      const onCompEnd = () => { isComposing = false; };
      const onInput = () => {
        if (destroyed || !enabled) return;
        const scope = getScope();
        if (findScopedEditor(scope) !== ed) return;
        const prevCid = currentCid;
        const cid = ctxSrc.detectCascadeId(doc, win, scope);
        if (!suppressHistoryReset && cid) {
          historyCursorByCid.delete(cid);
          preBrowseDraftByCid.delete(cid);
          historyAppliedByCid.delete(cid);
        }
        const txt = readOwnedDraft(scope, cid);
        if (txt === null) return;
        currentCid = cid;
        if (prevCid && cid && cid !== prevCid) enterHydrationGrace(prevCid);
        if (txt && pendingSend?.text !== txt) pendingSend = null;
        if (txt) {
          clearHydrationTimer();
          cidSwitchedAtMs = 0;
          hideBar();
        }
        scheduleFlush(cid);
      };
      const onKeyDown = (ev) => {
        if (destroyed || !enabled || !ev) return;
        if (ev.isComposing || isComposing) return;
        if (ev.key === 'Escape' && !ev.defaultPrevented) {
          const scope = getScope();
          const cid = resolveHistoryCid(null, scope);
          if (cid && getHistoryCursor(cid) >= 0 && exitHistoryBrowse()) {
            ev.preventDefault?.();
            ev.stopPropagation?.();
            return;
          }
        }
        if (ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.shiftKey && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) {
          const res = cycleSentHistory(ev.key === 'ArrowUp' ? -1 : 1);
          if (res.ok) {
            ev.preventDefault?.();
            ev.stopPropagation?.();
          }
          return;
        }
        if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
          if (!ev.defaultPrevented) noteSend(getScope(), ed);
        }
      };
      ed.addEventListener('compositionstart', onCompStart);
      ed.addEventListener('compositionend', onCompEnd);
      ed.addEventListener('input', onInput);
      ed.addEventListener('keydown', onKeyDown);
      boundEditor = ed;
      isComposing = false;
      boundEditorOff = () => {
        isComposing = false;
        ed.removeEventListener?.('compositionstart', onCompStart);
        ed.removeEventListener?.('compositionend', onCompEnd);
        ed.removeEventListener?.('input', onInput);
        ed.removeEventListener?.('keydown', onKeyDown);
      };
    }

    function renderBar() {
      if (destroyed || !enabled) {
        hideBar();
        return;
      }
      const scope = getScope();
      const prevCid = currentCid;
      const cid = ctxSrc.detectCascadeId(doc, win, scope);
      currentCid = cid;
      if (prevCid && cid && cid !== prevCid) {
        enterHydrationGrace(prevCid);
        clearUndo();
        errorBannerText = '';
      }
      if (!cid || isInHydrationGrace()) {
        hideBar();
        return;
      }
      const strings = S();
      const histCursor = getHistoryCursor(cid);
      if (histCursor >= 0) {
        const list = loadSentHistory(storage, cid, nowFn());
        if (list.length > 0) {
          const bar = ensureBar();
          if (bar) {
            bar.setAttribute?.('data-mode', 'history');
            const zh = /^zh/i.test(getLang());
            msgEl.textContent = i18n?.formatTemplate && strings.draftHistoryStatus
              ? i18n.formatTemplate(strings.draftHistoryStatus, { n: histCursor + 1, total: list.length })
              : zh
                ? `发送历史 ${histCursor + 1}/${list.length} · 敏感信息已脱敏 · Esc 返回原草稿`
                : `History ${histCursor + 1}/${list.length} · secrets redacted · Esc to return`;
            restoreBtn.textContent = strings.draftHistoryExitBtn || (zh ? '返回原草稿' : 'Return');
            discardBtn.textContent = strings.btnDismiss || (zh ? '关闭' : 'Close');
            bar.hidden = false;
            return;
          }
        }
      }
      const liveText = ctxSrc.readComposerDraft(doc, scope);
      if (liveText.length > 0) {
        hideBar();
        return;
      }
      if (errorBannerText) {
        const bar = ensureBar();
        if (bar) {
          bar.setAttribute?.('data-mode', 'draft');
          msgEl.textContent = errorBannerText;
          restoreBtn.textContent = strings.draftRestoreBtn;
          discardBtn.textContent = strings.draftDiscardBtn;
          bar.hidden = false;
          return;
        }
      }
      if (discardedUndo && discardedUndo.cid === cid) {
        const bar = ensureBar();
        if (bar) {
          const zh = /^zh/i.test(getLang());
          bar.setAttribute?.('data-mode', 'undo');
          msgEl.textContent = strings.draftDiscardedUndoMsg || (zh ? '已删除本地保存的草稿' : 'Saved draft removed');
          restoreBtn.textContent = strings.draftUndoBtn || (zh ? '撤销删除' : 'Undo');
          discardBtn.textContent = strings.btnDismiss || (zh ? '关闭' : 'Close');
          bar.hidden = false;
          return;
        }
      }
      if (dismissedCids.has(cid)) {
        hideBar();
        return;
      }
      const saved = loadDraft(storage, cid, nowFn());
      if (!saved) {
        hideBar();
        return;
      }
      const bar = ensureBar();
      if (!bar) return;
      bar.setAttribute?.('data-mode', 'draft');
      const safeRaw = (exporter ? exporter.redactSecrets(saved.text) : saved.text).replace(/\s+/g, ' ').trim();
      const preview = safeRaw.length > 48 ? `${safeRaw.slice(0, 48)}…` : safeRaw;
      const baseMsg = i18n?.formatTemplate
        ? i18n.formatTemplate(strings.draftFoundMsg, { chars: saved.charCount, preview })
        : `Draft (${saved.charCount}): ${preview}`;
      const zh = /^zh/i.test(getLang());
      const truncHint = saved.truncated
        ? (strings.draftTruncatedHint || (zh ? '（超长已截断至 16000 字）' : ' (clipped to 16k chars)'))
        : '';
      const attHint =
        saved.attachmentCount > 0
          ? zh
            ? `（另含 ${saved.attachmentCount} 个附件需重新粘贴）`
            : ` (+${saved.attachmentCount} attachment(s) — re-attach manually)`
          : '';
      msgEl.textContent = baseMsg + truncHint + attHint;
      restoreBtn.textContent = strings.draftRestoreBtn;
      discardBtn.textContent = strings.draftDiscardBtn;
      bar.hidden = false;
    }

    function undoDiscardDraft() {
      if (!discardedUndo?.draft || !discardedUndo.cid) return false;
      const { cid, draft } = discardedUndo;
      const res = saveDraft(storage, cid, draft.text, nowFn(), { attachmentCount: draft.attachmentCount });
      if (!res) {
        errorBannerText = S().draftDeleteErr || (/^zh/i.test(getLang()) ? '恢复失败：本地存储不可用' : 'Restore failed: storage unavailable');
        clearUndo();
        renderBar();
        return false;
      }
      clearUndo();
      errorBannerText = '';
      dismissedCids.delete(cid);
      renderBar();
      return true;
    }

    function restoreCurrentDraft() {
      if (destroyed || !enabled) return { ok: false, reason: 'disabled' };
      const scope = getScope();
      const cid = ctxSrc.detectCascadeId(doc, win, scope);
      if (!cid) {
        hideBar();
        return { ok: false, reason: 'session-unready' };
      }
      const saved = loadDraft(storage, cid, nowFn());
      if (!saved) {
        hideBar();
        return { ok: false, reason: 'no-draft' };
      }
      const res = writeIntoComposer(saved.text);
      if (res.ok) {
        lastLiveDraftByCid.set(cid, saved.text);
        hideBar();
        if (typeof options.onDraftRestored === 'function') {
          try { options.onDraftRestored(saved); } catch {}
        }
        return { ok: true, draft: saved };
      }
      return res;
    }

    function discardCurrentDraft() {
      const scope = getScope();
      const cid = ctxSrc.detectCascadeId(doc, win, scope);
      if (!cid) {
        if (scope) pendingDraftByScope.delete(scope);
        hideBar();
        return;
      }
      const existing = loadDraft(storage, cid, nowFn());
      if (!clearDraft(storage, cid)) {
        errorBannerText = S().draftDeleteErr || (/^zh/i.test(getLang()) ? '删除失败：本地存储不可用' : 'Delete failed: storage unavailable');
        renderBar();
        return;
      }
      errorBannerText = '';
      lastLiveDraftByCid.delete(cid);
      dismissedCids.add(cid);
      if (existing) {
        clearUndo();
        discardedUndo = { cid, draft: existing };
        undoTimer = setTimeout(() => {
          undoTimer = null;
          discardedUndo = null;
          if (!destroyed) renderBar();
        }, 5000);
        undoTimer?.unref?.();
        renderBar();
      } else {
        hideBar();
      }
      if (typeof options.onDraftDiscarded === 'function') {
        try { options.onDraftDiscarded({ cascadeId: cid }); } catch {}
      }
    }

    function sync() {
      if (destroyed) return;
      if (!enabled) {
        hideBar();
        return;
      }
      bindEditor();
      const scope = getScope();
      const cid = ctxSrc.detectCascadeId(doc, win, scope);
      const prevCid = currentCid;
      currentCid = cid;
      if (prevCid && cid && cid !== prevCid) {
        enterHydrationGrace(prevCid);
      }
      const liveText = readOwnedDraft(scope, cid);
      if (liveText === null) {
        hideBar();
        return null;
      }
      if (!cid) {
        if (isSaveableDraft(liveText) && scope) {
          pendingDraftByScope.set(scope, { text: liveText, attachmentCount: countComposerAttachments(scope) });
        } else if (scope) {
          pendingDraftByScope.delete(scope);
        }
        hideBar();
        return null;
      }
      if (cid !== prevCid) pendingSend = null;
      confirmSend(scope, cid, liveText);

      if (isSaveableDraft(liveText)) {
        clearHydrationTimer();
        cidSwitchedAtMs = 0;
        if (scope) pendingDraftByScope.delete(scope);
        lastLiveDraftByCid.set(cid, liveText);
        saveDraft(storage, cid, liveText, nowFn(), {
          attachmentCount: countComposerAttachments(scope),
        });
      } else if (scope && !liveText) {
        const pend = pendingDraftByScope.get(scope);
        if (pend && isSaveableDraft(pend.text) && !loadDraft(storage, cid, nowFn())) {
          saveDraft(storage, cid, pend.text, nowFn(), { attachmentCount: pend.attachmentCount });
        }
        pendingDraftByScope.delete(scope);
      }
      renderBar();
    }

    const addL = (target, ev, fn, cap = false) => {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener(ev, fn, cap);
      listeners.push(() => target.removeEventListener?.(ev, fn, cap));
    };

    const onPaneFocus = (ev) => {
      if (destroyed || !enabled || !ev?.target || !ctxSrc.findPaneRootForNode) return;
      const rootPane = ctxSrc.findPaneRootForNode(ev.target, doc);
      if (rootPane && rootPane !== activePaneEl) {
        flushNow();
        pendingSend = null;
        activePaneEl = rootPane;
        sync();
      }
    };
    const onSendClick = (ev) => {
      if (destroyed || !enabled || !ev?.target) return;
      if (ctxSrc?.isSidebarOrAuxiliaryNode?.(ev.target)) return;
      const btn = ev.target.closest?.(
        '[data-testid="input-send-button"], [data-testid="send-button"], button[type="submit"]'
      );
      const scope = getScope();
      const box = findBarAnchor(scope);
      if (ev.defaultPrevented || !btn || btn.disabled || btn.getAttribute?.('aria-disabled') === 'true' || !box?.contains?.(btn)) return;
      noteSend(scope, ctxSrc.findComposerEditor(doc, scope));
    };

    addL(doc, 'pointerdown', onPaneFocus, true);
    addL(doc, 'focusin', onPaneFocus, true);
    addL(doc, 'click', onSendClick, true);
    addL(win, 'blur', () => { flushNow(); });
    addL(win, 'beforeunload', () => { flushNow(); });
    addL(doc, 'visibilitychange', () => {
      if (doc?.hidden) flushNow();
      else sync();
    });

    function setEnabled(v) {
      if (destroyed) return;
      const next = Boolean(v);
      if (!next && enabled) {
        flushNow();
      }
      enabled = next;
      if (!enabled) {
        pendingSend = null;
        clearUndo();
        errorBannerText = '';
        if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
        clearHydrationTimer();
        cidSwitchedAtMs = 0;
        safeRemove(barEl);
        coexist?.releaseCoreStyle?.(styleState);
        barEl = msgEl = restoreBtn = discardBtn = null;
      } else {
        sync();
      }
    }

    function destroy() {
      if (destroyed) return;
      if (enabled) flushNow();
      destroyed = true;
      clearUndo();
      errorBannerText = '';
      if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
      clearHydrationTimer();
      cidSwitchedAtMs = 0;
      if (boundEditorOff) { try { boundEditorOff(); } catch {} boundEditorOff = null; boundEditor = null; }
      while (listeners.length) {
        try { listeners.pop()(); } catch {}
      }
      safeRemove(barEl);
      coexist?.releaseCoreStyle?.(styleState);
      barEl = msgEl = restoreBtn = discardBtn = null;
      activePaneEl = null;
      lastLiveDraftByCid.clear();
      dismissedCids.clear();
      historyCursorByCid.clear();
      preBrowseDraftByCid.clear();
    }

    pruneExpiredDrafts(storage, nowFn());
    if (enabled) sync();

    return {
      sync,
      flushNow,
      markCurrentSent,
      restoreCurrentDraft,
      discardCurrentDraft,
      getSentHistory,
      cycleSentHistory,
      setEnabled,
      listSavedDrafts: () => listSavedDrafts(storage, nowFn()),
      getDebugState: () => ({
        enabled,
        destroyed,
        cascadeId: currentCid,
        barVisible: Boolean(barEl && !barEl.hidden && barEl.getAttribute?.('data-mode') !== 'history' && barEl.getAttribute?.('data-mode') !== 'undo'),
        undoAvailable: Boolean(discardedUndo),
        savedDraftCount: listSavedDrafts(storage, nowFn()).length,
        sentHistoryCount: loadSentHistory(storage, currentCid, nowFn()).length,
        historyCursor: getHistoryCursor(currentCid),
      }),
      destroy,
    };
  }

  return {
    DRAFT_STORAGE_PREFIX,
    HISTORY_STORAGE_PREFIX,
    DRAFT_TTL_MS,
    MAX_DRAFT_CHARS,
    MAX_HISTORY_ITEMS,
    isSaveableDraft,
    loadDraft,
    saveDraft,
    clearDraft,
    loadSentHistory,
    pushSentHistory,
    listSavedDrafts,
    pruneExpiredDrafts,
    createDraftGuardController,
  };
});
