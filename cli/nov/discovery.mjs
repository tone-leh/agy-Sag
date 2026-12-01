/**
 * Read-only discovery of agy-NOV plugin installation & official data directories.
 * Strictly follows agy-NOV DUAL-STAR-CONTRACT priority without ever creating directories.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isPathWithinBase, normalizePathForCompare } from '../platform-utils.mjs';
import { readSafeJsonFile } from '../shared/bounded-io.mjs';
import {
  checkDirIsRealSafe,
  findSymlinkViolation,
  probeLstat,
  resolveOfficialPluginDataCandidates,
  resolvePluginRootCandidates,
  safeRealpath,
  sanitizePathCandidate,
} from '../shared/paths.mjs';
import { isPlainObject } from '../shared/protocol.mjs';
import { NOV_MODULE_IDS } from './catalog.mjs';

const VALID_NOV_PLUGIN_NAMES = new Set(['agy-nov', 'agy-nov-plugin']);
const NOV_MARKER_MODULES = new Set(NOV_MODULE_IDS);
const FUTURE_TS_SKEW_MS = 5 * 60_000;

export { sanitizePathCandidate };

function inspectPluginDirSafe(dir, homeDir, requiredParentDir = null, platform = process.platform) {
  if (!dir) return null;
  const dirCheck = checkDirIsRealSafe(dir, homeDir);
  if (!dirCheck.safe || !dirCheck.exists) return null;
  const realDir = dirCheck.realDir;

  if (requiredParentDir) {
    const realParent = safeRealpath(requiredParentDir);
    if (!realParent || !isPathWithinBase(realDir, realParent, platform)) return null;
  }

  const fmtSig = (st, dirOnly = false) =>
    st && !st.isSymbolicLink() && (dirOnly ? st.isDirectory() : st.isFile())
      ? `${st.dev || 0}:${st.ino || 0}:${st.mtimeMs}:${st.size}`
      : 'missing';

  let version = null;
  let verifiedNovManifest = false;
  let pluginJsonSig = 'missing';
  let packageJsonSig = 'missing';
  let readPkgJson = false;

  for (let i = 0; i < 2; i += 1) {
    const filename = i === 0 ? 'plugin.json' : 'package.json';
    if (i === 1) readPkgJson = true;
    const manifestPath = path.join(dir, filename);
    const res = readSafeJsonFile(manifestPath, {
      maxBytes: 64 * 1024,
      baseDir: dir,
      homeDir,
      rejectForbiddenKeys: true,
    });
    const mSig = res.stat ? fmtSig(res.stat) : (res.exists ? 'invalid' : 'missing');
    if (i === 0) pluginJsonSig = mSig;
    else packageJsonSig = mSig;

    if (!res.ok) {
      // Corrupt, unreadable, oversize, or unsafe plugin.json must fail-closed instead of falling back to package.json
      if (i === 0) return null;
      continue;
    }
    if (!res.exists) continue;
    const parsed = res.data;
    if (!isPlainObject(parsed)) {
      if (i === 0) return null;
      continue;
    }

    const rawId = typeof parsed.id === 'string' ? parsed.id.trim().toLowerCase() : '';
    const rawName = typeof parsed.name === 'string' ? parsed.name.trim().toLowerCase() : '';
    if ((rawId && !VALID_NOV_PLUGIN_NAMES.has(rawId)) || (rawName && !VALID_NOV_PLUGIN_NAMES.has(rawName))) {
      // Explicitly belongs to another plugin (e.g., agy-sag)
      return null;
    }
    if (VALID_NOV_PLUGIN_NAMES.has(rawId) || VALID_NOV_PLUGIN_NAMES.has(rawName)) {
      verifiedNovManifest = true;
    } else if (!verifiedNovManifest) {
      if (i === 0) return null;
      continue;
    }

    if (typeof parsed.version === 'string' && parsed.version.trim()) {
      version = parsed.version.trim();
      if (verifiedNovManifest) break;
    }
  }

  if (!verifiedNovManifest) return null;
  if (!readPkgJson) {
    const pkgProbe = probeLstat(path.join(dir, 'package.json'));
    packageJsonSig = pkgProbe.exists ? fmtSig(pkgProbe.stat) : (pkgProbe.code === 'ENOENT' ? 'missing' : 'unsafe');
  }
  const pluginSignature = `${fmtSig(dirCheck.stat, true)},${pluginJsonSig},${packageJsonSig}`;
  return {
    installed: true,
    version,
    pluginDir: dir,
    pluginSignature,
  };
}

export function isOwnedNovPluginDataPath(
  candidateDir,
  homeDir,
  platform = process.platform,
  { minNovKeys = 2 } = {}
) {
  if (!candidateDir) return false;
  if (findSymlinkViolation(candidateDir, homeDir)) return false;
  const baseName = path.basename(candidateDir).toLowerCase();
  if (baseName === 'agy-sag' || baseName === 'agy-session-guard') return false;

  // Reject any directory containing an explicit non-NOV plugin manifest
  const dirCheck = checkDirIsRealSafe(candidateDir, homeDir);
  if (dirCheck.exists && !dirCheck.safe) return false;
  if (dirCheck.exists && dirCheck.safe) {
    for (const mf of ['plugin.json', 'package.json']) {
      const mfRes = readSafeJsonFile(path.join(candidateDir, mf), {
        maxBytes: 64 * 1024,
        baseDir: candidateDir,
        homeDir,
        rejectForbiddenKeys: true,
      });
      if (mfRes.ok && mfRes.exists && isPlainObject(mfRes.data)) {
        const rawId = String(mfRes.data.id || mfRes.data.name || '').trim().toLowerCase();
        if (rawId && !VALID_NOV_PLUGIN_NAMES.has(rawId)) return false;
      }
    }
  }

  // Always enforce feed-snapshot.json integrity (security, unreadable/EACCES, oversize, bad_json)
  // before trusting either config.json or canonical directory basename
  let preloadedFeedRes = null;
  if (dirCheck.exists && dirCheck.safe) {
    preloadedFeedRes = readSafeJsonFile(path.join(candidateDir, 'feed-snapshot.json'), {
      maxBytes: 64 * 1024,
      baseDir: candidateDir,
      homeDir,
      rejectForbiddenKeys: true,
    });
    if (preloadedFeedRes.status !== 'missing' && (!preloadedFeedRes.ok || !isPlainObject(preloadedFeedRes.data))) {
      return false;
    }
  }

  const cfgRes = readSafeJsonFile(path.join(candidateDir, 'config.json'), {
    maxBytes: 64 * 1024,
    baseDir: candidateDir,
    homeDir,
    rejectForbiddenKeys: true,
  });
  const hasAnyConfig = cfgRes.exists || cfgRes.status !== 'missing';
  if (hasAnyConfig) {
    if (!cfgRes.ok || !cfgRes.exists || !isPlainObject(cfgRes.data)) return false;
    const c = cfgRes.data;
    if (
      typeof c.hostI18nLocale === 'string' ||
      typeof c.themePreset === 'string' ||
      isPlainObject(c.promptLibrary) ||
      typeof c.compactThresholdPct === 'number'
    ) {
      return false;
    }
    if (isPlainObject(c.modules)) {
      let novKeys = 0;
      for (const k of Object.keys(c.modules)) {
        if (NOV_MARKER_MODULES.has(k) && typeof c.modules[k] === 'boolean') {
          novKeys += 1;
        }
      }
      if (novKeys >= minNovKeys && (typeof c.schemaVersion === 'number' || typeof c.preset === 'string' || typeof c.startupView === 'string')) {
        return true;
      }
    }
    // Any existing or unsafe non-NOV config.json overrides canonical directory name
    return false;
  }

  if (!dirCheck.safe) return false;
  if (!dirCheck.exists) return baseName === 'agy-nov';

  const feedRes = preloadedFeedRes;
  if (feedRes && feedRes.ok && feedRes.exists && isPlainObject(feedRes.data)) {
    const f = feedRes.data;
    const s = isPlainObject(f.summary) ? f.summary : f;
    if (
      isPlainObject(s.guard) ||
      isPlainObject(s.radar) ||
      isPlainObject(s.spec) ||
      isPlainObject(s.verify) ||
      isPlainObject(s.xray) ||
      String(f.generator || '').toLowerCase() === 'agy-nov'
    ) {
      return true;
    }
  }

  for (const modName of ['guard', 'spec', 'verify', 'radar', 'xray']) {
    const modCheck = checkDirIsRealSafe(path.join(candidateDir, 'modules', modName), homeDir);
    if (modCheck.safe && modCheck.exists) return true;
  }

  if (baseName === 'agy-nov' && !hasAnyConfig) {
    return true;
  }
  return false;
}

export function statRealConfigFile(dataDir, homeDir) {
  if (!dataDir || findSymlinkViolation(dataDir, homeDir)) return null;
  const dirCheck = checkDirIsRealSafe(dataDir, homeDir);
  if (!dirCheck.safe || !dirCheck.exists) return null;

  const cfgPath = path.join(dataDir, 'config.json');
  const fileProbe = probeLstat(cfgPath);
  if (!fileProbe.exists || fileProbe.stat.isSymbolicLink() || !fileProbe.stat.isFile()) return null;

  const realCfg = safeRealpath(cfgPath);
  if (!realCfg || !isPathWithinBase(realCfg, dirCheck.realDir)) return null;

  return { stat: fileProbe.stat, configPath: cfgPath, realCfg };
}

function buildOfficialNovDataCandidates({ homeDir, env, platform }) {
  const canonicalList = resolveOfficialPluginDataCandidates({
    pluginSlug: 'agy-nov',
    homeDir,
    env,
    platform,
  });
  const expanded = [];
  const seen = new Set();
  for (const cand of canonicalList) {
    const norm = normalizePathForCompare(cand, platform);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    expanded.push(cand);
  }
  for (const cand of canonicalList) {
    const alias = path.join(path.dirname(cand), 'agy-NOV');
    const norm = normalizePathForCompare(alias, platform);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    expanded.push(alias);
  }
  return expanded;
}

/**
 * Resolves agy-NOV plugin installation path and active data directory strictly read-only.
 * Priority matches agy-NOV DUAL-STAR-CONTRACT:
 *   1) explicitDataDir
 *   2) env.AGY_NOV_DATA_DIR
 *   3) verified env.PLUGIN_DATA (never hijacked by agy-Sag's own PLUGIN_DATA)
 *   4) first safe existing official plugin_data/agy-nov directory (never derived if absent)
 *   5) fallback ~/.agy-nov-data
 */
