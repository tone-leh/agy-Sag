/**
 * Bounded streaming HTTP response reading and fstat-verified local JSON I/O.
 */
import fs from 'node:fs';
import path from 'node:path';
import { atomicRenameWithRetry, isPathWithinBase, safeChmodSync } from '../platform-utils.mjs';
import { BoundedIoError } from './errors.mjs';
import { WIN_RETRY_CODES, findSymlinkViolation, probeLstat, probeRealpath, sleepSyncTiny } from './paths.mjs';
import { assertNoForbiddenKeysDeep, hasForbiddenTopLevelKeys } from './protocol.mjs';

export function disposeResponseBody(res) {
  try {
    if (res?.body && typeof res.body.cancel === 'function') {
      Promise.resolve(res.body.cancel()).catch(() => {});
    }
  } catch {}
}

/**
 * Reads an upstream Response body with strict UTF-8 byte ceiling enforcement
 * during streaming (`res.body.getReader()`) and mock `.text()` fallback.
 */
export async function readResponseTextBounded(res, maxBytes, { signal = null } = {}) {
  const limit = Number.isFinite(Number(maxBytes)) && Number(maxBytes) > 0 ? Math.floor(Number(maxBytes)) : 256 * 1024;
  if (signal?.aborted) {
    disposeResponseBody(res);
    throw new BoundedIoError('Request timed out', { code: 'ERR_SAG_TIMEOUT' });
  }

  const contentLengthRaw = typeof res?.headers?.get === 'function' ? res.headers.get('content-length') : null;
  if (contentLengthRaw !== null && contentLengthRaw !== undefined && String(contentLengthRaw).trim() !== '') {
    const contentLength = Number(contentLengthRaw);
    if (Number.isFinite(contentLength) && contentLength > limit) {
      disposeResponseBody(res);
      throw new BoundedIoError(`Upstream response exceeds ${limit} byte limit`, { code: 'ERR_SAG_OVERSIZE' });
    }
  }

  let abortReject = null;
  let abortedBySignal = false;
  let onAbort = null;
  const abortPromise = signal
    ? new Promise((_, reject) => {
        abortReject = reject;
      })
    : null;
  if (abortPromise) abortPromise.catch(() => {});
  const raceAbort = (promise) => (abortPromise ? Promise.race([Promise.resolve(promise), abortPromise]) : Promise.resolve(promise));
  const cancelWithTimeoutMapping = async (cancelTarget) => {
    const cancelFn = typeof cancelTarget?.cancel === 'function' ? () => cancelTarget.cancel() : null;
    if (!cancelFn) return;
    let cancelErr = null;
    try {
      await raceAbort(cancelFn());
    } catch (err) {
      cancelErr = err;
    }
    if (abortedBySignal || signal?.aborted || cancelErr?.name === 'AbortError' || cancelErr?.code === 'ERR_SAG_TIMEOUT') {
      throw new BoundedIoError('Request timed out', { code: 'ERR_SAG_TIMEOUT', cause: cancelErr || undefined });
    }
  };

  if (res?.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const chunks = [];
    let totalBytes = 0;
    const cancelQuietly = () => {
      try {
        Promise.resolve(reader.cancel()).catch(() => {});
      } catch {}
    };
    onAbort = () => {
      abortedBySignal = true;
      cancelQuietly();
      if (abortReject) {
        abortReject(new BoundedIoError('Request timed out', { code: 'ERR_SAG_TIMEOUT' }));
        abortReject = null;
      }
    };
    try {
      if (signal && typeof signal.addEventListener === 'function') {
        if (signal.aborted) {
          onAbort();
          throw new BoundedIoError('Request timed out', { code: 'ERR_SAG_TIMEOUT' });
        }
        signal.addEventListener('abort', onAbort, { once: true });
      }
      while (true) {
        let step;
        try {
          step = await raceAbort(reader.read());
        } catch (readErr) {
          if (abortedBySignal || signal?.aborted || readErr?.name === 'AbortError' || readErr?.code === 'ERR_SAG_TIMEOUT') {
            throw new BoundedIoError('Request timed out', { code: 'ERR_SAG_TIMEOUT', cause: readErr });
          }
          throw readErr;
        }
        if (abortedBySignal || signal?.aborted) {
          cancelQuietly();
          throw new BoundedIoError('Request timed out', { code: 'ERR_SAG_TIMEOUT' });
        }
        const { done, value } = step || {};
        if (done) break;
        if (!value) continue;
        const buf = Buffer.isBuffer(value)
          ? value
          : Buffer.from(value.buffer, value.byteOffset, value.byteLength);
        totalBytes += buf.length;
        if (totalBytes > limit) {
          await cancelWithTimeoutMapping(reader);
          throw new BoundedIoError(`Upstream response exceeds ${limit} byte limit`, { code: 'ERR_SAG_OVERSIZE' });
        }
        chunks.push(buf);
      }
      if (abortedBySignal || signal?.aborted) {
        throw new BoundedIoError('Request timed out', { code: 'ERR_SAG_TIMEOUT' });
      }
    } finally {
      if (onAbort) {
        try { signal?.removeEventListener?.('abort', onAbort); } catch {}
      }
      try { reader.releaseLock(); } catch {}
    }
    return Buffer.concat(chunks, totalBytes).toString('utf8');
  }

  let text;
  if (signal && typeof signal.addEventListener === 'function') {
    onAbort = () => {
      abortedBySignal = true;
      disposeResponseBody(res);
      if (abortReject) {
        abortReject(new BoundedIoError('Request timed out', { code: 'ERR_SAG_TIMEOUT' }));
        abortReject = null;
      }
    };
    if (signal.aborted) {
      onAbort();
      throw new BoundedIoError('Request timed out', { code: 'ERR_SAG_TIMEOUT' });
    }
    signal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    text = await raceAbort(res.text());
  } catch (readErr) {
    if (abortedBySignal || signal?.aborted || readErr?.name === 'AbortError' || readErr?.code === 'ERR_SAG_TIMEOUT') {
      throw new BoundedIoError('Request timed out', { code: 'ERR_SAG_TIMEOUT', cause: readErr });
    }
    throw readErr;
  } finally {
    if (onAbort) {
      try { signal?.removeEventListener?.('abort', onAbort); } catch {}
    }
  }
  if (abortedBySignal || signal?.aborted) {
    throw new BoundedIoError('Request timed out', { code: 'ERR_SAG_TIMEOUT' });
  }
  if (Buffer.byteLength(String(text || ''), 'utf8') > limit) {
    throw new BoundedIoError(`Upstream response exceeds ${limit} byte limit`, { code: 'ERR_SAG_OVERSIZE' });
  }
  return text;
}

