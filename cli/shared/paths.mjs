/**
 * Cross-platform path helpers, symlink guard, repo-root resolution,
 * and agy-NOV / Antigravity discovery candidate enumeration.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  canonicalRealpathSync,
  expandTildePath,
  isPathWithinBase,
  isPlatformSystemRootSymlink,
  normalizePathForCompare,
} from '../platform-utils.mjs';

const _repoRootCache = new Map();

export const WIN_RETRY_CODES = new Set(['EPERM', 'EACCES', 'EBUSY']);

export function sleepSyncTiny(ms) {
  const dur = Math.max(1, Math.min(200, Math.floor(Number(ms) || 10)));
  try {
    const sab = new SharedArrayBuffer(4);
    const view = new Int32Array(sab);
    Atomics.wait(view, 0, 0, dur);
  } catch {}
}

export function resolveRepoRoot(fromMetaUrl = import.meta.url) {
  const key = String(fromMetaUrl || '');
  if (_repoRootCache.has(key)) return _repoRootCache.get(key);
  let startDir;
  try {
    const filePath = fileURLToPath(key);
    startDir = path.dirname(filePath);
  } catch {
    startDir = path.resolve(key || '.');
  }
  let cur = path.resolve(startDir);
  while (true) {
    const hasManifest = fs.existsSync(path.join(cur, 'package.json'));
    const hasCore = fs.existsSync(path.join(cur, 'packages', 'core', 'index.js'));
    const hasCli = fs.existsSync(path.join(cur, 'cli', 'sag-cli.mjs'));
    if (hasManifest && (hasCore || hasCli)) {
      _repoRootCache.set(key, cur);
      return cur;
    }
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  const fallback = path.resolve(startDir, '..', '..');
  _repoRootCache.set(key, fallback);
  return fallback;
}

export function hasUnexpandedPlaceholder(str) {
  return /\$\{?[A-Za-z_][A-Za-z0-9_]*\}?/.test(String(str || ''));
}

export function sanitizePathCandidate(candidate, homeDir = null) {
  if (typeof candidate !== 'string') return null;
  if (candidate.includes('\0')) return null;
  const trimmed = candidate.trim();
  if (!trimmed) return null;
  if (hasUnexpandedPlaceholder(trimmed)) return null;
  const expanded = homeDir ? expandTildePath(trimmed, homeDir) : trimmed;
  return path.resolve(expanded);
}

export function probeLstat(targetPath) {
  try {
    return { exists: true, stat: fs.lstatSync(targetPath), error: null, code: null };
  } catch (err) {
    const code = err?.code || 'ERR_LSTAT';
    return { exists: false, stat: null, error: code === 'ENOENT' ? null : err, code };
  }
}

export function safeLstat(targetPath) {
  try {
    return fs.lstatSync(targetPath);
  } catch {
    return null;
  }
}

export function probeRealpath(targetPath) {
  try {
    return { ok: true, path: canonicalRealpathSync(targetPath), error: null, code: null };
  } catch (err) {
    return { ok: false, path: null, error: err, code: err?.code || 'ERR_REALPATH' };
  }
}

export function safeRealpath(targetPath) {
  const res = probeRealpath(targetPath);
  return res.ok ? res.path : null;
}

/**
 * Walks targetPath and ancestors (stopping at homeDir if nested inside homeDir),
 * rejecting any symbolic link (other than OS system roots /var, /tmp, /etc)
 * as well as intermediate non-directory or inaccessible path components.
 */
export function findSymlinkViolation(targetPath, homeDir = null) {
  const resolved = path.resolve(targetPath);
  const resolvedHome = homeDir ? path.resolve(homeDir) : null;
  const stopAt =
    resolvedHome && isPathWithinBase(resolved, resolvedHome)
      ? resolvedHome
      : null;

  let cur = resolved;
  const root = path.parse(cur).root;
  while (true) {
    if (stopAt && normalizePathForCompare(cur) === normalizePathForCompare(stopAt)) return null;
    const probed = probeLstat(cur);
    if (probed.exists) {
      const st = probed.stat;
      if (st.isSymbolicLink()) {
        if (!isPlatformSystemRootSymlink(cur)) {
          return `Symbolic link is not allowed at: ${path.basename(cur) || cur}`;
        }
        // System root symlinks (/var -> private/var, /tmp -> private/tmp) must resolve to real directories
        try {
          if (!fs.statSync(cur).isDirectory()) {
            return `Non-directory ancestor component: ${path.basename(cur) || cur}`;
          }
        } catch {
          return `Inaccessible ancestor component: ${path.basename(cur) || cur}`;
        }
      } else if (cur !== resolved && !st.isDirectory()) {
        return `Non-directory ancestor component: ${path.basename(cur) || cur}`;
      }
    } else if (probed.code && probed.code !== 'ENOENT') {
      if (probed.code === 'ENOTDIR') {
        return `Non-directory ancestor component at: ${path.basename(cur) || cur}`;
      }
      return `Inaccessible path component (${probed.code}): ${path.basename(cur) || cur}`;
    }
    if (cur === root) return null;
    const parent = path.dirname(cur);
    if (parent === cur) return null;
    cur = parent;
  }
}

