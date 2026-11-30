// agy-Sag — Read-Only Dual-Bucket Quota Pulse (UMD, zero network/credentials/deps)
// Strictly read-only UI signal parser + local 5h/7d activity ledger in localStorage.
// Never sends outbound requests, never inspects cookies/tokens/auth headers.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSagQuotaPulse = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function (globalRoot) {
  'use strict';

  const STORAGE_KEY = 'agSag.quotaPulse.v1';
  const WINDOW_5H_MS = 5 * 60 * 60 * 1000;
  const WINDOW_7D_MS = 7 * 24 * 60 * 60 * 1000;
  const DEFAULT_SOFT_TURNS_5H = 60;
  const DEFAULT_SOFT_TURNS_7D = 350;
  const OBSERVED_NO_RESET_TTL_MS = 15 * 60 * 1000;
  const OBSERVED_PCT_TTL_MS = 60 * 60 * 1000;
  const MAX_RAW_ENTRIES = 400;
  const KEEP_RECENT_RAW_ENTRIES = 60;
  const MINUTE_BUCKET_MS = 60 * 1000;
  const ARCHIVE_BUCKET_MS = 60 * 60 * 1000;

  const HTTP_429_BEFORE_RE =
    /(?:\b(?:http|status|error|err|code|rate|too\s+many|limit|quota|throttl(?:e|ed|ing))\b|(?:状态码|错误|限流|配额))[^.\n]{0,24}\b429\b/i;
  const HTTP_429_AFTER_RE =
    /\b429\b[^.\n]{0,24}(?:\b(?:too\s+many|rate|limit|quota|error|exceeded|throttl(?:e|ed|ing))\b|(?:限流|错误|配额|请求过于频繁))/i;

  const SIGNAL_SELECTORS = [
    '[role="alert"]',
    '[role="status"]',
    '[aria-live]',
    '[data-testid*="toast"]',
    '[data-testid*="alert"]',
    '[data-testid*="error"]',
    '[data-testid*="banner"]',
    '[data-testid*="quota"]',
    '[data-testid*="limit"]',
    '.toast',
    '.alert',
    '.notification',
  ].join(', ');

  function parseResetSeconds(text) {
    const src = String(text || '');

    // English countdown phrases: "Resets in 2h 15m", "Resets in 45m", "Resets in 3d 4h", "Try again in 1h 30m"
    const enPrefix =
      /\b(?:resets?|refreshes?|renews?|try\s+again|available(?:\s+again)?|retry)\s+(?:in|after)\s+((?:\d+\s*(?:d(?:ays?)?|h(?:rs?|ours?)?|m(?:ins?|inutes?)?|s(?:ecs?|econds?)?)\b[\s,]*)+)/i;
    const enMatch = enPrefix.exec(src);
    if (enMatch && enMatch[1]) {
      let total = 0;
      const unitRe = /(\d+)\s*(d(?:ays?)?|h(?:rs?|ours?)?|m(?:ins?|inutes?)?|s(?:ecs?|econds?)?)\b/gi;
      let m;
      while ((m = unitRe.exec(enMatch[1])) !== null) {
        const val = Number(m[1]);
        const unit = m[2].toLowerCase()[0];
        if (!Number.isFinite(val) || val < 0) continue;
        if (unit === 'd') total += val * 86400;
        else if (unit === 'h') total += val * 3600;
        else if (unit === 'm') total += val * 60;
        else if (unit === 's') total += val;
      }
      if (total > 0) return Math.round(total);
    }

    // Chinese countdown phrases: "2小时15分钟后重置", "45分钟后恢复", "3天4小时后重置"
    const zhPrefix = /((?:\d+\s*(?:天|小时|分钟?|秒)\s*)+)后\s*(?:重置|恢复|刷新)/;
    const zhMatch = zhPrefix.exec(src);
    if (zhMatch && zhMatch[1]) {
      let total = 0;
      const zhUnitRe = /(\d+)\s*(天|小时|分钟?|秒)/g;
      let m;
      while ((m = zhUnitRe.exec(zhMatch[1])) !== null) {
        const val = Number(m[1]);
        const unit = m[2];
        if (!Number.isFinite(val) || val < 0) continue;
        if (unit === '天') total += val * 86400;
        else if (unit === '小时') total += val * 3600;
        else if (unit.startsWith('分')) total += val * 60;
        else if (unit === '秒') total += val;
      }
      if (total > 0) return Math.round(total);
    }

    return null;
  }

  function parseObservedPct(text) {
    // Strip non-quota resource usage phrases so "Context usage: 78%" / "CPU usage: 45%" are never misread as quota
    const src = String(text || '').replace(/\b(?:context|memory|cpu|disk|ram|gpu|battery)\s+usage\b[^.,;\n]*/gi, '');
    // Require quota/usage/limit keyword near percentage so generic percentages like "Build 78%" are ignored
    const balance = /(?:quota|allowance|额度|配额)\s*(?:remaining|left|剩余|餘額)\s*[:：]?\s*(\d{1,3}(?:\.\d+)?)\s*%|(\d{1,3}(?:\.\d+)?)\s*%\s*(?:remaining|left)\b/i.exec(src);
    if (balance && Number(balance[1] ?? balance[2]) <= 100) return 100 - Math.round(Number(balance[1] ?? balance[2]));
    const patterns = [
      /\b(?:weekly|7[\s-]?d(?:ay)?|5[\s-]?h(?:our)?|rolling|daily)?\s*(?:quota|usage|limit|allowance|budget)(?:\s+(?:used|usage|consumed|reached|at))?\s*[:\-]?\s*(\d{1,3}(?:\.\d+)?)\s*%/i,
      /(\d{1,3}(?:\.\d+)?)\s*%\s*(?:of\s+)?(?:(?:your|the)\s+)?(?:weekly|7[\s-]?d(?:ay)?|5[\s-]?h(?:our)?|rolling)?\s*(?:quota|usage\s+limit|limit|allowance)/i,
      /(?:周配额|5小时配额|配额|额度)(?:已用|使用率|消耗)?\s*[:：]?\s*(\d{1,3}(?:\.\d+)?)\s*%/,
    ];

    for (const re of patterns) {
      const m = re.exec(src);
      if (m && m[1] !== undefined) {
        const val = Number(m[1]);
        if (Number.isFinite(val) && val >= 0 && val <= 100) {
          return Math.round(val);
        }
      }
    }
    return null;
  }

  function detectRateLimited(text) {
    const src = String(text || '');
    const hasBalanceRemaining = /\b(?:remaining|left)\b|剩余|餘額/i.test(src);
    return (
      HTTP_429_BEFORE_RE.test(src) ||
      HTTP_429_AFTER_RE.test(src) ||
      /\btoo\s+many\s+requests\b/i.test(src) ||
      /\brate\s*limit(?:ed)?\s+(?:exceeded|reached|hit|blocked|throttl(?:e|ed))\b/i.test(src) ||
      /\bquota\s+(?:exceeded|exhausted|reached|depleted)\b/i.test(src) ||
      /\b(?:weekly|5[\s-]?h(?:our)?|usage)\s+limit\s+(?:reached|exceeded|hit|exhausted|depleted)\b/i.test(src) ||
      (!hasBalanceRemaining && /\btry\s+again\s+(?:in|after)\b/i.test(src) && /\b(?:limit|quota|too\s+many)\b/i.test(src)) ||
      /(?:触发限流|配额已用尽|配额超限|周配额已达上限|请求过于频繁)/.test(src)
    );
  }

  function detectBucket(text) {
    const src = String(text || '');
    if (/\b(?:weekly|7[\s-]?d(?:ay)?s?|per\s+week|this\s+week)\b/i.test(src) || /(?:周配额|周额度|每周)/.test(src)) {
      return 'weekly';
    }
    if (/\b(?:5[\s-]?h(?:our|r)?s?|rolling\s+window|short[\s-]?term\s+quota)\b/i.test(src) || /(?:5\s*小时|短期配额)/.test(src)) {
      return '5h';
    }
    return 'unknown';
  }

  function parseQuotaSignalsFromText(text) {
    const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
    if (!cleaned) {
      return {
        matched: false,
        rateLimited: false,
        bucket: 'unknown',
        resetSeconds: null,
        observedPct: null,
        rawSnippet: '',
      };
    }

    const resetSeconds = parseResetSeconds(cleaned);
    const rateLimited = detectRateLimited(cleaned);
    const observedPct = parseObservedPct(cleaned);
    const matched = Boolean(rateLimited || resetSeconds !== null || observedPct !== null);
    const bucket = matched ? detectBucket(cleaned) : 'unknown';

    return {
      matched,
      rateLimited,
      bucket,
      resetSeconds,
      observedPct,
      balanceKnown: observedPct !== null && /\b(?:used|usage|consumed|remaining|left|of)\b|已用|用量|使用率|消耗|剩余|餘額/i.test(cleaned),
      rawSnippet: matched ? cleaned.slice(0, 160) : '',
    };
  }

  function normalizePositiveLimit(val, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 1) return fallback;
    return Math.round(n);
  }

  function roundRatio(n) {
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.round(n * 10000) / 10000;
  }

  function parseOptionalFiniteNumber(val) {
    if (val === null || val === undefined || val === '' || typeof val === 'boolean') return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  }

  function compactEntriesByBucket(items, bucketMs) {
    const bucketMap = new Map();
    for (const item of items) {
      const key = Math.floor(item.ts / bucketMs);
      const prev = bucketMap.get(key);
      if (prev) {
        if (item.ts > prev.ts) prev.ts = item.ts;
        prev.turns += item.turns;
        prev.tokens += item.tokens;
      } else {
        bucketMap.set(key, { ts: item.ts, turns: item.turns, tokens: item.tokens });
      }
    }
    return [...bucketMap.values()];
  }

  function createEmptyObserved() {
    return {
      rateLimited: false,
      bucket: 'unknown',
      resetAt: null,
      lastResetSeconds: null,
      observedPct: null,
      observedAt: null,
      snippet: '',
    };
  }

  function isOwnedNode(el) {
    let cur = el;
    let guard = 0;
    while (cur && guard < 64) {
      guard += 1;
      const ownedSg = cur.getAttribute?.('data-ag-sg-owned');
      const ownedSag = cur.getAttribute?.('data-ag-sag-owned');
      if (ownedSg === '1' || ownedSag === '1') return true;
      cur = cur.parentElement || null;
    }
    return false;
  }

  function isHiddenNode(el) {
    let cur = el;
    let guard = 0;
    while (cur && guard < 64) {
      guard += 1;
      if (cur.hidden === true) return true;
      try {
        if (cur.getAttribute?.('aria-hidden') === 'true') return true;
        if (cur.hasAttribute?.('hidden') && cur.hidden !== false) return true;
      } catch {}
      const display = cur.style?.display;
      if (typeof display === 'string' && display.trim().toLowerCase() === 'none') return true;
      const visibility = cur.style?.visibility;
      if (typeof visibility === 'string' && visibility.trim().toLowerCase() === 'hidden') return true;
      cur = cur.parentElement || null;
    }
    return false;
  }

  function createQuotaPulseController(options = {}) {
    const win = options.win || globalRoot || null;
    const doc = options.doc || win?.document || null;
    const nowFn = typeof options.now === 'function' ? options.now : () => Date.now();
    const onChange = typeof options.onChange === 'function' ? options.onChange : null;

    function resolveStorage() {
      if (options.storage !== undefined) return options.storage;
      try {
        return win?.localStorage || null;
      } catch {
        return null;
      }
    }

    const storage = resolveStorage();
    const coexist =
      options.coexist ||
      globalRoot?.__agSgCoexist ||
      (typeof require === 'function' ? (() => { try { return require('./coexist.js'); } catch { return null; } })() : null);
    const autoObserve = options.autoObserve !== false;

    let enabled = Boolean(options.enabled === true);
    let destroyed = false;
    let softTurns5h = normalizePositiveLimit(options.softTurns5h, DEFAULT_SOFT_TURNS_5H);
    let softTurns7d = normalizePositiveLimit(options.softTurns7d, DEFAULT_SOFT_TURNS_7D);

    // Compact entries: { ts: number, turns: number, tokens: number }
    let entries = [];
    let observed = createEmptyObserved();
    let observedByBucket = { '5h': null, weekly: null };
    let loaded = false;
    let lastScanAt = null;
    let scanTimer = null;
    let domBusUnsub = null;
    let domObserver = null;

    function currentNow() {
      const n = Number(nowFn());
      return Number.isFinite(n) ? n : Date.now();
    }

    function pruneEntries(nowMs) {
      const cutoff7d = nowMs - WINDOW_7D_MS;
      const cutoff5h = nowMs - WINDOW_5H_MS;
      const futureGuard = nowMs + 60 * 1000;
      const recent = [];
      const older = [];

      for (const item of entries) {
        if (!item || !Number.isFinite(item.ts)) continue;
        if (item.ts < cutoff7d || item.ts > futureGuard) continue;
        const turns = Number(item.turns);
        const tokens = Number(item.tokens);
        if (!Number.isFinite(turns) || turns <= 0) continue;
        const clean = {
          ts: item.ts,
          turns,
          tokens: Number.isFinite(tokens) && tokens > 0 ? Math.round(tokens) : 0,
        };
        if (clean.ts >= cutoff5h) {
          recent.push(clean);
        } else {
          older.push(clean);
        }
      }

      const totalKept = recent.length + older.length;
      let nextOlder = older;
      let nextRecent = recent;

      // Compact older (> 5h) entries into 1-hour buckets once total count exceeds threshold
      if (totalKept > MAX_RAW_ENTRIES && older.length > 0) {
        nextOlder = compactEntriesByBucket(older, ARCHIVE_BUCKET_MS);
      }

      // Cap 5h window raw entries at MAX_RAW_ENTRIES by folding older 5h entries into 60s minute buckets
      if (recent.length > MAX_RAW_ENTRIES) {
        recent.sort((a, b) => a.ts - b.ts);
        const splitIdx = Math.max(0, recent.length - KEEP_RECENT_RAW_ENTRIES);
        const olderRecent = compactEntriesByBucket(recent.slice(0, splitIdx), MINUTE_BUCKET_MS);
        const tailRecent = recent.slice(splitIdx);
        const combinedRecent = [...olderRecent, ...tailRecent];
        nextRecent =
          combinedRecent.length > MAX_RAW_ENTRIES ? compactEntriesByBucket(combinedRecent, MINUTE_BUCKET_MS) : combinedRecent;
      }

      entries = [...nextOlder, ...nextRecent].sort((a, b) => a.ts - b.ts);
    }

    function sanitizeObservedRec(raw) {
      if (!raw || typeof raw !== 'object') return null;
      const parsedPct = parseOptionalFiniteNumber(raw.observedPct);
      return {
        rateLimited: Boolean(raw.rateLimited),
        bucket: ['5h', 'weekly', 'unknown'].includes(raw.bucket) ? raw.bucket : 'unknown',
        resetAt: parseOptionalFiniteNumber(raw.resetAt),
        lastResetSeconds: parseOptionalFiniteNumber(raw.lastResetSeconds),
        observedPct: parsedPct !== null ? Math.max(0, Math.min(100, Math.round(parsedPct))) : null,
        observedAt: parseOptionalFiniteNumber(raw.observedAt),
        balanceKnown: raw.balanceKnown === true,
        snippet: typeof raw.snippet === 'string' ? raw.snippet.slice(0, 160) : '',
      };
    }

    function loadFromStorage() {
      if (loaded) return;
      loaded = true;
      if (!storage || typeof storage.getItem !== 'function') return;
      try {
        const raw = storage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return;
        if (Array.isArray(parsed.entries)) {
          entries = parsed.entries
            .map((row) => {
              if (Array.isArray(row)) {
                return { ts: Number(row[0]), turns: Number(row[1]), tokens: Number(row[2] || 0) };
              }
              if (row && typeof row === 'object') {
                return { ts: Number(row.ts), turns: Number(row.turns), tokens: Number(row.tokens || 0) };
              }
              return null;
            })
            .filter(Boolean);
        }
        const rec = sanitizeObservedRec(parsed.observed);
        if (rec) observed = rec;
        if (parsed.buckets && typeof parsed.buckets === 'object') {
          observedByBucket = {
            '5h': sanitizeObservedRec(parsed.buckets['5h']),
            weekly: sanitizeObservedRec(parsed.buckets.weekly),
          };
        } else if (observed.bucket === '5h' || observed.bucket === 'weekly') {
          observedByBucket[observed.bucket] = { ...observed };
        }
        pruneEntries(currentNow());
      } catch {
        entries = [];
        observed = createEmptyObserved();
        observedByBucket = { '5h': null, weekly: null };
      }
    }

    function saveToStorage() {
      if (!storage || typeof storage.setItem !== 'function') return false;
      try {
        const compactEntries = entries.map((e) => [e.ts, e.turns, e.tokens]);
        const payload = {
          v: 1,
          entries: compactEntries,
          observed,
          buckets: observedByBucket,
        };
        storage.setItem(STORAGE_KEY, JSON.stringify(payload));
        return true;
      } catch {
        return false;
      }
    }

    function computeEffectiveFor(rec, nowMs) {
      if (!rec || !rec.observedAt) {
        return {
          rateLimited: false,
          bucket: 'unknown',
          resetAt: null,
          remainingSec: null,
          observedPct: null,
          observedAt: null,
          source: 'none',
        };
      }

      const ageMs = nowMs - rec.observedAt;
      let rateLimited = Boolean(rec.rateLimited);
      let resetAt = rec.resetAt;
      let remainingSec = null;
      let observedPct = rec.observedPct;

      if (resetAt !== null) {
        const diffSec = Math.ceil((resetAt - nowMs) / 1000);
        if (diffSec <= 0) {
          // Cooldown window has elapsed
          rateLimited = false;
          if (rec.bucket === 'unknown' || nowMs - resetAt > OBSERVED_PCT_TTL_MS) resetAt = null;
          remainingSec = 0;
          observedPct = null;
        } else {
          remainingSec = diffSec;
        }
      } else if (rateLimited && ageMs > OBSERVED_NO_RESET_TTL_MS) {
        rateLimited = false;
      }

      if (observedPct !== null && resetAt === null && ageMs > OBSERVED_PCT_TTL_MS) {
        observedPct = null;
      }

      const hasActiveSignal = Boolean(rateLimited || resetAt !== null || observedPct !== null);
      if (!hasActiveSignal) {
        return {
          rateLimited: false,
          bucket: 'unknown',
          resetAt: null,
          remainingSec: null,
          observedPct: null,
          observedAt: null,
          source: 'none',
        };
      }

      return {
        rateLimited,
        bucket: rec.bucket || 'unknown',
        resetAt,
        remainingSec,
        observedPct,
        observedAt: rec.observedAt,
        balanceKnown: rec.balanceKnown,
        source: 'observed-ui',
      };
    }

    function computeEffectiveObserved(nowMs) {
      return computeEffectiveFor(observed, nowMs);
    }

    function getSummary() {
      if (enabled && !destroyed) loadFromStorage();
      const nowMs = currentNow();
      pruneEntries(nowMs);

      const cutoff5h = nowMs - WINDOW_5H_MS;
      const cutoff7d = nowMs - WINDOW_7D_MS;

      let turns5h = 0;
      let tokens5h = 0;
      let turns7d = 0;
      let tokens7d = 0;

      for (const item of entries) {
        if (item.ts >= cutoff7d && item.ts <= nowMs + 60 * 1000) {
          turns7d += item.turns;
          tokens7d += item.tokens;
          if (item.ts >= cutoff5h) {
            turns5h += item.turns;
            tokens5h += item.tokens;
          }
        }
      }

      const warn5hRatio = roundRatio(turns5h / softTurns5h);
      const warn7dRatio = roundRatio(turns7d / softTurns7d);
      const obs = computeEffectiveObserved(nowMs);

      const eff5h = computeEffectiveFor(observedByBucket['5h'], nowMs);
      const effWeekly = computeEffectiveFor(observedByBucket.weekly, nowMs);
      const buckets = {
        ...(eff5h.source !== 'none' ? { '5h': eff5h } : {}),
        ...(effWeekly.source !== 'none' ? { weekly: effWeekly } : {}),
      };

      const maxLocalRatio = Math.max(warn5hRatio, warn7dRatio);
      const obsPct = obs.observedPct;

      let health = 'ok';
      let adviceKey = 'none';

      if (obs.rateLimited || (obsPct !== null && obsPct >= 100)) {
        health = 'limited';
        adviceKey = 'wait-reset';
      } else if (maxLocalRatio >= 0.85 || (obsPct !== null && obsPct >= 85)) {
        health = 'warn';
        adviceKey = 'switch-light-model';
      } else if (maxLocalRatio >= 0.6 || (obsPct !== null && obsPct >= 60)) {
        health = 'warm';
        adviceKey = 'enable-compact';
      }

      return {
        enabled,
        observed: obs,
        buckets,
        localEstimate: {
          turns5h,
          tokens5h,
          turns7d,
          tokens7d,
          warn5hRatio,
          warn7dRatio,
          source: 'local-estimate',
        },
        limits: {
          softTurns5h,
          softTurns7d,
        },
        health,
        adviceKey,
      };
    }

    function recordTurn(ev = {}) {
      if (destroyed || !enabled) return null;
      loadFromStorage();

      const nowMs = currentNow();
      const tsCand = parseOptionalFiniteNumber(ev?.ts);
      const ts = tsCand !== null ? tsCand : nowMs;
      const rawDelta = Number(ev?.deltaTokens ?? 0);
      const deltaTokens = Number.isFinite(rawDelta) && rawDelta > 0 ? Math.round(rawDelta) : 0;

      entries.push({
        ts,
        turns: 1,
        tokens: deltaTokens,
      });

      pruneEntries(nowMs);
      saveToStorage();

      const summary = getSummary();
      try {
        onChange?.(summary);
      } catch {}
      return summary;
    }

    function applyObservedSignal(signal, nowMs) {
      if (!signal || !signal.matched) return false;
      const prevTarget =
        signal.bucket === '5h' || signal.bucket === 'weekly'
          ? observedByBucket[signal.bucket] || observed
          : observed;
      const sameStaticBanner =
        prevTarget &&
        prevTarget.snippet === (signal.rawSnippet || '') &&
        prevTarget.lastResetSeconds === signal.resetSeconds;
      const sameBucket = signal.bucket !== 'unknown' && signal.bucket === prevTarget?.bucket;
      const resetAt = sameStaticBanner
        ? prevTarget.resetAt
        : typeof signal.resetSeconds === 'number' && Number.isFinite(signal.resetSeconds) && signal.resetSeconds > 0
          ? nowMs + signal.resetSeconds * 1000
          : sameBucket && prevTarget?.resetAt && prevTarget.resetAt > nowMs
            ? prevTarget.resetAt
            : null;

      const rec = {
        rateLimited: Boolean(signal.rateLimited),
        bucket: signal.bucket,
        resetAt,
        lastResetSeconds: signal.resetSeconds,
        observedPct: signal.observedPct,
        balanceKnown: signal.balanceKnown,
        observedAt: nowMs,
        snippet: signal.rawSnippet || '',
      };
      observed = rec;
      if (signal.bucket === '5h' || signal.bucket === 'weekly') {
        observedByBucket[signal.bucket] = rec;
      }

      saveToStorage();
      return true;
    }

    function stopObserver() {
      if (scanTimer) {
        clearTimeout(scanTimer);
        scanTimer = null;
      }
      if (domBusUnsub) {
        try { domBusUnsub(); } catch {}
        domBusUnsub = null;
      }
      if (domObserver) {
        try { domObserver.disconnect(); } catch {}
        domObserver = null;
      }
    }

    function scheduleDomScan() {
      if (scanTimer || destroyed || !enabled) return;
      scanTimer = setTimeout(() => {
        scanTimer = null;
        if (!destroyed && enabled && !coexist?.isWindowHibernated?.(doc, win, false)) {
          scanDomForSignals();
        }
      }, 600);
      scanTimer?.unref?.();
    }

    function startObserver() {
      if (destroyed || !enabled || !autoObserve || !doc || domBusUnsub || domObserver) return;
      const bus = coexist?.getDomMutationBus?.(doc, win);
      if (bus && typeof bus.subscribe === 'function') {
        try {
          domBusUnsub = bus.subscribe(
            'quota-pulse',
            (_muts, meta) => {
              if (destroyed || !enabled) return;
              if (!meta?.woken && coexist?.isWindowHibernated?.(doc, win, false)) return;
              scheduleDomScan();
            },
            { wakeOnResume: true }
          );
          return;
        } catch {
          domBusUnsub = null;
        }
      }
      const MO = win?.MutationObserver || globalThis.MutationObserver;
      const target = doc.body || doc.documentElement;
      if (typeof MO !== 'function' || !target) return;
      domObserver = new MO((muts) => {
        if (destroyed || !enabled || coexist?.isWindowHibernated?.(doc, win, false)) return;
        if (typeof coexist?.isMutationOwnedOnly === 'function' && coexist.isMutationOwnedOnly(muts)) return;
        scheduleDomScan();
      });
      try {
        domObserver.observe(target, { childList: true, subtree: true });
      } catch {
        domObserver = null;
      }
    }

    function scanDomForSignals() {
      if (destroyed || !enabled) {
        return { scanned: false, matched: false, signal: null };
      }
      loadFromStorage();
      const nowMs = currentNow();
      lastScanAt = nowMs;

      if (!doc || typeof doc.querySelectorAll !== 'function') {
        return { scanned: false, matched: false, signal: null };
      }

      let nodes = [];
      try {
        nodes = Array.from(doc.querySelectorAll(SIGNAL_SELECTORS) || []);
      } catch {
        nodes = [];
      }

      let best = null;
      let bestScore = -1;
      const bestBucketSig = { '5h': null, weekly: null };
      const bestBucketScore = { '5h': -1, weekly: -1 };

      for (const el of nodes) {
        if (!el || isHiddenNode(el) || isOwnedNode(el)) continue;
        const txt = String(el.textContent || '').trim();
        if (!txt || txt.length > 1500) continue;
        const sig = parseQuotaSignalsFromText(txt);
        if (!sig.matched) continue;

        const score =
          (sig.rateLimited ? 100 : 0) +
          (sig.resetSeconds !== null ? 20 : 0) +
          (sig.observedPct !== null ? 10 : 0) +
          (sig.bucket !== 'unknown' ? 5 : 0);
        if (score > bestScore) {
          bestScore = score;
          best = sig;
        }
        if ((sig.bucket === '5h' || sig.bucket === 'weekly') && score > bestBucketScore[sig.bucket]) {
          bestBucketScore[sig.bucket] = score;
          bestBucketSig[sig.bucket] = sig;
        }
      }

      if (best) {
        if (bestBucketSig['5h'] && bestBucketSig['5h'] !== best) applyObservedSignal(bestBucketSig['5h'], nowMs);
        if (bestBucketSig.weekly && bestBucketSig.weekly !== best) applyObservedSignal(bestBucketSig.weekly, nowMs);
        applyObservedSignal(best, nowMs);
        const summary = getSummary();
        try {
          onChange?.(summary);
        } catch {}
        return { scanned: true, matched: true, signal: best, summary };
      }

      return { scanned: true, matched: false, signal: null };
    }

    function setEnabled(next) {
      if (destroyed) return false;
      enabled = Boolean(next);
      if (enabled) {
        loadFromStorage();
        startObserver();
      } else {
        stopObserver();
      }
      return enabled;
    }

    function updateLimits(patch = {}) {
      if (destroyed) return { softTurns5h, softTurns7d };
      if (patch && patch.softTurns5h !== undefined) {
        softTurns5h = normalizePositiveLimit(patch.softTurns5h, softTurns5h);
      }
      if (patch && patch.softTurns7d !== undefined) {
        softTurns7d = normalizePositiveLimit(patch.softTurns7d, softTurns7d);
      }
      return { softTurns5h, softTurns7d };
    }

    function resetLedger() {
      entries = [];
      observed = createEmptyObserved();
      observedByBucket = { '5h': null, weekly: null };
      loaded = true;
      try {
        storage?.removeItem?.(STORAGE_KEY);
      } catch {}
      return true;
    }

    function getDebugState() {
      return {
        enabled,
        destroyed,
        storageKey: STORAGE_KEY,
        hasStorage: Boolean(storage),
        loaded,
        entryCount: entries.length,
        limits: { softTurns5h, softTurns7d },
        observed: { ...observed },
        buckets: {
          '5h': observedByBucket['5h'] ? { ...observedByBucket['5h'] } : null,
          weekly: observedByBucket.weekly ? { ...observedByBucket.weekly } : null,
        },
        lastScanAt,
      };
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      enabled = false;
      stopObserver();
      entries = [];
      observed = createEmptyObserved();
      observedByBucket = { '5h': null, weekly: null };
      loaded = false;
      lastScanAt = null;
    }

    if (enabled) {
      loadFromStorage();
      startObserver();
    }

    return {
      setEnabled,
      updateLimits,
      recordTurn,
      scanDomForSignals,
      resetLedger,
      getSummary,
      getDebugState,
      destroy,
    };
  }

  return {
    STORAGE_KEY,
    WINDOW_5H_MS,
    WINDOW_7D_MS,
    DEFAULT_SOFT_TURNS_5H,
    DEFAULT_SOFT_TURNS_7D,
    MAX_RAW_ENTRIES,
    parseQuotaSignalsFromText,
    createQuotaPulseController,
  };
});