/**
 * Opens and reads a regular UTF-8 file safely with pre-lstat, ancestor symlink checks,
 * O_NOFOLLOW + O_NONBLOCK (preventing FIFO hangs), fstat dev/ino identity verification,
 * and bounded fd read (`maxBytes + 1`).
 */
export function readSafeTextFileNoFollow(filePath, opts = {}) {
  const platform = opts?.platform || process.platform;
  const delays = platform === 'win32' ? [15, 45, 90] : [0];
  let lastRes;
  for (let i = 0; i < delays.length; i += 1) {
    lastRes = readSafeTextFileNoFollowOnce(filePath, opts);
    if (lastRes.ok || lastRes.status !== 'unreadable') return lastRes;
    const isWinRetry =
      platform === 'win32' &&
      (WIN_RETRY_CODES.has(lastRes.code) || /\((?:EPERM|EACCES|EBUSY)\)/.test(String(lastRes.error || '')));
    if (isWinRetry && i < delays.length - 1) {
      sleepSyncTiny(delays[i]);
      continue;
    }
    return lastRes;
  }
  return lastRes;
}

function readSafeTextFileNoFollowOnce(
  filePath,
  { maxBytes = 64 * 1024, baseDir = null, homeDir = null } = {}
) {
  const resolvedFile = path.resolve(String(filePath || ''));
  const resolvedBase = baseDir ? path.resolve(String(baseDir)) : path.dirname(resolvedFile);

  const dirViolation = findSymlinkViolation(resolvedBase, homeDir || null);
  if (dirViolation) {
    const isTransientAccess = /^Inaccessible (?:path|ancestor) component \((EPERM|EACCES|EBUSY|EIO)\)/.test(dirViolation);
    return {
      ok: false,
      exists: false,
      status: isTransientAccess ? 'unreadable' : 'security',
      text: null,
      stat: null,
      error: dirViolation,
    };
  }

  const baseProbe = probeLstat(resolvedBase);
  if (!baseProbe.exists) {
    if (baseProbe.code === 'ENOENT') {
      const ancestorViolation = findSymlinkViolation(resolvedBase, homeDir);
      if (ancestorViolation) {
        const isTransientAccess = /^Inaccessible (?:path|ancestor) component \((EPERM|EACCES|EBUSY|EIO)\)/.test(ancestorViolation);
        return {
          ok: false,
          exists: false,
          status: isTransientAccess ? 'unreadable' : 'security',
          text: null,
          stat: null,
          error: ancestorViolation,
        };
      }
      return { ok: true, exists: false, status: 'missing', text: null, stat: null };
    }
    if (baseProbe.code === 'ENOTDIR' || baseProbe.code === 'ELOOP') {
      return {
        ok: false,
        exists: false,
        status: 'security',
        text: null,
        stat: null,
        error: `Unsafe parent path (${baseProbe.code}) at ${path.basename(resolvedBase)}`,
      };
    }
    return {
      ok: false,
      exists: false,
      status: 'unreadable',
      text: null,
      stat: null,
      error: `Failed to inspect parent directory ${path.basename(resolvedBase)} (${baseProbe.code})`,
    };
  }
  const baseStat = baseProbe.stat;
  if (baseStat.isSymbolicLink() || !baseStat.isDirectory()) {
    return {
      ok: false,
      exists: false,
      status: 'security',
      text: null,
      stat: null,
      error: `Refusing non-directory/symlink parent at ${path.basename(resolvedBase)}`,
    };
  }

  const relViolation = findSymlinkViolation(resolvedFile, resolvedBase);
  if (relViolation) {
    const isTransientAccess = /^Inaccessible (?:path|ancestor) component \((EPERM|EACCES|EBUSY|EIO)\)/.test(relViolation);
    return {
      ok: false,
      exists: false,
      status: isTransientAccess ? 'unreadable' : 'security',
      text: null,
      stat: null,
      error: relViolation,
    };
  }

  const fileProbe = probeLstat(resolvedFile);
  if (!fileProbe.exists) {
    if (fileProbe.code === 'ENOENT') {
      return { ok: true, exists: false, status: 'missing', text: null, stat: null };
    }
    if (fileProbe.code === 'ENOTDIR' || fileProbe.code === 'ELOOP') {
      return {
        ok: false,
        exists: false,
        status: 'security',
        text: null,
        stat: null,
        error: `Refusing unsafe path (${fileProbe.code}) at ${path.basename(resolvedFile)}`,
      };
    }
    return {
      ok: false,
      exists: true,
      status: 'unreadable',
      text: null,
      stat: null,
      error: `Failed to inspect ${path.basename(resolvedFile)} (${fileProbe.code})`,
    };
  }
  const fileStat = fileProbe.stat;
  if (fileStat.isSymbolicLink() || !fileStat.isFile()) {
    return {
      ok: false,
      exists: false,
      status: 'security',
      text: null,
      stat: fileStat,
      error: `Refusing symlink/non-regular file ${path.basename(resolvedFile)}`,
    };
  }
  if (fileStat.size > maxBytes) {
    return {
      ok: false,
      exists: true,
      status: 'oversize',
      text: null,
      stat: fileStat,
      error: `${path.basename(resolvedFile)} exceeds ${maxBytes} bytes limit`,
    };
  }

  const realBaseRes = probeRealpath(resolvedBase);
  const realFileRes = probeRealpath(resolvedFile);
  if (!realBaseRes.ok || !realFileRes.ok) {
    const errCode = (!realBaseRes.ok ? realBaseRes.code : realFileRes.code) || 'ERR_REALPATH';
    const isTransient = errCode === 'EPERM' || errCode === 'EACCES' || errCode === 'EBUSY' || errCode === 'EIO';
    if (isTransient) {
      return {
        ok: false,
        exists: true,
        status: 'unreadable',
        text: null,
        stat: fileStat,
        error: `Failed to resolve ${path.basename(resolvedFile)} (${errCode})`,
      };
    }
    return {
      ok: false,
      exists: false,
      status: 'security',
      text: null,
      stat: fileStat,
      error: `Refusing to read ${path.basename(resolvedFile)} (${errCode})`,
    };
  }
  const realBase = realBaseRes.path;
  const realFile = realFileRes.path;
  if (!isPathWithinBase(realFile, realBase)) {
    return {
      ok: false,
      exists: false,
      status: 'security',
      text: null,
      stat: fileStat,
      error: `Refusing to read ${path.basename(resolvedFile)} outside base directory`,
    };
  }

  const noFollowFlag = typeof fs.constants.O_NOFOLLOW === 'number' ? fs.constants.O_NOFOLLOW : 0;
  const noBlockFlag = typeof fs.constants.O_NONBLOCK === 'number' ? fs.constants.O_NONBLOCK : 0;
  let fd = null;
  try {
    fd = fs.openSync(realFile, fs.constants.O_RDONLY | noFollowFlag | noBlockFlag);
    const fdStat = fs.fstatSync(fd);
    if (!fdStat.isFile()) {
      return {
        ok: false,
        exists: true,
        status: 'security',
        text: null,
        error: `Opened descriptor is not a regular file (${path.basename(resolvedFile)})`,
      };
    }
    if (
      (typeof fdStat.dev === 'number' && typeof fileStat.dev === 'number' && fdStat.dev !== fileStat.dev) ||
      (typeof fdStat.ino === 'number' && typeof fileStat.ino === 'number' && fdStat.ino !== fileStat.ino)
    ) {
      return {
        ok: false,
        exists: true,
        status: 'security',
        text: null,
        error: `File identity changed concurrently (${path.basename(resolvedFile)})`,
      };
    }
    if (fdStat.size > maxBytes) {
      return {
        ok: false,
        exists: true,
        status: 'oversize',
        text: null,
        error: `${path.basename(resolvedFile)} exceeds ${maxBytes} bytes limit`,
      };
    }

    const buf = Buffer.allocUnsafe(maxBytes + 1);
    let totalRead = 0;
    while (totalRead < buf.length) {
      const n = fs.readSync(fd, buf, totalRead, buf.length - totalRead, totalRead);
      if (n <= 0) break;
      totalRead += n;
    }
    if (totalRead > maxBytes) {
      return {
        ok: false,
        exists: true,
        status: 'oversize',
        text: null,
        error: `${path.basename(resolvedFile)} exceeds ${maxBytes} bytes limit`,
      };
    }
    return {
      ok: true,
      exists: true,
      status: 'ok',
      text: buf.subarray(0, totalRead).toString('utf8'),
      stat: fdStat,
      realPath: realFile,
    };
  } catch (err) {
    if (err?.code === 'ENOENT') {
      return { ok: true, exists: false, status: 'missing', text: null };
    }
    if (err?.code === 'ELOOP' || err?.code === 'ENOTDIR') {
      return {
        ok: false,
        exists: false,
        status: 'security',
        text: null,
        error: `Refusing unsafe path (${err.code}) ${path.basename(resolvedFile)}`,
      };
    }
    return {
      ok: false,
      exists: true,
      status: 'unreadable',
      text: null,
      code: err?.code || 'IO',
      error: `Failed to read ${path.basename(resolvedFile)} (${err?.code || 'IO'})`,
    };
  } finally {
    try {
      if (fd !== null) fs.closeSync(fd);
    } catch {}
  }
}

