import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { SagWatchDaemon } from '../cli/watch-daemon.mjs';
import {
  computeCoreSourcesSignature,
  getBundleInjectScript,
  getWorkbenchCoreScript,
  registerWorkbenchScenarios,
  resetWorkbenchScriptCaches,
  startWorkbenchServer,
} from '../workbench/server.mjs';

const require = createRequire(import.meta.url);
const core = require('../packages/core/index.js');
const novSynergyMod = require('../packages/core/nov-synergy.js');
const readingNavMod = require('../packages/core/reading-nav.js');

function createMiniDom() {
  const ls = new Map();
  const matches = (el, selList) =>
    selList.split(',').some((raw) => {
      const s = raw.trim();
      if (!s) return false;
      const parts = s.split(/\s+/);
      if (parts.length > 1) {
        if (!matches(el, parts[parts.length - 1])) return false;
        let p = el.parentElement;
        let idx = parts.length - 2;
        while (p && idx >= 0) {
          if (matches(p, parts[idx])) idx -= 1;
          p = p.parentElement;
        }
        return idx < 0;
      }
      if (s.startsWith('#')) return el.id === s.slice(1);
      let rest = s;
      const tm = rest.match(/^[a-zA-Z0-9-]+/);
      if (tm) {
        if (el.tagName !== tm[0].toUpperCase()) return false;
        rest = rest.slice(tm[0].length);
      }
      for (const m of rest.matchAll(/\.([a-zA-Z0-9_-]+)/g)) {
        if (!el.classList.contains(m[1])) return false;
      }
      for (const m of rest.matchAll(/\[([^\]=]+)(?:="([^"]*)")?\]/g)) {
        if (!el.hasAttribute(m[1])) return false;
        if (m[2] !== undefined && el.getAttribute(m[1]) !== m[2]) return false;
      }
      return true;
    });

  const makeEl = (tag) => {
    const attrs = new Map();
    const cls = new Set();
    const listeners = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      nodeType: 1,
      id: '',
      value: '',
      type: '',
      hidden: false,
      style: {},
      children: [],
      parentElement: null,
      parentNode: null,
      scrollTop: 0,
      scrollHeight: 400,
      clientHeight: 400,
      scrollIntoView: () => {},
      get childNodes() {
        return el.children;
      },
      get firstChild() {
        return el.children[0] || null;
      },
      get isConnected() {
        let p = el;
        while (p) {
          if (p === doc.documentElement) return true;
          p = p.parentElement;
        }
        return false;
      },
      set textContent(v) {
        const str = v == null ? '' : String(v);
        el.children = str
          ? [
              {
                nodeType: 3,
                nodeValue: str,
                textContent: str,
                parentElement: el,
                parentNode: el,
                get isConnected() {
                  return el.isConnected;
                },
              },
            ]
          : [];
      },
      get textContent() {
        return el.children
          .map((c) => (c.nodeType === 3 ? c.nodeValue : c.textContent))
          .join('');
      },
      get innerText() {
        return el.textContent;
      },
      set className(v) {
        cls.clear();
        for (const t of String(v || '').split(/\s+/)) if (t) cls.add(t);
      },
      get className() {
        return [...cls].join(' ');
      },
      classList: {
        add: (...names) => names.forEach((n) => n && cls.add(n)),
        remove: (...names) => names.forEach((n) => cls.delete(n)),
        contains: (n) => cls.has(n),
        toggle: (n, force) => (force === undefined ? (cls.has(n) ? (cls.delete(n), false) : (cls.add(n), true)) : (force ? cls.add(n) : cls.delete(n), Boolean(force))),
      },
      setAttribute: (k, v) => {
        const ks = String(k);
        const vs = String(v);
        attrs.set(ks, vs);
        if (ks === 'id') el.id = vs;
        if (ks === 'class') el.className = vs;
      },
      getAttribute: (k) => (attrs.has(String(k)) ? attrs.get(String(k)) : null),
      hasAttribute: (k) => attrs.has(String(k)),
      removeAttribute: (k) => attrs.delete(String(k)),
      appendChild: (c) => {
        if (!c) return c;
        if (c.parentElement) c.parentElement.removeChild?.(c);
        c.parentElement = el;
        c.parentNode = el;
        el.children.push(c);
        return c;
      },
      insertBefore: (c, ref) => {
        if (!c) return c;
        if (c.parentElement) c.parentElement.removeChild?.(c);
        const idx = ref ? el.children.indexOf(ref) : -1;
        c.parentElement = el;
        c.parentNode = el;
        if (idx >= 0) el.children.splice(idx, 0, c);
        else el.children.push(c);
        return c;
      },
      removeChild: (c) => {
        const idx = el.children.indexOf(c);
        if (idx >= 0) {
          el.children.splice(idx, 1);
          c.parentElement = null;
          c.parentNode = null;
        }
        return c;
      },
      remove: () => el.parentElement?.removeChild?.(el),
      addEventListener: (ev, cb) => {
        const list = listeners.get(ev) || [];
        list.push(cb);
        listeners.set(ev, list);
      },
      removeEventListener: (ev, cb) => {
        const list = listeners.get(ev) || [];
        listeners.set(ev, list.filter((x) => x !== cb));
      },
      dispatchEvent: (ev) => {
        for (const cb of listeners.get(ev?.type) || []) cb(ev);
        return true;
      },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 120, right: 640, bottom: 120 }),
      querySelectorAll: (sel) => {
        const out = [];
        const walk = (n) => {
          for (const c of n.children || []) {
            if (c.nodeType === 1 && matches(c, sel)) out.push(c);
            walk(c);
          }
        };
        walk(el);
        return out;
      },
      querySelector: (sel) => el.querySelectorAll(sel)[0] || null,
      closest: (sel) => {
        let p = el;
        while (p && p.nodeType === 1) {
          if (matches(p, sel)) return p;
          p = p.parentElement;
        }
        return null;
      },
    };
    return el;
  };

  const doc = {
    documentElement: makeEl('html'),
    head: makeEl('head'),
    body: makeEl('body'),
    hidden: false,
    activeElement: null,
    createElement: (t) => makeEl(t),
    createTextNode: (t) => ({ nodeType: 3, nodeValue: String(t || ''), textContent: String(t || '') }),
    querySelectorAll: (sel) => doc.documentElement.querySelectorAll(sel),
    querySelector: (sel) => doc.documentElement.querySelector(sel),
    getElementById: (id) => doc.querySelector(`#${id}`),
    addEventListener: () => {},
    removeEventListener: () => {},
    hasFocus: () => true,
  };
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);

  const win = {
    document: doc,
    navigator: { language: 'zh-CN', languages: ['zh-CN', 'en'] },
    localStorage: {
      getItem: (k) => (ls.has(k) ? ls.get(k) : null),
      setItem: (k, v) => ls.set(k, String(v)),
      removeItem: (k) => ls.delete(k),
    },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    addEventListener: () => {},
    removeEventListener: () => {},
    location: { href: 'http://localhost/' },
    innerWidth: 1280,
    innerHeight: 800,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  };
  win.window = win;
  return { win, doc, ls };
}

