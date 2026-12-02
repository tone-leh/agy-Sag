/**
 * Symlink-safe filesystem staging, ownership checks, and unmanaged entry preservation
 * for local Antigravity plugin installation.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  canonicalRealpathSync,
  copyFileSafeAtomic,
  isPathWithinBase,
} from '../platform-utils.mjs';

export const INSTALL_MANIFEST_FILE = '.agy-sag-install-manifest.json';

export function safeLstat(targetPath) {
  try {
    return fs.lstatSync(targetPath);
  } catch (err) {
    if (err?.code === 'ENOENT' || err?.code === 'ENOTDIR') return null;
    throw err;
  }
}

export function assertNotSymlinkIfExists(targetPath) {
  const st = safeLstat(targetPath);
  if (st && st.isSymbolicLink()) {
    throw new Error(`Security violation: refusing symlink target ${targetPath}`);
  }
  return st;
}

export function readInstallManifestSet(resolvedTargetDir, realExisting) {
  const mfPath = path.join(resolvedTargetDir, INSTALL_MANIFEST_FILE);
  const st = safeLstat(mfPath);
  if (!st || st.isSymbolicLink() || !st.isFile() || st.size > 1024 * 1024) return null;
  const realMf = canonicalRealpathSync(mfPath);
  if (!realMf || !isPathWithinBase(realMf, realExisting)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(realMf, 'utf8'));
    if (!parsed || !Array.isArray(parsed.files)) return null;
    const out = new Set();
    for (const raw of parsed.files) {
      if (typeof raw !== 'string') continue;
      const clean = raw.replace(/\\/g, '/').replace(/^\/+/, '');
      if (!clean || clean === '.' || clean === '..' || clean.split('/').includes('..')) continue;
      out.add(clean);
    }
    return out;
  } catch {
    return null;
  }
}

export function isOwnedAgySagDir(resolvedTargetDir, realExisting) {
  const entries = fs.readdirSync(resolvedTargetDir);
  if (entries.length === 0) return true;
  for (const name of ['plugin.json', 'package.json']) {
    const manifestPath = path.join(resolvedTargetDir, name);
    const st = safeLstat(manifestPath);
    if (!st || st.isSymbolicLink() || !st.isFile()) continue;
    const realManifest = canonicalRealpathSync(manifestPath);
    if (!realManifest || !isPathWithinBase(realManifest, realExisting)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(realManifest, 'utf8'));
      const idOrName = String(parsed?.id || parsed?.name || '').trim().toLowerCase();
      if (idOrName === 'agy-sag' || idOrName === 'agy-session-guard') return true;
    } catch {}
  }
  return false;
}

export function collectUnmanagedEntries(resolvedTargetDir, realExisting, plannedRelSet, obsoleteManagedSet, plannedParentDirs, curRel = '', out = []) {
  const curDir = curRel ? path.join(resolvedTargetDir, curRel) : resolvedTargetDir;
  const entries = fs.readdirSync(curDir, { withFileTypes: true });
  for (const ent of entries) {
    const relPosix = curRel ? `${curRel}/${ent.name}` : ent.name;
    const fullPath = path.join(curDir, ent.name);
    if (!curRel && ent.name === INSTALL_MANIFEST_FILE) continue;
    const st = assertNotSymlinkIfExists(fullPath);
    if (!st) continue;
    if (st.isDirectory()) {
      if (plannedRelSet.has(relPosix)) {
        throw new Error(`Upgrade conflict: planned file "${relPosix}" is blocked by existing directory at ${fullPath}`);
      }
      const realSub = canonicalRealpathSync(fullPath);
      if (!isPathWithinBase(realSub, realExisting)) {
        throw new Error(`Security violation: unmanaged subtree escapes targetDir (${fullPath})`);
      }
      const subEnts = fs.readdirSync(fullPath);
      if (subEnts.length === 0) {
        if (!plannedParentDirs.has(relPosix)) {
          out.push({ kind: 'dir', rel: relPosix, src: fullPath });
        }
      } else {
        collectUnmanagedEntries(resolvedTargetDir, realExisting, plannedRelSet, obsoleteManagedSet, plannedParentDirs, relPosix, out);
      }
    } else if (st.isFile()) {
      if (plannedRelSet.has(relPosix) || obsoleteManagedSet.has(relPosix)) continue;
      const realFile = canonicalRealpathSync(fullPath);
      if (!isPathWithinBase(realFile, realExisting)) {
        throw new Error(`Security violation: unmanaged file escapes targetDir (${fullPath})`);
      }
      out.push({ kind: 'file', rel: relPosix, src: fullPath });
    }
  }
  return out;
}

export function assertSafeInstallDestination(rootDir, destFilePath) {
  const resolvedDest = path.resolve(destFilePath);
  if (!isPathWithinBase(resolvedDest, rootDir)) {
    throw new Error(`Security violation: destination escapes targetDir (${resolvedDest})`);
  }
  const relFile = path.relative(rootDir, resolvedDest);
  const parts = relFile.split(path.sep).filter((seg) => seg && seg !== '.');
  let cur = rootDir;
  for (let i = 0; i < parts.length; i += 1) {
    cur = path.join(cur, parts[i]);
    const st = assertNotSymlinkIfExists(cur);
    if (!st) break;
    const isLast = i === parts.length - 1;
    if (!isLast && !st.isDirectory()) {
      throw new Error(`Security violation: expected directory at ${cur}`);
    }
    if (isLast && st.isDirectory()) {
      throw new Error(`Security violation: refusing to overwrite directory with file at ${resolvedDest}`);
    }
  }
}

export function copyTreeIntoStaging(planned, stagingRoot, realStagingRoot) {
  for (const item of planned) {
    const stageDest = path.join(stagingRoot, item.rel);
    assertSafeInstallDestination(stagingRoot, stageDest);
    fs.mkdirSync(path.dirname(stageDest), { recursive: true });
    const realParent = canonicalRealpathSync(path.dirname(stageDest));
    if (!isPathWithinBase(realParent, realStagingRoot)) {
      throw new Error(`Security violation: staging destination escapes staging root (${stageDest})`);
    }
    const relPosix = String(item.rel || '').replace(/\\/g, '/');
    let mode = 0o644;
    if (relPosix === 'cli/sag-cli.mjs' || relPosix.endsWith('.sh')) {
      mode = 0o755;
    } else {
      try {
        const st = fs.lstatSync(item.src);
        if (st && (st.mode & 0o111) !== 0) mode = 0o755;
      } catch {}
    }
    copyFileSafeAtomic(item.src, stageDest, realStagingRoot, { mode });
  }
}

export function assertNoRepoTargetOverlap(resolvedTargetDir, realRepoRoot) {
  let realTargetCheck = resolvedTargetDir;
  try {
    if (fs.existsSync(resolvedTargetDir)) {
      realTargetCheck = canonicalRealpathSync(resolvedTargetDir);
    } else {
      const parentReal = canonicalRealpathSync(path.dirname(resolvedTargetDir));
      realTargetCheck = path.join(parentReal, path.basename(resolvedTargetDir));
    }
  } catch {}
  if (isPathWithinBase(realTargetCheck, realRepoRoot) || isPathWithinBase(realRepoRoot, realTargetCheck)) {
    throw new Error(`Refusing overlapping repoRoot and targetDir (${resolvedTargetDir})`);
  }
}
