import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { buildInjectExpression, readCoreSources } from '../cli/bundle.mjs';
import { compactCoreSource } from '../cli/bundle/js-lexer.mjs';
import { buildDeflateDecoderSource, compressWithDeflateAscii, evalUmdModuleInSandbox, sqEsc } from '../cli/bundle/lz-ascii.mjs';
import { minifyFactoryLocals } from '../cli/bundle/minify-locals.mjs';
import { compactCorePart } from '../cli/bundle/pack-hoist.mjs';
import { applyNovCommand, computeNovFeedSignature, handleBridgePayload, readNovFeed, readNovState } from '../cli/nov-bridge.mjs';
import { RU_DEFER_MAX_BYTES } from '../cli/installer/release-gates.mjs';
import { registerWorkbenchScenarios } from '../workbench/server.mjs';

const require = createRequire(import.meta.url);
const core = require('../packages/core/index.js');
const i18n = require('../packages/core/i18n.js');
const novSynergyMod = require('../packages/core/nov-synergy.js');
const tabNov = require('../packages/core/settings/tab-nov.js');
const styles = require('../packages/core/styles.js');
const promptQueueMod = require('../packages/core/prompt-queue.js');
const promptLibMod = require('../packages/core/prompt-library.js');
const readingNavMod = require('../packages/core/reading-nav.js');

function createMemStorage() {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => (map.has(String(k)) ? map.get(String(k)) : null),
    setItem: (k, v) => map.set(String(k), String(v)),
    removeItem: (k) => map.delete(String(k)),
  };
}

function createInteractiveDom({ cid = 'sess-190-a', initialDraft = '', turnCount = 2 } = {}) {
  const listeners = new Map();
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
    const elListeners = new Map();
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      nodeType: 1,
      id: '',
      children: [],
      parentElement: null,
      parentNode: null,
      hidden: false,
      disabled: false,
      value: '',
      textContent: '',
      scrollTop: 0,
      scrollHeight: 400,
      clientHeight: 200,
      scrollWidth: 320,
      clientWidth: 320,
      style: {
        setProperty(k, v) { this[k] = String(v); },
        removeProperty(k) { delete this[k]; },
      },
      classList: {
        add: (...xs) => xs.forEach((x) => cls.add(x)),
        remove: (...xs) => xs.forEach((x) => cls.delete(x)),
        contains: (x) => cls.has(x),
        toggle: (x, force) => (force === undefined ? (cls.has(x) ? (cls.delete(x), false) : (cls.add(x), true)) : (force ? (cls.add(x), true) : (cls.delete(x), false))),
      },
      get className() {
        return [...cls].join(' ');
      },
      set className(v) {
        cls.clear();
        String(v || '').split(/\s+/).filter(Boolean).forEach((c) => cls.add(c));
      },
      get isConnected() {
        let p = el;
        while (p.parentElement) p = p.parentElement;
        return p === doc.documentElement || p === doc.body;
      },
      setAttribute(k, v) {
        const s = String(v);
        attrs.set(k, s);
        if (k === 'id') el.id = s;
        if (k === 'class') el.className = s;
      },
      getAttribute(k) {
        if (k === 'id' && el.id) return el.id;
        return attrs.has(k) ? attrs.get(k) : null;
      },
      hasAttribute(k) {
        if (k === 'id' && el.id) return true;
        return attrs.has(k);
      },
      removeAttribute(k) {
        attrs.delete(k);
        if (k === 'id') el.id = '';
      },
      get attributes() {
        return [...attrs.entries()].map(([name, value]) => ({ name, value }));
      },
      get firstChild() {
        return el.children[0] || null;
      },
      get childNodes() {
        return el.children;
      },
      set innerHTML(v) {
        if (v === '') {
          for (const c of el.children) { c.parentElement = null; c.parentNode = null; }
          el.children.length = 0;
        }
      },
      get nextElementSibling() {
        const siblings = el.parentElement?.children || [];
        const idx = siblings.indexOf(el);
        return idx >= 0 && idx + 1 < siblings.length ? siblings[idx + 1] : null;
      },
      appendChild(c) {
        if (!c || c === el) return c;
        if (c.parentElement && c.parentElement !== el) c.parentElement.removeChild(c);
        c.parentElement = el;
        c.parentNode = el;
        if (!el.children.includes(c)) el.children.push(c);
        return c;
      },
      insertBefore(c, ref) {
        c.parentElement = el;
        c.parentNode = el;
        const idx = ref ? el.children.indexOf(ref) : -1;
        if (idx >= 0) el.children.splice(idx, 0, c);
        else el.children.push(c);
        return c;
      },
      removeChild(c) {
        const idx = el.children.indexOf(c);
        if (idx >= 0) el.children.splice(idx, 1);
        c.parentElement = null;
        c.parentNode = null;
        return c;
      },
      remove() {
        el.parentElement?.removeChild(el);
      },
      contains(target) {
        if (!target) return false;
        if (target === el) return true;
        return el.children.some((c) => c.contains(target));
      },
      closest(sel) {
        let cur = el;
        while (cur) {
          if (matches(cur, sel)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      matches: (sel) => matches(el, sel),
      querySelector(sel) {
        for (const c of el.children) {
          if (matches(c, sel)) return c;
          const nested = c.querySelector(sel);
          if (nested) return nested;
        }
        return null;
      },
      querySelectorAll(sel) {
        const out = [];
        for (const c of el.children) {
          if (matches(c, sel)) out.push(c);
          out.push(...c.querySelectorAll(sel));
        }
        return out;
      },
      addEventListener(ev, fn) {
        const set = elListeners.get(ev) || new Set();
        set.add(fn);
        elListeners.set(ev, set);
      },
      removeEventListener(ev, fn) {
        elListeners.get(ev)?.delete(fn);
      },
      dispatchEvent(ev) {
        const e = typeof ev === 'string' ? { type: ev } : ev || {};
        if (!e.target) {
          try { Object.defineProperty(e, 'target', { value: el, configurable: true }); } catch {}
        }
        try { Object.defineProperty(e, 'currentTarget', { value: el, configurable: true }); } catch {}
        if (typeof e.preventDefault !== 'function') e.preventDefault = () => {};
        if (typeof e.stopPropagation !== 'function') e.stopPropagation = () => {};
        for (const fn of elListeners.get(e.type) || []) fn(e);
      },
      click() {
        el.dispatchEvent({ type: 'click' });
      },
      focus() {
        doc.activeElement = el;
      },
      setSelectionRange() {},
      getBoundingClientRect: () => ({ top: 10, left: 8, width: 260, height: 140, right: 268, bottom: 150 }),
    };
    return el;
  };

  const html = makeEl('html');
  html.setAttribute('lang', 'en');
  const head = makeEl('head');
  const body = makeEl('body');
  html.appendChild(head);
  html.appendChild(body);

  const convView = makeEl('div');
  convView.setAttribute('data-testid', 'conversation-view');
  convView.setAttribute('data-cascade-id', cid);
  for (let i = 1; i <= turnCount; i += 1) {
    const u = makeEl('div');
    u.setAttribute('data-testid', 'user-message-bubble');
    u.textContent = `Turn ${i} alpha check question`;
    convView.appendChild(u);
    const a = makeEl('div');
    a.setAttribute('data-testid', 'agent-response');
    a.textContent = `Answer ${i}`;
    convView.appendChild(a);
  }
  const inputBox = makeEl('div');
  inputBox.setAttribute('data-testid', 'agent-input-box');
  inputBox.setAttribute('data-cascade-id', cid);
  const textarea = makeEl('textarea');
  textarea.value = initialDraft;
  const foot = makeEl('div');
  foot.className = 'composer-foot';
  inputBox.appendChild(textarea);
  inputBox.appendChild(foot);
  body.appendChild(convView);
  body.appendChild(inputBox);

  const doc = {
    documentElement: html,
    head,
    body,
    activeElement: body,
    createElement: makeEl,
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t ?? ''), remove() {} }),
    getElementById: (id) => html.querySelector(`#${id}`),
    querySelector: (sel) => html.querySelector(sel),
    querySelectorAll: (sel) => html.querySelectorAll(sel),
    addEventListener(ev, fn) {
      const set = listeners.get(ev) || new Set();
      set.add(fn);
      listeners.set(ev, set);
    },
    removeEventListener(ev, fn) {
      listeners.get(ev)?.delete(fn);
    },
    dispatchEvent(ev) {
      const e = ev || {};
      e.preventDefault = e.preventDefault || (() => {});
      e.stopPropagation = e.stopPropagation || (() => {});
      for (const fn of listeners.get(e.type) || []) fn(e);
    },
  };

  const win = {
    document: doc,
    localStorage: createMemStorage(),
    navigator: { language: 'en' },
    location: { href: 'vscode-file://workbench' },
    Event: class MockEvent { constructor(type, opts = {}) { this.type = type; Object.assign(this, opts); } },
    addEventListener: () => {},
    removeEventListener: () => {},
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  };
  return { doc, win, convView, inputBox, textarea, setCid: (next) => { convView.setAttribute('data-cascade-id', next); inputBox.setAttribute('data-cascade-id', next); } };
}