test('v1.7.2 fix 1: unrelated updateConfig calls never emit stale nov:set_locale("auto") when locale=auto resolves to zh-CN', async () => {
  const { win, doc } = createMiniDom();
  const bridgeCalls = [];
  const novTransport = {
    async request(req) {
      bridgeCalls.push(req);
      if (req.type === 'nov:get_state') {
        return {
          ok: true,
          reqId: req.reqId,
          data: { installed: true, version: '1.2.0', config: { preset: 'core', locale: 'en', modules: { guard: true } } },
        };
      }
      if (req.type === 'nov:set_locale') {
        return {
          ok: true,
          reqId: req.reqId,
          data: {
            installed: true,
            version: '1.2.0',
            config: { preset: 'core', locale: req.payload?.locale || 'en', modules: { guard: true } },
          },
        };
      }
      return { ok: true, reqId: req.reqId, data: {} };
    },
  };

  const sag = core.mountSag({
    win,
    doc,
    storage: win.localStorage,
    autoObserve: false,
    novTransport,
    initialConfig: {
      hostI18nLocale: 'auto',
      modules: { hostI18n: true, novSynergy: true },
    },
  });

  try {
    await sag.novSynergy.refresh();
    assert.equal(sag.hostI18n.getDebugState().locale, 'zh-CN');
    bridgeCalls.length = 0;

    // Update an unrelated setting while hostI18nLocale stays 'auto'
    sag.updateConfig({ compactThresholdPct: 86 });
    await new Promise((r) => setTimeout(r, 20));
    const unwantedLocaleCalls = bridgeCalls.filter((c) => c.type === 'nov:set_locale');
    assert.equal(unwantedLocaleCalls.length, 0, 'Unrelated updateConfig must not trigger nov:set_locale');

    // Explicit locale change inside supported set MUST still trigger nov:set_locale
    sag.setHostLocale('ja');
    await new Promise((r) => setTimeout(r, 20));
    const jaCalls = bridgeCalls.filter((c) => c.type === 'nov:set_locale');
    assert.equal(jaCalls.length, 1);
    assert.equal(jaCalls[0].payload.locale, 'ja');
  } finally {
    sag.destroy();
  }
});

test('v1.7.2 fix 2: novSynergy.fetchFeed marks feed stale and preserves writeLockActive when available=false or request fails', async () => {
  const { win } = createMiniDom();
  let mode = 'available-false';
  const ns = novSynergyMod.createNovSynergyController({
    win,
    autoRefresh: false,
    novTransport: {
      async request(req) {
        if (req.type === 'sag:nov_feed') {
          if (mode === 'available-false') {
            return {
              ok: true,
              reqId: req.reqId,
              data: { available: false, installed: false, feed: { spec: { writeLockActive: false } } },
            };
          }
          if (mode === 'error') {
            return { ok: false, reqId: req.reqId, error: 'Snapshot temporarily locked' };
          }
        }
        return { ok: true, reqId: req.reqId, data: {} };
      },
    },
  });

  try {
    win.__agSagBridgeReceiver.onPush({
      event: 'nov:feed',
      feed: { spec: { writeLockActive: true, activeSpecId: 'spec-1', activeSpecTitle: 'Auth Spec' } },
    });
    assert.equal(ns.getFeed().spec.writeLockActive, true);
    assert.equal(ns.getFeed().stale, false);

    // available=false response must NOT clear writeLockActive or leave stale=false
    const res1 = await ns.fetchFeed();
    assert.equal(res1.ok, false);
    assert.equal(ns.getFeed().stale, true);
    assert.equal(ns.getFeed().spec.writeLockActive, true);

    // Re-confirm fresh feed, then verify error response marks stale=true
    win.__agSagBridgeReceiver.onPush({
      event: 'nov:feed',
      feed: { spec: { writeLockActive: true, activeSpecId: 'spec-1', activeSpecTitle: 'Auth Spec' } },
    });
    assert.equal(ns.getFeed().stale, false);
    mode = 'error';
    const res2 = await ns.fetchFeed();
    assert.equal(res2.ok, false);
    assert.equal(ns.getFeed().stale, true);
    assert.equal(ns.getFeed().spec.writeLockActive, true);
  } finally {
    ns.destroy();
  }
});

