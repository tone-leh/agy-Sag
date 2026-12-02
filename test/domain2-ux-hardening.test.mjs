import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const precompact = require('../packages/core/precompact-export.js');
const cleanSlate = require('../packages/core/clean-slate.js');
const compactGuard = require('../packages/core/compact-guard.js');
const handoff = require('../packages/core/recovery-handoff.js');
const draftGuard = require('../packages/core/draft-guard.js');
const promptQueue = require('../packages/core/prompt-queue.js');
const promptLib = require('../packages/core/prompt-library.js');
const readingNav = require('../packages/core/reading-nav.js');
const bookmarkVault = require('../packages/core/bookmark-vault.js');
const outlineBm = require('../packages/core/outline-bookmarks.js');
const i18n = require('../packages/core/i18n.js');

function createMockStorage() {
  const map = new Map();
  return {
    get length() { return map.size; },
    key: (i) => Array.from(map.keys())[i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function createMiniDom() {
  const matches = (el, selList) =>
    String(selList || '').split(',').some((raw) => {
      const s = raw.trim();
      if (!s || s.startsWith(':not(')) return false;
      const base = s.split(':')[0];
      let rest = base;
      const tm = rest.match(/^[a-zA-Z0-9-]+/);
      if (tm) {
        if (el.tagName !== tm[0].toUpperCase()) return false;
        rest = rest.slice(tm[0].length);
      }
      if (rest.startsWith('#')) {
        if (el.id !== rest.slice(1).split(/[.[]/)[0]) return false;
      }
      for (const m of rest.matchAll(/\.([a-zA-Z0-9_-]+)/g)) {
        if (!el.classList.contains(m[1])) return false;
      }
      for (const m of rest.matchAll(/\[([^\]=*]+)(\*)?(?:="([^"]*)")?\]/g)) {
        const val = el.getAttribute(m[1]);
        if (val === null) return false;
        if (m[3] !== undefined) {
          if (m[2] === '*') { if (!val.includes(m[3])) return false; }
          else if (val !== m[3]) return false;
        }
      }
      return true;
    });

  const docListeners = new Map();
  const makeEl = (tag) => {
    const attrs = new Map();
    const cls = new Set();
    const ls = new Map();
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      nodeType: 1,
      id: '',
      value: '',
      get hidden() { return attrs.has('hidden'); },
      set hidden(v) {
        if (v) attrs.set('hidden', '');
        else attrs.delete('hidden');
      },
      disabled: false,
      style: {},
      _text: '',
      children: [],
      parentElement: null,
      get parentNode() { return el.parentElement; },
      get isConnected() {
        let p = el;
        while (p) { if (p === doc.documentElement) return true; p = p.parentElement; }
        return false;
      },
      get firstChild() { return el.children[0] || null; },
      get className() { return [...cls].join(' '); },
      set className(v) {
        cls.clear();
        String(v || '').split(/\s+/).filter(Boolean).forEach((c) => cls.add(c));
      },
      classList: {
        add: (...a) => a.forEach((c) => c && cls.add(c)),
        remove: (...a) => a.forEach((c) => cls.delete(c)),
        contains: (c) => cls.has(c),
        clear: () => cls.clear(),
      },
      get textContent() { return el.children.length ? el._text + el.children.map((c) => c.textContent).join('') : el._text; },
      set textContent(v) { el._text = String(v ?? ''); el.children.length = 0; },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === 'id') el.id = String(v);
        if (k === 'hidden') el.hidden = true;
        if (k === 'value') el.value = String(v);
      },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) {
        attrs.delete(k);
        if (k === 'hidden') el.hidden = false;
      },
      appendChild(c) {
        if (!c) return c;
        if (c.parentElement) c.remove();
        c.parentElement = el;
        el.children.push(c);
        return c;
      },
      insertBefore(c, ref) {
        if (!c) return c;
        if (c.parentElement) c.remove();
        c.parentElement = el;
        const i = el.children.indexOf(ref);
        if (i >= 0) el.children.splice(i, 0, c);
        else el.children.push(c);
        return c;
      },
      removeChild(c) {
        el.children = el.children.filter((x) => x !== c);
        if (c) c.parentElement = null;
        return c;
      },
      remove() { if (el.parentElement) el.parentElement.removeChild(el); },
      contains(target) {
        let cur = target;
        while (cur) { if (cur === el) return true; cur = cur.parentElement; }
        return false;
      },
      closest(sel) {
        let cur = el;
        while (cur) { if (matches(cur, sel)) return cur; cur = cur.parentElement; }
        return null;
      },
      querySelectorAll(sel) {
        const out = [];
        const walk = (n) => {
          for (const c of n.children || []) {
            if (matches(c, sel)) out.push(c);
            walk(c);
          }
        };
        walk(el);
        return out;
      },
      querySelector(sel) { return el.querySelectorAll(sel)[0] || null; },
      addEventListener(ev, fn) {
        if (!ls.has(ev)) ls.set(ev, new Set());
        ls.get(ev).add(fn);
      },
      removeEventListener(ev, fn) { ls.get(ev)?.delete(fn); },
      dispatchEvent(ev) {
        const e = typeof ev === 'string' ? { type: ev, target: el } : { target: el, ...ev };
        for (const fn of ls.get(e.type) || []) fn(e);
      },
      focus() { doc.activeElement = el; },
      click() {
        if (el.disabled) return;
        for (const fn of ls.get('click') || []) {
          fn({ target: el, preventDefault() {}, stopPropagation() {} });
        }
      },
      scrollIntoView() {},
    };
    return el;
  };

  const doc = {
    hidden: false,
    activeElement: null,
    documentElement: null,
    head: null,
    body: null,
    createElement: makeEl,
    querySelectorAll: (s) => doc.documentElement.querySelectorAll(s),
    querySelector: (s) => doc.documentElement.querySelector(s),
    addEventListener(ev, fn) {
      if (!docListeners.has(ev)) docListeners.set(ev, new Set());
      docListeners.get(ev).add(fn);
    },
    removeEventListener(ev, fn) { docListeners.get(ev)?.delete(fn); },
    dispatchEvent(ev) {
      for (const fn of docListeners.get(ev.type) || []) fn(ev);
    },
  };
  doc.documentElement = makeEl('html');
  doc.documentElement.setAttribute('lang', 'zh-CN');
  doc.head = makeEl('head');
  doc.body = makeEl('body');
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  return { doc, makeEl };
}