/**
 * Opens and parses a local JSON file safely with pre-stat, fstat handle check,
 * O_NOFOLLOW + O_NONBLOCK, bounded fd read (`maxBytes + 1`), and status categorization:
 *   status: 'ok' | 'missing' | 'security' | 'oversize' | 'unreadable' | 'bad_json'
 */
export function readSafeJsonFile(
  filePath,
  {
    maxBytes = 64 * 1024,
    baseDir = null,
    homeDir = null,
    rejectForbiddenKeys = true,
    deepForbiddenCheck = false,
    platform = process.platform,
  } = {}
) {
  const fileRes = readSafeTextFileNoFollow(filePath, { maxBytes, baseDir, homeDir, platform });
  if (!fileRes.ok || !fileRes.exists) {
    return {
      ok: fileRes.ok,
      exists: fileRes.exists,
      status: fileRes.status,
      data: null,
      stat: fileRes.stat || null,
      error: fileRes.error,
    };
  }
  let parsed;
  try {
    parsed = JSON.parse(fileRes.text);
  } catch {
    return {
      ok: false,
      exists: true,
      status: 'bad_json',
      data: null,
      stat: fileRes.stat || null,
      error: `Failed to parse ${path.basename(String(filePath || ''))}`,
    };
  }
  if (rejectForbiddenKeys) {
    if (hasForbiddenTopLevelKeys(parsed)) {
      return {
        ok: false,
        exists: true,
        status: 'security',
        data: null,
        stat: fileRes.stat || null,
        error: `Prototype key rejected in ${path.basename(String(filePath || ''))}`,
      };
    }
    if (deepForbiddenCheck) {
      try {
        assertNoForbiddenKeysDeep(parsed, path.basename(String(filePath || '')));
      } catch (err) {
        return {
          ok: false,
          exists: true,
          status: 'security',
          data: null,
          stat: fileRes.stat || null,
          error: err?.message || `Prototype key rejected in ${path.basename(String(filePath || ''))}`,
        };
      }
    }
  }
  return { ok: true, exists: true, status: 'ok', data: parsed, stat: fileRes.stat, realPath: fileRes.realPath };
}