test('v1.7.2 fix 3: readingNav invalidates preLineCache when equal-length text changes newlines to spaces', () => {
  const { win, doc } = createMiniDom();
  const conv = doc.createElement('div');
  conv.setAttribute('data-testid', 'conversation-view');
  const reply = doc.createElement('div');
  reply.setAttribute('data-testid', 'agent-response');
  const pre = doc.createElement('pre');
  // 25 lines separated by newlines (> MIN_COLLAPSE_LINES = 20)
  const multilineText = Array.from({ length: 25 }, (_, i) => `row_${String(i).padStart(2, '0')}_aa`).join('\n');
  pre.textContent = multilineText;
  reply.appendChild(pre);
  conv.appendChild(reply);
  doc.body.appendChild(conv);

  const nav = readingNavMod.createReadingNavController({
    win,
    doc,
    enabled: true,
    collapseLines: 20,
    autoObserve: false,
  });

  try {
    nav.sync();
    assert.equal(pre.hasAttribute(readingNavMod.CODE_FOLDED_ATTR), true, 'Multiline code block must fold initially');
    assert.equal(reply.querySelectorAll(`[${readingNavMod.CODE_BAR_ATTR}="1"]`).length, 1);

    // Replace with exact same character length, single line (spaces instead of \n)
    const singleLineSameLen = multilineText.replace(/\n/g, ' ');
    assert.equal(singleLineSameLen.length, multilineText.length);
    pre.textContent = singleLineSameLen;
    nav.sync();

    assert.equal(pre.hasAttribute(readingNavMod.CODE_FOLDED_ATTR), false, 'Equal-length single-line rewrite must clear fold');
    assert.equal(reply.querySelectorAll(`[${readingNavMod.CODE_BAR_ATTR}="1"]`).length, 0, 'Stale fold bar must be removed');
  } finally {
    nav.destroy();
  }
});

test('v1.7.2 fix 4 & 5: workbench script caches do not evict each other, skip file re-reads on hit, and sag:nov_feed reflects installed state', async (t) => {
  resetWorkbenchScriptCaches();
  const readSpy = t.mock.method(fs, 'readFileSync');
  const openSpy = t.mock.method(fs, 'openSync');
  const totalReads = () => readSpy.mock.callCount() + openSpy.mock.callCount();

  const core1 = getWorkbenchCoreScript();
  const readsAfterCore1 = totalReads();
  assert.ok(readsAfterCore1 > 0);
  assert.ok(core1.length > 10000);

  const bundle1 = getBundleInjectScript();
  const readsAfterBundle1 = totalReads();
  assert.ok(readsAfterBundle1 > readsAfterCore1);
  assert.ok(bundle1.length > 50000);

  readSpy.mock.resetCalls();
  openSpy.mock.resetCalls();
  // Alternating cache hits must neither evict nor re-read source files
  const core2 = getWorkbenchCoreScript();
  const bundle2 = getBundleInjectScript();
  const core3 = getWorkbenchCoreScript();
  assert.equal(core2, core1);
  assert.equal(core3, core1);
  assert.equal(bundle2, bundle1);
  assert.equal(totalReads(), 0, 'Warm core & bundle script caches must invoke 0 file read/open calls');

  readSpy.mock.restore();
  openSpy.mock.restore();

  // Also verify workbench HTML exposes 4 combo scenario hooks and fixes compactGuardChk / sag:nov_feed
  const srv = await startWorkbenchServer(0);
  try {
    const port = srv.address().port;
    const html = await (await fetch(`http://127.0.0.1:${port}/`)).text();
    assert.ok(html.includes('data-testid="sim-combo-scenarios"'));
    assert.ok(html.includes('id="btn-scenario-i18n-9"'));
    assert.ok(html.includes('id="btn-scenario-narrow-code-thought"'));
    assert.ok(html.includes('id="btn-scenario-prism-hot"'));
    assert.ok(html.includes('id="btn-scenario-nov-fault"'));
    assert.equal(
      html.includes('compactGuard: compactGuardChk.checked, themeStudio: true'),
      false,
      'compactGuardChk change handler must not force-enable themeStudio'
    );
    assert.ok(html.includes('if (!simNov.installed) {'), 'sag:nov_feed simulator must return unavailable when uninstalled');
  } finally {
    srv.close();
  }
});

test('v1.7.2 fix 6: open companion <details> never infinite-loops novSynergy.refresh when bridgeConnected=true & installed=false', async () => {
  const { win, doc } = createMiniDom();
  let refreshCount = 0;
  const sag = core.mountSag({
    win,
    doc,
    storage: win.localStorage,
    autoObserve: false,
    novTransport: {
      async request(req) {
        if (req.type === 'nov:get_state') {
          refreshCount += 1;
          return { ok: true, reqId: req.reqId, data: { installed: false, version: null, config: {} } };
        }
        return { ok: true, reqId: req.reqId, data: {} };
      },
    },
    initialConfig: {
      hostI18nLocale: 'en',
      modules: { hostI18n: false, novSynergy: true },
    },
  });

  try {
    await sag.novSynergy.refresh();
    refreshCount = 0;
    sag.prismBridge.openDrawer('nov');
    await new Promise((r) => setTimeout(r, 40));

    // Simulate Chromium queued native <details> toggle events arriving while installed=false & bridgeConnected=true
    const drawer = doc.querySelector('[data-testid="ag-sag-settings-drawer"]');
    const companionDetails = drawer?.querySelector('[data-ag-sag-setting="nov"]');
    assert.ok(companionDetails, 'Companion <details> must render inside drawer');
    for (let i = 0; i < 5; i += 1) {
      companionDetails.open = true;
      companionDetails.dispatchEvent({ type: 'toggle' });
      await new Promise((r) => setTimeout(r, 10));
    }
    // Also exercise closed -> open transition while installed=false & bridgeConnected=true
    companionDetails.open = false;
    companionDetails.dispatchEvent({ type: 'toggle' });
    companionDetails.open = true;
    companionDetails.dispatchEvent({ type: 'toggle' });
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(refreshCount, 0, 'Already-connected uninstalled bridge must not loop novSynergy.refresh on <details> toggle');
  } finally {
    sag.destroy();
  }
});

