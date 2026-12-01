/**
 * Prism coexistence checks, symlink-safe atomic launch state persistence,
 * and two-layer circuit breaker evaluation.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assertNoSymlinkAncestors, atomicRenameWithRetry, safeChmodSync } from '../platform-utils.mjs';
import { isPrismDaemonActive } from '../watch-daemon.mjs';
import {
  DEFAULT_COOLDOWN_MS,
  DEFAULT_MAX_SESSION_ATTEMPTS,
  DEFAULT_MAX_WINDOW_ATTEMPTS,
  DEFAULT_WINDOW_MS,
  PRISM_START_TOLERANCE_MS,
} from './args-and-spec.mjs';

export function readJsonFileRejectSymlink(filePath) {
  let st;
  try {
    st = fs.lstatSync(filePath);
  } catch (err) {
    if (err?.code === 'ENOENT') return { ok: false, exists: false, symlinkRejected: false, data: null };
    return { ok: false, exists: false, symlinkRejected: false, error: err?.message || String(err), data: null };
  }
  if (st.isSymbolicLink()) {
    return { ok: false, exists: true, symlinkRejected: true, error: `Refusing symlink: ${filePath}`, data: null };
  }
  if (!st.isFile()) {
    return { ok: false, exists: true, symlinkRejected: false, error: `Not a regular file: ${filePath}`, data: null };
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(raw);
    return { ok: true, exists: true, symlinkRejected: false, data };
  } catch (err) {
    return { ok: false, exists: true, symlinkRejected: false, error: err?.message || String(err), data: null };
  }
}

export function assertNoSymlinkPath(targetPath) {
  assertNoSymlinkAncestors(path.resolve(targetPath));
}

export function writeJsonAtomic0600(
  filePath,
  dataObj,
  { platform = process.platform, renameSyncFn = fs.renameSync, waitFn = null, tmpPrefix = '.sag-migrate.' } = {}
) {
  const resolved = path.resolve(filePath);
  assertNoSymlinkPath(resolved);
  const dir = path.dirname(resolved);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  safeChmodSync(dir, 0o700, { platform });
  assertNoSymlinkPath(resolved);

  const tmpName = `${tmpPrefix}${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`;
  const tmpPath = path.join(dir, tmpName);
  const payload = JSON.stringify(dataObj, null, 2) + '\n';
  try {
    fs.writeFileSync(tmpPath, payload, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    safeChmodSync(tmpPath, 0o600, { platform });
    atomicRenameWithRetry(tmpPath, resolved, { platform, renameSyncFn, waitFn });
  } catch (err) {
    try {
      fs.unlinkSync(tmpPath);
    } catch {}
    throw err;
  }
  return resolved;
}

export function readPrismRelaunchState(homeDir = os.homedir()) {
  const filePath = path.join(
    path.resolve(homeDir),
    '.gemini',
    'config',
    'plugins',
    'obsidian-prism',
    '.relaunch-prompt-state.json'
  );
  const res = readJsonFileRejectSymlink(filePath);
  return {
    path: filePath,
    ok: res.ok,
    exists: res.exists,
    symlinkRejected: res.symlinkRejected,
    error: res.error || null,
    state: res.ok && res.data && typeof res.data === 'object' ? res.data : null,
  };
}

export function readGeminiConfigReadOnly(homeDir = os.homedir()) {
  const filePath = path.join(path.resolve(homeDir), '.gemini', 'config', 'config.json');
  const res = readJsonFileRejectSymlink(filePath);
  const data = res.ok && res.data && typeof res.data === 'object' ? res.data : null;
  const prismPluginCfg = data?.plugins?.['obsidian-prism'];
  return {
    path: filePath,
    ok: res.ok,
    exists: res.exists,
    symlinkRejected: res.symlinkRejected,
    obsidianPrismEnabled:
      prismPluginCfg && typeof prismPluginCfg === 'object' ? prismPluginCfg.enabled !== false : null,
  };
}

export function shouldYieldToPrism({
  homeDir = os.homedir(),
  processes = [],
  killFn = process.kill,
  toleranceMs = PRISM_START_TOLERANCE_MS,
} = {}) {
  const daemonActive = isPrismDaemonActive(homeDir, killFn);
  const relaunchRes = readPrismRelaunchState(homeDir);
  const configRes = readGeminiConfigReadOnly(homeDir);

  let stateMatched = false;
  let matchedPid = null;
  const st = relaunchRes.state;
  if (st && Array.isArray(processes) && processes.length > 0) {
    const stateStartMs = Number(st.hostStartMs ?? st.startTimeMs);
    const statePid = Number(st.hostPid);
    if (Number.isInteger(statePid) && statePid > 0 && Number.isFinite(stateStartMs)) {
      for (const proc of processes) {
        if (
          proc &&
          proc.pid === statePid &&
          typeof proc.startMs === 'number' &&
          Number.isFinite(proc.startMs) &&
          Math.abs(stateStartMs - proc.startMs) <= toleranceMs
        ) {
          stateMatched = true;
          matchedPid = proc.pid;
          break;
        }
      }
    }
  }

  const prismYielded = daemonActive || stateMatched;
  const reason = daemonActive
    ? 'prism_daemon_active'
    : stateMatched
      ? 'prism_relaunch_state_match'
      : null;

  return {
    prismYielded,
    reason,
    daemonActive,
    stateMatched,
    matchedPid,
    symlinkRejected: Boolean(relaunchRes.symlinkRejected || configRes.symlinkRejected),
    relaunchState: relaunchRes,
    configRef: {
      exists: configRes.exists,
      symlinkRejected: configRes.symlinkRejected,
      obsidianPrismEnabled: configRes.obsidianPrismEnabled,
    },
  };
}

export function readLaunchState(statePath) {
  const resolved = path.resolve(statePath);
  assertNoSymlinkPath(resolved);
  const res = readJsonFileRejectSymlink(resolved);
  if (res.symlinkRejected) {
    throw new Error(`Security violation: refusing symlink path ${resolved}`);
  }
  if (!res.exists || !res.ok || !res.data || typeof res.data !== 'object') {
    return {
      version: 1,
      attempts: [],
      cooldownUntil: null,
      updatedAt: null,
    };
  }
  const attempts = Array.isArray(res.data.attempts)
    ? res.data.attempts.filter((n) => typeof n === 'number' && Number.isFinite(n))
    : [];
  const cooldownUntil =
    typeof res.data.cooldownUntil === 'number' && Number.isFinite(res.data.cooldownUntil)
      ? res.data.cooldownUntil
      : null;
  const updatedAt =
    typeof res.data.updatedAt === 'number' && Number.isFinite(res.data.updatedAt) ? res.data.updatedAt : null;
  return { version: 1, attempts, cooldownUntil, updatedAt };
}

export function writeLaunchStateAtomic(
  statePath,
  state,
  { platform = process.platform, renameSyncFn = fs.renameSync, waitFn = null } = {}
) {
  return writeJsonAtomic0600(
    statePath,
    {
      version: 1,
      attempts: Array.isArray(state?.attempts) ? state.attempts : [],
      cooldownUntil: state?.cooldownUntil ?? null,
      updatedAt: state?.updatedAt ?? Date.now(),
    },
    { platform, renameSyncFn, waitFn, tmpPrefix: '.launch-state.' }
  );
}

export function evaluateCircuitBreaker({
  state,
  sessionAttempts = 0,
  nowMs = Date.now(),
  maxSessionAttempts = DEFAULT_MAX_SESSION_ATTEMPTS,
  windowMs = DEFAULT_WINDOW_MS,
  maxWindowAttempts = DEFAULT_MAX_WINDOW_ATTEMPTS,
} = {}) {
  if (sessionAttempts >= maxSessionAttempts) {
    return {
      tripped: true,
      layer: 'session',
      reason: `Session launch attempt limit reached (${sessionAttempts}/${maxSessionAttempts})`,
      sessionAttempts,
      windowAttempts: 0,
      cooldownUntil: state?.cooldownUntil ?? null,
    };
  }

  const cooldownUntil = state?.cooldownUntil ?? null;
  if (typeof cooldownUntil === 'number' && Number.isFinite(cooldownUntil) && nowMs < cooldownUntil) {
    return {
      tripped: true,
      layer: 'cooldown',
      reason: `Launch circuit breaker cooldown active until ${new Date(cooldownUntil).toISOString()}`,
      sessionAttempts,
      windowAttempts: 0,
      cooldownUntil,
    };
  }

  const attempts = Array.isArray(state?.attempts) ? state.attempts : [];
  const recentAttempts = attempts.filter((ts) => nowMs - ts >= 0 && nowMs - ts <= windowMs);
  if (recentAttempts.length >= maxWindowAttempts) {
    return {
      tripped: true,
      layer: 'window',
      reason: `Cross-run launch window limit reached (${recentAttempts.length}/${maxWindowAttempts} within ${Math.round(windowMs / 60000)}m)`,
      sessionAttempts,
      windowAttempts: recentAttempts.length,
      cooldownUntil,
    };
  }

  return {
    tripped: false,
    layer: null,
    reason: null,
    sessionAttempts,
    windowAttempts: recentAttempts.length,
    cooldownUntil: null,
  };
}

export function recordLaunchAttempt(
  statePath,
  nowMs = Date.now(),
  { windowMs = DEFAULT_WINDOW_MS, maxWindowAttempts = DEFAULT_MAX_WINDOW_ATTEMPTS, cooldownMs = DEFAULT_COOLDOWN_MS } = {}
) {
  const prev = readLaunchState(statePath);
  const pruned = prev.attempts.filter((ts) => nowMs - ts >= 0 && nowMs - ts <= windowMs);
  pruned.push(nowMs);
  const cooldownUntil = pruned.length >= maxWindowAttempts ? nowMs + cooldownMs : null;
  const next = {
    version: 1,
    attempts: pruned,
    cooldownUntil,
    updatedAt: nowMs,
  };
  writeLaunchStateAtomic(statePath, next);
  return next;
}
