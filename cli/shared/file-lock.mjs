/**
 * Cross-process cooperative atomic file lock compatible with agy-NOV's
 * `<target>.lock` + `<target>.lock.reclaim` recovery protocol.
 *
 * Security & correctness invariants:
 *   - Supports reading both `{ pid, ts, id }` (NOV) and `{ pid, token, createdAt }` (Sag).
 *   - Strict dead-PID reclaim ONLY when `process.kill(pid, 0)` throws `ESRCH`.
 *     Live PID, `EPERM`, empty lock, corrupt lock, or unknown holder are NEVER preempted in strict mode.
 *   - Dead-lock unlink is serialized through sibling `.reclaim` file creation + stat identity check.
 *   - Unlock checks both inode and lock token/id when available.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { atomicRenameWithRetry } from '../platform-utils.mjs';
import { LockConflictError, SecurityViolationError } from './errors.mjs';
import { readSafeJsonFile } from './bounded-io.mjs';
import { probeLstat } from './paths.mjs';

const WIN_RETRY_CODES = new Set(['EPERM', 'EACCES', 'EBUSY']);
const RECLAIM_MAX_AGE_MS = 10_000;

function sleepSyncTiny(ms) {
  const clamped = Math.max(0, Math.min(200, Number(ms) || 0));
  if (clamped <= 0) return;
  try {
    const sab = new SharedArrayBuffer(4);
    const view = new Int32Array(sab);
    Atomics.wait(view, 0, 0, clamped);
  } catch {}
}

/**
 * Probes PID liveness cleanly:
 *   returns 'dead' ONLY when ESRCH proves no such process exists;
 *   returns 'alive' when probe succeeds OR throws EPERM (live process owned by another user);
 *   returns 'unknown' otherwise. Never treats boolean `false` return as dead.
 */
export function probePidState(pid, killFn = process.kill) {
  const num = Number(pid);
  if (!Number.isInteger(num) || num <= 0) return 'unknown';
  try {
    killFn(num, 0);
    return 'alive';
  } catch (err) {
    if (err?.code === 'ESRCH') return 'dead';
    if (err?.code === 'EPERM') return 'alive';
    return 'unknown';
  }
}

export function defaultIsPidAlive(pid, killFn = process.kill) {
  return probePidState(pid, killFn) !== 'dead';
}

function probeLstatWithWinRetry(targetPath, platform = process.platform) {
  const delays = platform === 'win32' ? [15, 45, 90] : [0];
  let lastProbe = { exists: false, stat: null, error: null, code: null };
  for (let i = 0; i < delays.length; i += 1) {
    lastProbe = probeLstat(targetPath);
    if (lastProbe.exists || lastProbe.code === 'ENOENT') return lastProbe;
    if (platform === 'win32' && WIN_RETRY_CODES.has(lastProbe.code) && i < delays.length - 1) {
      sleepSyncTiny(delays[i]);
      continue;
    }
    return lastProbe;
  }
  return lastProbe;
}

