import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const statusPill = require('../packages/core/status-pill.js');
const i18n = require('../packages/core/i18n.js');

const enStrings = i18n.getStrings('en');

function makeCfg(modOverrides = {}) {
  return {
    compactThreshold: 80,
    modules: {
      hostI18n: true,
      compactGuard: true,
      precompactExport: true,
      draftGuard: true,
      promptQueue: true,
      outlineBookmarks: false,
      sessionRadar: false,
      sessionWatchdog: true,
      safeAutoAccept: false,
      themeStudio: false,
      quotaPulse: false,
      ...modOverrides,
    },
  };
}

test('computeHudSegments keeps a turn estimate off the capsule', () => {
  const segs = statusPill.computeHudSegments({
    cfg: makeCfg({ compactGuard: true, sessionWatchdog: true }),
    snap: { usedPct: 42, usedTokens: 210000, maxTokens: 500000 },
    watchdog: { estimatedTurnsLeft: 6, stalled: false, spikeDetected: false },
    strings: enStrings,
  });
  assert.deepEqual(segs.map((s) => s.id), ['ctx']);
  assert.equal(segs[0].text, '42%');
  assert.equal(segs[0].pct, 42);
});

test('computeHudSegments hides eta when sessionWatchdog module is disabled', () => {
  const segs = statusPill.computeHudSegments({
    cfg: makeCfg({ compactGuard: true, sessionWatchdog: false }),
    snap: { usedPct: 42, usedTokens: 210000, maxTokens: 500000 },
    watchdog: { estimatedTurnsLeft: 6, stalled: false },
    strings: enStrings,
  });
  assert.deepEqual(segs.map((s) => s.id), ['ctx']);
});

test('computeHudSegments falls back to brand when all modules are disabled and nov is disconnected', () => {
  const segs = statusPill.computeHudSegments({
    cfg: makeCfg({
      compactGuard: false,
      sessionWatchdog: false,
      quotaPulse: false,
      promptQueue: false,
      outlineBookmarks: false,
      safeAutoAccept: false,
    }),
    snap: { usedPct: 42 },
    watchdog: { estimatedTurnsLeft: 6 },
    quota: { health: 'warn', observed: { observedPct: 87 } },
    queue: { itemCount: 2, paused: false },
    bookmarkCount: 3,
    autoAccept: { enabled: true, paused: false },
    nov: { connected: false },
    strings: enStrings,
  });
  assert.deepEqual(segs.map((s) => s.id), ['brand']);
  assert.equal(segs[0].text, enStrings.brandShort);
});

test('computeHudSegments keeps observed weekly usage out of the short-window balance', () => {
  const segs = statusPill.computeHudSegments({
    cfg: makeCfg({ compactGuard: false, sessionWatchdog: false, quotaPulse: true }),
    quota: {
      health: 'warn',
      observed: { bucket: 'weekly', observedPct: 78, balanceKnown: true },
      localEstimate: { turns5h: 50, turns7d: 120, warn5hRatio: 0.83 },
      limits: { softTurns5h: 60, softTurns7d: 350 },
    },
    strings: enStrings,
  });
  assert.equal(segs.length, 1);
  assert.equal(segs[0].id, 'quota-7d');
  assert.match(segs[0].text, /Weekly quota 22% remaining/);
  assert.equal(segs[0].tone, 'warn');
});

test('computeHudSegments formats paused queue with pause symbol and warn tone', () => {
  const segs = statusPill.computeHudSegments({
    cfg: makeCfg({ compactGuard: false, sessionWatchdog: false, promptQueue: true }),
    queue: { itemCount: 3, paused: true },
    strings: enStrings,
  });
  assert.equal(segs.length, 1);
  assert.equal(segs[0].id, 'queue');
  assert.ok(segs[0].text.endsWith('⏸'));
  assert.equal(segs[0].tone, 'warn');
});