test('v1.7.2 fix 7: WatchDaemon syncNovFeedToBridges unavailable/error preserves writeLockActive across promptQueue', async () => {
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-sag-v172-wd-'));
  const dataDir = path.join(tmpHome, '.agy-nov-data');
  fs.mkdirSync(path.join(dataDir, 'spec'), { recursive: true });
  const { win, doc } = createMiniDom();
  let dispatchedCount = 0;

  // Seed active writeLock snapshot
  fs.writeFileSync(
    path.join(dataDir, 'spec', 'state.json'),
    JSON.stringify({
      activeSpecId: 'sp-lock',
      specs: [{ id: 'sp-lock', title: 'Locked Spec', status: 'draft', enforcePlanBeforeWrite: true }],
    }),
    'utf8'
  );

  const daemon = new SagWatchDaemon({
    novBridgeOpts: { homeDir: tmpHome, explicitDataDir: dataDir },
    enableHostBridge: true,
  });

  const sag = core.mountSag({
    win,
    doc,
    storage: win.localStorage,
    autoObserve: false,
    promptQueueDispatchDelayMs: 5,
    onPromptQueueDispatch: () => {
      dispatchedCount += 1;
      return { ok: true };
    },
    initialConfig: {
      hostI18nLocale: 'en',
      modules: { hostI18n: false, promptQueue: true, novSynergy: true },
    },
  });

  const fakeSession = {
    isMainContextReady: () => true,
    isOpen: () => true,
    push(event, data) {
      win.__agSagBridgeReceiver.onPush({ event, ...(data || {}) });
      return true;
    },
  };

  try {
    daemon.bridgeSessions.set('win-1', fakeSession);
    // Push initial locked snapshot via syncNovFeedToBridges(forcePush: true)
    const r1 = daemon.syncNovFeedToBridges({ forcePush: true });
    assert.equal(r1.available, true);
    assert.equal(sag.novSynergy.getFeed().spec.writeLockActive, true);

    sag.promptQueue.enqueue('Blocked while locked');
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(dispatchedCount, 0);

    // 1) All snapshots disappear -> readNovFeed returns ok:true, available:false -> MUST NOT push writeLockActive:false
    fs.unlinkSync(path.join(dataDir, 'spec', 'state.json'));
    const r2 = daemon.syncNovFeedToBridges();
    assert.equal(r2.available, false);
    assert.equal(r2.pushed, 1);
    assert.equal(sag.novSynergy.getFeed().spec.writeLockActive, true, 'Unavailable feed must preserve writeLockActive');
    assert.equal(sag.novSynergy.getFeed().stale, true);

    await new Promise((r) => setTimeout(r, 25));
    assert.equal(dispatchedCount, 0, 'promptQueue must remain blocked while lock feed is stale/unavailable');

    // 2) Corrupt/symlink snapshot -> readNovFeed returns ok:false -> pushes unavailable & preserves lock
    const outside = path.join(tmpHome, 'outside.json');
    fs.writeFileSync(outside, '{"writeLockActive":false}', 'utf8');
    fs.symlinkSync(outside, path.join(dataDir, 'spec', 'state.json'));
    const r3 = daemon.syncNovFeedToBridges();
    assert.ok(r3.error);
    assert.equal(r3.pushed, 1);
    assert.equal(sag.novSynergy.getFeed().spec.writeLockActive, true);
    assert.equal(sag.novSynergy.getFeed().stale, true);
  } finally {
    sag.destroy();
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }
});

test('v1.7.2 fix 8: novSynergy drops out-of-order fetchFeed unlock after unavailable push and older fail after newer success', async () => {
  const { win } = createMiniDom();
  const resolvers = [];
  const ns = novSynergyMod.createNovSynergyController({
    win,
    autoRefresh: false,
    novTransport: {
      request(req) {
        if (req.type === 'sag:nov_feed') {
          return new Promise((resolve) => resolvers.push({ reqId: req.reqId, resolve }));
        }
        return Promise.resolve({ ok: true, reqId: req.reqId, data: {} });
      },
    },
  });

  try {
    win.__agSagBridgeReceiver.onPush({
      event: 'nov:feed',
      available: true,
      feed: { spec: { writeLockActive: true, activeSpecId: 's1', activeSpecTitle: 'Locked' } },
    });
    assert.equal(ns.getFeed().spec.writeLockActive, true);

    // 1) In-flight req1 starts, then unavailable push advances feedPushGen, then req1 tries to unlock -> MUST ignore
    const p1 = ns.fetchFeed();
    win.__agSagBridgeReceiver.onPush({ event: 'nov:feed', available: false, stale: true, feed: null });
    assert.equal(ns.getFeed().stale, true);
    resolvers.shift().resolve({
      ok: true,
      data: { available: true, feed: { spec: { writeLockActive: false, activeSpecId: 's1' } } },
    });
    await p1;
    assert.equal(ns.getFeed().spec.writeLockActive, true, 'Older unlock must not overwrite unavailable push');
    assert.equal(ns.getFeed().stale, true);

    // 2) req2 starts (will fail late), req3 starts and succeeds first -> req2 late failure MUST NOT mark req3 stale
    const p2 = ns.fetchFeed();
    const p3 = ns.fetchFeed();
    const entry2 = resolvers.shift();
    const entry3 = resolvers.shift();
    entry3.resolve({
      ok: true,
      data: { available: true, feed: { spec: { writeLockActive: false, activeSpecId: 's1' } } },
    });
    await p3;
    assert.equal(ns.getFeed().spec.writeLockActive, false);
    assert.equal(ns.getFeed().stale, false);

    entry2.resolve({ ok: false, error: 'Stale error from older request' });
    await p2;
    assert.equal(ns.getFeed().spec.writeLockActive, false);
    assert.equal(ns.getFeed().stale, false, 'Older failed fetchFeed must not mark newer successful feed stale');
  } finally {
    ns.destroy();
  }
});