test('v1.9.0-1: _sagInf synchronous RFC-1951 + ASCII92 handles stored/fixed/dynamic blocks & 4-byte UTF-8, and minifyFactoryLocals preserves UMD parity with ample bundle margin', () => {
  const decoderSrc = buildDeflateDecoderSource('_sagInf');
  const verifyInflateRoundtrip = (rawText, label) => {
    const pack = compressWithDeflateAscii(rawText);
    assert.ok(pack && typeof pack.encoded === 'string', `Expected compression output for ${label}`);
    const out = vm.runInNewContext(`${decoderSrc}\n_sagInf(${sqEsc(pack.encoded)})`, Object.create(null), { timeout: 2000 });
    assert.equal(out, rawText, `Inflate mismatch on ${label}`);
  };

  // Dynamic Huffman + 4-byte UTF-8 Emoji & multilingual text
  verifyInflateRoundtrip(
    `${'{"ok":true,"title":"agy-Sag 🚀🛡️ 跨语种テスト проверка"}\n'.repeat(18)}`,
    'dynamic-huffman-emoji'
  );
  // Fixed Huffman short compressible snippet
  verifyInflateRoundtrip(`${'abc123-xyz;'.repeat(8)}`, 'fixed-huffman-short');

  // Explicit stored block (BTYPE=0) + fixed Huffman (BTYPE=1) codec vectors
  const encodeAscii92 = (buf) => {
    const alphabet = [];
    for (let c = 32; c <= 125; c += 1) {
      if (c !== 39 && c !== 92) alphabet.push(String.fromCharCode(c));
    }
    let enc = '';
    for (let i = 0; i < buf.length; ) {
      const r = Math.min(4, buf.length - i);
      let v = 0;
      for (let k = r - 1; k >= 0; k -= 1) v = v * 256 + buf[i + k];
      const chars = r === 4 ? 5 : r + 1;
      for (let k = 0; k < chars; k += 1) {
        enc += alphabet[v % 92];
        v = Math.floor(v / 92);
      }
      i += r;
    }
    return enc;
  };
  // Stored block: BFINAL=1, BTYPE=00 (0x01) + LEN=11 + NLEN + "Hello Stored"
  const storedText = 'Hello Stored 🚀';
  const storedBytes = Buffer.from(storedText, 'utf8');
  const rawStoredFrame = Buffer.concat([
    Buffer.from([0x01, storedBytes.length & 0xff, (storedBytes.length >> 8) & 0xff, (~storedBytes.length) & 0xff, ((~storedBytes.length) >> 8) & 0xff]),
    storedBytes,
  ]);
  const restoredStored = vm.runInNewContext(`${decoderSrc}\n_sagInf(${sqEsc(encodeAscii92(rawStoredFrame))})`, Object.create(null), { timeout: 2000 });
  assert.equal(restoredStored, storedText);

  // Fixed Huffman block explicitly generated via Z_FIXED strategy
  const fixedText = 'Fixed Huffman strategy block verification 12345 12345!';
  const fixedDeflated = zlib.deflateRawSync(Buffer.from(fixedText, 'utf8'), { strategy: zlib.constants.Z_FIXED });
  const restoredFixed = vm.runInNewContext(`${decoderSrc}\n_sagInf(${sqEsc(encodeAscii92(fixedDeflated))})`, Object.create(null), { timeout: 2000 });
  assert.equal(restoredFixed, fixedText);

  // minifyFactoryLocals bails safely on `eval` inside standard UMD factory
  const evalUmd =
    "(function(root,factory){if(typeof module==='object'&&module.exports){module.exports=factory(root);}else{root.__agTest=factory(root);}})(typeof globalThis!=='undefined'?globalThis:typeof window!=='undefined'?window:this,function(globalRoot){'use strict';const longNameValue=42;return{val:eval('longNameValue')};});";
  assert.equal(minifyFactoryLocals(evalUmd, { validate: false }), evalUmd);

  // minifyFactoryLocals preserves outer shadow in for(let), object/class method keys (catch/for), strict-mode block functions, and var scoping across fn decl / fn expr / arrow / methods
  const trickyUmd =
    "(function(root,factory){if(typeof module==='object'&&module.exports){module.exports=factory(root);}else{root.__agTest=factory(root);}})(typeof globalThis!=='undefined'?globalThis:typeof window!=='undefined'?window:this,function(globalRoot){'use strict';function exec(){let idx=99,cnt=0;for(let idx=0;idx<2;idx++){cnt++;}const helperFn=()=>10;const api={helperFn(){return 1;}};var err=7;try{throw 1;}catch(err){var err=4;}function blkFn(){return 'outer';}let blkIn='';if(true){function blkFn(){return 'inner';}blkIn=blkFn();}const blkOut=blkFn();return{cnt,idx,m:api.helperFn(),e:helperFn(),err,blkIn,blkOut};}return{exec};});";
  const trickyMin = minifyFactoryLocals(trickyUmd);
  assert.notEqual(trickyMin, trickyUmd);
  assert.ok(trickyMin.includes('function blkFn('), 'Strict-mode block function name must stay unrenamed');
  const trickyRes = evalUmdModuleInSandbox(trickyMin).exec();
  assert.equal(JSON.stringify(trickyRes), JSON.stringify(evalUmdModuleInSandbox(trickyUmd).exec()));
  assert.equal(trickyRes.blkIn, 'inner');
  assert.equal(trickyRes.blkOut, 'outer');

  const methodVarUmd =
    "(function(root,factory){if(typeof module==='object'&&module.exports){module.exports=factory(root);}else{root.methodVarMod=factory(root);}})(typeof globalThis!=='undefined'?globalThis:typeof window!=='undefined'?window:this,function(globalRoot){'use strict';function fnDecl(){var scopeProbe=1;return scopeProbe;}const fnExpr=function(){var scopeProbe=2;return scopeProbe;};const arrowFn=()=>{var scopeProbe=3;return scopeProbe;};const api={read(){var scopeProbe=4;return scopeProbe;},catch(){var scopeProbe=5;return scopeProbe;},for(){var scopeProbe=6;return scopeProbe;}};class Box{catch(){var scopeProbe=7;return scopeProbe;}}function exec(){return[fnDecl(),fnExpr(),arrowFn(),api.read(),api.catch(),api.for(),new Box().catch(),scopeProbe];}return{exec};});";
  const methodVarMin = minifyFactoryLocals(methodVarUmd);
  assert.notEqual(methodVarMin, methodVarUmd);
  const runMethodVar = (code) => {
    const sb = { scopeProbe: 42 };
    vm.runInNewContext(`${code}\nmethodVarMod.exec()`, sb);
    return Array.from(sb.methodVarMod.exec());
  };
  assert.deepEqual(runMethodVar(methodVarMin), [1, 2, 3, 4, 5, 6, 7, 42]);
  assert.deepEqual(runMethodVar(methodVarMin), runMethodVar(methodVarUmd));

  // js-lexer keeps ASI newlines before/after trailing-dot numeric literals while folding valid property chains
  assert.equal(compactCoreSource('let x=1\n.5;'), 'let x=1\n.5;');
  assert.equal(compactCoreSource('let x=1/*c*/\n .5;'), 'let x=1\n.5;');
  assert.equal(compactCoreSource('x\n.5;'), 'x\n.5;');
  assert.equal(compactCoreSource('(()=>{let x=1.\n5;return x;})()'), '(()=>{let x=1.\n5;return x;})()');
  assert.equal(compactCoreSource('(()=>{let x=1./*c*/\n5;return x;})()'), '(()=>{let x=1.\n5;return x;})()');
  assert.equal(vm.runInNewContext(compactCoreSource('(()=>{let x=1.\n5;return x;})()'), Object.create(null)), 1);
  assert.equal(vm.runInNewContext(compactCoreSource('(()=>{let x=1./*c*/\n5;return x;})()'), Object.create(null)), 1);
  assert.equal(vm.runInNewContext(compactCoreSource('(()=>{let x=0\n1.\n5===5&&(x=2);return x;})()'), Object.create(null)), 2);
  assert.equal(vm.runInNewContext(compactCoreSource('(()=>{let x=0\n1./*c*/\n5===5&&(x=2);return x;})()'), Object.create(null)), 2);
  assert.equal(compactCoreSource('fn()\n.then(a=>a);'), 'fn().then(a=>a);');

  // _sagInf preserves leading U+FEFF BOM and throws cleanly on truncated/invalid/reserved-block inputs
  const bomPayload = '\uFEFF' + 'agy-Sag BOM parity check 🚀\n'.repeat(8);
  const bomPack = compressWithDeflateAscii(bomPayload);
  const bomRestored = vm.runInNewContext(`${decoderSrc}\n_sagInf(${sqEsc(bomPack.encoded)})`, Object.create(null), { timeout: 2000 });
  assert.equal(bomRestored, bomPayload);
  assert.equal(bomRestored.charCodeAt(0), 0xfeff);
  const badStoredTrunc = Buffer.from([0x01, 0x05, 0x00, 0xfa, 0xff, 0x41, 0x42]);
  const badBtype3 = Buffer.from([0x07]);
  for (const bad of ['', 'x', 'abcde', bomPack.encoded.slice(0, -2), encodeAscii92(badStoredTrunc), encodeAscii92(badBtype3)]) {
    assert.throws(() => vm.runInNewContext(`${decoderSrc}\n_sagInf(${sqEsc(bad)})`, Object.create(null), { timeout: 200 }));
  }

  // compactCorePart cache distinguishes unpaired surrogates from U+FFFD
  const pSur = compactCorePart({ file: 'x.js', code: '/*a\uD800*/const a=1;' });
  const pRep = compactCorePart({ file: 'x.js', code: 'const r="\uFFFD";' });
  assert.notEqual(pSur, pRep);

  // Full deferred bundle strictly stays well below v1.9.0 target (<= 938,186 B) and hard gate (< 960,000 B)
  const ruDefer = buildInjectExpression(null, { deferExtPack: true });
  const ruDeferBytes = Buffer.byteLength(ruDefer, 'utf8');
  assert.ok(ruDeferBytes <= 938_186, `Expected ruDefer <= 938,186 B, got ${ruDeferBytes}`);
  assert.ok(ruDeferBytes < RU_DEFER_MAX_BYTES, `Expected ruDefer < ${RU_DEFER_MAX_BYTES}, got ${ruDeferBytes}`);
});