test('computeHudSegments formats stalled state in m:ss format', () => {
  const segs = statusPill.computeHudSegments({
    cfg: makeCfg({ compactGuard: false, sessionWatchdog: true }),
    watchdog: { stalled: true, stallDismissed: false, stalledForSec: 200 },
    strings: enStrings,
  });
  assert.equal(segs.length, 1);
  assert.equal(segs[0].id, 'eta');
  assert.ok(segs[0].text.includes('3:20'));
  assert.equal(segs[0].tone, 'warn');
});

test('computeHudSegments omits nov when connected & idle, and surfaces nov warn segment only on pending alerts', () => {
  const segsIdle = statusPill.computeHudSegments({
    cfg: makeCfg({
      compactGuard: true,
      sessionWatchdog: false,
      outlineBookmarks: true,
      safeAutoAccept: true,
    }),
    snap: { usedPct: 50 },
    bookmarkCount: 2,
    autoAccept: { enabled: true, paused: false, dryRun: true },
    nov: { connected: true, enabledCount: 5, total: 13 },
    strings: enStrings,
  });
  assert.deepEqual(segsIdle.map((s) => s.id), ['ctx', 'bookmarks', 'autoAccept']);
  assert.equal(segsIdle[2].text, enStrings.hudAutoAcceptDryRun);
  assert.equal(segsIdle[2].tone, 'idle');

  const segsAlert = statusPill.computeHudSegments({
    cfg: makeCfg({
      compactGuard: true,
      sessionWatchdog: false,
      outlineBookmarks: true,
      safeAutoAccept: true,
    }),
    snap: { usedPct: 50 },
    bookmarkCount: 2,
    autoAccept: { enabled: true, paused: false, dryRun: true },
    nov: { connected: true, enabledCount: 5, total: 13, radarAwaiting: 2 },
    strings: enStrings,
  });
  assert.deepEqual(segsAlert.map((s) => s.id), ['ctx', 'bookmarks', 'autoAccept', 'nov']);
  assert.equal(segsAlert[3].text, '2 pending');
  assert.equal(segsAlert[3].tone, 'warn');
  assert.ok(segsAlert[3].title.includes('agy-NOV'));
});

test('quota rows distinguish zero, unavailable, rate limit, and a passed reset', () => {
  const now = Date.parse('2026-11-28T12:00:00Z');
  const summary = { fetchedAt: now - 60000, groups: [{ id: 'gemini', fiveHour: { remainingPct: 0, resetInMs: 120000 } }] };
  const rows = statusPill.quotaRows(summary, null, 'Gemini', '', now).rows;
  assert.equal(rows[0].remaining, 0);
  assert.equal(rows[1].remaining, null);
  assert.equal(statusPill.quotaRows(summary, null, 'Gemini', '', now + 60000).rows[0].state, 'waiting');
  assert.equal(statusPill.quotaRows(summary, null, 'Claude', '', now).rows[0].remaining, null);
  const limited = statusPill.quotaRows(null, { bucket: 'weekly', rateLimited: true }, '', '', now).rows[1];
  assert.equal(limited.state, 'limited');
  assert.equal(limited.remaining, null);
  assert.equal(statusPill.quotaRows(null, { bucket: '5h', observedPct: 40 }).rows[0].remaining, null);
});

test('status copy covers the ten built-in locales and preserves placeholders', () => {
  const locales = ['en', 'zh-CN', 'zh-TW', 'ja', 'ko', 'es', 'fr', 'de', 'ru', 'pt-BR'];
  const packs = locales.map((locale) => i18n.getStatusStrings(locale));
  assert.equal(new Set(packs.map((pack) => pack.title)).size, locales.length);
  const placeholders = (value) => value?.match(/\{[^}]+\}/g)?.sort() || [];
  for (const pack of packs) for (const [key, english] of Object.entries(packs[0])) {
    assert.ok(pack[key]);
    assert.deepEqual(placeholders(pack[key]), placeholders(english));
  }
});