test('v1.7.2 fix 9 & 10: reconnect re-fetches unlocked feed and rapid en->ja->en locale toggles converge serially', async () => {
  const { win, doc } = createMiniDom();
  let backendLocked = true;
  let currentNovLocale = 'en';
  const localeCalls = [];
  const localeHold = [];

  const sag = core.mountSag({
    win,
    doc,
    storage: win.localStorage,
    autoObserve: false,
    novTransport: {
      request(req) {
        if (req.type === 'nov:get_state') {
          return Promise.resolve({
            ok: true,
            reqId: req.reqId,
            data: { installed: true, version: '1.2.0', config: { preset: 'core', locale: currentNovLocale, modules: {} } },
          });
        }
        if (req.type === 'sag:nov_feed') {
          return Promise.resolve({
            ok: true,
            reqId: req.reqId,
            data: {
              available: true,
              feed: { spec: { writeLockActive: backendLocked, activeSpecId: 'sp1', activeSpecTitle: 'Test' } },
            },
          });
        }
        if (req.type === 'nov:set_locale') {
          const nextLoc = req.payload?.locale;
          localeCalls.push(nextLoc);
          return new Promise((resolve) => {
            localeHold.push(() => {
              currentNovLocale = nextLoc;
              resolve({
                ok: true,
                reqId: req.reqId,
                data: { installed: true, version: '1.2.0', config: { preset: 'core', locale: nextLoc, modules: {} } },
              });
            });
          });
        }
        return Promise.resolve({ ok: true, reqId: req.reqId, data: {} });
      },
    },
    initialConfig: {
      hostI18nLocale: 'en',
      modules: { hostI18n: true, novSynergy: true },
    },
  });

  try {
    // 1) Initial connect fetches locked feed (novFeedFetched=true), then disconnects, unlocks offline, reconnects
    await sag.novSynergy.refresh();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(sag.novSynergy.getFeed().spec.writeLockActive, true);

    backendLocked = false;
    win.__agSagBridgeReceiver.onPush({ event: 'nov:disconnected', error: 'Restarting' });
    assert.equal(sag.novSynergy.getFeed().writeLockActive ?? sag.novSynergy.getFeed().spec.writeLockActive, true);
    assert.equal(sag.novSynergy.getFeed().stale, true);

    win.__agSagBridgeReceiver.onPush({
      event: 'nov:state',
      initial: true,
      state: { installed: true, version: '1.2.0', config: { preset: 'core', locale: 'en', modules: {} } },
    });
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(sag.novSynergy.getFeed().spec.writeLockActive, false, 'Reconnect must re-fetch feed and apply unlock');
    assert.equal(sag.novSynergy.getFeed().stale, false);

    // 2) Rapid en -> ja -> en serializes RPCs so backend itself settles at 'en' (confirmed via refresh())
    sag.setHostLocale('ja');
    sag.setHostLocale('en');
    assert.deepEqual(localeCalls, ['ja'], 'Second locale write must wait behind in-flight RPC');
    localeHold.shift()();
    await new Promise((r) => setTimeout(r, 15));
    assert.deepEqual(localeCalls, ['ja', 'en']);
    localeHold.shift()();
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(currentNovLocale, 'en', 'Backend must receive trailing "en" AFTER "ja"');
    await sag.novSynergy.refresh();
    assert.equal(sag.novSynergy.getState().config.locale, 'en');

    // 3) fr in-flight + ja queued -> disconnect -> switch to unsupported ru -> reconnect -> settling fr MUST NOT send queued ja!
    localeCalls.length = 0;
    sag.setHostLocale('fr');
    sag.setHostLocale('ja');
    assert.deepEqual(localeCalls, ['fr']);
    win.__agSagBridgeReceiver.onPush({ event: 'nov:disconnected', error: 'Offline' });
    sag.setHostLocale('ru');
    win.__agSagBridgeReceiver.onPush({
      event: 'nov:state',
      initial: true,
      state: { installed: true, version: '1.2.0', config: { preset: 'core', locale: currentNovLocale, modules: {} } },
    });
    localeHold.shift()();
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(localeCalls, ['fr'], 'Disconnect + unsupported ru switch must drop queued ja even when fr settles post-reconnect');
    assert.equal(currentNovLocale, 'fr');
  } finally {
    sag.destroy();
  }
});