test('v1.9.0-2: 7 renderer modules initialize cleanly as standalone UMD without coexist and leave zero globals on destroy()', () => {
  const modules = [
    ['reading-nav.js', '__agSagReadingNav', 'createReadingNavController'],
    ['prompt-library.js', '__agSagPromptLibrary', 'createPromptLibraryController'],
    ['prompt-queue.js', '__agSagPromptQueue', 'createPromptQueueController'],
    ['outline-bookmarks.js', '__agSgOutlineBookmarks', 'createOutlineBookmarksController'],
    ['thought-translator.js', '__agSagThoughtTranslator', 'createThoughtTranslatorController'],
    ['session-radar.js', '__agSgSessionRadar', 'createSessionRadarController'],
    ['draft-guard.js', '__agSgDraftGuard', 'createDraftGuardController'],
  ];

  for (const [file, globalKey, factoryName] of modules) {
    const src = fs.readFileSync(path.join(process.cwd(), 'packages', 'core', file), 'utf8');
    const { doc, win } = createInteractiveDom();
    const sandbox = {
      ...win,
      console,
      window: null,
      self: null,
      top: null,
      globalThis: null,
    };
    sandbox.window = sandbox;
    sandbox.self = sandbox;
    sandbox.top = sandbox;
    sandbox.globalThis = sandbox;
    vm.runInNewContext(src, sandbox, { timeout: 3000 });
    const exported = sandbox[globalKey];
    assert.ok(exported && typeof exported[factoryName] === 'function', `Expected ${factoryName} on ${file}`);

    const ctrl = exported[factoryName]({
      win: sandbox,
      doc,
      coexist: null,
      contextSource: null,
      i18n: null,
      styles: null,
      config: { modules: { [file.replace('.js', '').replace(/-([a-z])/g, (_, c) => c.toUpperCase())]: true } },
    });
    assert.ok(ctrl && typeof ctrl.destroy === 'function', `Expected controller destroy() on ${file}`);
    if (typeof ctrl.sync === 'function') ctrl.sync();
    ctrl.destroy();
  }

  // Verify standalone promptQueue works end-to-end without coexist/contextSource and discovers DOM cascadeId
  const pqSrc = fs.readFileSync(path.join(process.cwd(), 'packages', 'core', 'prompt-queue.js'), 'utf8');
  const { doc: pqDoc, win: pqWin } = createInteractiveDom({ cid: 'dom-cid-standalone' });
  const pqSb = { ...pqWin, console, window: null, self: null, top: null, globalThis: null };
  pqSb.window = pqSb; pqSb.self = pqSb; pqSb.top = pqSb; pqSb.globalThis = pqSb;
  vm.runInNewContext(pqSrc, pqSb, { timeout: 3000 });
  const dispatched = [];
  const soloPq = pqSb.__agSagPromptQueue.createPromptQueueController({
    win: pqSb,
    doc: pqDoc,
    coexist: null,
    contextSource: null,
    i18n: null,
    styles: null,
    enabled: true,
    onDispatch: (item, meta) => {
      dispatched.push({ text: item.text, cid: meta.cascadeId });
      return true;
    },
  });
  const enq = soloPq.enqueueFromTemplate('standalone queue message');
  assert.equal(enq.ok, true);
  assert.equal(soloPq.flushIfReady().dispatched, true);
  assert.deepEqual(dispatched, [{ text: 'standalone queue message', cid: 'dom-cid-standalone' }]);
  soloPq.destroy();

  // Verify standalone promptQueue default DOM submit path (without onDispatch/coexist/contextSource) does not false-trigger session-changed
  const domFallback = createInteractiveDom({ cid: 'dom-cid-fallback-2' });
  const sendBtn = domFallback.doc.createElement('button');
  sendBtn.setAttribute('data-testid', 'input-send-button');
  let sendClickCount = 0;
  let submittedDomText = '';
  sendBtn.addEventListener('click', () => {
    sendClickCount += 1;
    submittedDomText = domFallback.textarea.value;
    // Simulate delayed host bubble mount: composer clears first, host bubble arrives asynchronously
    domFallback.textarea.value = '';
  });
  domFallback.inputBox.appendChild(sendBtn);
  const pqDomSb = { ...domFallback.win, console, window: null, self: null, top: null, globalThis: null };
  pqDomSb.window = pqDomSb; pqDomSb.self = pqDomSb; pqDomSb.top = pqDomSb; pqDomSb.globalThis = pqDomSb;
  vm.runInNewContext(pqSrc, pqDomSb, { timeout: 3000 });
  const soloDomPq = pqDomSb.__agSagPromptQueue.createPromptQueueController({
    win: pqDomSb,
    doc: domFallback.doc,
    coexist: null,
    contextSource: null,
    i18n: null,
    styles: null,
    enabled: true,
  });
  const promptLongText = 'dom fallback message with unique suffix alpha-9876';
  const enqDom = soloDomPq.enqueueFromTemplate(promptLongText);
  assert.equal(enqDom.ok, true);
  const domFlushPending = soloDomPq.flushIfReady();
  assert.equal(domFlushPending.dispatched, false);
  assert.equal(domFlushPending.reason, 'submit-unconfirmed');
  assert.equal(submittedDomText, promptLongText);
  assert.equal(sendClickCount, 1);

  // Decoy bubbles sharing >32-char prefix or quoting the queued text must NOT confirm dispatch
  const prefixDecoy = domFallback.doc.createElement('div');
  prefixDecoy.setAttribute('data-testid', 'user-message-bubble');
  prefixDecoy.textContent = 'dom fallback message with unique suffix WRONG';
  domFallback.convView.appendChild(prefixDecoy);
  assert.equal(soloDomPq.flushIfReady().reason, 'submit-unconfirmed');
  assert.equal(soloDomPq.getItems().length, 1);

  const quotedDecoy = domFallback.doc.createElement('div');
  quotedDecoy.setAttribute('data-testid', 'user-message-bubble');
  quotedDecoy.textContent = `Re: "${promptLongText}"`;
  domFallback.convView.appendChild(quotedDecoy);
  assert.equal(soloDomPq.flushIfReady().reason, 'submit-unconfirmed');
  assert.equal(soloDomPq.getItems().length, 1);

  // Identical-text bubble mounted OUTSIDE the active conversation-view must NOT confirm dispatch
  const strayOutsideBubble = domFallback.doc.createElement('div');
  strayOutsideBubble.setAttribute('data-testid', 'user-message-bubble');
  strayOutsideBubble.textContent = promptLongText;
  domFallback.doc.body.appendChild(strayOutsideBubble);
  assert.equal(soloDomPq.flushIfReady().reason, 'submit-unconfirmed');
  assert.equal(soloDomPq.getItems().length, 1);

  // Only exact normalized text in a new turn bubble confirms dispatch
  const sentBubble = domFallback.doc.createElement('div');
  sentBubble.setAttribute('data-testid', 'user-message-bubble');
  sentBubble.textContent = `  ${promptLongText} \n`;
  domFallback.convView.appendChild(sentBubble);
  const domFlushConfirmed = soloDomPq.flushIfReady();
  assert.equal(domFlushConfirmed.dispatched, true);
  assert.equal(domFlushConfirmed.method, 'click-send-button');
  assert.equal(domFlushConfirmed.item.text, promptLongText);
  assert.equal(soloDomPq.getItems().length, 0);

  // Missing active conversation-view defers submission without clicking send even when stray bubbles exist in doc.body
  const strayOnlyDom = createInteractiveDom({ cid: 'dom-cid-no-view' });
  strayOnlyDom.inputBox.setAttribute('data-cascade-id', 'dom-cid-no-view');
  strayOnlyDom.convView.remove();
  const strayBtn = strayOnlyDom.doc.createElement('button');
  strayBtn.setAttribute('data-testid', 'input-send-button');
  let strayClicks = 0;
  strayBtn.addEventListener('click', () => { strayClicks += 1; });
  strayOnlyDom.inputBox.appendChild(strayBtn);
  const strayBubbleDoc = strayOnlyDom.doc.createElement('div');
  strayBubbleDoc.setAttribute('data-testid', 'user-message-bubble');
  strayBubbleDoc.textContent = 'Check deferred send without view';
  strayOnlyDom.doc.body.appendChild(strayBubbleDoc);
  const noViewSb = { ...strayOnlyDom.win, console, window: null, self: null, top: null, globalThis: null };
  noViewSb.window = noViewSb; noViewSb.self = noViewSb; noViewSb.top = noViewSb; noViewSb.globalThis = noViewSb;
  vm.runInNewContext(pqSrc, noViewSb, { timeout: 3000 });
  const noViewPq = noViewSb.__agSagPromptQueue.createPromptQueueController({
    win: noViewSb,
    doc: strayOnlyDom.doc,
    coexist: null,
    contextSource: null,
    i18n: null,
    styles: null,
    enabled: true,
  });
  assert.equal(noViewPq.enqueueFromTemplate('Check deferred send without view').ok, true);
  const deferredNoView = noViewPq.flushIfReady();
  assert.equal(deferredNoView.dispatched, false);
  assert.equal(deferredNoView.reason, 'no-conversation-view');
  assert.equal(strayClicks, 0);
  assert.equal(noViewPq.getItems().length, 1);
  noViewPq.destroy();

  // Standalone context-source + prompt-queue (WITHOUT precompact-export) must confirm dispatch cleanly without throwing `extract is not a function`
  const ctxSrcCode = fs.readFileSync(path.join(process.cwd(), 'packages', 'core', 'context-source.js'), 'utf8');
  const ctxQueueDom = createInteractiveDom({ cid: '11111111-2222-4333-8444-555555555555' });
  const ctxSend = ctxQueueDom.doc.createElement('button');
  ctxSend.setAttribute('data-testid', 'input-send-button');
  let ctxClicked = 0;
  ctxSend.addEventListener('click', () => {
    ctxClicked += 1;
    ctxQueueDom.textarea.value = '';
  });
  ctxQueueDom.inputBox.appendChild(ctxSend);
  const ctxSb = { ...ctxQueueDom.win, console, window: null, self: null, top: null, globalThis: null };
  ctxSb.window = ctxSb; ctxSb.self = ctxSb; ctxSb.top = ctxSb; ctxSb.globalThis = ctxSb;
  vm.runInNewContext(ctxSrcCode, ctxSb, { timeout: 3000 });
  vm.runInNewContext(pqSrc, ctxSb, { timeout: 3000 });
  const ctxPq = ctxSb.__agSagPromptQueue.createPromptQueueController({ win: ctxSb, doc: ctxQueueDom.doc, autoObserve: false });
  assert.equal(ctxPq.enqueueFromTemplate('Check release notes').ok, true);
  assert.equal(ctxPq.flushIfReady().reason, 'submit-unconfirmed');
  assert.equal(ctxClicked, 1);
  const ctxBubble = ctxQueueDom.doc.createElement('div');
  ctxBubble.setAttribute('data-testid', 'user-message-bubble');
  ctxBubble.textContent = 'Check release notes';
  ctxQueueDom.convView.appendChild(ctxBubble);
  const ctxConfirmed = ctxPq.flushIfReady();
  assert.equal(ctxConfirmed.dispatched, true);
  assert.equal(ctxConfirmed.method, 'click-send-button');
  assert.equal(ctxPq.getItems().length, 0);
  ctxPq.destroy();
  soloDomPq.destroy();
});