let _tmpSeq = 0;

export function writeFileSafeAtomic0600(filePath, content, { platform = process.platform, renameSyncFn = fs.renameSync } = {}) {
  _tmpSeq += 1;
  const suffix = `${process.pid}.${Date.now()}.${_tmpSeq}`;
  const tmpPath = `${filePath}.tmp.${suffix}`;
  let fd = null;
  let createdTmp = false;
  try {
    const flags = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL;
    fd = fs.openSync(tmpPath, flags, 0o600);
    createdTmp = true;
    const buf = Buffer.isBuffer(content) ? content : Buffer.from(String(content ?? ''), 'utf8');
    let offset = 0;
    while (offset < buf.length) {
      const written = fs.writeSync(fd, buf, offset, buf.length - offset);
      if (written <= 0) throw new Error('Short write while creating atomic temp file');
      offset += written;
    }
    if (platform !== 'win32' && typeof fs.fchmodSync === 'function') {
      fs.fchmodSync(fd, 0o600);
    } else {
      safeChmodSync(tmpPath, 0o600);
    }
    fs.closeSync(fd);
    fd = null;
    atomicRenameWithRetry(tmpPath, filePath, { platform, renameSyncFn });
  } catch (err) {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch {}
    }
    if (createdTmp) {
      try { fs.unlinkSync(tmpPath); } catch {}
    }
    throw err;
  }
}
