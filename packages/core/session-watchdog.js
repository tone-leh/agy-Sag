// agy-Sag — Turn Stall Watchdog (+5m Snooze & Elapsed Duration) & Context Burn-Rate Estimator (UMD, zero runtime deps)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSgSessionWatchdog = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  const SPIKE_DELTA_PCT = 18;
  const MAX_DELTAS = 5;
  const DEFAULT_SNOOZE_SECONDS = 300;

  function computeConversationFingerprint(doc, snap, scopeEl = null) {
    let textLen = 0;
    let textTail = '';
    let nodeCount = 0;
    let userCount = 0;
    let extraActivityLen = 0;
    if (doc && typeof doc.querySelector === 'function') {
      const scopedConv =
        scopeEl && scopeEl.isConnected !== false
          ? scopeEl.getAttribute?.('data-testid') === 'conversation-view'
            ? scopeEl
            : scopeEl.querySelector?.('[data-testid="conversation-view"]')
          : null;
      const conv = scopedConv || doc.querySelector('[data-testid="conversation-view"]');
      if (conv && typeof conv.querySelectorAll === 'function') {
        const isOwned = (el) => Boolean(
          el?.getAttribute?.('data-ag-sag-owned') === '1' ||
          el?.getAttribute?.('data-ag-sg-owned') === '1' ||
          el?.closest?.('[data-ag-sag-owned="1"], [data-ag-sg-owned="1"]')
        );
        const nodes = Array.from(
          conv.querySelectorAll('[data-testid="planner-response-text"], [data-testid="agent-response"], [data-testid="user-message-bubble"]') || []
        ).filter((n) => !isOwned(n));
        nodeCount = nodes.length;
        const last = nodes[nodes.length - 1];
        if (last) {
          const raw = String(last.textContent || '');
          textLen = raw.length;
          textTail = raw.slice(-48);
        }
        for (let i = 0; i < nodes.length; i += 1) {
          if (nodes[i]?.getAttribute?.('data-testid') === 'user-message-bubble') userCount += 1;
        }
        const activityNodes = Array.from(
          conv.querySelectorAll('[data-testid="thinking-collapsible-trigger"], [data-testid="tool-call-card"], [data-testid="changed-files-card"]') || []
        ).filter((n) => !isOwned(n));
        if (activityNodes && activityNodes.length > 0) {
          const tail = activityNodes[activityNodes.length - 1];
          const tailTxt = String(tail?.textContent || '').replace(/\d+\s*[smh]\b|\d{1,2}:\d{2}/gi, '#');
          extraActivityLen = activityNodes.length * 31 + tailTxt.length;
        }
      }
    }
    const tok = Math.max(0, Number(snap?.usedTokens) || 0);
    return {
      domFp: `${nodeCount}:${textLen}:${userCount}:${extraActivityLen}:${textTail}`,
      tok,
    };
  }

  function createSessionWatchdog(options = {}) {
    const nowFn = typeof options.now === 'function' ? options.now : () => Date.now();
    let enabled = options.enabled !== undefined ? Boolean(options.enabled) : true;
    let stallThresholdSeconds =
      options.stallThresholdSeconds === 'off' ? 'off' : Math.max(30, Number(options.stallThresholdSeconds) || 180);

    // Per-cascadeId tracking
    const stateByCid = new Map();

    const getState = (cid) => {
      const key = cid || 'default-session';
      let s = stateByCid.get(key);
      if (!s) {
        s = {
          lastPct: null,
          lastCommittedPct: null,
          lastTurnCount: null,
          wasStreaming: false,
          lastCompactedCount: 0,
          deltas: [],
          lastDeltaPct: 0,
          spikeDetected: false,
          streamingSince: null,
          lastProgressAt: null,
          lastFingerprint: '',
          lastProgressTok: 0,
          elapsedSec: 0,
          stalled: false,
          stalledForSec: 0,
          stallAlertedForEpisode: false,
          stallDismissedForEpisode: false,
          snoozedUntilTs: null,
          snoozeCount: 0,
          lastTurnElapsedSec: null,
          lastTurnCompletedAt: null,
        };
        stateByCid.set(key, s);
      }
      return s;
    };

    function resetBurn(s) {
      s.deltas = [];
      s.lastDeltaPct = 0;
      s.spikeDetected = false;
    }

    function resetStall(s) {
      s.streamingSince = null;
      s.lastProgressAt = null;
      s.lastFingerprint = '';
      s.lastProgressTok = 0;
      s.elapsedSec = 0;
      s.stalled = false;
      s.stalledForSec = 0;
      s.stallAlertedForEpisode = false;
      s.stallDismissedForEpisode = false;
      s.snoozedUntilTs = null;
      s.snoozeCount = 0;
    }

    function observe({ snap, doc = null, scopeEl = null, threshold = 80 } = {}) {
      if (!enabled || !snap) {
        return {
          avgDeltaPct: 0,
          estimatedTurnsLeft: null,
          spikeDetected: false,
          lastDeltaPct: 0,
          elapsedSec: 0,
          stalled: false,
          stalledForSec: 0,
          newlyStalled: false,
          stallDismissed: false,
          snoozed: false,
          snoozeRemainingSec: 0,
          snoozeCount: 0,
          lastTurnElapsedSec: null,
        };
      }

      const ts = nowFn();
      const s = getState(snap.cascadeId);
      const pct = Number(snap.usedPct) || 0;
      const compactedCount = Number(snap.compactedCount) || 0;

      const turnCount =
        snap.turnCount !== null && snap.turnCount !== undefined && snap.turnCount !== '' && Number.isFinite(Number(snap.turnCount))
          ? Number(snap.turnCount)
          : null;

      // 1) Burn-rate & token spike tracking (coalesce intra-turn streaming polls into turn delta)
      if (compactedCount > s.lastCompactedCount || (s.lastPct !== null && s.lastPct - pct >= 10)) {
        s.lastCompactedCount = Math.max(s.lastCompactedCount, compactedCount);
        resetBurn(s);
        s.lastPct = pct;
        s.lastCommittedPct = pct;
        s.lastTurnCount = turnCount;
        s.wasStreaming = Boolean(snap.streaming);
      } else if (s.lastCommittedPct === null) {
        s.lastPct = pct;
        s.lastCommittedPct = pct;
        s.lastTurnCount = turnCount;
        s.wasStreaming = Boolean(snap.streaming);
      } else if (snap.streaming) {
        s.lastPct = pct;
        s.wasStreaming = true;
      } else {
        const turnAdvanced = turnCount === null
          ? (s.lastTurnCount === null ? true : Boolean(s.wasStreaming))
          : Boolean(s.wasStreaming || (s.lastTurnCount !== null && turnCount > s.lastTurnCount));
        const delta = pct - s.lastCommittedPct;
        s.lastPct = pct;
        const endedStream = s.wasStreaming;
        s.wasStreaming = false;
        if (turnCount !== null) s.lastTurnCount = Math.max(s.lastTurnCount ?? 0, turnCount);
        if ((turnAdvanced || endedStream) && delta >= 1) {
          s.lastCommittedPct = pct;
          s.deltas.push(delta);
          if (s.deltas.length > MAX_DELTAS) s.deltas.shift();
          s.lastDeltaPct = delta;
          s.spikeDetected = delta >= SPIKE_DELTA_PCT;
        } else if (pct !== s.lastCommittedPct && (turnAdvanced || endedStream)) {
          s.lastCommittedPct = pct;
        }
      }

      const avgDeltaPct =
        s.deltas.length > 0
          ? Math.round((s.deltas.reduce((a, b) => a + b, 0) / s.deltas.length) * 10) / 10
          : 0;

      let estimatedTurnsLeft = null;
      const thNum = threshold === 'off' ? null : Number(threshold);
      if (thNum !== null && Number.isFinite(thNum) && avgDeltaPct > 0) {
        if (pct < thNum) {
          estimatedTurnsLeft = Math.max(1, Math.ceil((thNum - pct) / avgDeltaPct));
        } else {
          estimatedTurnsLeft = 0;
        }
      }

      // 2) Streaming stall detection with +5m Snooze & elapsed duration tracking
      let newlyStalled = false;
      let snoozed = false;
      let snoozeRemainingSec = 0;

      if (!snap.streaming || stallThresholdSeconds === 'off') {
        if (!snap.streaming && s.streamingSince !== null) {
          s.lastTurnElapsedSec = Math.max(1, Math.round((ts - s.streamingSince) / 1000));
          s.lastTurnCompletedAt = ts;
        }
        resetStall(s);
      } else {
        const { domFp, tok } = computeConversationFingerprint(doc, snap, scopeEl);
        const isCurrentlySnoozed = s.snoozedUntilTs !== null && ts < s.snoozedUntilTs;
        const hasReliableProgress =
          domFp !== s.lastFingerprint ||
          (!s.stalled && !isCurrentlySnoozed ? tok > s.lastProgressTok : tok - s.lastProgressTok >= 1000);
        if (s.streamingSince === null) {
          s.streamingSince = ts;
          s.lastProgressAt = ts;
          s.lastFingerprint = domFp;
          s.lastProgressTok = tok;
          s.elapsedSec = 0;
          s.stalled = false;
          s.stalledForSec = 0;
          s.snoozedUntilTs = null;
          s.snoozeCount = 0;
        } else if (hasReliableProgress) {
          s.lastFingerprint = domFp;
          s.lastProgressTok = Math.max(s.lastProgressTok, tok);
          s.lastProgressAt = ts;
          s.elapsedSec = Math.max(0, Math.floor((ts - s.streamingSince) / 1000));
          s.stalled = false;
          s.stalledForSec = 0;
          s.stallAlertedForEpisode = false;
          s.stallDismissedForEpisode = false;
          s.snoozedUntilTs = null;
          s.snoozeCount = 0;
        } else {
          s.elapsedSec = Math.max(0, Math.floor((ts - s.streamingSince) / 1000));
          const idleSec = Math.max(0, Math.floor((ts - s.lastProgressAt) / 1000));
          s.stalledForSec = idleSec;

          if (s.snoozedUntilTs !== null && ts < s.snoozedUntilTs) {
            snoozed = true;
            snoozeRemainingSec = Math.max(1, Math.ceil((s.snoozedUntilTs - ts) / 1000));
            s.stalled = false;
          } else {
            if (s.snoozedUntilTs !== null && ts >= s.snoozedUntilTs) {
              s.snoozedUntilTs = null;
            }
            if (idleSec >= stallThresholdSeconds) {
              s.stalled = true;
              if (!s.stallAlertedForEpisode) {
                s.stallAlertedForEpisode = true;
                newlyStalled = true;
              }
            }
          }
        }
      }

      return {
        avgDeltaPct,
        estimatedTurnsLeft,
        spikeDetected: s.spikeDetected,
        lastDeltaPct: s.lastDeltaPct,
        elapsedSec: s.elapsedSec,
        stalled: s.stalled,
        stalledForSec: s.stalledForSec,
        newlyStalled,
        stallDismissed: s.stallDismissedForEpisode,
        snoozed,
        snoozeRemainingSec,
        snoozeCount: s.snoozeCount,
        lastTurnElapsedSec: s.lastTurnElapsedSec,
      };
    }

    function snoozeStall(cascadeId, snoozeSec = DEFAULT_SNOOZE_SECONDS) {
      const s = getState(cascadeId);
      const sec = Math.max(30, Math.min(3600, Math.round(Number(snoozeSec) || DEFAULT_SNOOZE_SECONDS)));
      const until = nowFn() + sec * 1000;
      s.snoozedUntilTs = until;
      s.snoozeCount += 1;
      s.stalled = false;
      s.stallAlertedForEpisode = false;
      s.stallDismissedForEpisode = false;
      return { snoozedUntilTs: until, snoozeSec: sec, snoozeCount: s.snoozeCount };
    }

    function dismissStall(cascadeId) {
      const s = getState(cascadeId);
      s.stallDismissedForEpisode = true;
      s.snoozedUntilTs = null;
    }

    function setConfig({ enabled: nextEnabled, stallThresholdSeconds: nextSec } = {}) {
      if (nextEnabled !== undefined) enabled = Boolean(nextEnabled);
      if (nextSec !== undefined) {
        stallThresholdSeconds = nextSec === 'off' ? 'off' : Math.max(30, Number(nextSec) || 180);
      }
      if (!enabled || stallThresholdSeconds === 'off') {
        for (const s of stateByCid.values()) resetStall(s);
      }
    }

    function reanchorProgressTimestamps() {
      const ts = nowFn();
      for (const s of stateByCid.values()) {
        if (s.streamingSince !== null && !s.stalled) {
          s.lastProgressAt = ts;
          s.stalledForSec = 0;
        }
      }
    }

    function resetAll() {
      stateByCid.clear();
    }

    function getDebugState(cascadeId = null) {
      const s = cascadeId ? stateByCid.get(cascadeId) : null;
      return {
        enabled,
        stallThresholdSeconds,
        trackedSessions: stateByCid.size,
        current: s
          ? {
              lastPct: s.lastPct,
              deltas: [...s.deltas],
              lastDeltaPct: s.lastDeltaPct,
              spikeDetected: s.spikeDetected,
              elapsedSec: s.elapsedSec,
              stalled: s.stalled,
              stalledForSec: s.stalledForSec,
              snoozedUntilTs: s.snoozedUntilTs,
              snoozeCount: s.snoozeCount,
              lastTurnElapsedSec: s.lastTurnElapsedSec,
            }
          : null,
      };
    }

    return {
      observe,
      snoozeStall,
      dismissStall,
      setConfig,
      reanchorProgressTimestamps,
      resetAll,
      getDebugState,
    };
  }

  return {
    SPIKE_DELTA_PCT,
    DEFAULT_SNOOZE_SECONDS,
    computeConversationFingerprint,
    createSessionWatchdog,
  };
});