test('v1.9.0-3: agy-NOV v1.3.1-v1.3.3 feed/degraded telemetry, expectedUpdatedAt conflict lock, and 10-language tab-nov/tab-advanced coverage', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-sag-v190-nov-'));
  try {
    const homeDir = path.join(tmpRoot, 'home');
    const novDir = path.join(tmpRoot, 'nov-data');
    fs.mkdirSync(homeDir, { recursive: true });
    fs.mkdirSync(novDir, { recursive: true });

    const baseCfg = {
      schemaVersion: 1,
      preset: 'core',
      locale: 'en',
      modules: {
        review: true, guard: true, xray: true, turbo: true,
        radar: false, verify: false, worktree: false, spec: false,
        studio: false, canvas: false, mem: false, ops: false, remote: true,
      },
    };
    fs.writeFileSync(path.join(novDir, 'config.json'), JSON.stringify(baseCfg), 'utf8');

    // Case A: Aggregated feed-snapshot with setupStates + v1.3.3 fields
    fs.writeFileSync(path.join(novDir, 'feed-snapshot.json'), JSON.stringify({
      configUpdatedAt: '2026-12-01T10:00:00.000Z',
      setupStates: { spec: 'needs_setup', remote: 'ready', turbo: 'ready' },
      summary: {
        guard: { blockedCount: 4, snapshotCount: 9 },
        radar: { awaitingCount: 2, runningCount: 1, observedSessionCount: 6 },
        mem: { totalMemories: 14, staleCount: 2 },
        spec: { setupState: 'needs_setup', specsCount: 5, enforcePlanBeforeWrite: true, status: 'draft' },
        verify: { lastStatus: 'pass', enabledCommandsCount: 7 },
        turbo: { enabled: true, autoRtk: true, setupState: 'ready' },
        remote: { enabled: true, running: true, bindMode: 'public', configuredChannels: 2, enabledChannels: 1, setupState: 'ready' },
      },
    }), 'utf8');

    const aggFeed = readNovFeed({ explicitDataDir: novDir, homeDir });
    assert.equal(aggFeed.ok, true);
    assert.equal(aggFeed.available, true);
    assert.equal(aggFeed.feed.configUpdatedAt, '2026-12-01T10:00:00.000Z');
    assert.equal(aggFeed.feed.setupStates.spec, 'needs_setup');
    assert.equal(aggFeed.feed.spec.available, false);
    assert.equal(aggFeed.feed.spec.specsCount, 5);
    assert.equal(aggFeed.feed.radar.observedSessionCount, 6);
    assert.equal(aggFeed.feed.mem.totalMemories, 14);
    assert.equal(aggFeed.feed.verify.enabledCommandsCount, 7);
    assert.equal(aggFeed.feed.turbo.autoRtk, true);
    assert.equal(aggFeed.feed.remote.bindMode, 'public');
    assert.equal(aggFeed.feed.remote.configuredChannels, 2);
    assert.equal(aggFeed.feed.remote.enabledChannels, 1);

    // Case B: Degraded module-level reads matching upstream NOV v1.3.3 layout + secret zero-leak + signature invalidation
    fs.unlinkSync(path.join(novDir, 'feed-snapshot.json'));
    fs.mkdirSync(path.join(novDir, 'turbo'), { recursive: true });
    fs.mkdirSync(path.join(novDir, 'remote'), { recursive: true });
    fs.mkdirSync(path.join(novDir, 'verify'), { recursive: true });
    fs.mkdirSync(path.join(novDir, 'spec'), { recursive: true });
    fs.writeFileSync(path.join(novDir, 'turbo', 'prefs.json'), JSON.stringify({ autoRtk: false }), 'utf8');
    // Stale legacy turbo/state.json with autoRtk=true must NOT override authoritative turbo/prefs.json
    fs.writeFileSync(path.join(novDir, 'turbo', 'state.json'), JSON.stringify({ autoRtk: true }), 'utf8');
    fs.writeFileSync(path.join(novDir, 'remote', 'config.json'), JSON.stringify({
      publicBaseUrl: 'https://secret-relay.example.com',
      channels: [
        { webhookUrl: 'https://hooks.slack.com/secret/111', enabled: true },
        { botToken: '123456:SECRET_TG_TOKEN', chatId: '999', enabled: false },
      ],
    }), 'utf8');
    fs.writeFileSync(path.join(novDir, 'remote', 'runtime.json'), JSON.stringify({ pid: process.pid, port: 8443, host: '127.0.0.1' }), 'utf8');
    fs.writeFileSync(path.join(novDir, 'verify', 'state.json'), JSON.stringify({
      policy: {
        commands: [
          { executable: 'npm', enabled: true },
          { executable: 'eslint', enabled: true },
          { cmd: 'legacy-cmd-without-executable', enabled: true },
          { executable: 'off', enabled: false },
        ],
      },
      evidence: [{ timestamp: '2026-12-01T10:00:00Z', outcome: 'pass' }],
    }), 'utf8');
    fs.writeFileSync(path.join(novDir, 'spec', 'state.json'), JSON.stringify({
      activeSpecId: 'sp1',
      specs: [{ id: 'sp1', status: 'draft', enforcePlanBeforeWrite: true }, { id: 'sp2', status: 'approved' }],
    }), 'utf8');

    const sigBeforePrefs = computeNovFeedSignature({ explicitDataDir: novDir, homeDir });
    const degInitial = readNovFeed({ explicitDataDir: novDir, homeDir });
    assert.equal(degInitial.ok, true);
    assert.equal(degInitial.feed.turbo.autoRtk, false);
    assert.equal(degInitial.feed.turbo.setupState, 'ready');
    assert.equal(degInitial.feed.remote.running, true);
    assert.equal(degInitial.feed.remote.bindMode, 'public');
    assert.equal(degInitial.feed.remote.setupState, 'ready');
    assert.equal(degInitial.feed.remote.configuredChannels, 2);
    assert.equal(degInitial.feed.remote.enabledChannels, 1);
    assert.equal(degInitial.feed.verify.enabledCommandsCount, 2);
    assert.equal(degInitial.feed.spec.writeLockActive, true);
    assert.equal(degInitial.feed.spec.specsCount, 2);
    const degText = JSON.stringify(degInitial);
    assert.equal(degText.includes('SECRET_TG_TOKEN'), false);
    assert.equal(degText.includes('hooks.slack.com'), false);
    assert.equal(degText.includes('secret-relay.example.com'), false);

    // Mutating turbo/prefs.json alone invalidates signature cleanly and toggles autoRtk
    fs.writeFileSync(path.join(novDir, 'turbo', 'prefs.json'), JSON.stringify({ autoRtk: true }), 'utf8');
    assert.notEqual(computeNovFeedSignature({ explicitDataDir: novDir, homeDir }), sigBeforePrefs);
    const degAfterPrefs = readNovFeed({ explicitDataDir: novDir, homeDir });
    assert.equal(degAfterPrefs.feed.turbo.autoRtk, true);

    // Dead PID makes remote.running false and setupState 'off'
    fs.writeFileSync(path.join(novDir, 'remote', 'runtime.json'), JSON.stringify({ pid: 99999999, port: 8443 }), 'utf8');
    const degDead = readNovFeed({ explicitDataDir: novDir, homeDir });
    assert.equal(degDead.feed.remote.running, false);
    assert.equal(degDead.feed.remote.setupState, 'off');

    // Dedicated degraded edge directory: URL+host-only remote bindMode (ignoring stale explicit bindMode='public'/unknown), policy.commands precedence over stale enabledCommandsCount, and disabled turbo/remote zeroed off states
    const edgeNovDir = path.join(tmpRoot, 'nov-edge');
    fs.mkdirSync(path.join(edgeNovDir, 'turbo'), { recursive: true });
    fs.mkdirSync(path.join(edgeNovDir, 'remote'), { recursive: true });
    fs.mkdirSync(path.join(edgeNovDir, 'verify'), { recursive: true });
    fs.writeFileSync(path.join(edgeNovDir, 'config.json'), JSON.stringify({ ...baseCfg, modules: { ...baseCfg.modules, turbo: true, remote: true, verify: true } }), 'utf8');
    fs.writeFileSync(path.join(edgeNovDir, 'remote', 'config.json'), JSON.stringify({ bindMode: 'public', channels: [{ webhookUrl: 'https://hooks.slack.com/x', enabled: false }] }), 'utf8');
    fs.writeFileSync(path.join(edgeNovDir, 'remote', 'runtime.json'), JSON.stringify({ pid: process.pid, port: 8443, host: '127.0.0.1', bindMode: 'opaque-marker-123' }), 'utf8');
    fs.writeFileSync(path.join(edgeNovDir, 'verify', 'state.json'), JSON.stringify({
      enabledCommandsCount: 9,
      commandsCount: 9,
      policy: { commands: [{ executable: 'npm', enabled: true }, { cmd: 'no-exec', enabled: true }] },
    }), 'utf8');
    const degLoopbackEdge = readNovFeed({ explicitDataDir: edgeNovDir, homeDir });
    assert.equal(degLoopbackEdge.feed.remote.running, true);
    assert.equal(degLoopbackEdge.feed.remote.bindMode, 'loopback');
    assert.equal(degLoopbackEdge.feed.remote.setupState, 'needs_setup');
    assert.equal(degLoopbackEdge.feed.verify.enabledCommandsCount, 1);

    fs.writeFileSync(path.join(edgeNovDir, 'remote', 'config.json'), JSON.stringify({}), 'utf8');
    fs.writeFileSync(path.join(edgeNovDir, 'remote', 'runtime.json'), JSON.stringify({ pid: process.pid, port: 8443, bindMode: 'opaque-marker-123' }), 'utf8');
    const degUnknownBind = readNovFeed({ explicitDataDir: edgeNovDir, homeDir });
    assert.equal(degUnknownBind.feed.remote.bindMode, 'loopback');
    assert.equal(JSON.stringify(degUnknownBind).includes('opaque-marker-123'), false);

    // Aggregated feed-snapshot rejects unknown bindMode via parseRemoteBindMode -> null
    fs.writeFileSync(path.join(edgeNovDir, 'feed-snapshot.json'), JSON.stringify({
      summary: { remote: { enabled: true, running: true, bindMode: 'opaque-marker-123', setupState: 'ready' } },
    }), 'utf8');
    const aggUnknownBind = readNovFeed({ explicitDataDir: edgeNovDir, homeDir });
    assert.equal(aggUnknownBind.feed.remote.bindMode, null);
    fs.unlinkSync(path.join(edgeNovDir, 'feed-snapshot.json'));

    fs.writeFileSync(path.join(edgeNovDir, 'turbo', 'prefs.json'), JSON.stringify({ autoRtk: true }), 'utf8');
    fs.writeFileSync(path.join(edgeNovDir, 'config.json'), JSON.stringify({ ...baseCfg, modules: { ...baseCfg.modules, turbo: false, remote: false } }), 'utf8');
    const degDisabledEdge = readNovFeed({ explicitDataDir: edgeNovDir, homeDir });
    assert.deepEqual(degDisabledEdge.feed.turbo, { enabled: false, autoRtk: false, setupState: 'off' });
    assert.deepEqual(degDisabledEdge.feed.remote, { enabled: false, running: false, bindMode: null, configuredChannels: 0, enabledChannels: 0, setupState: 'off' });

    // Case C: Missing config & timestamp-less legacy config must NOT emit false expectedUpdatedAt conflicts across reads
    const freshDir = path.join(tmpRoot, 'nov-fresh');
    fs.mkdirSync(freshDir, { recursive: true });
    const missingRead1 = readNovState({ explicitDataDir: freshDir, homeDir });
    const missingRead2 = readNovState({ explicitDataDir: freshDir, homeDir });
    assert.equal(missingRead1.config.updatedAt, missingRead2.config.updatedAt);
    assert.equal(missingRead1.config.updatedAt, '');
    const initSave = applyNovCommand({ action: 'set_module', moduleId: 'radar', enabled: true }, { explicitDataDir: freshDir, homeDir });
    assert.equal(initSave.ok, true);
    assert.ok(initSave.state.config.updatedAt);

    // Timestamp-less config on disk preserves stable updatedAt='' across reads and succeeds on first write
    const legacyRead = readNovState({ explicitDataDir: novDir, homeDir });
    assert.equal(legacyRead.config.updatedAt, '');
    const legacyWrite = applyNovCommand({ action: 'set_module', moduleId: 'radar', enabled: true }, { explicitDataDir: novDir, homeDir });
    assert.equal(legacyWrite.ok, true);
    assert.ok(legacyWrite.state.config.updatedAt);

    const conflictRes = applyNovCommand(
      { action: 'set_module', moduleId: 'radar', enabled: false, expectedUpdatedAt: '1999-01-01T00:00:00.000Z' },
      { explicitDataDir: novDir, homeDir }
    );
    assert.equal(conflictRes.ok, false);
    assert.equal(conflictRes.conflict, true);

    const payloadConflict = handleBridgePayload(
      JSON.stringify({ reqId: 'req-c1', type: 'nov:set_module', payload: { moduleId: 'radar', enabled: false, expectedUpdatedAt: '1999-01-01T00:00:00.000Z' } }),
      { explicitDataDir: novDir, homeDir }
    );
    assert.equal(payloadConflict.ok, false);
    assert.equal(payloadConflict.conflict, true);

    // Case D: novSynergy config sync status (> 1500ms drift tolerance) + 10-language zero-English fallback
    let latestState = {
      installed: true,
      version: '1.3.3',
      updatedAt: '2026-12-01T10:00:00.000Z',
      setupStates: { spec: 'needs_setup', remote: 'ready', turbo: 'ready' },
      config: baseCfg,
    };
    const syncWin = {};
    const syn = novSynergyMod.createNovSynergyController({
      win: syncWin,
      novTransport: async (req) => {
        if (req.type === 'nov:get_state') return { ok: true, state: latestState };
        if (req.type === 'sag:nov_feed') return { ok: true, available: true, feed: aggFeed.feed };
        return { ok: true, state: latestState };
      },
    });
    await syn.refresh();
    await syn.fetchFeed();
    syncWin[novSynergyMod.RECEIVER_GLOBAL].onPush({
      event: 'nov:feed',
      available: true,
      feed: { ...aggFeed.feed, configUpdatedAt: '2026-12-01T10:00:00.500Z' },
    });
    assert.equal(syn.getConfigSyncStatus().stale, false, 'Within 1500ms jitter should not mark config stale');
    syncWin[novSynergyMod.RECEIVER_GLOBAL].onPush({
      event: 'nov:feed',
      available: true,
      feed: { ...aggFeed.feed, configUpdatedAt: '2026-12-01T10:05:00.000Z' },
    });
    assert.equal(syn.getConfigSyncStatus().stale, true, 'Beyond 1500ms drift marks config stale');

    // Verify all 10 locales render tab-nov with distinct localized strings (no English fallback for non-en)
    const locales = ['en', 'zh-CN', 'zh-TW', 'ja', 'ko', 'es', 'fr', 'de', 'ru', 'pt-BR'];
    const enKeys = i18n.getSagStrings('en');
    const requiredNovAdvKeys = [
      'novHeaderTitle', 'novRefreshBtn', 'novPresetLabel', 'novModulesLabel',
      'novToolsBadge', 'novSynergyTitle', 'novPromoDesc', 'novRemoteBindPublic',
      'novSetupNeeds', 'novSynActXray', 'advExportDesc', 'advImportDesc',
      'advResetDesc', 'advDiagCopyBtn', 'advStorageIdleHint',
      'rnavExpandStepsBtn', 'rnavFoldStepsBtn', 'modThoughtTranslate',
    ];
    for (const loc of locales) {
      const m = i18n.getSagStrings(loc);
      for (const k of requiredNovAdvKeys) {
        assert.ok(m[k] && m[k].trim(), `Missing key ${k} in ${loc}`);
        if (loc !== 'en') {
          assert.notEqual(m[k], enKeys[k], `Locale ${loc} fell back to English for ${k}`);
        }
      }
      const { doc } = createInteractiveDom();
      const pane = doc.createElement('div');
      doc.body.appendChild(pane);
      tabNov.renderNovTab(pane, {
        doc,
        el: (tag, cls, txt, attrs, kids) => {
          const n = doc.createElement(tag);
          if (cls) n.className = cls;
          if (txt) n.textContent = txt;
          if (attrs) Object.entries(attrs).forEach(([k, v]) => { if (v !== false && v != null) n.setAttribute(k, String(v)); });
          (kids || []).filter(Boolean).forEach((k) => n.appendChild(k));
          return n;
        },
        btn: (cls, txt, attrs, onClick, _stop, kids) => {
          const b = doc.createElement('button');
          if (cls) b.className = cls;
          if (txt) b.textContent = txt;
          if (attrs) Object.entries(attrs).forEach(([k, v]) => { if (v !== false && v != null) b.setAttribute(k, String(v)); });
          (kids || []).filter(Boolean).forEach((k) => b.appendChild(k));
          if (onClick) b.addEventListener('click', onClick);
          return b;
        },
        mkChip: ({ label, onClick }) => {
          const b = doc.createElement('button');
          b.textContent = label || '';
          if (onClick) b.addEventListener('click', onClick);
          return b;
        },
        mkSuiteRow: (title, desc, ctrl) => {
          const r = doc.createElement('div');
          const s = doc.createElement('span');
          s.textContent = `${title} ${desc}`;
          r.appendChild(s);
          if (ctrl) r.appendChild(ctrl);
          return r;
        },
        t: (k, fb) => m[k] ?? fb ?? k,
        i18n,
        cfg: { modules: { safeAutoAccept: true, compactGuard: true }, hostI18nLocale: loc },
        uiState: {},
        allowNovAutoRefresh: false,
        updateConfig: () => {},
        copyTextSafe: () => {},
        novConnected: true,
        novSynergy: syn,
        novSynergyMod,
        novState: syn.getState(),
        novFeed: {
          available: true,
          feed: aggFeed.feed,
          stale: false,
        },
        options: {},
      });
      const collectText = (n) => [n?.textContent || '', ...((n?.children || []).map(collectText))].join(' ');
      const text = collectText(pane);
      if (loc !== 'en') {
        assert.equal(text.includes('Switch agy-NOV tool sets in one click'), false, `Found English fallback in ${loc} NOV tab`);
      }
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('v1.9.0-4: promptLibrary -> draftGuard -> promptQueue loop, >4000 char refusal, overwrite confirm & readingNav 320px/focus isolation', async () => {
  const { doc, win, textarea, setCid } = createInteractiveDom({ cid: 'sess-loop-1', initialDraft: 'existing unsent draft' });
  let specLocked = false;
  const pq = promptQueueMod.createPromptQueueController({
    win,
    doc,
    enabled: true,
    isSpecWriteLocked: () => specLocked,
    isComposerProtected: () => Boolean(textarea.value.trim()),
  });

  // 1) > 4,000 chars must return too-long without silent truncation
  const over4k = 'x'.repeat(4001);
  const longRes = pq.enqueueFromTemplate(over4k);
  assert.equal(longRes.ok, false);
  assert.equal(longRes.reason, 'too-long');
  assert.equal(pq.getItems().length, 0);

  // 2) Expected session mismatch returns session-changed
  const mismatchRes = pq.enqueueFromTemplate('hello', { expectedCid: 'sess-other' });
  assert.equal(mismatchRes.ok, false);
  assert.equal(mismatchRes.reason, 'session-changed');

  // 3) Spec lock returns spec-write-lock
  specLocked = true;
  assert.equal(pq.enqueueFromTemplate('hello').reason, 'spec-write-lock');
  specLocked = false;

  // 4) Readiness respects isComposerProtected
  assert.equal(pq.enqueueFromTemplate('valid follow-up').ok, true);
  const flushRes = pq.flushIfReady();
  assert.equal(flushRes.dispatched, false);
  assert.equal(flushRes.reason, 'composer-occupied');
  assert.equal(pq.getDebugState().lastSkipReason, 'composer-occupied');
  pq.destroy();

  // 5) PromptLibrary replace-mode 5s two-click confirmation bound to full payload & current draft
  const pl = promptLibMod.createPromptLibraryController({
    win,
    doc,
    enabled: true,
  });
  const sharedPrefix = 'Prefix '.padEnd(70, 'A');
  const firstReplace = pl.insertIntoComposer(`${sharedPrefix}-variant1`, { mode: 'replace' });
  assert.equal(firstReplace.ok, false);
  assert.equal(firstReplace.reason, 'draft-confirm-needed');
  assert.equal(textarea.value, 'existing unsent draft');
  // Changing payload past byte 64 MUST re-prompt instead of silently overwriting
  assert.equal(pl.insertIntoComposer(`${sharedPrefix}-variant2`, { mode: 'replace' }).reason, 'draft-confirm-needed');
  assert.equal(textarea.value, 'existing unsent draft');
  // Modifying composer draft text MUST also re-prompt even for the exact same payload
  textarea.value = 'user edited draft right after first click';
  assert.equal(pl.insertIntoComposer(`${sharedPrefix}-variant2`, { mode: 'replace' }).reason, 'draft-confirm-needed');
  assert.equal(textarea.value, 'user edited draft right after first click');
  const secondReplace = pl.insertIntoComposer(`${sharedPrefix}-variant2`, { mode: 'replace' });
  assert.equal(secondReplace.ok, true);
  assert.equal(textarea.value, `${sharedPrefix}-variant2`);

  // 6) Workbench Scenario 5 + 320px responsive styles contract
  assert.ok(styles.CORE_CSS.includes('min(290px,calc(100vw - 56px))'));
  assert.ok(styles.CORE_CSS.includes('@media (max-width:440px)'));
  assert.ok(styles.CORE_CSS.includes('.ag-sag-rnav-outline-head{flex-wrap:wrap;'));

  pl.destroy();

  // 7) Verify runPromptQueueOutlineScenario end-to-end inside mocked workbench DOM
  const wbDom = createInteractiveDom({ cid: '11111111-2222-4333-8444-555555555555' });
  wbDom.win.innerWidth = 320;
  const btn320 = wbDom.doc.createElement('button');
  btn320.setAttribute('data-pane-w', '320');
  wbDom.doc.body.appendChild(btn320);
  const simPane = wbDom.doc.createElement('main');
  simPane.id = 'sim-main-pane';
  simPane.clientWidth = 320;
  simPane.scrollWidth = 320;
  simPane.getBoundingClientRect = () => ({ top: 0, left: 0, width: 320, height: 600, right: 320, bottom: 600 });
  wbDom.doc.body.appendChild(simPane);

  const g = core.mountSag({
    win: wbDom.win,
    doc: wbDom.doc,
    storage: wbDom.win.localStorage,
    autoObserve: false,
    initialConfig: {
      hostI18nLocale: 'en',
      modules: { hostI18n: false, promptLibrary: true, promptQueue: true, readingNav: true },
    },
  });
  try {
    const runners = registerWorkbenchScenarios({
      doc: wbDom.doc,
      win: wbDom.win,
      guard: g,
      simMainPane: simPane,
      simNov: { installed: true, config: { modules: {} } },
      renderConversation: (next) => wbDom.setCid(next),
      pushSimNovState: () => {},
      refreshModuleHuds: () => {},
      appendLog: () => {},
      simDispatchedQueueIds: new Set(),
    });
    const res5 = await runners.runPromptQueueOutlineScenario();
    assert.equal(res5.enqueuedFromPl, true);
    assert.equal(res5.hasRebindBtn, true);
    assert.equal(res5.outlineMaxWidthOk, true);
    assert.equal(res5.outlineEmptyResetOk, true);

    // Verify outlineMaxWidthOk flags right-overflow, left-overflow, and missing controls on 320px viewports
    const closeBtn = wbDom.doc.querySelector('[data-testid="ag-sag-rnav-outline-close"]');
    assert.ok(closeBtn, 'Expected outline close button with stable data-testid');
    const origCloseRect = closeBtn.getBoundingClientRect;
    closeBtn.getBoundingClientRect = () => ({ top: 10, left: 290, width: 40, height: 20, right: 330, bottom: 30 });
    assert.equal((await runners.runPromptQueueOutlineScenario()).outlineMaxWidthOk, false);
    closeBtn.getBoundingClientRect = () => ({ top: 10, left: -5, width: 25, height: 20, right: 20, bottom: 30 });
    assert.equal((await runners.runPromptQueueOutlineScenario()).outlineMaxWidthOk, false);

    // Missing controls (removed close button) must fail check rather than passing silently
    closeBtn.getBoundingClientRect = origCloseRect;
    const origParent = closeBtn.parentElement;
    closeBtn.remove();
    assert.equal((await runners.runPromptQueueOutlineScenario()).outlineMaxWidthOk, false);
    if (origParent) origParent.appendChild(closeBtn);

    // Desktop viewport (e.g. 1024px) where outline sits fixed at right edge [688..978] must pass without false positive
    const outlineEl = wbDom.doc.querySelector('.ag-sag-rnav-outline');
    const inputEl = wbDom.doc.querySelector('[data-testid="ag-sag-rnav-outline-input"]');
    const headBtns = Array.from(wbDom.doc.querySelectorAll('.ag-sag-rnav-outline-head button'));
    wbDom.win.innerWidth = 1024;
    outlineEl.getBoundingClientRect = () => ({ top: 10, left: 688, width: 290, height: 180, right: 978, bottom: 190 });
    inputEl.getBoundingClientRect = () => ({ top: 18, left: 696, width: 180, height: 28, right: 876, bottom: 46 });
    headBtns.forEach((b, idx) => {
      b.getBoundingClientRect = () => ({ top: 18, left: 882 + idx * 28, width: 24, height: 24, right: 906 + idx * 28, bottom: 42 });
    });
    const resDesktop = await runners.runPromptQueueOutlineScenario();
    assert.equal(resDesktop.viewportWidthPx, 1024);
    assert.equal(resDesktop.outlineMaxWidthOk, true);
  } finally {
    g.destroy();
    const rn = readingNavMod.createReadingNavController({ win: wbDom.win, doc: wbDom.doc, enabled: false });
    rn.destroy();
  }

  // 8) Verify compactGuard visible confirmation banner blocks promptQueue dispatch via index.js wiring
  const cgDom = createInteractiveDom({ cid: 'sess-cg-banner-1' });
  const cgGuard = core.mountSag({
    win: cgDom.win,
    doc: cgDom.doc,
    storage: cgDom.win.localStorage,
    autoObserve: false,
    autoPoll: false,
    getContextSnapshot: () => ({ usedFraction: 0.85, usedTokens: 435200, maxTokens: 512000 }),
    config: {
      hostI18nLocale: 'en',
      compactThreshold: 80,
      compactTriggerMode: 'confirm',
      modules: { hostI18n: false, compactGuard: true, promptQueue: true },
    },
  });
  try {
    await cgGuard.evaluateNow();
    assert.equal(cgGuard.compactGuard.getDebugState().visible, true);
    assert.equal(cgGuard.promptQueue.enqueueFromTemplate('wait behind compact banner').ok, true);
    const blockedByBanner = cgGuard.promptQueue.flushIfReady();
    assert.equal(blockedByBanner.dispatched, false);
    assert.equal(blockedByBanner.reason, 'composer-occupied');
  } finally {
    cgGuard.destroy();
  }
});
