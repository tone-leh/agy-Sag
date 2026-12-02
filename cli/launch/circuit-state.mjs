/**
 * Prism coexistence checks, symlink-safe atomic launch state persistence,
 * and two-layer circuit breaker evaluation.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expandTildePath, assertNoSymlinkAncestors, atomicRenameWithRetry, safeChmodSync } from '../platform-utils.mjs';
import { readSafeJsonFile } from '../shared/bounded-io.mjs';
import { isPrismDaemonActive } from '../watch-daemon.mjs';
import {
  DEFAULT_COOLDOWN_MS,
  DEFAULT_MAX_SESSION_ATTEMPTS,
  DEFAULT_MAX_WINDOW_ATTEMPTS,
  DEFAULT_WINDOW_MS,
  PRISM_START_TOLERANCE_MS,
} from './args-and-spec.mjs';

export function readJsonFileRejectSymlink(
  filePath,
  { maxBytes = 512 * 1024, homeDir = os.homedir(), platform = process.platform } = {}
) {
  const resolved = path.resolve(String(filePath || ''));
  const dir = path.dirname(resolved);
  const resolvedHome = homeDir ? path.resolve(String(homeDir)) : null;
  const res = readSafeJsonFile(resolved, {
    maxBytes,
    baseDir: dir,
    homeDir: resolvedHome,
    platform,
    rejectForbiddenKeys: false,
  });
  if (res.ok && res.exists) {
    return { ok: true, exists: true, symlinkRejected: false, data: res.data };
  }
  if (!res.exists && res.status === 'missing') {
    return { ok: false, exists: false, symlinkRejected: false, data: null };
  }
  const symlinkRejected =
    res.status === 'security' && /symbolic\s*link|symlink|non-regular|unsafe path|outside base/i.test(String(res.error || ''));
  return {
    ok: false,
    exists: Boolean(res.exists || symlinkRejected),
    symlinkRejected,
    error: res.error || `Failed to read ${resolved}`,
    data: null,
  };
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

function resolveGeminiDirs(homeDir = os.homedir(), env = process.env, platform = process.platform) {
  const effectiveHome = path.resolve(expandTildePath(String(homeDir || env?.HOME || env?.USERPROFILE || os.homedir())));
  const dirs = [];
  const rawGemini = typeof env?.GEMINI_HOME === 'string' && env.GEMINI_HOME.trim() ? expandTildePath(env.GEMINI_HOME.trim(), effectiveHome) : '';
  if (rawGemini) {
    dirs.push(path.resolve(rawGemini));
  }
  const defaultGemini = path.join(effectiveHome, '.gemini');
  if (!dirs.includes(defaultGemini)) {
    dirs.push(defaultGemini);
  }
  if (platform === 'linux' && typeof env?.XDG_CONFIG_HOME === 'string' && env.XDG_CONFIG_HOME.trim()) {
    const xdgDir = path.join(path.resolve(expandTildePath(env.XDG_CONFIG_HOME.trim(), effectiveHome)), 'gemini');
    if (!dirs.includes(xdgDir)) dirs.push(xdgDir);
  }
  return { effectiveHome, geminiDirs: dirs };
}

export function readPrismRelaunchState(homeDir = os.homedir(), opts = {}) {
  const platform = opts.platform || process.platform;
  const { effectiveHome, geminiDirs } = resolveGeminiDirs(homeDir, opts.env, platform);
  for (const gDir of geminiDirs) {
    const filePath = path.join(gDir, 'config', 'plugins', 'obsidian-prism', '.relaunch-prompt-state.json');
    const res = readJsonFileRejectSymlink(filePath, { homeDir: effectiveHome, platform });
    if (res.exists || res.symlinkRejected) {
      return {
        path: filePath,
        ok: res.ok,
        exists: res.exists,
        symlinkRejected: res.symlinkRejected,
        error: res.error || null,
        state: res.ok && res.data && typeof res.data === 'object' ? res.data : null,
      };
    }
  }
  const fallbackPath = path.join(geminiDirs[0], 'config', 'plugins', 'obsidian-prism', '.relaunch-prompt-state.json');
  return { path: fallbackPath, ok: false, exists: false, symlinkRejected: false, error: null, state: null };
}

export function readGeminiConfigReadOnly(homeDir = os.homedir(), opts = {}) {
  const platform = opts.platform || process.platform;
  const { effectiveHome, geminiDirs } = resolveGeminiDirs(homeDir, opts.env, platform);
  for (const gDir of geminiDirs) {
    const filePath = path.join(gDir, 'config', 'config.json');
    const res = readJsonFileRejectSymlink(filePath, { homeDir: effectiveHome, platform });
    if (res.exists || res.symlinkRejected) {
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
  }
  const fallbackPath = path.join(geminiDirs[0], 'config', 'config.json');
  return {
    path: fallbackPath,
    ok: false,
    exists: false,
    symlinkRejected: false,
    obsidianPrismEnabled: null,
  };
}

export function shouldYieldToPrism({
  homeDir = null,
  processes = [],
  killFn = process.kill,
  toleranceMs = PRISM_START_TOLERANCE_MS,
  env = process.env,
  platform = process.platform,
} = {}) {
  const effectiveHome = homeDir || env?.HOME || env?.USERPROFILE || os.homedir();
  const daemonActive = isPrismDaemonActive(effectiveHome, killFn, env, platform);
  const relaunchRes = readPrismRelaunchState(effectiveHome, { env, platform });
  const configRes = readGeminiConfigReadOnly(effectiveHome, { env, platform });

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
