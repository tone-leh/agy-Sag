/**
 * agy-NOV config.json reader and strictly locked atomic writer.
 * Uses cooperative .lock + .reclaim recovery shared with agy-NOV.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isPathWithinBase, normalizePathForCompare, safeChmodSync } from '../platform-utils.mjs';
import { readSafeJsonFile, writeFileSafeAtomic0600 } from '../shared/bounded-io.mjs';
import { defaultIsPidAlive, withFileLockSync } from '../shared/file-lock.mjs';
import { checkDirIsRealSafe, findSymlinkViolation, probeLstat, safeRealpath } from '../shared/paths.mjs';
import { FORBIDDEN_KEYS, assertNoForbiddenKeysDeep, isPlainObject } from '../shared/protocol.mjs';
import {
  NOV_MODULE_CATEGORIES,
  NOV_MODULE_IDS,
  NOV_MODULES_CATALOG,
  NOV_PRESETS,
  countNovEnabledTools,
  createDefaultNovConfig,
  normalizeNovConfig,
} from './catalog.mjs';
import { resolveNovPaths } from './discovery.mjs';

export function validateNovStructure(raw) {
  if (!isPlainObject(raw)) {
    throw new Error('config.json root must be a plain JSON object');
  }
  if (Object.prototype.hasOwnProperty.call(raw, 'modules') && !isPlainObject(raw.modules)) {
    throw new Error('config.json modules must be a plain JSON object');
  }
}

function assertSafeWritePaths(dataDir, configPath, homeDir) {
  const resolvedDataDir = path.resolve(String(dataDir || ''));
  const resolvedConfigPath = path.resolve(String(configPath || ''));
  if (normalizePathForCompare(resolvedConfigPath) === normalizePathForCompare(resolvedDataDir)) {
    return `config.json path cannot equal dataDir: ${path.basename(resolvedConfigPath)}`;
  }
  if (!isPathWithinBase(resolvedConfigPath, resolvedDataDir)) {
    return `config.json path escapes dataDir boundary: ${path.basename(resolvedConfigPath)}`;
  }

  const dirViolation = findSymlinkViolation(resolvedDataDir, homeDir);
  if (dirViolation) return dirViolation;

  const cfgParentViolation = findSymlinkViolation(path.dirname(resolvedConfigPath), resolvedDataDir);
  if (cfgParentViolation) return cfgParentViolation;

  const dirProbe = probeLstat(resolvedDataDir);
  if (dirProbe.exists) {
    if (dirProbe.stat.isSymbolicLink()) return `Refusing to write into symlink dataDir: ${path.basename(resolvedDataDir)}`;
    if (!dirProbe.stat.isDirectory()) return `dataDir exists and is not a directory: ${path.basename(resolvedDataDir)}`;
    if (homeDir && isPathWithinBase(resolvedDataDir, homeDir)) {
      const realDir = safeRealpath(resolvedDataDir);
      const realHome = safeRealpath(homeDir);
      if (!realDir || !realHome || !isPathWithinBase(realDir, realHome)) {
        return `dataDir escapes homeDir boundary: ${path.basename(resolvedDataDir)}`;
      }
    }
  } else if (dirProbe.code && dirProbe.code !== 'ENOENT') {
    return `Unable to inspect dataDir (${dirProbe.code})`;
  }

  const cfgProbe = probeLstat(resolvedConfigPath);
  if (cfgProbe.exists) {
    if (cfgProbe.stat.isSymbolicLink()) return `Refusing to overwrite symlink config.json: ${path.basename(resolvedConfigPath)}`;
    if (!cfgProbe.stat.isFile()) return `config.json path is not a regular file: ${path.basename(resolvedConfigPath)}`;
  } else if (cfgProbe.code && cfgProbe.code !== 'ENOENT') {
    return `Unable to inspect config.json (${cfgProbe.code})`;
  }

  return null;
}

/**
 * Reads agy-NOV installation and config state strictly read-only (never creates directories or files).
 */