export function resolveNovPaths({
  homeDir = os.homedir(),
  env = process.env,
  platform = process.platform,
  explicitDataDir = null,
} = {}) {
  const resolvedHome = path.resolve(String(homeDir || os.homedir()));

  // 1. Detect installed agy-NOV plugin directory (blocking symlink escapes & non-NOV manifests)
  const pluginCandidates = [];
  const envNovDir = sanitizePathCandidate(env?.AGY_NOV_DIR, resolvedHome);
  if (envNovDir) {
    pluginCandidates.push({ dir: envNovDir, requiredParentDir: null });
  }
  for (const root of resolvePluginRootCandidates({ homeDir: resolvedHome, env, platform })) {
    pluginCandidates.push({ dir: path.join(root, 'agy-nov'), requiredParentDir: root });
    pluginCandidates.push({ dir: path.join(root, 'agy-NOV'), requiredParentDir: root });
  }

  let pluginInfo = null;
  for (const item of pluginCandidates) {
    const res = inspectPluginDirSafe(item.dir, resolvedHome, item.requiredParentDir, platform);
    if (res) {
      pluginInfo = res;
      break;
    }
  }

  const installed = Boolean(pluginInfo?.installed);
  const version = pluginInfo?.version ?? null;
  const pluginDir = pluginInfo?.pluginDir ?? null;
  const pluginSignature = pluginInfo?.pluginSignature ?? null;

  // 2. Resolve active dataDir strictly matching NOV priority
  let dataDir = null;
  let source = 'fallback';

  const cleanExplicit = sanitizePathCandidate(explicitDataDir, resolvedHome);
  const cleanEnvDataDir = sanitizePathCandidate(env?.AGY_NOV_DATA_DIR, resolvedHome);
  const cleanPluginData = sanitizePathCandidate(env?.PLUGIN_DATA, resolvedHome);

  const rejectedNormSet = new Set();
  const rejectedDevInoSet = new Set();
  const rejectedEntries = [];

  const probeRejectedEntry = (entry) => {
    const queue = [entry.raw];
    const seenLocal = new Set();
    let gotCanonicalPath = false;
    let gotDevIno = false;
    let sawMissing = false;
    let sawErrorOrSymlink = false;

    while (queue.length > 0 && seenLocal.size < 8) {
      const cur = path.resolve(queue.shift());
      const curNorm = normalizePathForCompare(cur, platform);
      if (curNorm) rejectedNormSet.add(curNorm);
      if (seenLocal.has(curNorm)) continue;
      seenLocal.add(curNorm);

      const rp = safeRealpath(cur);
      const lp = probeLstat(cur);
      if (rp) {
        const rpNorm = normalizePathForCompare(rp, platform);
        if (rpNorm) rejectedNormSet.add(rpNorm);
        if (lp.exists && !lp.stat.isSymbolicLink()) {
          gotCanonicalPath = true;
        }
        if (rpNorm && !seenLocal.has(rpNorm)) {
          queue.push(rp);
        }
      }

      if (!lp.exists) {
        if (lp.code === 'ENOENT' || lp.code === 'ENOTDIR') {
          if (cur === entry.raw) sawMissing = true;
        } else {
          sawErrorOrSymlink = true;
        }
      } else if (lp.stat.isSymbolicLink()) {
        sawErrorOrSymlink = true;
        try {
          const rawLink = fs.readlinkSync(cur);
          if (rawLink) {
            const resolvedTarget = path.resolve(path.dirname(cur), rawLink);
            const targetNorm = normalizePathForCompare(resolvedTarget, platform);
            if (targetNorm) rejectedNormSet.add(targetNorm);
            if (!seenLocal.has(targetNorm)) queue.push(resolvedTarget);
          }
        } catch {
          // readlink failed (e.g. EBUSY/EACCES): keep unconfirmed unless target resolved below
        }
      }

      try {
        const st = fs.statSync(cur);
        if (typeof st.ino === 'number') {
          rejectedDevInoSet.add(`${st.dev || 0}:${st.ino}`);
          gotDevIno = true;
        }
      } catch (statErr) {
        if (statErr?.code === 'ENOENT' || statErr?.code === 'ENOTDIR') {
          if (cur === entry.raw) sawMissing = true;
        } else {
          sawErrorOrSymlink = true;
        }
      }
    }

    // Also try readlink directly if lstat failed with transient EBUSY/EACCES on symlink itself
    if (!gotDevIno && !gotCanonicalPath && !sawMissing) {
      try {
        const directLink = fs.readlinkSync(entry.raw);
        if (directLink) {
          const target = path.resolve(path.dirname(entry.raw), directLink);
          const tNorm = normalizePathForCompare(target, platform);
          if (tNorm) rejectedNormSet.add(tNorm);
          const trp = safeRealpath(target);
          if (trp) {
            const trpNorm = normalizePathForCompare(trp, platform);
            if (trpNorm) rejectedNormSet.add(trpNorm);
            gotCanonicalPath = true;
          }
          try {
            const tst = fs.statSync(target);
            if (typeof tst.ino === 'number') {
              rejectedDevInoSet.add(`${tst.dev || 0}:${tst.ino}`);
              gotDevIno = true;
            }
          } catch {}
        }
      } catch {}
    }

    // Confirmed identity only when absent on disk (`ENOENT`/`ENOTDIR` without symlink ambiguity)
    // OR we obtained reliable `(dev, ino)` / resolved real target. Otherwise identity stays unconfirmed.
    entry.unconfirmed = !(sawMissing && !sawErrorOrSymlink) && !gotDevIno && !gotCanonicalPath;
  };

  const recordRejectedPath = (rawTarget) => {
    const entry = { raw: path.resolve(rawTarget), unconfirmed: true };
    rejectedEntries.push(entry);
    probeRejectedEntry(entry);
  };

  const isCandidateRejected = (candPath, checkResult) => {
    if (rejectedEntries.some((e) => e.unconfirmed)) return true;
    const candNorm = normalizePathForCompare(checkResult?.realDir || candPath, platform);
    const candUnresolvedNorm = normalizePathForCompare(path.resolve(candPath), platform);
    const candDevIno =
      checkResult?.stat && typeof checkResult.stat.ino === 'number'
        ? `${checkResult.stat.dev || 0}:${checkResult.stat.ino}`
        : null;
    return (
      rejectedNormSet.has(candNorm) ||
      rejectedNormSet.has(candUnresolvedNorm) ||
      Boolean(candDevIno && rejectedDevInoSet.has(candDevIno))
    );
  };

  if (cleanExplicit) {
    dataDir = cleanExplicit;
    source = 'explicit';
  } else if (cleanEnvDataDir) {
    dataDir = cleanEnvDataDir;
    source = 'env';
  } else if (cleanPluginData) {
    if (isOwnedNovPluginDataPath(cleanPluginData, resolvedHome, platform)) {
      dataDir = cleanPluginData;
      source = 'plugin-data-env';
    } else {
      recordRejectedPath(cleanPluginData);
    }
  }
  if (!dataDir) {
    // Re-evaluate rejected PLUGIN_DATA paths on entry (in case transient realpath/stat errors cleared before scanning official/legacy dirs)
    for (const entry of rejectedEntries) {
      probeRejectedEntry(entry);
    }
    const officialCandidates = buildOfficialNovDataCandidates({ homeDir: resolvedHome, env, platform });
    for (const cand of officialCandidates) {
      const check = checkDirIsRealSafe(cand, resolvedHome);
      if (!check.safe || !check.exists) continue;
      if (isCandidateRejected(cand, check)) continue;
      if (!isOwnedNovPluginDataPath(cand, resolvedHome, platform, { minNovKeys: 1 })) continue;
      dataDir = cand;
      source = 'official-plugin-data';
      break;
    }
    if (!dataDir) {
      const legacyDir = path.join(resolvedHome, '.agy-nov-data');
      const legacyCheck = checkDirIsRealSafe(legacyDir, resolvedHome);
      const legacyNorm = normalizePathForCompare(legacyCheck.realDir || legacyDir, platform);
      const legacyUnresolvedNorm = normalizePathForCompare(path.resolve(legacyDir), platform);
      const legacyDirectlyListed =
        rejectedNormSet.has(legacyNorm) || rejectedNormSet.has(legacyUnresolvedNorm);
      const legacyConfirmedMissing = Boolean(legacyCheck.safe && !legacyCheck.exists);
      const legacyRejected =
        legacyDirectlyListed ||
        !legacyCheck.safe ||
        (!legacyConfirmedMissing && isCandidateRejected(legacyDir, legacyCheck));
      if (legacyRejected) {
        dataDir = null;
        source = 'rejected';
      } else {
        dataDir = legacyDir;
        source = legacyCheck.safe && legacyCheck.exists ? 'legacy-data' : 'fallback';
      }
    }
  }

  return {
    installed,
    version,
    pluginDir,
    pluginSignature,
    dataDir,
    configPath: dataDir ? path.join(dataDir, 'config.json') : null,
    source,
  };
}