test('Domain2-1: precompactExport isolates explicit pane scope, refuses all-turn fallback for empty bookmarks, and aligns turnNum with leading assistant', () => {
  const { doc, makeEl } = createMiniDom();
  const paneA = makeEl('div');
  const convA = makeEl('div');
  convA.setAttribute('data-testid', 'conversation-view');
  const intro = makeEl('div');
  intro.setAttribute('data-testid', 'agent-response');
  intro.textContent = 'Welcome intro assistant message';
  const u1 = makeEl('div');
  u1.setAttribute('data-testid', 'user-message-bubble');
  u1.textContent = 'First user question';
  const a1 = makeEl('div');
  a1.setAttribute('data-testid', 'agent-response');
  a1.textContent = 'First answer';
  convA.appendChild(intro);
  convA.appendChild(u1);
  convA.appendChild(a1);
  paneA.appendChild(convA);

  const paneB = makeEl('div');
  doc.body.appendChild(paneA);
  doc.body.appendChild(paneB);

  // Empty split pane must never leak paneA conversation
  assert.deepEqual(precompact.extractConversationTurns(doc, paneB), []);

  // Leading assistant bubble must not shift user turn 1 to turn 2
  const turns = precompact.extractConversationTurns(doc, paneA);
  assert.equal(turns.length, 1);
  assert.equal(turns[0].turnNum, 1);
  assert.equal(turns[0].user, 'First user question');

  // Strict empty bookmarks refusal under onlyBookmarked: true
  const res = precompact.buildRecapMarkdown({ turns, bookmarks: new Set(), onlyBookmarked: true, strings: i18n.getStrings('zh-CN') });
  assert.equal(res.ok, false);
  assert.equal(res.count, 0);
  assert.equal(res.emptyBookmarks, true);
});