export function readNovState(opts = {}) {
  const homeDir = opts.homeDir || os.homedir();
  const paths = resolveNovPaths(opts);
  const cfgPath = paths.dataDir ? path.join(paths.dataDir, 'config.json') : null;

  let configExists = false;
  let configCorrupt = false;
  let configError = null;
  let signature = null;
  let config = normalizeNovConfig(null, { preserveMissingUpdatedAt: true });

  const dirCheck = paths.dataDir ? checkDirIsRealSafe(paths.dataDir, homeDir) : { safe: false, exists: false };
  if (paths.dataDir && dirCheck.safe && dirCheck.exists) {
    const res = readSafeJsonFile(cfgPath, {
      maxBytes: 1024 * 1024,
      baseDir: paths.dataDir,
      homeDir,
      rejectForbiddenKeys: true,
      deepForbiddenCheck: true,
    });
    const st = res.stat || null;
    if (res.ok && res.exists && st) {
      configExists = true;
      signature = `${st.ino}:${st.mtimeMs}:${st.size}`;
      try {
        validateNovStructure(res.data);
        config = normalizeNovConfig(res.data, { preserveMissingUpdatedAt: true });
      } catch (err) {
        configCorrupt = true;
        configError = err?.message || 'Failed to parse config.json';
        config = normalizeNovConfig(null, { preserveMissingUpdatedAt: true });
      }
    } else if (!res.ok) {
      // Never re-probe the path if the opened file descriptor's read failed; use the exact same probe/fd stat
      if (st && !st.isSymbolicLink() && st.isFile()) {
        configExists = true;
        signature = `${st.ino}:${st.mtimeMs}:${st.size}`;
      } else {
        configExists = Boolean(res.exists);
      }
      configCorrupt = true;
      configError = res.error || 'Failed to parse config.json';
    }
  }

  return {
    installed: paths.installed,
    version: paths.version,
    pluginDir: paths.pluginDir,
    pluginSignature: paths.pluginSignature || null,
    dataDir: paths.dataDir,
    configPath: cfgPath,
    configExists,
    configCorrupt,
    configError,
    signature,
    config,
    enabledModules: NOV_MODULE_IDS.filter((id) => Boolean(config.modules[id])),
    enabledToolsCount: countNovEnabledTools(config.modules),
    catalog: NOV_MODULES_CATALOG,
    categories: NOV_MODULE_CATEGORIES,
    presets: NOV_PRESETS,
  };
}

