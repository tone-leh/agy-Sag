// agy-Sag — Prompt Queue Controller (UMD, zero runtime deps)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSagPromptQueue = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function (globalRoot) {
  'use strict';

  const STORAGE_PREFIX = 'agSag.promptQueue.v1:';
  const MAX_QUEUE_ITEMS = 20;
  const MAX_ITEM_CHARS = 4000;
  const STYLE_ID = 'ag-sag-queue-css';

  const QUEUE_CSS = `
.ag-sag-queue-bar{
  position:relative;
  box-sizing:border-box;
  width:100%;
  margin:0 0 8px 0;
  padding:6px 10px;
  border-radius:var(--sag-radius-btn,8px);
  border:1px solid var(--border,rgba(148,163,184,.24));
  background:color-mix(in srgb,var(--popover,var(--card,#ffffff)) 94%,transparent);
  color:var(--foreground,#0f172a);
  font:12px/16px var(--sag-font-sans,system-ui,sans-serif);
  z-index:28;
}
.ag-sag-queue-bar[hidden]{display:none!important;}
.ag-sag-queue-bar[data-state="collapsed"]{
  display:flex;
  align-items:center;
  justify-content:flex-end;
  padding:2px 0;
  border:0;
  background:transparent;
}
.ag-sag-queue-trigger{
  appearance:none;
  border:1px solid var(--border,rgba(148,163,184,.28));
  background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.12)) 72%,transparent);
  color:var(--muted-foreground,var(--foreground,#475569));
  border-radius:999px;
  padding:2px 9px;
  font:500 12px/16px var(--sag-font-sans,system-ui,sans-serif);
  cursor:pointer;
}
.ag-sag-queue-trigger[hidden]{display:none!important;}
.ag-sag-queue-panel[hidden]{display:none!important;}
.ag-sag-queue-head{
  display:flex;
  align-items:center;
  justify-content:space-between;
  flex-wrap:wrap;
  gap:4px 8px;
  min-width:0;
  margin-bottom:6px;
}
.ag-sag-queue-title{
  display:flex;
  align-items:center;
  flex-wrap:wrap;
  gap:4px 6px;
  font-weight:600;
  flex:1 1 150px;
  min-width:0;
}
.ag-sag-queue-status{
  font-size:11px;
  font-weight:500;
  color:var(--muted-foreground,#64748b);
  white-space:nowrap;
  max-width:100%;
  overflow:hidden;
  text-overflow:ellipsis;
}
.ag-sag-queue-actions{
  display:flex;
  align-items:center;
  flex-wrap:wrap;
  gap:4px;
  max-width:100%;
  min-width:0;
  flex:0 1 auto;
}
.ag-sag-queue-btn{
  appearance:none;
  border:1px solid var(--border,rgba(148,163,184,.28));
  background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.14)) 75%,transparent);
  color:var(--foreground,#0f172a);
  border-radius:var(--sag-radius-btn,8px);
  padding:2px 7px;
  font:500 12px/16px var(--sag-font-sans,system-ui,sans-serif);
  white-space:nowrap;
  flex:0 0 auto;
  cursor:pointer;
}
.ag-sag-queue-btn:disabled{opacity:.45;cursor:not-allowed;}
.ag-sag-queue-list{
  display:flex;
  flex-direction:column;
  gap:4px;
  margin:0 0 6px 0;
  padding:0 2px 0 0;
  list-style:none;
  max-height:168px;
  overflow-y:auto;
  scrollbar-width:thin;
  scrollbar-color:var(--sag-scroll-thumb,rgba(148,163,184,.36)) transparent;
}
.ag-sag-queue-list::-webkit-scrollbar{width:6px;height:6px;}
.ag-sag-queue-list::-webkit-scrollbar-thumb{background:var(--sag-scroll-thumb,rgba(148,163,184,.36));border-radius:999px;}
.ag-sag-queue-list[hidden]{display:none!important;}
.ag-sag-queue-item{
  position:relative;
  display:flex;
  align-items:center;
  flex-wrap:wrap;
  gap:4px 6px;
  min-width:0;
  padding:4px 6px;
  border-radius:var(--sag-radius-btn,8px);
  background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.12)) 65%,transparent);
}
.ag-sag-queue-idx{
  flex:0 0 auto;
  font-variant-numeric:tabular-nums;
  font-weight:600;
  color:var(--muted-foreground,#64748b);
}
.ag-sag-queue-preview{
  flex:1 1 130px;
  min-width:0;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}
.ag-sag-queue-item-acts{
  position:relative;
  display:flex;
  align-items:center;
  flex-wrap:wrap;
  gap:3px;
  margin-left:auto;
  max-width:100%;
  min-width:0;
  flex:0 1 auto;
}
.ag-sag-queue-more-menu{
  display:inline-flex;
  align-items:center;
  flex-wrap:wrap;
  gap:3px;
  padding:2px 4px;
  border-radius:var(--sag-radius-btn,8px);
  border:1px solid var(--border,rgba(148,163,184,.26));
  background:color-mix(in srgb,var(--popover,var(--card,#0f172a)) 95%,transparent);
}
.ag-sag-queue-more-menu[hidden]{display:none!important;}
.ag-sag-queue-notice,.ag-sag-queue-edit-err{
  display:flex;
  align-items:center;
  justify-content:space-between;
  flex-wrap:wrap;
  gap:6px;
  margin:0 0 6px 0;
  padding:4px 8px;
  border-radius:var(--sag-radius-btn,8px);
  font-size:11px;
  border:1px solid var(--border,rgba(148,163,184,.24));
  background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.14)) 70%,transparent);
}
.ag-sag-queue-notice[hidden],.ag-sag-queue-edit-err[hidden]{display:none!important;}
.ag-sag-queue-edit-err{
  width:100%;
  margin:3px 0 0 0;
  color:var(--sag-danger,#f87171);
  border-color:color-mix(in srgb,var(--sag-danger,#f87171) 45%,transparent);
}
.ag-sag-queue-composer{
  display:flex;
  align-items:center;
  gap:6px;
}
.ag-sag-queue-input{
  flex:1 1 auto;
  min-width:0;
  box-sizing:border-box;
  border:1px solid var(--border,rgba(148,163,184,.32));
  border-radius:var(--sag-radius-btn,8px);
  background:var(--background,transparent);
  color:var(--foreground,#0f172a);
  padding:4px 8px;
  font:12px/1.35 inherit;
}
`;

  function resolveDep(globalKey, relPath) {
    if (globalRoot && globalRoot[globalKey]) return globalRoot[globalKey];
    if (typeof require === 'function') {
      try { return require(relPath); } catch {}
    }
    return null;
  }

  function normalizeQueueText(text) {
    const cleaned = String(text ?? '').replace(/\u200B/g, '').trim();
    if (!cleaned) return '';
    return cleaned.length > MAX_ITEM_CHARS ? cleaned.slice(0, MAX_ITEM_CHARS) : cleaned;
  }

  function sanitizeQueueItem(raw, fallbackNow, idx) {
    if (!raw || typeof raw !== 'object') return null;
    const text = normalizeQueueText(raw.text);
    if (!text) return null;
    const id = typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : `q-${fallbackNow}-${idx}`;
    const createdAt = Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : fallbackNow;
    return { id, text, createdAt };
  }

  function loadQueue(storage, cascadeId, nowTs = Date.now()) {
    if (!storage || !cascadeId) return [];
    try {
      const raw = storage.getItem(STORAGE_PREFIX + cascadeId);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.items) ? parsed.items : [];
      const out = [];
      const seenIds = new Set();
      for (let i = 0; i < list.length && out.length < MAX_QUEUE_ITEMS; i++) {
        const item = sanitizeQueueItem(list[i], nowTs, i);
        if (!item) continue;
        if (seenIds.has(item.id)) item.id = `${item.id}-${i}`;
        seenIds.add(item.id);
        out.push(item);
      }
      return out;
    } catch {
      return [];
    }
  }

  function saveQueue(storage, cascadeId, items) {
    if (!storage || !cascadeId) return false;
    try {
      const normalized = [];
      const src = Array.isArray(items) ? items : [];
      for (let i = 0; i < src.length && normalized.length < MAX_QUEUE_ITEMS; i++) {
        const item = sanitizeQueueItem(src[i], Date.now(), i);
        if (item) normalized.push(item);
      }
      if (normalized.length === 0) {
        storage.removeItem?.(STORAGE_PREFIX + cascadeId);
      } else {
        storage.setItem(STORAGE_PREFIX + cascadeId, JSON.stringify(normalized));
      }
      return true;
    } catch {
      return false;
    }
  }

  function clearQueue(storage, cascadeId) {
    if (!storage || !cascadeId) return false;
    try {
      storage.removeItem?.(STORAGE_PREFIX + cascadeId);
      return true;
    } catch {
      return false;
    }
  }

  function cloneItems(items) {
    return items.map((it) => ({ id: it.id, text: it.text, createdAt: it.createdAt }));
  }

  function isElementVisible(el, win) {
    if (!el || el.isConnected === false) return false;
    let cur = el;
    while (cur) {
      if (cur.hidden === true || cur.hasAttribute?.('hidden')) return false;
      if (cur.getAttribute?.('aria-hidden') === 'true') return false;
      if (cur.style) {
        const display = String(cur.style.display || '').trim().toLowerCase();
        const visibility = String(cur.style.visibility || '').trim().toLowerCase();
        const opacity = String(cur.style.opacity ?? '').trim();
        if (display === 'none' || visibility === 'hidden' || opacity === '0') {
          return false;
        }
      }
      if (typeof win?.getComputedStyle === 'function') {
        try {
          const cs = win.getComputedStyle(cur);
          if (cs) {
            const display = String(cs.display || '').trim().toLowerCase();
            const visibility = String(cs.visibility || '').trim().toLowerCase();
            const opacity = String(cs.opacity ?? '').trim();
            if (display === 'none' || visibility === 'hidden' || opacity === '0') {
              return false;
            }
          }
        } catch {}
      }
      cur = cur.parentElement;
    }
    return true;
  }

  function safeQueryAll(root, selector) {
    if (!root || typeof root.querySelectorAll !== 'function') return [];
    try {
      return Array.from(root.querySelectorAll(selector) || []);
    } catch {
      return [];
    }
  }
  function getUiStrings(lang, i18nMod) {
    const i = i18nMod || resolveDep('__agSgI18n', './i18n.js');
    return i?.getQueueStrings?.(lang) || {
      addTrigger: '+ Queue', title: 'Prompt queue', pause: 'Pause', resume: 'Resume', clear: 'Clear', collapse: 'Hide',
      add: 'Add', placeholder: 'Type a prompt and press Enter', moveUp: 'Up', moveDown: 'Down', moveTop: 'Top',
      edit: 'Edit', save: 'Save', cancel: 'Cancel', remove: 'Remove', statusPaused: 'Paused', statusStreaming: 'Waiting for the reply',
      statusDraft: 'Draft in the composer', statusApproval: 'Waiting for approval', statusSpecLock: 'Waiting for the workspace lock',
      statusNativeQueue: 'Waiting for the app’s queue', statusSubmitUnconfirmed: 'Waiting for send confirmation', statusReady: 'Sends when idle',
    };
  }

  function createPromptQueueController(options = {}) {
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
      resolveActivePaneScope: (d) => d,
      findMainComposerBox: () => null,
      ownsNode: (s, n) => Boolean(n && (!s || s === doc || s.contains?.(n))),
      readComposerDraft: () => '',
      conversationOwner: (_d, _w, s) => {
        const sc = s || doc;
        const cv =
          sc?.getAttribute?.('data-testid') === 'conversation-view'
            ? sc
            : sc?.querySelector?.('[data-testid="conversation-view"]') || null;
        return { cid: detectCascadeId(), view: cv, scope: sc };
      },
      sameConversation: (a, b) => Boolean(a && b && a.scope === b.scope && a.view === b.view && a.cid === b.cid),
      userTurns: (owner) =>
        new Set(owner?.view?.querySelectorAll?.('[data-testid="user-message-bubble"]') || []),
      hasSentTurn: (owner, prevTurns, expectedText, extractFn) => {
        if (!owner?.view) return false;
        const normalize = (value) => String(value || '').replace(/\s+/g, ' ').trim();
        const expected = normalize(expectedText);
        if (!expected) return false;
        const prevSet = prevTurns instanceof Set ? prevTurns : new Set(prevTurns || []);
        const getText = typeof extractFn === 'function' ? extractFn : (node) => node?.textContent;
        const curTurns = owner.view.querySelectorAll?.('[data-testid="user-message-bubble"]') || [];
        for (const turn of curTurns) {
          if (prevSet.has(turn)) continue;
          if (normalize(getText(turn)) === expected) return true;
        }
        return false;
      },
      isSidebarOrAuxiliaryNode: () => false,
      ...rawCtx,
    };
    const exporter = options.exporter || resolveDep('__agSgPrecompactExport', './precompact-export.js');
    const extractTurnText =
      typeof exporter?.extractNodeTextWithoutOwned === 'function'
        ? exporter.extractNodeTextWithoutOwned
        : (node) => String(node?.textContent || '');
    const i18n = options.i18n || resolveDep('__agSgI18n', './i18n.js');
    const nowFn = typeof options.now === 'function' ? options.now : () => Date.now();
    const dispatchDelayMs = Math.max(0, Number(options.dispatchDelayMs ?? 1200));
    const observeThrottleMs = Math.max(0, Number(options.observeThrottleMs ?? (dispatchDelayMs === 0 ? 40 : 150)));
    const autoObserve = options.autoObserve !== undefined ? Boolean(options.autoObserve) : true;
    const SEND_NOW_TEXT_RE = /^\s*(?:send\s+now|立即发送|立即傳送|今すぐ送信|지금\s*보내기|enviar\s+ahora|envoyer\s+maintenant|jetzt\s+senden|отправить\s+сейчас|enviar\s+agora)\s*$/i;
    const isOwnedNode = (el) => Boolean(coexist?.isOwnedNode?.(el, 'ag-sag-queue-bar'));
    const safeInsert = (p, n, r) => (coexist?.safeInsertBefore ? coexist.safeInsertBefore(p, n, r) : Boolean(p && n && (p.insertBefore(n, r?.parentNode === p ? r : null), 1)));
    const safeRemove = (n) => (coexist?.safeRemoveNode ? coexist.safeRemoveNode(n) : Boolean(n && (n.remove ? n.remove() : n.parentNode?.removeChild?.(n), 1)));
    const isSidebarAux = (el) => Boolean(ctxSrc?.isSidebarOrAuxiliaryNode?.(el));
    const isSendNowBtn = (el) => {
      if (!el) return false;
      const tid = String(el.getAttribute?.('data-testid') || '').toLowerCase();
      if (tid.includes('send-now') || tid.includes('native-queue')) return true;
      const lbl = String(el.textContent || '');
      if (SEND_NOW_TEXT_RE.test(lbl)) return true;
      const aria = String(el.getAttribute?.('aria-label') || '');
      if (SEND_NOW_TEXT_RE.test(aria)) return true;
      return false;
    };

    let enabled = options.enabled !== undefined ? Boolean(options.enabled) : true;
    let paused = Boolean(options.paused);
    let panelOpen = false;
    let userCollapsed = false;
    let destroyed = false;
    let currentCid = '';
    let currentScope = null;
    const pendingSends = new Map();
    let items = [];
    let seq = 0;
    let lastSkipReason = null;
    let lastSkipDetail = null;
    let dispatchedCount = 0;
    let editingItemId = null;
    let editingDraftText = '';
    let editErrorMsg = '';
    let isEditComposing = false;
    let openMoreId = null;
    let removedUndo = null;
    let undoTimer = null;
    let feedbackMsg = '';
    let feedbackTimer = null;
    let inputRenderedCid = '';
    let inputRenderedScope = null;
    const retryArmedByCid = new Map();
    const pendingDraftByScope = new WeakMap();
    let lastDispatchedItem = null;
    let dispatchTimer = null;
    let observeTimer = null;
    let observer = null;
    let domBusUnsub = null;
    let htmlBusUnsub = null;
    let barEl = null;
    let triggerBtn = null;
    let panelEl = null;
    let titleTextEl = null;
    let statusEl = null;
    let noticeEl = null;
    let pauseBtn = null;
    let clearBtn = null;
    let collapseBtn = null;
    let listEl = null;
    let inputEl = null;
    let addBtn = null;
    let retryUnlockBtn = null;
    let focusComposerBtn = null;

    const clearFeedback = () => {
      if (feedbackTimer) { clearTimeout(feedbackTimer); feedbackTimer = null; }
      feedbackMsg = '';
    };
    const persistOrMem = (list = items) => (!storage || typeof storage.setItem !== 'function' ? true : saveQueue(storage, currentCid, list));
    const clearOrMem = () => (!storage || typeof storage.removeItem !== 'function' ? true : clearQueue(storage, currentCid));
    const showFeedback = (msg, ttlMs = 3600) => {
      clearFeedback();
      feedbackMsg = String(msg || '');
      if (feedbackMsg) {
        feedbackTimer = setTimeout(() => {
          feedbackTimer = null;
          feedbackMsg = '';
          if (!destroyed) renderBar();
        }, ttlMs);
        feedbackTimer?.unref?.();
      }
    };
    const clearRemoveUndo = () => {
      if (undoTimer) { clearTimeout(undoTimer); undoTimer = null; }
      removedUndo = null;
    };
    const composerDraftByCid = new Map();
    const styleState = { releaseStyle: null, createdStyleEl: null };
    const queueStyleSpec = { STYLE_ID, CORE_CSS: QUEUE_CSS };
    const ownedNodes = new Set();
    const listeners = [];

    function markOwned(el) {
      if (!el || typeof el.setAttribute !== 'function') return el;
      if (coexist && typeof coexist.markOwnedNoTranslate === 'function') {
        coexist.markOwnedNoTranslate(el);
      } else {
        el.setAttribute('data-ag-sg-owned', '1');
        el.setAttribute('data-ag-no-i18n', '1');
        el.setAttribute('translate', 'no');
        el.setAttribute('data-no-translate', 'true');
      }
      el.setAttribute('data-ag-sag-owned', '1');
      ownedNodes.add(el);
      return el;
    }

    function detectLang() {
      if (typeof options.getLang === 'function') {
        try { return String(options.getLang() || 'en'); } catch {}
      }
      const attrLang =
        doc?.documentElement?.getAttribute?.('data-ag-sag-lang') ||
        doc?.documentElement?.getAttribute?.('data-ag-cs-lang') ||
        doc?.documentElement?.getAttribute?.('lang');
      if (attrLang) return attrLang;
      return String(win?.navigator?.language || 'en');
    }

    function getScope() {
      if (!doc) return null;
      return ctxSrc?.resolveActivePaneScope ? ctxSrc.resolveActivePaneScope(doc) : doc;
    }

    function detectCascadeId() {
      if (typeof options.getCascadeId === 'function') {
        try {
          const custom = String(options.getCascadeId() || '').trim();
          if (custom) return custom;
        } catch {}
      }
      const scope = getScope();
      const paneCount = doc?.querySelectorAll?.('[data-testid="conversation-view"]')?.length || 0;
      if (ctxSrc && typeof ctxSrc.detectCascadeId === 'function') {
        const detected = ctxSrc.detectCascadeId(doc, win, scope);
        if (detected === '') return '';
        if (detected && detected !== 'default-session') return detected;
      }
      if (paneCount > 1) return '';
      const cv = scope?.querySelector?.('[data-testid="conversation-view"]') || doc?.querySelector?.('[data-testid="conversation-view"]');
      const directCid = cv?.getAttribute?.('data-cascade-id') || doc?.querySelector?.('[data-cascade-id]')?.getAttribute?.('data-cascade-id') || '';
      if (directCid.trim()) return directCid.trim();
      const pathname = String(win?.location?.pathname || '');
      const m = pathname.match(/\/c\/([^/?#]+)/i);
      if (m && m[1]) return m[1];
      return 'default-session';
    }

    function emitQueueChange() {
      if (typeof options.onQueueChange === 'function') {
        try {
          options.onQueueChange({
            cascadeId: currentCid,
            items: cloneItems(items),
            paused,
            enabled,
          });
        } catch {}
      }
    }

    function clearDispatchTimer() {
      if (dispatchTimer) {
        clearTimeout(dispatchTimer);
        dispatchTimer = null;
      }
    }

    function clearObserveTimer() {
      if (observeTimer) {
        clearTimeout(observeTimer);
        observeTimer = null;
      }
    }

    function findComposerBox(scope = getScope()) {
      if (!doc) return null;
      if (typeof ctxSrc?.findMainComposerBox === 'function') {
        const mainBox = ctxSrc.findMainComposerBox(doc, scope);
        if (mainBox && !isOwnedNode(mainBox)) return mainBox;
      }
      const pools = scope && scope !== doc ? [scope, doc] : [doc];
      for (const pool of pools) {
        const hit = safeQueryAll(pool, '[data-testid="agent-input-box"], .surface-composer-card').find(
          (el) => el && !isOwnedNode(el) && !isSidebarAux(el)
        );
        if (hit) return hit;
      }
      return null;
    }

    function findComposerEditor(scope = getScope()) {
      if (!doc) return null;
      const box = findComposerBox(scope);
      const sel = '[data-lexical-editor="true"], [contenteditable="true"], textarea';
      const pools = [box, scope && scope !== doc ? scope : doc].filter(Boolean);
      for (const pool of pools) {
        const found = safeQueryAll(pool, sel).find((el) => el && !isOwnedNode(el) && !isSidebarAux(el));
        if (found) return found;
      }
      return null;
    }

    function readEditorValue(ed) {
      if (!ed) return '';
      const tag = String(ed.tagName || '').toUpperCase();
      const raw = tag === 'TEXTAREA' || tag === 'INPUT' ? ed.value : ed.textContent;
      return String(raw || '').replace(/\u200B/g, '').trim();
    }

    function readComposerText(scope = getScope()) {
      return readEditorValue(findComposerEditor(scope));
    }

    function checkStreaming(scope = getScope()) {
      if (typeof options.isStreaming === 'function') {
        try {
          if (options.isStreaming({ cascadeId: currentCid, doc, scope })) return true;
        } catch {}
      }
      if (!doc) return false;
      const sel = '[data-testid="stop-button"], [data-testid="input-cancel-button"]';
      const nodes = [...safeQueryAll(scope, sel), ...safeQueryAll(doc, sel)];
      for (const n of nodes) {
        if (!n || isOwnedNode(n) || isSidebarAux(n)) continue;
        if (isElementVisible(n, win)) return true;
      }
      return false;
    }

    function checkBlockingApproval(scope = getScope()) {
      if (typeof options.hasBlockingApproval === 'function') {
        try {
          if (options.hasBlockingApproval({ cascadeId: currentCid, doc, scope })) return true;
        } catch {}
      }
      if (!doc) return false;
      const seen = new Set();
      const candidates = [];
      const pushList = (list) => {
        for (const el of list) {
          if (!el || seen.has(el) || isOwnedNode(el)) continue;
          seen.add(el);
          candidates.push(el);
        }
      };
      const approvalSel = '.approval-card, [data-testid*="approval"], [data-testid*="permission"], [role="alertdialog"]';
      let selectorSupported = true;
      for (const root of scope && scope !== doc ? [scope, doc] : [doc]) {
        if (!root || typeof root.querySelectorAll !== 'function') continue;
        try {
          pushList(Array.from(root.querySelectorAll(approvalSel) || []));
        } catch {
          selectorSupported = false;
        }
      }
      // Fallback only when selector throws on a minimal DOM mock lacking [attr*="val"]
      if (!selectorSupported) {
        for (const el of safeQueryAll(doc, '[data-testid]')) {
          if (!el || seen.has(el) || isOwnedNode(el)) continue;
          const tid = String(el.getAttribute?.('data-testid') || '').toLowerCase();
          if (tid.includes('approval') || tid.includes('permission')) {
            seen.add(el);
            candidates.push(el);
          }
        }
      }
      return candidates.some((el) => isElementVisible(el, win));
    }

    function checkNativeQueueActive(scope = getScope()) {
      if (!doc) return false;
      const box = findComposerBox(scope);
      const roots = box ? [box] : (scope && scope !== doc ? [scope] : [doc]);
      const nativeSel = '[data-testid*="send-now"], [data-testid*="native-queue"]';
      for (const root of roots) {
        if (!root || typeof root.querySelectorAll !== 'function') continue;
        let bySel = [];
        try {
          bySel = Array.from(root.querySelectorAll(nativeSel) || []);
        } catch {
          bySel = [];
        }
        for (const el of bySel) {
          if (!el || isOwnedNode(el) || isSidebarAux(el)) continue;
          if (isElementVisible(el, win)) return true;
        }
        if (box && root === box) {
          const btns = safeQueryAll(box, 'button');
          for (const b of btns) {
            if (!b || isOwnedNode(b) || isSidebarAux(b)) continue;
            if (isSendNowBtn(b) && isElementVisible(b, win)) return true;
          }
        }
      }
      return false;
    }

    function evaluateReadiness() {
      if (destroyed) return { ready: false, reason: 'destroyed', detailReason: 'destroyed' };
      if (!enabled) return { ready: false, reason: 'disabled', detailReason: 'disabled' };
      if (paused) return { ready: false, reason: 'paused', detailReason: 'paused' };
      if (items.length === 0) return { ready: false, reason: 'empty', detailReason: 'empty' };

      const scope = getScope();
      if (editingItemId && items.some((it) => it.id === editingItemId)) {
        return { ready: false, reason: 'editing', detailReason: 'editing' };
      }
      if (pendingSends.has(currentCid)) {
        return { ready: false, reason: 'submit-unconfirmed', detailReason: 'submit-unconfirmed' };
      }
      if (coexist?.isComposing?.(findComposerEditor(scope))) {
        return { ready: false, reason: 'composer-occupied', detailReason: 'ime-composing' };
      }
      if (checkStreaming(scope)) {
        return { ready: false, reason: 'streaming', detailReason: 'streaming' };
      }
      if (readComposerText(scope).length > 0) {
        return { ready: false, reason: 'composer-occupied', detailReason: 'composer-draft' };
      }
      if (checkBlockingApproval(scope)) {
        return { ready: false, reason: 'blocking-approval', detailReason: 'blocking-approval' };
      }
      if (typeof options.isComposerProtected === 'function' && options.isComposerProtected({ scope, cid: currentCid })) {
        const sub =
          typeof options.getComposerProtectionReason === 'function'
            ? String(options.getComposerProtectionReason({ scope, cid: currentCid }) || '')
            : '';
        return {
          ready: false,
          reason: 'composer-occupied',
          detailReason: sub === 'compact-confirm' || sub === 'draft-recovery' ? sub : 'composer-protected',
        };
      }
      if (typeof options.isSpecWriteLocked === 'function' && options.isSpecWriteLocked()) {
        return { ready: false, reason: 'spec-write-lock', detailReason: 'spec-write-lock' };
      }
      if (checkNativeQueueActive(scope)) {
        return { ready: false, reason: 'native-queue-active', detailReason: 'native-queue-active' };
      }
      return { ready: true, reason: null, detailReason: null, scope };
    }

    function dispatchInputEvent(target) {
      const EvCtor = win?.Event || globalThis.Event;
      if (typeof EvCtor === 'function') {
        try {
          target.dispatchEvent?.(new EvCtor('input', { bubbles: true }));
          return;
        } catch {}
      }
      target.dispatchEvent?.({ type: 'input', bubbles: true, target });
    }

    function writeAndSubmitComposer(text, scope) {
      const ed = findComposerEditor(scope);
      if (!ed || !ctxSrc.ownsNode(scope, ed)) return { ok: false, reason: 'no-editor' };
      if (typeof coexist?.writeComposerTextSafely === 'function') {
        const wrote = coexist.writeComposerTextSafely(doc, win, ed, text, { replace: true });
        if (!wrote) return { ok: false, reason: 'insert-failed' };
      } else {
        try {
          try {
            ed.focus?.({ preventScroll: true });
          } catch {
            ed.focus?.();
          }
          const tag = String(ed.tagName || '').toUpperCase();
          if (tag === 'TEXTAREA' || tag === 'INPUT') {
            ed.value = text;
            dispatchInputEvent(ed);
          } else {
            const isLexical = ed.getAttribute?.('data-lexical-editor') === 'true';
            try {
              const sel = win?.getSelection?.() || doc?.getSelection?.();
              if (sel?.removeAllRanges && doc?.createRange) {
                const range = doc.createRange();
                range.selectNodeContents(ed);
                range.collapse(false);
                sel.removeAllRanges();
                sel.addRange(range);
              }
            } catch {}
            if (typeof doc?.execCommand === 'function' && doc.execCommand('insertText', false, text)) {
              // inserted via execCommand
            } else if (isLexical) {
              return { ok: false, reason: 'insert-failed' };
            } else {
              ed.textContent = text;
              dispatchInputEvent(ed);
            }
          }
        } catch {
          return { ok: false, reason: 'insert-failed' };
        }
      }

      const box = ed.closest?.('[data-testid="agent-input-box"], .surface-composer-card') || findComposerBox(scope);
      const formScope = ed.closest?.('form') || null;
      const fb = !box && !formScope && ed.parentElement && ed.parentElement !== doc.body && ed.parentElement !== doc.documentElement ? ed.parentElement : null;
      const usable = (b) =>
        Boolean(
          b &&
          !isOwnedNode(b) &&
          !isSidebarAux(b) &&
          !isSendNowBtn(b) &&
          isElementVisible(b, win) &&
          !b.disabled &&
          b.getAttribute?.('aria-disabled') !== 'true' &&
          !b.hasAttribute?.('disabled') &&
          typeof b.click === 'function'
        );
      const pickBtn = (list, sels) => {
        const seen = new Set();
        for (const sc of list) {
          if (!sc || sc === doc || seen.has(sc)) continue;
          seen.add(sc);
          for (const sel of sels) {
            const b = safeQueryAll(sc, sel).find(usable);
            if (b) return b;
          }
        }
        return null;
      };
      const sendBtn =
        pickBtn([box, formScope, fb], ['[data-testid="send-button"]', '[data-testid="input-send-button"]']) ||
        pickBtn([box, formScope, fb], ['button[type="submit"]']);
      if (sendBtn) {
        sendBtn.click();
        return { ok: true, method: 'click-send-button' };
      }

      const KEv = win?.KeyboardEvent || globalThis.KeyboardEvent;
      if (typeof KEv === 'function') {
        try {
          const ev = new KEv('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true });
          ed.dispatchEvent?.(ev);
          return { ok: true, method: 'enter-key' };
        } catch {}
      }
      return { ok: false, reason: 'submit-unconfirmed' };
    }

    const ensureStyle = () => coexist?.ensureCoreStyle?.(doc, queueStyleSpec, styleState);

    function ensureBar() {
      if (!doc) return null;
      const anchor = findComposerBox();
      if (!anchor || !anchor.parentElement) return null;
      ensureStyle();

      if (barEl && barEl.isConnected !== false) {
        if (barEl.parentElement !== anchor.parentElement) {
          safeInsert(anchor.parentElement, barEl, anchor);
        }
        return barEl;
      }

      const bar = markOwned(doc.createElement('div'));
      bar.className = 'ag-sag-queue-bar';
      bar.setAttribute('data-testid', 'ag-sag-queue-bar');
      bar.setAttribute('role', 'region');

      triggerBtn = doc.createElement('button');
      triggerBtn.type = 'button';
      triggerBtn.className = 'ag-sag-queue-trigger';
      triggerBtn.setAttribute('data-ag-sag-act', 'queue-open');
      triggerBtn.addEventListener('click', (ev) => {
        ev?.preventDefault?.();
        ev?.stopPropagation?.();
        togglePanel(true);
        try { inputEl?.focus?.(); } catch {}
      });

      panelEl = uiEl('div', 'ag-sag-queue-panel', '', { hidden: true });
      titleTextEl = uiEl('span');
      statusEl = uiEl('span', 'ag-sag-queue-status');
      retryUnlockBtn = uiBtn('ag-sag-queue-btn', '', { 'data-ag-sag-act': 'queue-unlock-retry', hidden: true }, () => {
        refreshCascade(false);
        const confirmed = confirmDispatch();
        if (confirmed) {
          retryArmedByCid.delete(currentCid);
          if (items.length > 0 && !paused && enabled) flushIfReady();
          return;
        }
        const pending = pendingSends.get(currentCid);
        const curDraft = String(ctxSrc.readComposerDraft(doc, getScope()) || '').trim();
        const armed = retryArmedByCid.get(currentCid);
        if (pending && !curDraft && (!armed || armed.id !== pending.id || nowFn() - armed.at > 8000)) {
          // Composer already cleared while message bubble has not yet mounted: stay paused and ask explicit 2nd confirmation
          retryArmedByCid.set(currentCid, { id: pending.id, at: nowFn() });
          renderBar();
          emitQueueChange();
          return;
        }
        retryArmedByCid.delete(currentCid);
        pendingSends.delete(currentCid);
        lastSkipReason = null;
        flushIfReady();
      }, 1);
      focusComposerBtn = uiBtn('ag-sag-queue-btn', '', { 'data-ag-sag-act': 'queue-focus-composer', hidden: true }, () => {
        const ed = findComposerEditor(getScope());
        try { ed?.focus?.(); } catch {}
      }, 1);
      pauseBtn = uiBtn('ag-sag-queue-btn', '', { 'data-ag-sag-act': 'queue-toggle-pause' }, () => setPaused(!paused), 1);
      clearBtn = uiBtn('ag-sag-queue-btn', '', { 'data-ag-sag-act': 'queue-clear' }, () => clear(), 1);
      collapseBtn = uiBtn('ag-sag-queue-btn', '', { 'data-ag-sag-act': 'queue-toggle-panel' }, () => togglePanel(false), 1);
      const head = uiEl('div', 'ag-sag-queue-head', '', null, [
        uiEl('div', 'ag-sag-queue-title', '', null, [titleTextEl, statusEl]),
        uiEl('div', 'ag-sag-queue-actions', '', null, [focusComposerBtn, retryUnlockBtn, pauseBtn, clearBtn, collapseBtn]),
      ]);
      noticeEl = uiEl('div', 'ag-sag-queue-notice', '', { hidden: true, 'data-testid': 'ag-sag-queue-notice' });
      listEl = uiEl('ul', 'ag-sag-queue-list', '', { 'data-testid': 'ag-sag-queue-list' });
      const composer = uiEl('div', 'ag-sag-queue-composer', '', { 'data-testid': 'ag-sag-queue-composer' });
      inputEl = uiEl('input', 'ag-sag-queue-input', '', { type: 'text', 'data-testid': 'ag-sag-queue-input' });
      const saveDraftForCid = (cidKey, scopeEl, val) => {
        if (cidKey) {
          if (val) composerDraftByCid.set(cidKey, val);
          else composerDraftByCid.delete(cidKey);
        } else if (scopeEl) {
          if (val) pendingDraftByScope.set(scopeEl, val);
          else pendingDraftByScope.delete(scopeEl);
        }
      };
      inputEl.addEventListener('input', () => {
        const ownerCid = inputRenderedCid || currentCid;
        const ownerScope = inputRenderedScope || currentScope || getScope();
        saveDraftForCid(ownerCid, ownerScope, inputEl.value || '');
      });
      const submitComposerInput = () => {
        const rawText = inputEl.value;
        const ownerCid = inputRenderedCid;
        const ownerScope = inputRenderedScope;
        const liveScope = getScope();
        const liveCid = detectCascadeId();
        const scopeMoved = !liveCid && ownerCid === '' && ownerScope && liveScope && liveScope !== ownerScope;
        if (!liveCid || (ownerCid !== '' && liveCid !== ownerCid) || (ownerCid === '' && currentCid === '' && liveCid !== '') || scopeMoved) {
          saveDraftForCid(ownerCid, ownerScope || liveScope, rawText);
          refreshCascade(false);
          renderBar();
          emitQueueChange();
          return;
        }
        if (enqueue(rawText, { expectedCid: ownerCid })) {
          inputEl.value = '';
          saveDraftForCid(ownerCid, ownerScope || liveScope, '');
        }
      };
      inputEl.addEventListener('keydown', (ev) => {
        if (!ev || ev.key !== 'Enter' || ev.shiftKey || ev.isComposing) return;
        ev.preventDefault?.();
        ev.stopPropagation?.();
        submitComposerInput();
      });

      addBtn = doc.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'ag-sag-queue-btn';
      addBtn.setAttribute('data-ag-sag-act', 'queue-add');
      addBtn.addEventListener('click', (ev) => {
        ev?.preventDefault?.();
        ev?.stopPropagation?.();
        submitComposerInput();
      });

      composer.appendChild(inputEl);
      composer.appendChild(addBtn);

      panelEl.appendChild(head);
      panelEl.appendChild(noticeEl);
      panelEl.appendChild(listEl);
      panelEl.appendChild(composer);

      bar.appendChild(triggerBtn);
      bar.appendChild(panelEl);

      safeInsert(anchor.parentElement, bar, anchor);
      barEl = bar;
      return barEl;
    }

    function formatPreview(text) {
      const safe = (exporter && typeof exporter.redactSecrets === 'function' ? exporter.redactSecrets(text) : text)
        .replace(/\s+/g, ' ')
        .trim();
      return safe.length > 72 ? `${safe.slice(0, 72)}…` : safe;
    }

    function undoRemovedItem() {
      if (destroyed || !removedUndo || removedUndo.cid !== currentCid) return false;
      const { item, index } = removedUndo;
      if (items.length >= MAX_QUEUE_ITEMS) return false;
      const prev = items.slice();
      const at = Math.max(0, Math.min(items.length, Number(index) || 0));
      items.splice(at, 0, item);
      if (!persistOrMem(items)) {
        items = prev;
        showFeedback(getUiStrings(detectLang(), i18n).errPersist || 'Failed to save queue');
        renderBar();
        return false;
      }
      clearRemoveUndo();
      clearFeedback();
      renderBar();
      emitQueueChange();
      if (enabled && !paused) scheduleDispatch();
      return true;
    }

    function renderBar() {
      if (destroyed || !doc) return;
      if (!enabled) {
        if (barEl) barEl.hidden = true;
        return;
      }
      const bar = ensureBar();
      if (!bar) return;

      const s = getUiStrings(detectLang(), i18n);
      const zh = /^zh/i.test(detectLang());
      const expanded =
        panelOpen ||
        (items.length > 0 && !userCollapsed) ||
        Boolean(removedUndo && removedUndo.cid === currentCid) ||
        Boolean(feedbackMsg);

      bar.hidden = false;
      bar.setAttribute('data-state', expanded ? 'expanded' : 'collapsed');
      triggerBtn.textContent = items.length > 0 ? `${s.addTrigger} (${items.length})` : s.addTrigger;
      triggerBtn.hidden = expanded;
      panelEl.hidden = !expanded;
      inputRenderedCid = currentCid;
      inputRenderedScope = currentScope || getScope();

      if (!expanded) return;

      const activeBtn = doc.activeElement;
      const prevFocusAct = activeBtn?.getAttribute?.('data-ag-sag-act') || '';
      const prevFocusQid = activeBtn?.getAttribute?.('data-queue-id') || '';

      titleTextEl.textContent = `${s.title} (${items.length}/${MAX_QUEUE_ITEMS})`;
      if (retryUnlockBtn) {
        const pending = pendingSends.get(currentCid);
        const armed = pending && retryArmedByCid.get(currentCid)?.id === pending.id;
        retryUnlockBtn.textContent = armed ? (s.confirmResend || `${s.retry || s.resume || 'Retry'} ?`) : (s.retry || s.resume || 'Retry');
        if (armed) retryUnlockBtn.setAttribute('data-armed', '1');
        else retryUnlockBtn.removeAttribute?.('data-armed');
        retryUnlockBtn.hidden = lastSkipReason !== 'submit-unconfirmed';
      }
      if (focusComposerBtn) {
        focusComposerBtn.textContent = s.focusComposer || (zh ? '定位输入框' : 'Focus input');
        focusComposerBtn.hidden = !(lastSkipReason === 'composer-occupied' && lastSkipDetail === 'composer-draft');
      }
      if (lastSkipReason === 'submit-unconfirmed') statusEl.textContent = s.statusSubmitUnconfirmed;
      else if (lastSkipReason === 'editing') statusEl.textContent = s.statusEditing || (zh ? '编辑条目中，已暂停发送' : 'Paused while editing');
      else if (paused) statusEl.textContent = s.statusPaused;
      else if (lastSkipReason === 'streaming') statusEl.textContent = s.statusStreaming;
      else if (lastSkipReason === 'composer-occupied') {
        if (lastSkipDetail === 'ime-composing') {
          statusEl.textContent = s.statusImeComposing || (zh ? '输入法选词中，等待完成' : 'Waiting for IME input');
        } else if (lastSkipDetail === 'compact-confirm') {
          statusEl.textContent = s.statusCompactConfirm || (zh ? '等待处理上下文压缩提示' : 'Waiting for compact banner');
        } else if (lastSkipDetail === 'draft-recovery') {
          statusEl.textContent = s.statusDraftRecovery || (zh ? '存在待恢复草稿，暂不覆盖' : 'Waiting for draft recovery action');
        } else {
          statusEl.textContent = s.statusDraft;
        }
      } else if (lastSkipReason === 'blocking-approval') statusEl.textContent = s.statusApproval;
      else if (lastSkipReason === 'spec-write-lock') statusEl.textContent = s.statusSpecLock || 'Paused for spec lock';
      else if (lastSkipReason === 'native-queue-active') statusEl.textContent = s.statusNativeQueue || 'Waiting for host queue';
      else statusEl.textContent = s.statusReady;

      pauseBtn.textContent = paused ? s.resume : s.pause;
      clearBtn.textContent = s.clear;
      clearBtn.disabled = items.length === 0;
      collapseBtn.textContent = s.collapse;
      collapseBtn.hidden = false;
      addBtn.textContent = s.add;
      addBtn.disabled = items.length >= MAX_QUEUE_ITEMS;
      inputEl.setAttribute('placeholder', s.placeholder);

      if (noticeEl) {
        while (noticeEl.firstChild) noticeEl.removeChild(noticeEl.firstChild);
        if (feedbackMsg) {
          noticeEl.hidden = false;
          noticeEl.appendChild(uiEl('span', '', feedbackMsg));
          noticeEl.appendChild(uiBtn('ag-sag-queue-btn', s.dismiss || (zh ? '关闭' : 'Close'), { 'data-ag-sag-act': 'queue-notice-close' }, () => {
            clearFeedback();
            renderBar();
          }, 1));
        } else if (removedUndo && removedUndo.cid === currentCid) {
          noticeEl.hidden = false;
          const undoMsg = zh
            ? `已移除「${formatPreview(removedUndo.item.text).slice(0, 26)}」`
            : `Removed "${formatPreview(removedUndo.item.text).slice(0, 26)}"`;
          noticeEl.appendChild(uiEl('span', '', undoMsg));
          noticeEl.appendChild(uiBtn('ag-sag-queue-btn', s.undo || (zh ? '撤销' : 'Undo'), { 'data-ag-sag-act': 'queue-undo-remove' }, () => {
            undoRemovedItem();
          }, 1));
        } else {
          noticeEl.hidden = true;
        }
      }

      const preservedEditLi = editingItemId
        ? Array.from(listEl.children || []).find(
            (n) =>
              n?.getAttribute?.('data-queue-id') === editingItemId &&
              n.querySelector?.('[data-testid="ag-sag-queue-edit-input"]')
          ) || null
        : null;

      if (preservedEditLi && typeof listEl.insertBefore === 'function') {
        for (const ch of Array.from(listEl.children || [])) {
          if (ch !== preservedEditLi) listEl.removeChild(ch);
        }
        const existingErr = preservedEditLi.querySelector?.('.ag-sag-queue-edit-err');
        if (existingErr) {
          existingErr.textContent = editErrorMsg || '';
          existingErr.hidden = !editErrorMsg;
        }
      } else {
        while (listEl.firstChild) {
          listEl.removeChild(listEl.firstChild);
        }
      }
      listEl.hidden = items.length === 0;
      let passedEditNode = false;

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (preservedEditLi && it.id === editingItemId) {
          const idxNode = preservedEditLi.firstChild;
          if (idxNode) idxNode.textContent = `${i + 1}.`;
          passedEditNode = true;
          continue;
        }
        const li = doc.createElement('li');
        li.className = 'ag-sag-queue-item';
        li.setAttribute('data-queue-id', it.id);
        const idxEl = uiEl('span', 'ag-sag-queue-idx', `${i + 1}.`);
        const isEditing = editingItemId === it.id;
        let middleEl;
        let errNode = null;
        const itemActs = uiEl('div', 'ag-sag-queue-item-acts');

        if (isEditing) {
          const editInp = uiEl('input', 'ag-sag-queue-input', '', {
            type: 'text',
            'data-testid': 'ag-sag-queue-edit-input',
            'data-queue-id': it.id,
            value: editingDraftText || it.text,
          });
          editInp.addEventListener('input', () => {
            editingDraftText = editInp.value;
            if (editErrorMsg) {
              editErrorMsg = '';
              if (errNode) { errNode.textContent = ''; errNode.hidden = true; }
            }
          });
          editInp.addEventListener('compositionstart', () => {
            isEditComposing = true;
          });
          editInp.addEventListener('compositionend', () => {
            isEditComposing = false;
            editingDraftText = editInp.value;
          });
          const stopEdit = () => {
            editingItemId = null;
            editingDraftText = '';
            editErrorMsg = '';
            isEditComposing = false;
            renderBar();
            if (!paused && enabled) scheduleDispatch();
          };
          const commitEdit = () => {
            const rawVal = String(editInp.value ?? '').replace(/\u200B/g, '').trim();
            if (!rawVal) {
              editErrorMsg = s.errEmpty || (zh ? '内容不能为空；如不再需要请在菜单中移除' : 'Prompt cannot be empty; remove it instead');
              renderBar();
              try { editInp.focus?.(); } catch {}
              return;
            }
            if (rawVal.length > MAX_ITEM_CHARS) {
              editErrorMsg = s.errTooLong || (zh ? `已超过 ${MAX_ITEM_CHARS} 字上限，请精简后再保存` : `Exceeds ${MAX_ITEM_CHARS} character limit`);
              renderBar();
              try { editInp.focus?.(); } catch {}
              return;
            }
            if (pendingSends.get(currentCid)?.id === it.id) {
              editErrorMsg = s.errLocked || (zh ? '该条正在等待发送确认，暂不可修改' : 'Locked while awaiting send confirmation');
              renderBar();
              return;
            }
            const ok = editItem(it.id, rawVal);
            if (!ok) {
              editErrorMsg = s.errPersist || (zh ? '保存失败，本地存储不可用' : 'Save failed: storage unavailable');
              renderBar();
              return;
            }
            editingItemId = null;
            editingDraftText = '';
            editErrorMsg = '';
            isEditComposing = false;
          };
          editInp.addEventListener('keydown', (ev) => {
            if (!ev || ev.isComposing || isEditComposing) return;
            if (ev.key === 'Enter' || ev.key === 'Escape') {
              ev.preventDefault?.();
              ev.stopPropagation?.();
              if (ev.key === 'Enter') commitEdit();
              else stopEdit();
            }
          });
          middleEl = editInp;
          errNode = uiEl('div', 'ag-sag-queue-edit-err', editErrorMsg, { hidden: !editErrorMsg });
          itemActs.appendChild(uiBtn('ag-sag-queue-btn', s.save || 'Save', { 'data-ag-sag-act': 'queue-edit-save' }, commitEdit, 1));
          itemActs.appendChild(uiBtn('ag-sag-queue-btn', s.cancel || 'Cancel', { 'data-ag-sag-act': 'queue-edit-cancel' }, stopEdit, 1));
        } else {
          const startEdit = () => {
            openMoreId = null;
            editingItemId = it.id;
            editingDraftText = it.text;
            editErrorMsg = '';
            isEditComposing = false;
            clearDispatchTimer();
            renderBar();
          };
          const previewEl = uiEl('span', 'ag-sag-queue-preview', formatPreview(it.text), { title: formatPreview(it.text) });
          previewEl.addEventListener('dblclick', (ev) => {
            ev?.preventDefault?.();
            ev?.stopPropagation?.();
            startEdit();
          });
          middleEl = previewEl;
          itemActs.appendChild(
            uiBtn('ag-sag-queue-btn', s.edit || 'Edit', {
              title: s.edit || 'Edit',
              'data-ag-sag-act': 'queue-edit',
              'data-queue-id': it.id,
            }, startEdit, 1)
          );
          const moreOpen = openMoreId === it.id;
          itemActs.appendChild(
            uiBtn('ag-sag-queue-btn', s.more || (zh ? '更多 ▾' : 'More ▾'), {
              'aria-expanded': String(moreOpen),
              'data-ag-sag-act': 'queue-more',
              'data-queue-id': it.id,
            }, () => {
              openMoreId = moreOpen ? null : it.id;
              renderBar();
            }, 1)
          );
          const moreMenu = uiEl('div', 'ag-sag-queue-more-menu', '', {
            hidden: !moreOpen,
            'data-queue-more-menu': it.id,
          });
          for (const [act, txt, ttl, dis, fn] of [
            ['queue-move-top', s.moveTop || 'Top', s.moveTop || 'Top', i === 0, () => moveToTop(it.id)],
            ['queue-move-up', s.moveUp, s.moveUp, i === 0, () => move(it.id, -1)],
            ['queue-move-down', s.moveDown, s.moveDown, i === items.length - 1, () => move(it.id, 1)],
          ]) {
            moreMenu.appendChild(uiBtn('ag-sag-queue-btn', txt, {
              title: ttl,
              disabled: dis,
              'data-ag-sag-act': act,
              'data-queue-id': it.id,
            }, fn, 1));
          }
          moreMenu.appendChild(
            uiBtn('ag-sag-queue-btn', s.remove, {
              'data-ag-sag-act': 'queue-remove',
              'data-queue-id': it.id,
            }, () => remove(it.id), 1)
          );
          itemActs.appendChild(moreMenu);
        }

        li.appendChild(idxEl);
        li.appendChild(middleEl);
        li.appendChild(itemActs);
        if (errNode) li.appendChild(errNode);
        if (preservedEditLi && !passedEditNode && typeof listEl.insertBefore === 'function') {
          listEl.insertBefore(li, preservedEditLi);
        } else {
          listEl.appendChild(li);
        }
      }

      if (prevFocusAct && !preservedEditLi && prevFocusAct !== 'queue-edit') {
        try {
          const qSel = prevFocusQid
            ? `[data-ag-sag-act="${prevFocusAct}"][data-queue-id="${prevFocusQid}"]`
            : `[data-ag-sag-act="${prevFocusAct}"]`;
          const restoreEl = listEl.querySelector?.(qSel) || panelEl.querySelector?.(qSel);
          restoreEl?.focus?.({ preventScroll: true });
        } catch {}
      }
    }

    function refreshCascade(forceLoad = false) {
      const scope = getScope();
      const nextCid = detectCascadeId();
      const scopeSwitchedWhileEmpty = !nextCid && (currentCid === '' ? scope !== currentScope : true);
      if (forceLoad || nextCid !== currentCid || scopeSwitchedWhileEmpty) {
        if (inputEl) {
          const draft = inputEl.value || '';
          const prevOwnerCid = inputRenderedCid || currentCid;
          const prevOwnerScope = inputRenderedScope || currentScope;
          if (prevOwnerCid) {
            if (draft) composerDraftByCid.set(prevOwnerCid, draft);
            else composerDraftByCid.delete(prevOwnerCid);
          } else if (prevOwnerScope) {
            if (draft) pendingDraftByScope.set(prevOwnerScope, draft);
            else pendingDraftByScope.delete(prevOwnerScope);
          }
        }
        currentCid = nextCid;
        currentScope = scope;
        editingItemId = null;
        editingDraftText = '';
        editErrorMsg = '';
        openMoreId = null;
        clearRemoveUndo();
        clearFeedback();
        userCollapsed = false;
        isEditComposing = false;
        retryArmedByCid.delete(nextCid);
        items = nextCid ? loadQueue(storage, currentCid, nowFn()) : [];
        clearDispatchTimer();
        lastSkipReason = null;
        lastSkipDetail = null;
        if (inputEl) {
          inputEl.value = nextCid ? (composerDraftByCid.get(nextCid) || '') : (pendingDraftByScope.get(scope) || '');
          inputRenderedCid = nextCid;
          inputRenderedScope = scope;
        }
        return true;
      }
      return false;
    }

    function scheduleDispatch(precomputedCheck) {
      if (destroyed || !enabled || paused || items.length === 0) {
        clearDispatchTimer();
        return;
      }
      const check = precomputedCheck || evaluateReadiness();
      if (!check.ready) {
        clearDispatchTimer();
        if (check.reason !== 'empty' && check.reason !== 'disabled' && check.reason !== 'destroyed') {
          lastSkipReason = check.reason;
          lastSkipDetail = check.detailReason || check.reason;
        }
        renderBar();
        return;
      }
      // Preserve an already scheduled countdown to prevent timer starvation under frequent DOM mutations.
      if (dispatchTimer !== null) return;
      dispatchTimer = setTimeout(() => {
        dispatchTimer = null;
        flushIfReady();
      }, dispatchDelayMs);
      dispatchTimer?.unref?.();
    }

    function finishDispatch(item, method) {
      items = items.filter(({ id }) => id !== item.id);
      saveQueue(storage, currentCid, items);
      lastSkipReason = null;
      lastSkipDetail = null;
      dispatchedCount += 1;
      lastDispatchedItem = { ...item };
      renderBar();
      emitQueueChange();
      return { dispatched: true, item: { ...item }, method };
    }

    function confirmDispatch() {
      const pending = pendingSends.get(currentCid);
      if (!pending) return null;
      const owner = ctxSrc.conversationOwner(doc, win, getScope());
      if (!ctxSrc.sameConversation(pending.owner, owner) ||
          !ctxSrc.hasSentTurn(owner, pending.turns, pending.item.text, extractTurnText)) return null;
      pendingSends.delete(currentCid);
      if (!items.some(({ id }) => id === pending.id)) return null;
      return finishDispatch(pending.item, pending.method);
    }

    function flushIfReady() {
      clearDispatchTimer();
      if (destroyed) return { dispatched: false, reason: 'destroyed' };
      refreshCascade(false);
      const confirmed = confirmDispatch();
      if (confirmed) return confirmed;

      const check = evaluateReadiness();
      if (!check.ready) {
        if (check.reason === 'empty') {
          lastSkipReason = null;
          lastSkipDetail = null;
        } else if (check.reason !== 'disabled' && check.reason !== 'destroyed') {
          lastSkipReason = check.reason;
          lastSkipDetail = check.detailReason || check.reason;
        }
        renderBar();
        return { dispatched: false, reason: check.reason };
      }

      const head = items[0];
      if (!head) return { dispatched: false, reason: 'empty' };

      if (typeof options.onDispatch === 'function') {
        const snapshot = { id: head.id, text: head.text, createdAt: head.createdAt };
        const cid = currentCid;
        let outcome;
        try {
          outcome = options.onDispatch(snapshot, { cascadeId: currentCid });
        } catch {
          lastSkipReason = 'dispatch-error';
          renderBar();
          return { dispatched: false, reason: 'dispatch-error' };
        }
        if (outcome !== true && outcome?.ok !== true) {
          lastSkipReason = (outcome && outcome.reason) || 'dispatch-rejected';
          renderBar();
          return { dispatched: false, reason: lastSkipReason };
        }
        if (detectCascadeId() !== cid || currentCid !== cid) {
          const remaining = loadQueue(storage, cid, nowFn()).filter(({ id }) => id !== head.id);
          saveQueue(storage, cid, remaining);
          return { dispatched: true, item: snapshot, method: 'custom-callback' };
        }
        return finishDispatch(snapshot, 'custom-callback');
      }

      const owner = ctxSrc.conversationOwner(doc, win, check.scope);
      if (!owner?.view) {
        lastSkipReason = 'no-conversation-view';
        renderBar();
        return { dispatched: false, reason: 'no-conversation-view' };
      }
      if (owner.cid !== currentCid || detectCascadeId() !== currentCid) {
        return { dispatched: false, reason: 'session-changed' };
      }
      const pending = { id: head.id, item: head, owner, turns: ctxSrc.userTurns(owner) };
      pendingSends.set(currentCid, pending);
      const res = writeAndSubmitComposer(head.text, check.scope);
      if (!res.ok) {
        lastSkipReason = res.reason || 'insert-failed';
        if (res.reason !== 'submit-unconfirmed') pendingSends.delete(owner.cid);
        renderBar();
        emitQueueChange();
        return { dispatched: false, reason: lastSkipReason };
      }

      pending.method = res.method;
      if (owner.cid === currentCid && detectCascadeId() === currentCid) {
        const result = confirmDispatch();
        if (result) return result;
      }
      lastSkipReason = 'submit-unconfirmed';
      renderBar();
      return { dispatched: false, reason: lastSkipReason };
    }

    function enqueue(text, opts = null) {
      if (destroyed) return null;
      if (opts && typeof opts === 'object' && opts.expectedCid !== undefined) {
        const liveCid = detectCascadeId();
        if (!liveCid || (opts.expectedCid !== '' && liveCid !== opts.expectedCid)) {
          refreshCascade(false);
          return null;
        }
      }
      refreshCascade(false);
      if (!currentCid) return null;
      const normalized = normalizeQueueText(text);
      if (!normalized) return null;
      if (items.length >= MAX_QUEUE_ITEMS) return null;
      const item = {
        id: `q-${nowFn()}-${++seq}`,
        text: normalized,
        createdAt: nowFn(),
      };
      const prev = items.slice();
      items.push(item);
      if (!persistOrMem(items)) {
        items = prev;
        showFeedback(getUiStrings(detectLang(), i18n).errPersist || 'Failed to save queue');
        renderBar();
        return null;
      }
      userCollapsed = false;
      clearFeedback();
      renderBar();
      emitQueueChange();
      if (enabled && !paused) {
        scheduleDispatch();
      }
      return { id: item.id, text: item.text, createdAt: item.createdAt };
    }

    function enqueueFromTemplate(text, opts = {}) {
      if (destroyed) return { ok: false, reason: 'destroyed' };
      if (!enabled) return { ok: false, reason: 'disabled' };
      const raw = typeof text === 'string' ? text.trim() : '';
      if (!raw) return { ok: false, reason: 'empty' };
      if (raw.length > MAX_ITEM_CHARS) {
        return { ok: false, reason: 'too-long', length: raw.length, max: MAX_ITEM_CHARS };
      }
      const liveCid = detectCascadeId();
      if (opts && opts.expectedCid && liveCid !== opts.expectedCid) {
        refreshCascade(false);
        return { ok: false, reason: 'session-changed', currentCid: liveCid };
      }
      if (typeof options.isSpecWriteLocked === 'function' && options.isSpecWriteLocked()) {
        return { ok: false, reason: 'spec-write-lock' };
      }
      refreshCascade(false);
      if (!currentCid) return { ok: false, reason: 'no-session' };
      if (items.length >= MAX_QUEUE_ITEMS) {
        return { ok: false, reason: 'queue-full', max: MAX_QUEUE_ITEMS };
      }
      const item = {
        id: `q-${nowFn()}-${++seq}`,
        text: raw,
        source: typeof opts?.source === 'string' ? opts.source.slice(0, 24) : 'template',
        createdAt: nowFn(),
      };
      const prev = items.slice();
      items.push(item);
      if (!persistOrMem(items)) {
        items = prev;
        showFeedback(getUiStrings(detectLang(), i18n).errPersist || 'Failed to save queue');
        renderBar();
        return { ok: false, reason: 'persist-failed' };
      }
      userCollapsed = false;
      clearFeedback();
      renderBar();
      emitQueueChange();
      if (!paused) scheduleDispatch();
      return { ok: true, item: { id: item.id, text: item.text, source: item.source, createdAt: item.createdAt } };
    }

    function remove(id) {
      if (destroyed || !id) return false;
      refreshCascade(false);
      const idx = items.findIndex((it) => it.id === id);
      if (idx < 0) return false;
      const prev = items.slice();
      const [removedItem] = items.splice(idx, 1);
      if (!persistOrMem(items)) {
        items = prev;
        showFeedback(getUiStrings(detectLang(), i18n).errPersist || 'Failed to save queue');
        renderBar();
        return false;
      }
      openMoreId = null;
      if (pendingSends.get(currentCid)?.id === id) pendingSends.delete(currentCid);
      clearRemoveUndo();
      removedUndo = { cid: currentCid, item: removedItem, index: idx };
      undoTimer = setTimeout(() => {
        undoTimer = null;
        removedUndo = null;
        if (!destroyed) renderBar();
      }, 6000);
      undoTimer?.unref?.();
      if (items.length === 0) {
        clearDispatchTimer();
        lastSkipReason = null;
        lastSkipDetail = null;
      }
      renderBar();
      emitQueueChange();
      return true;
    }

    function move(id, delta) {
      if (destroyed || !id) return false;
      refreshCascade(false);
      const step = Number(delta);
      if (!Number.isFinite(step) || step === 0) return false;
      const idx = items.findIndex((it) => it.id === id);
      if (idx < 0) return false;
      const nextIdx = Math.max(0, Math.min(items.length - 1, idx + Math.trunc(step)));
      if (nextIdx === idx) return false;
      const prev = items.slice();
      const [moved] = items.splice(idx, 1);
      items.splice(nextIdx, 0, moved);
      if (!persistOrMem(items)) {
        items = prev;
        showFeedback(getUiStrings(detectLang(), i18n).errPersist || 'Failed to save queue');
        renderBar();
        return false;
      }
      openMoreId = null;
      renderBar();
      emitQueueChange();
      return true;
    }

    function editItem(id, nextText) {
      if (destroyed || !id) return false;
      refreshCascade(false);
      if (pendingSends.get(currentCid)?.id === id) return false;
      const normalized = normalizeQueueText(nextText);
      if (!normalized) return false;
      const idx = items.findIndex((it) => it.id === id);
      if (idx < 0) return false;
      const prev = items.slice();
      items[idx] = { ...items[idx], text: normalized };
      if (!persistOrMem(items)) {
        items = prev;
        showFeedback(getUiStrings(detectLang(), i18n).errPersist || 'Failed to save queue');
        renderBar();
        return false;
      }
      const wasEditing = editingItemId === id;
      if (wasEditing) editingItemId = null;
      editErrorMsg = '';
      renderBar();
      emitQueueChange();
      if (wasEditing && !paused && enabled) scheduleDispatch();
      return true;
    }

    function moveToTop(id) {
      if (destroyed || !id) return false;
      refreshCascade(false);
      const idx = items.findIndex((it) => it.id === id);
      if (idx <= 0) return false;
      const prev = items.slice();
      const [moved] = items.splice(idx, 1);
      items.unshift(moved);
      if (!persistOrMem(items)) {
        items = prev;
        showFeedback(getUiStrings(detectLang(), i18n).errPersist || 'Failed to save queue');
        renderBar();
        return false;
      }
      openMoreId = null;
      renderBar();
      emitQueueChange();
      return true;
    }

    function clear() {
      if (destroyed) return 0;
      refreshCascade(false);
      const pendingSend = pendingSends.get(currentCid);
      const kept = pendingSend ? items.filter((it) => it.id === pendingSend.id) : [];
      const removedCount = items.length - kept.length;
      const prev = items.slice();
      items = kept;
      if (kept.length > 0 ? !persistOrMem(kept) : !clearOrMem()) {
        items = prev;
        showFeedback(getUiStrings(detectLang(), i18n).errPersist || 'Failed to save queue');
        renderBar();
        return 0;
      }
      editingItemId = null;
      editErrorMsg = '';
      openMoreId = null;
      clearRemoveUndo();
      clearDispatchTimer();
      if (kept.length === 0) {
        lastSkipReason = null;
        lastSkipDetail = null;
      }
      renderBar();
      emitQueueChange();
      return removedCount;
    }

    function setPaused(val) {
      if (destroyed) return paused;
      paused = Boolean(val);
      if (paused) {
        clearDispatchTimer();
        lastSkipReason = 'paused';
      } else {
        if (lastSkipReason === 'paused') lastSkipReason = null;
        scheduleDispatch();
      }
      renderBar();
      emitQueueChange();
      return paused;
    }

    function removeOwnedDom() {
      for (const node of ownedNodes) {
        safeRemove(node);
      }
      ownedNodes.clear();
      safeRemove(barEl);
      coexist?.releaseCoreStyle?.(styleState);
      barEl = triggerBtn = panelEl = titleTextEl = statusEl = noticeEl = null;
      pauseBtn = clearBtn = collapseBtn = listEl = inputEl = addBtn = retryUnlockBtn = focusComposerBtn = null;
    }

    function stopObserver() {
      clearObserveTimer();
      if (domBusUnsub) {
        try { domBusUnsub(); } catch {}
        domBusUnsub = null;
      }
      if (htmlBusUnsub) {
        try { htmlBusUnsub(); } catch {}
        htmlBusUnsub = null;
      }
      if (observer) {
        try { observer.disconnect(); } catch {}
        observer = null;
      }
    }

    function setEnabled(val) {
      if (destroyed) return enabled;
      enabled = Boolean(val);
      if (!enabled) {
        clearDispatchTimer();
        stopObserver();
        removeOwnedDom();
      } else {
        startObserver();
        sync();
      }
      emitQueueChange();
      return enabled;
    }

    function togglePanel(force) {
      if (destroyed) return false;
      const next = typeof force === 'boolean' ? force : !panelOpen;
      panelOpen = next;
      userCollapsed = !next;
      openMoreId = null;
      renderBar();
      return panelOpen;
    }

    function sync() {
      if (destroyed) return;
      if (editingItemId && isEditComposing) return;
      const switched = refreshCascade(false);
      if (!enabled) {
        clearDispatchTimer();
        stopObserver();
        removeOwnedDom();
        return;
      }
      confirmDispatch();
      if (items.length > 0 && !paused) {
        const check = evaluateReadiness();
        if (!check.ready && check.reason !== 'empty') {
          lastSkipReason = check.reason;
          clearDispatchTimer();
        } else if (check.ready) {
          lastSkipReason = null;
          if (dispatchTimer === null) {
            scheduleDispatch(check);
          }
        }
      } else if (paused && items.length > 0) {
        lastSkipReason = 'paused';
        clearDispatchTimer();
      } else if (items.length === 0) {
        lastSkipReason = null;
        clearDispatchTimer();
      }
      renderBar();
      if (switched) emitQueueChange();
    }

    function scheduleObserveSync() {
      if (observeTimer || destroyed || !enabled) return;
      observeTimer = setTimeout(() => {
        observeTimer = null;
        if (destroyed || !enabled || coexist?.isWindowHibernated?.(doc, win, false)) return;
        sync();
      }, observeThrottleMs);
      observeTimer?.unref?.();
    }

    function shouldSkipEmptyQueueMutation(meta) {
      if (meta?.woken) return false;
      if (items.length !== 0) return false;
      if (!barEl || barEl.isConnected === false) return false;
      return detectCascadeId() === currentCid;
    }

    function startObserver() {
      if (destroyed || !enabled || !autoObserve || !doc || observer || domBusUnsub) return;
      const DOM_ATTR_FILTER = ['hidden', 'aria-hidden', 'disabled', 'data-cascade-id'];
      const LANG_ATTR_FILTER = ['data-ag-sag-lang', 'data-ag-cs-lang', 'lang'];

      const domBus = coexist?.getDomMutationBus?.(doc, win);
      if (domBus && typeof domBus.subscribe === 'function') {
        try {
          domBusUnsub = domBus.subscribe(
            'prompt-queue',
            (_records, meta) => {
              if (destroyed || !enabled) return;
              if (!meta?.woken && coexist?.isWindowHibernated?.(doc, win, false)) return;
              if (shouldSkipEmptyQueueMutation(meta)) return;
              scheduleObserveSync();
            },
            { attributes: true, attributeFilter: DOM_ATTR_FILTER, wakeOnResume: true }
          );
        } catch {
          domBusUnsub = null;
        }
      }

      const attrBus = doc.documentElement ? coexist?.getHtmlAttrBus?.(doc, win) : null;
      if (attrBus && typeof attrBus.subscribe === 'function') {
        try {
          htmlBusUnsub = attrBus.subscribe(
            'prompt-queue-lang',
            (_changedAttrs, meta) => {
              if (destroyed || !enabled) return;
              if (!meta?.woken && coexist?.isWindowHibernated?.(doc, win, false)) return;
              scheduleObserveSync();
            },
            { attributeFilter: LANG_ATTR_FILTER, wakeOnResume: true }
          );
        } catch {
          htmlBusUnsub = null;
        }
      }

      if (domBusUnsub) return;

      const MO = win?.MutationObserver || globalThis.MutationObserver;
      const target = doc.body || doc.documentElement;
      if (typeof MO !== 'function' || !target) return;
      observer = new MO((records) => {
        if (destroyed || !enabled) return;
        if (coexist?.isWindowHibernated?.(doc, win, false)) return;
        if (typeof coexist?.isMutationOwnedOnly === 'function') {
          if (coexist.isMutationOwnedOnly(records)) return;
        } else {
          const hasExternal = Array.isArray(records)
            ? records.some((r) => r && !isOwnedNode(r.target))
            : true;
          if (!hasExternal) return;
        }
        if (shouldSkipEmptyQueueMutation(null)) return;
        scheduleObserveSync();
      });
      try {
        observer.observe(target, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: DOM_ATTR_FILTER,
        });
      } catch {
        observer = null;
      }
    }

    function addL(target, ev, fn, cap = false) {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener(ev, fn, cap);
      listeners.push(() => target.removeEventListener?.(ev, fn, cap));
    }

    addL(doc, 'input', (ev) => {
      if (destroyed || !enabled || isOwnedNode(ev?.target)) return;
      if (items.length > 0 && readComposerText().length > 0) {
        clearDispatchTimer();
        lastSkipReason = 'composer-occupied';
        lastSkipDetail = 'composer-draft';
        renderBar();
      }
    }, true);

    addL(doc, 'pointerdown', (ev) => {
      if (destroyed || !openMoreId || !listEl) return;
      const t = ev?.target;
      if (t && typeof listEl.contains === 'function' && listEl.contains(t)) {
        const moreEl = t.closest?.('[data-queue-more-menu],[data-ag-sag-act="queue-more"]');
        if (moreEl) return;
      }
      openMoreId = null;
      renderBar();
    }, true);

    function getItems() {
      if (destroyed) return [];
      refreshCascade(false);
      return cloneItems(items);
    }

    function getDebugState() {
      return {
        enabled,
        destroyed,
        paused,
        panelOpen,
        cascadeId: currentCid,
        itemCount: items.length,
        items: cloneItems(items),
        lastSkipReason,
        autoPaused:
          lastSkipReason === 'submit-unconfirmed' ||
          lastSkipReason === 'composer-occupied' ||
          lastSkipReason === 'blocking-approval' ||
          lastSkipReason === 'spec-write-lock' ||
          lastSkipReason === 'native-queue-active',
        dispatchedCount,
        lastDispatchedItem: lastDispatchedItem ? { ...lastDispatchedItem } : null,
        barMounted: Boolean(barEl && barEl.isConnected !== false),
        barVisible: Boolean(barEl && !barEl.hidden),
        pendingTimer: Boolean(dispatchTimer),
        observing: Boolean(observer || domBusUnsub),
      };
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      enabled = false;
      clearDispatchTimer();
      clearRemoveUndo();
      clearFeedback();
      stopObserver();
      while (listeners.length) {
        try { listeners.pop()(); } catch {}
      }
      removeOwnedDom();
      items = [];
    }

    refreshCascade(true);
    if (enabled) {
      startObserver();
      renderBar();
    }

    return {
      enqueue,
      enqueueFromTemplate,
      editItem,
      remove,
      move,
      moveToTop,
      clear,
      setPaused,
      setEnabled,
      togglePanel,
      sync,
      flushIfReady,
      getItems,
      getDebugState,
      destroy,
    };
  }

  return {
    STORAGE_PREFIX,
    MAX_QUEUE_ITEMS,
    MAX_ITEM_CHARS,
    normalizeQueueText,
    loadQueue,
    saveQueue,
    clearQueue,
    getUiStrings,
    createPromptQueueController,
  };
});