test('Domain2-2: cleanSlate enforces exact project query parameter matching and rejects consuming handoff brief on pre-existing sidebar session', () => {
  const { doc, makeEl } = createMiniDom();
  const linkWrong = makeEl('a');
  linkWrong.setAttribute('href', '/?project=proj-10');
  const linkExact = makeEl('a');
  linkExact.setAttribute('href', '/?project=proj-1');
  doc.body.appendChild(linkWrong);
  doc.body.appendChild(linkExact);

  const found = cleanSlate.findNewConversationTrigger(doc, { location: { search: '?project=proj-1' } });
  assert.equal(found?.el, linkExact);

  const storage = createMockStorage();
  cleanSlate.savePendingClear(storage, {
    mode: 'keep',
    fromCascadeId: 'cid-a',
    knownCascadeIds: ['cid-existing-b'],
    projectId: 'proj-1',
    brief: 'handoff brief text',
  }, 1000);

  // Pre-existing session B must NOT consume the pending brief
  assert.equal(cleanSlate.consumePendingClear(storage, 'cid-existing-b', 'proj-1', 1100), null);
  assert.ok(storage.getItem(cleanSlate.PENDING_CLEAR_KEY));
  // Brand new session C consumes once
  const consumed = cleanSlate.consumePendingClear(storage, 'cid-brand-new-c', 'proj-1', 1200);
  assert.equal(consumed?.brief, 'handoff brief text');
  assert.equal(storage.getItem(cleanSlate.PENDING_CLEAR_KEY), null);
});

test('Domain2-3: compactGuard isolates recoveryBar strictly per cascadeId and drops stale async evaluateNow across session switch', async () => {
  const { doc, makeEl } = createMiniDom();
  const storage = createMockStorage();
  const conv = makeEl('div');
  conv.setAttribute('data-testid', 'conversation-view');
  const u1 = makeEl('div');
  u1.setAttribute('data-testid', 'user-message-bubble');
  u1.textContent = 'Decision A';
  conv.appendChild(u1);
  const box = makeEl('div');
  box.setAttribute('data-testid', 'agent-input-box');
  const ta = makeEl('textarea');
  box.appendChild(ta);
  doc.body.appendChild(conv);
  doc.body.appendChild(box);

  const CID_A = '11111111-2222-4333-8444-aaaaaaaaaaa1';
  const CID_B = '11111111-2222-4333-8444-bbbbbbbbbbb2';
  precompact.saveBookmarks(storage, CID_A, [1]);
  handoff.capturePreCompactSnapshot({
    doc,
    scopeEl: conv,
    storage,
    cascadeId: CID_A,
    usedPct: 82,
    strings: i18n.getStrings('zh-CN'),
  });

  let activeCid = CID_A;
  let slowResolve = null;
  let callNum = 0;
  const ctl = compactGuard.createCompactGuardController({
    win: { document: doc, localStorage: storage, Event, navigator: { language: 'zh-CN' }, addEventListener() {}, removeEventListener() {} },
    doc,
    storage,
    autoPoll: false,
    config: { modules: { compactGuard: true, sessionWatchdog: false }, compactThreshold: 80, resetDropPct: 20, compactTriggerMode: 'confirm' },
    getContextSnapshot: () => {
      callNum += 1;
      if (callNum === 1) {
        return { cascadeId: CID_A, usedFraction: 0.45, usedTokens: 4500, maxTokens: 10000, compactedCount: 1, streaming: false, draft: '' };
      }
      if (callNum === 2) {
        return new Promise((r) => { slowResolve = r; });
      }
      return { cascadeId: activeCid, usedFraction: 0.30, usedTokens: 3000, maxTokens: 10000, compactedCount: 0, streaming: false, draft: '' };
    },
  });

  await ctl.evaluateNow();
  assert.equal(ctl.getDebugState().recoveryVisible, true, 'Recovery bar surfaces on cid-a after compaction');

  // Switch to cid-b -> recovery bar must hide immediately
  activeCid = CID_B;
  const pSlow = ctl.evaluateNow();
  const pFast = ctl.evaluateNow();
  await pFast;
  assert.equal(ctl.getDebugState().recoveryVisible, false, 'Session A recovery bar must never bleed into Session B');

  // Resolve slow stale request with 95% on cid-a -> must be ignored because evalSeq advanced
  slowResolve({ cascadeId: CID_A, usedFraction: 0.95, usedTokens: 9500, maxTokens: 10000, compactedCount: 0, streaming: false, draft: '' });
  await pSlow;
  assert.equal(ctl.getDebugState().lastSnapshot?.cascadeId, CID_B);
  ctl.destroy();
});