function probeLockMetadataSafe(lockPath, expectedMaxBytes = 8192, { platform = process.platform, readMetaFn = null } = {}) {
  const delays = platform === 'win32' ? [15, 45, 90] : [0];
  for (let i = 0; i < delays.length; i += 1) {
    if (typeof readMetaFn === 'function') {
      const customRes = readMetaFn(lockPath, expectedMaxBytes);
      if (customRes?.transientError && platform === 'win32' && i < delays.length - 1) {
        sleepSyncTiny(delays[i]);
        continue;
      }
      return customRes;
    }
    const preProbe = probeLstatWithWinRetry(lockPath, platform);
    if (!preProbe.exists) {
      if (preProbe.code === 'ENOENT') {
        return { ok: false, transientError: false, missing: true, meta: null, stat: null };
      }
      return { ok: false, transientError: WIN_RETRY_CODES.has(preProbe.code), missing: false, meta: null, stat: null };
    }
    const res = readSafeJsonFile(lockPath, {
      maxBytes: expectedMaxBytes,
      rejectForbiddenKeys: true,
    });
    if (!res.ok) {
      const isWinRetry =
        platform === 'win32' &&
        (res.status === 'unreadable' || /\((?:EPERM|EACCES|EBUSY)\)/.test(String(res.error || '')));
      if (isWinRetry && i < delays.length - 1) {
        sleepSyncTiny(delays[i]);
        continue;
      }
      if (res.status === 'unreadable' || isWinRetry) {
        return { ok: false, transientError: true, missing: false, meta: null, stat: null };
      }
      return { ok: false, transientError: false, missing: false, meta: null, stat: null };
    }
    if (!res.exists) {
      return { ok: false, transientError: false, missing: true, meta: null, stat: null };
    }
    const parsed = res.data;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, transientError: false, missing: false, meta: null, stat: res.stat || null };
    }
    const rawPid = parsed.pid;
    const validPid = typeof rawPid === 'number' && Number.isInteger(rawPid) && rawPid > 0 ? rawPid : undefined;
    const id = typeof parsed.id === 'string' && parsed.id.trim()
      ? parsed.id.trim()
      : typeof parsed.token === 'string' && parsed.token.trim()
        ? parsed.token.trim()
        : null;
    return {
      ok: true,
      transientError: false,
      missing: false,
      stat: res.stat || null,
      meta: {
        pid: validPid,
        id,
        owner: typeof parsed.owner === 'string' ? parsed.owner : null,
        ts: Number.isFinite(Number(parsed.ts)) ? Number(parsed.ts) : undefined,
      },
    };
  }
  return { ok: false, transientError: true, missing: false, meta: null, stat: null };
}

export function readLockHolderMetadata(lockPath, expectedMaxBytes = 8192, opts = {}) {
  const res = probeLockMetadataSafe(lockPath, expectedMaxBytes, opts);
  return res.ok ? res.meta : null;
}

function isSameLockStatIdentity(a, b) {
  if (!a || !b) return false;
  if (a.isSymbolicLink() || b.isSymbolicLink()) return false;
  if (!a.isFile() || !b.isFile()) return false;
  if (typeof a.ino === 'number' && typeof b.ino === 'number' && a.ino !== b.ino) return false;
  if (typeof a.dev === 'number' && typeof b.dev === 'number' && a.dev !== b.dev) return false;
  return a.mtimeMs === b.mtimeMs && a.size === b.size;
}

function unlinkIfMatchesWithWinRetry(targetPath, predicate, platform = process.platform) {
  const delays = platform === 'win32' ? [15, 45, 90] : [0];
  for (let i = 0; i < delays.length; i += 1) {
    const curProbe = probeLstatWithWinRetry(targetPath, platform);
    if (!curProbe.exists) {
      if (curProbe.code === 'ENOENT') return false;
      return false;
    }
    if (!predicate(curProbe.stat)) return false;
    try {
      fs.unlinkSync(targetPath);
      return true;
    } catch (err) {
      if (err?.code === 'ENOENT') return true;
      if (platform === 'win32' && WIN_RETRY_CODES.has(err?.code) && i < delays.length - 1) {
        sleepSyncTiny(delays[i]);
        continue;
      }
      return false;
    }
  }
  return false;
}

function isHolderDeadStrict(pid, isPidAliveFn, killFn) {
  if (killFn !== process.kill || isPidAliveFn === defaultIsPidAlive) {
    return probePidState(pid, killFn) === 'dead';
  }
  // Custom injected predicate cannot reclaim in strict mode by returning boolean `false`;
  // only explicit ESRCH proves process non-existence in strict mode.
  try {
    isPidAliveFn(pid);
    return false;
  } catch (err) {
    return err?.code === 'ESRCH';
  }
}

function isLockReclaimable(
  lockPath,
  st,
  isPidAliveFn,
  staleMs = RECLAIM_MAX_AGE_MS,
  strict = true,
  { killFn = process.kill, platform = process.platform, readMetaFn = null } = {}
) {
  const probed = probeLockMetadataSafe(lockPath, 8192, { platform, readMetaFn });
  const meta = probed.ok ? probed.meta : null;
  if (meta?.pid !== undefined) {
    if (strict) {
      if (isHolderDeadStrict(meta.pid, isPidAliveFn, killFn)) return true;
    } else {
      const alive = isPidAliveFn === defaultIsPidAlive
        ? defaultIsPidAlive(meta.pid, killFn)
        : Boolean(isPidAliveFn(meta.pid));
      if (!alive) return true;
    }
  }
  if (strict) return false;
  return Date.now() - st.mtimeMs > staleMs;
}

