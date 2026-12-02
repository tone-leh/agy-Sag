/**
 * agy-Sag — Cross-Platform Path, Entry, Symlink & Atomic File Utilities (Zero runtime npm deps)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WIN_RETRYABLE_RENAME_CODES = new Set(['EPERM', 'EACCES', 'EBUSY']);

/**
 * Strips Windows extended-length device prefixes (`\\?\`, `\\?\UNC\`, `//?/`, `//?/UNC/`).
 */
export function stripWindowsDevicePrefix(p) {
  const s = String(p ?? '');
  if (!s) return '';
  if (/^(?:\\\\\?\\|\/\/\?\/)UNC[\\/]/i.test(s)) {
    return `\\\\${s.replace(/^(?:\\\\\?\\|\/\/\?\/)UNC[\\/]/i, '')}`;
  }
  if (/^(?:\\\\\?\\|\/\/\?\/)/.test(s)) {
    return s.replace(/^(?:\\\\\?\\|\/\/\?\/)/, '');
  }
  return s;
}

/**
 * Normalizes a path for deterministic cross-platform comparison:
 * - Strips Windows `\\?\` and `\\?\UNC\` device prefixes
 * - Unifies separators to `/`
 * - Lowercases on `win32` (drive letters + path segments)
 * - Removes trailing slashes except filesystem roots (`/`, `c:/`, `//server/share`)
 */