test('Domain2-4: draftGuard flushes on disable/destroy, preserves newlines, supports discard Undo & Esc exit from history browse', () => {
  const { doc, makeEl } = createMiniDom();
  const storage = createMockStorage();
  const CID_DG = '11111111-2222-4333-8444-ddddddddddd1';
  const conv = makeEl('div');
  conv.setAttribute('data-testid', 'conversation-view');
  conv.setAttribute('data-cascade-id', CID_DG);
  const box = makeEl('div');
  box.setAttribute('data-testid', 'agent-input-box');
  const ta = makeEl('textarea');
  box.appendChild(ta);
  doc.body.appendChild(conv);
  doc.body.appendChild(box);

  const dg = draftGuard.createDraftGuardController({
    win: { document: doc, localStorage: storage, Event, navigator: { language: 'zh-CN' }, addEventListener() {}, removeEventListener() {} },
    doc,
    storage,
    debounceMs: 5000,
    hydrationGraceMs: 0,
  });

  ta.value = 'Line 1\n  Line 2';
  ta.dispatchEvent({ type: 'input' });
  // Disable before debounce fires -> must flush immediately and preserve multiline text
  dg.setEnabled(false);
  assert.equal(draftGuard.loadDraft(storage, CID_DG)?.text, 'Line 1\n  Line 2');
  assert.equal(doc.querySelector('[data-testid="ag-sg-draft-bar"]'), null, 'Disabling must remove draft bar DOM');

  // Re-enable with empty composer -> discard offers 1-click undo
  ta.value = '';
  dg.setEnabled(true);
  const bar = doc.querySelector('[data-testid="ag-sg-draft-bar"]');
  assert.ok(bar && !bar.hidden);
  doc.querySelector('[data-ag-sg-act="draft-discard"]').click();
  assert.equal(draftGuard.loadDraft(storage, CID_DG), null);
  assert.equal(bar.getAttribute('data-mode'), 'undo');
  doc.querySelector('[data-ag-sg-act="draft-restore"]').click();
  assert.equal(draftGuard.loadDraft(storage, CID_DG)?.text, 'Line 1\n  Line 2');

  // Esc during sent-history browse returns pre-browse draft
  dg.markCurrentSent(CID_DG, 'Previously sent message');
  ta.value = '';
  dg.cycleSentHistory(-1);
  assert.equal(ta.value, 'Previously sent message');
  assert.equal(dg.getDebugState().historyCursor, 0);
  ta.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault() {}, stopPropagation() {} });
  assert.equal(dg.getDebugState().historyCursor, -1);
  assert.equal(ta.value, '');
  dg.destroy();
});