test('v1.7.2 fix 11: readingNav strips attrs/bars when <pre> moves to non-target container or target vanishes, re-parents across valid containers, and checks stat ino/ctimeMs', (t) => {
  const { win, doc } = createMiniDom();
  const conv = doc.createElement('div');
  conv.setAttribute('data-testid', 'conversation-view');
  const reply1 = doc.createElement('div');
  reply1.setAttribute('data-testid', 'agent-response');
  const nonTarget = doc.createElement('div');
  const pre = doc.createElement('pre');
  pre.textContent = Array.from({ length: 24 }, (_, i) => `const line_${i} = ${i};`).join('\n');
  reply1.appendChild(pre);
  conv.appendChild(reply1);
  doc.body.appendChild(conv);
  doc.body.appendChild(nonTarget);

  const nav = readingNavMod.createReadingNavController({
    win,
    doc,
    enabled: true,
    collapseLines: 20,
    autoObserve: false,
  });
  nav.sync();
  assert.equal(pre.hasAttribute(readingNavMod.CODE_FOLDED_ATTR), true);
  assert.equal(reply1.querySelectorAll(`[${readingNavMod.CODE_BAR_ATTR}="1"]`).length, 1);

  // Move folded <pre> to a non-target container -> sync() must clean bar & attributes immediately
  nonTarget.appendChild(pre);
  nav.sync();
  assert.equal(pre.hasAttribute(readingNavMod.CODE_FOLDED_ATTR), false);
  assert.equal(pre.hasAttribute(readingNavMod.CODE_ENHANCED_ATTR), false);
  assert.equal(reply1.querySelectorAll(`[${readingNavMod.CODE_BAR_ATTR}="1"]`).length, 0);

  // Put back into reply1, fold again, then re-parent to another valid container reply2
  reply1.appendChild(pre);
  nav.sync();
  assert.equal(pre.hasAttribute(readingNavMod.CODE_FOLDED_ATTR), true);
  assert.equal(reply1.querySelectorAll(`[${readingNavMod.CODE_BAR_ATTR}="1"]`).length, 1);

  const reply2 = doc.createElement('div');
  reply2.setAttribute('data-testid', 'agent-response');
  conv.appendChild(reply2);
  reply2.appendChild(pre);
  nav.sync();
  assert.equal(pre.hasAttribute(readingNavMod.CODE_FOLDED_ATTR), true);
  assert.equal(reply1.querySelectorAll(`[${readingNavMod.CODE_BAR_ATTR}="1"]`).length, 0);
  const movedBars = reply2.querySelectorAll(`[${readingNavMod.CODE_BAR_ATTR}="1"]`);
  assert.equal(movedBars.length, 1);
  assert.equal(movedBars[0].parentElement, reply2);

  doc.body.removeChild(conv);
  nav.sync();
  assert.equal(pre.hasAttribute(readingNavMod.CODE_FOLDED_ATTR), false);
  assert.equal(pre.hasAttribute(readingNavMod.CODE_ENHANCED_ATTR), false);
  nav.destroy();

  // Workbench stat signature detects equal mtimeMs/size when ino & ctimeMs change
  const origStatSync = fs.statSync;
  let fakeIno = 1001;
  let fakeCtime = 1700000000000;
  const statSpy = t.mock.method(fs, 'statSync', (p, opts) => {
    const real = origStatSync.call(fs, p, opts);
    return { ...real, dev: 1, ino: fakeIno, ctimeMs: fakeCtime, mtimeMs: 1700000000000, size: 1234 };
  });
  try {
    const s1 = computeCoreSourcesSignature();
    fakeIno = 2002;
    fakeCtime = 1700000009999;
    const s2 = computeCoreSourcesSignature();
    assert.notEqual(s1, s2, 'Signature must distinguish inode/ctimeMs changes even with identical mtimeMs and size');
  } finally {
    statSpy.mock.restore();
  }
});

test('v1.7.2 fix 12: partial Spec disappearance while Guard stays preserves lock across Daemon push & RPC, versioned failure drops older fail, and initial handshake bypasses in-flight guard', async () => {
  // 1) Guard audit remains while spec/state.json disappears -> writeLockActive preserved as stale:true
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-sag-v172-partial-'));
  const dataDir = path.join(tmpHome, '.agy-nov-data');
  fs.mkdirSync(path.join(dataDir, 'guard'), { recursive: true });
  fs.mkdirSync(path.join(dataDir, 'spec'), { recursive: true });
  fs.writeFileSync(path.join(dataDir, 'guard', 'audit.json'), JSON.stringify([{ ts: '2026-11-30T00:00:00Z', decision: 'blocked' }]), 'utf8');
  fs.writeFileSync(
    path.join(dataDir, 'spec', 'state.json'),
    JSON.stringify({
      activeSpecId: 'sp1',
      specs: [{ id: 'sp1', title: 'Locked', status: 'draft', enforcePlanBeforeWrite: true }],
    }),
    'utf8'
  );

  const daemon = new SagWatchDaemon({ novBridgeOpts: { homeDir: tmpHome, explicitDataDir: dataDir }, enableHostBridge: true });
  const { win, doc } = createMiniDom();
  let dispatches = 0;
  const sag = core.mountSag({
    win,
    doc,
    storage: win.localStorage,
    autoObserve: false,
    promptQueueDispatchDelayMs: 5,
    onPromptQueueDispatch: () => {
      dispatches += 1;
      return { ok: true };
    },
    initialConfig: { hostI18nLocale: 'en', modules: { hostI18n: false, promptQueue: true, novSynergy: true } },
  });
  const fakeSess = {
    isMainContextReady: () => true,
    isOpen: () => true,
    push: (event, data) => {
      win.__agSagBridgeReceiver.onPush({ event, ...(data || {}) });
      return true;
    },
  };

  try {
    daemon.bridgeSessions.set('w1', fakeSess);
    daemon.syncNovFeedToBridges({ forcePush: true });
    assert.equal(sag.novSynergy.getFeed().spec.writeLockActive, true);
    sag.promptQueue.enqueue('Must stay locked');

    // Remove ONLY spec/state.json while guard/audit.json stays intact!
    fs.unlinkSync(path.join(dataDir, 'spec', 'state.json'));
    const syncOut = daemon.syncNovFeedToBridges();
    assert.equal(syncOut.available, true);
    assert.equal(syncOut.feed.spec.available, false);
    assert.equal(sag.novSynergy.getFeed().spec.writeLockActive, true, 'Missing spec with Guard intact must preserve writeLockActive');
    assert.equal(sag.novSynergy.getFeed().stale, true);
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(dispatches, 0);
  } finally {
    sag.destroy();
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }

  // 2) Pre-reconnect in-flight fetchFeed + version 9 error vs version 10 fresh feed
  const { win: w2, doc: d2 } = createMiniDom();
  let feedCall = 0;
  const pendingFeeds = [];
  const sag2 = core.mountSag({
    win: w2,
    doc: d2,
    storage: w2.localStorage,
    autoObserve: false,
    novTransport: {
      request(req) {
        if (req.type === 'sag:nov_feed') {
          feedCall += 1;
          return new Promise((resolve) => pendingFeeds.push({ call: feedCall, resolve }));
        }
        return Promise.resolve({ ok: true, reqId: req.reqId, data: {} });
      },
    },
    initialConfig: { hostI18nLocale: 'en', modules: { hostI18n: false, novSynergy: true } },
  });

  try {
    // Trigger handshake #1 -> feedCall #1 in flight; then disconnect & reconnect initial handshake #2 -> MUST fire feedCall #2!
    w2.__agSagBridgeReceiver.onPush({ event: 'nov:state', initial: true, state: { installed: true, version: '1.2.0', config: {} } });
    assert.equal(feedCall, 1);
    w2.__agSagBridgeReceiver.onPush({ event: 'nov:disconnected', error: 'Drop' });
    w2.__agSagBridgeReceiver.onPush({ event: 'nov:state', initial: true, state: { installed: true, version: '1.2.0', config: {} } });
    assert.equal(feedCall, 2, 'Initial reconnect handshake must bypass stale novFeedInFlight and dispatch a fresh fetchFeed');

    // Handshake #2 returns version 10 unlocked feed first
    pendingFeeds[1].resolve({ ok: true, data: { version: 10, available: true, feed: { spec: { available: true, writeLockActive: false } } } });
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(sag2.novSynergy.getFeed().spec.writeLockActive, false);
    assert.equal(sag2.novSynergy.getFeed().stale, false);

    // Pre-reconnect version 9 failure resolves late -> MUST NOT mark version 10 stale!
    pendingFeeds[0].resolve({ ok: false, version: 9, error: 'Stale v9 timeout' });
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(sag2.novSynergy.getFeed().stale, false);
    assert.equal(sag2.novSynergy.getFeed().spec.writeLockActive, false);
  } finally {
    sag2.destroy();
  }
});

