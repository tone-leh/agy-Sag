/**
 * Read-only agy-NOV feed-snapshot.json, health-sweep.json, ops/prompts.json,
 * and degraded module-level snapshot reader with strict size/symlink/redaction enforcement.
 */
import os from 'node:os';
import path from 'node:path';
import { readSafeJsonFile } from '../shared/bounded-io.mjs';
import { defaultIsPidAlive } from '../shared/file-lock.mjs';
import { findSymlinkViolation, probeLstat } from '../shared/paths.mjs';
import { MAX_NOV_SNAPSHOT_BYTES, MAX_NOV_TEMPLATES_BYTES, isPlainObject } from '../shared/protocol.mjs';
import { NOV_MODULE_IDS } from './catalog.mjs';
import { resolveNovPaths } from './discovery.mjs';

const NOV_TEMPLATES_MAX_COUNT = 100;

const NOV_FEED_FILES = Object.freeze([
  ['guard', 'audit.json'],
  ['guard', 'snapshots.json'],
  ['guard', 'policy.json'],
  ['radar', 'status-capsule.json'],
  ['radar', 'board.json'],
  ['mem', 'memories.json'],
  ['spec', 'state.json'],
  ['verify', 'state.json'],
  ['turbo', 'prefs.json'],
  ['turbo', 'state.json'],
  ['remote', 'config.json'],
  ['remote', 'state.json'],
  ['remote', 'runtime.json'],
]);

const ALLOWED_PERM_MODES = new Set(['readonly-audit', 'balanced-dev', 'strict-gate']);
const ALLOWED_VERIFY_STATUS = new Set(['pass', 'fail', 'blocked', 'warn', 'skipped', 'running', 'idle']);
const ALLOWED_SETUP_STATES = new Set(['off', 'needs_setup', 'ready']);
const ALLOWED_REMOTE_BIND_MODES = new Set(['local', 'loopback', 'lan', 'public']);

function parseSetupState(raw, fallback = null) {
  if (typeof raw !== 'string') return fallback;
  const s = raw.trim().toLowerCase();
  return ALLOWED_SETUP_STATES.has(s) ? s : fallback;
}

function parseRemoteBindMode(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  return ALLOWED_REMOTE_BIND_MODES.has(s) ? s : null;
}

function extractChannelCount(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw > 0 ? Math.floor(raw) : 0;
  }
  if (Array.isArray(raw)) {
    let cnt = 0;
    for (const entry of raw) {
      if (typeof entry === 'string' && entry.trim()) cnt += 1;
      else if (isPlainObject(entry)) cnt += 1;
    }
    return cnt;
  }
  if (isPlainObject(raw)) {
    return toSafeNonNegInt(raw.count ?? raw.total);
  }
  return 0;
}