test('Domain2-5: promptQueue preserves queue draft on clear(), allows collapse with items, keeps edit mode on invalid save & provides Undo', () => {
  const { doc, makeEl } = createMiniDom();
  const storage = createMockStorage();
  const conv = makeEl('div');
  conv.setAttribute('data-testid', 'conversation-view');
  conv.setAttribute('data-cascade-id', 'cid-pq-1');
  const box = makeEl('div');
  box.setAttribute('data-testid', 'agent-input-box');
  const ta = makeEl('textarea');
  box.appendChild(ta);
  doc.body.appendChild(conv);
  doc.body.appendChild(box);

  const pq = promptQueue.createPromptQueueController({
    win: { document: doc, localStorage: storage, Event, navigator: { language: 'zh-CN' } },
    doc,
    storage,
    autoObserve: false,
    isStreaming: () => true,
  });

  pq.enqueue('First queued item');
  const qInp = doc.querySelector('[data-testid="ag-sag-queue-input"]');
  qInp.value = 'Draft inside queue box';
  qInp.dispatchEvent({ type: 'input' });

  // Edit attempt with empty text must stay in edit mode with inline error
  doc.querySelector('[data-ag-sag-act="queue-edit"]').click();
  const editInp = doc.querySelector('[data-testid="ag-sag-queue-edit-input"]');
  editInp.value = '   ';
  doc.querySelector('[data-ag-sag-act="queue-edit-save"]').click();
  assert.ok(doc.querySelector('[data-testid="ag-sag-queue-edit-input"]'), 'Must stay in edit mode on invalid empty save');
  doc.querySelector('[data-ag-sag-act="queue-edit-cancel"]').click();

  // Remove item -> notice shows Undo and restores cleanly
  doc.querySelector('[data-ag-sag-act="queue-remove"]').click();
  assert.equal(pq.getItems().length, 0);
  const undoBtn = doc.querySelector('[data-ag-sag-act="queue-undo-remove"]');
  assert.ok(undoBtn);
  undoBtn.click();
  assert.equal(pq.getItems().length, 1);

  // Collapse allowed even while items exist
  const collapseBtn = doc.querySelector('[data-ag-sag-act="queue-toggle-panel"]');
  assert.equal(collapseBtn.hidden, false);
  collapseBtn.click();
  assert.equal(doc.querySelector('[data-testid="ag-sag-queue-bar"]').getAttribute('data-state'), 'collapsed');
  doc.querySelector('[data-ag-sag-act="queue-open"]').click();

  // clear() must preserve queue composer draft text
  assert.equal(doc.querySelector('[data-testid="ag-sag-queue-input"]').value, 'Draft inside queue box');
  pq.clear();
  assert.equal(pq.getItems().length, 0);
  assert.equal(doc.querySelector('[data-testid="ag-sag-queue-input"]').value, 'Draft inside queue box');
  pq.destroy();
});

