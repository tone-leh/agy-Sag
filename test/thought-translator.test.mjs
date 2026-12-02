import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

import {
  TranslatorService,
  maskApiKey,
  resolveSecretsPath,
  validateEndpointUrl,
} from '../cli/translator-service.mjs';
import { SagWatchDaemon } from '../cli/watch-daemon.mjs';

const require = createRequire(import.meta.url);
const coexist = require('../packages/core/coexist.js');
const thoughtMod = require('../packages/core/thought-translator.js');

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeFakeResponse(obj, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return typeof obj === 'string' ? obj : JSON.stringify(obj);
    },
  };
}

test('1. TranslatorService: cross-platform secrets path, 0600 isolated storage, masked status & clearApiKey', () => {
  const macPath = resolveSecretsPath({ platform: 'darwin', homeDir: '/Users/dev', env: {} });
  assert.equal(macPath, path.resolve('/Users/dev/.config/agy-sag/translator-secrets.json'));

  const linuxXdg = resolveSecretsPath({ platform: 'linux', homeDir: '/home/dev', env: { XDG_CONFIG_HOME: '/home/dev/.xdg' } });
  assert.equal(linuxXdg, path.resolve('/home/dev/.xdg/agy-sag/translator-secrets.json'));

  const winPath = resolveSecretsPath({
    platform: 'win32',
    homeDir: 'C:\\Users\\Dev',
    env: { APPDATA: 'C:\\Users\\Dev\\AppData\\Roaming' },
  });
  assert.ok(winPath.includes('agy-sag') && winPath.endsWith('translator-secrets.json'));

  assert.equal(maskApiKey('sk-proj-1234567890abcd'), 'sk-p...abcd');
  assert.equal(maskApiKey('short'), 'sh***');

  const tmp = makeTempDir('agy-sag-translator-');
  try {
    const secretsFile = path.join(tmp, 'secrets', 'translator-secrets.json');
    const svc = new TranslatorService({ explicitPath: secretsFile });

    const saveRes = svc.saveProvider({
      engine: 'openai',
      baseUrl: 'https://api.deepseek.com/v1/',
      model: 'deepseek-chat',
      apiKey: 'sk-deepseek-secret-998877',
    });
    assert.equal(saveRes.ok, true);
    assert.equal(saveRes.data.providers.openai.baseUrl, 'https://api.deepseek.com/v1');
    assert.equal(saveRes.data.providers.openai.model, 'deepseek-chat');
    assert.equal(saveRes.data.providers.openai.hasKey, true);
    assert.equal(saveRes.data.providers.openai.maskedKey, 'sk-d...8877');
    assert.equal(JSON.stringify(saveRes.data).includes('sk-deepseek-secret-998877'), false, 'Plaintext API key must NEVER leak in status');

    if (process.platform !== 'win32') {
      const mode = fs.statSync(secretsFile).mode & 0o777;
      assert.equal(mode, 0o600, 'Secrets file must be 0600 on POSIX');
    }

    const clearRes = svc.saveProvider({ engine: 'openai', clearApiKey: true });
    assert.equal(clearRes.ok, true);
    assert.equal(clearRes.data.providers.openai.hasKey, false);
    assert.equal(clearRes.data.providers.openai.maskedKey, '');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('2. TranslatorService: SSRF, metadata, non-HTTPS, embedded-cred & redirect guards', () => {
  assert.equal(validateEndpointUrl('http://169.254.169.254/latest/meta-data', { allowPrivateHttp: true }).ok, false);
  assert.equal(validateEndpointUrl('http://metadata.google.internal/computeMetadata/v1', { allowPrivateHttp: true }).ok, false);
  assert.equal(validateEndpointUrl('file:///etc/passwd', { allowPrivateHttp: true }).ok, false);
  assert.equal(validateEndpointUrl('https://user:pass@api.openai.com/v1', { allowPrivateHttp: true }).ok, false);
  assert.equal(validateEndpointUrl('http://api.openai.com/v1', { allowPrivateHttp: true }).ok, false, 'Public host requires HTTPS');
  assert.equal(validateEndpointUrl('http://127.0.0.1:11434', { allowPrivateHttp: true }).ok, true, 'Local Ollama HTTP allowed');
  assert.equal(validateEndpointUrl('http://192.168.1.20:1234/v1', { allowPrivateHttp: true }).ok, true, 'LAN LM Studio HTTP allowed');
  assert.equal(validateEndpointUrl('https://api.openai.com/v1', { allowPrivateHttp: false }).ok, true);
});

test('3. TranslatorService: all 5 engines (mt, openai, anthropic, gemini, ollama), LRU cache, secret-redacted errors & WatchDaemon bridge', async () => {
  const tmp = makeTempDir('agy-sag-translator-eng-');
  try {
    const secretsFile = path.join(tmp, 'translator-secrets.json');
    const calls = [];
    const fetchFn = async (url, init) => {
      calls.push({ url, init });
      assert.equal(init.redirect, 'error', 'All upstream requests must block redirects');
      if (url.includes('translate.googleapis.com')) {
        return makeFakeResponse([[['重构模块结构', 'Refactor module structure']]]);
      }
      if (url.endsWith('/chat/completions')) {
        assert.equal(init.headers.Authorization, 'Bearer sk-openai-test-123456');
        return makeFakeResponse({ choices: [{ message: { content: '分析路由依赖关系' } }] });
      }
      if (url.endsWith('/messages')) {
        assert.equal(init.headers['x-api-key'], 'sk-ant-test-654321');
        return makeFakeResponse({ content: [{ type: 'text', text: '检查配置校验逻辑' }] });
      }
      if (url.includes(':generateContent')) {
        assert.equal(url.includes('AIza'), false, 'Gemini API key must never appear in URL query string');
        assert.equal(init.headers['x-goog-api-key'], 'AIzaTestSecretKey9999');
        return makeFakeResponse({ candidates: [{ content: { parts: [{ text: '验证跨平台路径规范化' }] } }] });
      }
      if (url.endsWith('/api/chat')) {
        return makeFakeResponse({ message: { content: '本地 Ollama 离线译文' } });
      }
      return makeFakeResponse('not found', 404);
    };

    const svc = new TranslatorService({ explicitPath: secretsFile, fetchFn });
    svc.saveProvider({ engine: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: 'sk-openai-test-123456' });
    svc.saveProvider({ engine: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', model: 'claude-3-5-haiku-latest', apiKey: 'sk-ant-test-654321' });
    svc.saveProvider({ engine: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash', apiKey: 'AIzaTestSecretKey9999' });
    svc.saveProvider({ engine: 'ollama', baseUrl: 'http://127.0.0.1:11434', model: 'qwen2.5:7b' });

    const rMt = await svc.translate({ engine: 'mt', targetLang: 'zh-CN', kind: 'title', text: 'Refactor module structure' });
    assert.equal(rMt.ok, true);
    assert.equal(rMt.data.translated, '重构模块结构');
    assert.equal(rMt.data.cached, false);

    // Second call hits LRU cache (zero extra fetch)
    const beforeCacheCalls = calls.length;
    const rMtCached = await svc.translate({ engine: 'mt', targetLang: 'zh-CN', kind: 'title', text: 'Refactor module structure' });
    assert.equal(rMtCached.ok, true);
    assert.equal(rMtCached.data.cached, true);
    assert.equal(calls.length, beforeCacheCalls);

    const rOpenAi = await svc.translate({ engine: 'openai', targetLang: 'zh-CN', kind: 'thought', text: 'Analyzing routing deps' });
    assert.equal(rOpenAi.ok, true);
    assert.equal(rOpenAi.data.translated, '分析路由依赖关系');

    const rAnt = await svc.translate({ engine: 'anthropic', targetLang: 'zh-CN', kind: 'thought', text: 'Checking config schema' });
    assert.equal(rAnt.ok, true);
    assert.equal(rAnt.data.translated, '检查配置校验逻辑');

    const rGem = await svc.translate({ engine: 'gemini', targetLang: 'zh-CN', kind: 'thought', text: 'Verifying path normalization' });
    assert.equal(rGem.ok, true);
    assert.equal(rGem.data.translated, '验证跨平台路径规范化');

    const rOll = await svc.translate({ engine: 'ollama', targetLang: 'zh-CN', kind: 'thought', text: 'Offline reasoning note' });
    assert.equal(rOll.ok, true);
    assert.equal(rOll.data.translated, '本地 Ollama 离线译文');

    // Diagnose works through WatchDaemon._handleHostBridgePayload
    const daemon = new SagWatchDaemon({ enableHostBridge: false, translatorService: svc });
    const bridgeDiag = await daemon._handleHostBridgePayload(
      JSON.stringify({ reqId: 'req-diag-1', type: 'sag:translate_diagnose', payload: { engine: 'mt', targetLang: 'zh-CN' } })
    );
    assert.equal(bridgeDiag.ok, true);
    assert.equal(bridgeDiag.reqId, 'req-diag-1');
    assert.equal(bridgeDiag.data.sample, '重构模块结构');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('4. thought-translator.js: strict opt-in, streaming guard, bilingual/translated toggle, title restore, Prism yield & lossless destroy', async () => {
  // Lightweight DOM harness supporting text nodes, attributes, classList & querySelectorAll
  class FakeNode {
    constructor(nodeType, tagName = '', value = '') {
      this.nodeType = nodeType;
      this.tagName = tagName.toUpperCase();
      this.nodeValue = value;
      this.children = [];
      this.childNodes = [];
      this.parentElement = null;
      this.attrs = new Map();
      this.style = {};
      this.hidden = false;
      this.listeners = new Map();
      this.className = '';
      this.ownerDocument = null;
      this.classList = {
        contains: (c) => String(this.className || '').split(/\s+/).includes(c),
        add: (c) => {
          const s = new Set(String(this.className || '').split(/\s+/).filter(Boolean));
          s.add(c);
          this.className = Array.from(s).join(' ');
        },
      };
    }
    get textContent() {
      if (this.nodeType === 3) return this.nodeValue;
      return this.childNodes.map((c) => c.textContent).join('');
    }
    set textContent(v) {
      if (this.nodeType === 3) {
        this.nodeValue = String(v ?? '');
        return;
      }
      this.children = [];
      this.childNodes = [];
      if (v !== '' && v !== null && v !== undefined) {
        const tn = new FakeNode(3, '', String(v));
        tn.parentElement = this;
        this.childNodes.push(tn);
      }
    }
    get firstChild() {
      return this.childNodes[0] || null;
    }
    get nextElementSibling() {
      if (!this.parentElement) return null;
      const idx = this.parentElement.children.indexOf(this);
      return idx >= 0 ? this.parentElement.children[idx + 1] || null : null;
    }
    setAttribute(k, v) {
      this.attrs.set(k, String(v));
    }
    getAttribute(k) {
      return this.attrs.has(k) ? this.attrs.get(k) : null;
    }
    hasAttribute(k) {
      return this.attrs.has(k);
    }
    removeAttribute(k) {
      this.attrs.delete(k);
    }
    appendChild(ch) {
      if (ch.parentElement) ch.remove();
      ch.parentElement = this;
      ch.ownerDocument = this.ownerDocument;
      this.childNodes.push(ch);
      if (ch.nodeType === 1) this.children.push(ch);
      return ch;
    }
    removeChild(ch) {
      this.childNodes = this.childNodes.filter((n) => n !== ch);
      this.children = this.children.filter((n) => n !== ch);
      ch.parentElement = null;
      return ch;
    }
    remove() {
      this.parentElement?.removeChild(this);
    }
    addEventListener(ev, fn) {
      if (!this.listeners.has(ev)) this.listeners.set(ev, []);
      this.listeners.get(ev).push(fn);
    }
    click() {
      for (const fn of this.listeners.get('click') || []) fn({ preventDefault() {}, stopPropagation() {} });
    }
    matches(sel) {
      for (const part of sel.split(',').map((s) => s.trim())) {
        if (part === 'button[data-testid="thinking-collapsible-trigger"]') {
          if (this.tagName === 'BUTTON' && this.getAttribute('data-testid') === 'thinking-collapsible-trigger') return true;
        } else if (part.startsWith('[data-testid="') && part.endsWith('"]')) {
          const id = part.slice(14, -2);
          if (this.getAttribute('data-testid') === id) return true;
        } else if (part.startsWith('.') && part.includes('[data-ag-sag-owned="1"]')) {
          const cls = part.slice(1, part.indexOf('['));
          if (this.classList.contains(cls) && this.getAttribute('data-ag-sag-owned') === '1') return true;
        } else if (part === '[data-ag-sag-thought-hidden="1"]') {
          if (this.getAttribute('data-ag-sag-thought-hidden') === '1') return true;
        } else if (part === '.ag-sag-thought-body') {
          if (this.classList.contains('ag-sag-thought-body')) return true;
        } else if (part.startsWith('.')) {
          if (this.classList.contains(part.slice(1))) return true;
        }
      }
      return false;
    }
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => {
        for (const c of n.children) {
          if (c.matches(sel)) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    }
  }

  const doc = new FakeNode(9, '#document');
  doc.documentElement = new FakeNode(1, 'html');
  doc.body = new FakeNode(1, 'body');
  doc.documentElement.appendChild(doc.body);
  doc.appendChild(doc.documentElement);
  doc.createElement = (tag) => {
    const el = new FakeNode(1, tag);
    el.ownerDocument = doc;
    return el;
  };

  // Build thought card + sidebar title
  const card = doc.createElement('div');
  const triggerBtn = doc.createElement('button');
  triggerBtn.setAttribute('data-testid', 'thinking-collapsible-trigger');
  triggerBtn.textContent = 'Thinking...';
  const panel = doc.createElement('div');
  const origP = doc.createElement('p');
  origP.textContent = 'Inspecting cross-platform symlink behavior.';
  panel.appendChild(origP);
  card.appendChild(triggerBtn);
  card.appendChild(panel);
  const conversation = doc.createElement('div');
  conversation.setAttribute('data-testid', 'conversation-view');
  conversation.setAttribute('data-cascade-id', '11111111-2222-4333-8444-555555555555');
  conversation.appendChild(card);
  doc.body.appendChild(conversation);

  const sideRow = doc.createElement('div');
  sideRow.setAttribute('data-testid', 'conversation-row-sidebar');
  const titleSpan = doc.createElement('span');
  titleSpan.textContent = 'Fix Windows 8.3 short paths';
  sideRow.appendChild(titleSpan);
  doc.body.appendChild(sideRow);

  const requests = [];
  const ctrl = thoughtMod.createThoughtTranslatorController({
    win: {},
    doc,
    coexist,
    enabled: false,
    autoObserve: false,
    onRequestTranslate: async (req) => {
      requests.push(req);
      if (req.kind === 'title') return { ok: true, data: { translated: '修复 Windows 8.3 短路径', engine: req.engine } };
      return { ok: true, data: { translated: '正在检查跨平台符号链接行为。', engine: req.engine } };
    },
  });

  // Strict opt-in: default OFF does zero requests and zero DOM injection
  assert.equal(requests.length, 0);
  assert.equal(doc.querySelectorAll('[data-testid="ag-sag-thought-box"]').length, 0);

  // Enable while still streaming ("Thinking...") -> should NOT auto-translate yet
  ctrl.configure({ enabled: true, engine: 'mt', targetLang: 'zh-CN', triggerMode: 'auto', viewMode: 'bilingual', translateTitles: true });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(requests.filter((r) => r.kind === 'thought').length, 0, 'Must defer while thought is still streaming');
  assert.equal(titleSpan.textContent, '修复 Windows 8.3 短路径', 'Sidebar title translated when enabled');

  // Finish thinking ("Thought for 4s") -> auto-translates cleanly
  triggerBtn.textContent = 'Thought for 4s';
  ctrl.scanNow();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(requests.filter((r) => r.kind === 'thought').length, 1);
  const box = doc.querySelector('[data-testid="ag-sag-thought-box"]');
  assert.ok(box, 'Translated box injected');
  assert.ok(box.textContent.includes('正在检查跨平台符号链接行为。'));

  // Translated-only mode hides original paragraph cleanly via parent attribute (zero host child style mutation)
  ctrl.configure({ viewMode: 'translated' });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(panel.getAttribute('data-ag-sag-thought-hide-src'), '1');
  assert.ok(!origP.style.display, 'Must not mutate host child inline style.display');

  // Late responses must never populate a reused thought panel after a session switch.
  const late = ctrl.translatePanel(panel, { force: true });
  const request = requests.at(-1);
  conversation.setAttribute('data-cascade-id', '99999999-2222-4333-8444-555555555555');
  assert.equal(ctrl.applyStreamChunk(request.requestId, 'Foreign translation'), false);
  assert.equal((await late).ok, false);
  assert.equal(doc.querySelector('[data-testid="ag-sag-thought-box"]'), null);

  // Obsidian Prism yield check
  doc.documentElement.setAttribute('data-ag-prism-thought-owner', 'obsidian-prism-thought');
  ctrl.scanNow();
  assert.equal(ctrl.getDebugState().yieldedToPrism, true);
  assert.equal(doc.querySelectorAll('[data-testid="ag-sag-thought-box"]').length, 0);
  assert.equal(titleSpan.textContent, 'Fix Windows 8.3 short paths', 'Yield restores sidebar title losslessly');
  assert.equal(panel.getAttribute('data-ag-sag-thought-hide-src'), null, 'Yield removes translated-only hide attribute');
  assert.ok(!origP.style.display, 'Yield keeps host original paragraph style untouched');

  // Destroy cleans everything
  doc.documentElement.removeAttribute('data-ag-prism-thought-owner');
  ctrl.destroy();
  assert.equal(ctrl.getDebugState().destroyed, true);
  assert.equal(coexist.DEFAULT_CONFIG.modules.thoughtTranslate, false, 'Default config keeps thoughtTranslate strictly OFF');
});

function createBatch3ThoughtDom() {
  const matchesSingle = (el, raw) => {
    const s = raw.trim();
    if (!s || el.nodeType !== 1) return false;
    let rest = s;
    const tm = rest.match(/^[a-zA-Z0-9-]+/);
    if (tm) { if (el.tagName !== tm[0].toUpperCase()) return false; rest = rest.slice(tm[0].length); }
    for (const m of rest.matchAll(/\.([a-zA-Z0-9_-]+)/g)) { if (!el.classList.contains(m[1])) return false; }
    for (const m of rest.matchAll(/\[([^\]=]+)(?:="([^"]*)")?\]/g)) {
      if (!el.hasAttribute(m[1])) return false;
      if (m[2] !== undefined && el.getAttribute(m[1]) !== m[2]) return false;
    }
    return true;
  };
  class Node {
    constructor(nodeType, tagName = '', value = '') {
      this.nodeType = nodeType;
      this.tagName = tagName.toUpperCase();
      this.nodeValue = value;
      this.children = [];
      this.childNodes = [];
      this.parentElement = null;
      this.attrs = new Map();
      this.style = {};
      this.hidden = false;
      this.listeners = new Map();
      this.className = '';
      this.ownerDocument = null;
      this.classList = {
        contains: (c) => String(this.className || '').split(/\s+/).includes(c),
        add: (...cs) => {
          const s = new Set(String(this.className || '').split(/\s+/).filter(Boolean));
          cs.forEach((c) => c && s.add(c));
          this.className = Array.from(s).join(' ');
        },
        remove: (...cs) => {
          const s = new Set(String(this.className || '').split(/\s+/).filter(Boolean));
          cs.forEach((c) => s.delete(c));
          this.className = Array.from(s).join(' ');
        },
      };
    }
    get textContent() { return this.nodeType === 3 ? this.nodeValue : this.childNodes.map((c) => c.textContent).join(''); }
    set textContent(v) {
      this.children = [];
      this.childNodes = [];
      if (this.nodeType === 3) { this.nodeValue = String(v ?? ''); return; }
      if (v !== '' && v !== null && v !== undefined) {
        const tn = new Node(3, '', String(v));
        tn.parentElement = this;
        this.childNodes.push(tn);
      }
    }
    get firstChild() { return this.childNodes[0] || null; }
    get nextElementSibling() {
      if (!this.parentElement) return null;
      const i = this.parentElement.children.indexOf(this);
      return i >= 0 ? this.parentElement.children[i + 1] || null : null;
    }
    setAttribute(k, v) { this.attrs.set(k, String(v)); }
    getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
    hasAttribute(k) { return this.attrs.has(k); }
    removeAttribute(k) { this.attrs.delete(k); }
    appendChild(ch) {
      if (ch.parentElement) ch.remove();
      ch.parentElement = this;
      ch.ownerDocument = this.ownerDocument;
      this.childNodes.push(ch);
      if (ch.nodeType === 1) this.children.push(ch);
      return ch;
    }
    removeChild(ch) {
      this.childNodes = this.childNodes.filter((n) => n !== ch);
      this.children = this.children.filter((n) => n !== ch);
      ch.parentElement = null;
      return ch;
    }
    remove() { this.parentElement?.removeChild(this); }
    addEventListener(ev, fn) { if (!this.listeners.has(ev)) this.listeners.set(ev, []); this.listeners.get(ev).push(fn); }
    removeEventListener() {}
    matches(sel) { return String(sel || '').split(',').some((p) => matchesSingle(this, p)); }
    closest(sel) { let c = this; while (c && c.nodeType === 1) { if (c.matches(sel)) return c; c = c.parentElement; } return null; }
    querySelectorAll(sel) {
      const out = [];
      const w = (n) => { for (const c of n.children) { if (c.matches(sel)) out.push(c); w(c); } };
      w(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }
  const doc = new Node(9, '#document');
  doc.activeElement = null;
  doc.documentElement = new Node(1, 'html');
  doc.head = new Node(1, 'head');
  doc.body = new Node(1, 'body');
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  doc.appendChild(doc.documentElement);
  doc.createElement = (t) => { const e = new Node(1, t); e.ownerDocument = doc; return e; };
  doc.createTextNode = (v) => new Node(3, '', String(v ?? ''));
  const conv = doc.createElement('div');
  conv.setAttribute('data-testid', 'conversation-view');
  conv.setAttribute('data-cascade-id', '77777777-2222-4333-8444-555555555555');
  const card = doc.createElement('div');
  const triggerBtn = doc.createElement('button');
  triggerBtn.setAttribute('data-testid', 'thinking-collapsible-trigger');
  triggerBtn.textContent = 'Réflexion...';
  const panel = doc.createElement('div');
  const origP = doc.createElement('p');
  origP.textContent = 'Analyzing memory leak and stale observer cleanup.';
  panel.appendChild(origP);
  card.appendChild(triggerBtn);
  card.appendChild(panel);
  conv.appendChild(card);
  doc.body.appendChild(conv);
  return { doc, panel, triggerBtn };
}

test('Batch 3: thoughtTranslator supports multi-locale streaming cues, preserves button focus across stream chunks, renders localized error bodies, and protects batch epoch + 35s timeout', async () => {
  const { doc, panel, triggerBtn } = createBatch3ThoughtDom();
  let reqIdx = 0;
  let failNext = false;
  let resolveBatch = null;
  const ctrl = thoughtMod.createThoughtTranslatorController({
    win: {},
    doc,
    coexist,
    enabled: true,
    engine: 'openai',
    targetLang: 'zh-CN',
    triggerMode: 'auto',
    viewMode: 'bilingual',
    translateTitles: true,
    autoObserve: false,
    onRequestTranslate: (req) => {
      reqIdx += 1;
      if (failNext) return Promise.resolve({ ok: false, error: 'HTTP 429 rate limit' });
      return Promise.resolve({ ok: true, data: { translated: `译文#${reqIdx}`, engine: 'openai' } });
    },
    onRequestBatchTitles: () => new Promise((r) => { resolveBatch = r; }),
  });

  // 1. French streaming cue ("Réflexion...") stays gated until completion duration ("Réflexion pendant 5s")
  triggerBtn.textContent = 'Réflexion...';
  ctrl.scanNow();
  assert.equal(reqIdx, 0, 'Must hold auto-translation while French streaming marker is active');
  triggerBtn.textContent = 'Réflexion pendant 5s';
  ctrl.scanNow();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(reqIdx, 1);

  // 2. Preserves toggle button instance & focus during streaming chunks
  let releasePending;
  const ctrl2 = thoughtMod.createThoughtTranslatorController({
    win: {},
    doc,
    coexist,
    enabled: true,
    engine: 'openai',
    targetLang: 'zh-CN',
    triggerMode: 'manual',
    autoObserve: false,
    onRequestTranslate: (req) => new Promise((r) => {
      ctrl2._lastReqId = req.requestId;
      releasePending = r;
    }),
  });
  const p2 = doc.createElement('div');
  doc.querySelector('[data-testid="conversation-view"]').appendChild(p2);
  p2.textContent = 'Step by step investigation of authentication tokens.';
  const pendingPromise = ctrl2.translatePanel(p2, { force: true });
  const toggleBtnBefore = p2.querySelector('[data-testid="ag-sag-thought-toggle"]');
  assert.ok(toggleBtnBefore);
  doc.activeElement = toggleBtnBefore;
  assert.equal(ctrl2.applyStreamChunk(ctrl2._lastReqId, '正在流式增量翻译'), true);
  assert.equal(p2.querySelector('[data-testid="ag-sag-thought-toggle"]'), toggleBtnBefore, 'Must reuse exact toggle button node');
  assert.equal(doc.activeElement, toggleBtnBefore, 'Must keep button focus during stream chunks');
  releasePending({ ok: false, error: '401 Unauthorized' });
  await pendingPromise;
  const errBody = p2.querySelector('[data-testid="ag-sag-thought-body"]');
  assert.equal(errBody.getAttribute('data-error-kind'), 'auth');
  assert.ok(errBody.textContent.includes('401'), 'Error body must display localized diagnostic message');

  // 3. Batch titles epoch guard: switching locale/disabling discards in-flight batch response
  const sideRow = doc.createElement('div');
  sideRow.setAttribute('data-testid', 'conversation-row-sidebar');
  const titleSpan = doc.createElement('span');
  titleSpan.textContent = 'Investigate memory pressure';
  sideRow.appendChild(titleSpan);
  doc.body.appendChild(sideRow);
  ctrl.scanNow();
  assert.ok(typeof resolveBatch === 'function');
  ctrl.configure({ enabled: false });
  resolveBatch({ ok: true, data: { translations: [{ id: '0', translated: '不应该写入的过期标题' }] } });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(titleSpan.textContent, 'Investigate memory pressure');

  // 4. index.js passes >= 30s timeout to novSynergy for translator calls (decoupled from 4s bridge timeout)
  const seenTimeouts = [];
  const coreMod = require('../packages/core/index.js');
  const origSetTimeout = globalThis.setTimeout;
  const freshPanel = doc.createElement('div');
  freshPanel.textContent = 'Investigating bridge timeout decoupling behavior in worker.';
  doc.querySelector('[data-testid="conversation-view"]').appendChild(freshPanel);
  const sag = coreMod.mountSag({
    win: { document: doc },
    doc,
    storage: { getItem: () => null, setItem() {}, removeItem() {} },
    config: { modules: { thoughtTranslate: true, hostI18n: false } },
    novAutoRefresh: false,
    novTransport: (env) => ({ ok: true, reqId: env.reqId, data: { translated: 'OK' } }),
    autoPoll: false,
    autoObserve: false,
    bindVaultShortcut: false,
  });
  globalThis.setTimeout = (fn, ms, ...args) => {
    seenTimeouts.push(ms);
    return origSetTimeout(fn, ms, ...args);
  };
  try {
    await sag.thoughtTranslator.translatePanel(freshPanel, { force: true });
    assert.ok(seenTimeouts.some((ms) => Number(ms) >= 30000), `Expected translator timeout >= 30000ms, got ${JSON.stringify(seenTimeouts)}`);
  } finally {
    globalThis.setTimeout = origSetTimeout;
    sag.destroy();
  }
  ctrl.destroy();
  ctrl2.destroy();
});

test('Batch 4: TranslatorService unbinds apiKey on baseUrl/engine change, blocks custom proxy direct fallback, and aborts active requests on close()', async () => {
  const tmp = makeTempDir('agy-sag-b4-tr-');
  try {
    const secretsFile = path.join(tmp, 'translator-secrets.json');
    const svc = new TranslatorService({ explicitPath: secretsFile });

    // 1. saveProvider unbinds apiKey when baseUrl origin changes without a new key
    svc.saveProvider({ engine: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: 'sk-old-openai-key-1234' });
    assert.equal(svc.getStatus().providers.openai.hasKey, true);
    svc.saveProvider({ engine: 'openai', baseUrl: 'https://proxy.example.com/v1' });
    assert.equal(svc.getStatus().providers.openai.hasKey, false, 'Changing OpenAI baseUrl origin must clear old apiKey');

    // 2. saveProfile unbinds inherited apiKey when engine or baseUrl origin changes
    const pSave = svc.saveProfile({ id: 'p1', name: 'Work', engine: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: 'sk-prof-key-8899' });
    assert.equal(pSave.ok, true);
    const pMoved = svc.saveProfile({ id: 'p1', name: 'Work', engine: 'openai', baseUrl: 'https://alt.example.org/v1', model: 'gpt-4o-mini' });
    assert.equal(pMoved.ok, true);
    assert.equal(pMoved.data.profile.hasKey, false, 'Changing profile baseUrl origin must clear old apiKey');

    // 3. Custom proxyMode without valid customProxyUrl must fail explicitly (no direct bypass)
    const fetchCalled = [];
    const svcNoBypass = new TranslatorService({
      explicitPath: secretsFile,
      env: {},
    });
    // Override hasCustomFetch=false proxyMode check via direct saveProvider
    svcNoBypass.saveProvider({ proxyMode: 'custom', customProxyUrl: '' });
    svcNoBypass.fetchFn = async (url) => { fetchCalled.push(url); return makeFakeResponse([[['should not happen', 'src']]]); };
    svcNoBypass.hasCustomFetch = false;
    const customFail = await svcNoBypass.translate({ engine: 'mt', targetLang: 'zh-CN', text: 'Hello world', force: true });
    assert.equal(customFail.ok, false);
    assert.match(String(customFail.error || ''), /custom\s*proxy|proxyUrl/i);
    assert.equal(fetchCalled.length, 0, 'Custom proxy mode missing customProxyUrl must NEVER fall back to direct fetch');

    // 4. close() aborts in-flight fetch signals and rejects new translate calls
    let seenSignal = null;
    const svcClose = new TranslatorService({
      explicitPath: secretsFile,
      fetchFn: (_url, init) => new Promise((_resolve, reject) => {
        seenSignal = init?.signal || null;
        if (seenSignal) {
          seenSignal.addEventListener('abort', () => reject(seenSignal.reason || new Error('aborted')), { once: true });
        }
      }),
    });
    const pending = svcClose.translate({ engine: 'mt', targetLang: 'zh-CN', text: 'Inflight cancel check', force: true });
    await new Promise((r) => setTimeout(r, 15));
    assert.ok(seenSignal && !seenSignal.aborted);
    svcClose.close();
    assert.equal(seenSignal.aborted, true, 'close() must abort active fetch AbortController');
    const abortedRes = await pending;
    assert.equal(abortedRes.ok, false);
    const afterCloseRes = await svcClose.translate({ engine: 'mt', targetLang: 'zh-CN', text: 'After close' });
    assert.equal(afterCloseRes.ok, false);
    assert.match(String(afterCloseRes.error || ''), /closed/i);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('Batch 5: TranslatorService HTTPS proxy uses CONNECT tunnel exclusively, custom proxy resists NO_PROXY, invalid old baseUrl drops apiKey, batch aborts on close, and WatchDaemon recreates service on restart', async () => {
  const http = await import('node:http');
  const net = await import('node:net');
  const { resolveProxyForUrl, requestViaHttpProxy } = await import('../cli/translator-service.mjs');

  const tmp = makeTempDir('agy-sag-b5-tr-');
  try {
    // 1. custom proxyMode ignores NO_PROXY=* for external domains while keeping loopback direct
    assert.equal(
      resolveProxyForUrl('https://api.openai.com/v1/chat/completions', {
        proxyMode: 'custom',
        customProxyUrl: 'http://127.0.0.1:7890',
        env: { NO_PROXY: '*' },
      }),
      'http://127.0.0.1:7890'
    );
    assert.equal(
      resolveProxyForUrl('http://127.0.0.1:11434/v1/chat/completions', {
        proxyMode: 'custom',
        customProxyUrl: 'http://127.0.0.1:7890',
        env: { NO_PROXY: '*' },
      }),
      null
    );

    // 2. HTTPS requestViaHttpProxy uses CONNECT through proxy server and fails over CONNECT instead of falling back direct
    const connectTargets = [];
    const proxySrv = http.createServer((_req, res) => {
      res.writeHead(405);
      res.end();
    });
    proxySrv.on('connect', (req, clientSocket) => {
      connectTargets.push(req.url);
      // Verify CONNECT attempt arrived at proxy and fail closed cleanly inside tunnel without touching upstream internet
      clientSocket.write('HTTP/1.1 502 TunnelBlockedTest\r\n\r\n');
      clientSocket.destroy();
    });
    await new Promise((resolve) => proxySrv.listen(0, '127.0.0.1', resolve));
    const proxyPort = proxySrv.address().port;
    try {
      await assert.rejects(
        requestViaHttpProxy(
          'https://api.openai.com/v1/models',
          { method: 'GET', headers: {} },
          {
            proxyUrl: `http://127.0.0.1:${proxyPort}`,
            timeoutMs: 2000,
            lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
          }
        ),
        /HTTP CONNECT tunnel failed|502/i
      );
      assert.equal(connectTargets.length, 1);
      assert.match(connectTargets[0], /^(?:\[[0-9a-f:]+\]|[^:]+):443$/i);
      const connectHost = connectTargets[0].slice(0, -4).replace(/^\[|\]$/g, '');
      assert.equal(connectHost, '93.184.216.34');
    } finally {
      proxySrv.close();
    }

    // 3. Invalid corrupted stored baseUrl changing to valid baseUrl clears legacy apiKey
    const secPath = path.join(tmp, 'corrupt-url-secrets.json');
    fs.writeFileSync(
      secPath,
      JSON.stringify({
        providers: {
          openai: {
            baseUrl: '://broken-old-url',
            model: 'gpt-4o-mini',
            apiKey: 'sk-legacy-should-clear-999',
          },
        },
      }),
      { mode: 0o600 }
    );
    const svcUrlFix = new TranslatorService({ explicitPath: secPath });
    assert.equal(svcUrlFix.getStatus().providers.openai.hasKey, true);
    svcUrlFix.saveProvider({ engine: 'openai', baseUrl: 'https://new.example.com/v1' });
    assert.equal(svcUrlFix.getStatus().providers.openai.hasKey, false, 'Moving away from unparseable legacy baseUrl must clear old apiKey');

    // 4. translateBatchTitles returns ok: false when aborted via close() mid-batch
    let holdAbortReject;
    const svcBatchClose = new TranslatorService({
      explicitPath: path.join(tmp, 'batch-close.json'),
      fetchFn: (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal.reason || new Error('Aborted')), { once: true });
          holdAbortReject = () => reject(new Error('Aborted'));
        }),
    });
    const batchPromise = svcBatchClose.translateBatchTitles({
      engine: 'mt',
      targetLang: 'zh-CN',
      items: [
        { id: 't1', text: 'Investigate socket leak' },
        { id: 't2', text: 'Optimize bundle parser' },
      ],
      force: true,
    });
    await new Promise((r) => setTimeout(r, 15));
    svcBatchClose.close();
    const batchRes = await batchPromise;
    assert.equal(batchRes.ok, false, 'Aborted translateBatchTitles on close() must return ok: false');
    assert.match(String(batchRes.error || ''), /closed|abort/i);

    // 5. SagWatchDaemon stop() closes TranslatorService, and subsequent start() recreates a live instance
    const daemon = new SagWatchDaemon({
      port: 9999,
      discoverPort: () => null,
      listTargets: async () => [],
      evalTarget: async () => null,
      enableHostBridge: false,
      homeDir: tmp,
      env: {},
      translatorOpts: {
        explicitPath: path.join(tmp, 'daemon-secrets.json'),
        cachePath: false,
      },
    });
    const firstSvc = daemon.translatorService;
    daemon.stop();
    assert.equal(firstSvc._closed, true);
    await daemon.start();
    try {
      assert.notEqual(daemon.translatorService, firstSvc);
      assert.equal(daemon.translatorService._closed, false);
    } finally {
      daemon.stop();
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