function reclaimMaxAge(staleMs) {
  return Math.max(2000, Math.min(staleMs, RECLAIM_MAX_AGE_MS));
}

function openLockExclusiveWithWinRetry(targetPath, flags, mode, { platform = process.platform, openSyncFn = fs.openSync } = {}) {
  const delays = platform === 'win32' ? [15, 45, 90] : [0];
  for (let i = 0; i < delays.length; i += 1) {
    try {
      return openSyncFn(targetPath, flags, mode);
    } catch (err) {
      if (platform === 'win32' && WIN_RETRY_CODES.has(err?.code) && i < delays.length - 1) {
        sleepSyncTiny(delays[i]);
        continue;
      }
      throw err;
    }
  }
}

function reclaimStaleLockSafely(
  lockPath,
  expectedSt,
  isPidAliveFn,
  {
    staleMs = RECLAIM_MAX_AGE_MS,
    strict = true,
    platform = process.platform,
    killFn = process.kill,
    openSyncFn = fs.openSync,
    readMetaFn = null,
  } = {}
) {
  const reclaimPath = `${lockPath}.reclaim`;
  for (let reclaimAttempt = 0; reclaimAttempt < 2; reclaimAttempt += 1) {
    const preProbe = probeLstatWithWinRetry(reclaimPath, platform);
    if (preProbe.exists && preProbe.stat.isSymbolicLink()) return false;

    const reclaimTs = Date.now();
    const reclaimId = crypto.randomBytes(8).toString('hex');
    let reclaimFd = null;
    let reclaimIno = null;
    let reclaimDev = null;

    try {
      reclaimFd = openLockExclusiveWithWinRetry(
        reclaimPath,
        fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_WRONLY,
        0o600,
        { platform, openSyncFn }
      );
      try {
        fs.writeSync(reclaimFd, JSON.stringify({ pid: process.pid, ts: reclaimTs, id: reclaimId }) + '\n', undefined, 'utf8');
        const rst = fs.fstatSync(reclaimFd);
        reclaimIno = typeof rst.ino === 'number' ? rst.ino : null;
        reclaimDev = typeof rst.dev === 'number' ? rst.dev : null;
      } catch {}
      try { fs.closeSync(reclaimFd); } catch {}
      reclaimFd = null;
    } catch (err) {
      if (err?.code === 'EEXIST') {
        const rstProbe = probeLstatWithWinRetry(reclaimPath, platform);
        if (rstProbe.exists && !rstProbe.stat.isSymbolicLink() && rstProbe.stat.isFile()) {
          const cleaned = unlinkIfMatchesWithWinRetry(
            reclaimPath,
            (cur) =>
              isSameLockStatIdentity(cur, rstProbe.stat) &&
              isLockReclaimable(reclaimPath, cur, isPidAliveFn, reclaimMaxAge(staleMs), strict, { killFn, platform, readMetaFn }),
            platform
          );
          if (cleaned && reclaimAttempt === 0) {
            continue;
          }
        }
      }
      return false;
    }

    try {
      return unlinkIfMatchesWithWinRetry(
        lockPath,
        (recheck) =>
          isSameLockStatIdentity(expectedSt, recheck) &&
          isLockReclaimable(lockPath, recheck, isPidAliveFn, staleMs, strict, { killFn, platform, readMetaFn }),
        platform
      );
    } finally {
      unlinkIfMatchesWithWinRetry(
        reclaimPath,
        (cur) => {
          if (cur.isSymbolicLink() || !cur.isFile()) return false;
          if (reclaimDev !== null && typeof cur.dev === 'number' && cur.dev !== reclaimDev) return false;
          if (reclaimIno !== null && typeof cur.ino === 'number' && cur.ino !== reclaimIno) return false;
          const probed = probeLockMetadataSafe(reclaimPath, 8192, { platform, readMetaFn });
          if (probed.transientError) return false;
          if (!probed.ok) {
            return reclaimIno !== null && reclaimIno > 0 && cur.ino === reclaimIno;
          }
          return !probed.meta?.id || probed.meta.id === reclaimId;
        },
        platform
      );
    }
  }
  return false;
}