test('Domain2-6: promptLibrary retains dirty editor draft across sync(), requires discard confirmation, disables queue on system slash & clears // safely', () => {
  const { doc, makeEl } = createMiniDom();
  const storage = createMockStorage();
  const box = makeEl('div');
  box.setAttribute('data-testid', 'agent-input-box');
  const ce = makeEl('div');
  ce.setAttribute('contenteditable', 'true');
  ce.setAttribute('data-lexical-editor', 'true');
  box.appendChild(ce);
  doc.body.appendChild(box);

  let selectedTarget = null;
  doc.createRange = () => {
    const r = { target: null, selectNodeContents(el) { r.target = el; }, collapse() {} };
    return r;
  };
  doc.execCommand = (cmd, _ui, txt) => {
    const t = selectedTarget || ce;
    if (cmd === 'delete') { t.textContent = ''; return true; }
    if (cmd === 'insertText') { t.textContent = String(txt ?? ''); return true; }
    return false;
  };
  const win = {
    document: doc,
    localStorage: storage,
    Event,
    navigator: { language: 'zh-CN' },
    getSelection: () => ({
      removeAllRanges() { selectedTarget = null; },
      addRange(r) { selectedTarget = r.target; },
    }),
  };

  const pl = promptLib.createPromptLibraryController({
    win,
    doc,
    storage,
    enabled: true,
    autoObserve: false,
  });

  // 1. Typing // inside contenteditable clears // and opens palette
  ce.textContent = '//';
  doc.dispatchEvent({ type: 'input', target: ce });
  assert.equal(ce.textContent, '', 'Contenteditable // trigger must clear // cleanly');
  assert.equal(pl.getDebugState().modalOpen, true);

  // 2. System /compact & /clear slash items disable +Queue button & distinguish /clear blank vs /clear
  const clearBlankRowBtn = doc.querySelector('[data-ag-sag-pl-enqueue="slash-clear"]');
  assert.equal(clearBlankRowBtn.disabled, true);
  assert.equal(promptLib.BUILTIN_SLASH_ITEMS.find((x) => x.id === 'slash-clear')?.body, '/clear blank');
  assert.equal(promptLib.BUILTIN_SLASH_ITEMS.find((x) => x.id === 'slash-clear-keep')?.body, '/clear');

  // 3. New snippet dirty draft survives sync() and triggers inline discard confirmation
  doc.querySelector('[data-testid="ag-sag-pl-new-btn"]').click();
  const tInp = doc.querySelector('[data-testid="ag-sag-pl-edit-title"]');
  tInp.value = 'Unsaved draft title';
  tInp.dispatchEvent({ type: 'input' });
  pl.sync();
  assert.equal(doc.querySelector('[data-testid="ag-sag-pl-edit-title"]').value, 'Unsaved draft title');
  doc.querySelector('[data-testid="ag-sag-pl-close"]').click();
  assert.ok(doc.querySelector('[data-testid="ag-sag-pl-discard-confirm"]'));
  assert.equal(pl.getDebugState().modalOpen, true);
  doc.querySelector('[data-testid="ag-sag-pl-confirm-discard"]').click();
  assert.equal(doc.querySelector('[data-testid="ag-sag-pl-search"]') !== null, true);
  pl.destroy();
});