export function normalizePathForCompare(p, platform = process.platform) {
  if (typeof p !== 'string' || !p.trim()) return '';
  const stripped = stripWindowsDevicePrefix(p);
  if (platform === 'win32') {
    const winNorm = path.win32.normalize(stripped.replace(/\//g, '\\'));
    let unified = winNorm.replace(/\\/g, '/').toLowerCase();
    // Preserve drive root `c:/` and UNC share root `//server/share`
    if (/^[a-z]:\/$/.test(unified)) return unified;
    if (/^\/\/[^/]+\/[^/]+\/?$/.test(unified)) {
      return unified.replace(/\/+$/, '');
    }
    unified = unified.replace(/\/+$/, '');
    return unified;
  }
  const posixNorm = path.posix.normalize(p);
  if (posixNorm === '/') return '/';
  return posixNorm.replace(/\/+$/, '');
}

/**
 * Checks whether `childPath` is equal to or strictly nested inside `basePath`,
 * safely handling Windows drive-letter casing, mixed slashes, `\\?\`, and `\\?\UNC\` prefixes.
 */
export function isPathWithinBase(childPath, basePath, platform = process.platform) {
  const normChild = normalizePathForCompare(childPath, platform);
  const normBase = normalizePathForCompare(basePath, platform);
  if (!normChild || !normBase) return false;
  if (normChild === normBase) return true;
  const prefix = normBase.endsWith('/') ? normBase : `${normBase}/`;
  return normChild.startsWith(prefix);
}

function resolvePathForPlatform(p, platform = process.platform) {
  const stripped = stripWindowsDevicePrefix(String(p ?? ''));
  if (platform === 'win32') {
    if (/^(?:[A-Za-z]:|\\\\|\/\/)/.test(stripped)) {
      return path.win32.resolve(stripped);
    }
    return path.win32.resolve(stripped);
  }
  return path.resolve(stripped);
}

/**
 * Native-first canonical realpath (expands Windows 8.3 short paths like `ADMINI~1`
 * and resolves true disk casing via `fs.realpathSync.native` when available).
 */
export function canonicalRealpathSync(targetPath, realpathSyncFn = fs.realpathSync) {
  if (realpathSyncFn === fs.realpathSync && typeof fs.realpathSync?.native === 'function') {
    return fs.realpathSync.native(targetPath);
  }
  return realpathSyncFn(targetPath);
}

/**
 * Resolves the deepest existing ancestor via canonical realpath and rejoins any
 * not-yet-created suffix segments so containment checks stay immune to parent symlinks.
 */
export function canonicalizeAllowMissingSync(targetPath, platform = process.platform) {
  const abs = resolvePathForPlatform(String(targetPath ?? ''), platform);
  if (!abs) return '';
  const tail = [];
  let cur = abs;
  while (true) {
    try {
      const real = canonicalRealpathSync(cur);
      return tail.length ? path.join(real, ...tail.reverse()) : real;
    } catch {
      const parent = path.dirname(cur);
      if (parent === cur) return abs;
      tail.push(path.basename(cur));
      cur = parent;
    }
  }
}

function safeRealpathOrResolve(p, platform = process.platform, realpathSyncFn = fs.realpathSync) {
  const raw = String(p ?? '');
  if (!raw) return '';
  try {
    return canonicalRealpathSync(raw, realpathSyncFn);
  } catch {
    return resolvePathForPlatform(raw, platform);
  }
}

/**
 * Reliable CLI entrypoint check across POSIX symlinks (`npm link`) and Windows
 * drive-letter casing / `\\?\` extended paths.
 */
export function isCliEntry(
  importMetaUrl,
  argv1 = process.argv[1],
  platform = process.platform,
  { realpathSyncFn = fs.realpathSync } = {}
) {
  if (!importMetaUrl || !argv1) return false;
  let metaPath;
  try {
    metaPath = String(importMetaUrl).startsWith('file:') ? fileURLToPath(importMetaUrl) : String(importMetaUrl);
  } catch {
    return false;
  }
  const resolvedMeta = safeRealpathOrResolve(metaPath, platform, realpathSyncFn);
  const resolvedArgv = safeRealpathOrResolve(String(argv1), platform, realpathSyncFn);
  if (!resolvedMeta || !resolvedArgv) return false;
  return normalizePathForCompare(resolvedArgv, platform) === normalizePathForCompare(resolvedMeta, platform);
}

/**
 * Expands a leading `~`, `~/...`, or `~\...` against `homeDir`.
 */
export function expandTildePath(p, homeDir = os.homedir()) {
  if (typeof p !== 'string') return p;
  if (p === '~') return homeDir;
  if (p.startsWith('~/') || p.startsWith('~\\')) {
    const rest = p.slice(2);
    const isWinHome = /^[A-Za-z]:[\\/]/.test(homeDir) || homeDir.includes('\\');
    return isWinHome ? path.win32.join(homeDir, rest) : path.join(homeDir, rest);
  }
  return p;
}

function sleepSyncBounded(ms) {
  const delay = Math.max(1, Math.min(200, Math.round(ms)));
  try {
    const arr = new Int32Array(new SharedArrayBuffer(4));
    Atomics.wait(arr, 0, 0, delay);
  } catch {
    const end = Date.now() + delay;
    while (Date.now() < end) {
      // Bounded fallback spin
    }
  }
}

/**
 * Performs `fs.renameSync` with short synchronous backoff retries on `win32` when
 * transient AV scanners or handle locks raise `EPERM`, `EACCES`, or `EBUSY`.
 * Total retry wait is strictly bounded below 200ms.
 */
export function atomicRenameWithRetry(
  tmpPath,
  targetPath,
  {
    platform = process.platform,
    maxRetries = 4,
    baseDelayMs = 15,
    maxTotalWaitMs = 180,
    renameSyncFn = fs.renameSync,
    waitFn = null,
  } = {}
) {
  const retries = platform === 'win32' ? Math.max(0, Math.floor(maxRetries)) : 0;
  let totalWaited = 0;

  for (let attempt = 0; ; attempt += 1) {
    try {
      renameSyncFn(tmpPath, targetPath);
      return;
    } catch (err) {
      const code = err?.code;
      if (attempt >= retries || !WIN_RETRYABLE_RENAME_CODES.has(code)) {
        throw err;
      }
      const remaining = maxTotalWaitMs - totalWaited;
      if (remaining <= 0) {
        throw err;
      }
      const delay = Math.min(remaining, Math.max(1, baseDelayMs * (attempt + 1)));
      if (typeof waitFn === 'function') {
        waitFn(delay);
      } else {
        sleepSyncBounded(delay);
      }
      totalWaited += delay;
    }
  }
}

/**
 * Applies POSIX `chmodSync`, tolerating unsupported ACL/chmod errors on `win32`.
 */
export function safeChmodSync(
  targetPath,
  mode,
  { platform = process.platform, chmodSyncFn = fs.chmodSync } = {}
) {
  if (platform === 'win32') {
    try {
      chmodSyncFn(targetPath, mode);
    } catch {
      // Windows ACLs do not map cleanly to POSIX mode bits
    }
    return;
  }
  chmodSyncFn(targetPath, mode);
}

/**
 * Quotes a shell argument safely for copy-pasteable display in user guidance.
 */
export function quoteShellArgForDisplay(arg, platform = process.platform) {
  const s = String(arg ?? '');
  if (!s) return '""';
  if (platform === 'win32') {
    if (/^[A-Za-z0-9._:/\\=@,+-]+$/.test(s)) return s;
    return `"${s.replace(/"/g, '\\"')}"`;
  }
  if (/^[A-Za-z0-9._:/=@,+-]+$/.test(s)) return s;
  if (!/[$`"\\!]/.test(s) && !s.includes("'")) {
    return `"${s}"`;
  }
  return `'${s.replace(/'/g, "'\\''")}'`;
}

/**
 * Platform system-level root symlinks exempted during ancestor symlink walks:
 * - macOS: `/var`, `/tmp`, `/etc`
 * - Linux (e.g. Fedora Silverblue / ostree / usr-merge): `/home`, `/var/run`, `/var/lock`, `/tmp`, `/bin`, `/sbin`, `/lib`, `/lib64`
 */
export function isPlatformSystemRootSymlink(p, platform = process.platform) {
  const s = String(p ?? '');
  if (platform === 'darwin') {
    return /^\/(?:var|tmp|etc)$/.test(s);
  }
  if (platform === 'linux') {
    return /^\/(?:home|var\/run|var\/lock|tmp|bin|sbin|lib|lib64)$/.test(s);
  }
  return false;
}

/**
 * Walks `targetPath` and all existing ancestors up to `stopAt` (or filesystem root),
 * throwing a security error if any segment is a symbolic link (except macOS `/var`, `/tmp`, `/etc`).
 */
export function assertNoSymlinkAncestors(
  targetPath,
  {
    stopAt = null,
    platform = process.platform,
    lstatSyncFn = fs.lstatSync,
  } = {}
) {
  const pathApi = platform === 'win32' ? path.win32 : path.posix;
  const resolved = pathApi.resolve(String(targetPath));
  const resolvedStop =
    stopAt && isPathWithinBase(resolved, pathApi.resolve(String(stopAt)), platform)
      ? pathApi.resolve(String(stopAt))
      : null;

  let cur = resolved;
  const root = pathApi.parse(cur).root;

  while (true) {
    if (resolvedStop && normalizePathForCompare(cur, platform) === normalizePathForCompare(resolvedStop, platform)) {
      return;
    }
    let st = null;
    try {
      st = lstatSyncFn(cur);
    } catch (err) {
      if (err?.code !== 'ENOENT' && err?.code !== 'ENOTDIR') {
        throw err;
      }
    }
    if (st && st.isSymbolicLink() && !isPlatformSystemRootSymlink(cur, platform)) {
      throw new Error(`Security violation: refusing symlink path ${cur}`);
    }
    if (cur === root) return;
    const parent = pathApi.dirname(cur);
    if (parent === cur) return;
    cur = parent;
  }
}

let atomicCopyCounter = 0;
const ATOMIC_COPY_CHUNK_BYTES = 256 * 1024;

/**
 * Safely copies `srcPath` to `destPath` inside an already-verified `realDestRoot` using an
 * exclusive same-directory temp file (`O_WRONLY | O_CREAT | O_EXCL`, mode `0o600`) with
 * fixed-size 256 KiB chunked streaming copy followed by atomic rename.
 * Refuses destination symlinks/hardlinks and verifies parent realpath containment
 * immediately before temp creation and rename to narrow TOCTOU windows and avoid OOM on large files.
 */
export function copyFileSafeAtomic(
  srcPath,
  destPath,
  realDestRoot,
  { platform = process.platform, maxBytes = null, mode = null, preserveMode = false } = {}
) {
  const hasMaxBytes = maxBytes !== null && maxBytes !== undefined;
  const byteLimit = hasMaxBytes ? Number(maxBytes) : Infinity;
  if (hasMaxBytes && (!Number.isFinite(byteLimit) || byteLimit < 0)) {
    throw new Error(`Invalid maxBytes limit (${maxBytes})`);
  }

  const destDir = path.dirname(destPath);
  const realParent = canonicalRealpathSync(destDir);
  if (!isPathWithinBase(realParent, realDestRoot, platform)) {
    throw new Error(`Security violation: destination parent escapes root (${destPath})`);
  }
  let existing = null;
  try {
    existing = fs.lstatSync(destPath);
  } catch (err) {
    if (err?.code !== 'ENOENT') throw err;
  }
  if (existing) {
    if (existing.isSymbolicLink()) {
      throw new Error(`Security violation: refusing symlink target (${destPath})`);
    }
    if (existing.isDirectory()) {
      throw new Error(`Security violation: refusing to overwrite directory (${destPath})`);
    }
  }

  atomicCopyCounter += 1;
  const tmpName = `.sag-tmp.${process.pid}.${Date.now()}.${atomicCopyCounter}.${Math.random().toString(16).slice(2)}`;
  const tmpPath = path.join(realParent, tmpName);
  let srcFd = null;
  let tmpFd = null;
  let createdTmp = false;
  let totalCopied = 0;
  try {
    let srcFlags = fs.constants.O_RDONLY;
    if (platform !== 'win32') {
      if (typeof fs.constants?.O_NOFOLLOW === 'number') srcFlags |= fs.constants.O_NOFOLLOW;
      if (typeof fs.constants?.O_NONBLOCK === 'number') srcFlags |= fs.constants.O_NONBLOCK;
    }
    srcFd = fs.openSync(srcPath, srcFlags);
    const srcStat = fs.fstatSync(srcFd);
    if (!srcStat.isFile()) {
      const err = new Error(`Source file is not a regular file (${srcPath})`);
      err.code = 'ENOTREG_SOURCE';
      throw err;
    }
    if (hasMaxBytes && srcStat.size > byteLimit) {
      const err = new Error(`Copy aborted: source exceeds maxBytes limit (${srcStat.size} > ${byteLimit} bytes)`);
      err.code = 'EFBIG';
      throw err;
    }

    let targetMode = 0o600;
    if (typeof mode === 'number' && Number.isFinite(mode)) {
      targetMode = mode & 0o777;
    } else if (preserveMode && typeof srcStat.mode === 'number') {
      targetMode = srcStat.mode & 0o777;
    }

    tmpFd = fs.openSync(
      tmpPath,
      fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL,
      targetMode
    );
    createdTmp = true;

    const chunkBuf = Buffer.allocUnsafe(ATOMIC_COPY_CHUNK_BYTES);
    while (true) {
      const bytesRead = fs.readSync(srcFd, chunkBuf, 0, chunkBuf.length, null);
      if (bytesRead <= 0) break;
      totalCopied += bytesRead;
      if (totalCopied > byteLimit) {
        const err = new Error(`Copy aborted: exceeded maxBytes limit (${totalCopied} > ${byteLimit} bytes)`);
        err.code = 'EFBIG';
        throw err;
      }
      let offset = 0;
      while (offset < bytesRead) {
        const written = fs.writeSync(tmpFd, chunkBuf, offset, bytesRead - offset);
        if (written <= 0) {
          throw new Error(`Short write while copying ${srcPath}`);
        }
        offset += written;
      }
    }

    if (platform !== 'win32' && (typeof mode === 'number' || preserveMode)) {
      try {
        fs.fchmodSync(tmpFd, targetMode);
      } catch {}
    }

    fs.closeSync(tmpFd);
    tmpFd = null;
    fs.closeSync(srcFd);
    srcFd = null;

    const recheckParent = canonicalRealpathSync(destDir);
    if (!isPathWithinBase(recheckParent, realDestRoot, platform)) {
      throw new Error(`Security violation: destination parent moved outside root (${destPath})`);
    }
    try {
      const postTarget = fs.lstatSync(destPath);
      if (postTarget.isSymbolicLink()) {
        throw new Error(`Security violation: refusing symlink target (${destPath})`);
      }
    } catch (err) {
      if (err?.code !== 'ENOENT') throw err;
    }
    atomicRenameWithRetry(tmpPath, destPath, { platform });
    return totalCopied;
  } catch (err) {
    if (tmpFd !== null) {
      try {
        fs.closeSync(tmpFd);
      } catch {}
      tmpFd = null;
    }
    if (srcFd !== null) {
      try {
        fs.closeSync(srcFd);
      } catch {}
      srcFd = null;
    }
    if (createdTmp) {
      try {
        fs.unlinkSync(tmpPath);
      } catch {}
    }
    throw err;
  } finally {
    if (tmpFd !== null) {
      try {
        fs.closeSync(tmpFd);
      } catch {}
    }
    if (srcFd !== null) {
      try {
        fs.closeSync(srcFd);
      } catch {}
    }
  }
}