export function checkDirIsRealSafe(dirPath, homeDir = null) {
  if (!dirPath) return { safe: false, exists: null, probeError: true, reason: 'empty' };
  const resolved = path.resolve(dirPath);
  const violation = findSymlinkViolation(resolved, homeDir);
  if (violation) {
    const isProbeErr = violation.startsWith('Inaccessible ');
    return { safe: false, exists: isProbeErr ? null : true, probeError: isProbeErr, reason: violation };
  }
  const probed = probeLstat(resolved);
  if (!probed.exists) {
    if (probed.code === 'ENOENT' || probed.code === 'ENOTDIR') {
      return { safe: true, exists: false, missing: true };
    }
    return { safe: false, exists: null, probeError: true, code: probed.code, reason: `Inaccessible directory (${probed.code})` };
  }
  const st = probed.stat;
  if (st.isSymbolicLink() || !st.isDirectory()) {
    return { safe: false, exists: true, reason: `Not a regular directory: ${path.basename(resolved)}` };
  }
  const real = safeRealpath(resolved);
  if (!real) return { safe: false, exists: true, probeError: true, reason: `Unresolvable directory: ${path.basename(resolved)}` };
  if (homeDir && isPathWithinBase(resolved, homeDir)) {
    const realHome = safeRealpath(homeDir);
    if (!realHome || !isPathWithinBase(real, realHome)) {
      return {
        safe: false,
        exists: true,
        probeError: !realHome,
        reason: `Directory escapes homeDir boundary: ${path.basename(resolved)}`,
      };
    }
  }
  return { safe: true, exists: true, realDir: real, stat: st };
}

/**
 * Resolves candidate official Antigravity plugin_data/<slug> directories matching
 * agy-NOV/src/core/config.ts (`detectExistingOfficialPluginDataDir`) order across
 * macOS, Linux ($XDG_DATA_HOME), and Windows (%LOCALAPPDATA%, %APPDATA%),
 * with optional GEMINI_HOME checked after standard official candidates.
 */
export function resolveOfficialPluginDataCandidates({
  pluginSlug = 'agy-nov',
  homeDir = os.homedir(),
  env = process.env,
  platform = process.platform,
} = {}) {
  const resolvedHome = path.resolve(String(homeDir || os.homedir()));
  const candidates = [
    path.join(resolvedHome, '.gemini', 'antigravity', 'plugin_data', pluginSlug),
    path.join(resolvedHome, '.gemini', 'antigravity-cli', 'plugin_data', pluginSlug),
    path.join(resolvedHome, '.gemini', 'antigravity-ide', 'plugin_data', pluginSlug),
  ];

  if (platform === 'linux') {
    const xdgData = sanitizePathCandidate(env?.XDG_DATA_HOME, resolvedHome);
    if (xdgData) {
      candidates.push(
        path.join(xdgData, 'gemini', 'antigravity', 'plugin_data', pluginSlug),
        path.join(xdgData, 'gemini', 'antigravity-cli', 'plugin_data', pluginSlug),
        path.join(xdgData, 'gemini', 'antigravity-ide', 'plugin_data', pluginSlug)
      );
    }
  } else if (platform === 'win32') {
    for (const rawBase of [env?.LOCALAPPDATA, env?.APPDATA]) {
      const base = sanitizePathCandidate(rawBase, resolvedHome);
      if (!base) continue;
      candidates.push(
        path.join(base, 'gemini', 'antigravity', 'plugin_data', pluginSlug),
        path.join(base, 'gemini', 'antigravity-cli', 'plugin_data', pluginSlug),
        path.join(base, 'gemini', 'antigravity-ide', 'plugin_data', pluginSlug)
      );
    }
  }

  const geminiHome = sanitizePathCandidate(env?.GEMINI_HOME, resolvedHome);
  if (geminiHome) {
    candidates.push(
      path.join(geminiHome, 'antigravity', 'plugin_data', pluginSlug),
      path.join(geminiHome, 'antigravity-cli', 'plugin_data', pluginSlug),
      path.join(geminiHome, 'antigravity-ide', 'plugin_data', pluginSlug)
    );
  }

  const out = [];
  const seen = new Set();
  for (const c of candidates) {
    const norm = normalizePathForCompare(c, platform);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(c);
  }
  return out;
}

/**
 * Enumerates safe existing plugin root directories where Antigravity stores plugins
 * (`~/.gemini/config/plugins`, client-variant dirs, Linux XDG_CONFIG_HOME, Windows AppData).
 */
export function resolvePluginRootCandidates({
  homeDir = os.homedir(),
  env = process.env,
  platform = process.platform,
} = {}) {
  const resolvedHome = path.resolve(String(homeDir || os.homedir()));
  const geminiHome = sanitizePathCandidate(env?.GEMINI_HOME, resolvedHome);
  const candidates = [
    path.join(resolvedHome, '.gemini', 'config', 'plugins'),
    path.join(resolvedHome, '.gemini', 'antigravity', 'plugins'),
    path.join(resolvedHome, '.gemini', 'antigravity-cli', 'plugins'),
    path.join(resolvedHome, '.gemini', 'antigravity-ide', 'plugins'),
  ];
  if (geminiHome) {
    candidates.push(
      path.join(geminiHome, 'config', 'plugins'),
      path.join(geminiHome, 'plugins')
    );
  }
  if (platform === 'linux') {
    const xdgCfg = sanitizePathCandidate(env?.XDG_CONFIG_HOME, resolvedHome);
    if (xdgCfg) {
      candidates.push(
        path.join(xdgCfg, 'gemini', 'config', 'plugins'),
        path.join(xdgCfg, 'gemini', 'plugins')
      );
    }
  } else if (platform === 'win32') {
    for (const rawBase of [env?.LOCALAPPDATA, env?.APPDATA]) {
      const base = sanitizePathCandidate(rawBase, resolvedHome);
      if (!base) continue;
      candidates.push(
        path.join(base, 'gemini', 'config', 'plugins'),
        path.join(base, 'gemini', 'plugins')
      );
    }
  }
  const out = [];
  const seen = new Set();
  for (const c of candidates) {
    const norm = normalizePathForCompare(c, platform);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(c);
  }
  return out;
}
