#!/usr/bin/env node
/**
 * agy-Sag — Native Antigravity Plugin Installer (Zero runtime deps)
 *
 * Installs the runtime plugin bundle (plugin.json + sidecars/daemon + packages/core + cli + assets)
 * into ~/.gemini/config/plugins/agy-sag/ so Antigravity manages the Zero-ASAR watch sidecar
 * alongside Obsidian Prism & agy-NOV with zero app.asar modification.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertNoSymlinkAncestors,
  canonicalRealpathSync,
  copyFileSafeAtomic,
  expandTildePath,
  isCliEntry,
  isPathWithinBase,
} from './platform-utils.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

export const PLUGIN_ROOT_FILES = ['plugin.json', 'package.json', 'README.md', 'README.zh-CN.md', 'AGENTS.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md'];
export const PLUGIN_SUBDIRS = ['assets', 'packages/core', 'cli', 'sidecars/daemon'];
export const REQUIRED_INSTALL_FILES = [
  'plugin.json',
  'package.json',
  'sidecars/daemon/sidecar.json',
  'sidecars/daemon/main.mjs',
  'cli/sag-cli.mjs',
  'packages/core/index.js',
];
const INSTALL_MANIFEST_FILE = '.agy-sag-install-manifest.json';

function safeLstat(targetPath) {
  try {
    return fs.lstatSync(targetPath);
  } catch (err) {
    if (err?.code === 'ENOENT' || err?.code === 'ENOTDIR') return null;
    throw err;
  }
}

export function parseInstallArgs(argv, homeDir = os.homedir()) {
  const opts = {
    targetDir: path.join(homeDir, '.gemini', 'config', 'plugins', 'agy-sag'),
    dryRun: false,
  };
  for (const a of argv || []) {
    if (a === '--dry-run') opts.dryRun = true;
    else if (a.startsWith('--dir=')) {
      const p = a.slice('--dir='.length).trim();
      if (!p) throw new Error(`Invalid --dir value: ${a}`);
      opts.targetDir = path.resolve(expandTildePath(p, homeDir));
    }
  }
  return opts;
}

function assertNotSymlinkIfExists(targetPath) {
  const st = safeLstat(targetPath);
  if (st && st.isSymbolicLink()) {
    throw new Error(`Security violation: refusing symlink target ${targetPath}`);
  }
  return st;
}

function readInstallManifestSet(resolvedTargetDir, realExisting) {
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

function isOwnedAgySagDir(resolvedTargetDir, realExisting) {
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
    } catch {
      // Malformed manifest fails ownership verification unless the sibling manifest proves ownership
    }
  }
  return false;
}

function collectUnmanagedEntries(resolvedTargetDir, realExisting, plannedRelSet, obsoleteManagedSet, plannedParentDirs, curRel = '', out = []) {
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

function assertSafeInstallDestination(rootDir, destFilePath) {
  const resolvedDest = path.resolve(destFilePath);
  if (!isPathWithinBase(resolvedDest, rootDir)) {
    throw new Error(`Security violation: destination escapes targetDir (${resolvedDest})`);
  }
  // Check every existing intermediate directory segment from rootDir down to target file against symlinks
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

function copyTreeIntoStaging(planned, stagingRoot, realStagingRoot) {
  for (const item of planned) {
    const stageDest = path.join(stagingRoot, item.rel);
    assertSafeInstallDestination(stagingRoot, stageDest);
    fs.mkdirSync(path.dirname(stageDest), { recursive: true });
    const realParent = canonicalRealpathSync(path.dirname(stageDest));
    if (!isPathWithinBase(realParent, realStagingRoot)) {
      throw new Error(`Security violation: staging destination escapes staging root (${stageDest})`);
    }
    copyFileSafeAtomic(item.src, stageDest, realStagingRoot);
  }
}

export function installLocalPlugin({ repoRoot = REPO_ROOT, targetDir, dryRun = false, _ops = null } = {}) {
  if (!targetDir) throw new Error('targetDir is required');
  const resolvedRepoRoot = path.resolve(expandTildePath(String(repoRoot)));
  const resolvedTargetDir = path.resolve(expandTildePath(String(targetDir)));
  const renameSyncFn = typeof _ops?.renameSync === 'function' ? _ops.renameSync : fs.renameSync;

  assertNoSymlinkAncestors(resolvedRepoRoot);
  assertNoSymlinkAncestors(resolvedTargetDir);
  const realRepoRoot = canonicalRealpathSync(resolvedRepoRoot);

  const planned = [];

  for (const rel of PLUGIN_ROOT_FILES) {
    const src = path.join(resolvedRepoRoot, rel);
    const srcStat = assertNotSymlinkIfExists(src);
    if (srcStat && srcStat.isFile()) {
      const realSrc = canonicalRealpathSync(src);
      if (!realSrc || !isPathWithinBase(realSrc, realRepoRoot)) {
        throw new Error(`Security violation: source file escapes repoRoot (${src})`);
      }
      planned.push({ rel, src, dst: path.join(resolvedTargetDir, rel) });
    }
  }

  const walk = (sub) => {
    const segs = String(sub).split(/[\\/]+/).filter(Boolean);
    let cur = resolvedRepoRoot;
    for (const seg of segs) {
      cur = path.join(cur, seg);
      const stSeg = assertNotSymlinkIfExists(cur);
      if (!stSeg) return;
      const realSeg = canonicalRealpathSync(cur);
      if (!realSeg || !isPathWithinBase(realSeg, realRepoRoot)) {
        throw new Error(`Security violation: source subtree escapes repoRoot (${cur})`);
      }
    }
    const sDir = path.join(resolvedRepoRoot, sub);
    const dirStat = assertNotSymlinkIfExists(sDir);
    if (!dirStat || !dirStat.isDirectory()) return;
    for (const ent of fs.readdirSync(sDir, { withFileTypes: true })) {
      if (ent.name === '.DS_Store' || ent.name === '__pycache__' || ent.isSymbolicLink()) continue;
      const rel = path.join(sub, ent.name);
      const src = path.join(resolvedRepoRoot, rel);
      const st = assertNotSymlinkIfExists(src);
      if (!st) continue;
      const realSrc = canonicalRealpathSync(src);
      if (!realSrc || !isPathWithinBase(realSrc, realRepoRoot)) {
        throw new Error(`Security violation: source entry escapes repoRoot (${src})`);
      }
      if (st.isDirectory()) walk(rel);
      else if (st.isFile()) planned.push({ rel, src, dst: path.join(resolvedTargetDir, rel) });
    }
  };
  for (const sub of PLUGIN_SUBDIRS) walk(sub);

  for (const reqRel of REQUIRED_INSTALL_FILES) {
    if (!planned.some((p) => p.rel.replace(/\\/g, '/') === reqRel)) {
      throw new Error(`Incomplete source bundle: required file missing (${reqRel})`);
    }
  }

  let preservedFiles = 0;

  if (!dryRun) {
    const parentDir = path.dirname(resolvedTargetDir);
    const baseName = path.basename(resolvedTargetDir);
    fs.mkdirSync(parentDir, { recursive: true });
    assertNoSymlinkAncestors(parentDir);
    const preParentReal = canonicalRealpathSync(parentDir);

    // Interrupt recovery: if an earlier install left targetDir missing with an orphaned .bak.*, restore it first
    if (!safeLstat(resolvedTargetDir)) {
      const bakPrefix = `.${baseName}.bak.`;
      const orphanedBaks = fs.readdirSync(parentDir).filter((n) => n.startsWith(bakPrefix));
      if (orphanedBaks.length === 1) {
        const bakPath = path.join(parentDir, orphanedBaks[0]);
        const bakStat = assertNotSymlinkIfExists(bakPath);
        if (bakStat && bakStat.isDirectory()) {
          const realBak = canonicalRealpathSync(bakPath);
          if (realBak && isOwnedAgySagDir(bakPath, realBak)) {
            renameSyncFn(bakPath, resolvedTargetDir);
          }
        }
      }
    }

    const preTargetStat = assertNotSymlinkIfExists(resolvedTargetDir);
    if (preTargetStat && !preTargetStat.isDirectory()) {
      throw new Error(`Security violation: targetDir exists and is not a directory (${resolvedTargetDir})`);
    }
    let unmanaged = [];
    if (preTargetStat) {
      assertNoSymlinkAncestors(resolvedTargetDir);
      const realExisting = canonicalRealpathSync(resolvedTargetDir);
      for (const item of planned) {
        assertSafeInstallDestination(resolvedTargetDir, item.dst);
        if (fs.existsSync(path.dirname(item.dst))) {
          const realParent = canonicalRealpathSync(path.dirname(item.dst));
          if (!isPathWithinBase(realParent, realExisting)) {
            throw new Error(`Security violation: destination directory escapes targetDir (${item.dst})`);
          }
        }
      }
      if (!isOwnedAgySagDir(resolvedTargetDir, realExisting)) {
        throw new Error(`Refusing to overwrite non-empty unmanaged directory without agy-sag manifest: ${resolvedTargetDir}`);
      }
      const plannedRelSet = new Set(planned.map((p) => p.rel.replace(/\\/g, '/')));
      const plannedParentDirs = new Set();
      for (const rel of plannedRelSet) {
        const segs = rel.split('/');
        for (let idx = 1; idx < segs.length; idx += 1) {
          plannedParentDirs.add(segs.slice(0, idx).join('/'));
        }
      }
      const prevManaged = readInstallManifestSet(resolvedTargetDir, realExisting);
      const obsoleteManagedSet = prevManaged
        ? new Set([...prevManaged].filter((rel) => !plannedRelSet.has(rel)))
        : new Set();
      unmanaged = collectUnmanagedEntries(
        resolvedTargetDir,
        realExisting,
        plannedRelSet,
        obsoleteManagedSet,
        plannedParentDirs
      );
    }

    const suffix = `${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}`;
    const stagingDir = path.join(parentDir, `.${baseName}.staging.${suffix}`);
    const backupDir = path.join(parentDir, `.${baseName}.bak.${suffix}`);
    let movedOldToBackup = false;

    try {
      fs.mkdirSync(stagingDir, { mode: 0o700 });
      const realStaging = canonicalRealpathSync(stagingDir);
      if (!realStaging || !isPathWithinBase(realStaging, preParentReal)) {
        throw new Error(`Security violation: staging directory escapes parentDir (${stagingDir})`);
      }
      copyTreeIntoStaging(planned, stagingDir, realStaging);
      for (const reqRel of REQUIRED_INSTALL_FILES) {
        const reqStage = path.join(stagingDir, reqRel);
        const stReq = assertNotSymlinkIfExists(reqStage);
        if (!stReq || !stReq.isFile() || stReq.size <= 0) {
          throw new Error(`Staging verification failed: missing or empty required file (${reqRel})`);
        }
      }
      for (const entry of unmanaged) {
        const stageDest = path.join(stagingDir, entry.rel);
        assertSafeInstallDestination(stagingDir, stageDest);
        if (entry.kind === 'dir') {
          fs.mkdirSync(stageDest, { recursive: true });
        } else {
          fs.mkdirSync(path.dirname(stageDest), { recursive: true });
          const realParent = canonicalRealpathSync(path.dirname(stageDest));
          if (!isPathWithinBase(realParent, realStaging)) {
            throw new Error(`Security violation: preserved destination escapes staging root (${stageDest})`);
          }
          copyFileSafeAtomic(entry.src, stageDest, realStaging);
          preservedFiles += 1;
        }
      }
      const manifestStagePath = path.join(stagingDir, INSTALL_MANIFEST_FILE);
      fs.writeFileSync(
        manifestStagePath,
        JSON.stringify({ schemaVersion: 1, files: planned.map((p) => p.rel.replace(/\\/g, '/')) }, null, 2) + '\n',
        { mode: 0o644 }
      );
      try {
        fs.chmodSync(stagingDir, 0o755);
      } catch {}

      assertNoSymlinkAncestors(parentDir);
      if (canonicalRealpathSync(parentDir) !== preParentReal) {
        throw new Error(`Security violation: parent directory identity changed before commit (${parentDir})`);
      }

      if (preTargetStat) {
        renameSyncFn(resolvedTargetDir, backupDir);
        movedOldToBackup = true;
      }
      renameSyncFn(stagingDir, resolvedTargetDir);
      if (movedOldToBackup) {
        fs.rmSync(backupDir, { recursive: true, force: true });
      }
    } catch (err) {
      if (movedOldToBackup && !safeLstat(resolvedTargetDir) && safeLstat(backupDir)) {
        try {
          renameSyncFn(backupDir, resolvedTargetDir);
        } catch {}
      }
      try {
        if (safeLstat(stagingDir)) fs.rmSync(stagingDir, { recursive: true, force: true });
      } catch {}
      throw err;
    }
  }

  return {
    ok: true,
    dryRun,
    targetDir: resolvedTargetDir,
    filesCopied: planned.length,
    preservedFiles,
    files: planned.map((p) => p.rel),
  };
}

export function runInstallPluginCli(argv = process.argv.slice(2)) {
  const opts = parseInstallArgs(argv);
  const res = installLocalPlugin(opts);
  console.log(
    `[agy-Sag:install] ${res.dryRun ? 'Dry-run' : 'Installed'} ${res.filesCopied} files -> ${res.targetDir}`
  );
  return res;
}

const isEntry = isCliEntry(import.meta.url);
if (isEntry) {
  try {
    runInstallPluginCli(process.argv.slice(2));
  } catch (err) {
    console.error('[agy-Sag:install]', err?.message || err);
    process.exitCode = 1;
  }
}