test('v1.7.2 fix 13: feed-snapshot spec.setupState="needs_setup" preserves writeLock via push+RPC, and workbench scenario runners handle 75ms i18n delay & paused user queue', async () => {
  // 1) Aggregated feed-snapshot with spec.setupState='needs_setup' & guard present -> preserves prior writeLockActive across both push & RPC
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-sag-v172-snap-'));
  const dataDir = path.join(tmpHome, '.agy-nov-data');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(
    path.join(dataDir, 'feed-snapshot.json'),
    JSON.stringify({
      version: 1,
      summary: {
        guard: { blockedCount: 1, setupState: 'ready' },
        spec: { enabled: true, specsCount: 1, writeLockActive: true, activeSpecId: 'sp1', setupState: 'ready' },
      },
    }),
    'utf8'
  );

  const daemon = new SagWatchDaemon({ novBridgeOpts: { homeDir: tmpHome, explicitDataDir: dataDir }, enableHostBridge: true });
  const { win, doc } = createMiniDom();
  let dispatches = 0;
  const sag = core.mountSag({
    win,
    doc,
    storage: win.localStorage,
    autoObserve: false,
    promptQueueDispatchDelayMs: 5,
    onPromptQueueDispatch: () => {
      dispatches += 1;
      return { ok: true };
    },
    novTransport: (req) => daemon._handleHostBridgePayload(JSON.stringify(req)),
    initialConfig: { hostI18nLocale: 'en', modules: { hostI18n: false, promptQueue: true, novSynergy: true } },
  });
  const sess = {
    isMainContextReady: () => true,
    isOpen: () => true,
    push: (event, data) => {
      win.__agSagBridgeReceiver.onPush({ event, ...(data || {}) });
      return true;
    },
  };

  try {
    daemon.bridgeSessions.set('s1', sess);
    daemon.syncNovFeedToBridges({ forcePush: true });
    assert.equal(sag.novSynergy.getFeed().spec.writeLockActive, true);
    sag.promptQueue.enqueue('Blocked while spec locked');

    // Rewrite feed-snapshot as if spec/state.json vanished (needs_setup) while guard stays ready
    fs.writeFileSync(
      path.join(dataDir, 'feed-snapshot.json'),
      JSON.stringify({
        version: 1,
        summary: {
          guard: { blockedCount: 2, setupState: 'ready' },
          spec: { enabled: true, specsCount: 0, writeLockActive: false, activeSpecId: null, setupState: 'needs_setup' },
        },
      }),
      'utf8'
    );
    const pushRes = daemon.syncNovFeedToBridges();
    assert.equal(pushRes.feed.spec.available, false);
    assert.equal(sag.novSynergy.getFeed().spec.writeLockActive, true, 'Push with needs_setup must preserve prior writeLockActive');
    assert.equal(sag.novSynergy.getFeed().stale, true);

    const rpcRes = await sag.novSynergy.fetchFeed();
    assert.equal(rpcRes.ok, true);
    assert.equal(sag.novSynergy.getFeed().spec.writeLockActive, true, 'RPC with needs_setup must preserve prior writeLockActive');
    assert.equal(sag.novSynergy.getFeed().stale, true);
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(dispatches, 0);
  } finally {
    sag.destroy();
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }

  // 2) Workbench scenario runners under 75ms async extPack load & pre-existing paused user queue item
  const { win: w3, doc: d3 } = createMiniDom();
  globalThis.Event = globalThis.Event || function Event(t) { return { type: t }; };
  const simEl = d3.createElement('span');
  simEl.id = 'sim-ui-sync-ext';
  simEl.textContent = 'Compact conversation history to free up context';
  d3.body.appendChild(simEl);

  const simNov = { installed: true, bridgeOffline: false, version: '1.2.0', config: { preset: 'core', locale: 'en', modules: {} } };
  const dispatchedIds = new Set();
  const dispatchedTexts = [];
  const fakePackTexts = {
    de: 'Unterhaltungsverlauf komprimieren',
    ru: 'Сжать историю диалога',
    es: 'Compacta el historial',
    fr: 'Compacter historique',
    'pt-BR': 'Compactar histórico',
    ja: '会話履歴を圧縮',
    ko: '대화 기록을 압축',
    'zh-CN': '压缩对话历史',
    'zh-TW': '壓縮對話歷史',
  };

  let curLoc = 'en';
  let extLoaded = true;
  const fakeSel = {
    value: 'en',
    dispatchEvent() {
      const next = this.value;
      curLoc = next;
      if (next === 'en') {
        extLoaded = true;
        simEl.textContent = 'Compact conversation history to free up context';
      } else {
        extLoaded = false;
        setTimeout(() => {
          if (curLoc === next) {
            extLoaded = true;
            simEl.textContent = fakePackTexts[next];
          }
        }, 75);
      }
    },
  };

  const guard3 = core.mountSag({
    win: w3,
    doc: d3,
    storage: w3.localStorage,
    autoObserve: false,
    promptQueueDispatchDelayMs: 100,
    onPromptQueueDispatch: (it) => {
      dispatchedIds.add(it.id);
      dispatchedTexts.push(it.text);
      return { ok: true };
    },
    initialConfig: { hostI18nLocale: 'en', modules: { hostI18n: false, promptQueue: true, novSynergy: true } },
  });
  guard3.hostI18n.getDebugState = () => ({ enabled: true, locale: curLoc, extendedPackLoaded: extLoaded });

  try {
    const runners = registerWorkbenchScenarios({
      doc: d3,
      win: w3,
      guard: guard3,
      hostLangSel: fakeSel,
      simNov,
      simDispatchedQueueIds: dispatchedIds,
      appendLog: () => {},
      pushSimNovState: () => {},
      refreshModuleHuds: () => {},
    });

    // Scenario 1 under 75ms async translation delay: every single locale must capture its own distinct translation!
    const s1 = await runners.runI18n9Scenario();
    for (const [loc, expectedTxt] of Object.entries(fakePackTexts)) {
      assert.equal(s1[loc], expectedTxt, `Scenario 1 must wait for ${loc} translation under 75ms delay`);
    }

    // Scenario 4 with a pre-existing paused user item: control item MUST dispatch ahead, user item stays untouched & paused!
    const userItem = guard3.promptQueue.enqueue('User pre-existing paused task');
    guard3.promptQueue.setPaused(true);
    await runners.runNovFaultScenario(); // phase 1: uninstalled
    const s4b = await runners.runNovFaultScenario(); // phase 2: writeLock block + unlocked control
    assert.equal(s4b.queueBlocked, true);
    assert.equal(s4b.unlockedDispatched, true);
    assert.equal(s4b.preservedUserItems, true);
    assert.equal(guard3.promptQueue.getDebugState().paused, true, 'User paused flag must be restored');
    assert.ok(
      guard3.promptQueue.getItems().some((x) => x.id === userItem.id),
      'Pre-existing paused user item must remain untouched'
    );
    assert.equal(dispatchedIds.has(userItem.id), false);

    // Edge case 1: Full 20/20 paused user queue -> runNovFaultScenario skips safely with 0 dispatches & all 20 items preserved
    guard3.promptQueue.setPaused(true);
    while (guard3.promptQueue.getItems().length < 20) {
      guard3.promptQueue.enqueue(`User filler item ${guard3.promptQueue.getItems().length + 1}`);
    }
    assert.equal(guard3.promptQueue.getItems().length, 20);
    const fullIdsBefore = guard3.promptQueue.getItems().map((x) => x.id);
    const dispatchesBeforeFull = dispatchedIds.size;
    await runners.runNovFaultScenario(); // phase 1: uninstalled
    const s4Full = await runners.runNovFaultScenario(); // phase 2: full queue guard
    assert.equal(s4Full.queueFullSkipped, true);
    assert.equal(s4Full.preservedUserItems, true);
    assert.equal(guard3.promptQueue.getDebugState().paused, true);
    assert.deepEqual(
      guard3.promptQueue.getItems().map((x) => x.id),
      fullIdsBefore,
      'Full 20-item paused user queue must remain 100% untouched'
    );
    assert.equal(dispatchedIds.size, dispatchesBeforeFull, 'Zero items may dispatch from full paused queue');

    // Edge case 2: Permanently unready ru extended pack -> must report ru in timedOutLocales with empty value, never German text!
    const origDispatch = fakeSel.dispatchEvent;
    fakeSel.dispatchEvent = function () {
      const next = this.value;
      if (next === 'ru') {
        curLoc = 'ru';
        extLoaded = false;
        return;
      }
      return origDispatch.call(this);
    };
    const s1Timeout = await runners.runI18n9Scenario();
    assert.equal(s1Timeout.ru, '', 'Timed-out ru pack must NOT inherit previous German translation');
    assert.ok(w3.__agSagScenarioResults.i18nLongMeta.timedOutLocales.includes('ru'));
    assert.equal(w3.__agSagScenarioResults.i18nLongMeta.allReady, false);
  } finally {
    guard3.destroy();
  }
});
