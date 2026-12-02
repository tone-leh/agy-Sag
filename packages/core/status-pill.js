// agy-Sag — Unified Segmented Status Capsule HUD & Prism Context Embed (UMD, zero runtime deps)
// Seamless dual-mode architecture (Less is More):
//   1) With Obsidian Prism (#ag-prism-pulse-bar open Shadow DOM #context-card):
//      - ZERO extra top-level pill on the composer footer!
//      - Embeds read-only Auto-Compact %, Clean Restart, HUD chips & Settings link inside Prism's Context Card
//   2) Standalone (no Obsidian Prism):
//      - Renders a unified multi-segment HUD capsule in .agy-composer-footer + serene read-only quick card
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSgStatusPill = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function (globalRoot) {
  'use strict';

  const PILL_TESTID = 'ag-sg-status-pill';
  const CARD_TESTID = 'ag-sg-status-card';
  const PRISM_SEC_TESTID = 'ag-sg-pv-sec';
  const PRISM_STYLE_ID = 'ag-sg-pv-style';

  function resolveDep(globalKey, relPath) {
    if (globalRoot && globalRoot[globalKey]) return globalRoot[globalKey];
    if (typeof require === 'function') return require(relPath);
    return null;
  }

  const contextPctLabel = (pct) => pct > 100 ? '>100' : pct;

  function computeTone(snap, cfg, watchdog) {
    if (watchdog?.stalled && !watchdog?.stallDismissed) return 'warn';
    const pct = snap && typeof snap.usedPct === 'number' ? snap.usedPct : null;
    if (pct === null) return 'idle';
    if (pct >= 100) return 'danger';
    const th = cfg?.compactThreshold === 'off' ? 85 : Number(cfg?.compactThreshold) || 80;
    if (pct >= th) return 'warn';
    if (pct >= Math.max(55, th - 12)) return 'warm';
    return 'ok';
  }

  function formatTpl(tpl, vars = {}) {
    let out = String(tpl || '');
    for (const [k, v] of Object.entries(vars)) {
      out = out.split(`{${k}}`).join(String(v ?? ''));
    }
    return out;
  }

  function formatDurationMMSS(sec) {
    const total = Math.max(0, Math.round(Number(sec) || 0));
    const m = Math.floor(total / 60);
    const s = String(total % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function formatDataSourceLabel(source) {
    const key = String(source || '').trim().toLowerCase();
    if (key === 'host-bridge' || key === 'bridge-estimate' || key === 'pulse-dom') return 'Prism';
    if (key === 'nov-xray') return 'NOV X-Ray';
    if (key === 'local-disk') return 'Local Disk';
    if (key === 'dom-est' || key === 'dom-estimate') return 'Page Est';
    return null;
  }

  function pickActiveQuotaGroup(groups, modelText) {
    const model = String(modelText || '');
    const id = /argon/i.test(model) ? 'argon'
      : /claude|anthropic|sonnet|opus|haiku|gpt|openai/i.test(model) ? 'claude'
      : /gemini|google/i.test(model) ? 'gemini' : '';
    return id ? groups.find((group) => group.id === id) || null : groups.find((group) => group.id === 'gemini') || groups[0] || null;
  }

  function quotaRows(summary, observed, model, selectedId = '', now = Date.now(), buckets = null) {
    const groups = Array.isArray(summary?.groups) ? summary.groups.filter(Boolean) : [];
    const group = groups.find((item) => item.id === selectedId) || pickActiveQuotaGroup(groups, model);
    const fetchedAt = Number(summary?.fetchedAt) || 0;
    const rows = ['5h', 'weekly'].map((window) => {
      const bucket = window === '5h' ? group?.fiveHour : group?.weekly;
      if (bucket) {
        const remaining = bucket.remainingPct ?? (Number.isFinite(bucket.remainingFraction) ? bucket.remainingFraction * 100 : null);
        const resetAt = Date.parse(bucket.resetAt || '') || (fetchedAt && bucket.resetInMs > 0 ? fetchedAt + bucket.resetInMs : 0);
        const waiting = resetAt > 0 && resetAt <= now;
        return {
          window, source: 'host', updatedAt: fetchedAt, resetAt,
          remaining: !waiting && Number.isFinite(remaining) ? Math.max(0, Math.min(100, Math.round(remaining))) : null,
          state: waiting ? 'waiting' : '',
        };
      }
      const obsWin = !groups.length ? (buckets?.[window] || (observed?.bucket === window ? observed : null)) : null;
      if (obsWin) {
        const resetAt = obsWin.resetAt || 0;
        const waiting = resetAt > 0 && resetAt <= now;
        const remaining = obsWin.balanceKnown ? obsWin.observedPct : null;
        return {
          window, source: 'observed', updatedAt: obsWin.observedAt || 0, resetAt,
          remaining: !waiting && Number.isFinite(remaining) ? 100 - remaining : null,
          state: waiting ? 'waiting' : obsWin.rateLimited ? 'limited' : '',
        };
      }
      return { window, remaining: null };
    });
    return { groups, group, rows };
  }

  function formatTime(ms, lang) {
    const minutes = Math.ceil(ms / 60000);
    const units = minutes >= 1440 ? [[1440, 'day'], [60, 'hour']] : [[60, 'hour'], [1, 'minute']];
    return units.map(([size, unit], i) => {
      const n = Math.floor((i ? minutes % units[0][0] : minutes) / size);
      return n ? new Intl.NumberFormat(lang, { style: 'unit', unit, unitDisplay: 'short' }).format(n) : '';
    }).filter(Boolean).join(' ');
  }

  function remainingTone(pct) {
    if (pct <= 15) return 'danger';
    if (pct <= 35) return 'warn';
    return 'ok';
  }

  function computeHudSegments({
    cfg = {},
    snap = null,
    watchdog = null,
    quota = null,
    quotaSummary = null,
    selectedQuotaGroupId = '',
    activeModel = '',
    queue = null,
    bookmarkCount = 0,
    autoAccept = null,
    nov = null,
    strings = {},
    sagStrings = null,
    statusStrings = null,
    now = Date.now(),
    formatTokens = null,
  } = {}) {
    const mods = cfg?.modules || {};
    const segs = [];

    // 1. ctx segment
    if (mods.compactGuard && snap && typeof snap.usedPct === 'number' && Number.isFinite(snap.usedPct)) {
      const pct = Math.max(0, Math.min(100, Math.round(snap.usedPct)));
      const fmt = typeof formatTokens === 'function' ? formatTokens : (n) => String(n ?? '—');
      const used = fmt(snap.usedTokens);
      const max = fmt(snap.maxTokens);
      const labelPct = contextPctLabel(snap.usedPct);
      const ctxTitle = `${strings.cardContextLabel || 'Context'}: ${labelPct}% (${used} / ${max})`;
      segs.push({
        id: 'ctx',
        text: `${labelPct}%`,
        shortText: `${labelPct}%`,
        label: statusStrings ? formatTpl(statusStrings.context, { pct: labelPct }) : ctxTitle,
        tone: computeTone(snap, cfg, watchdog),
        title: ctxTitle,
        pct,
      });
    }

    // 2. eta / stall segment
    if (mods.sessionWatchdog && watchdog) {
      if (watchdog.stalled && !watchdog.stallDismissed) {
        const time = formatDurationMMSS(watchdog.stalledForSec);
        const text = formatTpl(strings.hudStallShort || 'Stalled {time}', { time });
        segs.push({
          id: 'eta',
          text,
          tone: 'warn',
          title: text,
        });
      }
    }

    if (mods.quotaPulse) {
      const targetGroupId = typeof selectedQuotaGroupId === 'string' ? selectedQuotaGroupId : '';
      const { group, rows } = quotaRows(quotaSummary, quota?.observed, activeModel, targetGroupId, now, quota?.buckets);
      const gPrefix = targetGroupId && (group?.shortName || group?.displayName) ? `${group.shortName || group.displayName} · ` : '';
      for (const row of rows) {
        if (row.state !== 'limited' && row.remaining === null) continue;
        const weekly = row.window === 'weekly';
        const label = weekly ? statusStrings?.week || 'Weekly quota' : statusStrings?.five || '5-hour quota';
        const shortUnit = weekly ? '7d' : '5h';
        const shortText = row.state === 'limited' ? `${shortUnit} !` : row.state === 'waiting' ? `${shortUnit} ↻` : `${shortUnit} ${row.remaining}%`;
        const value = row.state === 'limited' ? statusStrings?.limited || 'Limit reached'
          : row.state === 'waiting' ? statusStrings?.waiting || 'Pending'
          : formatTpl(statusStrings?.remain || '{pct}% remaining', { pct: row.remaining });
        const title = [`${gPrefix}${label}`, value, row.source === 'observed' ? statusStrings?.observed : ''].filter(Boolean).join(' · ');
        segs.push({
          id: weekly ? 'quota-7d' : 'quota',
          text: `${gPrefix}${label} ${value}`,
          shortText: `${gPrefix}${shortText}`,
          title,
          tone: row.state === 'limited' ? 'danger' : row.state === 'waiting' ? 'idle' : remainingTone(row.remaining),
        });
      }
    }

    // 4. queue segment
    const qCount = Number(queue?.itemCount) || 0;
    if (mods.promptQueue && qCount > 0) {
      const base = formatTpl(strings.hudQueueShort || 'Queue {n}', { n: qCount });
      const text = queue?.paused ? `${base} ⏸` : base;
      segs.push({
        id: 'queue',
        text,
        tone: queue?.paused ? 'warn' : 'idle',
        title: text,
      });
    }

    // 5. bookmarks segment
    const bmCount = Number(bookmarkCount) || 0;
    if (mods.outlineBookmarks && bmCount > 0) {
      const text = `★${bmCount}`;
      segs.push({
        id: 'bookmarks',
        text,
        tone: 'idle',
        title: `${strings.cardBookmarksLabel || 'Bookmarks'}: ${bmCount}`,
      });
    }

    // 6. autoAccept segment
    if (mods.safeAutoAccept && autoAccept && autoAccept.enabled && !autoAccept.paused) {
      const effectiveDryRun = Boolean(autoAccept.effectiveDryRun ?? (autoAccept.dryRun || autoAccept.hasHostVerifier === false));
      const text = effectiveDryRun
        ? (strings.hudAutoAcceptDryRun || 'Dry-run')
        : (strings.hudAutoAcceptShort || 'Auto-OK');
      segs.push({
        id: 'autoAccept',
        text,
        tone: effectiveDryRun ? 'idle' : 'warm',
        title: text,
      });
    }

    // 7. nov segment: stay restrained in idle state; only surface when there is a pending alert/event
    if (nov && nov.connected) {
      const on = Number(nov.enabledCount) || 0;
      const total = Number(nov.total) || 13;
      const locked = Boolean(nov.specWriteLocked);
      const drifted = Math.max(0, Number(nov.memDrifted) || 0);
      const blocked = Math.max(0, Number(nov.guardBlocked) || 0);
      const forceAsk = Math.max(0, Number(nov.guardForceAsk) || 0);
      const radarAwaiting = Math.max(0, Number(nov.radarAwaiting) || 0);
      const verifyFail = Boolean(nov.verifyFailed);
      const verifyBlocked = Boolean(nov.verifyBlocked);
      const healthScore = typeof nov.healthScore === 'number' && Number.isFinite(nov.healthScore) ? nov.healthScore : null;
      const hasPendingEvent = locked || verifyBlocked || verifyFail || drifted > 0 || radarAwaiting > 0 || forceAsk > 0;
      if (hasPendingEvent) {
        const novStr = sagStrings && typeof sagStrings === 'object' ? sagStrings : {};
        let text = novStr.hudNovAlertShort || strings.hudNovAlert || 'agy-NOV alert';
        const tone = 'warn';
        if (locked) {
          text = novStr.hudNovSpecLockShort || strings.hudNovSpecLockShort || 'Spec lock';
        } else if (verifyBlocked) {
          text = novStr.hudNovVerifyBlockedShort || strings.hudNovVerifyBlockedShort || 'Verify blocked';
        } else if (verifyFail) {
          text = novStr.hudNovVerifyFailShort || strings.hudNovVerifyFailShort || 'Check failed';
        } else if (drifted > 0) {
          text = formatTpl(novStr.hudNovDriftShort || strings.hudNovDriftShort || '{n} memories to review', { n: drifted });
        } else if (radarAwaiting > 0 || forceAsk > 0) {
          text = formatTpl(novStr.hudNovPendingShort || strings.hudNovPendingShort || '{n} pending', { n: radarAwaiting + forceAsk });
        }
        const extras = [];
        if (locked) extras.push(novStr.hudNovSpecLock || 'Spec Lock');
        if (verifyBlocked) extras.push(novStr.hudNovVerifyBlocked || 'Verify blocked');
        else if (verifyFail) extras.push(novStr.hudNovVerifyFail || 'Verify fail');
        if (drifted > 0) extras.push(formatTpl(novStr.hudNovMemDrift || 'Mem drift {n}', { n: drifted }));
        if (radarAwaiting > 0) extras.push(formatTpl(novStr.hudNovAwaiting || 'Awaiting {n}', { n: radarAwaiting }));
        if (blocked > 0) extras.push(formatTpl(novStr.hudNovGuardBlocked || 'Guard blocked {n}', { n: blocked }));
        if (forceAsk > 0) extras.push(formatTpl(novStr.hudNovGuardConfirm || 'Guard confirm {n}', { n: forceAsk }));
        if (healthScore !== null) extras.push(formatTpl(novStr.hudNovHealth || 'Health {n}', { n: healthScore }));
        const baseTitle = formatTpl(strings.hudNovTitle || 'agy-NOV connected', { on, total });
        segs.push({
          id: 'nov',
          text,
          tone,
          title: extras.length ? `${baseTitle} · ${extras.join(' · ')}` : baseTitle,
        });
      }
    }

    // 8. brand fallback
    if (segs.length === 0) {
      segs.push({
        id: 'brand',
        text: strings.brandShort || 'agy-Sag',
        tone: 'idle',
        title: strings.pillEntryTitle || 'agy-Sag',
      });
    }

    return segs;
  }

  const PRISM_SHADOW_CSS =
    '#context-card[data-ag-pulse-vial-mode="vial"] .ag-sg-pv-sec{grid-column:2;}' +
    '.ag-sg-pv-sec{padding-top:8px;border-top:1px solid var(--d);display:grid;gap:6px;color:var(--f);font-size:11px;}' +
    '.ag-sg-pv-head,.ag-sg-pv-title-wrap,.ag-sg-pv-hud,.ag-sg-card-choice{display:flex;align-items:center;flex-wrap:wrap;gap:5px;}' +
    '.ag-sg-pv-head{justify-content:space-between;}.ag-sg-pv-title{font-weight:600;}' +
    '.ag-sg-pv-act,.ag-sg-pv-link,.ag-sg-pv-bm,.ag-sg-card-choice button{border:1px solid var(--d);border-radius:6px;padding:2px 6px;background:var(--ct);color:inherit;font:inherit;cursor:pointer;}' +
    '.ag-sg-pv-chip{color:var(--mu);}.ag-sg-pv-chip+.ag-sg-pv-chip::before{content:"·";margin-right:4px;opacity:.55;}' +
    '.ag-sg-pv-chip[data-tone="warn"],.ag-sg-pv-chip[data-tone="warm"]{color:var(--w,#d97706);}.ag-sg-pv-chip[data-tone="danger"]{color:var(--e,#dc2626);}' +
    '.ag-sg-pv-details{font-size:11px;}.ag-sg-pv-details>summary{cursor:pointer;color:var(--mu);list-style:none;display:inline-flex;align-items:center;gap:4px;}.ag-sg-pv-details>summary::before{content:"▸";font-size:10px;opacity:.8;}.ag-sg-pv-details[open]>summary::before{content:"▾";}' +
    '.ag-sg-pv-details>summary:focus-visible{outline:2px solid var(--p,#2563eb);border-radius:4px;}.ag-sg-pv-details-acts{display:flex;flex-wrap:wrap;gap:5px;padding-top:5px;}' +
    '.ag-sg-card-choice>div{flex-basis:100%;}';

  function createStatusPillController(options = {}) {
    const win = options.win || globalRoot;
    const doc = options.doc || win?.document || null;
    const coexist = options.coexist || resolveDep('__agSgCoexist', './coexist.js');
    const ctxSrc = options.contextSource || resolveDep('__agSgContextSource', './context-source.js');
    const i18n = options.i18n || resolveDep('__agSgI18n', './i18n.js');
    const styles = options.styles || resolveDep('__agSgStyles', './styles.js');

    let destroyed = false;
    let cardOpen = false;
    let activePaneEl = null;
    let wrapEl = null;
    let pillBtn = null;
    let segsEl = null;
    let cardEl = null;
    const styleState = {};
    let embeddedShadowHosts = new Set();
    let lastSegments = [];
    let lastBreakdownCache = null;
    let selectedQuotaGroupId = '';
    let footerHost, resizeObserver, resetTimer, choiceEl;
    let cardSignature = '';
    let previousLiquid = null;
    let lastState = {};
    const listeners = [];

    const getConfig = () => (typeof options.getConfig === 'function' ? options.getConfig() : coexist.DEFAULT_CONFIG);
    const getLang = () => (typeof options.getLang === 'function' ? i18n.normalizeLang(options.getLang()) : i18n.detectLang(doc, win));
    const S = () => i18n.getStrings(getLang());
    const A = () => i18n.getStatusStrings(getLang());
    const now = options.now || Date.now;
    const getScope = () => (ctxSrc.resolveActivePaneScope ? ctxSrc.resolveActivePaneScope(doc, activePaneEl) : doc);
    const mk = (tag, cls, txt, attrs) => coexist.el(doc, tag, cls, txt, attrs);
    const mkBtn = (cls, txt, attrs, fn) => coexist.btn(doc, cls, txt, attrs, fn, 1);

    function ensureStyle() {
      if (typeof coexist?.ensureCoreStyle === 'function') {
        coexist.ensureCoreStyle(doc, styles, styleState);
        return;
      }
      if (!doc || !styles) return;
      if (doc.getElementById?.(styles.STYLE_ID)) return;
      const el = doc.createElement('style');
      el.id = styles.STYLE_ID;
      el.textContent = styles.CORE_CSS;
      coexist.markOwnedNoTranslate(el);
      (doc.head || doc.documentElement || doc.body)?.appendChild?.(el);
      styleState.createdStyleEl = el;
    }

    function removeStandalonePill() {
      close();
      resizeObserver?.disconnect();
      footerHost?.classList?.remove?.('ag-sg-pill-host-rel');
      footerHost = null;
      try { cardEl?.remove?.(); } catch {}
      try { wrapEl?.remove?.(); } catch {}
      wrapEl = pillBtn = segsEl = cardEl = null;
    }

    function isElementTreeVisible(node) {
      let cur = node;
      while (cur && cur.nodeType === 1) {
        if (cur.isConnected === false || cur.hidden || cur.getAttribute?.('aria-hidden') === 'true') return false;
        if (cur.style?.display === 'none' || cur.style?.visibility === 'hidden') return false;
        try {
          const cs = win?.getComputedStyle?.(cur);
          if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0')) return false;
        } catch {}
        cur = cur.parentElement;
      }
      return true;
    }

    function findFooterHost(scope = getScope()) {
      if (!doc) return null;
      const root = scope && scope.isConnected !== false && isElementTreeVisible(scope) ? scope : doc;
      const pick = (container, sel) => {
        if (!container || typeof container.querySelectorAll !== 'function') return null;
        const nodes = container.querySelectorAll(sel) || [];
        for (let i = 0; i < nodes.length; i += 1) {
          const n = nodes[i];
          if (!ctxSrc?.isSidebarOrAuxiliaryNode?.(n) && isElementTreeVisible(n)) return n;
        }
        return null;
      };
      return (
        pick(root, '.agy-composer-footer') ||
        pick(root, '[data-testid="agent-input-box"] .composer-foot') ||
        (root !== doc ? pick(doc, '.agy-composer-footer') || pick(doc, '[data-testid="agent-input-box"] .composer-foot') : null)
      );
    }

    function findPrismPulseHosts() {
      if (!doc || typeof doc.querySelectorAll !== 'function') return [];
      const hosts = Array.from(
        doc.querySelectorAll('#ag-prism-pulse-bar, [data-ag-prism-pulse-bar="true"], #ag-pulse-status-bar, [data-ag-pulse-bar="true"]') || []
      );
      const visible = hosts.filter((h) => Boolean(h && h.isConnected !== false && isElementTreeVisible(h)));
      if (!visible.length) return [];
      const scope = getScope();
      if (scope && scope !== doc) {
        if (!isElementTreeVisible(scope)) return [];
        return visible.filter((h) => scope.contains?.(h));
      }
      return visible;
    }

    function closePrismContextCard(sr) {
      try {
        const card = sr?.getElementById?.('context-card');
        if (card) card.hidden = true;
        const chip = sr?.querySelector?.('.chip[data-card="context"], .chip[aria-expanded="true"]');
        if (chip) chip.setAttribute?.('aria-expanded', 'false');
      } catch {}
    }

    function buildNovInput(cfg) {
      if (lastState.nov && typeof lastState.nov === 'object') {
        return lastState.nov;
      }
      const connected = Boolean(
        lastState.synergyConnected || (typeof options.novSynergy?.isConnected === 'function' && options.novSynergy.isConnected())
      );
      const ns = options.novSynergy?.getState?.();
      const nf = options.novSynergy?.getFeed?.();
      return {
        connected,
        enabledCount: Number(ns?.enabledCount) || 0,
        total: 13,
        specWriteLocked: Boolean(nf?.spec?.writeLockActive),
        memDrifted: Number(nf?.mem?.driftedCount) || 0,
        guardBlocked: Number(nf?.guard?.blockedCount) || 0,
        guardForceAsk: Number(nf?.guard?.forceAskCount) || 0,
        verifyFailed: nf?.verify?.lastStatus === 'fail',
        radarAwaiting: Number(nf?.radar?.awaitingCount) || 0,
      };
    }

    function detectActiveModelLabel() {
      try {
        const scope = getScope();
        const el =
          scope?.querySelector?.('[data-testid="model-selector-trigger"]') ||
          doc?.querySelector?.('[data-testid="model-selector-trigger"]');
        return `${el?.textContent || ''} ${el?.getAttribute?.('aria-label') || ''}`.trim();
      } catch {
        return '';
      }
    }

    function getCurrentSegments(cfg, strings) {
      return computeHudSegments({
        cfg,
        snap: lastState.snap,
        watchdog: lastState.watchdog,
        quota: lastState.quota,
        quotaSummary: lastState.quotaSummary,
        selectedQuotaGroupId,
        activeModel: detectActiveModelLabel(),
        queue: lastState.queue,
        bookmarkCount: lastState.bookmarkCount,
        autoAccept: lastState.autoAccept,
        nov: buildNovInput(cfg),
        strings,
        statusStrings: A(),
        now: now(),
        sagStrings: typeof i18n.getSagStrings === 'function' ? i18n.getSagStrings(getLang()) : null,
        formatTokens: ctxSrc?.formatTokens,
      });
    }

    function syncPrismContextCards(cfg, strings) {
      const hosts = findPrismPulseHosts();
      const hostSet = new Set(hosts);
      for (const oldHost of Array.from(embeddedShadowHosts)) {
        if (!hostSet.has(oldHost) || oldHost?.isConnected === false || !oldHost?.shadowRoot) {
          try {
            const oldSr = oldHost?.shadowRoot;
            oldSr?.getElementById?.(PRISM_STYLE_ID)?.remove?.();
            oldSr?.querySelectorAll?.(`[data-testid="${PRISM_SEC_TESTID}"]`)?.forEach?.((n) => n.remove?.());
          } catch {}
          embeddedShadowHosts.delete(oldHost);
        }
      }

      let embeddedCount = 0;
      const bmCount = Number(lastState.bookmarkCount) || 0;
      const thText = cfg.compactThreshold === 'off' ? strings.cfgThresholdOff : `${cfg.compactThreshold}%`;
      const chipSegs = lastSegments.filter((seg) => seg.id !== 'ctx' && seg.id !== 'bookmarks' && seg.id !== 'brand');
      const sig = JSON.stringify([
        thText,
        bmCount,
        Boolean(options.onOpenVault),
        Boolean(options.onCleanRestart),
        chipSegs.map((s) => `${s.id}:${s.text}:${s.tone}`),
        strings.pvAutoCompactTitle,
        A().restart,
        strings.cardOpenSettingsBtn || '',
      ]);

      for (const host of hosts) {
        const sr = host?.shadowRoot;
        if (!sr || typeof sr.getElementById !== 'function') continue;
        const ctxCard = sr.getElementById('context-card');
        if (!ctxCard) continue;

        // Ensure scoped Shadow DOM style
        let st = sr.getElementById(PRISM_STYLE_ID);
        if (!st) {
          st = coexist.markOwnedNoTranslate(doc.createElement('style'));
          st.id = PRISM_STYLE_ID;
          st.textContent = PRISM_SHADOW_CSS;
          sr.appendChild(st);
        } else if (st.textContent !== PRISM_SHADOW_CSS) {
          st.textContent = PRISM_SHADOW_CSS;
        }

        // Reuse or create embedded section right before #context-note inside #context-card
        let sec = ctxCard.querySelector?.(`[data-testid="${PRISM_SEC_TESTID}"]`) || null;
        if (!sec) {
          sec = coexist.markOwnedNoTranslate(doc.createElement('section'));
          sec.className = 'ag-sg-pv-sec';
          sec.setAttribute('data-testid', PRISM_SEC_TESTID);
          const note = sr.getElementById('context-note');
          if (note && note.parentElement === ctxCard && typeof ctxCard.insertBefore === 'function') {
            ctxCard.insertBefore(sec, note);
          } else {
            ctxCard.appendChild(sec);
          }
        }

        if (choiceEl?.parentElement === sec || sec._agSig === sig) {
          embeddedShadowHosts.add(host);
          embeddedCount += 1;
          continue;
        }

        const prevDetailsOpen = Boolean(sec.querySelector?.('details')?.open);
        const focusedDet = sr.activeElement?.getAttribute?.('data-ag-sg-pv-details') ? '1' : null;
        const focusedAct = sr.activeElement && sec.contains?.(sr.activeElement)
          ? sr.activeElement.getAttribute?.('data-ag-sg-pv-act')
          : null;
        sec._agSig = sig;
        while (sec.firstChild) sec.removeChild(sec.firstChild);

        const head = mk('div', 'ag-sg-pv-head');
        const titleWrap = mk('div', 'ag-sg-pv-title-wrap');
        const title = mk('span', 'ag-sg-pv-title', `${strings.pvAutoCompactTitle} ${thText}`);
        title.title = strings.setDescThreshold;
        titleWrap.appendChild(title);
        if (bmCount > 0 && typeof options.onOpenVault === 'function') {
          titleWrap.appendChild(mkBtn('ag-sg-pv-bm', `★ ${bmCount}`, { 'data-ag-sg-pv-act': 'open-vault' }, () => { closePrismContextCard(sr); options.onOpenVault(); }));
        }
        head.appendChild(titleWrap);
        sec.appendChild(head);

        const hudRow = mk('div', 'ag-sg-pv-hud');
        if (chipSegs.length === 0) hudRow.hidden = true;
        else {
          for (const seg of chipSegs) {
            const chip = mk('span', 'ag-sg-pv-chip', seg.text, { 'data-ag-sag-hud-seg': seg.id, 'data-tone': seg.tone });
            if (seg.title) chip.title = seg.title;
            hudRow.appendChild(chip);
          }
        }
        sec.appendChild(hudRow);
        if (typeof options.onCleanRestart === 'function') {
          const pvDet = doc.createElement('details');
          pvDet.className = 'ag-sg-pv-details';
          pvDet.setAttribute('data-testid', 'ag-sg-pv-details');
          pvDet.open = prevDetailsOpen;
          const pvSum = doc.createElement('summary');
          pvSum.setAttribute('data-ag-sg-pv-details', '1');
          pvSum.textContent = A().details || strings.cardDetailsSummary || 'Usage details';
          const pvActs = doc.createElement('div');
          pvActs.className = 'ag-sg-pv-details-acts';
          const cb = mkBtn('ag-sg-pv-act', A().restart, { 'data-ag-sg-pv-act': 'clean-restart' }, (ev) => {
            showAction('clean-restart', sec, ctxSrc.findPaneRootForNode?.(host, doc) || getScope(), () => closePrismContextCard(sr), ev.currentTarget);
          });
          cb.title = strings.clearKeepTip;
          pvActs.appendChild(cb);
          pvDet.appendChild(pvSum);
          pvDet.appendChild(pvActs);
          sec.appendChild(pvDet);
        }
        sec.appendChild(mkBtn('ag-sg-pv-link', strings.cardOpenSettingsBtn || 'Compact Settings →', { 'data-ag-sg-pv-act': 'open-settings' }, () => { closePrismContextCard(sr); options.onOpenSettings?.('conversation', 'compactThreshold'); }));
        if (focusedDet) {
          try { sec.querySelector?.('[data-ag-sg-pv-details="1"]')?.focus?.(); } catch {}
        } else if (focusedAct) {
          try { sec.querySelector?.(`[data-ag-sg-pv-act="${focusedAct}"]`)?.focus?.(); } catch {}
        }

        embeddedShadowHosts.add(host);
        embeddedCount += 1;
      }

      return embeddedCount;
    }

    function showAction(action, root, scope, finish, trigger) {
      choiceEl?.remove?.();
      const a = A();
      const editor = ctxSrc.findComposerEditor(doc, scope);
      const cid = ctxSrc.detectCascadeId(doc, win, scope);
      const draft = ctxSrc.readComposerDraft(doc, scope);
      const box = ctxSrc.findMainComposerBox(doc, scope);
      const attachments = box?.querySelector?.('[data-attachment-id],[data-testid*="attachment-preview"],[data-testid*="image-preview"],[data-testid*="media-chip"],img[src^="blob:"]');
      const compact = action === 'compact-now';
      const show = (message) => {
        choiceEl?.remove?.();
        choiceEl = mk('div', 'ag-sg-card-choice');
        choiceEl.appendChild(mk('div', '', message, { role: 'status' }));
        root.appendChild(choiceEl);
      };
      const dismiss = () => {
        choiceEl?.remove?.();
        choiceEl = null;
        trigger?.focus?.();
      };
      const run = (draftMode) => {
        const current = ctxSrc.findComposerEditor(doc, scope);
        const same = current === editor && editor?.isConnected !== false && ctxSrc.detectCascadeId(doc, win, scope) === cid
          && ctxSrc.readComposerDraft(doc, scope) === draft && (scope === doc || !editor || scope.contains?.(editor));
        const result = same ? (compact ? options.onCompactNow?.({ scope, editor }) : options.onCleanRestart?.({ mode: 'keep', draftMode, scope })) : { ok: false };
        if (result?.ok === false) {
          show(a.failed);
          choiceEl.appendChild(mkBtn('ag-sg-btn', a.cancel, null, dismiss));
          choiceEl.lastChild?.focus?.();
          return;
        }
        choiceEl?.remove?.();
        choiceEl = null;
        finish();
      };
      if (!draft && !attachments) return run('keep');

      show(attachments ? a.attachments : `${compact ? a.compact : a.restart} · ${a.draft}`);
      const keep = mkBtn('ag-sg-btn', a.keep, null, () => {
        if (compact || attachments) {
          choiceEl?.remove?.();
          choiceEl = null;
          finish();
          editor?.focus?.();
        } else run('keep');
      });
      choiceEl.appendChild(keep);
      if (!compact && !attachments) choiceEl.appendChild(mkBtn('ag-sg-btn', a.append, null, () => run('append')));
      choiceEl.appendChild(mkBtn('ag-sg-btn', a.cancel, null, dismiss));
      keep.focus?.();
    }

    function renderStandaloneCard() {
      if (!cardOpen || !cardEl) return;
      positionCard();
      if (choiceEl?.parentElement === cardEl) return;
      cardEl.hidden = false;
      const a = A(), lang = getLang(), cfg = getConfig();
      const mods = cfg.modules || {};
      const snap = lastState.snap, watch = lastState.watchdog;
      const ctxPct = Number.isFinite(snap?.usedPct) ? Math.max(0, Math.round(snap.usedPct)) : null;
      const th = Number(cfg.compactThreshold);
      const model = detectActiveModelLabel();
      const obs = lastState.quota?.observed;
      const { groups, rows } = quotaRows(lastState.quotaSummary, obs, model, selectedQuotaGroupId, now(), lastState.quota?.buckets);
      const shownRows = rows.map((row) => ({
        ...row, time: row.resetAt > now() ? formatTime(row.resetAt - now(), lang) : '',
      }));
      const source = shownRows.find((row) => row.source);
      const bmCount = Number(lastState.bookmarkCount) || 0;
      const telemetry = snap?.telemetry || lastState.telemetry;
      const cid = snap?.cascadeId;
      const wasOpen = cardEl.querySelector?.('details')?.open;
      const sig = JSON.stringify([lang, model, selectedQuotaGroupId, groups.map((g) => g.id), shownRows, mods, cid, ctxPct,
        snap?.usedTokens, snap?.maxTokens, cfg.compactThreshold, cfg.compactTriggerMode, watch?.estimatedTurnsLeft, watch?.lastTurnElapsedSec, lastState.hasDraft,
        lastSegments.map((seg) => seg.text), lastState.quota?.localEstimate, telemetry?.active5hSteps, telemetry?.active7dSteps, telemetry?.active5hSessions,
        obs?.rateLimited, obs?.bucket, bmCount]);
      if (sig === cardSignature) return;
      cardSignature = sig;
      const focus = doc.activeElement;
      const focusAttr = ['data-ag-sag-qgroup', 'data-ag-sg-card-act', 'data-ag-sag-jump-turn', 'data-ag-sag-details']
        .find((key) => focus?.getAttribute?.(key) != null);
      const focusValue = focusAttr && focus.getAttribute(focusAttr);
      while (cardEl.firstChild) cardEl.removeChild(cardEl.firstChild);

      const head = mk('div', 'ag-sg-card-head');
      head.appendChild(mk('strong', 'ag-sg-card-title', a.title, { id: 'ag-sg-card-title' }));
      const headRight = mk('div', 'ag-sg-card-head-right');
      if (mods.quotaPulse && groups.length > 1) {
        const tabs = mk('div', 'ag-sag-qtabs');
        for (const item of [{ id: '', shortName: a.follow }, ...groups]) {
          const label = item.shortName || item.displayName;
          tabs.appendChild(mkBtn('ag-sag-qtab', label, {
            'data-ag-sag-qgroup': item.id, 'aria-pressed': String(item.id === selectedQuotaGroupId),
          }, () => { selectedQuotaGroupId = item.id; cardSignature = ''; sync(); }));
        }
        headRight.appendChild(tabs);
      }
      headRight.appendChild(
        mkBtn('ag-sg-card-close', '×', {
          'data-testid': 'ag-sg-card-close',
          'aria-label': a.closeBtn || a.cancel,
          title: a.closeBtn || a.cancel,
        }, () => {
          close();
          pillBtn?.focus?.();
        })
      );
      head.appendChild(headRight);
      cardEl.appendChild(head);

      const bodyEl = mk('div', 'ag-sg-card-body');
      const local = lastState.quota?.localEstimate;
      const softLimits = lastState.quotaSummary?.limits || {};

      if (mods.quotaPulse) {
        const section = mk('section', 'ag-sag-qsec', undefined, { 'data-testid': 'ag-sag-quota-section' });
        const hasSignal = Boolean(
          (obs?.rateLimited && obs.bucket === 'unknown' && !groups.length) ||
          shownRows.some((r) => r.remaining !== null || Boolean(r.time) || r.state === 'limited' || r.state === 'waiting')
        );
        if (!hasSignal) {
          section.appendChild(mk('div', 'ag-sag-qempty', a.noQuotaData || 'Model quota not reported yet; tracking turns locally.'));
          if (local) {
            section.appendChild(
              mk(
                'div',
                'ag-sag-qlocal',
                formatTpl(a.localQuotaTurns || 'Local counter · 5h: {t5h}/{l5h} turns · 7d: {t7d}/{l7d} turns', {
                  t5h: local.turns5h ?? 0,
                  l5h: softLimits.softTurns5h || cfg.quotaSoftTurns5h || 60,
                  t7d: local.turns7d ?? 0,
                  l7d: softLimits.softTurns7d || cfg.quotaSoftTurns7d || 350,
                })
              )
            );
          }
        } else {
          if (obs?.rateLimited && obs.bucket === 'unknown' && !groups.length) {
            section.appendChild(mk('div', 'ag-sag-qempty', `${a.limited} · ${a.observed}`));
          }
          for (const row of shownRows) {
            const five = row.window === '5h';
            const line = mk('div', 'ag-sag-qrow', undefined, { 'data-ag-sag-card-metric': five ? 'quota' : 'quota-7d' });
            const value = row.state ? a[row.state] : row.remaining === null ? (row.time ? a.unknown : (a.windowEmpty || a.unknown)) : formatTpl(a.remain, { pct: row.remaining });
            const label = five ? a.five : a.week;
            line.appendChild(mk('span', '', row.source === 'observed' ? `${label} · ${a.observed}` : label));
            line.appendChild(mk('strong', 'ag-sag-qval', value));
            line.appendChild(mk('span', 'ag-sag-qtime', row.time ? formatTpl(a.reset, { time: row.time }) : ''));
            if (row.remaining !== null || row.state === 'limited') {
              const track = mk('div', 'ag-sag-quota-bar', undefined, { 'aria-hidden': 'true' });
              if (row.remaining > 0) {
                const fill = mk('span', 'ag-sag-quota-bar-fill', undefined, { 'data-tone': remainingTone(row.remaining) });
                if (fill.style) fill.style.width = `${row.remaining}%`;
                track.appendChild(fill);
              }
              line.appendChild(track);
            }
            section.appendChild(line);
          }
        }
        bodyEl.appendChild(section);
      }

      if (mods.compactGuard) {
        const section = mk('div', 'ag-sag-ctx-row', undefined, { 'data-ag-sag-card-metric': 'context' });
        const bottle = mk('div', 'ag-sg-vt', undefined, { 'aria-hidden': 'true' });
        if (ctxPct > 0) {
          const fill = mk('span', 'ag-sg-vf', undefined, { 'data-tone': computeTone(snap, cfg) });
          if (fill.style) {
            const level = Math.min(ctxPct, 100);
            fill.style.transform = `translateY(${100 - level}%)`;
            fill.style.setProperty?.('--sag-liquid', `${level}%`);
          }
          if (ctxPct !== previousLiquid && !doc.hidden) fill.setAttribute('data-motion', '1');
          bottle.appendChild(fill);
        }
        previousLiquid = ctxPct;
        if (th > 0 && th < 100) {
          const mark = mk('span', 'ag-sg-vth');
          if (mark.style) mark.style.bottom = `${th}%`;
          bottle.appendChild(mark);
        }
        const readout = mk('div', 'ag-sag-ctx-readout');
        readout.appendChild(mk('strong', '', ctxPct === null ? `${a.contextName} · ${a.unknown}` : formatTpl(a.context, { pct: contextPctLabel(ctxPct) })));
        if (Number.isFinite(snap?.usedTokens) && Number.isFinite(snap?.maxTokens)) {
          readout.appendChild(mk('span', '', `${ctxSrc.formatTokens(snap.usedTokens)} / ${ctxSrc.formatTokens(snap.maxTokens)}`));
        }
        if (cfg.compactThreshold === 'off') {
          readout.appendChild(mk('span', '', a.autoOff || 'Auto-compact is off'));
        } else if (th > 0) {
          const tMode = cfg.compactTriggerMode || 'auto-silent';
          const autoTpl =
            tMode === 'confirm'
              ? a.autoConfirm || a.auto
              : tMode === 'fill-only'
                ? a.autoFill || a.auto
                : tMode === 'auto-countdown'
                  ? a.autoCountdown || a.auto
                  : a.auto;
          readout.appendChild(mk('span', '', formatTpl(autoTpl, { pct: th })));
        }
        section.appendChild(bottle);
        section.appendChild(readout);
        bodyEl.appendChild(section);
      }

      const details = mk('details', 'ag-sag-card-details');
      details.open = Boolean(wasOpen);
      details.appendChild(mk('summary', 'ag-sag-card-details-sum', a.details, { 'data-ag-sag-details': '1' }));
      const inner = mk('div', 'ag-sag-card-details-body');
      const note = (text, cls = '') => inner.appendChild(mk('div', cls, text));
      const refUpdated = source?.updatedAt || 0;
      const staleTag = refUpdated > 0 && now() - refUpdated > 15 * 60 * 1000 ? ` · ${a.stale || 'stale'}` : '';
      if (source?.updatedAt) {
        note(`Antigravity · ${formatTpl(a.updated, { time: new Date(source.updatedAt).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' }) })}${staleTag}`);
      } else if (source?.source === 'observed') note(`${a.observed}${staleTag}`);
      if (/^dom-est/.test(snap?.source || '')) note(a.local);
      const elapsed = watch?.lastTurnElapsedSec;
      if (mods.sessionWatchdog && elapsed > 0) note(formatTpl(a.elapsed, { time: elapsed < 60 ? `${elapsed}s` : formatDurationMMSS(elapsed) }), 'ag-sg-card-meta');
      if (mods.sessionWatchdog && watch?.estimatedTurnsLeft > 0) note(formatTpl(a.estimate, { n: watch.estimatedTurnsLeft }));
      if (mods.quotaPulse && local) {
        note(
          formatTpl(a.localQuotaTurns || 'Local counter · 5h: {t5h}/{l5h} turns · 7d: {t7d}/{l7d} turns', {
            t5h: local.turns5h ?? 0,
            l5h: softLimits.softTurns5h || cfg.quotaSoftTurns5h || 60,
            t7d: local.turns7d ?? 0,
            l7d: softLimits.softTurns7d || cfg.quotaSoftTurns7d || 350,
          })
        );
      }
      if (mods.draftGuard && lastState.hasDraft) note(a.saved);
      for (const seg of lastSegments) {
        if (!['ctx', 'quota', 'quota-7d', 'brand', 'bookmarks'].includes(seg.id)) note(seg.title || seg.text);
      }
      const detailActs = mk('div', 'ag-sag-card-details-acts');
      if (bmCount && mods.outlineBookmarks && options.onOpenVault) {
        detailActs.appendChild(mkBtn('ag-sg-btn', `${a.bookmarks} · ${bmCount}`, { 'data-ag-sg-card-act': 'open-vault' }, () => {
          close(); options.onOpenVault();
        }));
      }
      if (options.onCleanRestart) {
        detailActs.appendChild(mkBtn('ag-sg-btn', a.restart, { 'data-ag-sg-card-act': 'clean-restart' }, (ev) => showAction('clean-restart', cardEl, getScope(), close, ev.currentTarget)));
      }
      if (detailActs.children.length) inner.appendChild(detailActs);
      if (telemetry && [telemetry.active5hSessions, telemetry.active5hSteps, telemetry.active7dSteps].some(Number.isFinite)) {
        note(`${a.five} · ${formatTpl(a.activity, { sessions: telemetry.active5hSessions ?? '—', steps: telemetry.active5hSteps ?? '—' })}`);
        note(`${a.week} · ${formatTpl(a.activity, { sessions: '—', steps: telemetry.active7dSteps ?? '—' })}`);
      }
      if (mods.compactGuard && (!lastBreakdownCache || lastBreakdownCache.cid !== cid || now() - lastBreakdownCache.ts > 3000)) {
        lastBreakdownCache = { ts: now(), cid, data: ctxSrc.analyzeContextBreakdown?.(doc, getScope()) };
      }
      const bd = mods.compactGuard ? lastBreakdownCache?.data : null;
      if (bd?.totalChars > 0) {
        const lens = mk('div', 'ag-sag-ctx-lens', undefined, { 'data-testid': 'ag-sag-ctx-lens' });
        lens.appendChild(mk('div', 'ag-sag-ctx-legend', a.lensHint || 'Page text breakdown by characters (separate from model context capacity)'));
        const bar = mk('div', 'ag-sag-ctx-bar');
        const segDefs = [
          { kind: 'user', pct: bd.shares.userPct, label: a.user },
          { kind: 'assistant', pct: bd.shares.assistantPct, label: a.reply },
          { kind: 'code', pct: bd.shares.codeToolsPct, label: a.tools },
        ];
        for (const sd of segDefs) {
          if (sd.pct <= 0) continue;
          const part = mk('span', 'ag-sag-ctx-bar-seg', undefined, { 'data-kind': sd.kind });
          if (part.style) part.style.width = `${sd.pct}%`;
          part.title = `${sd.label} ${sd.pct}%`;
          bar.appendChild(part);
        }
        lens.appendChild(bar);
        lens.appendChild(
          mk(
            'div',
            'ag-sag-ctx-legend',
            segDefs.map(({ label, pct }) => `${label} ${pct}%`).join(' · ')
          )
        );
        if (bd.topTurns && bd.topTurns.length > 0) {
          const topRow = mk('div', 'ag-sag-ctx-top-turns', undefined, { 'data-testid': 'ag-sag-ctx-top-turns' });
          for (const tt of bd.topTurns) {
            const jb = mkBtn(
              'ag-sag-ctx-turn-chip',
              formatTpl(a.turnShareChip || 'Turn {n} · ~{pct}% of page', { n: tt.turnNum, pct: tt.pctOfChat }),
              { 'data-ag-sag-jump-turn': String(tt.turnNum) },
              () => {
                close();
                try { tt.node?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }); } catch {}
              }
            );
            jb.title = `#${tt.turnNum} (~${ctxSrc.formatTokens(tt.estTokens)}) ${tt.preview || ''}`.trim();
            topRow.appendChild(jb);
          }
          lens.appendChild(topRow);
        }
        inner.appendChild(lens);
      }
      details.appendChild(inner);
      bodyEl.appendChild(details);
      cardEl.appendChild(bodyEl);

      const foot = mk('div', 'ag-sg-card-foot');
      const addAct = (label, action, cb) => foot.appendChild(mkBtn('ag-sg-btn', label, { 'data-ag-sg-card-act': action }, cb));
      if (mods.compactGuard && options.onCompactNow) addAct(a.compact, 'compact-now', (ev) => showAction('compact-now', cardEl, getScope(), close, ev.currentTarget));
      if (options.onOpenSettings) addAct(a.compactSettings || a.settings, 'open-settings', () => { close(); options.onOpenSettings('conversation', 'compactThreshold'); });
      if (foot.children.length) cardEl.appendChild(foot);
      if (focusAttr && focusValue != null) {
        Array.from(cardEl.querySelectorAll?.(`[${focusAttr}]`) || []).find((el) => el.getAttribute(focusAttr) === focusValue)?.focus?.();
      }
    }

    function positionCard() {
      const rect = pillBtn?.getBoundingClientRect?.();
      if (!rect?.width || !doc.body) return;
      if (cardEl.parentElement !== doc.body) doc.body.appendChild(coexist.markOwnedNoTranslate(cardEl));
      const vw = win.innerWidth || 1280, vh = win.innerHeight || 800;
      const width = Number(cardEl.offsetWidth) || Math.min(360, vw - 24);
      cardEl.setAttribute('data-portal', '1');
      cardEl.style.left = `${Math.max(12, Math.min(vw - width - 12, Math.round(rect.right - width)))}px`;
      const above = rect.top - 10, below = vh - rect.bottom - 10;
      const useAbove = above >= Math.min(340, below);
      cardEl.style.top = useAbove ? '' : `${rect.bottom + 8}px`;
      cardEl.style.bottom = useAbove ? `${vh - rect.top + 8}px` : '';
      cardEl.style.maxHeight = `${Math.max(0, (useAbove ? above : below) - 8)}px`;
    }

    function layoutPill() {
      const rect = footerHost?.getBoundingClientRect?.();
      if (!wrapEl?.style || !rect?.width || !rect.height) return;
      const groups = Array.from(footerHost.children).filter((node) => node !== wrapEl);
      const controls = 'button,input,select,a[href],[role="button"],[role="combobox"]';
      const onRow = (box) => box?.width && box.height && box.bottom > rect.top && box.top < rect.bottom;
      const occupied = groups.flatMap((group) => {
        const descendants = group.matches?.(controls) ? [] : Array.from(group.querySelectorAll(controls))
          .map((node) => node.getBoundingClientRect?.()).filter(onRow);
        return descendants.length ? descendants : [group.getBoundingClientRect?.()];
      }).filter(onRow).sort((a, b) => a.left - b.left);

      const right = Math.min(rect.right, win.innerWidth || rect.right);
      let edge = Math.max(0, rect.left), available = 0, end = edge;
      for (const box of [...occupied, { left: right, right }]) {
        const stop = Math.min(right, box.left);
        if (stop - edge >= available) {
          available = stop - edge;
          end = stop;
        }
        edge = Math.max(edge, box.right);
      }

      const setSegCompactMode = (isCompact) => {
        for (const node of segsEl?.children || []) {
          if (!node?._labelEl) continue;
          node._labelEl.textContent = isCompact ? (node._shortText || node._fullText) : node._fullText;
        }
      };

      if (available >= 32) {
        const hostPos = (() => {
          try { return win?.getComputedStyle?.(footerHost)?.position || ''; } catch { return ''; }
        })();
        if (!hostPos || hostPos === 'static') {
          footerHost.classList?.add?.('ag-sg-pill-host-rel');
        }
        wrapEl.setAttribute('data-overlay', '1');
        wrapEl.removeAttribute('data-row');
        wrapEl.style.left = wrapEl.style.top = '0px';
        for (const mode of ['0', '1']) {
          setSegCompactMode(mode !== '0');
          pillBtn.setAttribute('data-compact', mode);
          const width = wrapEl.getBoundingClientRect?.().width;
          if (width > 0 && width + 8 <= available) {
            if (wrapEl.parentElement !== footerHost) coexist.safeInsertBefore(footerHost, wrapEl, groups.at(-1));
            const curRect = footerHost.getBoundingClientRect?.() || rect;
            const origin = wrapEl.getBoundingClientRect();
            // The absolute containing block can start inside the viewport.
            const scaleX = wrapEl.offsetWidth ? origin.width / wrapEl.offsetWidth : 1;
            const scaleY = wrapEl.offsetHeight ? origin.height / wrapEl.offsetHeight : 1;
            wrapEl.style.left = `${(end - origin.width - 4 - origin.left) / scaleX}px`;
            wrapEl.style.top = `${(curRect.top + (curRect.height - origin.height) / 2 - origin.top) / scaleY}px`;
            if (cardOpen) positionCard();
            return;
          }
        }
      }
      footerHost.classList?.remove?.('ag-sg-pill-host-rel');
      wrapEl.setAttribute('data-row', '1');
      wrapEl.removeAttribute('data-overlay');
      wrapEl.style.left = wrapEl.style.top = '';
      let anchor = footerHost;
      while (anchor.parentElement && anchor.parentElement !== doc.body) {
        const css = win.getComputedStyle?.(anchor.parentElement);
        if (!css || /^(block|flow-root)$/.test(css.display) || /^column/.test(css.flexDirection) && css.display.includes('flex')) break;
        anchor = anchor.parentElement;
      }
      if (anchor.parentElement && wrapEl.parentElement !== anchor.parentElement) {
        coexist.safeInsertBefore(anchor.parentElement, wrapEl, anchor.nextSibling);
      }
      const rowAvail = Math.max(80, Math.min(rect.width, (win.innerWidth || rect.right) - 24));
      setSegCompactMode(false);
      pillBtn.setAttribute('data-compact', '0');
      const fullW = pillBtn.getBoundingClientRect?.().width || 0;
      if (fullW > rowAvail) {
        setSegCompactMode(true);
        const shortW = pillBtn.getBoundingClientRect?.().width || 0;
        pillBtn.setAttribute('data-compact', shortW > rowAvail ? '2' : '1');
      }
      if (cardOpen) positionCard();
    }

    function ensureStandalonePill() {
      if (!doc || destroyed) return null;
      const footer = findFooterHost();
      if (!footer) {
        if (wrapEl) removeStandalonePill();
        return null;
      }
      ensureStyle();

      if (wrapEl && (footerHost !== footer || wrapEl.isConnected === false || !isElementTreeVisible(wrapEl) || !isElementTreeVisible(footerHost))) {
        removeStandalonePill();
      }
      if (!wrapEl) {
        footerHost = footer;
        wrapEl = coexist.markOwnedNoTranslate(mk('div', 'ag-sg-pill-wrap', undefined, { 'data-testid': 'ag-sg-pill-wrap', 'data-overlay': '1' }));
        pillBtn = mkBtn('ag-sg-status-pill', undefined, { 'data-testid': PILL_TESTID, 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-controls': CARD_TESTID, 'data-compact': '0' }, toggle);
        segsEl = mk('span', 'ag-sag-hud-segs');
        pillBtn.appendChild(segsEl);
        cardEl = mk('div', 'ag-sg-status-card', undefined, { role: 'dialog', 'data-testid': CARD_TESTID, id: CARD_TESTID, tabindex: '-1', 'aria-labelledby': 'ag-sg-card-title' });
        cardEl.hidden = true;
        wrapEl.appendChild(pillBtn);
        wrapEl.appendChild(cardEl);
        const kids = Array.from(footer.children || []);
        const trailing = kids.length > 1 ? kids[kids.length - 1] : null;
        coexist.safeInsertBefore(footer, wrapEl, trailing);
        if (win.ResizeObserver) {
          resizeObserver ||= new win.ResizeObserver(layoutPill);
          resizeObserver.observe(footer);
          for (const child of footer.children || []) if (child !== wrapEl) resizeObserver.observe(child);
        }
      }
      return wrapEl;
    }

    function sync(statePatch = null) {
      if (destroyed) return;
      if (statePatch && typeof statePatch === 'object') {
        lastState = { ...lastState, ...statePatch };
      }

      const cfg = getConfig();
      const strings = S();
      const segs = getCurrentSegments(cfg, strings);
      lastSegments = segs;
      if (syncPrismContextCards(cfg, strings)) {
        removeStandalonePill();
        return;
      }

      if (!ensureStandalonePill()) return;

      const ctxSeg = segs.find((seg) => seg.id === 'ctx');
      const quotas = segs.filter((seg) => seg.id === 'quota' || seg.id === 'quota-7d');
      const importants = segs.filter((seg) => seg.id === 'autoAccept' || seg.id === 'eta' || seg.id === 'nov');
      const [primaryQuota, ...otherQuotas] = quotas;
      const shown = [primaryQuota, ctxSeg, ...otherQuotas, ...importants].filter(Boolean);
      if (!shown.length) shown.push({ id: 'brand', text: 'agy-Sag', tone: 'idle' });
      pillBtn.setAttribute('data-tone', ctxSeg?.tone || primaryQuota?.tone || 'idle');
      pillBtn.setAttribute('aria-expanded', String(cardOpen));
      const label = [A().title, ...shown.map((seg) => seg.label || seg.title || seg.text)].join(' · ');
      const connected = buildNovInput(cfg).connected;
      if (connected) pillBtn.setAttribute('data-synergy', '1');
      else pillBtn.removeAttribute('data-synergy');
      pillBtn.title = connected ? `${label} · ${strings.hudNovTitle}` : label;
      pillBtn.setAttribute('aria-label', label);

      while (segsEl.firstChild) segsEl.removeChild(segsEl.firstChild);
      for (const seg of shown) {
        const segEl = mk('span', 'ag-sag-hud-seg', undefined, { 'data-ag-sag-hud-seg': seg.id, 'data-tone': seg.tone });
        if (seg === ctxSeg || seg === primaryQuota || seg.id === 'autoAccept' || seg.id === 'eta' || shown.length === 1) segEl.setAttribute('data-keep', '1');
        if (seg.title) segEl.title = seg.title;

        if (seg.id === 'ctx') {
          const ring = mk('span', 'ag-sag-hud-ring', undefined, { 'aria-hidden': 'true' });
          ring.style?.setProperty?.('--ag-sag-hud-p', String(seg.pct ?? 0));
          segEl.appendChild(ring);
        }

        const labelSpan = mk('span', '', seg.label || seg.text);
        segEl._labelEl = labelSpan;
        segEl._fullText = seg.label || seg.text;
        segEl._shortText = seg.shortText || seg.text || segEl._fullText;
        segEl.appendChild(labelSpan);
        segsEl.appendChild(segEl);
      }

      layoutPill();
      renderStandaloneCard();
    }

    function open() {
      if (destroyed) return;
      cardOpen = true;
      previousLiquid = null;
      cardSignature = '';
      selectedQuotaGroupId = '';
      try { options.onRequestQuotaRefresh?.(); } catch {}
      sync();
      if (!cardOpen || !cardEl) return;
      cardEl.focus?.();
      clearInterval(resetTimer);
      resetTimer = setInterval(() => {
        if (doc.hidden) return;
        options.onRequestQuotaRefresh?.();
        sync();
      }, 15000);
      resetTimer.unref?.();
    }

    function close() {
      clearInterval(resetTimer);
      if (choiceEl?.parentElement === cardEl) {
        choiceEl?.remove?.();
        choiceEl = null;
      }
      cardOpen = false;
      if (pillBtn) pillBtn.setAttribute('aria-expanded', 'false');
      if (cardEl) cardEl.hidden = true;
    }

    function toggle() {
      if (cardOpen) close();
      else open();
    }

    const addL = (target, ev, fn, cap = false) => {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener(ev, fn, cap);
      listeners.push(() => target.removeEventListener?.(ev, fn, cap));
    };

    const onOutsideClick = (ev) => {
      if (!cardOpen || destroyed || !wrapEl) return;
      const t = ev?.target;
      if (t && (t === wrapEl || t === cardEl || t.closest?.('[data-testid="ag-sg-pill-wrap"],[data-testid="ag-sg-status-card"]'))) return;
      close();
    };
    const onKeyDown = (ev) => {
      if (cardOpen && !destroyed && String(ev?.key || '').toLowerCase() === 'escape') {
        ev.preventDefault?.();
        close();
        pillBtn?.focus?.();
      }
    };
    const onPaneFocus = (ev) => {
      if (destroyed || !ev?.target || !ctxSrc.findPaneRootForNode) return;
      const rootPane = ctxSrc.findPaneRootForNode(ev.target, doc);
      if (rootPane && rootPane !== activePaneEl) {
        if (activePaneEl || (footerHost && !rootPane.contains?.(footerHost))) close();
        activePaneEl = rootPane;
        sync();
      }
    };

    addL(doc, 'pointerdown', onOutsideClick, true);
    addL(doc, 'pointerdown', onPaneFocus, true);
    addL(doc, 'focusin', onPaneFocus, true);
    addL(win, 'keydown', onKeyDown);
    addL(win, 'resize', layoutPill);
    addL(doc, 'scroll', () => { if (cardOpen) positionCard(); }, true);
    addL(doc, 'visibilitychange', () => { if (cardOpen && !doc.hidden) sync(); });

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      cardOpen = false;
      while (listeners.length) {
        try { listeners.pop()(); } catch {}
      }
      removeStandalonePill();
      if (typeof coexist?.releaseCoreStyle === 'function') coexist.releaseCoreStyle(styleState);
      else try { styleState.createdStyleEl?.remove?.(); } catch {}
      // Lossless Shadow DOM teardown across every Obsidian Prism Pulse host
      const hosts = new Set([...embeddedShadowHosts, ...findPrismPulseHosts()]);
      for (const h of hosts) {
        try {
          const sr = h?.shadowRoot;
          sr?.getElementById?.(PRISM_STYLE_ID)?.remove?.();
          sr?.querySelectorAll?.(`[data-testid="${PRISM_SEC_TESTID}"]`)?.forEach?.((n) => n.remove?.());
        } catch {}
      }
      embeddedShadowHosts.clear();
      choiceEl = null;
      activePaneEl = null;
      lastSegments = [];
    }

    sync();

    return {
      sync,
      open,
      close,
      toggle,
      getDebugState: () => {
        const prismEmbedded = findPrismPulseHosts().some((h) =>
          Boolean(h?.shadowRoot?.querySelector?.(`[data-testid="${PRISM_SEC_TESTID}"]`))
        );
        return {
          destroyed,
          mode: prismEmbedded ? 'prism-context-card' : wrapEl && wrapEl.isConnected !== false ? 'standalone-pill' : 'none',
          prismCardEmbedded: prismEmbedded,
          mounted: prismEmbedded || Boolean(wrapEl && wrapEl.isConnected !== false),
          cardOpen,
          synergyConnected: Boolean(buildNovInput(getConfig()).connected),
          label: segsEl?.textContent || '',
          segments: lastSegments.map((s) => s.id),
          novText: lastSegments.find((s) => s.id === 'nov')?.text || '',
        };
      },
      destroy,
    };
  }

  return {
    PILL_TESTID,
    CARD_TESTID,
    PRISM_SEC_TESTID,
    PRISM_STYLE_ID,
    formatDataSourceLabel,
    quotaRows,
    computeHudSegments,
    createStatusPillController,
  };
});
