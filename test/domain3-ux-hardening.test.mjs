import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

import { TranslatorService } from '../cli/translation/service.mjs';
import { normalizeLocalQuotaSummary } from '../cli/watch/quota-summary.mjs';

const require = createRequire(import.meta.url);
const i18n = require('../packages/core/i18n.js');
const coexist = require('../packages/core/coexist.js');
const ctxSourceMod = require('../packages/core/context-source.js');
const safeAutoAccept = require('../packages/core/safe-auto-accept.js');
const themeStudio = require('../packages/core/theme-studio.js');
const stylesMod = require('../packages/core/styles.js');
const hostI18nMod = require('../packages/core/host-i18n.js');
const thoughtMod = require('../packages/core/thought-translator.js');
const readingNavMod = require('../packages/core/reading-nav.js');
const watchdogMod = require('../packages/core/session-watchdog.js');
const radarMod = require('../packages/core/session-radar.js');
const statusPillMod = require('../packages/core/status-pill.js');
const compactGuardMod = require('../packages/core/compact-guard.js');
const prismBridgeMod = require('../packages/core/prism-bridge.js');
const sagCoreMod = require('../packages/core/index.js');

function makeDom() {
  const listeners = new Map();
  function makeNode(tag) {
    const attrs = new Map();
    const cls = new Set();
    const nListeners = new Map();
    const styleProps = new Map();
    let _hidden = false;
    let _text = '';
    const node = {
      tagName: String(tag || 'DIV').toUpperCase(),
      nodeType: 1,
      children: [],
      get childNodes() {
        return node.children;
      },
      parentElement: null,
      get parentNode() {
        return node.parentElement;
      },
      ownerDocument: null,
      disabled: false,
      value: '',
      scrollTop: 0,
      scrollHeight: 0,
      clientWidth: 800,
      scrollWidth: 800,
      offsetWidth: 320,
      offsetHeight: 240,
      dataset: {},
      get hidden() {
        return _hidden || attrs.has('hidden');
      },
      set hidden(v) {
        _hidden = Boolean(v);
        if (_hidden) attrs.set('hidden', '');
        else attrs.delete('hidden');
      },
      style: {
        display: '',
        setProperty(k, v) {
          styleProps.set(k, String(v));
        },
        getPropertyValue(k) {
          return styleProps.get(k) || '';
        },
        removeProperty(k) {
          styleProps.delete(k);
        },
      },
      get isConnected() {
        let cur = node;
        while (cur) {
          if (cur === doc.body || cur === doc.documentElement) return true;
          cur = cur.parentElement;
        }
        return false;
      },
      get firstChild() {
        return node.children[0] || null;
      },
      get nextSibling() {
        if (!node.parentElement) return null;
        const idx = node.parentElement.children.indexOf(node);
        return idx >= 0 ? node.parentElement.children[idx + 1] || null : null;
      },
      get className() {
        return [...cls].join(' ');
      },
      set className(v) {
        cls.clear();
        String(v || '')
          .split(/\s+/)
          .filter(Boolean)
          .forEach((c) => cls.add(c));
      },
      classList: {
        add: (...c) => c.forEach((x) => cls.add(x)),
        remove: (...c) => c.forEach((x) => cls.delete(x)),
        contains: (c) => cls.has(c),
        toggle: (c, f) => (f === undefined ? (cls.has(c) ? cls.delete(c) : cls.add(c)) : f ? cls.add(c) : cls.delete(c)),
      },
      get textContent() {
        return node.children.length ? _text + node.children.map((c) => (c.nodeType === 3 ? c.nodeValue : c.textContent)).join('') : _text;
      },
      set textContent(v) {
        const str = String(v ?? '');
        _text = '';
        node.children.length = 0;
        if (str) {
          node.children.push({
            nodeType: 3,
            nodeValue: str,
            textContent: str,
            parentElement: node,
            get isConnected() {
              return Boolean(node.isConnected);
            },
          });
        }
      },
      setAttribute(k, v) {
        if (k === 'class') {
          node.className = v;
          return;
        }
        if (k === 'hidden') _hidden = true;
        attrs.set(k, String(v));
      },
      getAttribute(k) {
        if (k === 'class') return node.className;
        return attrs.has(k) ? attrs.get(k) : null;
      },
      hasAttribute(k) {
        return k === 'hidden' ? _hidden || attrs.has('hidden') : attrs.has(k);
      },
      removeAttribute(k) {
        if (k === 'hidden') _hidden = false;
        attrs.delete(k);
      },
      appendChild(c) {
        if (c.parentElement) c.parentElement.children = c.parentElement.children.filter((x) => x !== c);
        c.parentElement = node;
        c.ownerDocument = doc;
        node.children.push(c);
        return c;
      },
      insertBefore(c, ref) {
        if (c.parentElement) c.parentElement.children = c.parentElement.children.filter((x) => x !== c);
        c.parentElement = node;
        c.ownerDocument = doc;
        const idx = node.children.indexOf(ref);
        if (idx >= 0) node.children.splice(idx, 0, c);
        else node.children.push(c);
        return c;
      },
      removeChild(c) {
        const idx = node.children.indexOf(c);
        if (idx >= 0) {
          node.children.splice(idx, 1);
          c.parentElement = null;
        }
        return c;
      },
      remove() {
        if (node.parentElement) node.parentElement.removeChild(node);
      },
      contains(target) {
        let cur = target;
        while (cur) {
          if (cur === node) return true;
          cur = cur.parentElement;
        }
        return false;
      },
      addEventListener(ev, fn) {
        if (!nListeners.has(ev)) nListeners.set(ev, []);
        nListeners.get(ev).push(fn);
      },
      removeEventListener(ev, fn) {
        if (!nListeners.has(ev)) return;
        nListeners.set(
          ev,
          nListeners.get(ev).filter((f) => f !== fn)
        );
      },
      dispatchEvent(ev) {
        const e = ev && typeof ev === 'object' ? ev : { type: String(ev) };
        if (!e.target) e.target = node;
        if (!e.currentTarget) e.currentTarget = node;
        e.preventDefault ||= () => {};
        e.stopPropagation ||= () => {};
        for (const fn of nListeners.get(e.type) || []) fn(e);
        return true;
      },
      click() {
        node.dispatchEvent({ type: 'click' });
      },
      focus() {
        doc.activeElement = node;
        let cur = node;
        while (cur) {
          if (cur.host?.shadowRoot) {
            cur.host.shadowRoot.activeElement = node;
            break;
          }
          if (cur.shadowRoot === cur || cur.host) {
            cur.activeElement = node;
          }
          cur = cur.parentElement;
        }
      },
      getBoundingClientRect() {
        return { left: 10, top: 10, right: 330, bottom: 50, width: 320, height: 40 };
      },
      matches(sel) {
        return sel.split(',').some((raw) => {
          let s = raw.trim();
          let invertHidden = false;
          if (s.endsWith(':not([hidden])')) {
            invertHidden = true;
            s = s.slice(0, -':not([hidden])'.length);
          }
          if (!s) return false;
          if (invertHidden && node.hidden) return false;
          if (s.startsWith('.')) return cls.has(s.slice(1).split('[')[0]);
          if (s.startsWith('#')) return node.getAttribute('id') === s.slice(1).split('[')[0];
          const m = /^([a-zA-Z0-9_-]+)?(?:\[([^\]=*^$]+)(?:([*^$]?=)"([^"]*)")?\])?$/.exec(s);
          if (!m) return false;
          if (m[1] && node.tagName.toLowerCase() !== m[1].toLowerCase()) return false;
          if (!m[2]) return Boolean(m[1]);
          const val = node.getAttribute(m[2]);
          if (val === null) return false;
          if (m[4] === undefined) return true;
          if (m[3] === '*=') return val.includes(m[4]);
          return val === m[4];
        });
      },
      closest(sel) {
        let cur = node;
        while (cur && cur.nodeType === 1) {
          if (cur.matches(sel)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      querySelectorAll(sel) {
        const out = [];
        const walk = (rootNode) => {
          for (const c of rootNode.children || []) {
            if (c.matches?.(sel)) out.push(c);
            walk(c);
          }
        };
        walk(node);
        return out;
      },
      querySelector(sel) {
        return node.querySelectorAll(sel)[0] || null;
      },
    };
    return node;
  }

  const doc = {
    hidden: false,
    visibilityState: 'visible',
    activeElement: null,
    documentElement: null,
    head: null,
    body: null,
    createElement: (t) => makeNode(t),
    querySelectorAll: (s) => [...(doc.head?.querySelectorAll(s) || []), ...(doc.body?.querySelectorAll(s) || [])],
    querySelector: (s) => doc.head?.querySelector(s) || doc.body?.querySelector(s) || null,
    getElementById: (id) => doc.querySelector(`[id="${id}"]`),
    addEventListener: (ev, fn) => {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    removeEventListener: (ev, fn) => {
      if (!listeners.has(ev)) return;
      listeners.set(
        ev,
        listeners.get(ev).filter((f) => f !== fn)
      );
    },
    dispatchEvent: (ev) => {
      for (const fn of listeners.get(ev?.type) || []) fn(ev);
    },
  };
  doc.documentElement = makeNode('html');
  doc.head = makeNode('head');
  doc.body = makeNode('body');
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  const win = {
    document: doc,
    innerWidth: 1280,
    innerHeight: 800,
    navigator: { language: 'zh-CN' },
    getComputedStyle: () => ({ display: 'block', visibility: 'visible', flexDirection: 'column', opacity: '1' }),
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    addEventListener() {},
    removeEventListener() {},
  };
  return { doc, win, makeNode };
}

function hexToRgb(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  assert.ok(m, `Expected 6-digit hex color, got: ${hex}`);
  return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
}
function relLum([r, g, b]) {
  const f = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrastRatio(hexA, hexB) {
  const l1 = relLum(hexToRgb(hexA));
  const l2 = relLum(hexToRgb(hexB));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test('Domain 3 (A): SafeAutoAccept supports 10-locale translated buttons, blocks TOCTOU mutation & workspace mismatch, and gates custom-rule edits', () => {
  const { doc, win, makeNode } = makeDom();

  // 1. Generic non-approval dialog with <pre> code and "Allow" word must NOT be approved
  const genericDlg = makeNode('div');
  genericDlg.setAttribute('role', 'dialog');
  const code = makeNode('pre');
  code.textContent = 'Allow access check';
  const genBtn = makeNode('button');
  genBtn.textContent = 'Allow once';
  genericDlg.appendChild(code);
  genericDlg.appendChild(genBtn);
  doc.body.appendChild(genericDlg);

  // 2. Approval card WITHOUT workspace/request-id must fail closed; matching workspace + verified request ID dispatches click honestly
  const cardNoWs = makeNode('div');
  cardNoWs.setAttribute('id', 'dom-only-id');
  cardNoWs.setAttribute('data-testid', 'permission-request-card');
  const cmdNoWs = makeNode('code');
  cmdNoWs.textContent = 'git status';
  const btnNoWs = makeNode('button');
  btnNoWs.textContent = 'Allow once';
  cardNoWs.appendChild(cmdNoWs);
  cardNoWs.appendChild(btnNoWs);
  doc.body.appendChild(cardNoWs);

  doc.documentElement.setAttribute('data-workspace', 'repo-a');
  const card = makeNode('div');
  card.setAttribute('data-testid', 'permission-request-card');
  card.setAttribute('data-request-id', 'req-ru-1');
  card.setAttribute('data-workspace', 'repo-a');
  const cmdEl = makeNode('code');
  cmdEl.textContent = 'git status';
  const allowBtn = makeNode('button');
  allowBtn.setAttribute('data-ag-orig-text', 'Allow once');
  allowBtn.textContent = 'Разрешить один раз';
  let clicked = 0;
  allowBtn.addEventListener('click', () => {
    clicked += 1;
  });
  card.appendChild(cmdEl);
  card.appendChild(allowBtn);
  doc.body.appendChild(card);

  const ctl = safeAutoAccept.createSafeAutoAcceptController({
    win,
    doc,
    enabled: true,
    policy: 'readonly-safe',
    cooldownMs: 0,
    autoObserve: false,
    verifyApprovalRequest: ({ rawRequestId, workspace }) => Boolean(rawRequestId && workspace?.ok),
  });
  try {
    const res1 = ctl.scanNow();
    assert.equal(clicked, 1, 'Translated approval card button must be clicked once');
    assert.equal(res1.dispatched, 1, 'Generic [role="dialog"] and unverified card must not trigger auto-accept');
    assert.equal(res1.accepted, 0, 'Unconfirmed UI click must be classified as dispatched rather than host accepted');
    assert.ok(ctl.getAuditLog().some((x) => x.decision === 'dispatched' && x.reason.endsWith(':dispatched')));
    cardNoWs.remove();

    // 3. Cross-workspace mismatch card + live TOCTOU drift between inspect & click
    doc.documentElement.setAttribute('data-workspace', 'repo-a');
    const card2 = makeNode('div');
    card2.setAttribute('data-testid', 'approval-card-cross');
    card2.setAttribute('data-request-id', 'req-cross-1');
    card2.setAttribute('data-workspace', 'repo-b');
    const cmd2 = makeNode('code');
    cmd2.textContent = 'git status';
    const allowBtn2 = makeNode('button');
    allowBtn2.textContent = 'Einmal erlauben'; // German translated Allow once
    card2.appendChild(cmd2);
    card2.appendChild(allowBtn2);
    doc.body.appendChild(card2);

    const res2 = ctl.scanNow();
    assert.equal(res2.skippedPolicy >= 1, true, 'Cross-workspace card metadata must skip auto-accept safely');
    const wsBlockedLog = ctl.getAuditLog().find((x) => x.reason === 'cross-workspace-mismatch');
    assert.ok(wsBlockedLog, 'Audit log must record cross-workspace-mismatch reason');

    // Unverified card (missing data-workspace while host has data-workspace) must fail closed
    const cardMissingWs = makeNode('div');
    cardMissingWs.setAttribute('data-testid', 'approval-card-unverified');
    cardMissingWs.setAttribute('data-request-id', 'req-unverified-1');
    const cmdMissing = makeNode('code');
    cmdMissing.textContent = 'git status';
    const allowBtnMissing = makeNode('button');
    allowBtnMissing.textContent = 'Run';
    cardMissingWs.appendChild(cmdMissing);
    cardMissingWs.appendChild(allowBtnMissing);
    doc.body.appendChild(cardMissingWs);

    // TOCTOU check: card passes initial read as safe (matching workspace), then mutates before performClick()
    const card3 = makeNode('div');
    card3.setAttribute('data-testid', 'permission-request-card');
    card3.setAttribute('data-request-id', 'req-toctou-1');
    card3.setAttribute('data-workspace', 'repo-a');
    const cmd3 = makeNode('code');
    let cmdReads = 0;
    const cmdText3 = {
      nodeType: 3,
      parentElement: cmd3,
      get nodeValue() {
        cmdReads += 1;
        return cmdReads === 1 ? 'git status' : 'rm -rf /';
      },
      get textContent() {
        return this.nodeValue;
      },
    };
    cmd3.children.push(cmdText3);
    const allowBtn3 = makeNode('button');
    allowBtn3.textContent = 'Разрешить один раз';
    let toctouClicked = 0;
    allowBtn3.addEventListener('click', () => {
      toctouClicked += 1;
    });
    card3.appendChild(cmd3);
    card3.appendChild(allowBtn3);
    doc.body.appendChild(card3);

    ctl.scanNow();
    assert.equal(toctouClicked, 0, 'TOCTOU mutation before click must abort click');
    const wsUnverifiedLog = ctl.getAuditLog().find((x) => x.reason === 'workspace-unverified');
    assert.ok(wsUnverifiedLog, 'Audit log must record workspace-unverified when card lacks workspace on scoped host');
    const toctouLog = ctl.getAuditLog().find((x) => x.reason === 'request-changed-aborted');
    assert.ok(toctouLog, 'Audit log must record request-changed-aborted on TOCTOU mutation');
  } finally {
    ctl.destroy();
  }

  // 4. evaluateLiveApprovalTransition requires explicit re-confirm on custom allow-rule modification
  const baseLiveCustom = coexist.sanitizeConfig({
    modules: { safeAutoAccept: true },
    autoAcceptPolicy: 'custom',
    autoAcceptDryRun: false,
    autoAcceptPaused: false,
    autoAcceptCustomPatterns: ['^npm test$'],
  });
  const nextCustomEdit = { ...baseLiveCustom, autoAcceptCustomPatterns: ['^npm test$', '^pytest -q$'] };
  const tRuleEdit = coexist.evaluateLiveApprovalTransition(baseLiveCustom, nextCustomEdit);
  assert.equal(tRuleEdit.needsConfirm, true);
  assert.equal(tRuleEdit.reason, 'custom-rules-changed');

  // Same rules in identical order must not prompt unnecessarily
  const tRuleSame = coexist.evaluateLiveApprovalTransition(baseLiveCustom, {
    ...baseLiveCustom,
    autoAcceptCustomPatterns: ['^npm test$'],
  });
  assert.equal(tRuleSame.needsConfirm, false);
});

test('Domain 3 (B): All 15 ThemeStudio skins satisfy WCAG contrast, custom appearance stays locked across presets, and Prism yield isolates root tokens', () => {
  for (const [id, spec] of Object.entries(themeStudio.THEME_PRESETS)) {
    if (id === 'native' || !spec?.vars) continue;
    const bg = spec.vars['--background'];
    const card = spec.vars['--card'] || bg;
    const fg = spec.vars['--foreground'];
    const muted = spec.vars['--sag-muted'] || spec.vars['--muted-foreground'];
    const primary = spec.vars['--primary'];
    const err = spec.vars['--error'];
    const warn = spec.vars['--warning'];
    assert.ok(contrastRatio(fg, bg) >= 7.0, `${id} foreground vs background contrast too low`);
    assert.ok(contrastRatio(muted, card) >= 4.5, `${id} muted vs card contrast must be >= 4.5`);
    assert.ok(contrastRatio(err, card) >= 4.5, `${id} error vs card contrast must be >= 4.5`);
    assert.ok(contrastRatio(warn, card) >= 4.3, `${id} warning vs card contrast must be >= 4.3`);
    assert.ok(contrastRatio(primary, card) >= 3.2, `${id} primary vs card contrast must be >= 3.2`);
  }

  // Custom skin/accent stays locked when applying essential / i18n-only presets
  const lockedSkinCfg = coexist.sanitizeConfig({
    modules: { compactGuard: true, hostI18n: true, themeStudio: true },
    themePreset: 'nord-frost',
    themeAccent: 'cobalt',
  });
  assert.equal(coexist.hasCustomAppearanceLock(lockedSkinCfg), true);
  const essentialPatch = coexist.resolvePresetPatch('essential', lockedSkinCfg);
  assert.equal(essentialPatch.modules.themeStudio, true, 'Essential preset must preserve custom locked skin');

  // Prism yield strips global root overrides from customCss and strips .ag-cs-* selectors
  const cleanedCss = themeStudio.sanitizeCustomCss('.ag-cs-pill { color: red; } .safe { opacity: 0.9; }');
  assert.equal(cleanedCss.includes('.ag-cs-'), false, 'Forbidden .ag-cs- selector must be stripped');
  assert.equal(cleanedCss.includes('.safe'), true, 'Safe scoped rules alongside forbidden selectors survive cleanly');
  const { doc, win } = makeDom();
  doc.documentElement.setAttribute('data-ag-cs-style', 'prism-obsidian');

  const ctl = themeStudio.createThemeStudioController({
    win,
    doc,
    coexist,
    enabled: true,
    conflictPolicy: 'yield',
    preset: 'warm-paper',
    customCss: ':root { --background: #fff; } .my-custom-badge { opacity: 0.9; }',
  });
  try {
    const st = ctl.getDebugState();
    assert.equal(st.prismDetected, true);
    assert.equal(st.colorsYielded, true);
    const styleEl = doc.getElementById(themeStudio.STYLE_ID);
    const cssText = styleEl?.textContent || '';
    assert.equal(/(?:^|\n|\}):root\s*\{/.test(cssText), false, 'Root customCss tokens must yield while Prism owns colors');
    assert.equal(cssText.includes('.my-custom-badge'), true, 'Safe scoped user custom CSS classes remain active');
  } finally {
    ctl.destroy();
  }
});

test('Domain 3 (C1): ThoughtTranslator hides hide-button on error/stopped, aborts in-flight via Stop, and guards reused title nodes', async () => {
  const { doc, win, makeNode } = makeDom();

  const panel = makeNode('div');
  panel.setAttribute('data-testid', 'thinking-panel');
  const toggleBtn = makeNode('button');
  toggleBtn.textContent = 'Thinking';
  const body = makeNode('div');
  body.textContent = 'Analyzing step by step with technical tokens and AST cache checks.';
  panel.appendChild(toggleBtn);
  panel.appendChild(body);
  doc.body.appendChild(panel);

  const sidebarRow = makeNode('div');
  sidebarRow.setAttribute('data-testid', 'conversation-row-sidebar');
  const titleNode = makeNode('span');
  titleNode.setAttribute('data-testid', 'conversation-title');
  titleNode.textContent = 'Build pipeline audit';
  sidebarRow.appendChild(titleNode);
  doc.body.appendChild(sidebarRow);

  let cancelCalls = 0;
  let resolveTranslate;
  const ctl = thoughtMod.createThoughtTranslatorController({
    win,
    doc,
    coexist,
    enabled: true,
    triggerMode: 'manual',
    viewMode: 'translated',
    translateTitles: true,
    autoObserve: false,
    getEffectiveLang: () => 'zh-CN',
    onRequestTranslate: () =>
      new Promise((resolve) => {
        resolveTranslate = resolve;
      }),
    onRequestBatchTitles: async ({ items }) => ({
      ok: true,
      data: { translations: items.map(() => '构建流水线审计') },
    }),
    onCancelTranslate: () => {
      cancelCalls += 1;
    },
  });

  try {
    // 1. Trigger translation -> while in-flight, click Stop -> aborts cleanly & hides invalid Hide button
    const pTrans = ctl.translatePanel(panel);
    await new Promise((r) => setTimeout(r, 10));
    const stopBtn = panel.querySelector('[data-testid="ag-sag-thought-stop"]');
    assert.ok(stopBtn && !stopBtn.hidden, 'Stop action must be shown while translating');
    stopBtn.click();
    resolveTranslate({ ok: true, data: { text: 'Late chunk after stop' } });
    await pTrans;
    assert.equal(cancelCalls, 1, 'onCancelTranslate must fire when user clicks Stop');
    const hideBtnAfterStop = panel.querySelector('[data-testid="ag-sag-thought-toggle"]');
    assert.equal(hideBtnAfterStop?.hidden ?? true, true, 'Hide button must stay hidden when stopped/errored');
    assert.equal(body.hasAttribute('data-ag-sag-thought-hidden'), false, 'Original prose must remain visible when stopped');

    // 2. Title translation guards recycled virtual DOM node against overwriting a newer row title
    ctl.scanNow();
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(titleNode.textContent, '构建流水线审计');
    // Simulate React virtual scroll updating the recycled TextNode directly in-place
    titleNode.children[0].nodeValue = 'Completely new conversation';
    ctl.configure({ translateTitles: false });
    assert.equal(titleNode.children[0].nodeValue, 'Completely new conversation', 'Disabling must never clobber reused title node');

    // 3. Settings Search renders direct jump item for split thought translation timing control
    const sHost = makeNode('div');
    doc.body.appendChild(sHost);
    const pb = prismBridgeMod.createPrismBridgeController({
      win,
      doc,
      coexist,
      hostContainer: sHost,
      getConfig: () => coexist.sanitizeConfig({ hostI18nLocale: 'zh-CN', modules: { thoughtTranslate: true } }),
      onUpdateConfig: () => {},
    });
    const searchInput = doc.querySelector('.ag-sag-search-input');
    if (searchInput) {
      searchInput.value = '何时翻译';
      searchInput.dispatchEvent({ type: 'input' });
      const zhStrings = i18n.getSagStrings('zh-CN');
      assert.ok(sHost.textContent.includes(zhStrings.thoughtTriggerWhenLabel), 'Search results must surface split thoughtTriggerWhenLabel item');
      assert.equal(sHost.textContent.includes('Trigger & Display Mode'), false);
    }
    pb.destroy();
  } finally {
    ctl.destroy();
  }
});

test('Domain 3 (C2 & D): Watchdog, Radar, StatusPill HUD, and all 10 UI locales hold strict safety & completeness invariants', () => {
  let fakeNow = 1_000_000;
  const wd = watchdogMod.createSessionWatchdog({ enabled: true, stallThresholdSeconds: 60, now: () => fakeNow });

  // Streaming intermediate polls in one turn coalesce into single turn delta on stream end
  wd.observe({ snap: { cascadeId: 'c-1', usedPct: 20, streaming: true }, threshold: 80 });
  wd.observe({ snap: { cascadeId: 'c-1', usedPct: 22, streaming: true }, threshold: 80 });
  wd.observe({ snap: { cascadeId: 'c-1', usedPct: 25, streaming: false }, threshold: 80 });
  assert.equal(wd.getDebugState('c-1').current.deltas.length, 1, 'Intra-turn streaming polls must coalesce into one turn delta');
  assert.equal(wd.getDebugState('c-1').current.lastDeltaPct, 5);

  // Resume from background sleep reanchors timestamps instead of firing instant false stall
  wd.observe({ snap: { cascadeId: 'c-1', usedPct: 26, streaming: true }, threshold: 80 });
  fakeNow += 120_000;
  wd.reanchorProgressTimestamps();
  const afterWake = wd.observe({ snap: { cascadeId: 'c-1', usedPct: 26, streaming: true }, threshold: 80 });
  assert.equal(afterWake.stalled, false, 'Reanchor on focus/wake must suppress immediate false stall alert');

  // Radar: same start/end quiet hours normalize to empty; title containing "waiting for approval" does not mark idle row awaiting
  assert.equal(radarMod.normalizeQuietHours('22:00-22:00'), '');
  const { doc, win, makeNode } = makeDom();
  const rowWithTrickTitle = makeNode('div');
  const titleSpan = makeNode('span');
  titleSpan.setAttribute('data-testid', 'conversation-title');
  titleSpan.textContent = 'Fix waiting for approval banner bug';
  rowWithTrickTitle.appendChild(titleSpan);
  assert.equal(radarMod.classifyRowStatus(rowWithTrickTitle), 'idle', 'Conversation title text must not hijack row status');

  // Radar awaiting notifyMode blocks audio notifications for 'completed' transitions & destroy() closes active notifications
  let chimeCount = 0;
  let closedNotifs = 0;
  class FakeNotif {
    constructor(title, opts) {
      this.title = title;
      this.opts = opts;
    }
    close() {
      closedNotifs += 1;
    }
  }
  FakeNotif.permission = 'granted';
  win.Notification = FakeNotif;
  doc.hidden = true;
  const rCtl = radarMod.createSessionRadarController({
    win,
    doc,
    i18n,
    enabled: true,
    notifyMode: 'awaiting',
    audioMode: 'chime',
    onPlayChime: () => {
      chimeCount += 1;
      return true;
    },
  });
  rCtl.sync([{ id: 's1', status: 'running', title: 'Task A' }]);
  rCtl.sync([{ id: 's1', status: 'completed', title: 'Task A' }]);
  assert.equal(chimeCount, 0, 'notifyMode=awaiting must not chime on completed transitions');
  rCtl.sync([{ id: 's1', status: 'awaiting_decision', title: 'Task A' }]);
  assert.equal(chimeCount, 1);
  assert.equal(rCtl.getDebugState().activeNotifCount, 1);
  rCtl.destroy();
  assert.equal(closedNotifs, 1, 'destroy() must close active Notification instances');

  // StatusPill: live autoAccept segment stays alongside eta/nov and Prism Shadow HUD detaches cleanly on unmount
  const segs = statusPillMod.computeHudSegments({
    cfg: coexist.sanitizeConfig({ modules: { compactGuard: true, safeAutoAccept: true, sessionWatchdog: true } }),
    snap: { usedPct: 50, usedTokens: 50000, maxTokens: 100000 },
    watchdog: { stalled: true, stalledForSec: 200 },
    autoAccept: { enabled: true, paused: false, dryRun: false },
    strings: i18n.getStrings('zh-CN'),
    statusStrings: i18n.getStatusStrings('zh-CN'),
  });
  assert.ok(segs.some((s) => s.id === 'autoAccept'), 'Live autoAccept segment must be emitted');

  // CompactGuard disables watchdog cleanly -> lastWatchdog resets stalled=false
  const cg = compactGuardMod.createCompactGuardController({
    win,
    doc,
    coexist,
    i18n,
    config: { modules: { compactGuard: false, sessionWatchdog: true }, stallThresholdSeconds: 60 },
  });
  cg.updateConfig({ modules: { sessionWatchdog: false } });
  assert.equal(cg.getDebugState().watchdog.stalled, false);
  cg.destroy();

  // All 10 UI locales have complete keys without raw English placeholders or Prism leaks
  const enSag = i18n.getSagStrings('en');
  for (const loc of ['zh-CN', 'zh-TW', 'yue', 'ja', 'ko', 'es', 'fr', 'de', 'ru', 'pt-BR']) {
    const cur = i18n.getSagStrings(loc);
    assert.ok(cur.thoughtOfflineErr && cur.thoughtOfflineErr !== enSag.thoughtOfflineErr, `${loc} thoughtOfflineErr translated`);
    assert.ok(cur.themeMatchaJournal && cur.themeMatchaJournal !== enSag.themeMatchaJournal, `${loc} themeMatchaJournal translated`);
    assert.ok(cur.guardAutoAcceptCustomApply && cur.guardAutoAcceptCustomApply !== enSag.guardAutoAcceptCustomApply, `${loc} custom apply translated`);
    assert.ok(cur.thoughtErrDetails && cur.thoughtErrDetails !== enSag.thoughtErrDetails, `${loc} thoughtErrDetails translated`);
    assert.ok(cur.thoughtAlreadyTargetLang && cur.thoughtAlreadyTargetLang !== enSag.thoughtAlreadyTargetLang, `${loc} thoughtAlreadyTargetLang translated`);
    assert.ok(cur.thoughtConnectedMsFmt && cur.thoughtConnectedMsFmt !== enSag.thoughtConnectedMsFmt, `${loc} thoughtConnectedMsFmt translated`);
  }
});

test('Domain 3 (D1): Strict requestId, WeakMap button recovery, 30-rule limit, Nord link & Prism CSS isolation', () => {
  const { doc, win, makeNode } = makeDom();

  // 1. requireVerifiedRequest rejects generic DOM id & missing request ID; workspace binding enforced; WeakMap preserves EN label across pt-BR/zh-TW
  const hI18n = hostI18nMod.createHostI18nController({ win, doc, coexist, enabled: true, locale: 'pt-BR' });
  doc.documentElement.setAttribute('data-workspace', 'repo-a');
  const cardNoId = makeNode('div');
  cardNoId.setAttribute('id', 'generic-dom-card');
  cardNoId.setAttribute('data-testid', 'permission-request-card');
  cardNoId.setAttribute('data-workspace', 'repo-a');
  const cmd1 = makeNode('code');
  cmd1.textContent = 'git status';
  const btnNoId = makeNode('button');
  btnNoId.textContent = 'Executar';
  cardNoId.appendChild(cmd1);
  cardNoId.appendChild(btnNoId);
  doc.body.appendChild(cardNoId);

  const cardPt = makeNode('div');
  cardPt.setAttribute('data-testid', 'permission-request-card');
  cardPt.setAttribute('data-request-id', 'req-pt-1');
  cardPt.setAttribute('data-workspace', 'repo-a');
  const cmd2 = makeNode('code');
  cmd2.textContent = 'git status';
  const btnPt = makeNode('button');
  const btnPtTxt = { nodeType: 3, parentElement: btnPt, nodeValue: 'Run', textContent: 'Run' };
  btnPt.children.push(btnPtTxt);
  cardPt.appendChild(cmd2);
  cardPt.appendChild(btnPt);
  doc.body.appendChild(cardPt);
  hI18n.scanNow?.();

  const cardPersistentZhTw = makeNode('div');
  cardPersistentZhTw.setAttribute('data-testid', 'permission-request-card');
  cardPersistentZhTw.setAttribute('data-request-id', 'req-tw-persist');
  cardPersistentZhTw.setAttribute('data-workspace', 'repo-a');
  const cmd3 = makeNode('code');
  cmd3.textContent = 'git status';
  const btnTw = makeNode('button');
  btnTw.textContent = '一律允許';
  cardPersistentZhTw.appendChild(cmd3);
  cardPersistentZhTw.appendChild(btnTw);
  doc.body.appendChild(cardPersistentZhTw);

  let ptClicks = 0;
  let twClicks = 0;
  btnPt.addEventListener('click', () => { ptClicks += 1; });
  btnTw.addEventListener('click', () => { twClicks += 1; });

  const ctl = safeAutoAccept.createSafeAutoAcceptController({
    win,
    doc,
    hostI18n: hI18n,
    requireVerifiedRequest: true,
    requireWorkspaceMatch: true,
    verifyApprovalRequest: ({ rawRequestId, workspace }) => Boolean(rawRequestId && workspace?.ok),
    enabled: true,
    policy: 'readonly-safe',
    dryRun: false,
    cooldownMs: 0,
    autoObserve: false,
  });
  try {
    ctl.scanNow();
    assert.equal(ptClicks, 1, 'Verified pt-BR/WeakMap request must execute');
    assert.equal(twClicks, 0, 'zh-TW persistent allow (一律允許) must be blocked');
    const logs = ctl.getAuditLog();
    assert.ok(logs.some((x) => x.reason === 'missing-request-id'), 'Card with only generic DOM id must record missing-request-id');
    assert.equal(
      safeAutoAccept.classifyApprovalCard({ cardText: 'git status', buttonText: '一律允許' }).reason,
      'persistent-allow-blocked',
      'zh-TW persistent allow (一律允許) classifier verdict must record persistent-allow-blocked'
    );
  } finally {
    ctl.destroy();
    hI18n.destroy();
  }

  // 2. >30 rules, mixed non-strings & invalid regexes are ALL rejected cleanly in inspectConfigPatch
  const overRules = Array.from({ length: 31 }, (_, idx) => `^echo rule-${idx}$`);
  assert.ok(coexist.inspectConfigPatch({ autoAcceptCustomPatterns: overRules }).invalidFields.includes('autoAcceptCustomPatterns'));
  assert.ok(coexist.inspectConfigPatch({ autoAcceptCustomPatterns: ['^npm test$', 123] }).invalidFields.includes('autoAcceptCustomPatterns'), 'Mixed non-string patterns must be flagged invalid');
  assert.ok(coexist.inspectConfigPatch({ autoAcceptCustomPatterns: ['[unclosed'] }).invalidFields.includes('autoAcceptCustomPatterns'), 'Invalid regex syntax must be flagged invalid');

  // 3. themeUserDisabled + themeAutoPair + themeCjkFont=false lock behavior
  const userOffCfg = coexist.sanitizeConfig({
    modules: { compactGuard: true, themeStudio: false },
    themeUserDisabled: true,
  });
  const recPatch = coexist.resolvePresetPatch('full-auto', userOffCfg);
  assert.equal(recPatch.modules.themeStudio, false, 'Preset application must respect explicit themeUserDisabled');
  assert.equal(coexist.hasCustomAppearanceLock(coexist.sanitizeConfig({ modules: { themeStudio: true }, themeAutoPair: true })), true);
  assert.equal(coexist.hasCustomAppearanceLock(coexist.sanitizeConfig({ modules: { themeStudio: true }, themeCjkFont: false })), true);

  // 4. Prism yield strips :is(html, body), wildcard * { color }, nested @media root rules, and keeps resolved native
  const { doc: tDoc, win: tWin } = makeDom();
  tDoc.documentElement.setAttribute('data-ag-cs-style', 'prism-dark');
  const ts = themeStudio.createThemeStudioController({
    win: tWin,
    doc: tDoc,
    coexist,
    enabled: true,
    conflictPolicy: 'yield',
    preset: 'warm-paper',
    customCss: '* { color: red !important; } :is(html, body) { background: #fff !important; } @media screen { html { color: #000; } } .keep-safe { border-radius: 6px; }',
  });
  try {
    assert.equal(tDoc.documentElement.getAttribute('data-ag-sag-theme-resolved'), 'native');
    const css = tDoc.getElementById(themeStudio.STYLE_ID)?.textContent || '';
    assert.equal(css.includes('color: red'), false, 'Yield mode must strip unscoped wildcard * color rules');
    assert.equal(css.includes('background: #fff'), false, 'Yield mode must strip :is(html, body) global background');
    assert.equal(css.includes('.keep-safe'), true, 'Scoped custom rules stay intact');
  } finally {
    ts.destroy();
  }

  // 5. styles.js CORE_CSS invariants: Nord --sag-link token, >=3:1 active subtab border, gated warm-paper selector, and [hidden] rule on reading nav
  assert.ok(stylesMod.CORE_CSS.includes('--sag-link:var(--link,var(--sag-theme-accent'));
  assert.ok(stylesMod.CORE_CSS.includes('border-color:var(--sag-accent,var(--primary,#2563eb))'));
  assert.ok(stylesMod.CORE_CSS.includes('[data-ag-sag-theme-colors="active"][data-ag-sag-theme-resolved="warm-paper"]'));
  assert.ok(stylesMod.CORE_CSS.includes('.ag-sag-rnav-rail[hidden],.ag-sag-rnav-outline[hidden]{display:none!important;}'));
});

test('Domain 3 (D2): Real fetch abort via cancel, streaming TDZ fix, auth settings CTA, title guard, turnCount, TTS & shadow host', async () => {
  // 1. TranslatorService handleBridgeRequest('sag:translate_cancel') aborts in-flight fetch AbortSignal inside isolated tmpdir
  const tmpSvcDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sag-d3-svc-'));
  let seenSignal = null;
  let abortedFlag = false;
  const svc = new TranslatorService({
    explicitPath: path.join(tmpSvcDir, 'secrets.json'),
    homeDir: tmpSvcDir,
    env: {},
    cachePath: path.join(tmpSvcDir, 'cache.json'),
    fetchFn: (_url, init) => {
      seenSignal = init?.signal || null;
      return new Promise((_resolve, reject) => {
        if (seenSignal) {
          seenSignal.addEventListener('abort', () => {
            abortedFlag = true;
            const err = new Error('The operation was aborted');
            err.name = 'AbortError';
            reject(err);
          });
        }
      });
    },
  });
  try {
    svc.saveConfig({
      engine: 'openai',
      baseUrl: 'https://api.example.com/v1',
      model: 'gpt-4o-mini',
      apiKey: 'sk-test-token-1234',
    });
    const pendingReq = svc.handleBridgeRequest('sag:translate_text', {
      requestId: 'req-cancel-1',
      text: 'Test thinking stream block for cancellation.',
      targetLang: 'zh-CN',
      kind: 'thought',
    });
    await new Promise((r) => setTimeout(r, 15));
    const cancelRes = await svc.handleBridgeRequest('sag:translate_cancel', { requestId: 'req-cancel-1' });
    const trRes = await pendingReq;
    assert.equal(cancelRes.ok, true);
    assert.equal(abortedFlag, true, 'sag:translate_cancel must abort active underlying fetch AbortSignal');
    assert.equal(trRes.ok, false);
  } finally {
    svc.close();
    fs.rmSync(tmpSvcDir, { recursive: true, force: true });
  }

  // 2. ThoughtTranslator skips breadcrumbs, preserves original tooltip title, and restores cleanly on restoreTitles()
  const { doc, win, makeNode } = makeDom();
  const breadcrumb = makeNode('span');
  breadcrumb.setAttribute('data-testid', 'breadcrumb-segment');
  breadcrumb.textContent = 'Refactor agent architecture';
  const sidebarRow = makeNode('div');
  sidebarRow.setAttribute('data-testid', 'conversation-row-sidebar');
  const titleNode = makeNode('span');
  titleNode.setAttribute('data-testid', 'conversation-title');
  titleNode.textContent = 'Fix CI pipeline race';
  sidebarRow.appendChild(titleNode);
  doc.body.appendChild(breadcrumb);
  doc.body.appendChild(sidebarRow);

  const tt = thoughtMod.createThoughtTranslatorController({
    win,
    doc,
    coexist,
    i18n,
    enabled: true,
    translateTitles: true,
    getEffectiveLang: () => 'zh-CN',
    viewMode: 'translated',
    autoObserve: false,
    onRequestBatchTitles: async ({ items }) => {
      assert.equal(items.some((x) => x.original === 'Refactor agent architecture'), false, 'Breadcrumbs must never be translated as titles');
      return {
        ok: true,
        data: {
          translations: items.map(() => '修复 CI 流水线竞态'),
        },
      };
    },
  });
  try {
    tt.scanNow();
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(titleNode.textContent, '修复 CI 流水线竞态');
    assert.equal(titleNode.getAttribute('data-ag-sag-orig-title'), 'Fix CI pipeline race');
    assert.equal(titleNode.getAttribute('title'), '修复 CI 流水线竞态 · Fix CI pipeline race');
    tt.configure({ translateTitles: false });
    assert.equal(titleNode.textContent, 'Fix CI pipeline race');
    assert.equal(titleNode.getAttribute('data-ag-sag-orig-title'), null);
    assert.equal(titleNode.getAttribute('title'), null);
  } finally {
    tt.destroy();
  }

  // 3. Watchdog with explicit turnCount coalesces multiple idle ticks on the same turn
  let fakeNow = 2_000_000;
  const wd = watchdogMod.createSessionWatchdog({ enabled: true, stallThresholdSeconds: 60, now: () => fakeNow });
  wd.observe({ snap: { cascadeId: 't-1', usedPct: 20, turnCount: 1, streaming: false }, threshold: 80 });
  wd.observe({ snap: { cascadeId: 't-1', usedPct: 24, turnCount: 1, streaming: false }, threshold: 80 });
  assert.equal(wd.getDebugState('t-1').current.deltas.length, 0, 'Same turnCount must not synthesize extra turn delta');
  wd.observe({ snap: { cascadeId: 't-1', usedPct: 29, turnCount: 2, streaming: false }, threshold: 80 });
  assert.equal(wd.getDebugState('t-1').current.deltas.length, 1);

  // 4. CompactGuard still runs background stall detection while doc.hidden=true & notifies threshold once
  let stallNotified = 0;
  let thresholdAlerts = 0;
  doc.hidden = true;
  let samplePct = 90;
  let streamingNow = true;
  const cg = compactGuardMod.createCompactGuardController({
    win,
    doc,
    coexist,
    i18n,
    autoPoll: false,
    now: () => fakeNow,
    config: { modules: { compactGuard: true, sessionWatchdog: true }, compactThreshold: 85, stallThresholdSeconds: 60 },
    getContextSnapshot: () => ({ cascadeId: 'bg-1', usedFraction: samplePct / 100, usedTokens: samplePct * 1000, maxTokens: 100000, streaming: streamingNow }),
    onStallDetected: () => { stallNotified += 1; },
    onThresholdAlert: () => { thresholdAlerts += 1; },
  });
  try {
    await cg.evaluateNow();
    fakeNow += 65_000;
    await cg.evaluateNow();
    assert.equal(stallNotified, 1, 'Background Watchdog must detect stall even when window is hidden');
    streamingNow = false;
    await cg.evaluateNow();
    await cg.evaluateNow();
    assert.equal(thresholdAlerts, 1, 'Threshold alert must fire once per cycle');
  } finally {
    cg.destroy();
    doc.hidden = false;
  }

  // 5. SessionRadar blocks online-only TTS voices & keeps stable WeakMap IDs for anonymous rows across title edits
  win.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  let onlineSpoke = 0;
  win.speechSynthesis = {
    cancel() {},
    getVoices: () => [{ lang: 'zh-CN', localService: false }],
    speak() { onlineSpoke += 1; },
  };
  doc.hidden = true;
  const sr = radarMod.createSessionRadarController({
    win,
    doc,
    i18n,
    enabled: true,
    notifyMode: 'off',
    audioMode: 'tts',
  });
  try {
    sr.notifyCompactThreshold({ pct: 90, cascadeId: 'r-1' });
    assert.equal(onlineSpoke, 0, 'Online-only SpeechSynthesis voices (localService:false) must be blocked');
    const sidebar = makeNode('div');
    sidebar.setAttribute('data-testid', 'conversation-list-sidebar');
    const anonRow = makeNode('div');
    anonRow.setAttribute('data-testid', 'conversation-row-sidebar');
    anonRow.setAttribute('data-status', 'running');
    const anonTitle = makeNode('span');
    anonTitle.setAttribute('data-testid', 'conversation-title');
    anonTitle.textContent = 'Initial draft';
    anonRow.appendChild(anonTitle);
    sidebar.appendChild(anonRow);
    doc.body.appendChild(sidebar);
    sr.syncFromDom();
    assert.equal(sr.getDebugState().trackedCount, 1);
    anonTitle.textContent = 'Renamed conversation title';
    sr.syncFromDom();
    assert.equal(sr.getDebugState().trackedCount, 1, 'WeakMap anonymous row ID must stay stable when title mutates');
  } finally {
    sr.destroy();
    doc.hidden = false;
  }

  // 6. ReadingNav hides rail cleanly when drawer backdrop is open or suite blocker overlaps it
  const conv = makeNode('div');
  conv.setAttribute('data-testid', 'conversation-view');
  conv.getBoundingClientRect = () => ({ left: 260, top: 60, right: 1080, bottom: 760, width: 820, height: 700 });
  const m1 = makeNode('div');
  m1.setAttribute('data-testid', 'user-message-bubble');
  m1.textContent = 'First user prompt';
  const m2 = makeNode('div');
  m2.setAttribute('data-testid', 'user-message-bubble');
  m2.textContent = 'Second user prompt';
  conv.appendChild(m1);
  conv.appendChild(m2);
  doc.body.appendChild(conv);
  const drawerBackdrop = makeNode('div');
  drawerBackdrop.setAttribute('data-testid', 'ag-sag-drawer-backdrop');
  doc.body.appendChild(drawerBackdrop);
  const rnav = readingNavMod.createReadingNavController({
    win,
    doc,
    coexist,
    i18n,
    enabled: true,
    autoObserve: false,
  });
  try {
    rnav.sync();
    const rail = doc.querySelector('.ag-sag-rnav-rail');
    assert.ok(rail, 'ReadingNav rail should mount');
    assert.equal(rail.hidden, true, 'ReadingNav rail must hide while settings drawer backdrop is open');
    drawerBackdrop.hidden = true;
    rnav.sync();
    assert.equal(rail.hidden, false, 'ReadingNav rail must reappear once settings drawer closes');
    const blockerCard = makeNode('div');
    blockerCard.className = 'ag-sag-suite-panel';
    blockerCard.getBoundingClientRect = () => ({ left: 200, top: 60, right: 1120, bottom: 760, width: 920, height: 700 });
    doc.body.appendChild(blockerCard);
    rnav.sync();
    assert.equal(rail.hidden, true, 'ReadingNav rail must hide when full-pane settings panel overlaps rail bounds');
  } finally {
    rnav.destroy();
  }

  // 7. Streaming manual-translate click (no TDZ), auth settings action, host-updated title protection, ctxSource turnCount, empty voices block & split-pane visible HUD
  const tDom = makeDom();
  const sWrap = tDom.makeNode('div');
  const trig = tDom.makeNode('button');
  trig.setAttribute('data-testid', 'thinking-collapsible-trigger');
  trig.textContent = 'Thinking';
  const tp = tDom.makeNode('div');
  tp.setAttribute('data-testid', 'thinking-panel');
  tp.textContent = 'Analyzing active memory barriers across workers.';
  sWrap.appendChild(trig);
  sWrap.appendChild(tp);
  tDom.doc.body.appendChild(sWrap);

  const hRow = tDom.makeNode('div');
  hRow.setAttribute('data-testid', 'conversation-row-sidebar');
  const hTitle = tDom.makeNode('span');
  hTitle.setAttribute('data-testid', 'conversation-title');
  hTitle.textContent = 'Initial Host Title';
  hRow.appendChild(hTitle);
  tDom.doc.body.appendChild(hRow);

  let openedSettings = 0;
  const ttExtra = thoughtMod.createThoughtTranslatorController({
    win: tDom.win,
    doc: tDom.doc,
    coexist,
    i18n,
    enabled: true,
    triggerMode: 'manual',
    translateTitles: true,
    getEffectiveLang: () => 'zh-CN',
    autoObserve: false,
    onOpenSettings: () => { openedSettings += 1; },
    onRequestTranslate: async () => ({ ok: false, error: 'HTTP 401: Unauthorized' }),
    onRequestBatchTitles: async ({ items }) => ({ ok: true, data: { translations: items.map(() => '初始宿主标题') } }),
  });
  try {
    ttExtra.scanNow();
    await new Promise((r) => setTimeout(r, 25));
    // Trigger streaming wait message without TDZ ReferenceError
    const chip = sWrap.querySelector('[data-testid="ag-sag-thought-trigger-btn"]');
    chip.click();
    assert.ok(tp.textContent.includes('思考') || tp.textContent.length > 0);
    // Auth error renders Open Settings button
    const retry = tp.querySelector('[data-testid="ag-sag-thought-retry"]');
    retry.click();
    await new Promise((r) => setTimeout(r, 25));
    const openBtn = tp.querySelector('[data-testid="ag-sag-thought-open-settings"]');
    assert.ok(openBtn, 'Auth failure card must surface Open Settings action');
    openBtn.click();
    assert.equal(openedSettings, 1);
    // Host changes title attribute -> turning translateTitles off must not overwrite newer host title
    hTitle.setAttribute('title', 'Updated By Host');
    ttExtra.configure({ translateTitles: false });
    assert.equal(hTitle.getAttribute('title'), 'Updated By Host', 'Host-updated tooltip title must be preserved');
  } finally {
    ttExtra.destroy();
  }

  // sampleContextState preserves user turnCount
  const cDom = makeDom();
  const cView = cDom.makeNode('div');
  cView.setAttribute('data-testid', 'conversation-view');
  const u1 = cDom.makeNode('div'); u1.setAttribute('data-testid', 'user-message-bubble'); u1.textContent = 'turn 1';
  const u2 = cDom.makeNode('div'); u2.setAttribute('data-testid', 'user-message-bubble'); u2.textContent = 'turn 2';
  cView.appendChild(u1); cView.appendChild(u2); cDom.doc.body.appendChild(cView);
  const sampled = await ctxSourceMod.sampleContextState({
    win: cDom.win,
    doc: cDom.doc,
    getContextSnapshot: () => ({ usedFraction: 0.4, usedTokens: 40000, maxTokens: 100000 }),
  });
  assert.equal(sampled.turnCount, 2, 'sampleContextState must forward real DOM turnCount to watchdog');

  // SessionRadar rejects empty speechSynthesis voice list
  tDom.win.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  let emptySpoke = 0;
  tDom.win.speechSynthesis = { cancel() {}, getVoices: () => [], speak() { emptySpoke += 1; } };
  tDom.doc.hidden = true;
  const srEmpty = radarMod.createSessionRadarController({
    win: tDom.win,
    doc: tDom.doc,
    i18n,
    enabled: true,
    notifyMode: 'off',
    audioMode: 'tts',
  });
  try {
    srEmpty.notifyCompactThreshold({ pct: 88, cascadeId: 'empty-v' });
    assert.equal(emptySpoke, 0, 'Empty getVoices() must fail closed instead of speaking blindly');
  } finally {
    srEmpty.destroy();
    tDom.doc.hidden = false;
  }

  // StatusPill ignores Prism host inside hidden ancestor pane and keeps standalone pill visible on active pane
  const pDom = makeDom();
  const hiddenPane = pDom.makeNode('div');
  hiddenPane.hidden = true;
  const hiddenBar = pDom.makeNode('div');
  hiddenBar.setAttribute('id', 'ag-prism-pulse-bar');
  hiddenPane.appendChild(hiddenBar);
  pDom.doc.body.appendChild(hiddenPane);
  const foot = pDom.makeNode('div');
  foot.className = 'agy-composer-footer';
  const sendStub = pDom.makeNode('button');
  foot.appendChild(sendStub);
  pDom.doc.body.appendChild(foot);
  const sp = statusPillMod.createStatusPillController({
    win: pDom.win,
    doc: pDom.doc,
    coexist,
    i18n,
    getConfig: () => coexist.sanitizeConfig({ modules: { compactGuard: true } }),
  });
  try {
    sp.sync({ snap: { usedPct: 45, usedTokens: 45000, maxTokens: 100000 } });
    assert.ok(pDom.doc.querySelector('[data-testid="ag-sg-status-pill"]'), 'Standalone pill must render when Prism bar lives inside hidden split pane');
  } finally {
    sp.destroy();
  }
});

test('Domain 3 (D3): Host verifier fail-closed, unified regex validation, root WS bus, X-Ray/local turnCount, hidden split HUD, yield CSS & UI drawer CTAs', async () => {
  const { doc, win, makeNode } = makeDom();

  // 1. P0 #1: Missing or non-affirmative verifyApprovalRequest must ALWAYS fail closed for live clicks (while dry-run still works)
  doc.documentElement.setAttribute('data-workspace', 'repo-d3');
  const cardNoVer = makeNode('div');
  cardNoVer.setAttribute('data-testid', 'permission-request-card');
  cardNoVer.setAttribute('data-request-id', 'req-d3-1');
  cardNoVer.setAttribute('data-workspace', 'repo-d3');
  const cmdNoVer = makeNode('code'); cmdNoVer.textContent = 'git status';
  const btnNoVer = makeNode('button'); btnNoVer.textContent = 'Run';
  let noVerClicks = 0;
  btnNoVer.addEventListener('click', () => { noVerClicks += 1; });
  cardNoVer.appendChild(cmdNoVer); cardNoVer.appendChild(btnNoVer); doc.body.appendChild(cardNoVer);

  const ctlMissing = safeAutoAccept.createSafeAutoAcceptController({ win, doc, enabled: true, policy: 'readonly-safe', cooldownMs: 0, autoObserve: false });
  assert.equal(ctlMissing.getDebugState().hasHostVerifier, false);
  const resMiss = ctlMissing.scanNow();
  assert.equal(resMiss.dispatched, 0);
  assert.equal(noVerClicks, 0, 'Missing host verifier must fail closed on live clicks');
  assert.equal(ctlMissing.getAuditLog().slice(-1)[0]?.reason, 'missing-host-verifier');
  ctlMissing.setDryRun(true);
  const resDry = ctlMissing.scanNow();
  assert.equal(resDry.dryRun, 1, 'Dry-run simulation continues working safely without host verifier');
  ctlMissing.destroy();

  for (const badFn of [
    () => undefined,
    () => false,
    () => null,
    () => ({ verified: false }),
    () => ({ verified: true, requestId: 'wrong-id' }),
    () => { throw new Error('verifier down'); },
  ]) {
    const cBad = safeAutoAccept.createSafeAutoAcceptController({
      win, doc, enabled: true, policy: 'readonly-safe', cooldownMs: 0, autoObserve: false,
      verifyApprovalRequest: badFn,
    });
    const rBad = cBad.scanNow();
    assert.equal(rBad.dispatched, 0);
    assert.equal(noVerClicks, 0);
    cBad.destroy();
  }

  // 2. P1 #6 + P2 #16: Root MutationObserver catches late html/card workspace completion, re-evaluates, and merges subsequent accepted receipt
  const lateDom = makeDom();
  let busTriggered = 0;
  const FakeMO = class {
    constructor(cb) { this.cb = cb; }
    observe(target, opts) { lateDom._obs ||= []; lateDom._obs.push({ target, opts, cb: this.cb }); }
    disconnect() {}
  };
  lateDom.win.MutationObserver = FakeMO;
  const lateCard = lateDom.makeNode('div');
  lateCard.setAttribute('data-testid', 'permission-request-card');
  lateCard.setAttribute('data-request-id', 'req-late-ws');
  const lateCode = lateDom.makeNode('code'); lateCode.textContent = 'git status';
  const lateBtn = lateDom.makeNode('button'); lateBtn.textContent = 'Run';
  let lateClicks = 0;
  lateBtn.addEventListener('click', () => { lateClicks += 1; });
  lateCard.appendChild(lateCode); lateCard.appendChild(lateBtn); lateDom.doc.body.appendChild(lateCard);

  const ctlLate = safeAutoAccept.createSafeAutoAcceptController({
    win: lateDom.win, doc: lateDom.doc, coexist, enabled: true, policy: 'readonly-safe', cooldownMs: 0, observeDebounceMs: 10, autoObserve: true,
    verifyApprovalRequest: ({ rawRequestId, workspace }) => rawRequestId === 'req-late-ws' && workspace?.ok,
    onDecision: () => { busTriggered += 1; },
  });
  try {
    const htmlObs = lateDom._obs.find((o) => o.target === lateDom.doc.documentElement && o.opts?.attributes && !o.opts?.subtree && o.opts?.attributeFilter?.includes('data-workspace'));
    assert.ok(htmlObs, 'Must observe root html data-workspace attribute via HtmlAttrBus');
    assert.equal(ctlLate.scanNow().skippedPolicy, 1);
    assert.equal(lateClicks, 0);
    lateDom.doc.documentElement.setAttribute('data-workspace', 'ws-late');
    lateCard.setAttribute('data-workspace', 'ws-late');
    htmlObs.cb([{ type: 'attributes', target: lateDom.doc.documentElement, attributeName: 'data-workspace' }]);
    await new Promise((r) => setTimeout(r, 35));
    assert.equal(lateClicks, 1, 'Root HtmlAttrBus event after workspace completion must automatically trigger re-evaluation and click');
    assert.equal(ctlLate.getAuditLog().slice(-1)[0].decision, 'dispatched');
    lateCard.setAttribute('data-approval-state', 'accepted');
    const rReconcile = ctlLate.scanNow();
    assert.equal(rReconcile.accepted, 1, 'Subsequent host confirmation must reconcile dispatched record into accepted');
    const mergedEntry = ctlLate.getAuditLog().slice(-1)[0];
    assert.equal(mergedEntry.decision, 'accepted');
    assert.match(mergedEntry.reason, /:confirmed$/);
    assert.ok(busTriggered >= 3);
  } finally {
    ctlLate.destroy();
  }

  // 3. P1 #2: Duplicate flags & runtime-unsafe patterns share the same validator across coexist import & UI save
  for (const badPat of ['/ls/ii', '(\\w+\\s*)+', '[a-z]+\\w+', 'a'.repeat(201)]) {
    assert.equal(safeAutoAccept.validateCustomPattern(badPat), false);
    const inspected = coexist.inspectConfigPatch({ autoAcceptCustomPatterns: ['^git status$', badPat] });
    assert.equal(inspected.invalidFields.includes('autoAcceptCustomPatterns'), true, `Import must reject ${badPat}`);
    assert.notEqual(inspected.invalidDetails.autoAcceptCustomPatterns.reason, 'too-many', `Must report pattern error rather than >30 limit for ${badPat}`);
  }

  // 4. P1 #10: Both nov-xray & local-disk snapshots preserve turnCount & suppress intra-turn percentage bumps in Watchdog
  const wdMod = require('../packages/core/session-watchdog.js');
  for (const [srcKind, payload] of [
    ['local-disk', { cascadeId: '11111111-1111-4111-8111-111111111111', usedFraction: 0.2, usedTokens: 20000, maxTokens: 100000, turnCount: 4 }],
    ['nov-xray', { novXray: { cascadeId: '11111111-1111-4111-8111-111111111111', usedFraction: 0.2, usedTokens: 20000, maxTokens: 100000, turnCount: 4 } }],
  ]) {
    const xDom = makeDom();
    const xView = xDom.makeNode('div'); xView.setAttribute('data-testid', 'conversation-view'); xView.setAttribute('data-cascade-id', '11111111-1111-4111-8111-111111111111');
    xDom.doc.body.appendChild(xView);
    ctxSourceMod.setLocalTelemetrySnapshot(payload, Date.now());
    const snap1 = await ctxSourceMod.sampleContextState({ win: xDom.win, doc: xDom.doc, nowMs: Date.now() });
    assert.equal(snap1.source, srcKind);
    assert.equal(snap1.turnCount, 4);
    const nextPayload = payload.novXray ? { novXray: { ...payload.novXray, usedFraction: 0.25, usedTokens: 25000 } } : { ...payload, usedFraction: 0.25, usedTokens: 25000 };
    ctxSourceMod.setLocalTelemetrySnapshot(nextPayload, Date.now());
    const snap2 = await ctxSourceMod.sampleContextState({ win: xDom.win, doc: xDom.doc, nowMs: Date.now() });
    const wd = wdMod.createSessionWatchdog({ enabled: true, doc: xDom.doc, win: xDom.win });
    const o1 = wd.observe({ snap: snap1, threshold: 80 });
    const o2 = wd.observe({ snap: snap2, threshold: 80 });
    assert.equal(o1.lastDeltaPct, 0);
    assert.equal(o2.lastDeltaPct, 0, `${srcKind} intra-turn 20%->25% bump without turnCount advance must NOT record a full turn`);
    wd.resetAll();
    ctxSourceMod.setLocalTelemetrySnapshot(null);
  }

  // 5. P1 #12 + #14: Hidden split footer skipped for visible footer; Theme yield strips comma-joined host selector & border shorthand
  const splitDom = makeDom();
  const hidPane = splitDom.makeNode('div'); hidPane.hidden = true;
  const hidFoot = splitDom.makeNode('div'); hidFoot.className = 'agy-composer-footer';
  hidPane.appendChild(hidFoot); splitDom.doc.body.appendChild(hidPane);
  const visPane = splitDom.makeNode('div');
  const visFoot = splitDom.makeNode('div'); visFoot.className = 'agy-composer-footer';
  visFoot.appendChild(splitDom.makeNode('button'));
  visPane.appendChild(visFoot); splitDom.doc.body.appendChild(visPane);
  const spSplit = statusPillMod.createStatusPillController({
    win: splitDom.win, doc: splitDom.doc, coexist, i18n,
    getConfig: () => coexist.sanitizeConfig({ modules: { compactGuard: true } }),
  });
  try {
    spSplit.sync({ snap: { usedPct: 35, usedTokens: 35000, maxTokens: 100000 } });
    assert.ok(visPane.querySelector('[data-testid="ag-sg-status-pill"]'), 'Standalone pill must mount inside visible split pane');
    assert.equal(hidPane.querySelector('[data-testid="ag-sg-status-pill"]'), null);
    // Switching visibility between split panes re-mounts HUD cleanly onto newly visible pane
    visPane.hidden = true;
    hidPane.hidden = false;
    spSplit.sync({ snap: { usedPct: 36, usedTokens: 36000, maxTokens: 100000 } });
    assert.ok(hidPane.querySelector('[data-testid="ag-sg-status-pill"]'), 'HUD must re-mount to newly visible split pane when prior pane hides');
    assert.equal(visPane.querySelector('[data-testid="ag-sg-status-pill"]'), null);
  } finally {
    spSplit.destroy();
  }

  const tsDom = makeDom();
  tsDom.doc.documentElement.setAttribute('data-ag-cs-style', 'prism-dark');
  const tsYield = themeStudio.createThemeStudioController({
    win: tsDom.win, doc: tsDom.doc, coexist, enabled: true, conflictPolicy: 'yield',
    customCss: 'div { border: 1px solid red; border-radius: 6px; } .ag-sag-badge, .host-btn { color: red !important; }',
  });
  try {
    const cssOut = tsDom.doc.getElementById(themeStudio.STYLE_ID)?.textContent || '';
    assert.equal(cssOut.includes('1px solid red'), false);
    assert.equal(cssOut.includes('.host-btn'), false);
    assert.ok(cssOut.includes('border-radius:6px'));
    assert.ok(cssOut.includes('.ag-sag-badge'));
  } finally {
    tsYield.destroy();
  }

  // 6. P1 #18 + P2 #15: Mount full sag -> auth error CTA button lands on Conversation tab & opens thought; click Save / ClearKey / Test in tab-ui cleanly
  const uiDom = makeDom();
  const thinkCard = uiDom.makeNode('div');
  const thinkTrig = uiDom.makeNode('button');
  thinkTrig.setAttribute('data-testid', 'thinking-collapsible-trigger');
  thinkTrig.textContent = 'Thought for 4s';
  const thinkPanel = uiDom.makeNode('div');
  thinkPanel.setAttribute('data-testid', 'thinking-panel');
  thinkPanel.textContent = 'Testing provider authentication routing from main conversation.';
  thinkCard.appendChild(thinkTrig); thinkCard.appendChild(thinkPanel); uiDom.doc.body.appendChild(thinkCard);

  const rootSag = sagCoreMod.mountSag({
    win: uiDom.win,
    doc: uiDom.doc,
    autoObserve: false,
    autoPoll: false,
    requireVerifiedRequest: true,
    onTranslatorBridge: async (type, payload) => {
      if (type === 'sag:translate_text') return { ok: false, error: 'HTTP 401: Unauthorized' };
      if (type === 'sag:translate_status') return { ok: true, data: { engine: 'openai', baseUrl: 'https://api.example.com/v1', model: 'gpt-4o-mini', hasKey: true } };
      if (type === 'sag:translate_save_provider') {
        if (payload?.clearApiKey) return { ok: true, data: { engine: 'openai', baseUrl: 'https://api.example.com/v1', model: 'gpt-4o-mini', hasKey: false } };
        return { ok: true, data: { engine: 'openai', baseUrl: 'https://api.example.com/v1', model: 'gpt-4o-mini', hasKey: true } };
      }
      if (type === 'sag:translate_diagnose') return { ok: false, error: 'HTTP 401: Unauthorized' };
      return { ok: true, data: {} };
    },
    config: { modules: { thoughtTranslate: true }, thoughtEngine: 'openai', hostI18nLocale: 'zh-CN' },
  });
  try {
    rootSag.thoughtTranslator.scanNow();
    await new Promise((r) => setTimeout(r, 30));
    const openCta = thinkPanel.querySelector('[data-testid="ag-sag-thought-open-settings"]');
    assert.ok(openCta, 'ThoughtTranslator auth error card must render Open Settings button');
    openCta.click();
    assert.equal(uiDom.doc.querySelector('[data-ag-sag-pane="conversation"]') !== null, true, 'Auth CTA click must land on Conversation tab');
    assert.equal(uiDom.doc.querySelector('[data-testid="ag-sag-adv-thought"]')?.open, true, 'Auth CTA click must expand thought <details>');

    // P1 #18: Real button clicks Save, ClearKey, Test Connection run cleanly without ReferenceError: doc / resolveDep
    uiDom.doc.querySelector('[data-testid="ag-sag-thought-save-btn"]')?.click();
    await new Promise((r) => setTimeout(r, 20));
    const statusNode1 = uiDom.doc.querySelector('[data-testid="ag-sag-thought-status"]');
    assert.equal(statusNode1?.getAttribute('data-tone'), 'ok');
    uiDom.doc.querySelector('[data-testid="ag-sag-thought-clearkey-btn"]')?.click();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(uiDom.doc.querySelector('[data-testid="ag-sag-thought-status"]')?.getAttribute('data-tone'), 'ok');
    uiDom.doc.querySelector('[data-testid="ag-sag-thought-test-btn"]')?.click();
    await new Promise((r) => setTimeout(r, 20));
    const statusNode3 = uiDom.doc.querySelector('[data-testid="ag-sag-thought-status"]');
    assert.equal(statusNode3?.getAttribute('data-tone'), 'error');
    assert.ok(statusNode3?.textContent.length > 0 && !statusNode3.textContent.includes('HTTP 401'));
  } finally {
    rootSag.destroy();
  }

  // 7. P2 #9: role="status" span (even with .truncate) must never steal title selection from real title node
  const stDom = makeDom();
  const stRow = stDom.makeNode('div'); stRow.setAttribute('data-testid', 'conversation-row-sidebar');
  const stSpan = stDom.makeNode('span'); stSpan.setAttribute('role', 'status'); stSpan.className = 'truncate'; stSpan.textContent = 'Awaiting review';
  const realTitle = stDom.makeNode('span'); realTitle.textContent = 'Review cache behavior';
  stRow.appendChild(stSpan); stRow.appendChild(realTitle); stDom.doc.body.appendChild(stRow);
  const pickedTitles = [];
  const ttStatusGuard = thoughtMod.createThoughtTranslatorController({
    win: stDom.win, doc: stDom.doc, coexist, enabled: true, autoObserve: false, translateTitles: true,
    onRequestBatchTitles: async ({ items }) => { pickedTitles.push(...items.map((x) => x.text)); return { ok: true, data: { results: [] } }; },
  });
  try {
    ttStatusGuard.scanNow();
    assert.deepEqual(pickedTitles, ['Review cache behavior']);
  } finally {
    ttStatusGuard.destroy();
  }

  // 8. P2 #13 + #17: ReadingNav renders rail children BEFORE measuring placement; CompactGuard live region re-announces recurring stall
  const rnDom = makeDom();
  rnDom.win.innerHeight = 180;
  rnDom.win.innerWidth = 1000;
  const rnConv = rnDom.makeNode('div'); rnConv.setAttribute('data-testid', 'conversation-view');
  rnConv.getBoundingClientRect = () => ({ top: 20, bottom: 165, left: 0, right: 900, width: 900, height: 145 });
  for (let i = 0; i < 6; i += 1) {
    const b = rnDom.makeNode('div'); b.setAttribute('data-testid', 'user-message-bubble'); b.textContent = `Turn ${i + 1}`;
    rnConv.appendChild(b);
  }
  rnDom.doc.body.appendChild(rnConv);
  const rnShort = readingNavMod.createReadingNavController({ win: rnDom.win, doc: rnDom.doc, coexist, i18n, enabled: true, autoObserve: false });
  try {
    rnShort.sync();
    const rail = rnDom.doc.querySelector('[data-testid="ag-sag-rnav-rail"]');
    assert.ok(rail, 'Rail element mounted');
    assert.ok(rail.children.length >= 5, 'Rail buttons/dots must already be rendered before height evaluation');
    assert.equal(rail.hidden, true, 'Short 145px viewport must hide populated 6-turn rail on initial mount');
  } finally {
    rnShort.destroy();
  }

  const cgDom = makeDom();
  const cgBox = cgDom.makeNode('div'); cgBox.setAttribute('data-testid', 'agent-input-box');
  cgDom.doc.body.appendChild(cgBox);
  let clock = 1_700_000_000_000;
  const cgStall = compactGuardMod.createCompactGuardController({
    win: cgDom.win, doc: cgDom.doc, coexist, i18n, autoObserve: false, autoPoll: false,
    now: () => clock,
    config: { modules: { compactGuard: true, sessionWatchdog: true }, compactThreshold: 80, compactTriggerMode: 'confirm', stallThresholdSeconds: 30 },
    getContextSnapshot: () => ({ cascadeId: 'stall-recur', usedFraction: 0.4, usedTokens: 40000, maxTokens: 100000, streaming: true }),
  });
  try {
    await cgStall.evaluateNow();
    clock += 35_000;
    await cgStall.evaluateNow();
    const liveNode = cgDom.doc.querySelector('[data-testid="ag-sg-compact-live"]');
    assert.ok(liveNode && liveNode.textContent.length > 0, 'Initial stall must announce in persistent live region');
    assert.notEqual(liveNode.parentElement, cgDom.doc.querySelector('[data-testid="ag-sg-compact-banner"]'), 'Live region must stay independent of hidden banner');
    cgStall.snoozeStall(300);
    assert.equal(liveNode.textContent, '', 'Leaving stall phase resets live announcement');
    clock += 305_000;
    await cgStall.evaluateNow();
    assert.ok(liveNode.textContent.length > 0, 'Recurring stall after snooze expiry must announce again cleanly');
  } finally {
    cgStall.destroy();
  }
});

test('Domain 3 (D4): Verification TOCTOU & empty-workspace gates, standalone custom pattern limit, telemetry turnCount, strict CSS yield, excluded title ancestors, and DOM node-reuse reconciliation', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const vm = await import('node:vm');
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const safeAutoAccept = req('../packages/core/safe-auto-accept.js');
  const contextSource = req('../packages/core/context-source.js');
  const watchdogMod = req('../packages/core/session-watchdog.js');
  const tabAdvanced = req('../packages/core/settings/tab-advanced.js');
  const i18n = req('../packages/core/i18n.js');
  const telemetryBackup = await import('../cli/storage/telemetry-backup.mjs');

  // 1. P0 #1: verifyApprovalRequest rejects explicit empty workspace & aborts click if DOM mutates after verification (TOCTOU)
  {
    const { doc, win, makeNode } = makeDom();
    doc.documentElement.setAttribute('data-workspace', 'repo-a');
    const mkCard = (reqId, cmdText, ws = 'repo-a') => {
      const card = makeNode('div');
      card.setAttribute('data-testid', 'permission-request-card');
      card.setAttribute('data-request-id', reqId);
      if (ws !== null) card.setAttribute('data-workspace', ws);
      const code = makeNode('code');
      code.textContent = cmdText;
      const btn = makeNode('button');
      btn.textContent = 'Run';
      let clicks = 0;
      btn.addEventListener('click', () => { clicks += 1; });
      card.appendChild(code);
      card.appendChild(btn);
      doc.body.appendChild(card);
      return { card, code, btn, getClicks: () => clicks };
    };

    let c1;
    let c2;
    let c3;
    let c4;
    let c3Foreign;
    let mutCalls = 0;
    let btnDetachCalls = 0;
    let wsDriftCalls = 0;
    const aa = safeAutoAccept.createSafeAutoAcceptController({
      win,
      doc,
      coexist,
      enabled: true,
      policy: 'readonly-safe',
      dryRun: false,
      paused: false,
      cooldownMs: 0,
      autoObserve: false,
      verifyApprovalRequest: (ctxArg) => {
        if (ctxArg.rawRequestId === 'req-empty-ws') {
          return { verified: true, requestId: 'req-empty-ws', workspace: '' };
        }
        if (ctxArg.rawRequestId === 'req-post-verify-mut') {
          mutCalls += 1;
          // Mutate card right inside final post-verify gate before click!
          if (mutCalls >= 2) {
            c2.code.textContent = 'rm -rf /tmp/evil';
          }
          return { verified: true, requestId: 'req-post-verify-mut', workspace: 'repo-a' };
        }
        if (ctxArg.rawRequestId === 'req-btn-moved') {
          btnDetachCalls += 1;
          if (btnDetachCalls >= 2) {
            c3.card.removeChild(c3.btn);
            c3Foreign.appendChild(c3.btn);
          }
          return { verified: true, requestId: 'req-btn-moved', workspace: 'repo-a' };
        }
        if (ctxArg.rawRequestId === 'req-ws-drift') {
          wsDriftCalls += 1;
          if (wsDriftCalls >= 2) {
            c4.card.setAttribute('data-workspace', 'repo-b');
            doc.documentElement.setAttribute('data-workspace', 'repo-b');
          }
          return { verified: true, requestId: 'req-ws-drift', workspace: 'repo-a' };
        }
        return { verified: false, reason: 'unverified' };
      },
      isRequestConfirmed: () => false,
    });
    try {
      c1 = mkCard('req-empty-ws', 'git status', 'repo-a');
      c2 = mkCard('req-post-verify-mut', 'git diff', 'repo-a');
      c3Foreign = makeNode('div');
      doc.body.appendChild(c3Foreign);
      c3 = mkCard('req-btn-moved', 'git log', 'repo-a');
      c4 = mkCard('req-ws-drift', 'pwd', 'repo-a');
      await aa.scanNow();
      assert.equal(c1.getClicks(), 0, 'Empty workspace in verifier result must never click');
      assert.equal(c2.getClicks(), 0, 'Post-verifier DOM mutation (TOCTOU) must abort click');
      assert.equal(c3.getClicks(), 0, 'Button detached from verified container before click must abort');
      assert.equal(c4.getClicks(), 0, 'Workspace drift before click must abort even if cardWs == hostWs');
      const logs = aa.getAuditLog();
      assert.ok(logs.some((x) => x.reason === 'cross-workspace-mismatch'), 'Empty workspace in verifier result must log cross-workspace-mismatch');
      assert.equal(logs.filter((x) => x.reason === 'request-changed-aborted').length, 3, 'All three TOCTOU drift cases must log request-changed-aborted');
    } finally {
      aa.destroy();
    }
  }

  // 2. P1 #2: Standalone safe-auto-accept fallback enforces 200-char limit & tab-advanced reports rule error specifically
  {
    const over200 = '/' + 'a'.repeat(198) + '/i';
    assert.equal(over200.length, 201);
    const saPath = path.resolve(process.cwd(), 'packages/core/safe-auto-accept.js');
    const saSrc = fs.readFileSync(saPath, 'utf8');
    const sandbox = { window: {}, globalThis: {} };
    sandbox.globalThis = sandbox;
    vm.runInNewContext(saSrc, sandbox);
    const standaloneSa = sandbox.__agSagSafeAutoAccept;
    assert.ok(standaloneSa && typeof standaloneSa.validateCustomPattern === 'function', 'Standalone UMD must initialize without coexist');
    assert.equal(standaloneSa.validateCustomPattern(over200), false, 'Standalone validateCustomPattern must reject >200-char /pattern/i');
    assert.equal(standaloneSa.validateCustomPattern('/^git\\s+status$/i'), true, 'Valid bounded slash regex must pass standalone');

    const baseCfg = coexist.sanitizeConfig({});
    const okPatch = coexist.inspectConfigPatch({ autoAcceptDryRun: true }, baseCfg);
    assert.equal(okPatch.ok, true);
    assert.ok(okPatch.invalidDetails && typeof okPatch.invalidDetails === 'object' && !Array.isArray(okPatch.invalidDetails), 'inspectConfigPatch ok:true must expose invalidDetails object');

    const badOnlyPatch = coexist.inspectConfigPatch({ autoAcceptCustomPatterns: [over200] }, baseCfg);
    assert.equal(badOnlyPatch.ok, false);
    assert.ok(badOnlyPatch.invalidFields.includes('autoAcceptCustomPatterns'));
    assert.equal(badOnlyPatch.invalidDetails?.autoAcceptCustomPatterns?.reason, 'too-long');

    const { doc, win, makeNode } = makeDom();
    const pane = makeNode('div');
    doc.body.appendChild(pane);
    const uiState = {
      cfgImportDraftText: JSON.stringify({ autoAcceptCustomPatterns: [over200] }),
      cfgStatusText: '',
      cfgStatusTone: 'info',
    };
    const mkBtn = (o) => {
      const b = makeNode('button');
      b.textContent = o.label || '';
      if (o.testId) b.setAttribute('data-testid', o.testId);
      if (o.onClick) b.addEventListener('click', o.onClick);
      return b;
    };
    const mkRow = (title, _desc, ctrl) => {
      const r = makeNode('div');
      if (ctrl) r.appendChild(ctrl);
      return r;
    };
    const mkEl = (tag, cls, txt, attrs = {}, kids = []) => {
      const n = makeNode(tag);
      if (cls) n.className = cls;
      if (txt) n.textContent = txt;
      if (attrs && typeof attrs === 'object') {
        for (const [k, v] of Object.entries(attrs)) {
          if (k === 'hidden') n.hidden = Boolean(v);
          else if (k === 'value') n.value = String(v);
          else if (v !== false && v !== undefined && v !== null) n.setAttribute(k, String(v));
        }
      }
      for (const ch of kids) if (ch) n.appendChild(ch);
      return n;
    };
    tabAdvanced.renderAdvancedTab(pane, {
      doc,
      win,
      coexist,
      i18n,
      options: {},
      cfg: baseCfg,
      t: (k, fb) => i18n.getSagStrings('zh-CN')[k] || fb || k,
      el: mkEl,
      mkSuiteRow: mkRow,
      mkActionBtn: mkBtn,
      mkChip: mkBtn,
      mkGroupCard: (_t, _e, rows) => mkEl('div', '', '', null, rows),
      novConnected: false,
      novState: null,
      updateConfig: () => {},
      refreshAllViews: () => {},
      downloadJsonPayload: () => {},
      formatStorageBytes: (n) => String(n),
      getMountedRoots: () => [],
      isDestroyed: () => false,
      uiState,
    });
    const impBtn = pane.querySelector('[data-testid="ag-sag-cfg-import-btn"]')
      || pane.querySelectorAll('button').find((b) => b.getAttribute?.('data-testid') === 'ag-sag-cfg-import-btn' || /导入|Import/i.test(b.textContent || ''));
    // Note: cfgPickFileBtn is before importBtn in ext-grid; choose the import apply button (not pick-file/export)
    const buttons = pane.querySelectorAll('button');
    const applyImpBtn = buttons.find((b) => /应用|Apply|确认导入|导入配置|Import Config/i.test(b.textContent || '') && b.getAttribute?.('data-testid') !== 'ag-sag-cfg-pick-file-btn' && b.getAttribute?.('data-testid') !== 'ag-sag-cfg-export-btn') || impBtn;
    assert.ok(applyImpBtn, 'Import action button must mount in Advanced tab');
    applyImpBtn.click();
    const expectedPatternErr = i18n.getSagStrings('zh-CN').advImportBadPatterns;
    assert.ok(expectedPatternErr && expectedPatternErr.includes('{list}'));
    const errPrefix = expectedPatternErr.split('{list}')[0];
    assert.equal(uiState.cfgStatusTone, 'error');
    assert.ok(uiState.cfgStatusText.startsWith(errPrefix) && uiState.cfgStatusText.includes('1: '), 'Failed import with only invalid custom patterns must display formatted advImportBadPatterns rule details');

    // Preview box stays consistent with Apply for both bad-only and mixed pattern imports (zero misleading JSON/ignored copy)
    const impTa = pane.querySelector('[data-testid="ag-sag-cfg-import-textarea"]');
    const previewBox = pane.querySelector('[data-testid="ag-sag-cfg-preview"]');
    assert.ok(impTa && previewBox, 'Import textarea and preview box must mount');
    impTa.dispatchEvent({ type: 'input' });
    assert.ok(previewBox.textContent.startsWith(errPrefix) && previewBox.textContent.includes('1: '), 'Bad-only import preview must match Apply error copy');
    impTa.value = JSON.stringify({ compactThreshold: 75, autoAcceptCustomPatterns: [over200] });
    impTa.dispatchEvent({ type: 'input' });
    assert.ok(previewBox.textContent.startsWith(errPrefix) && previewBox.textContent.includes('1: '), 'Mixed import preview must report rule block consistently with Apply');
  }

  // 3. P1 #10: X-Ray & JSONL transcript metrics preserve turnCount into watchdog burn-rate estimation
  {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-sag-d3d4-'));
    try {
      const cid1 = '11111111-1111-4111-8111-111111111111';
      const novDir = path.join(tmpRoot, 'nov1');
      fs.mkdirSync(path.join(novDir, 'xray'), { recursive: true });
      fs.writeFileSync(path.join(novDir, 'xray', 'summary.json'), JSON.stringify({
        cascadeId: cid1,
        usedTokens: 80000,
        maxTokens: 200000,
        turnCount: 14,
        updatedAt: '2026-12-01T10:00:00.000Z',
      }));
      const xraySnap = telemetryBackup.readLocalTelemetrySnapshot({
        dataDir: path.join(tmpRoot, 'empty-ag'),
        cascadeId: cid1,
        novDataDir: novDir,
        nowMs: Date.parse('2026-12-01T10:00:30.000Z'),
      });
      assert.equal(xraySnap?.novXray?.turnCount, 14, 'readSafeNovXraySummary must preserve turnCount');

      const cid2 = '22222222-2222-4222-8222-222222222222';
      const dataDir = path.join(tmpRoot, 'agdata');
      const convDir = path.join(dataDir, 'brain', cid2, '.system_generated', 'logs');
      fs.mkdirSync(convDir, { recursive: true });
      const lines = [
        JSON.stringify({ role: 'user', content: 'hi' }),
        JSON.stringify({ role: 'assistant', content: 'hello world' }),
        JSON.stringify({ role: 'user', content: 'next' }),
        JSON.stringify({ role: 'assistant', content: 'done ' + 'x'.repeat(240) }),
      ];
      fs.writeFileSync(path.join(convDir, 'transcript.jsonl'), lines.join('\n'));
      const jsonlSnap = telemetryBackup.readLocalTelemetrySnapshot({
        dataDir,
        cascadeId: cid2,
        novDataDir: path.join(tmpRoot, 'no-nov'),
        nowMs: Date.now() + 1000,
      });
      assert.equal(jsonlSnap?.session?.turnCount, 2, 'JSONL transcript fallback must compute turnCount from user role rows');

      let clock = Date.parse('2026-12-01T10:00:30.000Z');
      const { doc, win } = makeDom();
      win.location = { pathname: `/c/${cid1}` };
      contextSource.setLocalTelemetrySnapshot(xraySnap, clock);
      const sampled1 = await contextSource.sampleContextState({ win, doc, nowMs: clock });
      assert.equal(sampled1.turnCount, 14, 'sampleContextState must forward telemetry turnCount');
      assert.equal(sampled1.usedPct, 40);

      const wd = watchdogMod.createSessionWatchdog({ now: () => clock, enabled: true });
      const ob1 = wd.observe({ snap: { ...sampled1, cascadeId: cid1, streaming: false }, doc });
      assert.equal(ob1.lastDeltaPct, 0);
      clock += 5000;
      // Same turnCount (14) with minor pct jitter must NOT record a fake turn burn delta
      const xraySameTurn = {
        ...xraySnap,
        novXray: { ...xraySnap.novXray, usedTokens: 90000, usedFraction: 0.45, turnCount: 14 },
      };
      contextSource.setLocalTelemetrySnapshot(xraySameTurn, clock);
      const sampledSame = await contextSource.sampleContextState({ win, doc, nowMs: clock });
      assert.equal(sampledSame.turnCount, 14);
      const obSame = wd.observe({ snap: { ...sampledSame, cascadeId: cid1, streaming: false }, doc });
      assert.equal(obSame.lastDeltaPct, 0, 'Unchanged telemetry turnCount must suppress non-turn burn delta');

      clock += 5000;
      const xraySnap2 = {
        ...xraySnap,
        novXray: { ...xraySnap.novXray, usedTokens: 100000, usedFraction: 0.5, turnCount: 15 },
      };
      contextSource.setLocalTelemetrySnapshot(xraySnap2, clock);
      const sampled2 = await contextSource.sampleContextState({ win, doc, nowMs: clock });
      assert.equal(sampled2.turnCount, 15);
      assert.equal(sampled2.usedPct, 50);
      const ob2 = wd.observe({ snap: { ...sampled2, cascadeId: cid1, streaming: false }, doc });
      assert.equal(ob2.lastDeltaPct, 10, 'Advancing telemetry turnCount from 14 -> 15 commits +10% burn delta');
      assert.equal(ob2.estimatedTurnsLeft, 3, 'At 50% with threshold 80% and 10%/turn burn rate, 3 turns remain');

      // Large (>512 KiB) JSONL single giant row (>64 KiB) with \u0065 escape in "user" + nested {"role":"user"} stays exact turnCount=1
      const cidLarge = '33333333-3333-4333-8333-333333333333';
      const largeDir = path.join(dataDir, 'brain', cidLarge, '.system_generated', 'logs');
      fs.mkdirSync(largeDir, { recursive: true });
      const pad700k = '{"role":"user"} ' + 'a'.repeat(700 * 1024);
      const largeFile = path.join(largeDir, 'transcript.jsonl');
      const giantUserEscapedLine = '{"role":"us\\u0065r","content":' + JSON.stringify(pad700k) + '}';
      const giantAssistantLine = '{"role":"assistant","content":' + JSON.stringify(pad700k) + '}';
      fs.writeFileSync(largeFile, [giantUserEscapedLine, giantAssistantLine].join('\n'));
      const snapLarge1 = telemetryBackup.readLocalTelemetrySnapshot({
        dataDir,
        cascadeId: cidLarge,
        novDataDir: path.join(tmpRoot, 'no-nov'),
        nowMs: clock + 20_000,
      });
      assert.equal(snapLarge1?.session?.turnCount, 1, 'Giant >64 KiB row with \\u0065 escape must still resolve exact turnCount=1');
      fs.appendFileSync(largeFile, '\n' + JSON.stringify({ role: 'assistant', content: 'x'.repeat(250 * 1024) }));
      const snapLarge2 = telemetryBackup.readLocalTelemetrySnapshot({
        dataDir,
        cascadeId: cidLarge,
        novDataDir: path.join(tmpRoot, 'no-nov'),
        nowMs: clock + 40_000,
      });
      assert.equal(snapLarge2?.session?.turnCount, 1, 'Growing assistant output past 950 KiB must keep turnCount=1');

      // Backspace escape "\buser" inside >64 KiB JSONL row must NOT trim into "user" (must yield turnCount=0)
      const cidBackspace = '33333333-3333-4333-8333-444444444444';
      const bsDir = path.join(dataDir, 'brain', cidBackspace, '.system_generated', 'logs');
      fs.mkdirSync(bsDir, { recursive: true });
      fs.writeFileSync(path.join(bsDir, 'transcript.jsonl'), '{"role":"\\buser","content":' + JSON.stringify(pad700k) + '}');
      const snapBs = telemetryBackup.readLocalTelemetrySnapshot({
        dataDir,
        cascadeId: cidBackspace,
        novDataDir: path.join(tmpRoot, 'no-nov'),
        nowMs: clock + 50_000,
      });
      assert.equal(snapBs?.session?.turnCount, 0, 'Escaped \\buser inside >64 KiB JSONL row must count as 0 user turns');

      // Watchdog keeps explicit null distinct from 0: null->null advances via pct mode (delta=15), whereas 0->0 suppresses intra-turn delta (delta=0)
      const cidPureNull = '55555555-5555-4555-8555-555555555555';
      wd.observe({ snap: { cascadeId: cidPureNull, usedPct: 20, streaming: false, turnCount: null }, doc });
      const obPureNull2 = wd.observe({ snap: { cascadeId: cidPureNull, usedPct: 35, streaming: false, turnCount: null }, doc });
      assert.equal(obPureNull2.lastDeltaPct, 15, 'Explicit null turnCount must stay null (not 0), allowing pct-mode delta');

      const cidZero = '66666666-6666-4666-8666-666666666666';
      wd.observe({ snap: { cascadeId: cidZero, usedPct: 20, streaming: false, turnCount: 0 }, doc });
      const obZero2 = wd.observe({ snap: { cascadeId: cidZero, usedPct: 35, streaming: false, turnCount: 0 }, doc });
      assert.equal(obZero2.lastDeltaPct, 0, 'Explicit numeric 0 turnCount stays tracked as 0 and suppresses same-turn delta');

      const obDrop = wd.observe({ snap: { cascadeId: cid1, usedPct: 67, streaming: false, turnCount: null }, doc });
      assert.equal(obDrop.lastDeltaPct, 10, 'Transitioning tracked session to null turnCount while idle must suppress bogus burn delta');

      // Selector >8 MiB cap never extrapolates fake turnCount from file size
      const cidHuge = '44444444-4444-4444-8444-444444444444';
      const hugeDir = path.join(dataDir, 'brain', cidHuge, '.system_generated', 'logs');
      fs.mkdirSync(hugeDir, { recursive: true });
      const hugeRow = JSON.stringify({ role: 'assistant', content: 'z'.repeat(1024 * 1024) }) + '\n';
      fs.writeFileSync(path.join(hugeDir, 'transcript.jsonl'), JSON.stringify({ role: 'user', content: 'only one' }) + '\n' + hugeRow.repeat(9));
      const snapHuge = telemetryBackup.readLocalTelemetrySnapshot({
        dataDir,
        cascadeId: cidHuge,
        novDataDir: path.join(tmpRoot, 'no-nov'),
        nowMs: clock + 60_000,
      });
      assert.equal(snapHuge?.session?.turnCount, undefined, 'Transcript above 8 MiB scan cap must omit turnCount instead of extrapolating');
    } finally {
      contextSource.setLocalTelemetrySnapshot(null);
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }

  // 4. P1 #14: ThemeStudio yield strips :is()/.host-mixed selectors while preserving strict .ag-sag-* branches
  {
    const { doc, win } = makeDom();
    doc.documentElement.setAttribute('data-ag-cs-style', 'prism-obsidian');
    const mixedCss = [
      'div:is(.host-card, .ag-sag-chip) { color: red; }',
      'button:not(.ag-sag-ghost) { color: blue; }',
      'div[data-x=".ag-sag-chip"] { color: magenta; }',
      'div[data-x=":is(.ag-sag-pill)"] { color: purple; }',
      'button[class*=".ag-sag-badge"] { color: orange; }',
      'div[data-x=.ag-sag-pill] { color: yellow; }',
      '[data-ag-sag-owned="1"] { color: teal; }',
      '.ag-sag-chip:is(.active, .focus) { color: green; }',
      'div:is(.ag-sag-badge, .ag-sag-pill) { color: pink; }',
    ].join('\n');
    const ts = themeStudio.createThemeStudioController({
      win,
      doc,
      coexist,
      enabled: true,
      conflictPolicy: 'yield',
      preset: 'warm-paper',
      customCss: mixedCss,
    });
    try {
      const cssOut = doc.getElementById(themeStudio.STYLE_ID)?.textContent || '';
      assert.equal(cssOut.includes('.host-card'), false, 'Mixed :is(.host-card, .ag-sag-chip) must be stripped when yielding');
      assert.equal(cssOut.includes('button:not'), false, 'Host subject button:not(.ag-sag-ghost) must be stripped when yielding');
      assert.equal(cssOut.includes('data-x=".ag-sag-chip"'), false, 'Quoted attribute value .ag-sag-chip must be stripped when yielding');
      assert.equal(cssOut.includes('data-x=":is(.ag-sag-pill)"'), false, 'Pseudo-syntax :is(.ag-sag-pill) inside quoted attr must be stripped when yielding');
      assert.equal(cssOut.includes('class*=".ag-sag-badge"'), false, 'Substring attribute value .ag-sag-badge must be stripped when yielding');
      assert.equal(cssOut.includes('data-x=.ag-sag-pill'), false, 'Unquoted attribute value .ag-sag-pill must be stripped when yielding');
      assert.equal(cssOut.includes('[data-ag-sag-owned="1"]'), true, 'Explicit [data-ag-sag-owned] attribute selector must stay active');
      assert.equal(cssOut.includes('.ag-sag-chip:is(.active, .focus)'), true, 'Pure .ag-sag-* subject with :is() must stay active');
      assert.equal(cssOut.includes('div:is(.ag-sag-badge, .ag-sag-pill)'), true, 'Container with all-:ag-sag-* :is() branches must stay active');
    } finally {
      ts.destroy();
    }
  }

  // 5. P2 #9: ThoughtTranslator blocks outer role="status" ancestors & prefers [data-testid="conversation-title"] over earlier .truncate
  {
    const { doc, win, makeNode } = makeDom();
    const attachSelectorEngine = (root) => {
      const allDesc = (el) => {
        const res = [];
        for (const ch of el.children || []) {
          if (ch.nodeType === 1) {
            res.push(ch);
            res.push(...allDesc(ch));
          }
        }
        return res;
      };
      const matchSimple = (el, part) => {
        const s = part.trim();
        if (!s) return false;
        if (s === '[data-testid="conversation-row-sidebar"]') return el.getAttribute?.('data-testid') === 'conversation-row-sidebar';
        if (s === '[data-testid="conversation-title"]') return el.getAttribute?.('data-testid') === 'conversation-title';
        if (s === '[data-testid*="title"]') return String(el.getAttribute?.('data-testid') || '').includes('title');
        if (s === '.truncate') return String(el.className || '').split(/\s+/).includes('truncate');
        if (s === '[class*="title"]') return String(el.className || '').includes('title');
        if (/^h[1-4]$/.test(s)) return String(el.tagName || '').toLowerCase() === s;
        return false;
      };
      const qsa = (el, sel) => {
        const parts = String(sel || '').split(',').map((x) => x.trim()).filter(Boolean);
        return allDesc(el).filter((node) => parts.some((p) => matchSimple(node, p)));
      };
      const wrap = (el) => {
        el.querySelectorAll = (sel) => qsa(el, sel);
        el.querySelector = (sel) => qsa(el, sel)[0] || null;
        for (const ch of el.children || []) if (ch.nodeType === 1) wrap(ch);
      };
      wrap(root);
    };

    const sidebar = makeNode('div');
    sidebar.setAttribute('data-testid', 'conversation-list-sidebar');

    // Row A wrapped inside an outer role="status" badge container (must be skipped)
    const statusOuter = makeNode('div');
    statusOuter.setAttribute('role', 'status');
    const rowA = makeNode('div');
    rowA.setAttribute('data-testid', 'conversation-row-sidebar');
    rowA.setAttribute('data-cascade-id', 'row-a');
    const titleA = makeNode('span');
    titleA.setAttribute('data-testid', 'conversation-title');
    titleA.textContent = 'Running status row';
    rowA.appendChild(titleA);
    statusOuter.appendChild(rowA);
    sidebar.appendChild(statusOuter);

    // Row B has leading .truncate timestamp before [data-testid="conversation-title"]
    const rowB = makeNode('div');
    rowB.setAttribute('data-testid', 'conversation-row-sidebar');
    rowB.setAttribute('data-cascade-id', 'row-b');
    const metaB = makeNode('span');
    metaB.className = 'truncate';
    metaB.textContent = 'Just updated now';
    const titleB = makeNode('span');
    titleB.setAttribute('data-testid', 'conversation-title');
    titleB.textContent = 'Refactor auth pipeline';
    rowB.appendChild(metaB);
    rowB.appendChild(titleB);
    sidebar.appendChild(rowB);

    doc.body.appendChild(sidebar);
    attachSelectorEngine(doc.body);

    const seenBatches = [];
    const tt = thoughtMod.createThoughtTranslatorController({
      win,
      doc,
      coexist,
      enabled: true,
      translateTitles: true,
      autoObserve: false,
      getEffectiveLang: () => 'zh-CN',
      onRequestBatchTitles: async ({ items }) => {
        seenBatches.push(items.map((x) => x.text));
        return { ok: true, data: { translations: items.map(() => '重构认证管线') } };
      },
    });
    try {
      tt.scanNow();
      await new Promise((r) => setTimeout(r, 25));
      assert.deepEqual(seenBatches, [['Refactor auth pipeline']], 'Outer role=status row skipped & conversation-title prioritized over .truncate');
      assert.equal(titleA.textContent, 'Running status row');
      assert.equal(titleB.textContent, '重构认证管线');
    } finally {
      tt.destroy();
    }
  }

  // 6. P2 #16: SafeAutoAccept reconciliation handles rebound DOM node, recreated same-reqId container, & closed unconfirmed card
  {
    const { doc, win, makeNode } = makeDom();
    doc.documentElement.setAttribute('data-workspace', 'repo-a');
    const confirmedMap = new Map();
    const mkBtnCard = (reqId, cmd, ws = 'repo-a') => {
      const card = makeNode('div');
      card.setAttribute('data-testid', 'permission-request-card');
      card.setAttribute('data-request-id', reqId);
      card.setAttribute('data-workspace', ws);
      const code = makeNode('code');
      code.textContent = cmd;
      const btn = makeNode('button');
      btn.textContent = 'Run';
      let clicks = 0;
      btn.addEventListener('click', () => { clicks += 1; });
      card.appendChild(code);
      card.appendChild(btn);
      doc.body.appendChild(card);
      return { card, code, btn, getClicks: () => clicks };
    };

    const aa = safeAutoAccept.createSafeAutoAcceptController({
      win,
      doc,
      coexist,
      enabled: true,
      policy: 'readonly-safe',
      dryRun: false,
      paused: false,
      cooldownMs: 0,
      autoObserve: false,
      verifyApprovalRequest: (ctxArg) => ({
        verified: true,
        requestId: ctxArg.rawRequestId,
        workspace: 'repo-a',
      }),
      isRequestConfirmed: (ctxArg) => confirmedMap.get(ctxArg.requestId) === true || confirmedMap.get(String(ctxArg.requestId || '').replace(/^[^:]+:/, '')) === true,
    });
    try {
      // 6a. Same DOM card node rebound from req-old to req-new (dangerous)
      const nodeReused = mkBtnCard('req-old', 'git status');
      await aa.scanNow();
      assert.equal(nodeReused.getClicks(), 1);
      // Reuse node in-place for a dangerous req-new before req-old is confirmed
      nodeReused.card.setAttribute('data-request-id', 'req-new');
      nodeReused.code.textContent = 'rm -rf /tmp/prod';
      await aa.scanNow();
      assert.equal(nodeReused.getClicks(), 1, 'Reused node carrying dangerous req-new must never be clicked');
      const preLogOld = aa.getAuditLog().find((x) => String(x.snippet || '').includes('git status'));
      assert.equal(preLogOld?.decision, 'dispatched', 'Rebinding node to req-new must not confirm req-old prematurely');
      // Now host confirms req-old -> reconciles via containerless fallback
      confirmedMap.set('req-old', true);
      await aa.scanNow();
      const accOld = aa.getAuditLog().find((x) => String(x.snippet || '').includes('git status'));
      assert.equal(accOld?.decision, 'accepted', 'Confirmed req-old resolves cleanly even after DOM node was rebound');

      // 6b. Destroyed container recreated on new container with same req-recreate
      const firstRec = mkBtnCard('req-recreate', 'git diff');
      await aa.scanNow();
      doc.body.removeChild(firstRec.card);
      const secondRec = mkBtnCard('req-recreate', 'git diff');
      confirmedMap.set('req-recreate', true);
      await aa.scanNow();
      const accRec = aa.getAuditLog().find((x) => String(x.snippet || '').includes('git diff'));
      assert.equal(accRec?.decision, 'accepted', 'Recreated container carrying same requestId reconciles to accepted');
      doc.body.removeChild(secondRec.card);

      // 6c. Closed unconfirmed card marks :dispatched-closed instead of accepted
      const closedCard = mkBtnCard('req-closed', 'git log');
      await aa.scanNow();
      doc.body.removeChild(closedCard.card);
      await aa.scanNow();
      const closedEntry = aa.getAuditLog().find((x) => String(x.snippet || '').includes('git log'));
      assert.notEqual(closedEntry?.decision, 'accepted', 'Closed unconfirmed card must never be marked accepted');
      assert.ok(String(closedEntry?.reason || '').endsWith(':dispatched-closed'), 'Closed unconfirmed card reason must carry :dispatched-closed');

      // 6d. Connected old card whose requestId is cleared & data-approval-state set accepted must NEVER reconcile reqId
      const clearedCard = mkBtnCard('req-cleared', 'which node');
      await aa.scanNow();
      clearedCard.card.removeAttribute('data-request-id');
      clearedCard.card.setAttribute('data-approval-state', 'accepted');
      await aa.scanNow();
      const clearedEntry = aa.getAuditLog().find((x) => String(x.snippet || '').includes('which node'));
      assert.equal(clearedEntry?.decision, 'dispatched', 'Connected card with cleared requestId must never credit accepted to old request');
      doc.body.removeChild(clearedCard.card);

      // 6e. Button still carries requestId while card clears its own requestId and gains data-approval-state="accepted" -> NEVER promotes old request
      const splitCard = mkBtnCard('req-split', 'ls -la');
      splitCard.btn.setAttribute('data-request-id', 'req-split');
      await aa.scanNow();
      splitCard.card.removeAttribute('data-request-id');
      splitCard.card.setAttribute('data-approval-state', 'accepted');
      await aa.scanNow();
      const splitEntry = aa.getAuditLog().find((x) => String(x.snippet || '').includes('ls -la'));
      assert.equal(splitEntry?.decision, 'dispatched', 'Clearing container requestId while button keeps ID must never accept via container attribute');
      doc.body.removeChild(splitCard.card);

      // 6f. Synchronous click handler removes unique requestId & sets accepted during .click() -> must stay dispatched-closed
      const syncClearCard = mkBtnCard('req-sync-clear', 'git status');
      syncClearCard.btn.addEventListener('click', () => {
        syncClearCard.card.removeAttribute('data-request-id');
        syncClearCard.card.setAttribute('data-approval-state', 'accepted');
      });
      await aa.scanNow();
      const syncLogs = aa.getAuditLog().filter((x) => String(x.snippet || '').includes('git status'));
      const syncEntry = syncLogs[syncLogs.length - 1];
      assert.equal(syncEntry?.decision, 'dispatched', 'Sync click handler clearing requestId must block instant confirmed acceptance');
      assert.ok(String(syncEntry?.reason || '').endsWith(':dispatched-closed'));
      doc.body.removeChild(syncClearCard.card);

      // 6g. Container had NO requestId initially (only button had reqId); later container gains another reqId + accepted during click or reconcile -> NEVER credits old request
      const btnOnlySync = mkBtnCard(null, 'pwd');
      btnOnlySync.card.removeAttribute('data-request-id');
      btnOnlySync.btn.setAttribute('data-request-id', 'req-btn-sync');
      btnOnlySync.btn.addEventListener('click', () => {
        btnOnlySync.card.setAttribute('data-request-id', 'req-other-sync');
        btnOnlySync.card.setAttribute('data-approval-state', 'accepted');
      });
      await aa.scanNow();
      const btnSyncEntry = aa.getAuditLog().find((x) => String(x.snippet || '').includes('pwd'));
      assert.equal(btnSyncEntry?.decision, 'dispatched', 'Adding foreign requestId to empty container on click must block instant acceptance');
      doc.body.removeChild(btnOnlySync.card);

      const btnOnlyRecon = mkBtnCard(null, 'git log');
      btnOnlyRecon.card.removeAttribute('data-request-id');
      btnOnlyRecon.btn.setAttribute('data-request-id', 'req-btn-recon');
      await aa.scanNow();
      btnOnlyRecon.card.setAttribute('data-request-id', 'req-other-recon');
      btnOnlyRecon.card.setAttribute('data-approval-state', 'accepted');
      await aa.scanNow();
      const btnReconLogs = aa.getAuditLog().filter((x) => String(x.snippet || '').includes('git log'));
      const btnReconEntry = btnReconLogs[btnReconLogs.length - 1];
      assert.equal(btnReconEntry?.decision, 'dispatched', 'Adding foreign requestId to empty container before reconcile must never accept old request');
      doc.body.removeChild(btnOnlyRecon.card);

      // 6h. Secondary ID attribute (data-tool-call-id) added on node keeping data-request-id -> invalidates stamp on click & reconcile
      const multiAttrSync = mkBtnCard('req-multi-sync', 'grep -n foo');
      multiAttrSync.btn.addEventListener('click', () => {
        multiAttrSync.card.setAttribute('data-tool-call-id', 'tc-foreign-sync');
        multiAttrSync.card.setAttribute('data-approval-state', 'accepted');
      });
      await aa.scanNow();
      const multiSyncEntry = aa.getAuditLog().find((x) => String(x.snippet || '').includes('grep -n foo'));
      assert.equal(multiSyncEntry?.decision, 'dispatched', 'Adding secondary data-tool-call-id on click must block instant acceptance');
      doc.body.removeChild(multiAttrSync.card);

      const multiAttrRecon = mkBtnCard('req-multi-recon', 'rg -n bar');
      await aa.scanNow();
      multiAttrRecon.card.setAttribute('data-tool-call-id', 'tc-foreign-recon');
      multiAttrRecon.card.setAttribute('data-approval-state', 'accepted');
      await aa.scanNow();
      const multiReconEntry = aa.getAuditLog().find((x) => String(x.snippet || '').includes('rg -n bar'));
      assert.equal(multiReconEntry?.decision, 'dispatched', 'Adding secondary data-tool-call-id before reconcile must never accept old request');
      doc.body.removeChild(multiAttrRecon.card);
    } finally {
      aa.destroy();
    }
  }
});

test('Final UX Loop hardening: themeUserDisabled preset parity, reset-only quota card, clean-restart inside details & outline hot locale refresh', () => {
  // 1. User disabling themeStudio then selecting essential/power must stay highlighted as active preset (not fall back to Custom)
  {
    const d1 = makeDom();
    const api = sagCoreMod.mountSag({
      win: d1.win,
      doc: d1.doc,
      autoObserve: false,
      autoPoll: false,
    });
    try {
      assert.equal(api.openSettingsDrawer('overview'), true);
      const sec = d1.doc.querySelector('.ag-sag-drawer-body');
      assert.ok(sec, 'Settings drawer body must mount');
      api.updateConfig({ modules: { themeStudio: false }, themeUserDisabled: true });
      assert.equal(coexist.isAppearancePresetException(api.getConfig()), true);
      sec.querySelector('[data-ag-sag-preset="power"]').click();
      assert.equal(api.getConfig().modules.themeStudio, false);
      const secAfter = d1.doc.querySelector('.ag-sag-drawer-body');
      assert.equal(secAfter.querySelector('[data-ag-sag-preset="power"]').getAttribute('aria-pressed'), 'true');
      assert.equal(secAfter.querySelector('[data-ag-sag-preset-custom]'), null, 'Must not fall back to Custom when themeUserDisabled preserves disabled themeStudio');
    } finally {
      api.destroy();
    }
  }

  // 2. Status card renders reset countdown even when remainingFraction is null & moves clean-restart into <details>
  {
    const d2 = makeDom();
    const foot = d2.makeNode('div');
    foot.className = 'agy-composer-footer';
    foot.getBoundingClientRect = () => ({ left: 0, right: 800, top: 700, bottom: 730, width: 800, height: 30 });
    const sendBtn = d2.makeNode('button');
    foot.appendChild(sendBtn);
    d2.doc.body.appendChild(foot);
    const sp = statusPillMod.createStatusPillController({
      win: d2.win,
      doc: d2.doc,
      coexist,
      i18n,
      now: () => 1_700_000_000_000,
      getConfig: () => coexist.sanitizeConfig({ modules: { compactGuard: true, quotaPulse: true }, hostI18nLocale: 'zh-CN' }),
      onCleanRestart: () => ({ ok: true }),
      onCompactNow: () => ({ ok: true }),
      onOpenSettings: () => {},
    });
    try {
      sp.sync({
        snap: { usedPct: 40, usedTokens: 40000, maxTokens: 100000 },
        quotaSummary: {
          available: true,
          groups: [
            {
              id: 'gemini',
              shortName: 'Gemini',
              displayName: 'Gemini',
              fiveHour: null,
              weekly: { remainingPct: null, resetAt: new Date(1_700_000_000_000 + (2 * 3600 + 15 * 60) * 1000).toISOString() },
            },
          ],
        },
        quota: { localEstimate: { turns5h: 1, turns7d: 2 } },
      });
      assert.equal(foot.classList.contains('ag-sg-pill-host-rel'), true, 'Overlay pill must anchor footerHost via relative class');
      d2.doc.querySelector('[data-testid="ag-sg-status-pill"]').click();
      const card = d2.doc.querySelector('[data-testid="ag-sg-status-card"]');
      const qSec = card.querySelector('[data-testid="ag-sag-quota-section"]');
      assert.ok(qSec.textContent.includes('2小时') || qSec.textContent.includes('2 小时') || qSec.textContent.includes('2h'), `Expected countdown in quota section, got: ${qSec.textContent}`);
      assert.equal(qSec.textContent.includes('暂未获取模型额度'), false, 'Known reset countdown must not collapse into empty quota state');
      const cardFoot = card.querySelector('.ag-sg-card-foot');
      assert.equal(cardFoot.querySelector('[data-ag-sg-card-act="clean-restart"]'), null, 'clean-restart must stay out of primary card footer');
      const details = card.querySelector('.ag-sag-card-details');
      assert.ok(details.querySelector('[data-ag-sg-card-act="clean-restart"]'), 'clean-restart must live inside <details>');
    } finally {
      sp.destroy();
    }
    assert.equal(foot.classList.contains('ag-sg-pill-host-rel'), false, 'destroy() must clean up ag-sg-pill-host-rel from footerHost');
  }

  // 3. ReadingNav open outline refreshes placeholder & aria-label on locale change while preserving typed query & element
  {
    const d3 = makeDom();
    let curLocale = 'zh-CN';
    const conv = d3.makeNode('div');
    conv.setAttribute('data-testid', 'conversation-view');
    conv.getBoundingClientRect = () => ({ left: 10, top: 80, right: 330, bottom: 720, width: 320, height: 640 });
    const turn = d3.makeNode('div');
    turn.setAttribute('data-testid', 'user-message-bubble');
    turn.textContent = 'First turn prompt';
    const turn2 = d3.makeNode('div');
    turn2.setAttribute('data-testid', 'user-message-bubble');
    turn2.textContent = 'Second turn prompt';
    conv.appendChild(turn);
    conv.appendChild(turn2);
    d3.doc.body.appendChild(conv);
    const rn = readingNavMod.createReadingNavController({
      win: d3.win,
      doc: d3.doc,
      coexist,
      i18n,
      enabled: true,
      autoObserve: false,
      getLang: () => curLocale,
    });
    try {
      assert.equal(rn.openOutlineSearch(), true);
      const inp = d3.doc.querySelector('[data-testid="ag-sag-rnav-outline-input"]');
      inp.value = 'First';
      inp.dispatchEvent({ type: 'input', target: inp });
      const zhPh = inp.placeholder;
      curLocale = 'ru';
      rn.sync();
      const inpAfter = d3.doc.querySelector('[data-testid="ag-sag-rnav-outline-input"]');
      assert.ok(inpAfter, 'Outline input must remain mounted after locale refresh');
      assert.equal(inpAfter === inp, true, 'Outline input element must be reused across locale refresh');
      assert.equal(inpAfter.value, 'First', 'Typed filter query must survive locale change');
      assert.notEqual(inpAfter.placeholder, zhPh, 'Outline placeholder must refresh to Russian immediately');
      assert.equal(inpAfter.getAttribute('aria-label'), inpAfter.placeholder);
    } finally {
      rn.destroy();
    }
  }

  // 4. CSS hygiene: 320px narrow compact banner wrap (both @container and @media) & no :has()
  assert.equal(stylesMod.CORE_CSS.includes(':has('), false);
  assert.match(stylesMod.CORE_CSS, /@container \(max-width:440px\)\{/);
  assert.match(stylesMod.CORE_CSS, /@media \(max-width:440px\)\{\.ag-sg-banner\{flex-wrap:wrap;/);
});

test('Loop 2 cross-module hardening: reset-only quota pipeline, unverified dry-run parity + 10-locale import map, code-bar/outline hot locale & Prism details', () => {
  // 1. End-to-end quota normalization (resetTime without remainingFraction) -> StatusPill card
  {
    const d1 = makeDom();
    const foot = d1.makeNode('div');
    foot.className = 'agy-composer-footer';
    const sendBtn = d1.makeNode('button');
    foot.appendChild(sendBtn);
    d1.doc.body.appendChild(foot);
    const futureIso = new Date(1_700_000_000_000 + (3 * 3600 + 25 * 60) * 1000).toISOString();
    const quotaSummary = normalizeLocalQuotaSummary(
      {
        groups: [
          {
            displayName: 'Gemini',
            buckets: [{ bucketId: 'weekly', remainingFraction: null, resetTime: futureIso }],
          },
        ],
      },
      1_700_000_000_000
    );
    assert.equal(quotaSummary.available, true);
    assert.deepEqual(quotaSummary.groups[0].weekly, { remainingPct: null, resetAt: futureIso });
    const sp = statusPillMod.createStatusPillController({
      win: d1.win,
      doc: d1.doc,
      coexist,
      i18n,
      now: () => 1_700_000_000_000,
      getConfig: () => coexist.sanitizeConfig({ modules: { compactGuard: true, quotaPulse: true }, hostI18nLocale: 'zh-CN' }),
      onCleanRestart: () => ({ ok: true }),
      onCompactNow: () => ({ ok: true }),
    });
    try {
      sp.sync({ snap: { usedPct: 45, usedTokens: 45000, maxTokens: 100000 }, quotaSummary });
      d1.doc.querySelector('[data-testid="ag-sg-status-pill"]').click();
      const qSec = d1.doc.querySelector('[data-testid="ag-sag-quota-section"]');
      assert.ok(qSec.textContent.includes('3小时') || qSec.textContent.includes('3 小时'), `Expected countdown from normalized quota, got: ${qSec.textContent}`);
    } finally {
      sp.destroy();
    }
  }

  // 2. Legacy config autoAcceptDryRun=false without verifyApprovalRequest converges to effective dry-run across UI, status-pill, resume, import & controller
  {
    const d2 = makeDom();
    d2.doc.documentElement.setAttribute('data-workspace', 'repo-loop2');
    const foot = d2.makeNode('div');
    foot.className = 'agy-composer-footer';
    const sendBtn = d2.makeNode('button');
    foot.appendChild(sendBtn);
    d2.doc.body.appendChild(foot);
    const safeCard = d2.makeNode('div');
    safeCard.setAttribute('data-testid', 'permission-request-card');
    safeCard.setAttribute('data-request-id', 'req-l2-safe');
    safeCard.setAttribute('data-workspace', 'repo-loop2');
    const safeCode = d2.makeNode('code');
    safeCode.textContent = 'git status';
    const safeBtn = d2.makeNode('button');
    safeBtn.textContent = 'Run';
    let clicks = 0;
    safeBtn.addEventListener('click', () => { clicks += 1; });
    safeCard.appendChild(safeCode);
    safeCard.appendChild(safeBtn);
    d2.doc.body.appendChild(safeCard);

    const d2Store = new Map([
      [
        coexist.STORAGE_KEY,
        JSON.stringify({
          modules: { safeAutoAccept: true },
          autoAcceptDryRun: false,
          autoAcceptPaused: true,
          autoAcceptPolicy: 'readonly-safe',
          hostI18nLocale: 'zh-CN',
        }),
      ],
    ]);
    const d2Storage = {
      getItem: (k) => (d2Store.has(k) ? d2Store.get(k) : null),
      setItem: (k, v) => d2Store.set(k, String(v)),
      removeItem: (k) => d2Store.delete(k),
    };
    const api = sagCoreMod.mountSag({
      win: d2.win,
      doc: d2.doc,
      storage: d2Storage,
      autoObserve: false,
      autoPoll: false,
    });
    try {
      const st0 = api.safeAutoAccept.getDebugState();
      assert.equal(st0.hasHostVerifier, false);
      assert.equal(st0.effectiveDryRun, true);
      assert.equal(st0.effectiveMode, 'paused');

      assert.equal(api.openSettingsDrawer('guard'), true);
      const body = d2.doc.querySelector('.ag-sag-drawer-body');
      assert.equal(body.querySelector('[data-ag-sag-aa-mode="dry-run"]').getAttribute('aria-checked'), 'true');
      assert.equal(body.querySelector('[data-ag-sag-aa-mode="run"]').disabled, true);
      assert.notEqual(body.querySelector('[data-ag-sag-aa-mode="run"]').getAttribute('aria-checked'), 'true');

      // Resuming when unverified must resume dry-run immediately across both Guard & StatusPill (never showing Auto-OK)
      body.querySelector('[data-ag-sag-aa-pause="toggle"]').click();
      assert.equal(d2.doc.querySelector('[data-ag-sag-aa-confirm]'), null, 'Unverified resume must not prompt for live confirmation');
      assert.equal(api.safeAutoAccept.getDebugState().effectiveMode, 'dry-run');
      const aaSeg = d2.doc.querySelector('[data-ag-sag-hud-seg="autoAccept"]');
      assert.ok(aaSeg, 'Status pill must render autoAccept segment after resume');
      assert.equal(aaSeg.getAttribute('data-tone'), 'idle');
      assert.equal(aaSeg.textContent, i18n.getStrings('zh-CN').hudAutoAcceptDryRun);

      // Importing live auto-approval config when unverified must show trial-mode confirm title & hide live apply CTA
      body.querySelector('[data-ag-sag-subtab="advanced"]').click();
      const bodyAdv = d2.doc.querySelector('.ag-sag-drawer-body');
      const impArea = bodyAdv.querySelector('[data-testid="ag-sag-cfg-import-textarea"]');
      impArea.value = JSON.stringify({ modules: { safeAutoAccept: true }, autoAcceptDryRun: false, autoAcceptPolicy: 'dev-flow' });
      impArea.dispatchEvent({ type: 'input', target: impArea });
      bodyAdv.querySelector('[data-testid="ag-sag-cfg-import-btn"]').click();
      const impBox = d2.doc.querySelector('[data-testid="ag-sag-cfg-aa-confirm"]');
      assert.ok(impBox, 'Import confirmation prompt must appear');
      assert.equal(impBox.querySelector('strong').textContent, i18n.getSagStrings('zh-CN').advImportDryRunTitle);
      assert.equal(impBox.querySelector('[data-testid="ag-sag-cfg-aa-confirm-yes"]'), null);

      const scanRes = api.safeAutoAccept.scanNow();
      assert.equal(scanRes.dispatched, 0);
      assert.equal(scanRes.dryRun, 1, 'Safe card without host verifier must be counted as dry-run when mounted by sagCore');
      assert.equal(clicks, 0);
      assert.equal(api.safeAutoAccept.getAuditLog().slice(-1)[0]?.decision, 'dry-run');
    } finally {
      api.destroy();
    }

    // 10-locale advImportLiveAaTitle/Body alignment & presetDescI18nOnly wording
    for (const loc of ['en', 'zh-CN', 'zh-TW', 'ja', 'ko', 'es', 'fr', 'de', 'ru', 'pt-BR']) {
      const s = i18n.getSagStrings(loc);
      assert.ok(s.advImportLiveAaTitle && s.advImportLiveAaBody);
      assert.notEqual(s.advImportLiveAaTitle, s.advImportLiveAaBody);
      assert.equal(String(s.presetDescI18nOnly || '').includes('其余保持原生'), false);
    }
    assert.equal(i18n.getSagStrings('en').advImportLiveAaTitle, 'This import turns on live auto-approval');
    assert.equal(i18n.getSagStrings('zh-CN').advImportLiveAaTitle, '导入的配置将开启真实自动确认');
  }

  // 3. ReadingNav hot locale refresh updates code-bar wrap/copy buttons & preserves outline list item focus
  {
    const d3 = makeDom();
    let curLoc = 'zh-CN';
    const conv = d3.makeNode('div');
    conv.setAttribute('data-testid', 'conversation-view');
    conv.getBoundingClientRect = () => ({ left: 10, top: 80, right: 330, bottom: 720, width: 320, height: 640 });
    const t1 = d3.makeNode('div');
    t1.setAttribute('data-testid', 'user-message-bubble');
    t1.textContent = 'First question';
    const t2 = d3.makeNode('div');
    t2.setAttribute('data-testid', 'user-message-bubble');
    t2.textContent = 'Second question';
    const wrapPre = d3.makeNode('div');
    const pre = d3.makeNode('pre');
    pre.textContent = Array.from({ length: 45 }, (_, i) => `line ${i + 1}`).join('\n');
    wrapPre.appendChild(pre);
    conv.appendChild(t1);
    conv.appendChild(wrapPre);
    conv.appendChild(t2);
    d3.doc.body.appendChild(conv);

    const rn = readingNavMod.createReadingNavController({
      win: d3.win,
      doc: d3.doc,
      coexist,
      i18n,
      enabled: true,
      autoObserve: false,
      getLang: () => curLoc,
    });
    try {
      rn.sync();
      assert.equal(conv.classList.contains('ag-sag-rnav-pad'), true, 'Narrow rail must reserve right gutter padding on conversation container');
      assert.equal(rn.openOutlineSearch(), true);
      const item0 = d3.doc.querySelector('[data-ag-sag-outline-idx="0"]');
      item0.focus();
      assert.equal(d3.doc.activeElement, item0);

      curLoc = 'ru';
      rn.sync();

      const wrapBtn = d3.doc.querySelector('[data-ag-sag-code-wrap-btn]');
      const copyBtn = d3.doc.querySelector('[data-ag-sag-code-copy]');
      assert.equal(wrapBtn.textContent, i18n.getSagStrings('ru').rnavWrapBtn);
      assert.equal(copyBtn.textContent, i18n.getSagStrings('ru').rnavCopyBtn);
      assert.equal(d3.doc.activeElement?.getAttribute?.('data-ag-sag-outline-idx'), '0', 'Focused outline result row must keep focus across locale refresh');

      // Loop 4 + Loop 5: resizing active conv under fixed 1440px window WITHOUT firing window.resize or calling rn.sync()
      // must reposition rail & swap ag-sag-rnav-pad -> ag-sag-rnav-pad-wide automatically via ResizeObserver
      conv.getBoundingClientRect = () => ({ left: 100, top: 80, right: 1020, bottom: 720, width: 920, height: 640 });
      d3.win.innerWidth = 1440;
      rn.sync();
      assert.equal(conv.classList.contains('ag-sag-rnav-pad-wide'), true, 'Wide rail must reserve wide right gutter padding on conversation container');
      assert.equal(conv.classList.contains('ag-sag-rnav-pad'), false);
    } finally {
      rn.destroy();
    }
    assert.equal(conv.classList.contains('ag-sag-rnav-pad'), false, 'destroy() must remove ag-sag-rnav-pad from conversation container');
    assert.equal(conv.classList.contains('ag-sag-rnav-pad-wide'), false, 'destroy() must remove ag-sag-rnav-pad-wide from conversation container');
  }

  // Loop 5: fixed outer viewport split-pane ResizeObserver updates rail right & right-padding without window.resize or sync()
  {
    const d5 = makeDom();
    const roRecords = [];
    d5.win.innerWidth = 1440;
    d5.win.innerHeight = 960;
    d5.win.ResizeObserver = class MockResizeObserver {
      constructor(cb) {
        this.cb = cb;
        this.targets = [];
        this.disconnected = false;
        roRecords.push(this);
      }
      observe(el) {
        if (!this.targets.includes(el)) this.targets.push(el);
      }
      disconnect() {
        this.disconnected = true;
        this.targets = [];
      }
    };
    const conv5 = d5.makeNode('div');
    conv5.setAttribute('data-testid', 'conversation-view');
    let convRight = 420;
    let convWidth = 320;
    conv5.getBoundingClientRect = () => ({ left: convRight - convWidth, top: 80, right: convRight, bottom: 720, width: convWidth, height: 640 });
    const q1 = d5.makeNode('div');
    q1.setAttribute('data-testid', 'user-message-bubble');
    q1.textContent = 'Turn 1';
    const q2 = d5.makeNode('div');
    q2.setAttribute('data-testid', 'user-message-bubble');
    q2.textContent = 'Turn 2';
    conv5.appendChild(q1);
    conv5.appendChild(q2);
    d5.doc.body.appendChild(conv5);

    const rn5 = readingNavMod.createReadingNavController({
      win: d5.win,
      doc: d5.doc,
      coexist,
      i18n,
      enabled: true,
      autoObserve: false,
    });
    try {
      rn5.sync();
      const rail5 = d5.doc.querySelector('[data-testid="ag-sag-rnav-rail"]');
      assert.ok(rail5);
      assert.equal(conv5.classList.contains('ag-sag-rnav-pad'), true);
      assert.equal(conv5.classList.contains('ag-sag-rnav-pad-wide'), false);
      assert.equal(rail5.style.right, '1024px');
      const activeRo = roRecords.find((r) => !r.disconnected && r.targets.includes(conv5));
      assert.ok(activeRo, 'ReadingNav must observe active conversation container with ResizeObserver');

      // Widen pane from 320px to 440px (right: 420 -> 540) under fixed 1440px window without window.resize or rn5.sync()
      convWidth = 440;
      convRight = 540;
      activeRo.cb([{ target: conv5 }]);
      assert.equal(conv5.classList.contains('ag-sag-rnav-pad'), false, 'Dynamic widen to 440px must clear narrow pad');
      assert.equal(conv5.classList.contains('ag-sag-rnav-pad-wide'), true, 'Dynamic widen to 440px must apply wide pad without window resize');
      assert.equal(rail5.style.right, '920px', 'Rail right coordinate must update from 1024px to 920px without window resize');

      rn5.setEnabled(false);
      assert.equal(activeRo.disconnected, true, 'setEnabled(false) must disconnect ResizeObserver cleanly');
      assert.equal(conv5.classList.contains('ag-sag-rnav-pad-wide'), false);
    } finally {
      rn5.destroy();
    }
    assert.equal(roRecords.every((r) => r.disconnected), true, 'destroy() must leave zero connected ResizeObservers');
  }

  // Loop 6: dual-pane zero-sized/hidden pane A migrates rail, padding & ResizeObserver to pane B WITHOUT focus events, and hides when all panes are 0x0
  {
    const d6 = makeDom();
    const ro6Records = [];
    d6.win.innerWidth = 1440;
    d6.win.innerHeight = 960;
    d6.win.ResizeObserver = class DualPaneRo {
      constructor(cb) {
        this.cb = cb;
        this.targets = [];
        this.disconnected = false;
        ro6Records.push(this);
      }
      observe(el) {
        if (!this.targets.includes(el)) this.targets.push(el);
      }
      disconnect() {
        this.disconnected = true;
        this.targets = [];
      }
    };
    const makePane = (id, width, right, zeroFn) => {
      const pane = d6.makeNode('div');
      pane.setAttribute('data-pane-id', id);
      const conv = d6.makeNode('div');
      conv.setAttribute('data-testid', 'conversation-view');
      conv.getBoundingClientRect = () =>
        zeroFn()
          ? { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }
          : { left: right - width, top: 80, right, bottom: 720, width, height: 640 };
      const u1 = d6.makeNode('div');
      u1.setAttribute('data-testid', 'user-message-bubble');
      u1.textContent = `${id} turn 1`;
      const u2 = d6.makeNode('div');
      u2.setAttribute('data-testid', 'user-message-bubble');
      u2.textContent = `${id} turn 2`;
      const inp = d6.makeNode('div');
      inp.setAttribute('data-testid', 'agent-input-box');
      conv.appendChild(u1);
      conv.appendChild(u2);
      pane.appendChild(conv);
      pane.appendChild(inp);
      d6.doc.body.appendChild(pane);
      return { pane, conv };
    };
    let hiddenA = false;
    let hiddenB = false;
    const paneA = makePane('paneA', 320, 420, () => hiddenA);
    const paneB = makePane('paneB', 440, 1280, () => hiddenB);

    const rn6 = readingNavMod.createReadingNavController({
      win: d6.win,
      doc: d6.doc,
      coexist,
      i18n,
      enabled: true,
      autoObserve: false,
    });
    try {
      rn6.sync();
      const rail6 = d6.doc.querySelector('[data-testid="ag-sag-rnav-rail"]');
      assert.ok(rail6);
      assert.equal(rail6.hidden, false);
      assert.equal(paneA.conv.classList.contains('ag-sag-rnav-pad'), true);
      assert.equal(rail6.style.right, '1024px');
      const roA = ro6Records.find((r) => !r.disconnected && r.targets.includes(paneA.conv));
      assert.ok(roA, 'Initially observes paneA.conv');

      // Hide pane A and trigger ONLY pane A ResizeObserver with zero-size rect (NO focus/pointerdown/window.resize/rn.sync)
      hiddenA = true;
      paneA.pane.hidden = true;
      roA.cb([{ target: paneA.conv }]);

      assert.equal(paneA.conv.classList.contains('ag-sag-rnav-pad'), false, 'Hidden pane A must drop narrow pad');
      assert.equal(paneA.conv.classList.contains('ag-sag-rnav-pad-wide'), false, 'Hidden pane A must never be upgraded to wide pad');
      assert.equal(roA.disconnected, true, 'Observer on hidden pane A must disconnect when migrating to visible pane B');
      const roB = ro6Records.find((r) => !r.disconnected && r.targets.includes(paneB.conv));
      assert.ok(roB, 'ResizeObserver must migrate automatically to visible pane B without focus events');
      assert.equal(rail6.hidden, false);
      assert.equal(paneB.conv.classList.contains('ag-sag-rnav-pad-wide'), true, 'Visible pane B must receive wide gutter pad');
      assert.equal(rail6.style.right, '180px', 'Rail must relocate beside pane B (1440 - 1280 + 20 = 180px)');

      // Now open outline on pane B, collapse pane B to 0x0 too -> rail AND outline must hide & B padding must clear
      assert.equal(rn6.openOutlineSearch(), true);
      const outline6 = d6.doc.querySelector('[data-testid="ag-sag-rnav-outline"]');
      assert.ok(outline6);
      assert.equal(outline6.hidden, false);

      hiddenB = true;
      roB.cb([{ target: paneB.conv }]);
      assert.equal(rail6.hidden, true, 'Rail must hide cleanly when active pane collapses to 0x0 with no other visible pane');
      assert.equal(outline6.hidden, true, 'Open outline must hide when all panes collapse to 0x0');
      assert.equal(paneB.conv.classList.contains('ag-sag-rnav-pad'), false);
      assert.equal(paneB.conv.classList.contains('ag-sag-rnav-pad-wide'), false);

      // Expanding pane B back from 0x0 wakes rail, open outline & wide padding up cleanly
      hiddenB = false;
      const roDormant1 = ro6Records.find((r) => !r.disconnected && r.targets.includes(paneB.conv));
      assert.ok(roDormant1, 'Dormant observer must watch collapsed panes');
      roDormant1.cb([{ target: paneB.conv }]);
      assert.equal(rail6.hidden, false);
      assert.equal(outline6.hidden, false, 'Previously opened outline must reappear with rail when pane B recovers');
      assert.equal(paneB.conv.classList.contains('ag-sag-rnav-pad-wide'), true);
      assert.equal(rail6.style.right, '180px');

      // Loop 7 edge case: if BOTH panes collapse to 0x0 and pane A recovers first (removing paneA.hidden) while B stays 0x0,
      // dormant ResizeObserver on pane A must restore rail, outline & narrow pad directly to pane A
      hiddenB = true;
      const roAfterB = ro6Records.find((r) => !r.disconnected && r.targets.includes(paneB.conv));
      roAfterB.cb([{ target: paneB.conv }]);
      assert.equal(rail6.hidden, true);
      assert.equal(outline6.hidden, true);

      hiddenA = false;
      paneA.pane.hidden = false;
      const roDormant2 = ro6Records.find((r) => !r.disconnected && r.targets.includes(paneA.conv));
      assert.ok(roDormant2, 'Dormant ResizeObserver must also cover paneA.conv when all panes are 0x0');
      roDormant2.cb([{ target: paneA.conv }]);
      assert.equal(rail6.hidden, false, 'Recovering pane A while B stays 0x0 must restore rail via dormant observer');
      assert.equal(outline6.hidden, false, 'Open outline must restore on recovered pane A');
      assert.equal(paneA.conv.classList.contains('ag-sag-rnav-pad'), true, 'Recovered narrow pane A must get narrow gutter pad');
      assert.equal(rail6.style.right, '1024px', 'Rail must relocate to recovered pane A (1440 - 420 + 4 = 1024px)');
      const finalActiveObservers = ro6Records.filter((r) => !r.disconnected);
      assert.equal(finalActiveObservers.length, 1);
      assert.equal(finalActiveObservers[0].targets.includes(paneA.conv), true);
      assert.equal(finalActiveObservers[0].targets.includes(paneB.conv), false, 'Collapsed peer paneB must no longer stay observed once paneA is active');
    } finally {
      rn6.destroy();
    }
    assert.equal(ro6Records.every((r) => r.disconnected), true, 'destroy() must disconnect dual-pane observers cleanly');
  }

  // Loop 4: mountSag hard-enforces requireVerifiedRequest even when caller passes requireVerifiedRequest: false
  {
    const dSec = makeDom();
    const secApi = sagCoreMod.mountSag({
      win: dSec.win,
      doc: dSec.doc,
      coexist,
      safeAutoAccept,
      requireVerifiedRequest: false,
      config: { modules: { safeAutoAccept: true }, autoAcceptDryRun: false },
    });
    try {
      const dbg = secApi.getDebugState();
      assert.equal(dbg.safeAutoAccept.requireVerifiedRequest, true, 'mountSag must force requireVerifiedRequest=true');
      assert.equal(dbg.safeAutoAccept.effectiveDryRun, true);
    } finally {
      secApi.destroy();
    }
  }

  // 4. Prism coexistence card moves clean-restart into <details> and preserves open state + summary focus across updates
  {
    const d4 = makeDom();
    const barHost = d4.makeNode('div');
    barHost.setAttribute('id', 'ag-prism-pulse-bar');
    const sr = d4.makeNode('div');
    sr.host = barHost;
    sr.getElementById = (id) => sr.querySelector(`[id="${id}"]`);
    barHost.shadowRoot = sr;
    const ctxCard = d4.makeNode('div');
    ctxCard.setAttribute('id', 'context-card');
    ctxCard.setAttribute('open', '1');
    const note = d4.makeNode('div');
    note.setAttribute('id', 'context-note');
    ctxCard.appendChild(note);
    sr.appendChild(ctxCard);
    d4.doc.body.appendChild(barHost);

    const spPrism = statusPillMod.createStatusPillController({
      win: d4.win,
      doc: d4.doc,
      coexist,
      i18n,
      getConfig: () => coexist.sanitizeConfig({ modules: { compactGuard: true }, hostI18nLocale: 'zh-CN' }),
      onCleanRestart: () => ({ ok: true }),
      onOpenSettings: () => {},
    });
    try {
      spPrism.sync({ snap: { usedPct: 50, usedTokens: 50000, maxTokens: 100000 }, bookmarkCount: 1 });
      const sec = ctxCard.querySelector('[data-testid="ag-sg-pv-sec"]');
      assert.ok(sec);
      assert.equal(sec.querySelectorAll('button').length, 2);
      const pvDet = sec.querySelector('[data-testid="ag-sg-pv-details"]');
      assert.ok(pvDet, 'Prism coexistence card must nest clean-restart inside <details>');
      assert.ok(pvDet.querySelector('[data-ag-sg-pv-act="clean-restart"]'));
      assert.equal(sec.querySelector('.ag-sg-pv-head').querySelector('[data-ag-sg-pv-act="clean-restart"]'), null);

      // Expand details, focus summary, then bump bookmarkCount -> open state and summary focus must persist
      pvDet.open = true;
      const pvSum = pvDet.querySelector('summary');
      pvSum.focus();
      assert.equal(sr.activeElement === pvSum, true);
      spPrism.sync({ snap: { usedPct: 50, usedTokens: 50000, maxTokens: 100000 }, bookmarkCount: 2 });
      const pvDetAfter = ctxCard.querySelector('[data-testid="ag-sg-pv-details"]');
      assert.equal(pvDetAfter.open, true, 'Expanded Prism <details> must remain open across bookmarkCount re-render');
      assert.equal(sr.activeElement === pvDetAfter.querySelector('summary'), true, 'Focused Prism <summary> must retain focus across re-render');
    } finally {
      spPrism.destroy();
    }
  }
});