export function acquireFileLockSync(
  lockPath,
  {
    owner = 'agy-sag',
    isPidAliveFn = defaultIsPidAlive,
    killFn = process.kill,
    openSyncFn = fs.openSync,
    readMetaFn = null,
    strict = true,
    staleMs = RECLAIM_MAX_AGE_MS,
    platform = process.platform,
    conflictMessage = 'Concurrent lock held; refusing to overwrite',
  } = {}
) {
  const lockId = crypto.randomUUID();
  const lockTs = Date.now();
  const lockPayload = JSON.stringify({
    pid: process.pid,
    owner,
    ts: lockTs,
    id: lockId,
    token: lockId,
    createdAt: new Date(lockTs).toISOString(),
  }) + '\n';

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const existingProbe = probeLstatWithWinRetry(lockPath, platform);
    if (existingProbe.exists && existingProbe.stat.isSymbolicLink()) {
      throw new SecurityViolationError(`Security violation: refusing symlink lock file at ${lockPath}`);
    }
    try {
      const fd = openLockExclusiveWithWinRetry(
        lockPath,
        fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_WRONLY,
        0o600,
        { platform, openSyncFn }
      );
      try {
        fs.writeSync(fd, lockPayload, undefined, 'utf8');
        const st = fs.fstatSync(fd);
        const lockIno = typeof st.ino === 'number' && st.ino > 0 ? st.ino : null;
        const lockDev = typeof st.dev === 'number' ? st.dev : null;
        return { lockPath, lockFd: fd, lockDev, lockIno, lockId, owner, platform, readMetaFn };
      } catch (writeErr) {
        try { fs.closeSync(fd); } catch {}
        try { fs.unlinkSync(lockPath); } catch {}
        throw writeErr;
      }
    } catch (err) {
      if (err?.code !== 'EEXIST') throw err;
      if (attempt === 0) {
        const curProbe = probeLstatWithWinRetry(lockPath, platform);
        if (curProbe.exists && !curProbe.stat.isSymbolicLink() && curProbe.stat.isFile()) {
          if (isLockReclaimable(lockPath, curProbe.stat, isPidAliveFn, staleMs, strict, { killFn, platform, readMetaFn })) {
            if (
              reclaimStaleLockSafely(lockPath, curProbe.stat, isPidAliveFn, {
                staleMs,
                strict,
                platform,
                killFn,
                openSyncFn,
                readMetaFn,
              })
            ) {
              continue;
            }
          }
        }
      }
      throw new LockConflictError(conflictMessage);
    }
  }
  throw new LockConflictError(conflictMessage);
}

export function releaseFileLockSync(handle) {
  if (!handle) return false;
  const { lockPath, lockFd, lockDev, lockIno, lockId, platform = process.platform, readMetaFn = null } = handle;
  try {
    if (lockFd !== null && lockFd !== undefined) fs.closeSync(lockFd);
  } catch {}
  if (!lockPath) return false;
  return unlinkIfMatchesWithWinRetry(
    lockPath,
    (cur) => {
      if (cur.isSymbolicLink() || !cur.isFile()) return false;
      if (typeof lockDev === 'number' && typeof cur.dev === 'number' && cur.dev !== lockDev) return false;
      if (typeof lockIno === 'number' && typeof cur.ino === 'number' && cur.ino > 0 && cur.ino !== lockIno) return false;
      if (lockId) {
        const probed = probeLockMetadataSafe(lockPath, 8192, { platform, readMetaFn });
        if (probed.ok && probed.meta?.id) {
          return probed.meta.id === lockId;
        }
        if (probed.transientError) {
          return false;
        }
        // Without a verified token match, permit unlock ONLY when positive inode identity proves ownership
        return typeof lockIno === 'number' && lockIno > 0 && typeof cur.ino === 'number' && cur.ino === lockIno;
      }
      return typeof lockIno === 'number' && lockIno > 0 && typeof cur.ino === 'number' && cur.ino === lockIno;
    },
    platform
  );
}

export function withFileLockSync(lockPath, fn, opts = {}) {
  const handle = acquireFileLockSync(lockPath, opts);
  try {
    return fn(handle);
  } finally {
    releaseFileLockSync(handle);
  }
}

export { atomicRenameWithRetry };