function clampNonFutureMs(tsMs, nowMs) {
  const num = Number(tsMs);
  if (!Number.isFinite(num) || num <= 0) return 0;
  if (num > nowMs + FUTURE_TS_SKEW_MS) return 0;
  return num;
}

function measureDirActivityTimestamp(dirPath, homeDir, nowMs = Date.now()) {
  let latestMs = 0;
  const snapRes = readSafeJsonFile(path.join(dirPath, 'feed-snapshot.json'), {
    maxBytes: 64 * 1024,
    baseDir: dirPath,
    homeDir,
    rejectForbiddenKeys: true,
  });
  if (snapRes.ok && snapRes.exists) {
    const snapMtime = clampNonFutureMs(snapRes.stat?.mtimeMs, nowMs);
    if (snapMtime > latestMs) latestMs = snapMtime;
    const rawGen = snapRes.data?.generatedAt;
    if (typeof rawGen === 'string' && rawGen.trim()) {
      const parsed = clampNonFutureMs(Date.parse(rawGen), nowMs);
      if (parsed > latestMs) latestMs = parsed;
    }
  }
  const cfgProbed = statRealConfigFile(dirPath, homeDir);
  if (cfgProbed) {
    const cfgMtime = clampNonFutureMs(cfgProbed.stat.mtimeMs, nowMs);
    if (cfgMtime > latestMs) latestMs = cfgMtime;
  }
  const realDir = safeRealpath(dirPath);
  for (const rel of [
    ['modules', 'spec', 'state.json'],
    ['spec', 'state.json'],
    ['modules', 'guard', 'audit.json'],
    ['guard', 'audit.json'],
  ]) {
    const full = path.join(dirPath, ...rel);
    if (findSymlinkViolation(full, dirPath)) continue;
    const probed = probeLstat(full);
    if (!probed.exists || probed.stat.isSymbolicLink() || !probed.stat.isFile()) continue;
    if (realDir) {
      const realSub = safeRealpath(full);
      if (!realSub || !isPathWithinBase(realSub, realDir)) continue;
    }
    const subMtime = clampNonFutureMs(probed.stat.mtimeMs, nowMs);
    if (subMtime > latestMs) latestMs = subMtime;
  }
  return latestMs;
}