test('Domain2-7: Esc honors Vault overlay stack order above Outline, Vault hides bookmark footer on History tab, and bookmark drawer renders non-nested siblings', () => {
  const { doc, makeEl } = createMiniDom();
  const storage = createMockStorage();
  const win = {
    document: doc,
    localStorage: storage,
    Event,
    navigator: { language: 'zh-CN' },
    _listeners: new Map(),
    addEventListener(ev, fn) { if (!win._listeners.has(ev)) win._listeners.set(ev, new Set()); win._listeners.get(ev).add(fn); },
    removeEventListener(ev, fn) { win._listeners.get(ev)?.delete(fn); },
    dispatchEvent(ev) { for (const fn of win._listeners.get(ev.type) || []) fn(ev); },
  };

  const CID_STACK = '11111111-2222-4333-8444-eeeeeeeeeee1';
  const conv = makeEl('div');
  conv.setAttribute('data-testid', 'conversation-view');
  conv.setAttribute('data-cascade-id', CID_STACK);
  const vp = makeEl('div');
  vp.setAttribute('data-testid', 'autoscroll-viewport');
  const u1 = makeEl('div');
  u1.setAttribute('data-testid', 'user-message-bubble');
  u1.textContent = 'Turn 1';
  const u2 = makeEl('div');
  u2.setAttribute('data-testid', 'user-message-bubble');
  u2.textContent = 'Turn 2';
  vp.appendChild(u1);
  vp.appendChild(u2);
  conv.appendChild(vp);
  doc.body.appendChild(conv);

  precompact.saveBookmarks(storage, CID_STACK, [1]);

  const bm = outlineBm.createOutlineBookmarksController({ win, doc, storage, enabled: true, autoObserve: false });
  const rnav = readingNav.createReadingNavController({ win, doc, enabled: true, autoObserve: false });
  const vault = bookmarkVault.createBookmarkVaultController({
    win,
    doc,
    storage,
    onSearchSessions: async () => ({ ok: true, results: [], scannedSessions: 0 }),
  });

  // Non-nested drawer button check
  doc.querySelector('[data-ag-sg-act="bm-drawer-toggle"]').click();
  const drawerRow = doc.querySelector('.ag-sg-bm-row');
  assert.ok(drawerRow);
  const jumpBtn = drawerRow.querySelector('button.ag-sg-bm-item');
  const unstarBtn = drawerRow.querySelector('button.ag-sg-bm-unstar');
  assert.ok(jumpBtn && unstarBtn && !jumpBtn.contains(unstarBtn), 'Bookmark jump and unstar must be sibling buttons, never nested');

  // Opening Outline closes open bookmark drawer
  rnav.openOutlineSearch();
  assert.equal(bm.getDebugState().drawerOpen, false);
  assert.equal(rnav.getDebugState().outlineOpen, true);

  // Open Vault above Outline: 1st Esc (blocked while Vault open) keeps Outline intact, closes Vault; 2nd Esc closes Outline
  vault.open();
  assert.equal(vault.getDebugState().isOpen, true);
  assert.equal(doc.querySelector('[data-testid="ag-sg-vault-modal"]')?.getAttribute('aria-modal'), 'true');
  doc.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault() {}, stopPropagation() {} });
  assert.equal(rnav.getDebugState().outlineOpen, true, 'Esc while Vault overlay open must not close Outline');
  win.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {} });
  assert.equal(vault.getDebugState().isOpen, false);
  assert.equal(rnav.getDebugState().outlineOpen, true, 'First Esc closes only Vault');
  doc.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault() {}, stopPropagation() {} });
  assert.equal(rnav.getDebugState().outlineOpen, false, 'Second Esc closes Outline after Vault closed');

  // Switch Vault tab -> bookmark footer hidden
  vault.open();
  doc.querySelector('[data-ag-sg-vault-tab="sessions"]').click();
  assert.equal(doc.querySelector('.ag-sg-vault-foot')?.querySelector('.ag-sg-actions')?.hidden, true);

  // Narrow viewport resize clamping for bookmark drawer & reading-nav outline
  win.innerWidth = 380;
  win.innerHeight = 800;
  conv.getBoundingClientRect = () => ({ left: 10, right: 200, width: 190, top: 20, bottom: 700, height: 680 });
  const bmChip = doc.querySelector('[data-ag-sg-act="bm-drawer-toggle"]');
  bmChip.getBoundingClientRect = () => ({ left: 260, right: 300, width: 40, top: 24, bottom: 48, height: 24 });
  bmChip.click();
  const drawerEl = doc.querySelector('[data-testid="ag-sg-bm-drawer"]');
  const dLeft = parseInt(drawerEl.style.left, 10);
  const dWidth = parseInt(drawerEl.style.width, 10);
  assert.ok(dLeft >= 10 && dLeft + dWidth <= win.innerWidth - 10, `Bookmark drawer must stay within viewport (${dLeft}..${dLeft + dWidth})`);

  rnav.openOutlineSearch();
  win.dispatchEvent({ type: 'resize' });
  const outlineEl = doc.querySelector('[data-testid="ag-sag-rnav-outline"]');
  const oRight = parseInt(outlineEl.style.right || '0', 10);
  assert.ok(oRight <= win.innerWidth - 200 - 12, `Outline popover right offset (${oRight}) must keep panel inside narrow viewport`);

  vault.destroy();
  rnav.destroy();
  bm.destroy();
  assert.equal(win._listeners.get('resize')?.size || 0, 0, 'destroy() must clean up window resize listeners');
});
