// agy-Sag — Reading Navigation & Long Code Block Folding (UMD, zero runtime deps)
// Opt-in reading ergonomics for long Antigravity conversations:
//   1) Automatic folding for >= N-line code blocks (<pre>) with sticky header bar (lines badge, expand/collapse, copy)
//   2) Alt+ArrowUp / Alt+ArrowDown turn-to-turn keyboard navigation (never hijacks editable inputs)
//   3) Floating mini turn rail with bookmark star indicators (auto-yields to Obsidian Prism outline rail)
//   4) Zero innerHTML, non-destructive DOM attributes, zero-loop debounced MutationObserver, 100% lossless destroy()
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSagReadingNav = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function (globalRoot) {
  'use strict';

  const RAIL_TESTID = 'ag-sag-rnav-rail';
  const OUTLINE_TESTID = 'ag-sag-rnav-outline';
  const MERMAID_MODAL_TESTID = 'ag-sag-mermaid-modal';
  const OMNI_PILL_TESTID = 'ag-sag-omni-pill';
  const CODE_BAR_ATTR = 'data-ag-sag-code-bar';
  const CODE_FOLDED_ATTR = 'data-ag-sag-code-folded';
  const CODE_ENHANCED_ATTR = 'data-ag-sag-code-enhanced';
  const CODE_WRAP_ATTR = 'data-ag-sag-code-wrap';
  const MERMAID_BTN_ATTR = 'data-ag-sag-mermaid-zoom';
  const DEFAULT_COLLAPSE_LINES = 40;
  const MIN_COLLAPSE_LINES = 20;
  const MAX_COLLAPSE_LINES = 200;

  const TRAILING_PUNCT_RE = /[.,;:!?'"`)\]}>。，；：！？》】）]+$/;
  const URL_RE = /\bhttps?:\/\/[^\s<>'"`()[\]{}]+/gi;
  const PATH_RE =
    /(?:^|[\s([{"'：:，,（【「])((?:~\/|\.\.?\/)[A-Za-z0-9._@+\-\/\\~]+|[A-Za-z]:\\[^\s<>'"`|?*()[\]{}]+|\/[A-Za-z0-9._@+\-]+\/[A-Za-z0-9._@+\-\/~]*)/g;

  function trimMatchedToken(raw) {
    return String(raw || '').replace(TRAILING_PUNCT_RE, '').trim();
  }

  function extractPlainLinksAndPaths(text) {
    const src = String(text || '');
    if (!src.trim()) return [];
    const found = [];
    const seen = new Set();
    let masked = src;

    URL_RE.lastIndex = 0;
    let m;
    while ((m = URL_RE.exec(src)) !== null && found.length < 8) {
      const raw = m[0];
      const val = trimMatchedToken(raw);
      if (!val || !/^https?:\/\/[^\s/]+/i.test(val)) continue;
      if (!seen.has(val)) {
        seen.add(val);
        found.push({ type: 'url', value: val, raw, index: m.index });
      }
      masked = masked.slice(0, m.index) + ' '.repeat(raw.length) + masked.slice(m.index + raw.length);
    }

    PATH_RE.lastIndex = 0;
    while ((m = PATH_RE.exec(masked)) !== null && found.length < 8) {
      const candidate = m[1];
      const val = trimMatchedToken(candidate);
      if (!val || val.length < 3 || val === '//' || val.startsWith('//')) continue;
      if (!seen.has(val)) {
        seen.add(val);
        found.push({ type: 'path', value: val, raw: candidate, index: m.index });
      }
    }

    found.sort((a, b) => a.index - b.index);
    return found.slice(0, 8).map(({ type, value, raw }) => ({ type, value, raw }));
  }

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

  function clampCollapseLines(raw) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return DEFAULT_COLLAPSE_LINES;
    return Math.max(MIN_COLLAPSE_LINES, Math.min(MAX_COLLAPSE_LINES, Math.round(n)));
  }

  function countCodeLines(text) {
    const src = String(text || '');
    if (!src.trim()) return 0;
    const trimmedEnd = src.replace(/\r?\n+$/, '');
    if (!trimmedEnd) return 0;
    return trimmedEnd.split(/\r?\n/).length;
  }

  function createReadingNavController(options = {}) {
    const win = options.win || globalRoot;
    const doc = options.doc || win?.document || null;
    const coexist = options.coexist || resolveDep('__agSgCoexist', './coexist.js');
    const isOwnedNode = (node) => Boolean(coexist?.isOwnedNode?.(node));
    const ctxSrc = options.contextSource || resolveDep('__agSgContextSource', './context-source.js');
    const i18n = options.i18n || resolveDep('__agSgI18n', './i18n.js');
    const styles = options.styles || resolveDep('__agSgStyles', './styles.js');

    let enabled = Boolean(options.enabled);
    let destroyed = false;
    let collapseLines = clampCollapseLines(options.collapseLines ?? DEFAULT_COLLAPSE_LINES);
    let currentTurnIndex = -1;
    let railYielded = false;
    let foldedCount = 0;
    let enhancedCount = 0;

    let railEl = null;
    let paddedConvEl = null;
    let paddedConvMode = '';
    let convResizeObserver = null;
    let observedTargets = [];
    let dormantObserving = false;
    let inConvResize = false;
    let outlineEl = null;
    let outlineOpen = false;
    let outlineQuery = '';
    let outlineStarOnly = false;
    let mermaidModalEl = null;
    let mermaidZoomScale = 1;
    let mermaidPanX = 0;
    let mermaidPanY = 0;
    let omniPillEl = null;
    let allFoldedToggleState = true;
    const styleState = { releaseStyle: null, createdStyleEl: null };
    let outlineReturnFocus = null;
    let outlineReturnAct = '';
    let mermaidReturnFocus = null;
    let mermaidApplyScale = null;
    let outlineSelectedRowIdx = 0;
    let keydownOff = null;
    let paneTrackOff = null;
    let omniOff = null;
    let resizeOff = null;
    let domObserver = null;
    let domBusUnsub = null;
    let observerTimer = null;
    let pulseTimer = null;
    let pulsedEl = null;
    let activePaneEl = null;

    const userToggleState = new WeakMap(); // preEl -> boolean (true = expanded by user, false = folded by user)
    const preLineCache = new WeakMap(); // preEl -> { len, lines }
    const enhancedPres = new Set(); // track pre elements for lossless teardown
    const codeBars = new WeakMap(); // preEl -> barEl
    const mermaidBtns = new Map(); // svgEl -> btnEl
    const originalDetailsOpen = new WeakMap(); // detailsEl -> original boolean open state
    const modifiedDetails = new Set(); // track modified host <details> for lossless restore
    let lastRailSig = '';
    let lastRailConv = null;

    const markOwned = (n) => (coexist?.markOwnedNoTranslate ? coexist.markOwnedNoTranslate(n) : (n?.setAttribute?.('data-ag-sag-owned', '1'), n));
    const safeInsert = (p, n, r) => (coexist?.safeInsertBefore ? coexist.safeInsertBefore(p, n, r) : Boolean(p && n && (p.insertBefore(n, r?.parentNode === p ? r : null), 1)));
    const safeRemove = (n) => (coexist?.safeRemoveNode ? coexist.safeRemoveNode(n) : Boolean(n && (n.remove ? n.remove() : n.parentNode?.removeChild?.(n), 1)));
    const mk = (tag, cls, txt, attrs, owned) => {
      if (coexist?.el) return coexist.el(doc, tag, cls, txt, attrs, owned);
      const n = doc.createElement(tag || 'div');
      if (owned !== false) markOwned(n);
      if (cls) n.className = cls;
      if (txt != null && txt !== '') n.textContent = String(txt);
      if (attrs) for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'disabled' || k === 'hidden') n[k] = true;
        else if (k === 'title' || k === 'value' || k === 'type' || k === 'placeholder') n[k] = String(v);
        n.setAttribute?.(k, v === true ? '' : String(v));
      }
      if (Array.isArray(owned)) for (let i = 0; i < owned.length; i += 1) if (owned[i]) n.appendChild(owned[i]);
      return n;
    };
    const mkBtn = (cls, txt, attrs, fn, stop) => {
      if (coexist?.btn) return coexist.btn(doc, cls, txt, attrs, fn, stop);
      const n = mk('button', cls, txt, attrs, true);
      if (!attrs || attrs.type === undefined) n.type = 'button';
      if (typeof fn === 'function') n.addEventListener?.('click', (ev) => { if (stop) { ev?.preventDefault?.(); ev?.stopPropagation?.(); } return fn(ev); });
      return n;
    };

    const pruneDetachedDetails = () => {
      for (const det of Array.from(modifiedDetails)) {
        if (!det || det.isConnected === false) {
          originalDetailsOpen.delete(det);
          modifiedDetails.delete(det);
        }
      }
    };

    function extractCodeCopyText(pre) {
      const srcEl = pre?.querySelector?.('code') || pre;
      if (!srcEl) return '';
      if (typeof srcEl.innerText === 'string' && srcEl.innerText.length > 0) return srcEl.innerText;
      return String(srcEl.textContent || '');
    }

    const isStreamingNow = () => {
      if (typeof options.isStreaming === 'function') {
        try {
          return Boolean(options.isStreaming());
        } catch {}
      }
      return Boolean(ctxSrc?.isTurnStreaming?.(doc, getScope()));
    };

    const getLang = () =>
      typeof options.getLang === 'function'
        ? (i18n?.normalizeLang ? i18n.normalizeLang(options.getLang()) : String(options.getLang() || 'en'))
        : (i18n?.detectLang ? i18n.detectLang(doc, win) : 'en');
    const t = (key, fallback = '') => {
      const sag = typeof i18n?.getSagStrings === 'function' ? i18n.getSagStrings(getLang()) : null;
      return sag?.[key] ?? fallback;
    };
    const getScope = () => (ctxSrc?.resolveActivePaneScope ? ctxSrc.resolveActivePaneScope(doc, activePaneEl) : doc);

    const checkEditable = (el) => Boolean(coexist?.isEditableEl?.(el));

    const ensureStyle = () => coexist?.ensureCoreStyle?.(doc, styles, styleState);

    function isConvHidden(conv, knownRect = undefined) {
      if (!conv || conv.isConnected === false) return true;
      const csFn = win?.getComputedStyle || doc?.defaultView?.getComputedStyle;
      for (let cur = conv, d = 0; cur && d < 6; cur = cur.parentElement, d += 1) {
        if (cur.hidden || cur.getAttribute?.('aria-hidden') === 'true') return true;
        if (cur.style?.display === 'none' || cur.style?.visibility === 'hidden') return true;
        try {
          const cs = typeof csFn === 'function' ? csFn(cur) : null;
          if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return true;
        } catch {}
      }
      const r = knownRect === undefined ? (typeof conv.getBoundingClientRect === 'function' ? conv.getBoundingClientRect() : null) : knownRect;
      return Boolean(r && (Number(r.width) <= 0 || Number(r.height) <= 0));
    }

    function getAllMainConvs() {
      if (!doc || typeof doc.querySelectorAll !== 'function') return [];
      return Array.from(doc.querySelectorAll('[data-testid="conversation-view"]') || []).filter(
        (c) => c && c.isConnected !== false && !ctxSrc?.isSidebarOrAuxiliaryNode?.(c)
      );
    }

    function getConversationContainer() {
      if (!doc) return null;
      const scope = getScope();
      let primary =
        scope && scope !== doc
          ? scope.getAttribute?.('data-testid') === 'conversation-view'
            ? scope
            : scope.querySelector?.('[data-testid="conversation-view"]') || null
          : null;
      if (!primary) {
        primary =
          (ctxSrc?.resolveActiveConversationView ? ctxSrc.resolveActiveConversationView(doc, scope) : null) ||
          scope?.querySelector?.('[data-testid="conversation-view"]') ||
          doc.querySelector?.('[data-testid="conversation-view"]') ||
          null;
      }
      if (primary && !isConvHidden(primary)) return primary;

      const allConvs = getAllMainConvs();
      for (let i = 0; i < allConvs.length; i += 1) {
        const c = allConvs[i];
        if (c === primary || isConvHidden(c)) continue;
        const nextPane = ctxSrc?.findPaneRootForNode?.(c, doc) || c;
        if (nextPane && nextPane !== activePaneEl) activePaneEl = nextPane;
        return c;
      }
      return primary;
    }

    function getUserTurnElements() {
      const conv = getConversationContainer();
      if (!conv || typeof conv.querySelectorAll !== 'function') return [];
      return Array.from(conv.querySelectorAll('[data-testid="user-message-bubble"]') || []);
    }

    const PRISM_NAV_SELECTOR = '.ag-cs-nav-outline-trigger, .ag-cs-nav-rail, .ag-cs-nav-outline-popover, [data-ag-prism-nav-rail="1"]';

    function isVisiblePrismNavNode(el) {
      if (!el || el.isConnected === false) return false;
      if (el.hidden || el.getAttribute?.('aria-hidden') === 'true') return false;
      return true;
    }

    function hasPrismNavConflict() {
      if (!doc || typeof doc.querySelectorAll !== 'function') return false;
      const scope = getScope();
      const conv = getConversationContainer();
      const activePaneRoot =
        (scope && scope !== doc ? scope : null) ||
        (ctxSrc?.findPaneRootForNode ? ctxSrc.findPaneRootForNode(conv, doc) : null) ||
        conv;

      const nodes = Array.from(doc.querySelectorAll(PRISM_NAV_SELECTOR) || []);
      for (const el of nodes) {
        if (!el || el.isConnected === false) continue;
        // Latest Obsidian Prism creates a hidden popover placeholder until opened;
        // only treat it as active nav conflict if visible or alongside a trigger/rail.
        if (el.classList?.contains?.('ag-cs-nav-outline-popover') && !isVisiblePrismNavNode(el)) {
          continue;
        }
        if (!activePaneRoot) return true;
        if (activePaneRoot === el || activePaneRoot.contains?.(el)) return true;
        const ownerConv = el.closest?.('[data-testid="conversation-view"]');
        if (ownerConv && conv && ownerConv !== conv) continue;
        if (ctxSrc?.findPaneRootForNode) {
          const ownerPane = ctxSrc.findPaneRootForNode(el, doc);
          if (ownerPane && ownerPane !== activePaneRoot) continue;
        }
        return true;
      }
      return false;
    }

    function syncPrismYieldState() {
      if (hasPrismNavConflict()) {
        railYielded = true;
        removeRail();
        return true;
      }
      railYielded = false;
      return false;
    }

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

    function getScrollBehavior() {
      try {
        if (win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return 'auto';
      } catch {}
      return 'smooth';
    }

    function jumpToTurn(index) {
      if (destroyed || !enabled) return false;
      const turns = getUserTurnElements();
      if (!turns.length) return false;
      const clamped = Math.max(0, Math.min(turns.length - 1, Number(index)));
      const target = turns[clamped];
      if (!target) return false;

      currentTurnIndex = clamped;
      clearPulse();
      try { options.onNavigateScroll?.(); } catch {}
      try {
        target.scrollIntoView?.({ behavior: getScrollBehavior(), block: 'center' });
      } catch {}
      try {
        target.setAttribute?.('data-ag-sg-pulse', '1');
        pulsedEl = target;
        pulseTimer = setTimeout(() => {
          clearPulse();
        }, 1400);
        pulseTimer?.unref?.();
      } catch {}
      renderRail();
      if (typeof options.onNavigateTurn === 'function') {
        try {
          options.onNavigateTurn({ index: clamped, total: turns.length, element: target });
        } catch {}
      }
      return true;
    }

    function jumpRelative(delta) {
      if (syncPrismYieldState()) return false;
      const turns = getUserTurnElements();
      if (!turns.length) return false;
      let nextIdx;
      if (currentTurnIndex < 0 || currentTurnIndex >= turns.length) {
        nextIdx = delta < 0 ? turns.length - 1 : 0;
      } else {
        nextIdx = Math.max(0, Math.min(turns.length - 1, currentTurnIndex + delta));
      }
      return jumpToTurn(nextIdx);
    }

    function copyCodeText(text, btn) {
      const str = String(text || '');
      const show = (ok) => {
        if (!btn || destroyed || btn.isConnected === false) return;
        btn._agCopying = true;
        btn.textContent = ok ? t('rnavCopiedBtn', 'Copied ✓') : t('rnavCopyFailedBtn', 'Copy failed');
        const tm = setTimeout(() => {
          btn._agCopying = false;
          if (!destroyed && btn.isConnected !== false) {
            const label = t('rnavCopyBtn', 'Copy');
            btn.textContent = label;
            btn.title = label;
            btn.setAttribute?.('aria-label', label);
          }
        }, 1200);
        tm?.unref?.();
      };
      const done = (r) => (r && typeof r.then === 'function' ? r.then((v) => show(v !== false), () => show(false)) : show(r !== false));
      try {
        if (typeof options.onCopyCode === 'function') return void done(options.onCopyCode(str));
        const wf = win?.navigator?.clipboard?.writeText;
        if (typeof wf !== 'function') return void show(false);
        done(wf.call(win.navigator.clipboard, str));
      } catch {
        show(false);
      }
    }

    function applyPreFoldVisual(pre, bar, isFolded, lineCount) {
      if (isFolded) {
        if (pre.getAttribute?.(CODE_FOLDED_ATTR) !== '1') pre.setAttribute?.(CODE_FOLDED_ATTR, '1');
      } else {
        if (pre.hasAttribute?.(CODE_FOLDED_ATTR)) pre.removeAttribute?.(CODE_FOLDED_ATTR);
      }
      if (bar) {
        const meta = bar.querySelector?.('[data-ag-sag-code-meta]');
        const metaTxt = i18n?.formatTemplate
          ? i18n.formatTemplate(t('rnavLinesBadge', '{n} lines'), { n: lineCount })
          : `${lineCount} lines`;
        if (meta && meta.textContent !== metaTxt) meta.textContent = metaTxt;

        const toggleBtn = bar.querySelector?.('[data-ag-sag-code-toggle]');
        if (toggleBtn) {
          const lbl = isFolded ? t('rnavExpandBtn', 'Expand') : t('rnavCollapseBtn', 'Collapse');
          if (toggleBtn.textContent !== lbl) toggleBtn.textContent = lbl;
          toggleBtn.title = lbl;
          toggleBtn.setAttribute?.('aria-label', lbl);
          toggleBtn.setAttribute?.('aria-expanded', String(!isFolded));
        }

        const wrapBtn = bar.querySelector?.('[data-ag-sag-code-wrap-btn]');
        if (wrapBtn) {
          const wrapLbl = t('rnavWrapBtn', 'Wrap');
          if (wrapBtn.textContent !== wrapLbl) wrapBtn.textContent = wrapLbl;
          wrapBtn.title = wrapLbl;
          wrapBtn.setAttribute?.('aria-label', wrapLbl);
        }

        const copyBtn = bar.querySelector?.('[data-ag-sag-code-copy]');
        if (copyBtn && !copyBtn._agCopying) {
          const copyLbl = t('rnavCopyBtn', 'Copy');
          if (copyBtn.textContent !== copyLbl) copyBtn.textContent = copyLbl;
          copyBtn.title = copyLbl;
          copyBtn.setAttribute?.('aria-label', copyLbl);
        }
      }
    }

    function cleanupEnhancedPre(pre) {
      if (!pre) return;
      safeRemove(codeBars.get(pre));
      codeBars.delete(pre);
      preLineCache.delete(pre);
      try { pre.removeAttribute?.(CODE_FOLDED_ATTR); } catch {}
      try { pre.removeAttribute?.(CODE_ENHANCED_ATTR); } catch {}
      try { pre.removeAttribute?.(CODE_WRAP_ATTR); } catch {}
      enhancedPres.delete(pre);
    }

    function cleanupEnhancedCodeBlocks() {
      for (const pre of Array.from(enhancedPres)) {
        cleanupEnhancedPre(pre);
      }
      if (doc && typeof doc.querySelectorAll === 'function') {
        try {
          doc.querySelectorAll(`[${CODE_BAR_ATTR}="1"]`).forEach((n) => safeRemove(n));
          doc.querySelectorAll(`[${CODE_FOLDED_ATTR}]`).forEach((n) => n.removeAttribute?.(CODE_FOLDED_ATTR));
          doc.querySelectorAll(`[${CODE_ENHANCED_ATTR}]`).forEach((n) => n.removeAttribute?.(CODE_ENHANCED_ATTR));
          doc.querySelectorAll(`[${CODE_WRAP_ATTR}]`).forEach((n) => n.removeAttribute?.(CODE_WRAP_ATTR));
        } catch {}
      }
      foldedCount = 0;
      enhancedCount = 0;
    }

    function collectTargetContainers() {
      const out = [];
      const conv = getConversationContainer();
      if (conv) out.push({ el: conv, isConv: true });
      const scope = getScope();
      const sel = '[data-testid="artifact-view"], [data-testid="auxiliary-pane"], [data-testid="terminal-panel"]';
      const auxNodes =
        scope?.querySelectorAll?.(sel) ||
        doc?.querySelectorAll?.(sel) ||
        [];
      for (const node of auxNodes) {
        if (node && !out.some((x) => x.el === node)) out.push({ el: node, isConv: false });
      }
      return out;
    }

    function collectScrollableAncestors(el) {
      const list = [];
      let cur = el?.parentElement || null;
      while (cur && cur !== doc?.documentElement) {
        if (typeof cur.scrollTop === 'number') {
          const sh = Number(cur.scrollHeight) || 0;
          const ch = Number(cur.clientHeight) || 0;
          if (sh > ch + 1 || cur.scrollTop > 0) list.push(cur);
        }
        cur = cur.parentElement;
      }
      const primary = ctxSrc?.findConversationScrollViewport?.(doc, getScope());
      if (primary && typeof primary.scrollTop === 'number' && !list.includes(primary)) list.unshift(primary);
      return list;
    }

    function togglePreWithScrollCompensation(pre, bar) {
      const currentlyFolded = pre.getAttribute?.(CODE_FOLDED_ATTR) === '1';
      const nextFolded = !currentlyFolded;
      const vps = nextFolded ? collectScrollableAncestors(pre) : [];
      const prevH = Number(pre.offsetHeight) || 0;
      const prevTop = typeof pre.getBoundingClientRect === 'function' ? pre.getBoundingClientRect()?.top ?? 0 : 0;

      userToggleState.set(pre, currentlyFolded); // true means user expanded
      applyPreFoldVisual(pre, bar, nextFolded, countCodeLines(pre.textContent || ''));
      recountFolded();

      // Anchor scrollTop compensation across nested scroll containers when folding a tall block scrolled above viewport
      if (nextFolded && prevTop < 0 && vps.length > 0 && prevH > 0) {
        const measuredAfter = Number(pre.offsetHeight) || 0;
        const afterH = measuredAfter > 0 && measuredAfter < prevH ? measuredAfter : Math.min(prevH, 220);
        let rem = Math.max(0, prevH - afterH);
        for (const vp of vps) {
          if (rem <= 0) break;
          const beforeTop = Number(vp.scrollTop) || 0;
          if (beforeTop <= 0) continue;
          const take = Math.min(beforeTop, rem);
          try {
            vp.scrollTop = beforeTop - take;
            rem -= take;
          } catch {}
        }
      }
    }

    function scanCodeBlocks() {
      if (destroyed || !enabled) return { enhanced: 0, folded: 0 };
      const containers = collectTargetContainers();
      if (!containers.length) {
        cleanupEnhancedCodeBlocks();
        return { enhanced: 0, folded: 0 };
      }
      ensureStyle();
      pruneDetachedDetails();

      const streaming = isStreamingNow();
      let curEnhanced = 0;
      let curFolded = 0;
      const seenPres = new Set();

      for (const { el: rootEl, isConv } of containers) {
        const pres = Array.from(rootEl.querySelectorAll?.('pre') || []);
        const lastIdx = pres.length - 1;
        for (let idx = 0; idx < pres.length; idx += 1) {
          const pre = pres[idx];
          if (!pre || seenPres.has(pre) || isOwnedNode(pre)) continue;
          if (!isConv && pre.closest?.('[role="textbox"], [data-lexical-editor="true"]')) continue;
          seenPres.add(pre);
          const isStreamingTail = streaming && isConv && idx === lastIdx;
          // Streaming guard: never interrupt the active tail code block while assistant is still generating
          if (isStreamingTail && !enhancedPres.has(pre)) continue;

          const rawText = String(pre.textContent || '');
          const textLen = rawText.length;
          let lines;
          const cached = !isStreamingTail && enhancedPres.has(pre) ? preLineCache.get(pre) : null;
          if (cached && cached.len === textLen && cached.text === rawText) {
            lines = cached.lines;
          } else {
            lines = countCodeLines(rawText);
            if (!isStreamingTail) preLineCache.set(pre, { len: textLen, text: rawText, lines });
          }

          if (lines < collapseLines) {
            if (enhancedPres.has(pre)) {
              cleanupEnhancedPre(pre);
            }
            continue;
          }

          curEnhanced += 1;
          let bar = codeBars.get(pre) || null;
          if (!bar || bar.isConnected === false) {
            bar = mk('div', 'ag-sag-code-bar', undefined, { [CODE_BAR_ATTR]: '1' }, true);
            const meta = mk('span', 'ag-sag-code-meta', undefined, { 'data-ag-sag-code-meta': '1' });
            const acts = mk('div', 'ag-sag-code-acts');
            const toggleBtn = mkBtn('ag-sag-code-btn', undefined, { 'data-ag-sag-code-toggle': '1' }, () => togglePreWithScrollCompensation(pre, bar), true);
            const wrapBtn = mkBtn('ag-sag-code-btn', t('rnavWrapBtn', 'Wrap'), { 'data-ag-sag-code-wrap-btn': '1', 'aria-pressed': 'false' }, () => {
              const w = pre.getAttribute?.(CODE_WRAP_ATTR) === '1';
              w ? pre.removeAttribute?.(CODE_WRAP_ATTR) : pre.setAttribute?.(CODE_WRAP_ATTR, '1');
              wrapBtn.setAttribute('aria-pressed', String(!w));
            }, true);
            const copyBtn = mkBtn('ag-sag-code-btn', t('rnavCopyBtn', 'Copy'), { 'data-ag-sag-code-copy': '1' }, () => copyCodeText(extractCodeCopyText(pre), copyBtn), true);
            acts.appendChild(toggleBtn);
            acts.appendChild(wrapBtn);
            acts.appendChild(copyBtn);
            bar.appendChild(meta);
            bar.appendChild(acts);
            if (pre.parentElement) safeInsert(pre.parentElement, bar, pre);
            codeBars.set(pre, bar);
            enhancedPres.add(pre);
            pre.setAttribute?.(CODE_ENHANCED_ATTR, '1');
          } else if (pre.parentElement && bar.parentElement !== pre.parentElement) {
            safeInsert(pre.parentElement, bar, pre);
          }

          const userExpanded = userToggleState.has(pre) ? Boolean(userToggleState.get(pre)) : false;
          const shouldFold = !userExpanded;
          if (shouldFold) curFolded += 1;
          applyPreFoldVisual(pre, bar, shouldFold, lines);
        }
      }

      // Clean any tracked <pre> that exited target containers (detached or moved outside chat view)
      for (const pre of Array.from(enhancedPres)) {
        if (!seenPres.has(pre)) {
          cleanupEnhancedPre(pre);
        }
      }

      enhancedCount = curEnhanced;
      foldedCount = curFolded;
      return { enhanced: enhancedCount, folded: foldedCount };
    }

    function restoreModifiedDetails() {
      for (const det of Array.from(modifiedDetails)) {
        if (det && det.isConnected !== false && originalDetailsOpen.has(det)) {
          try {
            det.open = Boolean(originalDetailsOpen.get(det));
          } catch {}
        }
        originalDetailsOpen.delete(det);
        modifiedDetails.delete(det);
      }
    }

    function syncFoldButtonsUi() {
      const railFoldBtn = railEl?.querySelector?.('[data-ag-sag-rnav-act="fold-all"]');
      if (railFoldBtn) {
        railFoldBtn.textContent = allFoldedToggleState ? '⊞' : '⊟';
        railFoldBtn.setAttribute?.('aria-pressed', String(allFoldedToggleState));
      }
      const outFoldBtn = outlineEl?.querySelector?.('[data-testid="ag-sag-rnav-outline-fold"]');
      if (outFoldBtn) {
        outFoldBtn.textContent = allFoldedToggleState
          ? t('rnavExpandStepsBtn', '⊞ Expand Steps')
          : t('rnavFoldStepsBtn', '⊟ Fold Steps');
        outFoldBtn.setAttribute?.('aria-pressed', String(allFoldedToggleState));
      }
    }

    function toggleFoldAllStepsAndCode(forceFold = null) {
      const targetFold = typeof forceFold === 'boolean' ? forceFold : !allFoldedToggleState;
      allFoldedToggleState = targetFold;
      for (const pre of enhancedPres) {
        if (pre.isConnected === false) continue;
        const bar = codeBars.get(pre);
        userToggleState.set(pre, !targetFold);
        applyPreFoldVisual(pre, bar, targetFold, countCodeLines(pre.textContent || ''));
      }
      recountFolded();
      const conv = getConversationContainer();
      let toggledSteps = 0;
      if (conv && typeof conv.querySelectorAll === 'function') {
        const detailsList = conv.querySelectorAll('details') || [];
        for (const det of detailsList) {
          if (isOwnedNode(det)) continue;
          try {
            if (!originalDetailsOpen.has(det)) {
              originalDetailsOpen.set(det, Boolean(det.open));
            }
            modifiedDetails.add(det);
            det.open = !targetFold;
            toggledSteps += 1;
          } catch {}
        }
        const triggers =
          conv.querySelectorAll('[data-testid="thinking-collapsible-trigger"], [data-testid="tool-call-collapsible-trigger"]') || [];
        for (const trig of triggers) {
          if (isOwnedNode(trig)) continue;
          const exp = trig.getAttribute?.('aria-expanded');
          if ((targetFold && exp === 'true') || (!targetFold && exp === 'false')) {
            try {
              trig.click?.();
              toggledSteps += 1;
            } catch {}
          }
        }
      }
      syncFoldButtonsUi();
      return { folded: targetFold, foldedCodeBlocks: foldedCount, toggledSteps };
    }

    function closeMermaidModal() {
      const hadFocus = Boolean(mermaidModalEl && doc?.activeElement && (doc.activeElement === mermaidModalEl || mermaidModalEl.contains?.(doc.activeElement)));
      const ret = mermaidReturnFocus;
      mermaidReturnFocus = null;
      mermaidApplyScale = null;
      safeRemove(mermaidModalEl);
      mermaidModalEl = null;
      mermaidZoomScale = 1;
      mermaidPanX = 0;
      mermaidPanY = 0;
      if (hadFocus && ret) {
        if (typeof coexist?.restoreFocusSafely === 'function') coexist.restoreFocusSafely(doc, ret);
        else if (ret.isConnected !== false) { try { ret.focus?.(); } catch {} }
      }
    }

    function openMermaidZoom(svgEl) {
      if (!svgEl || !doc?.body || destroyed) return false;
      closeMermaidModal();
      ensureStyle();
      mermaidReturnFocus = doc.activeElement || null;
      mermaidZoomScale = 1;
      mermaidPanX = 0;
      mermaidPanY = 0;

      const zTitle = t('rnavMermaidZoom', 'Mermaid Diagram');
      mermaidPanX = 0;
      mermaidPanY = 0;
      const overlay = mk('div', 'ag-sag-mermaid-modal', undefined, {
        'data-testid': MERMAID_MODAL_TESTID,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': zTitle,
      }, true);
      overlay.tabIndex = -1;
      overlay.addEventListener('click', (ev) => { if (ev?.target === overlay) closeMermaidModal(); });
      const box = mk('div', 'ag-sag-mermaid-box');
      const head = mk('div', 'ag-sag-mermaid-head');
      const ttl = mk('strong', null, zTitle);
      const ctrls = mk('div', 'ag-sag-code-acts');
      const stage = mk('div', 'ag-sag-mermaid-stage');
      const canvas = mk('div', 'ag-sag-mermaid-canvas');
      const cloned = typeof svgEl.cloneNode === 'function' ? svgEl.cloneNode(true) : null;
      if (cloned) canvas.appendChild(cloned);
      stage.appendChild(canvas);

      const scaleLbl = mk('span', 'ag-sag-code-meta', '100%');
      const applyScale = (next, nextX = mermaidPanX, nextY = mermaidPanY) => {
        mermaidZoomScale = Math.max(0.5, Math.min(3, Math.round(next * 100) / 100));
        mermaidPanX = Math.round(Number(nextX) || 0);
        mermaidPanY = Math.round(Number(nextY) || 0);
        if (canvas.style) {
          canvas.style.transform = `translate(${mermaidPanX}px, ${mermaidPanY}px) scale(${mermaidZoomScale})`;
        }
        scaleLbl.textContent = `${Math.round(mermaidZoomScale * 100)}%`;
      };
      if (stage.style) stage.style.cursor = 'grab';
      let dragging = false;
      let capturedPointerId = null;
      let startX = 0;
      let startY = 0;
      let originX = 0;
      let originY = 0;
      stage.addEventListener?.('pointerdown', (ev) => {
        if (!ev || ev.button > 0) return;
        dragging = true;
        capturedPointerId = ev.pointerId ?? null;
        if (capturedPointerId !== null) {
          try { stage.setPointerCapture?.(capturedPointerId); } catch {}
        }
        startX = Number(ev.clientX) || 0;
        startY = Number(ev.clientY) || 0;
        originX = mermaidPanX;
        originY = mermaidPanY;
        if (stage.style) stage.style.cursor = 'grabbing';
      });
      stage.addEventListener?.('pointermove', (ev) => {
        if (!dragging) return;
        applyScale(mermaidZoomScale, originX + ((Number(ev?.clientX) || 0) - startX), originY + ((Number(ev?.clientY) || 0) - startY));
      });
      const endDrag = (ev) => {
        if (!dragging) return;
        dragging = false;
        const pid = ev?.pointerId ?? capturedPointerId;
        if (pid !== null && pid !== undefined) {
          try { stage.releasePointerCapture?.(pid); } catch {}
        }
        capturedPointerId = null;
        if (stage.style) stage.style.cursor = 'grab';
      };
      stage.addEventListener?.('pointerup', endDrag);
      stage.addEventListener?.('pointercancel', endDrag);
      stage.addEventListener?.('dblclick', (ev) => {
        ev?.preventDefault?.();
        applyScale(1, 0, 0);
      });
      mermaidApplyScale = applyScale;
      const mBtn = (txt, act, fn, extraAttrs = null) =>
        mkBtn('ag-sag-code-btn', txt, { 'data-ag-sag-mermaid-act': act, ...(extraAttrs || {}) }, fn, true);

      const zoomOutBtn = mBtn('−', 'zoom-out', () => applyScale(mermaidZoomScale - 0.25), {
        title: t('rnavMermaidZoomOut', 'Zoom out (-)'),
        'aria-label': t('rnavMermaidZoomOut', 'Zoom out (-)'),
      });
      const zoomInBtn = mBtn('+', 'zoom-in', () => applyScale(mermaidZoomScale + 0.25), {
        title: t('rnavMermaidZoomIn', 'Zoom in (+)'),
        'aria-label': t('rnavMermaidZoomIn', 'Zoom in (+)'),
      });
      const zoomResetBtn = mBtn(t('rnavMermaidReset', 'Reset 100%'), 'zoom-reset', () => applyScale(1, 0, 0), {
        title: t('rnavMermaidResetTip', 'Reset view to 100% (0)'),
        'aria-label': t('rnavMermaidResetTip', 'Reset view to 100% (0)'),
      });
      ctrls.appendChild(zoomOutBtn);
      ctrls.appendChild(scaleLbl);
      ctrls.appendChild(zoomInBtn);
      ctrls.appendChild(zoomResetBtn);
      ctrls.appendChild(mBtn(t('rnavMermaidExportSvg', 'Download SVG'), 'export-svg', () => {
        const showExportErr = () => {
          scaleLbl.textContent = t('rnavMermaidExportErr', 'Export failed');
          const rt = setTimeout(() => {
            if (mermaidModalEl) scaleLbl.textContent = `${Math.round(mermaidZoomScale * 100)}%`;
          }, 2000);
          rt?.unref?.();
        };
        try {
          const Serializer = win?.XMLSerializer || globalThis.XMLSerializer;
          const rawSvg = Serializer ? new Serializer().serializeToString(svgEl) : String(svgEl.outerHTML || '');
          const BlobCtor = win?.Blob || globalThis.Blob;
          const UrlApi = win?.URL || globalThis.URL;
          if (!rawSvg || !BlobCtor || !UrlApi?.createObjectURL) {
            showExportErr();
            return;
          }
          const url = UrlApi.createObjectURL(new BlobCtor([rawSvg], { type: 'image/svg+xml;charset=utf-8' }));
          const a = mk('a', null, undefined, null, true);
          a.href = url;
          a.download = 'mermaid-diagram.svg';
          if (a.style) a.style.display = 'none';
          doc.body.appendChild(a);
          a.click?.();
          safeRemove(a);
          const tm = setTimeout(() => { try { UrlApi.revokeObjectURL?.(url); } catch {} }, 1000);
          tm?.unref?.();
        } catch {
          showExportErr();
        }
      }));
      const mCloseBtn = mBtn(t('rnavClose', 'Close'), 'close', closeMermaidModal);
      ctrls.appendChild(mCloseBtn);

      head.appendChild(ttl);
      head.appendChild(ctrls);
      box.appendChild(head);
      box.appendChild(stage);
      overlay.appendChild(box);
      doc.body.appendChild(overlay);
      mermaidModalEl = overlay;
      try { mCloseBtn.focus?.(); } catch {}
      return true;
    }

    function cleanupMermaidButtons() {
      closeMermaidModal();
      for (const [svg, btn] of mermaidBtns.entries()) {
        safeRemove(btn);
        mermaidBtns.delete(svg);
      }
      if (doc && typeof doc.querySelectorAll === 'function') {
        try {
          doc.querySelectorAll(`[${MERMAID_BTN_ATTR}="1"]`).forEach((n) => safeRemove(n));
        } catch {}
      }
    }

    function scanMermaidDiagrams() {
      if (destroyed || !enabled) return 0;
      const containers = collectTargetContainers();
      if (!containers.length) return 0;
      for (const [svg, btn] of mermaidBtns.entries()) {
        if (svg.isConnected === false) {
          safeRemove(btn);
          mermaidBtns.delete(svg);
        }
      }
      let count = 0;
      for (const { el: rootEl } of containers) {
        const svgs = Array.from(rootEl.querySelectorAll?.('svg[id^="mermaid"], .mermaid svg') || []);
        for (const svg of svgs) {
          if (!svg || isOwnedNode(svg)) continue;
          count += 1;
          const existing = mermaidBtns.get(svg);
          if (existing && existing.isConnected !== false) continue;
          const zTitle = t('rnavMermaidZoom', 'Zoom Mermaid Diagram');
          const btn = mk('button', 'ag-sag-code-btn ag-sag-mermaid-btn', '⤢', { [MERMAID_BTN_ATTR]: '1', 'aria-label': zTitle }, true);
          btn.type = 'button';
          btn.title = zTitle;
          btn.addEventListener('click', (ev) => { ev?.preventDefault?.(); ev?.stopPropagation?.(); openMermaidZoom(svg); });
          if (svg.parentElement) safeInsert(svg.parentElement, btn, svg);
          mermaidBtns.set(svg, btn);
        }
      }
      return count;
    }

    function recountFolded() {
      let f = 0;
      for (const pre of enhancedPres) {
        if (pre.isConnected !== false && pre.getAttribute?.(CODE_FOLDED_ATTR) === '1') f += 1;
      }
      foldedCount = f;
    }

    function removeOutline() {
      const hadFocus = Boolean(outlineEl && doc?.activeElement && (doc.activeElement === outlineEl || outlineEl.contains?.(doc.activeElement)));
      const ret = outlineReturnFocus;
      const retAct = outlineReturnAct;
      outlineReturnFocus = null;
      outlineReturnAct = '';
      safeRemove(outlineEl);
      outlineEl = null;
      outlineOpen = false;
      if (hadFocus) {
        const restored = typeof coexist?.restoreFocusSafely === 'function'
          ? coexist.restoreFocusSafely(doc, ret)
          : Boolean(ret?.isConnected && (() => { try { ret.focus?.(); return true; } catch { return false; } })());
        if (!restored && retAct && railEl?.isConnected) {
          try { railEl.querySelector?.(`[data-ag-sag-rnav-act="${retAct}"]`)?.focus?.(); } catch {}
        }
      }
    }

    function clearConvRightPad() {
      if (paddedConvEl) {
        try {
          paddedConvEl.classList?.remove?.('ag-sag-rnav-pad', 'ag-sag-rnav-pad-wide');
        } catch {}
        paddedConvEl = null;
      }
      paddedConvMode = '';
    }

    function syncConvRightPad(conv, mode) {
      if (!mode || mode === 'none' || !conv || conv.isConnected === false) {
        clearConvRightPad();
        return;
      }
      if (paddedConvEl && paddedConvEl !== conv) {
        clearConvRightPad();
      }
      if (paddedConvEl === conv && paddedConvMode === mode) return;
      try {
        conv.classList?.remove?.('ag-sag-rnav-pad', 'ag-sag-rnav-pad-wide');
      } catch {}
      const targetClass = mode === 'narrow' ? 'ag-sag-rnav-pad' : 'ag-sag-rnav-pad-wide';
      const minPad = mode === 'narrow' ? 40 : 58;
      let existingPad = 0;
      try {
        existingPad = parseFloat((win?.getComputedStyle || doc?.defaultView?.getComputedStyle)?.(conv)?.paddingRight || '0') || 0;
      } catch {}
      if (existingPad < minPad) {
        try {
          conv.classList?.add?.(targetClass);
          paddedConvEl = conv;
          paddedConvMode = mode;
        } catch {}
      } else {
        paddedConvEl = null;
        paddedConvMode = '';
      }
    }

    function clearConvResizeObserver() {
      if (convResizeObserver) {
        try { convResizeObserver.disconnect?.(); } catch {}
        convResizeObserver = null;
      }
      observedTargets = [];
      dormantObserving = false;
    }

    function syncConvResizeObserver(conv = null, dormant = false) {
      if (destroyed || !enabled || typeof win?.ResizeObserver !== 'function') {
        clearConvResizeObserver();
        return;
      }
      const targets = dormant ? getAllMainConvs() : conv && conv.isConnected !== false ? [conv] : [];
      if (!targets.length) {
        clearConvResizeObserver();
        return;
      }
      if (
        convResizeObserver &&
        dormantObserving === Boolean(dormant) &&
        observedTargets.length === targets.length &&
        observedTargets.every((el, idx) => el === targets[idx])
      ) {
        return;
      }
      clearConvResizeObserver();
      try {
        convResizeObserver = new win.ResizeObserver(handleViewportOrPaneResize);
        for (let i = 0; i < targets.length; i += 1) convResizeObserver.observe(targets[i]);
        observedTargets = targets;
        dormantObserving = Boolean(dormant);
      } catch {
        clearConvResizeObserver();
      }
    }

    function handleViewportOrPaneResize() {
      if (destroyed || !enabled || inConvResize) return;
      inConvResize = true;
      try {
        const wasDormant = dormantObserving;
        const prevPrimary = !wasDormant ? observedTargets[0] || null : null;
        const nextConv = getConversationContainer();
        if (isConvHidden(nextConv)) {
          clearConvRightPad();
          if (railEl) railEl.hidden = true;
          if (outlineEl) outlineEl.hidden = true;
          syncConvResizeObserver(null, true);
          return;
        }
        if (wasDormant || (prevPrimary && prevPrimary !== nextConv)) {
          clearConvRightPad();
          renderRail();
          if (outlineOpen && outlineEl && outlineEl.isConnected !== false) positionFloatingToActivePane(outlineEl, 46);
          return;
        }
        if (railEl && railEl.isConnected !== false) positionFloatingToActivePane(railEl, 20, { isRail: true });
        if (outlineOpen && outlineEl && outlineEl.isConnected !== false) positionFloatingToActivePane(outlineEl, 46);
      } finally {
        inConvResize = false;
      }
    }

    function removeRail() {
      clearConvResizeObserver();
      clearConvRightPad();
      safeRemove(railEl);
      railEl = null;
      lastRailSig = '';
      lastRailConv = null;
      removeOutline();
    }

    function positionFloatingToActivePane(hostEl, baseRightPx = 20, { isRail = false } = {}) {
      if (!hostEl?.style) return;
      const conv = getConversationContainer();
      const vw = Number(win?.innerWidth) || 0;
      const vh = Number(win?.innerHeight) || 0;
      const rect = typeof conv?.getBoundingClientRect === 'function' ? conv.getBoundingClientRect() : null;
      if (isConvHidden(conv, rect)) {
        hostEl.hidden = true;
        if (isRail) {
          clearConvRightPad();
          syncConvResizeObserver(null, true);
        }
        return;
      }
      if (isRail) syncConvResizeObserver(conv, false);
      let isNarrowRail = false;
      const effRightHint = Boolean(rect && rect.width > 0 && rect.width < 430) || (vw > 0 && vw < 430) ? 4 : baseRightPx;
      let computedRight = '';
      if (rect && rect.width > 80 && vw > 0 && vw > rect.right + 8) {
        const rawRight = Math.max(effRightHint, Math.round(vw - rect.right + effRightHint));
        if (isRail) {
          computedRight = `${Math.min(rawRight, Math.max(effRightHint, vw - 44))}px`;
        } else {
          const panelW = vw <= 440 ? Math.min(260, Math.max(180, vw - 46)) : Math.min(290, Math.max(200, vw - 56));
          const maxRight = Math.max(baseRightPx, vw - panelW - 12);
          computedRight = `${Math.min(rawRight, maxRight)}px`;
        }
      }
      if (isRail) {
        isNarrowRail = Boolean(rect && rect.width > 0 && rect.width < 430) || (vw > 0 && vw < 430);
        if (isNarrowRail) hostEl.setAttribute('data-compact', '1');
        else hostEl.removeAttribute?.('data-compact');
        const drawerOpen = Boolean(doc?.querySelector?.('[data-testid="ag-sag-drawer-backdrop"]:not([hidden]), .ag-sag-drawer-backdrop:not([hidden])'));
        if (drawerOpen) {
          hostEl.hidden = true;
          clearConvRightPad();
          return;
        }
        if (rect && rect.height > 20 && vh > 0) {
          const outOfView = rect.bottom <= 56 || rect.top >= vh - 48;
          if (outOfView) {
            hostEl.hidden = true;
            clearConvRightPad();
          } else {
            let visTop = Math.max(56, rect.top + 12);
            let visBottom = Math.min(vh - 20, rect.bottom - 12);
            const railRightNum = computedRight ? parseInt(computedRight, 10) : effRightHint;
            const railRightX = vw - railRightNum;
            const railLeftX = railRightX - 36;
            if (typeof doc?.querySelectorAll === 'function') {
              try {
                const blockers = doc.querySelectorAll('.ag-sag-suite-panel, .approval-card, [data-testid="ag-sag-native-settings"]');
                for (let b = 0; b < blockers.length; b += 1) {
                  const blk = blockers[b];
                  if (!blk || blk.hidden || typeof blk.getBoundingClientRect !== 'function') continue;
                  const br = blk.getBoundingClientRect();
                  if (!br || br.width <= 0 || br.height <= 0) continue;
                  const horizOverlap = br.right > railLeftX - 6 && br.left < railRightX + 6;
                  if (horizOverlap && br.bottom > visTop && br.top < visBottom) {
                    if (br.top - visTop >= visBottom - br.bottom) {
                      visBottom = Math.min(visBottom, br.top - 10);
                    } else {
                      visTop = Math.max(visTop, br.bottom + 10);
                    }
                  }
                }
              } catch {}
            }
            const dotCount = hostEl.querySelectorAll?.('.ag-sag-rnav-dot:not([hidden])')?.length || 0;
            const measuredH = Number(hostEl.getBoundingClientRect?.()?.height) || Number(hostEl.offsetHeight) || 0;
            const estRailH = isNarrowRail
              ? 88
              : Math.max(108, Math.min(340, 86 + dotCount * 11));
            const minClearance = Math.max(measuredH ? measuredH + 12 : 0, estRailH + 12);
            if (visBottom - visTop < minClearance) {
              hostEl.hidden = true;
              clearConvRightPad();
            } else {
              hostEl.hidden = false;
              hostEl.style.bottom = 'auto';
              hostEl.style.top = `${Math.round((visTop + visBottom) / 2)}px`;
              hostEl.style.transform = 'translateY(-50%)';
              syncConvRightPad(conv, isNarrowRail ? 'narrow' : 'wide');
            }
          }
        } else if (!rect || vh <= 0) {
          hostEl.hidden = false;
          hostEl.style.top = '';
          hostEl.style.bottom = '';
          hostEl.style.transform = '';
          syncConvRightPad(conv, isNarrowRail ? 'narrow' : 'wide');
        } else {
          hostEl.hidden = true;
          clearConvRightPad();
        }
      } else {
        const drawerOpen = Boolean(doc?.querySelector?.('[data-testid="ag-sag-drawer-backdrop"]:not([hidden]), .ag-sag-drawer-backdrop:not([hidden])'));
        hostEl.hidden = drawerOpen;
      }
      hostEl.style.right = computedRight;
    }

    function renderOutlinePopover(focusInput = false) {
      if (destroyed || !enabled || !outlineOpen || !doc?.body) {
        safeRemove(outlineEl);
        outlineEl = null;
        return;
      }
      ensureStyle();
      const turns = getUserTurnElements();
      const starred = getStarredTurnSet();

      if (!outlineEl || outlineEl.isConnected === false) {
        outlineEl = markOwned(doc.createElement('div'));
        outlineEl.className = 'ag-sag-rnav-outline';
        outlineEl.setAttribute('role', 'dialog');
        outlineEl.setAttribute('data-testid', OUTLINE_TESTID);
        doc.body.appendChild(outlineEl);
      }
      outlineEl.setAttribute('aria-label', t('rnavOutlineBtn', 'Search Outline'));
      positionFloatingToActivePane(outlineEl, 46);

      let inp = outlineEl.querySelector?.('[data-testid="ag-sag-rnav-outline-input"]');
      let listBox = outlineEl.querySelector?.('[data-testid="ag-sag-rnav-outline-list"]');
      let starBtn = outlineEl.querySelector?.('[data-testid="ag-sag-rnav-outline-star"]');
      let foldStepsBtn = outlineEl.querySelector?.('[data-testid="ag-sag-rnav-outline-fold"]');
      let closeBtn = outlineEl.querySelector?.('[data-testid="ag-sag-rnav-outline-close"]');

      const updateOutlineHighlight = (nextIdx) => {
        if (!listBox) return;
        const rows = Array.from(listBox.querySelectorAll?.('[data-ag-sag-outline-idx]') || []);
        if (!rows.length) { outlineSelectedRowIdx = 0; return; }
        outlineSelectedRowIdx = (nextIdx % rows.length + rows.length) % rows.length;
        rows.forEach((row, i) => {
          const sel = i === outlineSelectedRowIdx;
          row.setAttribute('aria-selected', String(sel));
          if (sel) {
            row.setAttribute('data-active', '1');
            row.scrollIntoView?.({ block: 'nearest' });
          } else if (Number(row.getAttribute('data-ag-sag-outline-idx')) !== currentTurnIndex) {
            row.removeAttribute('data-active');
          }
        });
      };

      if (!inp || !listBox) {
        while (outlineEl.firstChild) outlineEl.removeChild(outlineEl.firstChild);
        const head = mk('div', 'ag-sag-rnav-outline-head');
        inp = mk('input', 'ag-sag-search-input', undefined, {
          'data-testid': 'ag-sag-rnav-outline-input',
          'aria-label': t('rnavOutlinePlaceholder', 'Filter turns (Enter to jump)…'),
        });
        inp.type = 'search';
        inp.placeholder = t('rnavOutlinePlaceholder', 'Filter turns (Enter to jump)…');
        inp.value = outlineQuery;
        inp.addEventListener('input', () => {
          outlineQuery = inp.value;
          outlineSelectedRowIdx = 0;
          populateOutlineList(listBox, getUserTurnElements(), getStarredTurnSet());
        });
        const onOutlineKey = (ev) => {
          if (ev?.isComposing || ev?.keyCode === 229) return;
          if (ev?.key === 'Escape') {
            ev.preventDefault?.();
            ev.stopPropagation?.();
            removeOutline();
            return;
          }
          if (ev?.key === 'Tab' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
            if (typeof coexist?.trapDialogTab === 'function') coexist.trapDialogTab(doc, outlineEl, ev);
            else {
              const focusables = Array.from(outlineEl?.querySelectorAll?.('button,input,[tabindex]') || []).filter((n) => !n.disabled && !n.hidden && n.getAttribute?.('tabindex') !== '-1');
              if (focusables.length) {
                const cur = focusables.indexOf(doc.activeElement);
                const next = ev.shiftKey ? (cur <= 0 ? focusables.length - 1 : cur - 1) : (cur < 0 || cur >= focusables.length - 1 ? 0 : cur + 1);
                ev.preventDefault?.(); ev.stopPropagation?.();
                try { focusables[next]?.focus?.(); } catch {}
              }
            }
            return;
          }
          if (ev?.key === 'Home' || ev?.key === 'End') {
            if (ev?.target === inp) return;
            const rows = Array.from(listBox.querySelectorAll?.('[data-ag-sag-outline-idx]') || []);
            if (rows.length) {
              ev.preventDefault?.();
              updateOutlineHighlight(ev.key === 'Home' ? 0 : rows.length - 1);
            }
            return;
          }
          const allowArrowNav = ev?.target === inp || ev?.target === listBox || listBox?.contains?.(ev?.target);
          if (ev?.key === 'ArrowDown' && allowArrowNav) {
            ev.preventDefault?.();
            updateOutlineHighlight(outlineSelectedRowIdx + 1);
          } else if (ev?.key === 'ArrowUp' && allowArrowNav) {
            ev.preventDefault?.();
            updateOutlineHighlight(outlineSelectedRowIdx - 1);
          } else if (ev?.key === 'Enter' && (ev?.target === inp || ev?.target === outlineEl)) {
            ev.preventDefault?.();
            const rows = Array.from(listBox.querySelectorAll?.('[data-ag-sag-outline-idx]') || []);
            const picked = rows[outlineSelectedRowIdx] || rows[0];
            const idx = picked ? Number(picked.getAttribute('data-ag-sag-outline-idx')) : NaN;
            if (Number.isFinite(idx)) { jumpToTurn(idx); removeOutline(); }
          }
        };
        inp.addEventListener('keydown', onOutlineKey);
        outlineEl.addEventListener('keydown', (ev) => {
          if (ev?.target === inp || ev?.target === listBox) return;
          onOutlineKey(ev);
        });

        starBtn = mkBtn('ag-sag-code-btn', undefined, { 'data-testid': 'ag-sag-rnav-outline-star' }, () => {
          outlineStarOnly = !outlineStarOnly;
          starBtn.setAttribute('aria-pressed', String(outlineStarOnly));
          outlineSelectedRowIdx = 0;
          populateOutlineList(listBox, getUserTurnElements(), getStarredTurnSet());
        });
        foldStepsBtn = mkBtn('ag-sag-code-btn', undefined, { 'data-testid': 'ag-sag-rnav-outline-fold' }, () => toggleFoldAllStepsAndCode());
        closeBtn = mkBtn('ag-sag-code-btn', '×', { 'data-testid': 'ag-sag-rnav-outline-close' }, removeOutline);

        head.appendChild(inp);
        head.appendChild(starBtn);
        head.appendChild(foldStepsBtn);
        head.appendChild(closeBtn);
        outlineEl.appendChild(head);

        listBox = mk('div', 'ag-sag-rnav-outline-list', undefined, {
          'data-testid': 'ag-sag-rnav-outline-list',
          role: 'listbox',
        });
        listBox.addEventListener('keydown', onOutlineKey);
        outlineEl.appendChild(listBox);
      }

      if (inp) {
        const ph = t('rnavOutlinePlaceholder', 'Filter turns (Enter to jump)…');
        if (inp.placeholder !== ph) inp.placeholder = ph;
        inp.setAttribute('aria-label', ph);
      }
      if (foldStepsBtn) {
        foldStepsBtn.title = t('rnavFoldAllBtn', 'Toggle fold all code blocks & steps');
      }
      if (closeBtn) {
        const closeLabel = t('rnavClose', 'Close');
        closeBtn.setAttribute('aria-label', closeLabel);
        closeBtn.title = closeLabel;
      }
      if (starBtn) {
        starBtn.textContent = `★ ${t('rnavOutlineStarOnly', 'Starred')}`;
        starBtn.setAttribute('aria-pressed', String(outlineStarOnly));
      }
      syncFoldButtonsUi();
      populateOutlineList(listBox, turns, starred);
      if (focusInput) {
        try { inp?.focus?.(); } catch {}
      }
    }

    function populateOutlineList(listBox, turns, starred) {
      if (!listBox) return;
      const focusedTurnIdx =
        doc?.activeElement && listBox.contains?.(doc.activeElement)
          ? doc.activeElement.getAttribute?.('data-ag-sag-outline-idx')
          : null;
      while (listBox.firstChild) listBox.removeChild(listBox.firstChild);
      const q = String(outlineQuery || '').trim().toLowerCase();
      const useChapters = turns.length >= 15;
      let lastChapter = -1;
      let matched = 0;
      for (let i = 0; i < turns.length; i += 1) {
        const turnNum = i + 1;
        const isStar = starred.has(turnNum);
        if (outlineStarOnly && !isStar) continue;
        const rawText = String(turns[i]?.textContent || '').replace(/\s+/g, ' ').trim();
        if (q && !rawText.toLowerCase().includes(q) && !`#${turnNum}`.includes(q)) continue;
        matched += 1;
        if (useChapters) {
          const chapStart = Math.floor(i / 10) * 10 + 1;
          if (chapStart !== lastChapter) {
            lastChapter = chapStart;
            const chapEnd = Math.min(chapStart + 9, turns.length);
            const hdr = doc.createElement('div');
            hdr.className = 'ag-sag-rnav-outline-chapter';
            hdr.setAttribute('data-ag-sag-outline-chapter', `§${chapStart}`);
            hdr.textContent = `§${chapStart} · #${chapStart}–#${chapEnd}`;
            listBox.appendChild(hdr);
          }
        }
        const row = doc.createElement('button');
        row.type = 'button';
        row.className = 'ag-sag-rnav-outline-item';
        row.setAttribute('role', 'option');
        row.setAttribute('data-ag-sag-outline-idx', String(i));
        const isSel = matched - 1 === outlineSelectedRowIdx;
        row.setAttribute('aria-selected', String(isSel));
        if (i === currentTurnIndex || isSel) row.setAttribute('data-active', '1');
        const lower = rawText.toLowerCase();
        const hitIdx = q ? lower.indexOf(q) : -1;
        const prefix = `#${turnNum}${isStar ? ' ★' : ''} `;
        if (q && hitIdx >= 0) {
          const wStart = Math.max(0, hitIdx - 18);
          const wEnd = Math.min(rawText.length, hitIdx + q.length + 38);
          const lead = (wStart > 0 ? '…' : '') + rawText.slice(wStart, hitIdx);
          const mid = rawText.slice(hitIdx, hitIdx + q.length);
          const tail = rawText.slice(hitIdx + q.length, wEnd) + (wEnd < rawText.length ? '…' : '');
          row.appendChild(mk('span', null, prefix + lead));
          row.appendChild(mk('mark', 'ag-sag-rnav-hl', mid));
          if (tail) row.appendChild(mk('span', null, tail));
        } else {
          row.textContent = `${prefix}${rawText.slice(0, 72)}`;
        }
        row.addEventListener('click', () => {
          jumpToTurn(i);
          removeOutline();
        });
        listBox.appendChild(row);
      }
      if (matched === 0) {
        const empty = doc.createElement('div');
        empty.className = 'ag-sag-badge-note';
        empty.textContent = t('rnavOutlineEmpty', 'No matching turns');
        listBox.appendChild(empty);
        if (outlineQuery || outlineStarOnly) {
          const resetBtn = mkBtn('ag-sag-chip', t('plEmptyResetBtn', 'Clear filters'), { 'data-testid': 'ag-sag-rnav-outline-clear' }, () => {
            outlineQuery = '';
            outlineStarOnly = false;
            outlineSelectedRowIdx = 0;
            const inp = outlineEl?.querySelector?.('[data-testid="ag-sag-rnav-outline-input"]');
            if (inp) inp.value = '';
            renderOutlinePopover(true);
          });
          listBox.appendChild(resetBtn);
        }
      }
      if (focusedTurnIdx !== null && typeof listBox.querySelector === 'function') {
        const restoreRow = listBox.querySelector(`[data-ag-sag-outline-idx="${focusedTurnIdx}"]`);
        if (restoreRow) {
          try { restoreRow.focus?.(); } catch {}
        } else {
          try { outlineEl?.querySelector?.('[data-testid="ag-sag-rnav-outline-input"]')?.focus?.(); } catch {}
        }
      }
    }

    function openOutlineSearch() {
      if (destroyed || !enabled) return false;
      if (syncPrismYieldState()) return false;
      try {
        const bmBtn = doc?.querySelector?.('[data-ag-sg-act="bm-drawer-toggle"][aria-expanded="true"]');
        bmBtn?.click?.();
      } catch {}
      if (!outlineOpen) {
        outlineReturnFocus = doc?.activeElement || null;
        outlineReturnAct = outlineReturnFocus?.getAttribute?.('data-ag-sag-rnav-act') || '';
      }
      outlineSelectedRowIdx = 0;
      outlineOpen = true;
      renderOutlinePopover(true);
      return true;
    }

    function getStarredTurnSet() {
      if (typeof options.getStarredTurns !== 'function') return new Set();
      try {
        const res = options.getStarredTurns();
        if (res instanceof Set) return res;
        if (Array.isArray(res)) return new Set(res.map((n) => Number(n)));
      } catch {}
      return new Set();
    }

    function sampleRailIndices(total, activeIdx, starredSet) {
      const MAX_DOTS = 80;
      if (total <= MAX_DOTS) {
        const all = new Array(total);
        for (let i = 0; i < total; i += 1) all[i] = i;
        return all;
      }
      const keep = new Set([0, total - 1]);
      for (const tn of starredSet) {
        const idx = Number(tn) - 1;
        if (idx >= 0 && idx < total) keep.add(idx);
      }
      const anchor = activeIdx >= 0 && activeIdx < total ? activeIdx : total - 1;
      const winStart = Math.max(0, anchor - 20);
      const winEnd = Math.min(total - 1, anchor + 20);
      for (let i = winStart; i <= winEnd; i += 1) keep.add(i);
      const remaining = MAX_DOTS - keep.size;
      if (remaining > 0) {
        const step = (total - 1) / (remaining + 1);
        for (let k = 1; k <= remaining && keep.size < MAX_DOTS; k += 1) {
          keep.add(Math.min(total - 1, Math.max(0, Math.round(k * step))));
        }
      }
      return Array.from(keep).sort((a, b) => a - b);
    }

    function renderRail() {
      if (destroyed || !enabled || !doc || !doc.body) {
        removeRail();
        railYielded = false;
        return;
      }

      if (syncPrismYieldState()) {
        removeRail();
        return;
      }

      const turns = getUserTurnElements();
      if (turns.length < 2) {
        removeRail();
        return;
      }

      const curConv = getConversationContainer();
      const starred = getStarredTurnSet();
      const starredSig = [...starred].sort((a, b) => a - b).join(',');
      const railSig = `${getLang()}:${turns.length}:${currentTurnIndex}:${starredSig}`;
      if (railEl && railEl.isConnected !== false && railSig === lastRailSig && lastRailConv === curConv) {
        positionFloatingToActivePane(railEl, 20, { isRail: true });
        return;
      }

      ensureStyle();
      let focusedAttr = null;
      const act = doc.activeElement;
      if (railEl && act && (act === railEl || railEl.contains?.(act))) {
        for (const key of ['data-ag-sag-rnav-act', 'data-ag-sag-rnav-step', 'data-ag-sag-rnav-turn']) {
          const val = act.getAttribute?.(key);
          if (val) { focusedAttr = [key, val]; break; }
        }
      }
      if (!railEl || railEl.isConnected === false) {
        railEl = markOwned(doc.createElement('nav'));
        railEl.className = 'ag-sag-rnav-rail';
        railEl.setAttribute('data-testid', RAIL_TESTID);
        railEl.addEventListener?.('keydown', (ev) => {
          if (ev?.altKey || ev?.ctrlKey || ev?.metaKey || ev?.isComposing) return;
          if (ev?.key !== 'ArrowUp' && ev?.key !== 'ArrowDown') return;
          const btns = Array.from(railEl.querySelectorAll?.('button') || []).filter((b) => !b.disabled);
          if (!btns.length) return;
          const idx = btns.indexOf(doc.activeElement);
          if (idx < 0) return;
          ev.preventDefault?.();
          ev.stopPropagation?.();
          const next = ev.key === 'ArrowDown' ? (idx + 1) % btns.length : (idx - 1 + btns.length) % btns.length;
          try { btns[next]?.focus?.(); } catch {}
        });
        doc.body.appendChild(railEl);
      }

      railEl.setAttribute('aria-label', t('rnavRailLabel', 'Turn Navigation'));
      lastRailSig = railSig;
      lastRailConv = curConv;
      while (railEl.firstChild) railEl.removeChild(railEl.firstChild);

      const addStep = (txt, title, attrs, fn) => {
        const b = mkBtn('ag-sag-rnav-step', txt, attrs, fn);
        b.title = title;
        railEl.appendChild(b);
      };
      addStep('☰', t('rnavOutlineBtn', 'Search Outline (Alt+F)'), { 'data-ag-sag-rnav-act': 'outline' }, () => {
        if (outlineOpen) removeOutline();
        else openOutlineSearch();
      });
      addStep(allFoldedToggleState ? '⊞' : '⊟', t('rnavFoldAllBtn', 'Toggle fold all code blocks & steps'), { 'data-ag-sag-rnav-act': 'fold-all', 'aria-pressed': String(Boolean(allFoldedToggleState)) }, () => toggleFoldAllStepsAndCode());
      addStep('↑', t('rnavPrevTip', 'Previous turn (Alt+↑)'), { 'data-ag-sag-rnav-step': 'prev' }, () => jumpRelative(-1));

      const dotsWrap = mk('div', 'ag-sag-rnav-dots');
      const showChapters = turns.length >= 15;
      let chapterTicksInserted = 0;
      const dotIndices = sampleRailIndices(turns.length, currentTurnIndex, starred);
      for (let d = 0; d < dotIndices.length; d += 1) {
        const i = dotIndices[d];
        const turnNum = i + 1;
        const isChapterStart = showChapters && (turnNum - 1) % 10 === 0;
        const chapLabel = isChapterStart ? `§${turnNum}` : '';
        if (isChapterStart && chapterTicksInserted < 12) {
          dotsWrap.appendChild(mk('span', 'ag-sag-rnav-chapter', chapLabel, { 'data-ag-sag-rnav-chapter': chapLabel, 'aria-hidden': 'true' }));
          chapterTicksInserted += 1;
        }
        const snippet = String(turns[i]?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 64);
        const title = `${chapLabel ? `${chapLabel} · ` : ''}#${turnNum}${starred.has(turnNum) ? ' ★' : ''}: ${snippet}`;
        const attrs = { 'data-ag-sag-rnav-turn': turnNum, 'aria-label': title };
        if (isChapterStart) attrs['data-ag-sag-chapter'] = chapLabel;
        if (starred.has(turnNum)) attrs['data-starred'] = '1';
        if (i === currentTurnIndex) {
          attrs['data-active'] = '1';
          attrs['aria-current'] = 'true';
        }
        const dot = mkBtn('ag-sag-rnav-dot', undefined, attrs, () => jumpToTurn(i));
        dot.title = title;
        dotsWrap.appendChild(dot);
      }
      railEl.appendChild(dotsWrap);

      addStep('↓', t('rnavNextTip', 'Next turn (Alt+↓)'), { 'data-ag-sag-rnav-step': 'next' }, () => jumpRelative(1));
      addStep('⤓', t('rnavBottomTip', 'Scroll to bottom'), { 'data-ag-sag-rnav-step': 'bottom' }, () => scrollToBottom());

      positionFloatingToActivePane(railEl, 20, { isRail: true });

      if (focusedAttr) {
        const restoreBtn = railEl.querySelector?.(`[${focusedAttr[0]}="${focusedAttr[1]}"]`)
          || (focusedAttr[0] === 'data-ag-sag-rnav-turn' ? railEl.querySelector?.('[data-ag-sag-rnav-dot][data-active="1"], .ag-sag-rnav-dot') : null);
        try { restoreBtn?.focus?.(); } catch {}
      }

      if (outlineOpen) renderOutlinePopover(false);
    }

    function findScopedScrollViewport() {
      const scope = getScope();
      const conv = getConversationContainer();
      const ok = (el) => Boolean(el && el.isConnected !== false);
      const hit =
        conv?.querySelector?.('[data-testid="autoscroll-viewport"]') ||
        (scope && scope !== doc ? scope.querySelector?.('[data-testid="autoscroll-viewport"]') : null);
      if (ok(hit)) return hit;
      const canScroll = (el) => {
        if (!ok(el) || (Number(el.scrollHeight) || 0) <= (Number(el.clientHeight) || 0) + 20) return false;
        try {
          const ov = String((win?.getComputedStyle || doc?.defaultView?.getComputedStyle)?.(el)?.overflowY || '');
          if (ov && !/(auto|scroll|overlay)/.test(ov)) return false;
        } catch {}
        return true;
      };
      if (conv) {
        if (canScroll(conv)) return conv;
        // Bounded BFS (depth <= 4, max 60 nodes) instead of unbounded conv.querySelectorAll('*')
        const queue = [];
        const kids = conv.children || [];
        for (let i = 0; i < kids.length; i += 1) queue.push([kids[i], 1]);
        let visited = 0;
        while (queue.length > 0 && visited < 60) {
          const [el, depth] = queue.shift();
          visited += 1;
          if (canScroll(el)) return el;
          if (depth < 4 && el?.children?.length) {
            for (let j = 0; j < el.children.length && visited + queue.length < 120; j += 1) {
              queue.push([el.children[j], depth + 1]);
            }
          }
        }
        return conv;
      }
      return scope && scope !== doc ? scope : null;
    }

    function scrollToBottom() {
      if (destroyed || !enabled) return false;
      const vp = findScopedScrollViewport();
      if (!vp) return false;
      try { options.onNavigateScroll?.(); } catch {}
      const targetTop = Math.max(0, Number(vp.scrollHeight) || 0);
      if (typeof vp.scrollTo === 'function') {
        try {
          vp.scrollTo({ top: targetTop, behavior: getScrollBehavior() });
          return true;
        } catch {}
      }
      try {
        vp.scrollTop = targetTop;
        return true;
      } catch {
        return false;
      }
    }

    function removeOmniPill() {
      safeRemove(omniPillEl);
      omniPillEl = null;
      if (doc && typeof doc.querySelectorAll === 'function') {
        try {
          doc.querySelectorAll(`[data-testid="${OMNI_PILL_TESTID}"]`).forEach((n) => safeRemove(n));
        } catch {}
      }
    }

    function openExternalUrlSafe(url) {
      const clean = String(url || '').trim();
      if (!/^https?:\/\//i.test(clean)) return false;
      try {
        if (typeof win?.open === 'function') {
          win.open(clean, '_blank', 'noopener,noreferrer');
          return true;
        }
      } catch {}
      try {
        if (doc?.body && typeof doc.createElement === 'function') {
          const a = coexist?.markOwnedNoTranslate ? coexist.markOwnedNoTranslate(doc.createElement('a')) : doc.createElement('a');
          a.href = clean;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          if (a.style) a.style.display = 'none';
          doc.body.appendChild(a);
          a.click?.();
          safeRemove(a);
          return true;
        }
      } catch {}
      return false;
    }

    function renderOmniPill(items, anchorEv = null, anchorEl = null) {
      if (destroyed || !enabled || !doc?.body || !Array.isArray(items) || items.length === 0 || hasHigherDialogOpen()) {
        removeOmniPill();
        return false;
      }
      removeOmniPill();
      ensureStyle();

      const pill = mk('div', 'ag-sag-omni-pill', undefined, {
        'data-ag-sg-owned': '1',
        'data-ag-sag-owned': '1',
        'data-ag-no-i18n': '1',
        'data-testid': OMNI_PILL_TESTID,
        role: 'toolbar',
      }, true);
      const primary = items[0];
      const preview = mk('span', 'ag-sag-code-meta', primary.value.length > 44 ? `${primary.value.slice(0, 41)}…` : primary.value);
      preview.title = primary.value;
      pill.appendChild(preview);
      if (primary.type === 'url') {
        pill.appendChild(mkBtn('ag-sag-code-btn', t('rnavOpenLinkBtn', 'Open Link'), { 'data-ag-sag-omni-act': 'open-url' }, () => { openExternalUrlSafe(primary.value); removeOmniPill(); }, true));
      }
      const copyBtn = mkBtn(
        'ag-sag-code-btn',
        primary.type === 'path' ? t('rnavCopyPathBtn', 'Copy Path') : t('rnavCopyBtn', 'Copy'),
        { 'data-ag-sag-omni-act': primary.type === 'path' ? 'copy-path' : 'copy-url' },
        () => copyCodeText(primary.value, copyBtn),
        true
      );
      pill.appendChild(copyBtn);
      const closeBtn = mkBtn('ag-sag-code-btn', '×', { 'data-ag-sag-omni-act': 'close' }, removeOmniPill, true);
      closeBtn.title = t('rnavClose', 'Close');
      pill.appendChild(closeBtn);

      if (pill.style) {
        const vw = Number(win?.innerWidth) || 1200;
        const vh = Number(win?.innerHeight) || 800;
        const rect = typeof anchorEl?.getBoundingClientRect === 'function' ? anchorEl.getBoundingClientRect() : null;
        const rawX = Number.isFinite(anchorEv?.clientX) ? anchorEv.clientX : rect ? rect.left + 12 : 24;
        const rawY = Number.isFinite(anchorEv?.clientY) ? anchorEv.clientY - 40 : rect ? rect.top - 36 : 24;
        Object.assign(pill.style, {
          position: 'fixed',
          left: `${Math.max(12, Math.min(vw - 290, Math.round(rawX)))}px`,
          top: `${Math.max(12, Math.min(vh - 88, Math.round(rawY)))}px`,
          zIndex: '2147483050',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '4px 8px',
          borderRadius: '999px',
          border: '1px solid var(--border,rgba(148,163,184,0.3))',
          background: 'var(--popover,var(--card,#18181f))',
          color: 'var(--foreground,#f2f2f5)',
          boxShadow: '0 8px 24px -8px rgba(0,0,0,0.45)',
        });
      }

      doc.body.appendChild(pill);
      omniPillEl = pill;
      return true;
    }

    function handleConversationTextAction(ev) {
      if (destroyed || !enabled || !doc) return;
      const target = ev?.target;
      if (!target || target.nodeType !== 1) return;
      if (omniPillEl && (target === omniPillEl || omniPillEl.contains?.(target) || target.closest?.(`[data-testid="${OMNI_PILL_TESTID}"]`))) {
        return;
      }
      if (isOwnedNode(target) || checkEditable(target)) {
        removeOmniPill();
        return;
      }
      if (target.closest?.('a, button')) {
        removeOmniPill();
        return;
      }
      const msgHost = target.closest?.(
        '[data-testid="agent-response"], [data-testid="planner-response-text"], [data-testid="user-message-bubble"]'
      );
      if (!msgHost) return;

      let candidate = '';
      try {
        const sel = typeof win?.getSelection === 'function' ? win.getSelection() : typeof doc?.getSelection === 'function' ? doc.getSelection() : null;
        const selText = String(sel?.toString?.() || '').trim();
        if (selText && selText.length <= 2000) candidate = selText;
      } catch {}

      if (!candidate && ev?.type === 'click') {
        const elText = String(target.textContent || '').trim();
        if (elText.length > 0 && elText.length <= 280) candidate = elText;
      }

      if (!candidate) return;
      const hits = extractPlainLinksAndPaths(candidate);
      if (hits.length > 0) {
        renderOmniPill(hits, ev, target);
      } else {
        removeOmniPill();
      }
    }

    function hasHigherDialogOpen() {
      if (!doc || typeof doc.querySelectorAll !== 'function') return false;
      const sels = [
        '[data-testid="ag-sag-pl-backdrop"]',
        '[data-testid="ag-sg-vault-overlay"]',
        '[data-testid="ag-sag-vault-backdrop"]',
        '[data-testid="ag-sag-shortcuts-modal"]',
        '[data-testid="ag-sag-drawer"]',
        '.ag-sag-drawer',
      ];
      for (const sel of sels) {
        const list = doc.querySelectorAll(sel) || [];
        for (let i = 0; i < list.length; i += 1) {
          const n = list[i];
          if (n && n.isConnected !== false && !n.hidden && n.getAttribute?.('hidden') === null && n.style?.display !== 'none') return true;
        }
      }
      return false;
    }

    function onKeyDown(ev) {
      if (destroyed || !enabled) return;
      if (ev?.defaultPrevented || ev?.isComposing || ev?.keyCode === 229) return;
      if (hasHigherDialogOpen()) return;
      const key = String(ev?.key || '');
      if (key === 'Escape') {
        if (omniPillEl) {
          removeOmniPill();
          ev.preventDefault?.();
          ev.stopPropagation?.();
          return;
        }
        if (mermaidModalEl) {
          closeMermaidModal();
          ev.preventDefault?.();
          ev.stopPropagation?.();
          return;
        }
        if (outlineOpen) {
          removeOutline();
          ev.preventDefault?.();
          ev.stopPropagation?.();
          return;
        }
      }
      if (mermaidModalEl && mermaidModalEl.isConnected !== false) {
        if (key === 'Tab') {
          if (typeof coexist?.trapDialogTab === 'function') {
            coexist.trapDialogTab(doc, mermaidModalEl, ev, 'button, input, textarea, select, [tabindex]');
          } else {
            const focusables = Array.from(
              mermaidModalEl.querySelectorAll?.('button, input, textarea, select, [tabindex]') || []
            ).filter((n) => !n.disabled && !n.hidden && n.getAttribute?.('tabindex') !== '-1');
            if (focusables.length > 0) {
              const cur = focusables.indexOf(doc.activeElement);
              const next = ev?.shiftKey
                ? (cur <= 0 ? focusables.length - 1 : cur - 1)
                : (cur < 0 || cur >= focusables.length - 1 ? 0 : cur + 1);
              ev.preventDefault?.();
              ev.stopPropagation?.();
              try { focusables[next]?.focus?.(); } catch {}
            }
          }
          return;
        }
        const inMermaidTarget =
          !ev?.target ||
          ev.target === doc.body ||
          ev.target === doc.documentElement ||
          ev.target === mermaidModalEl ||
          Boolean(mermaidModalEl.contains?.(ev.target));
        if (inMermaidTarget && !checkEditable(ev?.target) && typeof mermaidApplyScale === 'function') {
          if (key === '+' || key === '=') {
            ev.preventDefault?.();
            ev.stopPropagation?.();
            mermaidApplyScale(mermaidZoomScale + 0.25);
            return;
          }
          if (key === '-' || key === '_') {
            ev.preventDefault?.();
            ev.stopPropagation?.();
            mermaidApplyScale(mermaidZoomScale - 0.25);
            return;
          }
          if (key === '0') {
            ev.preventDefault?.();
            ev.stopPropagation?.();
            mermaidApplyScale(1);
            return;
          }
        }
        return;
      }
      if (!ev?.altKey || ev?.ctrlKey || ev?.metaKey || ev?.shiftKey) return;
      if (checkEditable(ev?.target)) return;
      if (syncPrismYieldState()) return;
      if (key === 'ArrowUp') {
        if (jumpRelative(-1)) {
          ev.preventDefault?.();
          ev.stopPropagation?.();
        }
      } else if (key === 'ArrowDown') {
        if (jumpRelative(1)) {
          ev.preventDefault?.();
          ev.stopPropagation?.();
        }
      } else if (key.toLowerCase() === 'f' || String(ev?.code || '') === 'KeyF') {
        if (openOutlineSearch()) {
          ev.preventDefault?.();
          ev.stopPropagation?.();
        }
      }
    }

    function scheduleSync() {
      if (destroyed || !enabled) return;
      if (observerTimer) {
        clearTimeout(observerTimer);
        observerTimer = null;
      }
      const delayMs = isStreamingNow() ? 350 : 200;
      observerTimer = setTimeout(() => {
        observerTimer = null;
        if (destroyed || !enabled) return;
        if (coexist?.isWindowHibernated?.(doc, win, false)) return;
        scanCodeBlocks();
        scanMermaidDiagrams();
        renderRail();
      }, delayMs);
      observerTimer?.unref?.();
    }

    function attachListeners() {
      if (!doc || keydownOff) return;
      doc.addEventListener?.('keydown', onKeyDown, true);
      keydownOff = () => doc.removeEventListener?.('keydown', onKeyDown, true);

      if (ctxSrc?.findPaneRootForNode) {
        const onPaneFocus = (ev) => {
          if (destroyed || !enabled || !ev?.target || isOwnedNode(ev.target)) return;
          const pane = ctxSrc.findPaneRootForNode(ev.target, doc);
          if (pane && pane !== activePaneEl) {
            activePaneEl = pane;
            handleViewportOrPaneResize();
          }
        };
        doc.addEventListener?.('pointerdown', onPaneFocus, true);
        doc.addEventListener?.('focusin', onPaneFocus, true);
        paneTrackOff = () => {
          doc.removeEventListener?.('pointerdown', onPaneFocus, true);
          doc.removeEventListener?.('focusin', onPaneFocus, true);
        };
      }

      if (!omniOff) {
        const onOutsidePointer = (ev) => {
          if (!omniPillEl || destroyed) return;
          const tgt = ev?.target;
          if (tgt && (tgt === omniPillEl || omniPillEl.contains?.(tgt) || tgt.closest?.(`[data-testid="${OMNI_PILL_TESTID}"]`))) {
            return;
          }
          removeOmniPill();
        };
        doc.addEventListener?.('pointerdown', onOutsidePointer, true);
        doc.addEventListener?.('mouseup', handleConversationTextAction, false);
        doc.addEventListener?.('click', handleConversationTextAction, false);
        omniOff = () => {
          doc.removeEventListener?.('pointerdown', onOutsidePointer, true);
          doc.removeEventListener?.('mouseup', handleConversationTextAction, false);
          doc.removeEventListener?.('click', handleConversationTextAction, false);
        };
      }

      if (!resizeOff && win && typeof win.addEventListener === 'function') {
        const onViewportChange = () => handleViewportOrPaneResize();
        win.addEventListener('resize', onViewportChange);
        win.addEventListener('scroll', onViewportChange, { passive: true });
        doc.addEventListener?.('scroll', onViewportChange, { passive: true, capture: true });
        resizeOff = () => {
          win.removeEventListener?.('resize', onViewportChange);
          win.removeEventListener?.('scroll', onViewportChange);
          doc.removeEventListener?.('scroll', onViewportChange, true);
        };
      }

      if (options.autoObserve !== false && doc.body) {
        const bus = coexist?.getDomMutationBus?.(doc, win);
        if (bus && typeof bus.subscribe === 'function') {
          try {
            domBusUnsub = bus.subscribe(
              'reading-nav',
              (_records, meta) => {
                if (!enabled || destroyed) return;
                if (!meta?.woken && coexist?.isWindowHibernated?.(doc, win, false)) return;
                scheduleSync();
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
                if (!isOwnedNode(rec?.target)) {
                  const added = Array.from(rec?.addedNodes || []);
                  const removed = Array.from(rec?.removedNodes || []);
                  const allOwned =
                    (added.length > 0 || removed.length > 0) &&
                    added.every(isOwnedNode) &&
                    removed.every(isOwnedNode);
                  return !allOwned;
                }
                return false;
              });
              if (!hasExternal) return;
            }
            scheduleSync();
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
      if (paneTrackOff) {
        try { paneTrackOff(); } catch {}
        paneTrackOff = null;
      }
      if (omniOff) {
        try { omniOff(); } catch {}
        omniOff = null;
      }
      if (resizeOff) {
        try { resizeOff(); } catch {}
        resizeOff = null;
      }
      clearConvResizeObserver();
      if (domBusUnsub) {
        try { domBusUnsub(); } catch {}
        domBusUnsub = null;
      }
      if (domObserver) {
        try { domObserver.disconnect(); } catch {}
        domObserver = null;
      }
    }

    function sync() {
      if (destroyed) return;
      if (!enabled) {
        removeOmniPill();
        restoreModifiedDetails();
        cleanupEnhancedCodeBlocks();
        cleanupMermaidButtons();
        removeRail();
        return;
      }
      scanCodeBlocks();
      scanMermaidDiagrams();
      renderRail();
    }

    function setEnabled(next) {
      if (destroyed) return;
      const val = Boolean(next);
      if (val === enabled) {
        if (enabled) sync();
        return;
      }
      enabled = val;
      if (enabled) {
        attachListeners();
        sync();
      } else {
        detachListeners();
        clearPulse();
        removeOmniPill();
        restoreModifiedDetails();
        cleanupEnhancedCodeBlocks();
        cleanupMermaidButtons();
        removeRail();
        railYielded = false;
      }
    }

    function setCollapseLines(nextLines) {
      collapseLines = clampCollapseLines(nextLines);
      if (enabled && !destroyed) scanCodeBlocks();
      return collapseLines;
    }

    function getDebugState() {
      return {
        enabled,
        destroyed,
        collapseLines,
        enhancedCodeBlocks: enhancedCount,
        foldedCodeBlocks: foldedCount,
        mermaidCount: mermaidBtns.size,
        mermaidModalOpen: Boolean(mermaidModalEl && mermaidModalEl.isConnected !== false),
        outlineOpen: Boolean(outlineOpen && outlineEl && outlineEl.isConnected !== false),
        omniPillOpen: Boolean(omniPillEl && omniPillEl.isConnected !== false),
        railMounted: Boolean(railEl && railEl.isConnected !== false),
        railYielded,
        currentTurnIndex,
      };
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      enabled = false;
      detachListeners();
      clearPulse();
      removeOmniPill();
      restoreModifiedDetails();
      cleanupEnhancedCodeBlocks();
      cleanupMermaidButtons();
      removeRail();
      coexist?.releaseCoreStyle?.(styleState);
      activePaneEl = null;
      railYielded = false;
    }

    if (enabled) {
      attachListeners();
      sync();
    }

    return {
      sync,
      setEnabled,
      setCollapseLines,
      jumpToTurn,
      jumpRelative,
      scrollToBottom,
      openOutlineSearch,
      toggleFoldAllStepsAndCode,
      openMermaidZoom,
      getDebugState,
      destroy,
    };
  }

  return {
    RAIL_TESTID,
    OMNI_PILL_TESTID,
    CODE_BAR_ATTR,
    CODE_FOLDED_ATTR,
    CODE_ENHANCED_ATTR,
    DEFAULT_COLLAPSE_LINES,
    clampCollapseLines,
    countCodeLines,
    extractPlainLinksAndPaths,
    createReadingNavController,
  };
});