/**
 * Read-only enumeration of all safe existing historical NOV data directories sorted by
 * valid latest snapshot/config timestamp descending (ties broken by canonical priority).
 * Never mutates the active write target chosen by `resolveNovPaths()`.
 */
export function discoverHistoricalNovDataDirs({
  homeDir = os.homedir(),
  env = process.env,
  platform = process.platform,
  nowMs = Date.now(),
} = {}) {
  const resolvedHome = path.resolve(String(homeDir || os.homedir()));
  const candidates = [
    ...buildOfficialNovDataCandidates({ homeDir: resolvedHome, env, platform }),
    path.join(resolvedHome, '.agy-nov-data'),
  ];
  const entries = [];
  const seenReal = new Set();
  for (let i = 0; i < candidates.length; i += 1) {
    const cand = candidates[i];
    const check = checkDirIsRealSafe(cand, resolvedHome);
    if (!check.safe || !check.exists || !check.realDir) continue;
    const realNorm = normalizePathForCompare(check.realDir, platform);
    if (seenReal.has(realNorm)) continue;
    seenReal.add(realNorm);
    const activityMs = measureDirActivityTimestamp(cand, resolvedHome, nowMs);
    entries.push({
      dataDir: cand,
      realDir: check.realDir,
      activityMs,
      priorityRank: i,
    });
  }
  entries.sort((a, b) => {
    if (b.activityMs !== a.activityMs) return b.activityMs - a.activityMs;
    return a.priorityRank - b.priorityRank;
  });
  return entries;
}
