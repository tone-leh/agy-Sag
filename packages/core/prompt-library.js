// agy-Sag — Prompt Library & Command Palette (UMD, zero runtime deps)
// Opt-in quick slash command, {{variable}} snippet vault, and read-only agy-NOV ops template palette.
// Security & Coexistence invariants:
//   - Zero innerHTML / eval / external network calls; strict textContent DOM rendering
//   - Bounded storage (<= 100 snippets, <= 4000 chars body, <= 128 KB JSON import, prototype-key rejection)
//   - Never hijacks right-click contextmenu (yields peacefully to Obsidian Prism menus)
//   - Never auto-submits composer; appends safely when existing draft is present
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSagPromptLibrary = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function (globalRoot) {
  'use strict';

  const STORAGE_KEY = 'agSag.promptLibrary.v1';
  const TRIGGER_TESTID = 'ag-sag-pl-trigger';
  const BACKDROP_TESTID = 'ag-sag-pl-backdrop';
  const MODAL_TESTID = 'ag-sag-pl-modal';

  const MAX_SNIPPETS = 100;
  const MAX_IMPORT_BYTES = 131072; // 128 KB
  const MAX_TITLE_LEN = 80;
  const MAX_DESC_LEN = 200;
  const MAX_BODY_LEN = 4000;
  const MAX_TAG_COUNT = 6;
  const MAX_TAG_LEN = 24;
  const MAX_VAR_VALUE_LEN = 1000;
  const VAR_TOKEN_RE = /\{\{\s*([a-zA-Z0-9_\u4e00-\u9fff-]{1,40})(?:\s*=\s*([^}]{0,120}))?\s*\}\}/g;
  const SELECTION_PREFILL_VAR_RE = /^(?:selection|code|target|error|topic|snippet|subject|issue|symptom)$/i;
  const BARE_SLASH_CMD_RE = /^\/[a-zA-Z0-9_-]*$/;
  const URL_SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//;
  const POSIX_EXT_PATH_RE = /^(?:\.{0,2}\/|~\/|\/)?[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._ -]+)+\.[A-Za-z0-9]{1,10}(?::\d+(?::\d+)?)?$/;
  const POSIX_ROOTED_PATH_RE = /^(?:\/|~\/|\.{1,2}\/)[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)+(?::\d+(?::\d+)?)?$/;
  const WIN_DRIVE_PATH_RE = /^[A-Za-z]:[\\/](?:[^<>:"|?*\r\n\\/]+[\\/])*[^<>:"|?*\r\n\\/]+(?::\d+(?::\d+)?)?$/;
  const WIN_UNC_PATH_RE = /^\\\\[A-Za-z0-9._-]+\\[^<>:"|?*\r\n\\/]+(?:\\[^<>:"|?*\r\n\\/]+)+(?::\d+(?::\d+)?)?$/;
  const WIN_REL_PATH_RE = /^(?:\.{1,2}\\)?[A-Za-z0-9._-]+(?:\\[A-Za-z0-9._ -]+)+(?::\d+(?::\d+)?)?$/;
  const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

  const BUILTIN_SLASH_ITEMS = Object.freeze([
    Object.freeze({
      id: 'slash-compact',
      source: 'slash',
      titleZh: '/compact · 智能压缩上下文',
      titleEn: '/compact · Compact conversation context',
      descZh: '释放历史上下文占用并保留核心任务脉络',
      descEn: 'Summarize history and reclaim context window cleanly',
      tags: ['slash', 'compact'],
      body: '/compact',
    }),
    Object.freeze({
      id: 'slash-compact-code',
      source: 'slash',
      titleZh: '/compact · 优先保留代码与报错',
      titleEn: '/compact · Preserve code changes & errors',
      descZh: '带焦点指令压缩，保留修改路径、报错堆栈与待验证项',
      descEn: 'Compact with focus on modified files, stack traces, and pending tests',
      tags: ['slash', 'compact', 'debug'],
      body: '/compact Focus on modified files, error stack traces, root causes, and pending verification steps.',
    }),
    Object.freeze({
      id: 'slash-compact-bookmarks',
      source: 'slash',
      titleZh: '/compact · 优先保留已收藏要点',
      titleEn: '/compact · Preserve key decisions & bookmarks',
      descZh: '保留本会话已确认的架构约束与核心决策',
      descEn: 'Compact while keeping confirmed architecture constraints and decisions',
      tags: ['slash', 'compact', 'bookmarks'],
      body: '/compact Preserve all confirmed architecture decisions, constraints, and key turn conclusions.',
    }),
    Object.freeze({
      id: 'slash-clear',
      source: 'slash',
      titleZh: '/clear blank · 纯净空白重开',
      titleEn: '/clear blank · Clean blank restart',
      descZh: '不带历史摘要，开启完全空白的同项目新对话',
      descEn: 'Start a completely blank conversation inside the current project',
      tags: ['slash', 'clear'],
      body: '/clear blank',
    }),
    Object.freeze({
      id: 'slash-clear-keep',
      source: 'slash',
      titleZh: '/clear · 携带脱敏交接重开',
      titleEn: '/clear · Fresh restart with continuity brief',
      descZh: '新开同项目对话并自动带入脱敏后的目标、结论与下一步（等价 /clear keep）',
      descEn: 'Fresh conversation carrying a redacted continuity handoff brief (alias: /clear keep)',
      tags: ['slash', 'clear', 'handoff'],
      body: '/clear',
    }),
  ]);

  const NOV_PLAYBOOK_ITEMS = Object.freeze([
    Object.freeze({
      id: 'nov-playbook-spec',
      source: 'nov',
      titleZh: '/nov-spec · 需求规格与任务图',
      titleEn: '/nov-spec · Spec flow & task DAG',
      descZh: 'agy-NOV 原生 Playbook：生成结构化 Spec 与依赖任务图',
      descEn: 'agy-NOV native playbook: structured spec & dependency task DAG',
      tags: ['nov', 'slash', 'spec'],
      body: '/nov-spec ',
    }),
    Object.freeze({
      id: 'nov-playbook-debug',
      source: 'nov',
      titleZh: '/nov-debug · 证据链根因排障',
      titleEn: '/nov-debug · Evidence-based root cause debug',
      descZh: 'agy-NOV 原生 Playbook：系统化复现、定位根因与最小验证修复',
      descEn: 'agy-NOV native playbook: reproduce, isolate root cause & verify fix',
      tags: ['nov', 'slash', 'debug'],
      body: '/nov-debug ',
    }),
    Object.freeze({
      id: 'nov-playbook-review',
      source: 'nov',
      titleZh: '/nov-review · 盲审级 Diff 审查',
      titleEn: '/nov-review · Blind diff review',
      descZh: 'agy-NOV 原生 Playbook：只读双阶段代码与安全审查',
      descEn: 'agy-NOV native playbook: two-stage read-only code & security review',
      tags: ['nov', 'slash', 'review'],
      body: '/nov-review ',
    }),
    Object.freeze({
      id: 'nov-playbook-handoff',
      source: 'nov',
      titleZh: '/nov-handoff · 脱敏交接与 Clean Fork',
      titleEn: '/nov-handoff · Redacted handoff & Clean Fork',
      descZh: 'agy-NOV 原生 Playbook：生成脱敏交接摘要并支持 Clean Fork 轻装续跑',
      descEn: 'agy-NOV native playbook: redacted continuity brief & Clean Fork pack',
      tags: ['nov', 'slash', 'handoff'],
      body: '/nov-handoff ',
    }),
    Object.freeze({
      id: 'nov-playbook-workflow',
      source: 'nov',
      titleZh: '/nov-workflow · Spec 编译为 Swarm / Workflow',
      titleEn: '/nov-workflow · Compile Spec to Swarm / Workflow',
      descZh: 'agy-NOV v1.1+ 原生 Playbook：将 Spec 任务图编排导出为 /run-workflow 或 /swarm 计划',
      descEn: 'agy-NOV v1.1+ native playbook: compile Spec DAG to /run-workflow Python or /swarm plan.json',
      tags: ['nov', 'slash', 'workflow', 'swarm'],
      body: '/nov-workflow ',
    }),
  ]);

  const BUILTIN_TEMPLATES = Object.freeze([
    Object.freeze({
      id: 'tpl-diff-review',
      source: 'builtin',
      titleZh: '代码 Diff 深度审阅',
      titleEn: 'Deep Code Diff Review',
      descZh: '按逻辑漏洞、边界条件、性能与回归风险逐项审查改动',
      descEn: 'Audit changes for logic bugs, edge cases, regressions, and security risks',
      tags: ['review', 'quality'],
      bodyZh: '请审查 {{target=当前未提交改动}} 的代码实现：\n1. 排查逻辑漏洞、边界空值、并发与状态不同步问题；\n2. 核查安全风险（注入、路径越界、敏感信息泄露）与资源清理；\n3. 按严重程度列出具体文件、行号与最小修复建议。',
      bodyEn: 'Review the implementation in {{target=current uncommitted diff}}:\n1. Check for logic bugs, edge cases, race conditions, and state drift;\n2. Audit security risks (injection, traversal, secret exposure) and teardown hygiene;\n3. Report findings by severity with exact file paths, lines, and minimal fixes.',
    }),
    Object.freeze({
      id: 'tpl-root-cause',
      source: 'builtin',
      titleZh: '故障根因排查与最小修复',
      titleEn: 'Root Cause Investigation & Minimal Fix',
      descZh: '先复现定位根因，再给出不扩大影响面的验证修复',
      descEn: 'Reproduce and isolate root cause before applying a minimal verified fix',
      tags: ['debug', 'fix'],
      bodyZh: '请排查问题「{{symptom}}」：\n- 现象与触发范围：{{scope=请结合日志与相关模块分析}}\n- 要求：先定位根因并给出证据链，再实施最小改动修复，最后补充回归测试并运行验证。',
      bodyEn: 'Investigate the issue "{{symptom}}":\n- Scope/context: {{scope=inspect logs and related modules}}\n- Requirements: isolate the root cause with concrete evidence, apply the smallest clean fix, add a regression test, and verify.',
    }),
    Object.freeze({
      id: 'tpl-test-coverage',
      source: 'builtin',
      titleZh: '补齐边界与回归测试用例',
      titleEn: 'Add Edge-Case & Regression Tests',
      descZh: '针对核心模块补全异常输入、边界条件与清理验收测试',
      descEn: 'Write deterministic unit and regression tests for boundary and failure paths',
      tags: ['test', 'qa'],
      bodyZh: '请为 {{module}} 补充单元测试：\n1. 覆盖正常路径、空值/超限边界、非法输入与异常降级；\n2. 验证初始化、状态切换与销毁清理（destroy）零残留；\n3. 运行测试确保全部通过且无抖动。',
      bodyEn: 'Add unit tests for {{module}}:\n1. Cover happy paths, empty/boundary limits, malformed inputs, and graceful fallbacks;\n2. Verify mount, state transitions, and zero-residue teardown;\n3. Execute the suite and confirm deterministic passing results.',
    }),
    Object.freeze({
      id: 'tpl-refactor-plan',
      source: 'builtin',
      titleZh: '渐进式重构与兼容方案',
      titleEn: 'Incremental Refactor Plan',
      descZh: '拆解安全重构步骤并保持对外接口与旧数据兼容',
      descEn: 'Plan safe step-by-step refactoring while preserving public contracts',
      tags: ['refactor', 'architecture'],
      bodyZh: '请为 {{target}} 制定渐进式重构方案：\n1. 目标：{{goal=降低耦合、消除重复逻辑并提升可读性}}；\n2. 列出受影响的调用方、兼容策略与每步验证命令；\n3. 避免破坏现有公开接口与持久化格式。',
      bodyEn: 'Design an incremental refactor plan for {{target}}:\n1. Goal: {{goal=reduce coupling, remove duplication, improve clarity}};\n2. List affected callers, backward-compatibility guarantees, and per-step verification;\n3. Keep existing public APIs and persisted schemas compatible.',
    }),
    Object.freeze({
      id: 'tpl-handoff',
      source: 'builtin',
      titleZh: '阶段交接与状态总结',
      titleEn: 'Phase Handoff Summary',
      descZh: '沉淀已完成改动、实测证据、风险与下一步清单',
      descEn: 'Summarize completed work, verification outputs, risks, and next steps',
      tags: ['handoff', 'docs'],
      bodyZh: '请整理 {{milestone=当前阶段}} 的结构化交接摘要：\n1. 已完成改动及关键文件路径；\n2. 已执行的验证命令与真实通过结果；\n3. 已知限制、待确认事项与下一步建议。',
      bodyEn: 'Write a structured handoff summary for {{milestone=current phase}}:\n1. Completed changes and key file paths;\n2. Verification commands run and exact observed results;\n3. Remaining risks, open decisions, and recommended next steps.',
    }),
    Object.freeze({
      id: 'tpl-security-audit',
      source: 'builtin',
      titleZh: '安全与权限边界自检',
      titleEn: 'Security & Boundary Audit',
      descZh: '核查路径穿越、XSS、ReDoS、凭据泄露与权限最小化',
      descEn: 'Audit path traversal, XSS, ReDoS, secret redaction, and least privilege',
      tags: ['security', 'audit'],
      bodyZh: '请对 {{target}} 执行安全边界审计，重点核查：\n1. XSS / DOM 注入（禁止 innerHTML）与正则线性耗时防 ReDoS；\n2. 文件路径穿越、symlink 逃逸、大小上限与原型污染防护；\n3. 凭证脱敏与按需显式开启（默认关闭）安全策略。',
      bodyEn: 'Perform a security boundary audit on {{target}} focusing on:\n1. XSS / DOM injection (zero innerHTML) and linear-time ReDoS safety;\n2. Path traversal, symlink guards, payload caps, and prototype-pollution defense;\n3. Secret redaction and off-by-default explicit activation.',
    }),
  ]);

  function resolveDep(globalKey, relPath) {
    if (globalRoot && globalRoot[globalKey]) return globalRoot[globalKey];
    if (typeof require === 'function') {
      try {
        return require(relPath);
      } catch {
        return null;
      }
    }
    return null;
  }

  function extractVariables(body) {
    const src = String(body || '');
    const seen = new Set();
    const out = [];
    VAR_TOKEN_RE.lastIndex = 0;
    let m;
    while ((m = VAR_TOKEN_RE.exec(src)) !== null) {
      const name = String(m[1] || '').trim();
      if (!name || FORBIDDEN_KEYS.has(name) || seen.has(name)) continue;
      seen.add(name);
      out.push({
        name,
        defaultValue: m[2] !== undefined ? String(m[2]).trim() : '',
      });
      if (out.length >= 24) break;
    }
    return out;
  }

  function renderTemplate(body, values = {}) {
    const src = String(body || '');
    const vals = values && typeof values === 'object' ? values : {};
    const defaults = new Map();
    for (const v of extractVariables(src)) {
      if (v.defaultValue) defaults.set(v.name, v.defaultValue);
    }
    VAR_TOKEN_RE.lastIndex = 0;
    return src.replace(VAR_TOKEN_RE, (full, rawName, rawDef) => {
      const name = String(rawName || '').trim();
      if (!name || FORBIDDEN_KEYS.has(name)) return full;
      const hasVal = Object.prototype.hasOwnProperty.call(vals, name);
      const userVal = hasVal ? String(vals[name] ?? '').slice(0, MAX_VAR_VALUE_LEN) : '';
      if (userVal.trim()) return userVal;
      const defVal = rawDef !== undefined && String(rawDef).trim() ? String(rawDef).trim() : (defaults.get(name) || '');
      if (defVal) return defVal;
      return full;
    });
  }

  function normalizeTags(rawTags) {
    if (!Array.isArray(rawTags)) return [];
    const seen = new Set();
    const out = [];
    for (const item of rawTags) {
      if (typeof item !== 'string') continue;
      const clean = item.trim().slice(0, MAX_TAG_LEN);
      if (!clean || seen.has(clean.toLowerCase())) continue;
      seen.add(clean.toLowerCase());
      out.push(clean);
      if (out.length >= MAX_TAG_COUNT) break;
    }
    return out;
  }

  function generateSnippetId(seed = '') {
    const rand = Math.random().toString(36).slice(2, 8);
    const slug = String(seed || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 20);
    return `usr-${slug || 'snip'}-${rand}`;
  }

  function sanitizeSnippet(raw, { fallbackId = null, source = 'user' } = {}) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, MAX_TITLE_LEN) : '';
    const body = typeof raw.body === 'string' ? raw.body.trim().slice(0, MAX_BODY_LEN) : '';
    if (!title || !body) return null;

    const rawId = typeof raw.id === 'string' ? raw.id.trim().slice(0, 64) : '';
    const safeId = rawId && !FORBIDDEN_KEYS.has(rawId) ? rawId : (fallbackId || generateSnippetId(title));
    const description = typeof raw.description === 'string' ? raw.description.trim().slice(0, MAX_DESC_LEN) : '';
    const tags = normalizeTags(raw.tags);
    const updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt.slice(0, 40) : new Date().toISOString();

    return {
      id: safeId,
      source: source === 'nov' ? 'nov' : 'user',
      title,
      description,
      tags,
      body,
      updatedAt,
    };
  }

  function hasForbiddenOwnKey(obj) {
    if (!obj || typeof obj !== 'object') return false;
    for (const k of Object.keys(obj)) {
      if (FORBIDDEN_KEYS.has(k)) return true;
    }
    return false;
  }

  function sanitizeImportedSnippets(rawInput) {
    const errors = [];
    let parsed = rawInput;
    if (typeof rawInput === 'string') {
      if (rawInput.length > MAX_IMPORT_BYTES) {
        return { ok: false, snippets: [], errors: [`Import payload exceeds ${MAX_IMPORT_BYTES} bytes limit`] };
      }
      const byteLen = typeof TextEncoder !== 'undefined'
        ? new TextEncoder().encode(rawInput).length
        : rawInput.length * 2;
      if (byteLen > MAX_IMPORT_BYTES) {
        return { ok: false, snippets: [], errors: [`Import payload exceeds ${MAX_IMPORT_BYTES} bytes limit`] };
      }
      if (!rawInput.trim()) {
        return { ok: false, snippets: [], errors: ['Empty import payload'] };
      }
      try {
        parsed = JSON.parse(rawInput);
      } catch {
        return { ok: false, snippets: [], errors: ['Invalid JSON syntax'] };
      }
    }

    if (hasForbiddenOwnKey(parsed)) {
      return { ok: false, snippets: [], errors: ['Prototype pollution key rejected'] };
    }

    let list = null;
    if (Array.isArray(parsed)) {
      list = parsed;
    } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.snippets)) {
      list = parsed.snippets;
    } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.prompts)) {
      list = parsed.prompts;
    } else {
      return { ok: false, snippets: [], errors: ['Expected a JSON array or { snippets: [...] } object'] };
    }

    const seenIds = new Set();
    const snippets = [];
    let dropped = 0;

    for (const item of list) {
      if (snippets.length >= MAX_SNIPPETS) {
        dropped += 1;
        continue;
      }
      if (!item || typeof item !== 'object' || Array.isArray(item) || hasForbiddenOwnKey(item)) {
        dropped += 1;
        continue;
      }
      const clean = sanitizeSnippet(item, { source: 'user' });
      if (!clean) {
        dropped += 1;
        continue;
      }
      if (seenIds.has(clean.id)) {
        clean.id = generateSnippetId(clean.title);
      }
      seenIds.add(clean.id);
      snippets.push(clean);
    }

    if (snippets.length === 0 && list.length > 0) {
      errors.push('No valid snippets found (each item requires non-empty title and body)');
      return { ok: false, snippets: [], errors, dropped };
    }

    return { ok: true, snippets, errors, dropped };
  }

  function sanitizeNovTemplates(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (const item of rawList) {
      if (out.length >= MAX_SNIPPETS) break;
      if (!item || typeof item !== 'object' || Array.isArray(item) || hasForbiddenOwnKey(item)) continue;
      const clean = sanitizeSnippet(item, { source: 'nov' });
      if (!clean || seen.has(clean.id)) continue;
      seen.add(clean.id);
      out.push(clean);
    }
    return out;
  }

  function isEditableTarget(el) {
    if (!el) return false;
    const tag = String(el.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (el.getAttribute?.('contenteditable') === 'true') return true;
    if (el.closest?.('[contenteditable="true"], [data-lexical-editor="true"]')) return true;
    return false;
  }

  function createPromptLibraryController(options = {}) {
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
      options.storage ||
      (typeof coexist?.getSafeStorage === 'function'
        ? coexist.getSafeStorage(null, win)
        : (() => { try { return win?.localStorage || null; } catch { return null; } })()) ||
      null;
    const rawCtx = options.contextSource || resolveDep('__agSgContextSource', './context-source.js');
    const ctxSrc = {
      resolveActivePaneScope: (d) => d,
      conversationOwner: (_d, _w, s) => ({ cid: '', view: null, scope: s || doc }),
      sameConversation: () => false,
      findComposerEditor: () => null,
      ownsNode: () => false,
      findMainComposerBox: () => null,
      readComposerDraft: () => '',
      ...rawCtx,
    };
    const i18n = options.i18n || resolveDep('__agSgI18n', './i18n.js');
    const styles = options.styles || resolveDep('__agSgStyles', './styles.js');

    let enabled = Boolean(options.enabled);
    let destroyed = false;
    let modalOpen = false;
    let modalOwner = null;
    let returnFocus = null;
    let activeFilter = 'all'; // 'all' | 'slash' | 'builtin' | 'user' | 'nov'
    let queryText = '';
    let selectedIndex = 0;
    let activeVarItem = null;
    let varValues = {};
    let editorMode = false; // inline create/edit snippet mode
    let editingSnippetId = null;
    let editingDraft = null;
    let confirmDiscardDirty = false;
    let lastEditorError = '';
    let deletedSnippetUndo = null;
    let insertMode = 'append'; // 'append' | 'replace'

    let userSnippets = [];
    let novTemplates = sanitizeNovTemplates(options.initialNovTemplates || []);
    let novRefreshInFlight = false;
    let activePaneEl = null;
    let lastCompositionEndAt = 0;
    let pendingOverwriteConfirm = null;

    let triggerBtn = null;
    let backdropEl = null;
    let modalEl = null;
    let searchInputEl = null;
    const styleState = { releaseStyle: null, createdStyleEl: null };
    let ctxMenuReturnFocus = null;
    let keydownOff = null;
    let domObserver = null;
    let domBusUnsub = null;
    let observerTimer = null;

    const checkEditable = (el) => (typeof coexist?.isEditableEl === 'function' ? coexist.isEditableEl(el) : isEditableTarget(el));

    const getLang = () =>
      typeof options.getLang === 'function'
        ? (i18n?.normalizeLang ? i18n.normalizeLang(options.getLang()) : String(options.getLang() || 'en'))
        : (i18n?.detectLang ? i18n.detectLang(doc, win) : 'en');
    const isZh = () => {
      const l = getLang();
      return l === 'zh-CN' || l === 'zh-TW' || l === 'yue';
    };
    const t = (key, fallback = '') => {
      const sag = typeof i18n?.getSagStrings === 'function' ? i18n.getSagStrings(getLang()) : null;
      return sag?.[key] ?? fallback;
    };
    const getScope = () => (ctxSrc?.resolveActivePaneScope ? ctxSrc.resolveActivePaneScope(doc, activePaneEl) : doc);
    const safeAppend = (p, n) => (coexist?.safeAppendChild ? coexist.safeAppendChild(p, n) : Boolean(p && n && (p.appendChild(n), 1)));
    const safeInsert = (p, n, r) => (coexist?.safeInsertBefore ? coexist.safeInsertBefore(p, n, r) : Boolean(p && n && (p.insertBefore(n, r?.parentNode === p ? r : null), 1)));
    const safeRemove = (n) => (coexist?.safeRemoveNode ? coexist.safeRemoveNode(n) : Boolean(n && (n.remove ? n.remove() : n.parentNode?.removeChild?.(n), 1)));
    const writeComposerSafe = (ed, delta, replace) => {
      if (coexist?.writeComposerTextSafely) return coexist.writeComposerTextSafely(doc, win, ed, delta, { replace });
      if (!ed) return false;
      const val = String(delta || '');
      if (/^(TEXTAREA|INPUT)$/.test(ed.tagName)) ed.value = replace ? val : `${ed.value || ''}${val}`;
      else ed.textContent = replace ? val : `${ed.textContent || ''}${val}`;
      return true;
    };

    function loadSnippets() {
      if (!storage || typeof storage.getItem !== 'function') return [];
      try {
        const raw = storage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const res = sanitizeImportedSnippets(raw);
        return res.ok ? res.snippets : [];
      } catch {
        return [];
      }
    }

    function persistSnippets() {
      if (!storage || typeof storage.setItem !== 'function') return false;
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, snippets: userSnippets }));
        return true;
      } catch {
        return false;
      }
    }

    userSnippets = loadSnippets();

    const ensureStyle = () => coexist?.ensureCoreStyle?.(doc, styles, styleState);

    function getAllItems() {
      const zh = isZh();
      const slash = BUILTIN_SLASH_ITEMS.map((item) => ({
        id: item.id,
        source: 'slash',
        title: zh ? item.titleZh : item.titleEn,
        description: zh ? item.descZh : item.descEn,
        tags: item.tags,
        body: item.body,
      }));
      const builtin = BUILTIN_TEMPLATES.map((item) => ({
        id: item.id,
        source: 'builtin',
        title: zh ? item.titleZh : item.titleEn,
        description: zh ? item.descZh : item.descEn,
        tags: item.tags,
        body: zh ? item.bodyZh : item.bodyEn,
      }));
      const user = userSnippets.map((item) => ({ ...item, source: 'user' }));
      const novConnected = typeof options.isNovConnected === 'function' ? Boolean(options.isNovConnected()) : false;
      const playbooks = novConnected
        ? NOV_PLAYBOOK_ITEMS.map((item) => ({
            id: item.id,
            source: 'nov',
            title: zh ? item.titleZh : item.titleEn,
            description: zh ? item.descZh : item.descEn,
            tags: item.tags,
            body: item.body,
          }))
        : [];
      const nov = [...playbooks, ...novTemplates.map((item) => ({ ...item, source: 'nov' }))];
      return [...user, ...slash, ...builtin, ...nov];
    }

    function getFilteredItems() {
      const all = getAllItems();
      const byTab = activeFilter === 'all' ? all : all.filter((item) => item.source === activeFilter);
      const q = queryText.trim().toLowerCase();
      if (!q) return byTab;
      const terms = q.split(/\s+/).filter(Boolean);
      return byTab.filter((item) => {
        const hay = `${item.title} ${item.description} ${(item.tags || []).join(' ')} ${item.body}`.toLowerCase();
        return terms.every((term) => hay.includes(term));
      });
    }

    const makeRebindToastAction = (onRebound) => ({
      actionLabel: t('plRebindSession', 'Switch to this chat'),
      actionTestId: 'ag-sag-pl-rebind-btn',
      onAction: () => {
        modalOwner = ctxSrc.conversationOwner(doc, win, getScope());
        pendingOverwriteConfirm = null;
        if (typeof onRebound === 'function') onRebound();
        else if (modalOpen) renderModal();
      },
    });

    function insertIntoComposer(text, opts = {}) {
      const payload = String(text ?? '');
      if (!payload) return { ok: false, reason: 'empty' };
      const requested = (typeof opts === 'string' ? opts : opts.mode) || 'append';
      const owner = ctxSrc.conversationOwner(doc, win, getScope());
      if (opts.owner && !ctxSrc.sameConversation(opts.owner, owner)) {
        showCtxToast(t('interactionChanged'), makeRebindToastAction(opts.onRebound));
        return { ok: false, reason: 'session-changed' };
      }
      const ed = ctxSrc.findComposerEditor(doc, owner.scope);
      if (!ed || !ctxSrc.ownsNode(owner.scope, ed)) return { ok: false, reason: 'no-editor' };
      const raw = String(/^(TEXTAREA|INPUT)$/.test(ed.tagName) ? ed.value : ed.textContent || '');
      const hasDraft = Boolean(raw.trim() && !BARE_SLASH_CMD_RE.test(raw.trim()));
      const mode = hasDraft && requested !== 'replace' ? 'append' : requested === 'replace' ? 'replace' : raw.trim() ? 'append' : 'replace';
      if (mode === 'replace' && hasDraft && !opts.forceOverwrite) {
        const cid = owner.cid || '';
        const now = Date.now();
        if (
          !pendingOverwriteConfirm ||
          pendingOverwriteConfirm.cid !== cid ||
          pendingOverwriteConfirm.payload !== payload ||
          pendingOverwriteConfirm.draft !== raw ||
          pendingOverwriteConfirm.ed !== ed ||
          now - pendingOverwriteConfirm.ts > 5000
        ) {
          pendingOverwriteConfirm = { cid, payload, draft: raw, ed, ts: now };
          showCtxToast(t('plDraftProtectPrompt', 'Input has text. Click again to replace.'));
          return { ok: false, reason: 'draft-confirm-needed' };
        }
      }
      pendingOverwriteConfirm = null;
      const delta = mode === 'append' ? '\n\n' + payload : payload;
      if (!writeComposerSafe(ed, delta, mode === 'replace')) {
        return { ok: false, reason: 'insert-failed' };
      }
      return { ok: true, mode, length: (mode === 'append' ? raw.length : 0) + delta.length };
    }

    function enqueueSelectedItem(item) {
      if (!item) return { ok: false, reason: 'empty' };
      const vars = extractVariables(item.body);
      if (vars.length > 0 && activeVarItem?.id !== item.id) {
        activeVarItem = item;
        varValues = {};
        for (const v of vars) {
          const prefill = selectionContext && SELECTION_PREFILL_VAR_RE.test(v.name) ? selectionContext : '';
          varValues[v.name] = prefill || v.defaultValue || '';
        }
        renderModal();
        return { ok: false, reason: 'needs-variables' };
      }
      const rendered = vars.length > 0 ? renderTemplate(item.body, varValues) : item.body;
      const owner = ctxSrc.conversationOwner(doc, win, getScope());
      if (modalOwner && !ctxSrc.sameConversation(modalOwner, owner)) {
        showCtxToast(t('interactionChanged'), makeRebindToastAction());
        return { ok: false, reason: 'session-changed' };
      }
      const res = typeof options.onEnqueue === 'function'
        ? options.onEnqueue({ item, text: rendered, owner: modalOwner || owner })
        : { ok: false, reason: 'disabled' };
      if (res?.ok) {
        showCtxToast(t('plEnqueuedOk', 'Added to queue'));
        close();
      } else {
        const msgMap = {
          'too-long': t('plEnqueueTooLong', 'Over 4,000 chars; trim first.'),
          'spec-write-lock': t('plEnqueueLocked', 'Paused by spec lock.'),
          'queue-full': t('plEnqueueFull', 'Queue full (20 max).'),
          'session-changed': t('interactionChanged'),
        };
        const reason = res?.reason || 'disabled';
        showCtxToast(msgMap[reason] || t('plEnqueueFailed', 'Cannot queue now.'), reason === 'session-changed' ? makeRebindToastAction() : null);
      }
      return res;
    }

    function applySelectedItem(item) {
      if (!item) return;
      const vars = extractVariables(item.body);
      if (vars.length > 0 && activeVarItem?.id !== item.id) {
        activeVarItem = item;
        varValues = {};
        for (const v of vars) {
          const prefill = selectionContext && SELECTION_PREFILL_VAR_RE.test(v.name) ? selectionContext : '';
          varValues[v.name] = prefill || v.defaultValue || '';
        }
        renderModal();
        return;
      }
      const rendered = vars.length > 0 ? renderTemplate(item.body, varValues) : item.body;
      const res = insertIntoComposer(rendered, { mode: insertMode, owner: modalOwner });
      if (typeof options.onInsert === 'function') {
        try {
          options.onInsert({ item, text: rendered, result: res });
        } catch {}
      }
      if (res.ok) {
        close();
      }
    }

    const isSessionControlSlash = (item) =>
      Boolean(item && item.source === 'slash' && /^\/(?:compact|clear)(?:\s|$)/i.test(String(item.body || '').trim()));

    const VAR_LABEL_MAP = {
      target: ['审查目标', 'Target'],
      symptom: ['问题现象', 'Symptom'],
      scope: ['影响范围', 'Scope'],
      module: ['目标模块', 'Module'],
      goal: ['重构目标', 'Goal'],
      milestone: ['阶段节点', 'Milestone'],
      path: ['目标路径', 'Path'],
      code: ['代码片段', 'Code'],
      selection: ['选中文本', 'Selection'],
      error: ['报错信息', 'Error'],
      issue: ['待查问题', 'Issue'],
      topic: ['主题', 'Topic'],
      subject: ['主题', 'Subject'],
      snippet: ['文本片段', 'Snippet'],
      context: ['上下文', 'Context'],
      content: ['正文内容', 'Content'],
      diff: ['代码变更', 'Diff'],
      cmd: ['命令', 'Command'],
    };

    const formatVarFieldLabel = (varName) => {
      const k = String(varName || '').toLowerCase();
      const pair = VAR_LABEL_MAP[k];
      if (!pair) return varName;
      return isZh() ? `${pair[0]} (${varName})` : `${pair[1]} (${varName})`;
    };

    function startSnippetEditor(snippetId = null) {
      const existing = snippetId ? userSnippets.find((s) => s.id === snippetId) : null;
      editorMode = true;
      editingSnippetId = existing ? existing.id : null;
      const t0 = existing?.title || '';
      const d0 = existing?.description || '';
      const g0 = (existing?.tags || []).join(', ');
      const b0 = existing?.body || '';
      editingDraft = {
        title: t0,
        description: d0,
        tagsText: g0,
        body: b0,
        baseTitle: t0,
        baseDescription: d0,
        baseTagsText: g0,
        baseBody: b0,
      };
      confirmDiscardDirty = false;
      lastEditorError = '';
    }

    function isEditorDirty() {
      if (!editorMode || !editingDraft) return false;
      return (
        editingDraft.title !== editingDraft.baseTitle ||
        editingDraft.description !== editingDraft.baseDescription ||
        editingDraft.tagsText !== editingDraft.baseTagsText ||
        editingDraft.body !== editingDraft.baseBody
      );
    }

    function exitEditorCleanly(afterExit) {
      editorMode = false;
      editingSnippetId = null;
      editingDraft = null;
      confirmDiscardDirty = false;
      lastEditorError = '';
      if (typeof afterExit === 'function') afterExit();
    }

    function saveSnippet(input) {
      const rawTitle = String(input?.title ?? '').replace(/\s+/g, ' ').trim();
      const rawBody = String(input?.body ?? '').trim();
      if (!rawTitle) return { ok: false, errorCode: 'missing-title', error: t('plErrMissingTitle', 'Please enter a snippet title') };
      if (!rawBody) return { ok: false, errorCode: 'missing-body', error: t('plErrMissingBody', 'Please enter prompt body') };
      const clean = sanitizeSnippet(input, { fallbackId: input?.id || null, source: 'user' });
      if (!clean) return { ok: false, errorCode: 'invalid', error: t('snippetRequired', 'Title and body are required') };

      const prevSnippets = userSnippets.slice();
      const idx = userSnippets.findIndex((s) => s.id === clean.id);
      if (idx >= 0) {
        userSnippets[idx] = clean;
      } else {
        if (userSnippets.length >= MAX_SNIPPETS) {
          return { ok: false, errorCode: 'limit-reached', error: t('plErrLimitReached', `Maximum ${MAX_SNIPPETS} custom snippets reached`) };
        }
        userSnippets.unshift(clean);
      }
      if (!persistSnippets()) {
        userSnippets = prevSnippets;
        return { ok: false, errorCode: 'persist-failed', error: t('plPersistErr', 'Failed to save locally (storage unavailable or full)') };
      }
      notifyChanged();
      if (modalOpen) renderModal();
      return { ok: true, snippet: clean };
    }

    function deleteSnippet(id) {
      const targetId = String(id || '');
      const prevSnippets = userSnippets.slice();
      const idx = userSnippets.findIndex((s) => s.id === targetId);
      if (idx < 0) return false;
      const target = userSnippets[idx];
      userSnippets = userSnippets.filter((s) => s.id !== targetId);
      if (!persistSnippets()) {
        userSnippets = prevSnippets;
        return false;
      }
      deletedSnippetUndo = { snippet: target, index: idx };
      notifyChanged();
      if (modalOpen) renderModal();
      return true;
    }

    function restoreDeletedSnippet() {
      if (!deletedSnippetUndo?.snippet) return false;
      const { snippet, index } = deletedSnippetUndo;
      const prevSnippets = userSnippets.slice();
      if (!userSnippets.some((s) => s.id === snippet.id)) {
        const at = Math.max(0, Math.min(userSnippets.length, Number(index) || 0));
        userSnippets.splice(at, 0, snippet);
      }
      if (!persistSnippets()) {
        userSnippets = prevSnippets;
        return false;
      }
      deletedSnippetUndo = null;
      notifyChanged();
      if (modalOpen) renderModal();
      return true;
    }

    function exportSnippetsJson() {
      return JSON.stringify({ version: 1, snippets: userSnippets }, null, 2);
    }

    function importSnippetsJson(raw) {
      const res = sanitizeImportedSnippets(raw);
      if (!res.ok) return res;
      const prevSnippets = userSnippets.slice();
      const existingById = new Map(userSnippets.map((s) => [s.id, s]));
      let applied = 0;
      let capDropped = 0;
      for (const s of res.snippets) {
        if (!existingById.has(s.id) && existingById.size >= MAX_SNIPPETS) {
          capDropped += 1;
          continue;
        }
        existingById.set(s.id, s);
        applied += 1;
      }
      userSnippets = Array.from(existingById.values()).slice(0, MAX_SNIPPETS);
      if (!persistSnippets()) {
        userSnippets = prevSnippets;
        return { ok: false, count: 0, total: prevSnippets.length, dropped: 0, errors: [t('plPersistErr', 'Failed to save locally (storage unavailable or full)')] };
      }
      notifyChanged();
      if (modalOpen) renderModal();
      return {
        ok: true,
        count: applied,
        total: userSnippets.length,
        dropped: (res.dropped || 0) + capDropped,
        errors: [],
      };
    }

    function notifyChanged() {
      if (typeof options.onChange === 'function') {
        try {
          options.onChange(getDebugState());
        } catch {}
      }
    }

    function getNovTabCount() {
      return novTemplates.length + (typeof options.isNovConnected === 'function' && options.isNovConnected() ? NOV_PLAYBOOK_ITEMS.length : 0);
    }

    function refreshModalItemsInPlace() {
      if (!modalOpen || editorMode || activeVarItem || !modalEl) return false;
      const listHost = modalEl.querySelector?.('[data-testid="ag-sag-pl-list"]');
      if (!listHost) return false;
      const novTab = modalEl.querySelector?.('[data-ag-sag-pl-tab="nov"]');
      if (novTab) novTab.textContent = `agy-NOV (${getNovTabCount()})`;
      const tabs = Array.from(modalEl.querySelectorAll?.('[data-ag-sag-pl-tab]') || []);
      tabs.forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.getAttribute('data-ag-sag-pl-tab') === activeFilter));
      });
      renderListArea(listHost);
      return true;
    }

    async function refreshNovTemplates() {
      if (destroyed || !enabled || novRefreshInFlight) return novTemplates;
      if (typeof options.requestNovTemplates !== 'function') return novTemplates;
      novRefreshInFlight = true;
      try {
        const res = await options.requestNovTemplates();
        const rawList = Array.isArray(res)
          ? res
          : Array.isArray(res?.templates)
            ? res.templates
            : Array.isArray(res?.data?.templates)
              ? res.data.templates
              : [];
        novTemplates = sanitizeNovTemplates(rawList);
        if (modalOpen && !editorMode && !activeVarItem) {
          if (!refreshModalItemsInPlace()) renderModal();
        }
        notifyChanged();
      } catch {
        // Silent read-only fallback
      } finally {
        novRefreshInFlight = false;
      }
      return novTemplates;
    }

    function setNovTemplates(list) {
      novTemplates = sanitizeNovTemplates(list);
      if (modalOpen && !editorMode && !activeVarItem) {
        if (!refreshModalItemsInPlace()) renderModal();
      }
      notifyChanged();
      return novTemplates.length;
    }

    function findTriggerAnchor(scope = getScope()) {
      if (!doc) return null;
      const isAux = (el) => Boolean(ctxSrc?.isSidebarOrAuxiliaryNode?.(el));
      const pick = (root, sel) => {
        if (!root || typeof root.querySelectorAll !== 'function') return null;
        const list = root.querySelectorAll(sel) || [];
        for (let i = 0; i < list.length; i += 1) {
          if (list[i] && !isAux(list[i])) return list[i];
        }
        return null;
      };
      const root = scope && scope.isConnected !== false ? scope : doc;
      const mainBox = typeof ctxSrc?.findMainComposerBox === 'function' ? ctxSrc.findMainComposerBox(doc, root) : null;
      return (
        pick(mainBox, '.agy-composer-footer, .composer-foot') ||
        pick(root, '.agy-composer-footer') ||
        (root !== doc ? pick(doc, '.agy-composer-footer') : null) ||
        pick(root, '[data-testid="agent-input-box"] .composer-foot') ||
        (root !== doc ? pick(doc, '[data-testid="agent-input-box"] .composer-foot') : null) ||
        null
      );
    }

    function removeTrigger() {
      safeRemove(triggerBtn);
      triggerBtn = null;
    }

    function ensureTrigger() {
      if (!doc || destroyed || !enabled) {
        removeTrigger();
        return null;
      }
      const footer = findTriggerAnchor();
      if (!footer) return null;
      ensureStyle();

      if (!triggerBtn || triggerBtn.parentElement !== footer) {
        removeTrigger();
        const btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'ag-sag-pl-trigger';
        btn.setAttribute('data-testid', TRIGGER_TESTID);
        coexist?.markOwnedNoTranslate?.(btn);
        btn.textContent = t('plTriggerBtn', '⌘ Prompts');
        btn.title = t('plTriggerTitle', 'Prompt Library (Ctrl/Cmd+Alt+P)');
        btn.addEventListener('click', (ev) => {
          ev?.preventDefault?.();
          ev?.stopPropagation?.();
          toggle();
        });

        const pillWrap = footer.querySelector?.('[data-testid="ag-sg-pill-wrap"]');
        if (pillWrap && pillWrap.parentElement === footer) {
          safeInsert(footer, btn, pillWrap);
        } else {
          const kids = Array.from(footer.children || []);
          const trailing = kids.length > 1 ? kids[kids.length - 1] : null;
          if (trailing) {
            safeInsert(footer, btn, trailing);
          } else {
            safeAppend(footer, btn);
          }
        }
        triggerBtn = btn;
      } else {
        const nextLabel = t('plTriggerBtn', '⌘ Prompts');
        const nextTitle = t('plTriggerTitle', 'Prompt Library (Ctrl/Cmd+Alt+P)');
        if (triggerBtn.textContent !== nextLabel) triggerBtn.textContent = nextLabel;
        if (triggerBtn.title !== nextTitle) triggerBtn.title = nextTitle;
      }
      return triggerBtn;
    }

    function ensureModalShell() {
      if (!doc || !doc.body || destroyed) return null;
      ensureStyle();
      if (!backdropEl || backdropEl.isConnected === false) {
        backdropEl = coexist?.markOwnedNoTranslate
          ? coexist.markOwnedNoTranslate(doc.createElement('div'))
          : doc.createElement('div');
        backdropEl.className = 'ag-sag-pl-backdrop';
        backdropEl.setAttribute('data-testid', BACKDROP_TESTID);
        backdropEl.hidden = true;
        backdropEl.addEventListener('click', (ev) => {
          if (ev?.target === backdropEl) close();
        });

        modalEl = doc.createElement('div');
        modalEl.className = 'ag-sag-pl-modal';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.setAttribute('aria-labelledby', 'ag-sag-pl-title');
        modalEl.setAttribute('tabindex', '-1');
        modalEl.setAttribute('data-testid', MODAL_TESTID);
        modalEl.addEventListener('click', (ev) => ev?.stopPropagation?.());

        backdropEl.appendChild(modalEl);
        safeAppend(doc.body, backdropEl);
      }
      return modalEl;
    }

    function removeModalShell() {
      safeRemove(backdropEl);
      backdropEl = modalEl = searchInputEl = null;
    }

    function renderVariableForm(container, item) {
      const vars = extractVariables(item.body);
      const wrap = uiEl('div', 'ag-sag-pl-form', '', { 'data-testid': 'ag-sag-pl-var-form' }, [
        uiEl('div', 'ag-sag-pl-form-head', '', null, [
          uiEl('strong', '', item.title),
          uiBtn('ag-sag-chip', t('plBackBtn', '← Back'), { 'data-testid': 'ag-sag-pl-var-back' }, () => {
            activeVarItem = null;
            renderModal();
          }),
        ]),
      ]);

      const formBody = uiEl('div', 'ag-sag-pl-form-body');
      const preview = uiEl('pre', 'ag-sag-pl-preview', '', { 'data-testid': 'ag-sag-pl-var-preview' });
      const syncPreview = () => { preview.textContent = renderTemplate(item.body, varValues); };

      for (const v of vars) {
        const prefillSel = selectionContext && SELECTION_PREFILL_VAR_RE.test(v.name) ? selectionContext : '';
        const initVal = varValues[v.name] !== undefined ? varValues[v.name] : (prefillSel || v.defaultValue || '');
        const isMultiline =
          /\n/.test(String(initVal || '')) ||
          /\n/.test(String(v.defaultValue || '')) ||
          /^(?:code|selection|snippet|context|content|body|diff|logs?)$/i.test(v.name);
        varValues[v.name] = initVal;
        const inp = uiEl(isMultiline ? 'textarea' : 'input', isMultiline ? 'ag-sag-pack-textarea' : 'ag-sag-search-input', '', {
          type: isMultiline ? false : 'text',
          'data-ag-sag-pl-var': v.name,
          placeholder: v.defaultValue || `{{${v.name}}}`,
          value: initVal,
        });
        if (isMultiline) inp.rows = 3;
        inp.addEventListener('input', () => {
          varValues[v.name] = inp.value;
          syncPreview();
        });
        inp.addEventListener('keydown', (ev) => {
          if (ev?.isComposing || ev?.keyCode === 229) return;
          if (ev?.key === 'Enter' && (!isMultiline || ev.ctrlKey || ev.metaKey)) {
            ev.preventDefault?.();
            applySelectedItem(item);
          }
        });
        formBody.appendChild(uiEl('label', 'ag-sag-pl-field', '', null, [uiEl('span', '', formatVarFieldLabel(v.name)), inp]));
      }

      syncPreview();
      formBody.appendChild(preview);
      wrap.appendChild(formBody);

      const isSysSlash = isSessionControlSlash(item);
      const queueBtn = isSysSlash
        ? null
        : uiBtn('ag-sag-chip', t('plEnqueueBtn', '+ Queue'), {
            'data-testid': 'ag-sag-pl-var-enqueue',
          }, () => { enqueueSelectedItem(item); });
      const confirmBtn = uiBtn('ag-sag-chip', t('plInsertBtn', 'Insert into Composer'), {
        'aria-pressed': 'true',
        'data-testid': 'ag-sag-pl-var-insert',
      }, () => applySelectedItem(item));

      const switchMode = (nextMode, focusSelector) => {
        insertMode = nextMode;
        pendingOverwriteConfirm = null;
        renderModal();
        try {
          modalEl?.querySelector?.(focusSelector)?.focus?.();
        } catch {}
      };
      const appendBtn = uiBtn('ag-sag-chip', t('plOptAppend', 'Append'), {
        role: 'radio',
        'aria-checked': String(insertMode === 'append'),
        'aria-pressed': String(insertMode === 'append'),
        'data-testid': insertMode === 'replace' ? 'ag-sag-pl-insert-mode' : 'ag-sag-pl-mode-append',
      }, () => switchMode('append', '[data-testid="ag-sag-pl-mode-append"]'));
      const replaceBtn = uiBtn('ag-sag-chip', t('plOptReplace', 'Replace'), {
        role: 'radio',
        'aria-checked': String(insertMode === 'replace'),
        'aria-pressed': String(insertMode === 'replace'),
        'data-testid': insertMode === 'append' ? 'ag-sag-pl-insert-mode' : 'ag-sag-pl-mode-replace',
      }, () => switchMode('replace', '[data-testid="ag-sag-pl-mode-replace"]'));
      const modeGroup = uiEl('div', 'ag-sag-pl-radiogroup', '', {
        role: 'radiogroup',
        'aria-label': t('plModeGroupLabel', 'Insert mode'),
      }, [appendBtn, replaceBtn]);

      wrap.appendChild(
        uiEl('div', 'ag-sag-pl-form-foot', '', null, [
          modeGroup,
          queueBtn,
          confirmBtn,
        ].filter(Boolean))
      );
      container.appendChild(wrap);
      const activeTarget = doc.activeElement;
      const inFormAlready = Boolean(activeTarget && modalEl && ctxSrc.ownsNode(modalEl, activeTarget));
      if (!inFormAlready) {
        const firstVar = wrap.querySelector?.('[data-ag-sag-pl-var]');
        try { (firstVar || confirmBtn)?.focus?.(); } catch {}
      }
    }

    function renderSnippetEditor(container) {
      if (!editingDraft) startSnippetEditor(editingSnippetId);
      const existing = editingSnippetId ? userSnippets.find((s) => s.id === editingSnippetId) : null;
      const wrap = doc.createElement('div');
      wrap.className = 'ag-sag-pl-form';
      wrap.setAttribute('data-testid', 'ag-sag-pl-editor');

      const head = doc.createElement('div');
      head.className = 'ag-sag-pl-form-head';
      const hTitle = doc.createElement('strong');
      hTitle.textContent = existing ? t('plEditSnippetTitle', 'Edit Snippet') : t('plNewSnippetTitle', 'New Snippet');
      const cancelBtn = doc.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'ag-sag-chip';
      cancelBtn.textContent = t('plBackBtn', '← Back');
      cancelBtn.addEventListener('click', () => {
        if (isEditorDirty() && !confirmDiscardDirty) {
          confirmDiscardDirty = true;
          renderModal();
          return;
        }
        exitEditorCleanly(() => renderModal());
      });
      head.appendChild(hTitle);
      head.appendChild(cancelBtn);
      wrap.appendChild(head);

      const formBody = uiEl('div', 'ag-sag-pl-form-body');
      const titleCounter = uiEl('div', 'ag-sag-pl-counter', `${editingDraft.title.length}/${MAX_TITLE_LEN}`);
      const titleInp = doc.createElement('input');
      titleInp.type = 'text';
      titleInp.className = 'ag-sag-search-input';
      titleInp.setAttribute('data-testid', 'ag-sag-pl-edit-title');
      titleInp.placeholder = t('plTitlePlaceholder', 'Snippet title');
      titleInp.value = editingDraft.title;

      const descInp = uiEl('input', 'ag-sag-search-input', '', {
        type: 'text',
        'data-testid': 'ag-sag-pl-edit-desc',
        placeholder: t('plDescPlaceholder', 'Short description (optional)'),
        value: editingDraft.description,
      });
      const tagsInp = uiEl('input', 'ag-sag-search-input', '', {
        type: 'text',
        'data-testid': 'ag-sag-pl-edit-tags',
        placeholder: t('plTagsPlaceholder', 'Tags separated by commas'),
        value: editingDraft.tagsText,
      });
      const bodyCounter = uiEl('div', 'ag-sag-pl-counter', `${editingDraft.body.length}/${MAX_BODY_LEN}`);
      const bodyTa = uiEl('textarea', 'ag-sag-pack-textarea', '', {
        'data-testid': 'ag-sag-pl-edit-body',
        placeholder: t('plBodyPlaceholder', 'Prompt body, supports {{variable=default}}'),
        value: editingDraft.body,
      });
      const errEl = uiEl('div', 'ag-sag-pack-status', lastEditorError, { 'data-tone': 'error', hidden: !lastEditorError });

      titleInp.addEventListener('input', () => {
        if (editingDraft) editingDraft.title = titleInp.value;
        confirmDiscardDirty = false;
        lastEditorError = '';
        errEl.hidden = true;
        titleCounter.textContent = `${titleInp.value.length}/${MAX_TITLE_LEN}`;
      });
      descInp.addEventListener('input', () => {
        if (editingDraft) editingDraft.description = descInp.value;
        confirmDiscardDirty = false;
      });
      tagsInp.addEventListener('input', () => {
        if (editingDraft) editingDraft.tagsText = tagsInp.value;
        confirmDiscardDirty = false;
      });
      bodyTa.addEventListener('input', () => {
        if (editingDraft) editingDraft.body = bodyTa.value;
        confirmDiscardDirty = false;
        lastEditorError = '';
        errEl.hidden = true;
        bodyCounter.textContent = `${bodyTa.value.length}/${MAX_BODY_LEN}`;
      });

      const saveBtn = uiBtn('ag-sag-chip', t('plSaveBtn', 'Save Snippet'), {
        'aria-pressed': 'true',
        'data-testid': 'ag-sag-pl-edit-save',
      }, () => {
        const res = saveSnippet({
          id: existing?.id,
          title: titleInp.value,
          description: descInp.value,
          tags: tagsInp.value.split(',').map((s) => s.trim()).filter(Boolean),
          body: bodyTa.value,
        });
        if (!res.ok) {
          lastEditorError = res.error || t('snippetRequired');
          errEl.textContent = lastEditorError;
          errEl.hidden = false;
          return;
        }
        exitEditorCleanly(() => {
          activeFilter = 'user';
          renderModal();
        });
      });

      formBody.appendChild(titleInp);
      formBody.appendChild(titleCounter);
      formBody.appendChild(descInp);
      formBody.appendChild(tagsInp);
      formBody.appendChild(bodyTa);
      formBody.appendChild(bodyCounter);
      if (confirmDiscardDirty) {
        formBody.appendChild(
          uiEl('div', 'ag-sag-pl-confirm', '', { 'data-testid': 'ag-sag-pl-discard-confirm' }, [
            uiEl('span', '', t('plDiscardConfirmMsg', 'Discard unsaved snippet edits?')),
            uiEl('div', 'ag-sag-pl-head-acts', '', null, [
              uiBtn('ag-sag-chip', t('plKeepEditingBtn', 'Keep Editing'), { 'data-testid': 'ag-sag-pl-keep-editing' }, () => {
                confirmDiscardDirty = false;
                renderModal();
              }),
              uiBtn('ag-sag-chip', t('plConfirmDiscardBtn', 'Discard'), { 'data-risk': 'high', 'data-testid': 'ag-sag-pl-confirm-discard' }, () => {
                exitEditorCleanly(() => renderModal());
              }),
            ]),
          ])
        );
      }
      formBody.appendChild(errEl);
      wrap.appendChild(formBody);
      wrap.appendChild(uiEl('div', 'ag-sag-pl-form-foot', '', null, [saveBtn]));
      container.appendChild(wrap);
      const activeInForm = Boolean(doc.activeElement && wrap.contains?.(doc.activeElement));
      if (!activeInForm) {
        try { titleInp?.focus?.(); } catch {}
      }
    }

    function renderModal() {
      const m = ensureModalShell();
      if (!m || !backdropEl) return;
      backdropEl.hidden = !modalOpen;
      if (!modalOpen) return;

      const hadSearchFocus = doc.activeElement === searchInputEl;
      while (m.firstChild) m.removeChild(m.firstChild);

      const head = uiEl('div', 'ag-sag-pl-head');
      const title = uiEl('strong', '', t('plPaletteTitle', 'Prompt Library'), { id: 'ag-sag-pl-title' });
      const headActs = uiEl('div', 'ag-sag-pl-head-acts');

      if (!editorMode && !activeVarItem) {
        headActs.appendChild(
          uiBtn('ag-sag-chip', t('plNewBtn', '+ New'), { 'data-testid': 'ag-sag-pl-new-btn' }, () => {
            startSnippetEditor(null);
            renderModal();
          })
        );
      }
      headActs.appendChild(uiBtn('ag-sag-chip', t('drawerClose', 'Close'), { 'data-testid': 'ag-sag-pl-close' }, () => {
        if (editorMode && isEditorDirty() && !confirmDiscardDirty) {
          confirmDiscardDirty = true;
          renderModal();
          return;
        }
        close();
      }));
      head.appendChild(title);
      head.appendChild(headActs);
      m.appendChild(head);

      if (editorMode) {
        renderSnippetEditor(m);
        return;
      }

      if (activeVarItem) {
        renderVariableForm(m, activeVarItem);
        return;
      }

      const ph = t('plSearchPlaceholder', 'Search slash commands, templates, or snippets...');
      const inp = uiEl('input', 'ag-sag-search-input', '', {
        type: 'search',
        'data-testid': 'ag-sag-pl-search',
        role: 'combobox',
        'aria-autocomplete': 'list',
        'aria-expanded': 'true',
        'aria-controls': 'ag-sag-pl-list',
        placeholder: ph,
        'aria-label': ph,
        value: queryText,
      });
      inp.addEventListener('input', () => {
        queryText = inp.value;
        selectedIndex = 0;
        renderListArea(listHost);
      });
      searchInputEl = inp;
      m.appendChild(uiEl('div', 'ag-sag-pl-search', '', null, [inp]));

      m.appendChild(
        uiEl('div', 'ag-sag-pl-tabs', '', null, [
          ['all', t('plTabAll', 'All')],
          ['slash', t('plTabSlash', 'Slash')],
          ['builtin', t('plTabBuiltin', 'Templates')],
          ['user', `${t('plTabUser', 'Mine')} (${userSnippets.length})`],
          ['nov', `agy-NOV (${getNovTabCount()})`],
        ].map(([fid, flbl]) =>
          uiBtn('ag-sag-chip', flbl, { 'data-ag-sag-pl-tab': fid, 'aria-pressed': String(activeFilter === fid) }, () => {
            activeFilter = fid;
            selectedIndex = 0;
            if (!refreshModalItemsInPlace()) renderModal();
          })
        ))
      );

      const listHost = uiEl('div', 'ag-sag-pl-list', '', {
        id: 'ag-sag-pl-list',
        role: 'listbox',
        'aria-label': t('plPaletteTitle', 'Prompt Library'),
        'data-testid': 'ag-sag-pl-list',
      });
      renderListArea(listHost);
      m.appendChild(listHost);

      m.appendChild(
        uiEl('div', 'ag-sag-pl-foot', '', null, [
          uiEl('span', 'ag-sag-badge-note', t('plFooterHint', '↑↓ Navigate · Enter Insert (never auto-sends) · Esc Close')),
        ])
      );

      const activeInModal = Boolean(modalEl && doc?.activeElement && ctxSrc?.ownsNode?.(modalEl, doc.activeElement));
      if (hadSearchFocus || !activeInModal || !doc.activeElement || doc.activeElement === doc.body) {
        try { inp.focus?.(); } catch {}
      }
    }

    function setSelectedIndex(nextIdx, listHost) {
      if (!listHost) return;
      const rows = Array.from(listHost.children || []).filter((el) => el?.hasAttribute?.('data-ag-sag-pl-item'));
      if (!rows.length) {
        selectedIndex = 0;
        searchInputEl?.removeAttribute?.('aria-activedescendant');
        return;
      }
      const clamped = Math.max(0, Math.min(rows.length - 1, Number(nextIdx) || 0));
      selectedIndex = clamped;
      let activeOptId = '';
      rows.forEach((row, i) => {
        const isSel = i === clamped;
        row.setAttribute('data-selected', isSel ? '1' : '0');
        const mainBtn = row.querySelector?.('.ag-sag-pl-item-main');
        if (mainBtn) {
          mainBtn.setAttribute('aria-selected', String(isSel));
          if (isSel) {
            activeOptId = mainBtn.id || `ag-sag-pl-opt-${i}`;
            row.scrollIntoView?.({ block: 'nearest' });
          }
        }
      });
      if (activeOptId) searchInputEl?.setAttribute?.('aria-activedescendant', activeOptId);
    }

    function renderListArea(listHost) {
      if (!listHost) return;
      while (listHost.firstChild) listHost.removeChild(listHost.firstChild);
      const items = getFilteredItems();
      if (items.length === 0) {
        searchInputEl?.removeAttribute?.('aria-activedescendant');
        listHost.appendChild(uiEl('div', 'ag-sag-badge-note', t('plEmptyText', 'No matching prompts found'), { 'data-testid': 'ag-sag-pl-empty' }));
        const emptyActs = [];
        if (queryText || activeFilter !== 'all') {
          emptyActs.push(
            uiBtn('ag-sag-chip', t('plEmptyResetBtn', 'Clear filters'), { 'data-testid': 'ag-sag-pl-reset-filter' }, () => {
              queryText = '';
              activeFilter = 'all';
              selectedIndex = 0;
              renderModal();
              try { searchInputEl?.focus?.(); } catch {}
            })
          );
        }
        emptyActs.push(
          uiBtn('ag-sag-chip', t('plNewBtn', '+ New'), { 'data-testid': 'ag-sag-pl-empty-new' }, () => {
            startSnippetEditor(null);
            renderModal();
          })
        );
        listHost.appendChild(uiEl('div', 'ag-sag-ext-grid', '', null, emptyActs));
        return;
      }
      if (selectedIndex >= items.length) selectedIndex = items.length - 1;
      if (selectedIndex < 0) selectedIndex = 0;

      const sourceLabels = {
        slash: t('plBadgeSlash', 'Slash'),
        builtin: t('plBadgeBuiltin', 'Template'),
        user: t('plBadgeUser', 'Mine'),
        nov: 'agy-NOV',
      };

      items.forEach((item, idx) => {
        const vars = extractVariables(item.body);
        const varsLabel = vars.length > 0
          ? (i18n?.formatTemplate
              ? i18n.formatTemplate(t('plVarsNeedBadge', 'Need {n}'), { n: vars.length })
              : `${vars.length} inputs`)
          : '';
        const mainBtn = uiBtn('ag-sag-pl-item-main', '', {
          id: `ag-sag-pl-opt-${idx}`,
          role: 'option',
          'aria-selected': String(idx === selectedIndex),
        }, () => applySelectedItem(item), false, [
          uiEl('div', 'ag-sag-pl-item-top', '', null, [
            uiEl('span', 'ag-sag-pl-item-title', item.title),
            uiEl('span', 'ag-sag-pl-badge', sourceLabels[item.source] || item.source, { 'data-source': item.source }),
            vars.length > 0 ? uiEl('span', 'ag-sag-pl-badge', varsLabel) : null,
          ]),
          uiEl('div', 'ag-sag-pl-item-desc', item.description || item.body.slice(0, 100)),
        ]);

        const sysSlash = isSessionControlSlash(item);
        const rowActs = [
          uiBtn('ag-sag-chip', t('plEnqueueBtn', '+ Queue'), {
            disabled: sysSlash,
            title: sysSlash ? t('plSlashDirectOnly', 'Runs directly in composer only') : false,
            'data-ag-sag-pl-enqueue': item.id,
            'aria-label': `${t('plEnqueueBtn', '+ Queue')} ${item.title}`,
          }, () => { enqueueSelectedItem(item); }, 1),
        ];
        if (item.source === 'user') {
          rowActs.push(
            uiBtn('ag-sag-chip', t('plEditBtn', 'Edit'), {
              'data-ag-sag-pl-edit': item.id,
              'aria-label': `${t('plEditBtn', 'Edit')} ${item.title}`,
            }, () => {
              startSnippetEditor(item.id);
              renderModal();
            }, 1),
            uiBtn('ag-sag-chip', t('plDeleteBtn', 'Delete'), {
              'data-risk': 'high',
              'data-ag-sag-pl-del': item.id,
              'aria-label': `${t('plDeleteBtn', 'Delete')} ${item.title}`,
            }, () => {
              if (!deleteSnippet(item.id)) {
                showCtxToast(t('plPersistErr', 'Failed to save locally (storage unavailable or full)'));
                return;
              }
              showCtxToast(t('plDeletedUndoMsg', 'Snippet removed'), {
                actionLabel: t('plUndoBtn', 'Undo'),
                actionTestId: 'ag-sag-pl-undo-del',
                onAction: () => {
                  if (!restoreDeletedSnippet()) {
                    showCtxToast(t('plPersistErr', 'Failed to save locally (storage unavailable or full)'));
                  }
                },
              });
            }, 1)
          );
        }
        const acts = uiEl('div', 'ag-sag-pl-item-acts', '', null, rowActs);

        const row = uiEl('div', 'ag-sag-pl-item', '', {
          role: 'presentation',
          'data-ag-sag-pl-item': item.id,
          'data-source': item.source,
          'data-selected': idx === selectedIndex ? '1' : '0',
        }, [mainBtn, acts]);
        listHost.appendChild(row);
      });
      if (items.length > 0) {
        searchInputEl?.setAttribute?.('aria-activedescendant', `ag-sag-pl-opt-${selectedIndex}`);
      }
    }

    let selectionContext = '';
    let selPillEl = null;
    let ctxMenuEl = null;
    let ctxToastEl = null;
    let ctxToastTimer = null;
    let extraListenersOff = [];

    function removeSelectionPill() {
      safeRemove(selPillEl);
      selPillEl = null;
    }

    function removeCtxToast() {
      if (ctxToastTimer) {
        clearTimeout(ctxToastTimer);
        ctxToastTimer = null;
      }
      safeRemove(ctxToastEl);
      ctxToastEl = null;
    }

    function showCtxToast(msg, actionOpts = null) {
      if (destroyed || !doc?.body || !msg) return;
      ensureStyle();
      removeCtxToast();
      const box = coexist?.markOwnedNoTranslate
        ? coexist.markOwnedNoTranslate(doc.createElement('div'))
        : doc.createElement('div');
      box.className = 'ag-sag-ctx-toast';
      box.setAttribute('data-testid', 'ag-sag-ctx-toast');
      box.setAttribute('role', 'status');
      box.setAttribute('aria-live', 'polite');
      const span = doc.createElement('span');
      span.textContent = String(msg);
      box.appendChild(span);
      if (actionOpts && actionOpts.actionLabel && typeof actionOpts.onAction === 'function') {
        box.setAttribute('data-has-action', '1');
        const actBtn = uiBtn('ag-sag-chip', actionOpts.actionLabel, {
          'data-testid': actionOpts.actionTestId || 'ag-sag-ctx-toast-act',
        }, () => {
          removeCtxToast();
          try { actionOpts.onAction(); } catch {}
        }, 1);
        box.appendChild(actBtn);
      }
      safeAppend(doc.body, box);
      ctxToastEl = box;
      ctxToastTimer = setTimeout(() => {
        ctxToastTimer = null;
        if (ctxToastEl === box) removeCtxToast();
      }, actionOpts?.onAction ? 4500 : 2400);
      ctxToastTimer?.unref?.();
    }

    function insertSlashSafely(cmdText) {
      const scope = getScope();
      const existing = ctxSrc?.readComposerDraft ? String(ctxSrc.readComposerDraft(doc, scope) || '').trim() : '';
      const isBareSlashPlaceholder = BARE_SLASH_CMD_RE.test(existing);
      if (existing && !isBareSlashPlaceholder) {
        showCtxToast(t('plCtxDraftBusy', 'Composer has an unsent draft; send or clear it first'));
        return { ok: false, reason: 'draft-occupied' };
      }
      return insertIntoComposer(cmdText, 'replace');
    }

    function removeContextMenu({ restoreFocus = false } = {}) {
      const hadFocus = Boolean(restoreFocus && ctxMenuEl && ctxSrc.ownsNode(ctxMenuEl, doc?.activeElement));
      safeRemove(ctxMenuEl);
      ctxMenuEl = null;
      const ret = ctxMenuReturnFocus;
      ctxMenuReturnFocus = null;
      if (hadFocus && ret?.isConnected) {
        try { ret.focus?.(); } catch {}
      }
    }

    function hasPrismContextMenu() {
      if (win?.__agPrismBtwMenu || win?.__agPrismContextMenu) return true;
      if (doc?.documentElement?.hasAttribute?.('data-ag-cs-style')) return true;
      if (doc?.getElementById?.('ag-cs-settings-sec')) return true;
      if (doc?.querySelector?.('.ag-cs-ctx-menu, [data-ag-prism-ctx-menu="1"]')) return true;
      return false;
    }

    function isRecognizedFilePathText(raw) {
      const txt = String(raw || '').trim();
      if (txt.length < 3 || txt.length > 260) return false;
      if (/[\r\n<>|*?"]/.test(txt) || URL_SCHEME_RE.test(txt)) return false;
      return (
        WIN_DRIVE_PATH_RE.test(txt) ||
        WIN_UNC_PATH_RE.test(txt) ||
        WIN_REL_PATH_RE.test(txt) ||
        POSIX_EXT_PATH_RE.test(txt) ||
        POSIX_ROOTED_PATH_RE.test(txt)
      );
    }

    function formatAtFileRef(filePath) {
      const clean = String(filePath || '').trim();
      if (!clean) return '';
      return /\s/.test(clean) ? `@"${clean.replace(/"/g, '\\"')}"` : `@${clean}`;
    }

    function extractPathFromTarget(target) {
      if (!target || target.nodeType !== 1) return '';
      const attrPath =
        target.getAttribute?.('data-file-path') ||
        target.getAttribute?.('data-path') ||
        target.closest?.('[data-file-path]')?.getAttribute?.('data-file-path') ||
        '';
      if (attrPath && attrPath.length <= 260) return attrPath.trim();
      const tag = String(target.tagName || '').toUpperCase();
      if (tag === 'CODE' || tag === 'A' || tag === 'SPAN') {
        const txt = String(target.textContent || '').trim();
        if (isRecognizedFilePathText(txt)) {
          return txt;
        }
      }
      return '';
    }

    function getConversationSelectionText() {
      try {
        const sel = win?.getSelection?.();
        const text = String(sel?.toString?.() || '').trim();
        if (text.length < 4 || text.length > 4000) return '';
        const anchor = sel?.anchorNode;
        const el = anchor?.nodeType === 1 ? anchor : anchor?.parentElement;
        if (!el || isOwnedMutationNode(el) || isEditableTarget(el)) return '';
        if (typeof el.closest === 'function' && !el.closest('[data-testid="conversation-view"]')) return '';
        return text;
      } catch {
        return '';
      }
    }

    function showSelectionPill(selectedText, clientX = 0, clientY = 0) {
      if (destroyed || !enabled || !doc?.body || !selectedText) {
        removeSelectionPill();
        return;
      }
      ensureStyle();
      removeSelectionPill();
      doc.querySelectorAll?.('[data-testid="ag-sag-sel-pill"]')?.forEach?.((n) => safeRemove(n));
      const pill = coexist?.markOwnedNoTranslate
        ? coexist.markOwnedNoTranslate(doc.createElement('div'))
        : doc.createElement('div');
      pill.className = 'ag-sag-sel-pill';
      pill.setAttribute('data-testid', 'ag-sag-sel-pill');
      if (pill.style) {
        const vw = Number(win?.innerWidth) || 1200;
        const vh = Number(win?.innerHeight) || 800;
        const hasOmni = Boolean(doc.querySelector?.('[data-testid="ag-sag-omni-pill"]'));
        if (clientX > 0) pill.style.left = `${Math.max(12, Math.min(vw - 240, Math.round(clientX)))}px`;
        if (clientY > 0) {
          const offsetY = hasOmni ? clientY + 14 : clientY - 36;
          pill.style.top = `${Math.max(12, Math.min(vh - 96, Math.round(offsetY)))}px`;
        }
      }

      const quoteBtn = doc.createElement('button');
      quoteBtn.type = 'button';
      quoteBtn.className = 'ag-sag-code-btn';
      quoteBtn.setAttribute('data-ag-sag-sel-act', 'quote');
      quoteBtn.textContent = t('plSelQuoteBtn', 'Quote');
      quoteBtn.addEventListener('click', (ev) => {
        ev?.preventDefault?.();
        ev?.stopPropagation?.();
        const quoted = `> ${selectedText.replace(/\r?\n/g, '\n> ')}\n\n`;
        insertIntoComposer(quoted, 'append');
        removeSelectionPill();
      });

      const tplBtn = doc.createElement('button');
      tplBtn.type = 'button';
      tplBtn.className = 'ag-sag-code-btn';
      tplBtn.setAttribute('data-ag-sag-sel-act', 'template');
      tplBtn.textContent = t('plSelTplBtn', 'Use Template');
      tplBtn.addEventListener('click', (ev) => {
        ev?.preventDefault?.();
        ev?.stopPropagation?.();
        removeSelectionPill();
        open({ selection: selectedText });
      });

      pill.appendChild(quoteBtn);
      pill.appendChild(tplBtn);
      safeAppend(doc.body, pill);
      selPillEl = pill;
    }

    function openContextMenu({ selection = '', filePath = '', allowQuickSlash = false, x = 0, y = 0 } = {}) {
      if (destroyed || !enabled || !doc?.body) return false;
      if (hasPrismContextMenu()) return false;
      if (!selection && !filePath && !allowQuickSlash) return false;
      ensureStyle();
      removeContextMenu();
      ctxMenuReturnFocus = doc.activeElement || null;
      const owner = ctxSrc.conversationOwner(doc, win, getScope());

      const menu = coexist?.markOwnedNoTranslate
        ? coexist.markOwnedNoTranslate(doc.createElement('div'))
        : doc.createElement('div');
      menu.className = 'ag-sag-ctx-menu';
      menu.setAttribute('data-testid', 'ag-sag-ctx-menu');
      menu.setAttribute('role', 'menu');
      const vw = Number(win?.innerWidth) || 0;
      const vh = Number(win?.innerHeight) || 0;
      const estW = 228;
      const estH = 220;
      const clampedX = vw > estW + 16 ? Math.min(Math.max(8, x), vw - estW - 8) : Math.max(8, x);
      const clampedY = vh > estH + 16 ? Math.min(Math.max(8, y), vh - estH - 8) : Math.max(8, y);
      if (menu.style) {
        menu.style.left = `${clampedX}px`;
        menu.style.top = `${clampedY}px`;
      }

      const addItem = (label, act, fn) => {
        const b = doc.createElement('button');
        b.type = 'button';
        b.className = 'ag-sag-ctx-item';
        b.setAttribute('role', 'menuitem');
        b.setAttribute('data-ag-sag-ctx-act', act);
        b.textContent = label;
        b.addEventListener('click', (ev) => {
          ev?.preventDefault?.();
          ev?.stopPropagation?.();
          removeContextMenu();
          if (ctxSrc.sameConversation(owner, ctxSrc.conversationOwner(doc, win, getScope()))) fn();
        });
        menu.appendChild(b);
      };

      const copyText = (txt) => {
        const onCopyFail = () => {
          showCtxToast(t('plCtxCopyFailed', 'Copy failed: clipboard unavailable'));
        };
        try {
          if (typeof options.onCopyText === 'function') {
            const res = options.onCopyText(txt);
            if (res === false) {
              onCopyFail();
            } else if (res && typeof res.then === 'function') {
              res.then((v) => {
                if (v === false) onCopyFail();
              }, onCopyFail);
            }
            return;
          }
          const writeFn = win?.navigator?.clipboard?.writeText;
          if (typeof writeFn !== 'function') {
            onCopyFail();
            return;
          }
          const p = writeFn.call(win.navigator.clipboard, txt);
          if (p && typeof p.then === 'function') {
            p.then(undefined, onCopyFail);
          }
        } catch {
          onCopyFail();
        }
      };

      if (selection) {
        addItem(t('plCtxCopySel', 'Copy selection'), 'copy-sel', () => copyText(selection));
        addItem(t('plCtxQuoteSel', 'Quote into composer'), 'quote-sel', () => {
          insertIntoComposer(`> ${selection.replace(/\r?\n/g, '\n> ')}\n\n`, 'append');
        });
        addItem(t('plCtxBtw', '/btw Ask quick side question'), 'btw-sel', () => {
          const brief = selection.replace(/\s+/g, ' ').trim().slice(0, 160);
          insertSlashSafely(`/btw ${brief} `);
        });
        addItem(t('plCtxPlan', '/plan Switch to planning mode'), 'plan-sel', () => {
          const brief = selection.replace(/\s+/g, ' ').trim().slice(0, 160);
          insertSlashSafely(`/plan ${brief} `);
        });
        addItem(t('plCtxUseTpl', 'Fill into Prompt Template…'), 'tpl-sel', () => {
          open({ selection });
        });
        addItem(t('plCtxCompactFocus', 'Fill /compact focusing on this'), 'compact-sel', () => {
          const brief = selection.replace(/\s+/g, ' ').trim().slice(0, 140);
          insertSlashSafely(`/compact Focus on: ${brief}`);
        });
      } else if (allowQuickSlash) {
        addItem(t('plCtxBtw', '/btw Ask quick side question'), 'btw-quick', () => {
          insertSlashSafely('/btw ');
        });
        addItem(t('plCtxPlan', '/plan Switch to planning mode'), 'plan-quick', () => {
          insertSlashSafely('/plan ');
        });
        addItem(t('plCtxOpenPalette', 'Open Prompt Library…'), 'open-palette', () => {
          open();
        });
      }
      if (filePath) {
        addItem(t('plCtxCopyPath', 'Copy file path'), 'copy-path', () => copyText(filePath));
        addItem(t('plCtxInsertAt', 'Insert @file reference'), 'insert-at', () => {
          const ref = formatAtFileRef(filePath);
          if (ref) insertIntoComposer(`${ref} `, 'append');
        });
      }

      safeAppend(doc.body, menu);
      ctxMenuEl = menu;
      const firstItem = menu.querySelector?.('.ag-sag-ctx-item');
      try { firstItem?.focus?.(); } catch {}
      return true;
    }

    function open(openOpts = {}) {
      if (destroyed || !enabled) return false;
      selectionContext = typeof openOpts?.selection === 'string' ? openOpts.selection.trim().slice(0, 1200) : '';
      if (!modalOpen) returnFocus = doc.activeElement;
      modalOwner = ctxSrc.conversationOwner(doc, win, getScope());
      modalOpen = true;
      activeVarItem = null;
      editorMode = false;
      editingSnippetId = null;
      pendingOverwriteConfirm = null;
      insertMode = 'append';
      selectedIndex = 0;
      removeSelectionPill();
      removeContextMenu();
      removeCtxToast();
      renderModal();
      void refreshNovTemplates();
      return true;
    }

    function getFocusableInModal() {
      if (!modalEl || typeof modalEl.querySelectorAll !== 'function') return [];
      const nodes = Array.from(modalEl.querySelectorAll('button, input, textarea, select, [tabindex]') || []);
      return nodes.filter((n) => !n.disabled && !n.hidden && n.getAttribute?.('tabindex') !== '-1');
    }

    function close() {
      const shouldRestore = Boolean(returnFocus?.isConnected && (!backdropEl || !doc?.activeElement || ctxSrc.ownsNode(backdropEl, doc.activeElement)));
      const focusTarget = returnFocus;
      modalOpen = false;
      modalOwner = null;
      activeVarItem = null;
      exitEditorCleanly();
      pendingOverwriteConfirm = null;
      selectionContext = '';
      if (shouldRestore) {
        if (typeof coexist?.restoreFocusSafely === 'function') coexist.restoreFocusSafely(doc, focusTarget);
        else { try { focusTarget.focus?.(); } catch {} }
      }
      if (backdropEl) backdropEl.hidden = true;
      returnFocus = null;
    }

    function toggle() {
      if (modalOpen) close();
      else open();
    }

    function onKeyDown(ev) {
      if (destroyed || !enabled || ev?.defaultPrevented || ev?.isComposing || ev?.keyCode === 229) return;
      const key = String(ev?.key || '');
      const code = String(ev?.code || '');
      const isPaletteChord =
        Boolean((ev?.ctrlKey || ev?.metaKey) && ev?.altKey && !ev?.shiftKey) &&
        (key.toLowerCase() === 'p' || code === 'KeyP');

      if (isPaletteChord) {
        ev.preventDefault?.();
        ev.stopPropagation?.();
        toggle();
        return;
      }

      if (!modalOpen) {
        if (ctxMenuEl && ctxMenuEl.isConnected !== false) {
          if (key === 'Escape') {
            ev.preventDefault?.();
            ev.stopPropagation?.();
            removeContextMenu({ restoreFocus: true });
            return;
          }
          if ((key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') && ctxSrc.ownsNode(ctxMenuEl, ev?.target)) {
            const items = Array.from(ctxMenuEl.querySelectorAll?.('.ag-sag-ctx-item') || []).filter((b) => !b.disabled);
            if (items.length > 0) {
              ev.preventDefault?.();
              ev.stopPropagation?.();
              const cur = items.indexOf(doc.activeElement);
              let next = 0;
              if (key === 'End') next = items.length - 1;
              else if (key === 'ArrowDown') next = cur >= 0 ? (cur + 1) % items.length : 0;
              else if (key === 'ArrowUp') next = cur >= 0 ? (cur - 1 + items.length) % items.length : items.length - 1;
              try { items[next]?.focus?.(); } catch {}
              return;
            }
          }
        }
        // Unfocused selection pill hides gently on Escape without blocking host Esc behavior
        if (key === 'Escape' && selPillEl && selPillEl.isConnected !== false) {
          removeSelectionPill();
        }
        return;
      }

      if (key === 'Escape') {
        ev.preventDefault?.();
        ev.stopPropagation?.();
        if (activeVarItem) {
          activeVarItem = null;
          renderModal();
          try { searchInputEl?.focus?.(); } catch {}
        } else if (editorMode) {
          if (isEditorDirty() && !confirmDiscardDirty) {
            confirmDiscardDirty = true;
            renderModal();
            return;
          }
          exitEditorCleanly(() => {
            renderModal();
            try { searchInputEl?.focus?.(); } catch {}
          });
        } else {
          close();
        }
        return;
      }

      if (key === 'Tab') {
        if (typeof coexist?.trapDialogTab === 'function') {
          coexist.trapDialogTab(doc, modalEl, ev);
        } else {
          const focusables = getFocusableInModal();
          if (focusables.length > 0) {
            const curIdx = focusables.indexOf(doc.activeElement);
            const nextIdx = ev?.shiftKey
              ? (curIdx <= 0 ? focusables.length - 1 : curIdx - 1)
              : (curIdx < 0 || curIdx >= focusables.length - 1 ? 0 : curIdx + 1);
            ev.preventDefault?.();
            ev.stopPropagation?.();
            try { focusables[nextIdx]?.focus?.(); } catch {}
          }
        }
        return;
      }

      if (activeVarItem || editorMode) return;

      const evtTarget = ev?.target;
      const inModal = !evtTarget || evtTarget === doc.body || evtTarget === doc.documentElement || ctxSrc.ownsNode(backdropEl, evtTarget);
      if (!inModal) return;

      const items = getFilteredItems();
      const host = modalEl?.querySelector?.('[data-testid="ag-sag-pl-list"]');
      if (key === 'ArrowDown' && items.length > 0) {
        ev.preventDefault?.();
        setSelectedIndex((selectedIndex + 1) % items.length, host);
      } else if (key === 'ArrowUp' && items.length > 0) {
        ev.preventDefault?.();
        setSelectedIndex((selectedIndex - 1 + items.length) % items.length, host);
      } else if ((key === 'Home' || key === 'End') && items.length > 0 && (!checkEditable(evtTarget) || ev?.ctrlKey || ev?.metaKey)) {
        ev.preventDefault?.();
        setSelectedIndex(key === 'Home' ? 0 : items.length - 1, host);
      } else if (key === 'Enter' && items.length > 0) {
        const allowEnterInsert =
          evtTarget === searchInputEl ||
          evtTarget === modalEl ||
          evtTarget === host ||
          evtTarget === backdropEl ||
          evtTarget === doc.body ||
          !evtTarget;
        if (allowEnterInsert) {
          ev.preventDefault?.();
          applySelectedItem(items[selectedIndex]);
        }
      }
    }

    const isOwnedMutationNode = (node) => Boolean(coexist?.isOwnedNode?.(node));

    function scheduleEnsureTrigger() {
      if (observerTimer || destroyed || !enabled) return;
      observerTimer = setTimeout(() => {
        observerTimer = null;
        if (destroyed || !enabled) return;
        if (coexist?.isWindowHibernated?.(doc, win, false)) return;
        ensureTrigger();
      }, 180);
      observerTimer?.unref?.();
    }

    function attachListeners() {
      if (!doc || keydownOff) return;
      doc.addEventListener?.('keydown', onKeyDown, true);
      keydownOff = () => doc.removeEventListener?.('keydown', onKeyDown, true);

      const onInputTrigger = (ev) => {
        if (destroyed || !enabled || modalOpen) return;
        if (ev?.isComposing || ev?.inputType === 'insertCompositionText') return;
        if (lastCompositionEndAt > 0 && Date.now() - lastCompositionEndAt < 180) return;
        const target = ev?.target;
        if (!target || !checkEditable(target) || isOwnedMutationNode(target) || coexist?.isComposing?.(target)) return;
        const ed = ctxSrc?.findComposerEditor ? ctxSrc.findComposerEditor(doc, getScope()) : null;
        if (ed && target !== ed && !ed.contains?.(target)) return;
        const val = String(ctxSrc?.readComposerDraft ? ctxSrc.readComposerDraft(doc, getScope()) : target.value || '').trim();
        if (val === '//') {
          const activeEd = ed || target;
          if (!writeComposerSafe(activeEd, '', true)) {
            if (/^(TEXTAREA|INPUT)$/.test(String(activeEd?.tagName || '').toUpperCase())) {
              activeEd.value = '';
              try {
                activeEd.dispatchEvent?.(new (win?.Event || Event)('input', { bubbles: true }));
              } catch {}
            }
          }
          open();
        }
      };

      const onMouseUp = (ev) => {
        if (destroyed || !enabled || modalOpen) return;
        if (isOwnedMutationNode(ev?.target)) return;
        removeContextMenu();
        const selText = getConversationSelectionText();
        if (selText) {
          showSelectionPill(selText, Number(ev?.clientX) || 0, Number(ev?.clientY) || 0);
        } else {
          removeSelectionPill();
        }
      };

      const onDocClick = (ev) => {
        if (ctxMenuEl && !isOwnedMutationNode(ev?.target)) removeContextMenu();
        if (selPillEl && !isOwnedMutationNode(ev?.target)) {
          if (!getConversationSelectionText()) removeSelectionPill();
        }
      };

      const onContextMenu = (ev) => {
        if (destroyed || !enabled || !ev) return;
        if (hasPrismContextMenu()) return;
        // Shift+Right-Click or right-clicking while menu is already open yields cleanly to native menu
        if (ev.shiftKey || ctxMenuEl) {
          removeContextMenu();
          return;
        }
        const target = ev.target;
        if (!target || isOwnedMutationNode(target) || isEditableTarget(target)) return;
        if (typeof target.closest === 'function' && !target.closest('[data-testid="conversation-view"]')) return;
        const filePath = extractPathFromTarget(target);
        if (
          !filePath &&
          typeof target.closest === 'function' &&
          target.closest('a[href], button, [role="button"], img, video, audio, canvas, iframe, [role="dialog"], [role="menu"]')
        ) {
          return;
        }
        const selText = getConversationSelectionText();
        if (openContextMenu({ selection: selText, filePath, allowQuickSlash: true, x: Number(ev.clientX) || 0, y: Number(ev.clientY) || 0 })) {
          ev.preventDefault?.();
          ev.stopPropagation?.();
        }
      };

      const addDocL = (evName, fn, cap = false) => {
        doc.addEventListener?.(evName, fn, cap);
        extraListenersOff.push(() => doc.removeEventListener?.(evName, fn, cap));
      };
      addDocL('compositionend', () => { lastCompositionEndAt = Date.now(); }, true);
      addDocL('input', onInputTrigger, true);
      addDocL('mouseup', onMouseUp, false);
      addDocL('click', onDocClick, true);
      addDocL('contextmenu', onContextMenu, false);
      if (ctxSrc?.findPaneRootForNode) {
        const onPaneFocus = (ev) => {
          if (destroyed || !enabled || !ev?.target || isOwnedMutationNode(ev.target)) return;
          const pane = ctxSrc.findPaneRootForNode(ev.target, doc);
          if (pane && pane !== activePaneEl) {
            activePaneEl = pane;
            ensureTrigger();
          }
        };
        addDocL('pointerdown', onPaneFocus, true);
        addDocL('focusin', onPaneFocus, true);
      }

      if (options.autoObserve !== false && doc.body) {
        const bus = coexist?.getDomMutationBus?.(doc, win);
        if (bus && typeof bus.subscribe === 'function') {
          try {
            domBusUnsub = bus.subscribe(
              'prompt-library',
              (_records, meta) => {
                if (!enabled || destroyed) return;
                if (!meta?.woken && coexist?.isWindowHibernated?.(doc, win, false)) return;
                scheduleEnsureTrigger();
              },
              { wakeOnResume: true }
            );
          } catch {
            domBusUnsub = null;
          }
        }
        if (!domBusUnsub && typeof win?.MutationObserver === 'function') {
          domObserver = new win.MutationObserver((records) => {
            if (!enabled || destroyed) return;
            if (coexist?.isWindowHibernated?.(doc, win, false)) return;
            if (typeof coexist?.isMutationOwnedOnly === 'function') {
              if (coexist.isMutationOwnedOnly(records)) return;
            } else if (Array.isArray(records) && records.length > 0) {
              const hasExternal = records.some((rec) => {
                if (!isOwnedMutationNode(rec?.target)) {
                  const added = Array.from(rec?.addedNodes || []);
                  const removed = Array.from(rec?.removedNodes || []);
                  const allOwned =
                    (added.length > 0 || removed.length > 0) &&
                    added.every(isOwnedMutationNode) &&
                    removed.every(isOwnedMutationNode);
                  return !allOwned;
                }
                return false;
              });
              if (!hasExternal) return;
            }
            scheduleEnsureTrigger();
          });
          try {
            domObserver.observe(doc.body, { childList: true, subtree: true });
          } catch {}
        }
      }
    }

    function detachListeners() {
      if (observerTimer) {
        clearTimeout(observerTimer);
        observerTimer = null;
      }
      if (keydownOff) {
        try { keydownOff(); } catch {}
        keydownOff = null;
      }
      while (extraListenersOff.length) {
        try { extraListenersOff.pop()(); } catch {}
      }
      removeSelectionPill();
      removeContextMenu();
      removeCtxToast();
      if (domBusUnsub) {
        try { domBusUnsub(); } catch {}
        domBusUnsub = null;
      }
      if (domObserver) {
        try { domObserver.disconnect(); } catch {}
        domObserver = null;
      }
    }

    function setEnabled(next) {
      if (destroyed) return;
      const val = Boolean(next);
      if (val === enabled) {
        if (enabled) ensureTrigger();
        return;
      }
      enabled = val;
      if (enabled) {
        attachListeners();
        ensureTrigger();
      } else {
        close();
        detachListeners();
        removeTrigger();
        removeModalShell();
      }
      notifyChanged();
    }

    function sync() {
      if (destroyed) return;
      if (enabled) {
        ensureTrigger();
        if (modalOpen) renderModal();
      } else {
        removeTrigger();
      }
    }

    function getDebugState() {
      return {
        enabled,
        destroyed,
        modalOpen,
        triggerMounted: Boolean(triggerBtn && triggerBtn.isConnected !== false),
        userSnippetCount: userSnippets.length,
        builtinCount: BUILTIN_TEMPLATES.length,
        slashCount: BUILTIN_SLASH_ITEMS.length,
        novTemplateCount: novTemplates.length,
        activeFilter,
        insertMode,
      };
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      enabled = false;
      close();
      removeCtxToast();
      detachListeners();
      removeTrigger();
      removeModalShell();
      coexist?.releaseCoreStyle?.(styleState);
      activePaneEl = null;
    }

    if (enabled) {
      attachListeners();
      ensureTrigger();
    }

    return {
      open,
      close,
      toggle,
      sync,
      setEnabled,
      getSnippets: () => userSnippets.map((s) => ({ ...s })),
      saveSnippet,
      deleteSnippet,
      exportSnippetsJson,
      importSnippetsJson,
      setNovTemplates,
      refreshNovTemplates,
      insertIntoComposer,
      openContextMenu,
      getDebugState,
      destroy,
    };
  }

  return {
    STORAGE_KEY,
    TRIGGER_TESTID,
    BACKDROP_TESTID,
    MODAL_TESTID,
    MAX_SNIPPETS,
    MAX_IMPORT_BYTES,
    BUILTIN_SLASH_ITEMS,
    BUILTIN_TEMPLATES,
    extractVariables,
    renderTemplate,
    sanitizeSnippet,
    sanitizeImportedSnippets,
    sanitizeNovTemplates,
    createPromptLibraryController,
  };
});