function toSafeNonNegInt(val) {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function parseOptionalNonNegInt(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

function parseBoundedIsoTimestamp(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s || s.length > 48) return null;
  const t = Date.parse(s);
  return Number.isFinite(t) && t > 0 ? s : null;
}

/**
 * Strictly O(n) single-pass indexOf state-machine stripper for nested & unclosed
 * `<private>...</private>` blocks. Uses exact per-slice ASCII tag matching so
 * Unicode multi-code-unit lowercasing (e.g. `İ` -> `i\u0307`) never shifts offsets,
 * and stops malformed opening tags at the next `<` without swallowing nested tags.
 */
function stripPrivateTagBlocks(raw) {
  const input = String(raw || '');
  const len = input.length;
  let out = '';
  let pos = 0;
  let depth = 0;

  const isHtmlWhitespace = (ch) => ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f';
  const isBoundary = (ch) => !ch || ch === '>' || ch === '/' || isHtmlWhitespace(ch);

  // Single-pass quote-aware tag terminator scanner:
  // ignores `>` / `<` / `</private>` inside attribute quotes and reaches EOF in strictly O(n).
  const scanTagEnd = (startIdx) => {
    let quote = '';
    for (let i = startIdx; i < len; i += 1) {
      const ch = input[i];
      if (quote) {
        if (ch === quote) quote = '';
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        return { kind: 'gt', index: i };
      } else if (ch === '<') {
        return { kind: 'lt', index: i };
      }
    }
    return { kind: 'eof', index: len };
  };

  while (pos < len) {
    const lt = input.indexOf('<', pos);
    if (lt === -1) {
      if (depth === 0) out += input.slice(pos);
      else out += '[REDACTED]';
      break;
    }
    if (depth === 0) out += input.slice(pos, lt);

    const openCand = input.slice(lt, lt + 8);
    if (openCand.length === 8 && openCand.toLowerCase() === '<private' && isBoundary(input[lt + 8])) {
      const term = scanTagEnd(lt + 8);
      depth += 1;
      if (term.kind === 'gt') {
        pos = term.index + 1;
      } else if (term.kind === 'lt') {
        pos = term.index;
      } else {
        out += '[REDACTED]';
        depth = 0;
        pos = len;
        break;
      }
      continue;
    }

    const closeCand = input.slice(lt, lt + 9);
    if (closeCand.length === 9 && closeCand.toLowerCase() === '</private') {
      let cEnd = lt + 9;
      while (cEnd < len && isHtmlWhitespace(input[cEnd])) {
        cEnd += 1;
      }
      if (cEnd < len && input[cEnd] === '>') {
        if (depth > 0) {
          depth -= 1;
          if (depth === 0) out += '[REDACTED]';
        }
        pos = cEnd + 1;
        continue;
      }
      // Malformed closing tag (e.g. attributes `</private foo>`, trailing slash `</private/>`, or missing `>`)
      if (depth > 0) {
        if (isBoundary(input[lt + 9])) {
          const term = scanTagEnd(lt + 9);
          if (term.kind === 'gt') {
            pos = term.index + 1;
          } else if (term.kind === 'lt') {
            pos = term.index;
          } else {
            out += '[REDACTED]';
            depth = 0;
            pos = len;
            break;
          }
          continue;
        }
        pos = lt + 1;
        continue;
      }
    }

    if (depth === 0) {
      out += '<';
      pos = lt + 1;
      continue;
    }
    // Inside an open <private> block: skip HTML/XML comments (`<!--...-->`), CDATA sections
    // (`<![CDATA[...]]>`), and any complete nested non-private tag (including quoted attributes
    // that embed `>` or `</private>`) strictly linearly without prematurely decrementing depth.
    if (input.startsWith('<!--', lt)) {
      const endCmt = input.indexOf('-->', lt + 4);
      if (endCmt === -1) {
        out += '[REDACTED]';
        depth = 0;
        pos = len;
        break;
      }
      pos = endCmt + 3;
      continue;
    }
    if (input.startsWith('<![CDATA[', lt)) {
      const endCdata = input.indexOf(']]>', lt + 9);
      if (endCdata === -1) {
        out += '[REDACTED]';
        depth = 0;
        pos = len;
        break;
      }
      pos = endCdata + 3;
      continue;
    }
    const tagInitial = input[lt + 1] || '';
    if (/[A-Za-z/?!]/.test(tagInitial)) {
      const term = scanTagEnd(lt + 1);
      if (term.kind === 'gt') {
        pos = term.index + 1;
      } else if (term.kind === 'lt') {
        pos = term.index;
      } else {
        out += '[REDACTED]';
        depth = 0;
        pos = len;
        break;
      }
      continue;
    }
    pos = lt + 1;
  }

  if (depth > 0) out += '[REDACTED]';
  return out;
}

function redactSecretsPreservingLayout(raw) {
  let s = stripPrivateTagBlocks(raw);
  s = s.replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, '[REDACTED]');
  s = s.replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/g, '[REDACTED]');
  s = s.replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer [REDACTED]');
  s = s.replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, '[REDACTED]');
  s = s.replace(
    /\b(?:sk-proj-|sk-ant-|sk_(?:live|test)_|sk-|gh[pousr]_|github_pat_|glpat-|AIza|AKIA|ASIA|xox[baprs]-|npm_)[A-Za-z0-9_-]{8,}\b/g,
    '[REDACTED]'
  );
  s = s.replace(/\b(api[_-]?key|secret|token|password|passwd|auth)\s*[:=]\s*["']?[A-Za-z0-9._~+/=-]{8,}["']?/gi, '$1=[REDACTED]');
  return s;
}

export function redactNovFeedText(raw, maxLen = 120) {
  if (typeof raw !== 'string') return '';
  return redactSecretsPreservingLayout(raw).replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function redactNovTemplateBody(raw, maxLen = 4000) {
  if (typeof raw !== 'string') return '';
  return redactSecretsPreservingLayout(raw).trim().slice(0, maxLen);
}

function readSafeNovRootJson(dataDir, homeDir, fileName, maxBytes = MAX_NOV_SNAPSHOT_BYTES) {
  const res = readSafeJsonFile(path.join(dataDir, fileName), {
    maxBytes,
    baseDir: dataDir,
    homeDir,
    rejectForbiddenKeys: true,
  });
  return { ok: res.ok, exists: res.exists, status: res.status, data: res.data, error: res.error };
}

function readSafeNovSubJson(dataDir, homeDir, subDir, fileName, maxBytes = MAX_NOV_TEMPLATES_BYTES) {
  const dirPath = path.join(dataDir, subDir);
  const res = readSafeJsonFile(path.join(dirPath, fileName), {
    maxBytes,
    baseDir: dirPath,
    homeDir,
    rejectForbiddenKeys: true,
  });
  return { ok: res.ok, exists: res.exists, status: res.status, data: res.data, error: res.error };
}

function readSafeNovModuleJson(dataDir, homeDir, subDir, fileName, maxBytes = MAX_NOV_TEMPLATES_BYTES) {
  // Prefer agy-NOV v0.7+ layout (dataDir/modules/<subDir>/<fileName>).
  // Fall back to legacy (dataDir/<subDir>/<fileName>) ONLY when the new file itself is strictly missing
  // (never masked by an empty modules/<subDir>/ directory, and never swallowing security/parse errors).
  const modRes = readSafeNovSubJson(dataDir, homeDir, path.join('modules', subDir), fileName, maxBytes);
  if (!modRes.ok || modRes.exists || modRes.status !== 'missing') {
    return modRes;
  }
  return readSafeNovSubJson(dataDir, homeDir, subDir, fileName, maxBytes);
}

export function readNovOpsTemplates(opts = {}) {
  const homeDir = opts.homeDir || os.homedir();
  const paths = resolveNovPaths(opts);
  if (!paths.dataDir) {
    return { ok: false, available: false, templates: [], error: 'Rejected or inaccessible agy-NOV data directory' };
  }
  const modSub = path.join('modules', 'ops');

  // Check dataDir parent symlink safety first
  const dataViolation = findSymlinkViolation(paths.dataDir, homeDir);
  if (dataViolation) {
    return { ok: false, available: false, templates: [], error: dataViolation };
  }

  const res = readSafeNovModuleJson(paths.dataDir, homeDir, 'ops', 'prompts.json', MAX_NOV_TEMPLATES_BYTES);
  // If modules/ops directory itself was a non-dir/symlink inside dataDir, modSub check surfaced !res.ok
  if (!res.ok) {
    return { ok: false, available: false, templates: [], error: res.error || 'Failed to read agy-NOV prompts.json' };
  }
  if (!res.exists) {
    // Also check if legacy ops dir had symlink violation (covered by readSafeNovModuleJson), otherwise clean absent
    void modSub;
    return { ok: true, available: false, templates: [] };
  }

  const parsed = res.data;
  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray(parsed.prompts)
      ? parsed.prompts
      : [];
  const templates = [];
  const seen = new Set();
  for (const item of list) {
    if (templates.length >= NOV_TEMPLATES_MAX_COUNT) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rawId = typeof item.id === 'string' ? redactNovFeedText(item.id, 64) : '';
    const title = typeof item.title === 'string' ? redactNovFeedText(item.title, 80) : '';
    const body = typeof item.body === 'string' ? redactNovTemplateBody(item.body, 4000) : '';
    if (!title || !body) continue;
    const safeId = rawId || `nov-${templates.length + 1}`;
    if (seen.has(safeId)) continue;
    seen.add(safeId);
    const description = typeof item.description === 'string' ? redactNovFeedText(item.description, 200) : '';
    const tags = Array.isArray(item.tags)
      ? item.tags
          .filter((x) => typeof x === 'string')
          .map((x) => redactNovFeedText(x, 24))
          .filter(Boolean)
          .slice(0, 6)
      : [];
    templates.push({
      id: safeId,
      source: 'nov',
      title,
      description,
      tags,
      body,
    });
  }
  return { ok: true, available: true, templates };
}

function statOneFeedPath(baseDir, relParts) {
  let cur = baseDir;
  for (let i = 0; i < relParts.length - 1; i += 1) {
    cur = path.join(cur, relParts[i]);
    const dirProbe = probeLstat(cur);
    if (!dirProbe.exists) return dirProbe.code === 'ENOENT' ? 'missing' : 'unsafe';
    if (dirProbe.stat.isSymbolicLink() || !dirProbe.stat.isDirectory()) return 'unsafe';
  }
  const fPath = path.join(cur, relParts[relParts.length - 1]);
  const fProbe = probeLstat(fPath);
  if (!fProbe.exists) return fProbe.code === 'ENOENT' ? 'missing' : 'unsafe';
  const fStat = fProbe.stat;
  if (fStat.isSymbolicLink() || !fStat.isFile()) return 'unsafe';
  return `${fStat.dev || 0}:${fStat.ino || 0}:${fStat.mtimeMs || 0}:${fStat.ctimeMs || 0}:${fStat.size || 0}`;
}

export function computeNovFeedSignature(opts = {}) {
  const homeDir = opts.homeDir || os.homedir();
  const paths = resolveNovPaths(opts);
  const dataDir = paths.dataDir;
  if (!dataDir || findSymlinkViolation(dataDir, homeDir)) return `${dataDir || ''}|invalid-dir`;
  const dirProbe = probeLstat(dataDir);
  if (!dirProbe.exists) {
    if (dirProbe.code !== 'ENOENT') return `${dataDir}|invalid-dir`;
    return 'missing-feed';
  }
  if (dirProbe.stat.isSymbolicLink() || !dirProbe.stat.isDirectory()) return `${dataDir}|invalid-dir`;

  const snapSig = statOneFeedPath(dataDir, ['feed-snapshot.json']);
  const sweepSig = statOneFeedPath(dataDir, ['health-sweep.json']);
  const moduleParts = [];
  for (const [subDir, fileName] of NOV_FEED_FILES) {
    const modSig = statOneFeedPath(dataDir, ['modules', subDir, fileName]);
    moduleParts.push(modSig !== 'missing' ? modSig : statOneFeedPath(dataDir, [subDir, fileName]));
  }
  const hasAnyFeedSource =
    snapSig !== 'missing' || sweepSig !== 'missing' || moduleParts.some((p) => p !== 'missing');
  if (!hasAnyFeedSource) {
    return 'missing-feed';
  }
  const cfgSig = statOneFeedPath(dataDir, ['config.json']);
  return [dataDir, snapSig, sweepSig, cfgSig, ...moduleParts].join('|');
}

function selectLatestByTimestamp(events, tsKeys = ['timestamp', 'ts']) {
  if (!Array.isArray(events) || events.length === 0) return null;
  let best = null;
  let bestTs = -Infinity;
  for (const ev of events) {
    if (!ev || typeof ev !== 'object') continue;
    let rawTs = '';
    for (const k of tsKeys) {
      if (typeof ev[k] === 'string' && ev[k].trim()) {
        rawTs = ev[k].trim();
        break;
      }
    }
    const parsedTs = rawTs ? Date.parse(rawTs) : NaN;
    const score = Number.isFinite(parsedTs) ? parsedTs : -Infinity;
    if (best === null || score > bestTs || (score === -Infinity && bestTs === -Infinity)) {
      bestTs = score;
      best = ev;
    }
  }
  return best || events[events.length - 1];
}

function parseHealthSweep(raw) {
  if (!isPlainObject(raw)) return null;
  const scoreRaw = Number(raw.score ?? raw.healthScore ?? raw.summary?.score);
  const score = Number.isFinite(scoreRaw) ? Math.max(0, Math.min(100, Math.round(scoreRaw))) : null;
  const grade = typeof raw.grade === 'string' ? redactNovFeedText(raw.grade, 12) : null;
  const status = typeof raw.status === 'string' ? redactNovFeedText(raw.status, 24).toLowerCase() : null;
  const warningsCount = toSafeNonNegInt(raw.warningsCount ?? (Array.isArray(raw.warnings) ? raw.warnings.length : 0));
  if (score === null && !grade && !status) return null;
  return { score, grade, status, warningsCount };
}

function emptyFeedShape(healthSweep = null) {
  return {
    configUpdatedAt: null,
    setupStates: {},
    guard: { blockedCount: 0, askCount: 0, forceAskCount: 0, permissionMode: null, snapshotCount: 0, latestSnapshotId: null, latestBlocked: null },
    radar: { awaitingCount: 0, runningCount: 0, observedSessionCount: null, headline: '' },
    mem: { totalCount: 0, totalMemories: 0, driftedCount: 0 },
    spec: { writeLockActive: false, specsCount: 0, activeSpecId: null, activeSpecTitle: '' },
    verify: { enforceOnStop: false, enabledCommandsCount: null, lastStatus: null, dirtyFilesCount: 0 },
    turbo: { enabled: false, autoRtk: false, setupState: null },
    remote: { enabled: false, running: false, bindMode: null, configuredChannels: 0, enabledChannels: 0, setupState: null },
    xray: null,
    healthSweep,
    alerts: [],
  };
}

export function readNovFeed(opts = {}) {
  const homeDir = opts.homeDir || os.homedir();
  const paths = resolveNovPaths(opts);
  if (!paths.dataDir) {
    return {
      ok: false,
      available: false,
      errors: ['Rejected or inaccessible agy-NOV data directory'],
      feed: emptyFeedShape(null),
    };
  }

  const sweepRes = readSafeNovRootJson(paths.dataDir, homeDir, 'health-sweep.json', MAX_NOV_SNAPSHOT_BYTES);
  const healthSweep = sweepRes.ok && sweepRes.exists ? parseHealthSweep(sweepRes.data) : null;

  const snapFeedRes = readSafeNovRootJson(paths.dataDir, homeDir, 'feed-snapshot.json', MAX_NOV_SNAPSHOT_BYTES);
  if (!snapFeedRes.ok) {
    return {
      ok: false,
      available: false,
      errors: [snapFeedRes.error || 'Failed to read feed-snapshot.json'],
      feed: emptyFeedShape(healthSweep),
    };
  }

  if (snapFeedRes.exists) {
    if (!isPlainObject(snapFeedRes.data)) {
      return {
        ok: false,
        available: false,
        errors: ['Malformed feed-snapshot.json: root must be a plain object'],
        feed: emptyFeedShape(healthSweep),
      };
    }
    const snap = snapFeedRes.data;
    const s = snap.summary && typeof snap.summary === 'object' ? snap.summary : snap;
    const g = s.guard && typeof s.guard === 'object' ? s.guard : {};
    const r = s.radar && typeof s.radar === 'object' ? s.radar : {};
    const m = s.mem && typeof s.mem === 'object' ? s.mem : {};
    const sp = s.spec && typeof s.spec === 'object' ? s.spec : {};
    const vf = s.verify && typeof s.verify === 'object' ? s.verify : {};
    const tb = s.turbo && typeof s.turbo === 'object' ? s.turbo : {};
    const rm = s.remote && typeof s.remote === 'object' ? s.remote : {};
    const xr = s.xray && typeof s.xray === 'object' ? s.xray : null;
    const rawSnapStates = snap.setupStates && typeof snap.setupStates === 'object'
      ? snap.setupStates
      : s.setupStates && typeof s.setupStates === 'object'
        ? s.setupStates
        : {};
    const setupStates = {};
    for (const modId of NOV_MODULE_IDS) {
      const modObj = s[modId] && typeof s[modId] === 'object' ? s[modId] : null;
      const st = parseSetupState(modObj?.setupState ?? rawSnapStates[modId]);
      if (st) setupStates[modId] = st;
    }
    const lastEv = g.lastEvent && typeof g.lastEvent === 'object' ? g.lastEvent : null;
    const lastEvDecision = typeof lastEv?.decision === 'string' ? lastEv.decision.trim().toLowerCase().slice(0, 24) : '';
    const permMode = typeof g.permissionMode === 'string' && ALLOWED_PERM_MODES.has(g.permissionMode.trim()) ? g.permissionMode.trim() : null;
    const rawVerifyStatus = vf.lastStatus ?? vf.status;
    const verifyStatus = typeof rawVerifyStatus === 'string' && ALLOWED_VERIFY_STATUS.has(rawVerifyStatus.trim().toLowerCase()) ? rawVerifyStatus.trim().toLowerCase() : null;
    const forceAskCount = toSafeNonNegInt(g.forceAskCount ?? (lastEvDecision === 'force_ask' ? 1 : 0));
    const rawAlerts = Array.isArray(snap.alerts) ? snap.alerts : Array.isArray(s.alerts) ? s.alerts : [];
    const alerts = rawAlerts
      .slice(0, 4)
      .map((a) => {
        if (typeof a === 'string') return redactNovFeedText(a, 100);
        if (a && typeof a === 'object') return redactNovFeedText(a.message || a.title || a.summary || '', 100);
        return '';
      })
      .filter(Boolean);
    const lastEvTs = typeof lastEv?.timestamp === 'string' ? lastEv.timestamp : typeof lastEv?.ts === 'string' ? lastEv.ts : '';
    const lastEvTool = lastEv?.toolName ?? lastEv?.tool ?? '';
    const lastEvReason = lastEv?.reason ?? lastEv?.summary ?? '';
    const xraySummary = xr
      ? {
          totalTokens: toSafeNonNegInt(xr.totalTokens),
          cacheHitPct: Number.isFinite(Number(xr.cacheHitPct)) ? Math.max(0, Math.min(100, Math.round(Number(xr.cacheHitPct)))) : null,
          sessionCount: toSafeNonNegInt(xr.sessionCount),
        }
      : null;
    const specSetupState = parseSetupState(sp.setupState);
    const radarAwaiting = toSafeNonNegInt(r.awaitingCount);
    const configUpdatedAt = parseBoundedIsoTimestamp(snap.configUpdatedAt ?? s.configUpdatedAt);
    const totalMemCount = toSafeNonNegInt(m.totalMemories ?? m.totalCount);
    const verifyEnabledCmds = parseOptionalNonNegInt(
      vf.enabledCommandsCount ?? vf.commandsCount ?? (Array.isArray(vf.commands) ? vf.commands.length : null)
    );
    const remoteSetupState = parseSetupState(rm.setupState);
    const turboSetupState = parseSetupState(tb.setupState);

    return {
      ok: true,
      available: true,
      errors: [],
      source: 'feed-snapshot',
      feed: {
        configUpdatedAt,
        setupStates,
        guard: {
          blockedCount: toSafeNonNegInt(g.blockedCount),
          askCount: toSafeNonNegInt(g.askCount),
          forceAskCount,
          permissionMode: permMode,
          snapshotCount: toSafeNonNegInt(g.snapshotCount),
          latestSnapshotId: typeof g.latestSnapshotId === 'string' ? redactNovFeedText(g.latestSnapshotId, 64) : null,
          latestBlocked: lastEv
            ? {
                ts: lastEvTs.slice(0, 40),
                tool: redactNovFeedText(lastEvTool, 48),
                decision: lastEvDecision || 'deny',
                reason: redactNovFeedText(lastEvReason, 120),
              }
            : null,
        },
        radar: {
          awaitingCount: radarAwaiting,
          runningCount: toSafeNonNegInt(r.runningCount),
          observedSessionCount: parseOptionalNonNegInt(r.observedSessionCount),
          headline: redactNovFeedText(r.headline || (radarAwaiting > 0 ? `${radarAwaiting} awaiting` : ''), 80),
        },
        mem: {
          totalCount: totalMemCount,
          totalMemories: totalMemCount,
          driftedCount: toSafeNonNegInt(m.staleCount ?? m.driftedCount),
        },
        spec: {
          available: Boolean(s.spec && typeof s.spec === 'object' && sp.setupState !== 'needs_setup'),
          setupState: specSetupState,
          specsCount: toSafeNonNegInt(sp.specsCount ?? sp.count),
          writeLockActive: sp.writeLockActive === true,
          activeSpecId: typeof sp.activeSpecId === 'string' ? redactNovFeedText(sp.activeSpecId, 64) : null,
          activeSpecTitle: redactNovFeedText(sp.title || sp.activeSpecTitle, 80),
        },
        verify: {
          enforceOnStop: vf.enforceOnStop === true,
          enabledCommandsCount: verifyEnabledCmds,
          lastStatus: verifyStatus,
          dirtyFilesCount: toSafeNonNegInt(vf.dirtyFilesCount),
        },
        turbo: {
          enabled: tb.enabled === true,
          autoRtk: tb.autoRtk === true,
          setupState: turboSetupState,
        },
        remote: {
          enabled: rm.enabled === true,
          running: rm.running === true,
          bindMode: parseRemoteBindMode(rm.bindMode),
          configuredChannels: extractChannelCount(rm.configuredChannels),
          enabledChannels: extractChannelCount(rm.enabledChannels),
          setupState: remoteSetupState,
        },
        xray: xraySummary,
        healthSweep,
        alerts,
      },
    };
  }

  // Degraded module-level snapshot path
  const errors = [];
  const auditRes = readSafeNovModuleJson(paths.dataDir, homeDir, 'guard', 'audit.json');
  const snapRes = readSafeNovModuleJson(paths.dataDir, homeDir, 'guard', 'snapshots.json');
  const policyRes = readSafeNovModuleJson(paths.dataDir, homeDir, 'guard', 'policy.json');
  const radarRes = readSafeNovModuleJson(paths.dataDir, homeDir, 'radar', 'status-capsule.json');
  const boardRes = readSafeNovModuleJson(paths.dataDir, homeDir, 'radar', 'board.json');
  const memRes = readSafeNovModuleJson(paths.dataDir, homeDir, 'mem', 'memories.json');
  const specRes = readSafeNovModuleJson(paths.dataDir, homeDir, 'spec', 'state.json');
  const verifyRes = readSafeNovModuleJson(paths.dataDir, homeDir, 'verify', 'state.json');
  const turboPrefsRes = readSafeNovModuleJson(paths.dataDir, homeDir, 'turbo', 'prefs.json');
  const turboStateRes = readSafeNovModuleJson(paths.dataDir, homeDir, 'turbo', 'state.json');
  const remoteCfgRes = readSafeNovModuleJson(paths.dataDir, homeDir, 'remote', 'config.json');
  const remoteLegacyRes = readSafeNovModuleJson(paths.dataDir, homeDir, 'remote', 'state.json');
  const remoteRuntimeRes = readSafeNovModuleJson(paths.dataDir, homeDir, 'remote', 'runtime.json');
  const cfgRootRes = readSafeNovRootJson(paths.dataDir, homeDir, 'config.json', MAX_NOV_SNAPSHOT_BYTES);

  const objectExpected = [
    [policyRes, 'guard/policy.json'],
    [radarRes, 'radar/status-capsule.json'],
    [boardRes, 'radar/board.json'],
    [specRes, 'spec/state.json'],
    [verifyRes, 'verify/state.json'],
    [turboPrefsRes, 'turbo/prefs.json'],
    [turboStateRes, 'turbo/state.json'],
    [remoteCfgRes, 'remote/config.json'],
    [remoteLegacyRes, 'remote/state.json'],
    [remoteRuntimeRes, 'remote/runtime.json'],
    [cfgRootRes, 'config.json'],
  ];
  const objectOrArrayExpected = [
    [auditRes, 'guard/audit.json'],
    [snapRes, 'guard/snapshots.json'],
    [memRes, 'mem/memories.json'],
  ];
  for (const [r, label] of [...objectExpected, ...objectOrArrayExpected]) {
    if (!r.ok && r.error) errors.push(r.error);
    else if (r.ok && r.exists) {
      const validShape = objectExpected.some(([cand]) => cand === r)
        ? isPlainObject(r.data)
        : Array.isArray(r.data) || isPlainObject(r.data);
      if (!validShape) {
        errors.push(`Malformed ${label}: unexpected JSON root type`);
        r.ok = false;
        r.data = null;
      }
    }
  }

  // 1) Guard summary
  const auditArr = Array.isArray(auditRes.data)
    ? auditRes.data
    : Array.isArray(auditRes.data?.events)
      ? auditRes.data.events
      : [];
  const blocked = auditArr.filter((e) => {
    const d = String(e?.decision || e?.action || e?.outcome || '').toLowerCase();
    return d === 'block' || d === 'blocked' || d === 'deny' || d === 'denied';
  });
  const asked = auditArr.filter((e) => {
    const d = String(e?.decision || e?.action || e?.outcome || '').toLowerCase();
    return d === 'ask' || d === 'force_ask';
  });
  const forceAsked = auditArr.filter((e) => {
    const d = String(e?.decision || e?.action || e?.outcome || '').toLowerCase();
    return d === 'force_ask';
  });
  const latestBlk = blocked.length ? selectLatestByTimestamp(blocked) : forceAsked.length ? selectLatestByTimestamp(forceAsked) : null;
  const snapArr = Array.isArray(snapRes.data)
    ? snapRes.data
    : Array.isArray(snapRes.data?.snapshots)
      ? snapRes.data.snapshots
      : [];
  const latestSnap = snapArr.length ? selectLatestByTimestamp(snapArr, ['createdAt', 'timestamp']) : null;
  const polData = isPlainObject(policyRes.data) ? policyRes.data : {};
  const rawPerm = typeof polData.permissionMode === 'string'
    ? polData.permissionMode
    : typeof polData.mode === 'string'
      ? polData.mode
      : null;
  const permissionMode = rawPerm && ALLOWED_PERM_MODES.has(rawPerm.trim()) ? rawPerm.trim() : null;

  // 2) Radar capsule + board summary (board.sessions supports both dict map and array)
  const rData = isPlainObject(radarRes.data) ? radarRes.data : {};
  const bData = isPlainObject(boardRes.data) ? boardRes.data : {};
  const hasBoardSessions = Boolean(boardRes.exists && boardRes.ok && (Array.isArray(bData.sessions) || isPlainObject(bData.sessions)));
  const boardSessions = Array.isArray(bData.sessions)
    ? bData.sessions.filter(isPlainObject)
    : isPlainObject(bData.sessions)
      ? Object.values(bData.sessions).filter(isPlainObject)
      : [];
  const awaitingCount = toSafeNonNegInt(
    rData.awaitingCount ??
      rData.awaiting ??
      rData.counts?.awaiting_approval ??
      rData.counts?.awaiting ??
      bData.awaitingCount ??
      boardSessions.filter((x) => x?.status === 'awaiting_approval' || x?.status === 'awaiting').length
  );
  const runningCount = toSafeNonNegInt(
    rData.runningCount ??
      rData.running ??
      rData.counts?.running ??
      bData.runningCount ??
      boardSessions.filter((x) => x?.status === 'running' || x?.status === 'active').length
  );
  const observedSessionCount = parseOptionalNonNegInt(
    rData.observedSessionCount ??
      rData.counts?.total ??
      bData.observedSessionCount ??
      (hasBoardSessions ? boardSessions.length : null)
  );
  const headline = redactNovFeedText(rData.headline || bData.headline || (awaitingCount > 0 ? `${awaitingCount} awaiting` : ''), 80);

  // 3) Memory drift summary (supports array, { memories }, { entries }, and { items })
  const memArr = Array.isArray(memRes.data)
    ? memRes.data
    : Array.isArray(memRes.data?.memories)
      ? memRes.data.memories
      : Array.isArray(memRes.data?.items)
        ? memRes.data.items
        : Array.isArray(memRes.data?.entries)
          ? memRes.data.entries
          : [];
  const driftedCount = memArr.filter((m) => {
    if (m?.drifted === true || m?.stale === true) return true;
    const status = String(m?.driftStatus || m?.status || '').toLowerCase();
    if (status === 'drifted' || status === 'stale' || status === 'missing') return true;
    if (Array.isArray(m?.anchors)) {
      return m.anchors.some((a) => {
        const ds = String(a?.driftStatus || '').toLowerCase();
        return ds === 'drifted' || ds === 'stale' || ds === 'missing';
      });
    }
    return false;
  }).length;

  // 4) Spec write-lock summary (strictly status === 'draft' && enforcePlanBeforeWrite === true)
  const sData = isPlainObject(specRes.data) ? specRes.data : {};
  let activeSpec = null;
  let specsCount = 0;
  if (Array.isArray(sData.specs)) {
    specsCount = sData.specs.length;
    if (sData.activeSpecId) {
      activeSpec = sData.specs.find((sp) => sp?.id === sData.activeSpecId) || null;
    }
  } else if (isPlainObject(sData.specs)) {
    specsCount = Object.keys(sData.specs).length;
    if (sData.activeSpecId && typeof sData.activeSpecId === 'string') {
      const candidate = sData.specs[sData.activeSpecId];
      if (isPlainObject(candidate)) activeSpec = candidate;
    }
  }
  const writeLockActive = Boolean(
    activeSpec &&
      activeSpec.status === 'draft' &&
      activeSpec.enforcePlanBeforeWrite === true
  );
  const specSetupState = !specRes.exists || !specRes.ok ? 'off' : activeSpec || specsCount > 0 ? 'ready' : 'needs_setup';

  // 5) Verify summary (aligns NOV verify/state.json policy/evidence/sessions + legacy flat fallbacks)
  const vData = isPlainObject(verifyRes.data) ? verifyRes.data : {};
  const vPolicy = isPlainObject(vData.policy) ? vData.policy : null;
  const verifyEnforceOnStop = vPolicy && typeof vPolicy.enforceOnStop === 'boolean'
    ? vPolicy.enforceOnStop
    : Boolean(vData.enforceOnStop);

  let verifyLastStatus = null;
  const vEvidence = Array.isArray(vData.evidence) ? vData.evidence : [];
  if (vEvidence.length > 0) {
    const latestEv = selectLatestByTimestamp(vEvidence, ['timestamp', 'createdAt']);
    if (latestEv) {
      const outcome = typeof latestEv.outcome === 'string' ? latestEv.outcome.trim().toLowerCase() : '';
      if (outcome === 'blocked' || latestEv.blocked === true) verifyLastStatus = 'blocked';
      else if (outcome === 'pass' || outcome === 'guardrail-allow' || latestEv.passed === true) verifyLastStatus = 'pass';
      else verifyLastStatus = 'fail';
    }
  }
  if (!verifyLastStatus) {
    const vRawStatus = typeof (vData.lastStatus ?? vData.status) === 'string'
      ? String(vData.lastStatus ?? vData.status).trim().toLowerCase()
      : null;
    if (vRawStatus && ALLOWED_VERIFY_STATUS.has(vRawStatus)) {
      verifyLastStatus = vRawStatus;
    } else if (verifyRes.exists && verifyRes.ok) {
      verifyLastStatus = 'idle';
    }
  }

  let verifyDirtyFilesCount = toSafeNonNegInt(vData.dirtyFilesCount);
  if (vData.sessions && (Array.isArray(vData.sessions) || isPlainObject(vData.sessions))) {
    const dirtySet = new Set();
    const sessionList = Array.isArray(vData.sessions) ? vData.sessions : Object.values(vData.sessions);
    for (const sess of sessionList) {
      if (!isPlainObject(sess) || !Array.isArray(sess.dirtyFiles)) continue;
      for (const f of sess.dirtyFiles) {
        if (typeof f === 'string' && f.trim()) dirtySet.add(f.trim());
      }
    }
    if (dirtySet.size > 0 || vData.dirtyFilesCount === undefined) {
      verifyDirtyFilesCount = dirtySet.size;
    }
  }

  const configUpdatedAt = cfgRootRes.ok && cfgRootRes.exists && cfgRootRes.data
    ? parseBoundedIsoTimestamp(cfgRootRes.data.updatedAt)
    : null;

  const hasPolicyVerifyCmds = Array.isArray(vData.policy?.commands);
  const rawVerifyCmds = hasPolicyVerifyCmds
    ? vData.policy.commands
    : Array.isArray(vData.commands)
      ? vData.commands
      : null;
  const countEnabledVerifyCmds = (cmds, requireExecutable) => {
    let cnt = 0;
    for (const c of cmds) {
      if (!isPlainObject(c) || c.enabled === false) continue;
      const exec = typeof c.executable === 'string' ? c.executable.trim() : '';
      if (exec) {
        cnt += 1;
      } else if (!requireExecutable) {
        const fallbackCmd = typeof c.cmd === 'string' ? c.cmd.trim() : typeof c.command === 'string' ? c.command.trim() : '';
        if (fallbackCmd) cnt += 1;
      }
    }
    return cnt;
  };
  const verifyEnabledCmds = parseOptionalNonNegInt(
    hasPolicyVerifyCmds
      ? countEnabledVerifyCmds(rawVerifyCmds, true)
      : (vData.enabledCommandsCount ?? vData.commandsCount ?? (rawVerifyCmds ? countEnabledVerifyCmds(rawVerifyCmds, false) : null))
  );
  const tPrefsData = isPlainObject(turboPrefsRes.data) ? turboPrefsRes.data : {};
  const tStateData = isPlainObject(turboStateRes.data) ? turboStateRes.data : {};
  const rmCfgData = isPlainObject(remoteCfgRes.data) ? remoteCfgRes.data : {};
  const rmLegacyData = isPlainObject(remoteLegacyRes.data) ? remoteLegacyRes.data : {};
  const rmRtData = isPlainObject(remoteRuntimeRes.data) ? remoteRuntimeRes.data : {};
  const cfgMods = cfgRootRes.ok && isPlainObject(cfgRootRes.data?.modules) ? cfgRootRes.data.modules : {};

  const rtPort = typeof rmRtData.port === 'number' ? rmRtData.port : Number.NaN;
  const rtPid = typeof rmRtData.pid === 'number' ? rmRtData.pid : Number.NaN;
  const validRtPort = Number.isInteger(rtPort) && rtPort >= 1 && rtPort <= 65535;
  const validRtPid = Number.isInteger(rtPid) && rtPid > 0 && rtPid <= 2_147_483_647;
  const rtAliveUpstream = validRtPort && validRtPid && defaultIsPidAlive(rtPid);
  const rtAliveLegacy =
    rmRtData.port === undefined &&
    Boolean(rmRtData.running) &&
    (!Number.isInteger(rtPid) || (validRtPid && defaultIsPidAlive(rtPid)));
  const hasRemoteEnabledCfg = typeof cfgMods.remote === 'boolean';
  const remoteEnabled = hasRemoteEnabledCfg ? cfgMods.remote === true : rmLegacyData.enabled === true;

  let rtAlive = false;
  let remoteBindMode = null;
  let remoteConfigured = 0;
  let remoteEnabledCh = 0;
  let remoteSetupState = 'off';
  if (remoteEnabled) {
    rtAlive = Boolean(rtAliveUpstream || rtAliveLegacy);
    const hasPublicBaseUrl =
      typeof rmCfgData.publicBaseUrl === 'string' && /^https?:\/\//i.test(rmCfgData.publicBaseUrl.trim());
    const rawRemoteHost =
      rtAlive && typeof rmRtData.host === 'string' && rmRtData.host.trim()
        ? rmRtData.host.trim()
        : typeof rmCfgData.host === 'string' && rmCfgData.host.trim()
          ? rmCfgData.host.trim()
          : '';
    const isLoopbackRemoteHost = (h) => {
      const norm = String(h || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
      return norm === '' || norm === '127.0.0.1' || norm === 'localhost' || norm === '::1';
    };
    remoteBindMode = hasPublicBaseUrl
      ? 'public'
      : rawRemoteHost && !isLoopbackRemoteHost(rawRemoteHost)
        ? 'lan'
        : 'loopback';

    if (Array.isArray(rmCfgData.channels)) {
      for (const ch of rmCfgData.channels) {
        if (!isPlainObject(ch)) continue;
        const hasWebhook = typeof ch.webhookUrl === 'string' && ch.webhookUrl.trim().length > 0;
        const hasTelegram =
          typeof ch.botToken === 'string' &&
          ch.botToken.trim().length > 0 &&
          typeof ch.chatId === 'string' &&
          ch.chatId.trim().length > 0;
        if (!hasWebhook && !hasTelegram) continue;
        remoteConfigured += 1;
        if (ch.enabled === true) remoteEnabledCh += 1;
      }
    } else {
      remoteConfigured = extractChannelCount(
        rmCfgData.configuredChannels ?? rmLegacyData.configuredChannels ?? rmRtData.configuredChannels
      );
      remoteEnabledCh = extractChannelCount(
        rmCfgData.enabledChannels ?? rmLegacyData.enabledChannels ?? rmRtData.enabledChannels
      );
    }

    remoteSetupState =
      parseSetupState(rmCfgData.setupState ?? rmLegacyData.setupState) ||
      (!rtAlive
        ? 'off'
        : remoteBindMode === 'loopback' && remoteEnabledCh === 0
          ? 'needs_setup'
          : 'ready');
  }

  const hasTurboEnabledCfg = typeof cfgMods.turbo === 'boolean';
  const turboEnabled = hasTurboEnabledCfg ? cfgMods.turbo === true : tStateData.enabled === true;
  const hasTurboPrefsFile = Boolean(turboPrefsRes.ok && turboPrefsRes.exists);
  const turboAutoRtk = turboEnabled
    ? (hasTurboPrefsFile ? tPrefsData.autoRtk === true : tStateData.autoRtk === true)
    : false;
  const turboSetupState = turboEnabled
    ? (parseSetupState(tPrefsData.setupState ?? tStateData.setupState) || 'ready')
    : 'off';
  const setupStates = {};
  for (const modId of NOV_MODULE_IDS) {
    if (modId === 'spec') setupStates.spec = specSetupState;
    else if (modId === 'remote' && (remoteCfgRes.exists || remoteLegacyRes.exists || remoteRuntimeRes.exists || cfgMods.remote !== undefined)) setupStates.remote = remoteSetupState;
    else if (modId === 'turbo' && (turboPrefsRes.exists || turboStateRes.exists || cfgMods.turbo !== undefined)) setupStates.turbo = turboSetupState;
    else if (typeof cfgMods[modId] === 'boolean') setupStates[modId] = cfgMods[modId] ? 'ready' : 'off';
  }

  const anyAvailable = Boolean(
    (auditRes.ok && auditRes.exists) ||
      (snapRes.ok && snapRes.exists) ||
      (policyRes.ok && policyRes.exists) ||
      (radarRes.ok && radarRes.exists) ||
      (boardRes.ok && boardRes.exists) ||
      (memRes.ok && memRes.exists) ||
      (specRes.ok && specRes.exists) ||
      (verifyRes.ok && verifyRes.exists) ||
      (turboPrefsRes.ok && turboPrefsRes.exists) ||
      (turboStateRes.ok && turboStateRes.exists) ||
      (remoteCfgRes.ok && remoteCfgRes.exists) ||
      (remoteLegacyRes.ok && remoteLegacyRes.exists) ||
      (remoteRuntimeRes.ok && remoteRuntimeRes.exists)
  );

  return {
    ok: errors.length === 0,
    available: anyAvailable,
    errors,
    feed: {
      configUpdatedAt,
      setupStates,
      guard: {
        blockedCount: blocked.length,
        askCount: asked.length,
        forceAskCount: forceAsked.length,
        permissionMode,
        snapshotCount: snapArr.length,
        latestSnapshotId: typeof latestSnap?.id === 'string' ? redactNovFeedText(latestSnap.id, 64) : null,
        latestBlocked: latestBlk
          ? {
              ts: (typeof latestBlk.timestamp === 'string' ? latestBlk.timestamp : typeof latestBlk.ts === 'string' ? latestBlk.ts : '').slice(0, 40),
              tool: redactNovFeedText(latestBlk.toolName ?? latestBlk.tool, 48),
              decision: String(latestBlk.decision || latestBlk.action || 'deny').toLowerCase().slice(0, 24),
              reason: redactNovFeedText(latestBlk.reason ?? latestBlk.summary, 120),
            }
          : null,
      },
      radar: {
        awaitingCount,
        runningCount,
        observedSessionCount,
        headline,
      },
      mem: {
        totalCount: memArr.length,
        totalMemories: memArr.length,
        driftedCount,
      },
      spec: {
        available: Boolean(specRes.exists && specRes.ok),
        setupState: specSetupState,
        specsCount,
        writeLockActive,
        activeSpecId: typeof sData.activeSpecId === 'string' ? redactNovFeedText(sData.activeSpecId, 64) : null,
        activeSpecTitle: redactNovFeedText(activeSpec?.title, 80),
      },
      verify: {
        enforceOnStop: verifyEnforceOnStop,
        enabledCommandsCount: verifyEnabledCmds,
        lastStatus: verifyLastStatus,
        dirtyFilesCount: verifyDirtyFilesCount,
      },
      turbo: {
        enabled: turboEnabled,
        autoRtk: turboAutoRtk,
        setupState: turboSetupState,
      },
      remote: {
        enabled: remoteEnabled,
        running: rtAlive,
        bindMode: remoteBindMode,
        configuredChannels: remoteConfigured,
        enabledChannels: remoteEnabledCh,
        setupState: remoteSetupState,
      },
      xray: null,
      healthSweep,
      alerts: [],
    },
  };
}