export function writeNovConfigAtomic(
  dataDir,
  configPath,
  configObj,
  homeDir,
  { expectedSignature, expectedUpdatedAt, isPidAliveFn = defaultIsPidAlive, killFn = process.kill } = {}
) {
  const resolvedDataDir = path.resolve(String(dataDir || ''));
  const resolvedConfigPath = path.resolve(String(configPath || ''));

  const preCheckErr = assertSafeWritePaths(resolvedDataDir, resolvedConfigPath, homeDir);
  if (preCheckErr) {
    throw new Error(preCheckErr);
  }

  const resolvedCfgParent = path.dirname(resolvedConfigPath);
  fs.mkdirSync(resolvedCfgParent, { recursive: true, mode: 0o700 });
  fs.mkdirSync(resolvedDataDir, { recursive: true, mode: 0o700 });

  const postCheckErr = assertSafeWritePaths(resolvedDataDir, resolvedConfigPath, homeDir);
  if (postCheckErr) {
    throw new Error(postCheckErr);
  }

  const realDir = safeRealpath(resolvedDataDir);
  const realParent = safeRealpath(resolvedCfgParent);
  if (!realDir || !realParent || !isPathWithinBase(realParent, realDir)) {
    throw new Error(`config.json parent resolves outside dataDir boundary: ${path.basename(resolvedConfigPath)}`);
  }
  const postDirCheck = checkDirIsRealSafe(resolvedDataDir, homeDir);
  if (!postDirCheck.safe || !postDirCheck.exists || postDirCheck.realDir !== realDir) {
    throw new Error(postDirCheck.reason || `Refusing unsafe dataDir before chmod at ${path.basename(resolvedDataDir)}`);
  }
  safeChmodSync(resolvedDataDir, 0o700);

  const lockPath = `${resolvedConfigPath}.lock`;
  return withFileLockSync(
    lockPath,
    () => {
      const inLockErr = assertSafeWritePaths(resolvedDataDir, resolvedConfigPath, homeDir);
      if (inLockErr) {
        throw new Error(inLockErr);
      }
      const lockedDirCheck = checkDirIsRealSafe(resolvedDataDir, homeDir);
      const lockedParentReal = safeRealpath(resolvedCfgParent);
      if (
        !lockedDirCheck.safe ||
        !lockedDirCheck.exists ||
        lockedDirCheck.realDir !== realDir ||
        !lockedParentReal ||
        !isPathWithinBase(lockedParentReal, realDir)
      ) {
        throw new Error(`dataDir changed or unsafe under lock at ${path.basename(resolvedDataDir)}`);
      }

      let rawExisting = null;
      let existingModules = null;
      const cfgRes = readSafeJsonFile(resolvedConfigPath, {
        maxBytes: 1024 * 1024,
        baseDir: resolvedDataDir,
        homeDir,
        rejectForbiddenKeys: true,
        deepForbiddenCheck: true,
      });

      if (!cfgRes.ok) {
        throw new Error(cfgRes.error || `Refusing to overwrite malformed config.json at ${path.basename(resolvedConfigPath)}`);
      }
      if (expectedSignature !== undefined) {
        const st = cfgRes.exists ? cfgRes.stat : null;
        const currentSig = st ? `${st.ino}:${st.mtimeMs}:${st.size}` : null;
        if (currentSig !== expectedSignature) {
          throw new Error('agy-NOV config.json changed concurrently on disk; reload before saving');
        }
      }
      if (cfgRes.exists) {
        try {
          validateNovStructure(cfgRes.data);
        } catch (err) {
          throw new Error(`Refusing to overwrite invalid config.json at ${path.basename(resolvedConfigPath)}: ${err.message}`);
        }
        rawExisting = cfgRes.data;
        if (isPlainObject(cfgRes.data.modules)) existingModules = cfgRes.data.modules;
      }
      if (typeof expectedUpdatedAt === 'string' && expectedUpdatedAt.trim()) {
        const liveUpdatedAt = typeof rawExisting?.updatedAt === 'string' ? rawExisting.updatedAt.trim() : '';
        if (!cfgRes.exists || !liveUpdatedAt || liveUpdatedAt !== expectedUpdatedAt.trim()) {
          throw new Error('agy-NOV config.json changed concurrently on disk; reload before saving');
        }
      }

      const normalized = normalizeNovConfig({
        ...configObj,
        updatedAt: new Date().toISOString(),
      });
      const payloadObj = { ...normalized, modules: { ...normalized.modules } };
      if (rawExisting) {
        for (const [k, v] of Object.entries(rawExisting)) {
          if (FORBIDDEN_KEYS.has(k) || Object.prototype.hasOwnProperty.call(payloadObj, k)) continue;
          payloadObj[k] = v;
        }
        if (existingModules) {
          for (const [mk, mv] of Object.entries(existingModules)) {
            if (FORBIDDEN_KEYS.has(mk) || Object.prototype.hasOwnProperty.call(payloadObj.modules, mk)) continue;
            payloadObj.modules[mk] = mv;
          }
        }
      }
      assertNoForbiddenKeysDeep(payloadObj, 'payload');
      const payload = `${JSON.stringify(payloadObj, null, 2)}\n`;
      writeFileSafeAtomic0600(resolvedConfigPath, payload);
      return normalized;
    },
    {
      owner: 'agy-sag',
      isPidAliveFn,
      killFn,
      strict: true,
      conflictMessage: 'Concurrent agy-NOV config write in progress; refusing to overwrite',
    }
  );
}
