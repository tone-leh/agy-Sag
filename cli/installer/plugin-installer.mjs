/**
 * Atomic Zero-ASAR Antigravity plugin installer with full verification of
 * shared, modular domain submodules, core browser files, and extended i18n packs.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CORE_FILES, EXT_PACK_LOCALES } from '../bundle.mjs';
import {
  assertNoSymlinkAncestors,
  canonicalRealpathSync,
  copyFileSafeAtomic,
  expandTildePath,
  isPathWithinBase,
} from '../platform-utils.mjs';
import { resolveRepoRoot } from '../shared/paths.mjs';
import {
  INSTALL_MANIFEST_FILE,
  assertNoRepoTargetOverlap,
  assertNotSymlinkIfExists,
  assertSafeInstallDestination,
  collectUnmanagedEntries,
  copyTreeIntoStaging,
  isOwnedAgySagDir,
  readInstallManifestSet,
  safeLstat,
} from './staging-ops.mjs';

const REPO_ROOT = resolveRepoRoot(import.meta.url);

export const PLUGIN_ROOT_FILES = ['plugin.json', 'package.json', 'README.md', 'README.zh-CN.md', 'AGENTS.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md'];
export const PLUGIN_SUBDIRS = ['assets', 'packages/core', 'cli', 'sidecars/daemon'];

export const REQUIRED_INSTALL_FILES = [
  'plugin.json',
  'package.json',
  'sidecars/daemon/sidecar.json',
  'sidecars/daemon/main.mjs',
  // Facade CLI modules
  'cli/sag-cli.mjs',
  'cli/platform-utils.mjs',
  'cli/bundle.mjs',
  'cli/cdp-attach.mjs',
  'cli/doctor.mjs',
  'cli/install-plugin.mjs',
  'cli/launcher.mjs',
  'cli/nov-bridge.mjs',
  'cli/storage-doctor.mjs',
  'cli/translator-service.mjs',
  'cli/watch-daemon.mjs',
  // Shared infrastructure modules
  'cli/shared/errors.mjs',
  'cli/shared/paths.mjs',
  'cli/shared/protocol.mjs',
  'cli/shared/bounded-io.mjs',
  'cli/shared/file-lock.mjs',
  'cli/shared/transport.mjs',
  // Domain submodules
  'cli/nov/catalog.mjs',
  'cli/nov/discovery.mjs',
  'cli/nov/feed-reader.mjs',
  'cli/nov/config-store.mjs',
  'cli/nov/bridge-dispatcher.mjs',
  'cli/cdp/config-migration.mjs',
  'cli/cdp/port-discovery.mjs',
  'cli/cdp/target-filter.mjs',
  'cli/cdp/eval-client.mjs',
  'cli/cdp/doctor-probes.mjs',
  'cli/watch/quota-summary.mjs',
  'cli/watch/prism-detector.mjs',
  'cli/watch/host-bridge-session.mjs',
  'cli/watch/daemon-core.mjs',
  'cli/bundle/js-lexer.mjs',
  'cli/bundle/lz-ascii.mjs',
  'cli/bundle/minify-locals.mjs',
  'cli/bundle/pack-hoist.mjs',
  'cli/bundle/injector.mjs',
  'cli/launch/args-and-spec.mjs',
  'cli/launch/process-probe.mjs',
  'cli/launch/circuit-state.mjs',
  'cli/launch/keepalive.mjs',
  'cli/launch/prism-migration.mjs',
  'cli/translation/constants.mjs',
  'cli/translation/secrets-store.mjs',
  'cli/translation/proxy-ssrf.mjs',
  'cli/translation/providers.mjs',
  'cli/translation/service.mjs',
  'cli/storage/redaction.mjs',
  'cli/storage/audit.mjs',
  'cli/storage/export-search.mjs',
  'cli/storage/telemetry-backup.mjs',
  'cli/installer/staging-ops.mjs',
  'cli/installer/plugin-installer.mjs',
  'cli/installer/release-gates.mjs',
  // Core CJS boundary + all browser core files + extended packs
  'packages/core/package.json',
  ...CORE_FILES.map((f) => `packages/core/${f}`),
  ...EXT_PACK_LOCALES.map((loc) => `packages/core/locales/ext/${loc}.json`),
];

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

export function installLocalPlugin({ repoRoot = REPO_ROOT, targetDir, dryRun = false, _ops = null } = {}) {
  if (!targetDir) throw new Error('targetDir is required');
  const resolvedRepoRoot = path.resolve(expandTildePath(String(repoRoot)));
  const resolvedTargetDir = path.resolve(expandTildePath(String(targetDir)));
  const renameSyncFn = typeof _ops?.renameSync === 'function' ? _ops.renameSync : fs.renameSync;

  assertNoSymlinkAncestors(resolvedRepoRoot);
  assertNoSymlinkAncestors(resolvedTargetDir);
  const realRepoRoot = canonicalRealpathSync(resolvedRepoRoot);
  assertNoRepoTargetOverlap(resolvedTargetDir, realRepoRoot);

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
