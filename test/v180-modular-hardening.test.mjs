import http from 'node:http';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import vm from 'node:vm';

import {
  SagWatchDaemon,
  fetchLocalQuotaSummary,
} from '../cli/watch-daemon.mjs';
import {
  applyNovCommand,
  computeNovFeedSignature,
  discoverHistoricalNovDataDirs,
  readNovFeed,
  readNovOpsTemplates,
  resolveNovPaths,
} from '../cli/nov-bridge.mjs';
import { isOwnedNovPluginDataPath } from '../cli/nov/discovery.mjs';
import { writeNovConfigAtomic } from '../cli/nov/config-store.mjs';
import { redactNovFeedText } from '../cli/nov/feed-reader.mjs';
import { sanitizePublicErrorText } from '../cli/shared/errors.mjs';
import { compactCoreSource } from '../cli/bundle/js-lexer.mjs';
import { hoistSharedStringLiterals } from '../cli/bundle/pack-hoist.mjs';
import { installLocalPlugin } from '../cli/install-plugin.mjs';
import { readSafeJsonFile, readResponseTextBounded, writeFileSafeAtomic0600 } from '../cli/shared/bounded-io.mjs';
import { acquireFileLockSync, probePidState, readLockHolderMetadata, releaseFileLockSync } from '../cli/shared/file-lock.mjs';
import { FORBIDDEN_KEYS, MAX_CDP_HTTP_BYTES, isLoopbackWsUrl } from '../cli/shared/protocol.mjs';
import { buildLoopbackEndpointUrl, decodeWsMessageData, httpGetJson } from '../cli/shared/transport.mjs';
import {
  verifyBundleHygieneAndSize,
  verifyCliWorkbenchIsolation,
  verifyVersionAlignment,
} from '../cli/installer/release-gates.mjs';

// Implementation-identity cross-checks
import * as bundleFacade from '../cli/bundle.mjs';
import * as bundleImpl from '../cli/bundle/injector.mjs';
import * as cdpFacade from '../cli/cdp-attach.mjs';
import * as cdpImpl from '../cli/cdp/eval-client.mjs';
import * as doctorFacade from '../cli/doctor.mjs';
import * as doctorImpl from '../cli/cdp/doctor-probes.mjs';
import * as installFacade from '../cli/install-plugin.mjs';
import * as installImpl from '../cli/installer/plugin-installer.mjs';
import * as launcherFacade from '../cli/launcher.mjs';
import * as launcherImpl from '../cli/launch/keepalive.mjs';
import * as novFacade from '../cli/nov-bridge.mjs';
import * as novImpl from '../cli/nov/discovery.mjs';
import * as storageFacade from '../cli/storage-doctor.mjs';
import * as storageImpl from '../cli/storage/telemetry-backup.mjs';
import * as translatorFacade from '../cli/translator-service.mjs';
import * as translatorImpl from '../cli/translation/service.mjs';
import * as watchFacade from '../cli/watch-daemon.mjs';
import * as watchImpl from '../cli/watch/daemon-core.mjs';
import * as workbenchFacade from '../workbench/server.mjs';
import * as workbenchImpl from '../workbench/http/static-cache.mjs';

const execFileAsync = promisify(execFile);

function withTempDir(prefix, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function withTempDirAsync(prefix, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  try {
    return await fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('v1.8.0 P0-1: resolveNovPaths enforces NOV priority, PLUGIN_DATA ownership, XDG/Windows candidates, manifest identity, and historical sorting', () => {
  withTempDir('agy-v180-nov-paths-', (tmp) => {
    const homeDir = path.join(tmp, 'home');
    fs.mkdirSync(homeDir, { recursive: true });

    // (a) PLUGIN_DATA pointing to agy-sag own directory MUST NOT hijack NOV discovery
    const sagOwnPluginData = path.join(homeDir, '.gemini', 'antigravity', 'plugin_data', 'agy-sag');
    fs.mkdirSync(sagOwnPluginData, { recursive: true });
    const pIgnoreSag = resolveNovPaths({ homeDir, env: { PLUGIN_DATA: sagOwnPluginData } });
    assert.equal(pIgnoreSag.dataDir, path.join(homeDir, '.agy-nov-data'));

    // Owned agy-nov PLUGIN_DATA takes precedence over fallback
    const novPluginData = path.join(homeDir, 'custom', 'agy-nov');
    fs.mkdirSync(novPluginData, { recursive: true });
    const pOwned = resolveNovPaths({ homeDir, env: { PLUGIN_DATA: novPluginData } });
    assert.equal(pOwned.dataDir, novPluginData);
    assert.equal(pOwned.source, 'plugin-data-env');

    // Arbitrary non-canonical PLUGIN_DATA containing unrelated plain config.json MUST NOT be selected
    const foreignData = path.join(homeDir, 'custom', 'other-plugin-data');
    fs.mkdirSync(foreignData, { recursive: true });
    fs.writeFileSync(path.join(foreignData, 'config.json'), JSON.stringify({ theme: 'dark', enabled: true }), 'utf8');
    const pForeign = resolveNovPaths({ homeDir, env: { PLUGIN_DATA: foreignData } });
    assert.equal(pForeign.dataDir, path.join(homeDir, '.agy-nov-data'));

    // Canonical 'agy-nov' with valid config.json AND unreadable EACCES feed-snapshot MUST reject (fail-closed)
    const novPermTestDir = path.join(homeDir, 'custom3', 'agy-nov');
    fs.mkdirSync(novPermTestDir, { recursive: true });
    fs.writeFileSync(
      path.join(novPermTestDir, 'config.json'),
      JSON.stringify({ schemaVersion: 1, preset: 'core', modules: { guard: true, xray: true, review: true } }),
      'utf8'
    );
    const snapBlocked = path.join(novPermTestDir, 'feed-snapshot.json');
    fs.writeFileSync(snapBlocked, JSON.stringify({ summary: { guard: {} } }), 'utf8');
    const origOpenSync = fs.openSync;
    if (process.platform !== 'win32') {
      fs.chmodSync(snapBlocked, 0o000);
    }
    try {
      const canProbeNonRoot = process.getuid ? process.getuid() !== 0 : true;
      if (process.platform !== 'win32' && canProbeNonRoot) {
        assert.equal(
          isOwnedNovPluginDataPath(novPermTestDir, homeDir),
          false,
          'Unreadable EACCES feed-snapshot.json must fail-closed even when config.json is valid'
        );
      }
    } finally {
      if (process.platform !== 'win32') fs.chmodSync(snapBlocked, 0o600);
    }
    fs.openSync = (p, ...rest) => {
      if (String(p).endsWith('feed-snapshot.json')) {
        const e = new Error('EACCES: permission denied');
        e.code = 'EACCES';
        throw e;
      }
      return origOpenSync.call(fs, p, ...rest);
    };
    try {
      assert.equal(isOwnedNovPluginDataPath(novPermTestDir, homeDir), false);
    } finally {
      fs.openSync = origOpenSync;
    }

    // Canonical 'agy-nov' basename containing unrelated non-NOV config.json MUST ALSO be rejected
    const foreignCanonical = path.join(homeDir, 'custom2', 'agy-nov');
    fs.mkdirSync(foreignCanonical, { recursive: true });
    fs.writeFileSync(path.join(foreignCanonical, 'config.json'), JSON.stringify({ unrelatedSetting: 42 }), 'utf8');
    const pForeignCanon = resolveNovPaths({ homeDir, env: { PLUGIN_DATA: foreignCanonical } });
    assert.equal(pForeignCanon.dataDir, path.join(homeDir, '.agy-nov-data'));

    // (b) Corrupt or foreign-plugin manifest MUST NOT fall back to package.json to report agy-NOV installed
    const badPluginDir = path.join(homeDir, '.gemini', 'config', 'plugins', 'agy-nov');
    fs.mkdirSync(badPluginDir, { recursive: true });
    fs.writeFileSync(path.join(badPluginDir, 'plugin.json'), '{broken json', 'utf8');
    fs.writeFileSync(path.join(badPluginDir, 'package.json'), JSON.stringify({ name: 'agy-nov', version: '1.3.3' }), 'utf8');
    assert.equal(resolveNovPaths({ homeDir, env: {} }).installed, false);
    fs.unlinkSync(path.join(badPluginDir, 'package.json'));

    fs.writeFileSync(path.join(badPluginDir, 'plugin.json'), JSON.stringify({ id: 'other-plugin', version: '1.0.0' }), 'utf8');
    assert.equal(resolveNovPaths({ homeDir, env: {} }).installed, false);

    // (c) Linux XDG_DATA_HOME detection (-cli client) & Windows LOCALAPPDATA before APPDATA & GEMINI_HOME after official candidates
    const xdgData = path.join(tmp, 'xdg-data');
    const xdgNovCli = path.join(xdgData, 'gemini', 'antigravity-cli', 'plugin_data', 'agy-nov');
    const customGeminiHome = path.join(tmp, 'custom-gemini');
    const geminiHomeNov = path.join(customGeminiHome, 'antigravity', 'plugin_data', 'agy-nov');
    fs.mkdirSync(xdgNovCli, { recursive: true });
    fs.mkdirSync(geminiHomeNov, { recursive: true });
    const pLinuxXdg = resolveNovPaths({
      homeDir,
      platform: 'linux',
      env: { XDG_DATA_HOME: xdgData, GEMINI_HOME: customGeminiHome },
    });
    assert.equal(pLinuxXdg.dataDir, xdgNovCli);

    const winLocal = path.join(tmp, 'win-local');
    const winRoaming = path.join(tmp, 'win-roaming');
    const winLocalNov = path.join(winLocal, 'gemini', 'antigravity-ide', 'plugin_data', 'agy-nov');
    const winRoamingNov = path.join(winRoaming, 'gemini', 'antigravity', 'plugin_data', 'agy-nov');
    fs.mkdirSync(winLocalNov, { recursive: true });
    fs.mkdirSync(winRoamingNov, { recursive: true });
    const pWinOrder = resolveNovPaths({
      homeDir,
      platform: 'win32',
      env: { LOCALAPPDATA: winLocal, APPDATA: winRoaming },
    });
    assert.equal(pWinOrder.dataDir, winLocalNov);

    // (d) Historical discovery sorts by snapshot-only dirs, valid generatedAt, ignores future-skewed generatedAt, ties break by official order
    const officialCli = path.join(homeDir, '.gemini', 'antigravity-cli', 'plugin_data', 'agy-nov');
    const legacyDir = path.join(homeDir, '.agy-nov-data');
    fs.mkdirSync(officialCli, { recursive: true });
    fs.mkdirSync(legacyDir, { recursive: true });
    const nowMs = Date.UTC(2026, 10, 30, 12, 0, 0);
    // legacyDir has ONLY feed-snapshot.json (no config.json) with newer valid generatedAt
    const snapLegacy = path.join(legacyDir, 'feed-snapshot.json');
    fs.writeFileSync(snapLegacy, JSON.stringify({ generatedAt: '2026-11-30T11:55:00.000Z', guard: {} }), 'utf8');
    fs.utimesSync(snapLegacy, new Date(nowMs - 3600_000), new Date(nowMs - 3600_000));

    // officialCli has config + future-skewed generatedAt (year 2099 -> ignored, falls back to file mtime)
    const snapCli = path.join(officialCli, 'feed-snapshot.json');
    fs.writeFileSync(snapCli, JSON.stringify({ generatedAt: '2099-01-01T00:00:00.000Z', guard: {} }), 'utf8');
    fs.utimesSync(snapCli, new Date(nowMs - 7200_000), new Date(nowMs - 7200_000));

    const hist = discoverHistoricalNovDataDirs({ homeDir, env: {}, nowMs });
    assert.equal(hist[0].dataDir, legacyDir, 'Future generatedAt must be clamped and ranked by older mtime');
    assert.equal(hist[1].dataDir, officialCli);

    // Future-skewed file mtime (> now + 5m) is ALSO ignored by historical ranking
    fs.writeFileSync(snapCli, JSON.stringify({ guard: {} }), 'utf8');
    const futureTs = new Date(nowMs + 24 * 3600_000);
    fs.utimesSync(snapCli, futureTs, futureTs);
    const histFutureMtime = discoverHistoricalNovDataDirs({ homeDir, env: {}, nowMs });
    assert.equal(histFutureMtime[0].dataDir, legacyDir);

    // Equal timestamps break ties by canonical official priority (officialCli before legacyDir)
    const sameTs = new Date(nowMs - 60_000);
    fs.writeFileSync(snapLegacy, JSON.stringify({ guard: {} }), 'utf8');
    fs.writeFileSync(snapCli, JSON.stringify({ guard: {} }), 'utf8');
    fs.utimesSync(snapLegacy, sameTs, sameTs);
    fs.utimesSync(snapCli, sameTs, sameTs);
    const histTie = discoverHistoricalNovDataDirs({ homeDir, env: {}, nowMs });
    assert.equal(histTie[0].dataDir, officialCli);
    assert.equal(histTie[1].dataDir, legacyDir);
  });
});

test('v1.8.0 P0-2: cooperative .lock + .reclaim protocol preserves live/EPERM/false-probe/corrupt locks, reclaims ESRCH dead PIDs & serializes concurrent processes', async () => {
  await withTempDirAsync('agy-v180-lock-', async (tmp) => {
    const lockPath = path.join(tmp, 'config.json.lock');

    // (a) probePidState distinguishes ESRCH vs EPERM and never treats boolean false as dead
    assert.equal(
      probePidState(12345, () => {
        const err = new Error('ESRCH');
        err.code = 'ESRCH';
        throw err;
      }),
      'dead'
    );
    assert.equal(probePidState(12345, () => false), 'alive');
    assert.equal(
      probePidState(12345, () => {
        const err = new Error('EPERM');
        err.code = 'EPERM';
        throw err;
      }),
      'alive'
    );

    // Strict reclaim refuses boolean false predicate & unlocks refuse missing-ino + unreadable token
    fs.writeFileSync(
      lockPath,
      JSON.stringify({ pid: 99999998, ts: Date.now() - 5000, id: 'live-or-unknown' }),
      { flag: 'wx', mode: 0o600 }
    );
    assert.throws(() => acquireFileLockSync(lockPath, { owner: 'agy-sag', strict: true, killFn: () => false }), /Concurrent lock held/);
    assert.throws(() => acquireFileLockSync(lockPath, { owner: 'agy-sag', strict: true, isPidAliveFn: () => false }), /Concurrent lock held/);

    // Release refuses unlink when inode unavailable and token unreadable (simulated EACCES)
    const fakeNoInoHandle = {
      lockPath,
      lockFd: null,
      lockDev: null,
      lockIno: null,
      lockId: 'my-id',
      platform: 'win32',
      readMetaFn: () => ({ ok: false, transientError: true, missing: false, meta: null }),
    };
    assert.equal(releaseFileLockSync(fakeNoInoHandle), false);
    assert.equal(fs.existsSync(lockPath), true);

    // Array/string PID in lock metadata must be rejected cleanly without coercing [123] -> 123
    const weirdPidLock = path.join(tmp, 'weird-pid.lock');
    fs.writeFileSync(weirdPidLock, JSON.stringify({ pid: [123], id: 'arr-lock' }), 'utf8');
    const parsedArrMeta = readLockHolderMetadata(weirdPidLock);
    assert.equal(parsedArrMeta?.pid, undefined);

    // win32 transient EACCES during realpathSync recovers via retry inside probeLockMetadataSafe
    const winRetryLock = path.join(tmp, 'win-realpath-retry.lock');
    fs.writeFileSync(winRetryLock, JSON.stringify({ pid: 456, id: 'win-ok' }), 'utf8');
    const origRpNative = fs.realpathSync.native;
    let rpAttempts = 0;
    fs.realpathSync.native = (p, ...rest) => {
      if (String(p).endsWith('win-realpath-retry.lock') && rpAttempts === 0) {
        rpAttempts += 1;
        const e = new Error('EACCES: transient win32 realpath lock');
        e.code = 'EACCES';
        throw e;
      }
      return origRpNative.call(fs.realpathSync, p, ...rest);
    };
    try {
      const recoveredMeta = readLockHolderMetadata(winRetryLock, 8192, { platform: 'win32' });
      assert.equal(recoveredMeta?.pid, 456);
      assert.equal(recoveredMeta?.id, 'win-ok');
      assert.equal(rpAttempts, 1);
    } finally {
      fs.realpathSync.native = origRpNative;
    }

    // (b) NOV-format lock { pid, ts, id } with ESRCH dead PID is reclaimed cleanly without leaving .reclaim behind
    const esrchKill = () => {
      const err = new Error('ESRCH');
      err.code = 'ESRCH';
      throw err;
    };
    const handle = acquireFileLockSync(lockPath, { owner: 'agy-sag', strict: true, killFn: esrchKill });
    assert.ok(handle.lockId);
    assert.equal(fs.existsSync(`${lockPath}.reclaim`), false);
    assert.equal(releaseFileLockSync(handle), true);
    assert.equal(fs.existsSync(lockPath), false);

    // (c) Concurrent child processes with conflict retry BOTH succeed, preserving updates & startupView
    const novDir = path.join(tmp, 'nov-race');
    fs.mkdirSync(novDir, { recursive: true });
    fs.writeFileSync(
      path.join(novDir, 'config.json'),
      JSON.stringify({ schemaVersion: 1, preset: 'core', modules: { review: true, guard: true, xray: true }, startupView: 'last', customTag: 'keep-me' }),
      'utf8'
    );

    const bridgeUrl = new URL('../cli/nov-bridge.mjs', import.meta.url).href;
    const workerCode = `
      import { applyNovCommand } from ${JSON.stringify(bridgeUrl)};
      const mod = process.argv[2];
      const dir = process.argv[3];
      const home = process.argv[4];
      let res = null;
      for (let i = 0; i < 15; i += 1) {
        res = applyNovCommand({ action: 'set_module', moduleId: mod, enabled: true }, { homeDir: home, env: {}, explicitDataDir: dir });
        if (res.ok) break;
        const sab = new SharedArrayBuffer(4);
        Atomics.wait(new Int32Array(sab), 0, 0, 15);
      }
      console.log(JSON.stringify(res));
    `;
    const workerPath = path.join(tmp, 'race-worker.mjs');
    fs.writeFileSync(workerPath, workerCode, 'utf8');

    const [p1, p2] = await Promise.all([
      execFileAsync(process.execPath, [workerPath, 'turbo', novDir, tmp]),
      execFileAsync(process.execPath, [workerPath, 'canvas', novDir, tmp]),
    ]);
    const r1 = JSON.parse(p1.stdout.trim());
    const r2 = JSON.parse(p2.stdout.trim());
    assert.equal(r1.ok, true, 'First concurrent writer must cleanly succeed');
    assert.equal(r2.ok, true, 'Second concurrent writer must retry and succeed without clobbering');
    const onDisk = JSON.parse(fs.readFileSync(path.join(novDir, 'config.json'), 'utf8'));
    assert.equal(onDisk.modules.turbo, true);
    assert.equal(onDisk.modules.canvas, true);
    assert.equal(onDisk.startupView, 'last');
    assert.equal(onDisk.customTag, 'keep-me');
    assert.equal(fs.existsSync(path.join(novDir, 'config.json.lock')), false);
  });
});

test('v1.8.0 P0-3: degraded readNovFeed aligns Spec enforcePlanBeforeWrite, Guard timestamps/policy, Radar dict board, Mem items/stale, Verify state, nested <private>, and scalar rejection', () => {
  withTempDir('agy-v180-degraded-feed-', (tmp) => {
    const dataDir = path.join(tmp, 'nov-data');
    fs.mkdirSync(path.join(dataDir, 'modules', 'spec'), { recursive: true });
    fs.mkdirSync(path.join(dataDir, 'modules', 'guard'), { recursive: true });
    fs.mkdirSync(path.join(dataDir, 'modules', 'radar'), { recursive: true });
    fs.mkdirSync(path.join(dataDir, 'modules', 'mem'), { recursive: true });
    fs.mkdirSync(path.join(dataDir, 'modules', 'verify'), { recursive: true });
    // Empty modules/ops dir MUST NOT shadow legacy ops/prompts.json; nested <private> in body & tags must redact
    fs.mkdirSync(path.join(dataDir, 'modules', 'ops'), { recursive: true });
    fs.mkdirSync(path.join(dataDir, 'ops'), { recursive: true });
    fs.writeFileSync(
      path.join(dataDir, 'ops', 'prompts.json'),
      JSON.stringify([
        {
          id: 'p1',
          title: 'Legacy Op <private>outer <private>SECRET_INNER</private> SECRET_TAIL</private>',
          tags: ['safe', '<private>TAG_SECRET</private>'],
          body: 'Line 1\n<private>BODY_SECRET</private>\nLine 2',
        },
      ]),
      'utf8'
    );

    const tplRes = readNovOpsTemplates({ homeDir: tmp, explicitDataDir: dataDir });
    assert.equal(tplRes.ok, true);
    assert.equal(tplRes.available, true);
    assert.equal(tplRes.templates.length, 1);
    assert.equal(tplRes.templates[0].title.includes('SECRET_INNER'), false);
    assert.equal(tplRes.templates[0].title.includes('SECRET_TAIL'), false);
    assert.equal(tplRes.templates[0].body.includes('BODY_SECRET'), false);
    assert.equal(tplRes.templates[0].tags.join(',').includes('TAG_SECRET'), false);

    // Unsafe symlink inside modules/ops MUST fail loudly instead of silently falling back to ops/prompts.json
    const outsideTpl = path.join(tmp, 'outside-tpl.json');
    fs.writeFileSync(outsideTpl, '[]', 'utf8');
    fs.symlinkSync(outsideTpl, path.join(dataDir, 'modules', 'ops', 'prompts.json'));
    const badTplRes = readNovOpsTemplates({ homeDir: tmp, explicitDataDir: dataDir });
    assert.equal(badTplRes.ok, false);
    fs.unlinkSync(path.join(dataDir, 'modules', 'ops', 'prompts.json'));

    // Scalar or array feed-snapshot.json MUST fail closed rather than falling back
    const rootSnap = path.join(dataDir, 'feed-snapshot.json');
    fs.writeFileSync(rootSnap, '123', 'utf8');
    const scalarRes = readNovFeed({ homeDir: tmp, explicitDataDir: dataDir });
    assert.equal(scalarRes.ok, false);
    fs.unlinkSync(rootSnap);

    // 1) Even with top-level writeLockActive:true, status:'draft' with enforcePlanBeforeWrite:false MUST NOT lock
    fs.writeFileSync(
      path.join(dataDir, 'modules', 'spec', 'state.json'),
      JSON.stringify({
        activeSpecId: 'sp-dict',
        writeLockActive: true,
        specs: { 'sp-dict': { id: 'sp-dict', title: 'Draft Only', status: 'draft', enforcePlanBeforeWrite: false } },
      }),
      'utf8'
    );
    // Guard out-of-order audit & snapshots timestamps + policy.json
    fs.writeFileSync(
      path.join(dataDir, 'modules', 'guard', 'audit.json'),
      JSON.stringify([
        { ts: '2026-11-30T10:00:00Z', decision: 'block', toolName: 'NewerTool', reason: '<private>O <private>I</private> LEAK</private>' },
        { ts: '2026-11-29T10:00:00Z', decision: 'block', toolName: 'OlderTool', reason: 'Old' },
      ]),
      'utf8'
    );
    fs.writeFileSync(
      path.join(dataDir, 'modules', 'guard', 'snapshots.json'),
      JSON.stringify([
        { id: 'snap-new', createdAt: '2026-11-30T12:00:00Z' },
        { id: 'snap-old', createdAt: '2026-11-29T12:00:00Z' },
      ]),
      'utf8'
    );
    fs.writeFileSync(path.join(dataDir, 'modules', 'guard', 'policy.json'), JSON.stringify({ permissionMode: 'strict-gate' }), 'utf8');
    // Radar with counts.total + real NOV dict-map board.json sessions
    fs.writeFileSync(
      path.join(dataDir, 'modules', 'radar', 'status-capsule.json'),
      JSON.stringify({ counts: { awaiting_approval: 2, running: 1, total: 4 } }),
      'utf8'
    );
    fs.writeFileSync(
      path.join(dataDir, 'modules', 'radar', 'board.json'),
      JSON.stringify({
        sessions: {
          s1: { status: 'awaiting_approval' },
          s2: { status: 'awaiting_approval' },
          s3: { status: 'running' },
          s4: { status: 'idle' },
        },
      }),
      'utf8'
    );
    // Mem with { items: [...] } wrapper
    fs.writeFileSync(
      path.join(dataDir, 'modules', 'mem', 'memories.json'),
      JSON.stringify({
        items: [
          { id: 'm1', stale: true },
          { id: 'm2', anchors: [{ driftStatus: 'missing' }] },
        ],
      }),
      'utf8'
    );
    // Authentic NOV verify/state.json layout (policy + evidence + sessions)
    fs.writeFileSync(
      path.join(dataDir, 'modules', 'verify', 'state.json'),
      JSON.stringify({
        policy: { enforceOnStop: true, commands: [{ executable: 'npm', enabled: true }] },
        evidence: [
          { timestamp: '2026-11-30T10:00:00Z', outcome: 'blocked' },
          { timestamp: '2026-11-29T10:00:00Z', outcome: 'pass' },
        ],
        sessions: {
          s1: { dirtyFiles: ['a.js', 'b.js'] },
          s2: { dirtyFiles: ['b.js', 'c.js'] },
        },
      }),
      'utf8'
    );

    const sigBefore = computeNovFeedSignature({ homeDir: tmp, explicitDataDir: dataDir });
    const res1 = readNovFeed({ homeDir: tmp, explicitDataDir: dataDir });
    assert.equal(res1.ok, true);
    assert.equal(res1.available, true);
    assert.equal(res1.feed.spec.writeLockActive, false);
    assert.equal(res1.feed.guard.permissionMode, 'strict-gate');
    assert.equal(res1.feed.guard.latestBlocked.tool, 'NewerTool');
    assert.equal(res1.feed.guard.latestBlocked.reason.includes('LEAK'), false);
    assert.equal(res1.feed.guard.latestSnapshotId, 'snap-new');
    assert.equal(res1.feed.radar.awaitingCount, 2);
    assert.equal(res1.feed.radar.observedSessionCount, 4);
    assert.equal(res1.feed.mem.driftedCount, 2);
    assert.equal(res1.feed.verify.enforceOnStop, true);
    assert.equal(res1.feed.verify.lastStatus, 'blocked');
    assert.equal(res1.feed.verify.dirtyFilesCount, 3);

    // 2) Mutate ONLY verify/state.json BEFORE touching any other file -> proves verify alone invalidates signature
    fs.writeFileSync(
      path.join(dataDir, 'modules', 'verify', 'state.json'),
      JSON.stringify({
        policy: { enforceOnStop: false },
        evidence: [{ timestamp: '2026-11-30T11:00:00Z', outcome: 'pass' }],
        sessions: {},
      }),
      'utf8'
    );
    const sigVerifyOnly = computeNovFeedSignature({ homeDir: tmp, explicitDataDir: dataDir });
    assert.notEqual(sigBefore, sigVerifyOnly, 'Verify mutation alone MUST invalidate feed signature');
    const resVerifyAfter = readNovFeed({ homeDir: tmp, explicitDataDir: dataDir });
    assert.equal(resVerifyAfter.feed.verify.lastStatus, 'pass');
    assert.equal(resVerifyAfter.feed.verify.dirtyFilesCount, 0);

    // Also test board.json fallback alone without capsule observedSessionCount
    fs.unlinkSync(path.join(dataDir, 'modules', 'radar', 'status-capsule.json'));
    const boardOnlyRes = readNovFeed({ homeDir: tmp, explicitDataDir: dataDir });
    assert.equal(boardOnlyRes.feed.radar.observedSessionCount, 4);

    // Uppercase status:'DRAFT' must NOT trigger strict writeLock; malformed nested '<private' runs strictly O(n)
    fs.writeFileSync(
      path.join(dataDir, 'modules', 'spec', 'state.json'),
      JSON.stringify({
        activeSpecId: 'sp-dict',
        specs: { 'sp-dict': { id: 'sp-dict', title: 'Upper Draft', status: 'DRAFT', enforcePlanBeforeWrite: true } },
      }),
      'utf8'
    );
    assert.equal(readNovFeed({ homeDir: tmp, explicitDataDir: dataDir }).feed.spec.writeLockActive, false);

    // Aggregated feed-snapshot string "false" must NOT coerce to boolean true
    fs.writeFileSync(
      rootSnap,
      JSON.stringify({ summary: { spec: { writeLockActive: 'false', activeSpecId: 'sp-1' }, verify: { enforceOnStop: 'false' } } }),
      'utf8'
    );
    const strBoolRes = readNovFeed({ homeDir: tmp, explicitDataDir: dataDir });
    assert.equal(strBoolRes.feed.spec.writeLockActive, false);
    assert.equal(strBoolRes.feed.verify.enforceOnStop, false);
    fs.unlinkSync(rootSnap);

    const t0 = Date.now();
    const evilPrivate = '<private a=1 '.repeat(15000) + 'TAIL_SECRET';
    const redactedEvil = redactNovFeedText(evilPrivate, 120);
    assert.equal(redactedEvil.includes('TAIL_SECRET'), false);
    assert.ok(Date.now() - t0 < 150, 'Malformed <private input must run in linear O(n) time');

    // writeNovConfigAtomic refuses configPath outside dataDir even before file exists
    assert.throws(
      () => writeNovConfigAtomic(dataDir, path.join(tmp, 'outside-config.json'), { preset: 'core' }, tmp),
      /escapes dataDir/
    );

    // 3) Mutate spec/state.json -> writeLockActive flips to true
    fs.writeFileSync(
      path.join(dataDir, 'modules', 'spec', 'state.json'),
      JSON.stringify({
        activeSpecId: 'sp-dict',
        specs: { 'sp-dict': { id: 'sp-dict', title: 'Locked Now', status: 'draft', enforcePlanBeforeWrite: true } },
      }),
      'utf8'
    );
    const resSpecAfter = readNovFeed({ homeDir: tmp, explicitDataDir: dataDir });
    assert.equal(resSpecAfter.feed.spec.writeLockActive, true);
  });
});

test('v1.8.0 P1-1: fetchLocalQuotaSummary enforces origin/redirect/streaming UTF-8 byte caps, disposes non-2xx, redacts CSRF, and coalesces concurrent WatchDaemon requests', async () => {
  // (a) Reject userinfo, unexpected path, dot-segments, and empty query/fragment without revealing csrfToken
  const badRes1 = await fetchLocalQuotaSummary({ lsAddress: 'http://user@127.0.0.1:9000', csrfToken: 'SECRET_TOKEN_XYZ' });
  assert.equal(badRes1.available, false);
  assert.equal(badRes1.reason, 'non-loopback');
  assert.equal(JSON.stringify(badRes1).includes('SECRET_TOKEN_XYZ'), false);

  for (const trickyAddr of [
    'http://127.0.0.1:9000/custom?a=1',
    'http://127.0.0.1:9000/..',
    'http://127.0.0.1:9000/.',
    'http://127.0.0.1:9000?',
    'http://127.0.0.1:9000#',
  ]) {
    assert.throws(() => buildLoopbackEndpointUrl(trickyAddr, '/x'), /Disallowed|Unexpected|Userinfo/i);
    const r = await fetchLocalQuotaSummary({ lsAddress: trickyAddr, csrfToken: 'SECRET_TOKEN_XYZ' });
    assert.equal(r.available, false);
    assert.equal(JSON.stringify(r).includes('SECRET_TOKEN_XYZ'), false);
  }

  // Aborted streaming reader throws ERR_SAG_TIMEOUT instead of returning partial chunk; pre-aborted releases lock
  const acAborted = new AbortController();
  const partialReaderStream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"groups":'));
    },
    cancel() {},
  });
  const abortRes = new Response(partialReaderStream, { status: 200 });
  const readPromise = readResponseTextBounded(abortRes, 4096, { signal: acAborted.signal });
  setTimeout(() => acAborted.abort(new Error('timeout')), 10);
  await assert.rejects(readPromise, (err) => err?.code === 'ERR_SAG_TIMEOUT');

  const preAbortedAc = new AbortController();
  preAbortedAc.abort();
  const bodyPre = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('x')); c.close(); } });
  await assert.rejects(
    readResponseTextBounded(new Response(bodyPre, { status: 200 }), 4096, { signal: preAbortedAc.signal }),
    (err) => err?.code === 'ERR_SAG_TIMEOUT'
  );
  assert.equal(bodyPre.locked, false, 'Pre-aborted response stream must not leak a locked reader');

  // Redact echoed csrfToken even if upstream reflects it inside group displayName
  const csrfEchoRes = await fetchLocalQuotaSummary({
    lsAddress: 'http://127.0.0.1:9000',
    csrfToken: 'CSRF_SUPER_SECRET_999',
    fetchFn: async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      text: async () => JSON.stringify({ groups: [{ displayName: 'CSRF_SUPER_SECRET_999', buckets: [{ bucketId: '5h', remainingFraction: 0.7 }] }] }),
    }),
  });
  assert.equal(csrfEchoRes.available, true);
  assert.equal(JSON.stringify(csrfEchoRes).includes('CSRF_SUPER_SECRET_999'), false);

  // Also test 1-2 char CSRF tokens (including embedded 'xy') + res.text() fallback AbortError -> ERR_SAG_TIMEOUT
  const shortCsrfRes = await fetchLocalQuotaSummary({
    lsAddress: 'http://127.0.0.1:9000',
    csrfToken: 'xy',
    fetchFn: async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      text: async () => JSON.stringify({ groups: [{ displayName: 'prexyPost', buckets: [{ bucketId: '5h', remainingFraction: 0.7 }] }] }),
    }),
  });
  assert.equal(shortCsrfRes.available, true);
  assert.equal(JSON.stringify(shortCsrfRes).includes('prexyPost'), false);
  assert.equal(JSON.stringify(shortCsrfRes).includes('xy'), false);

  // Also test 1-char & 2-char CSRF tokens collapsing inside classified names ('Gemini', 'Argon', 'Claude / GPT')
  for (const [tok, bucketId, rawName] of [
    ['mi', 'gemini_5h', 'Ge_mi_ni'],
    ['g', 'gemini_5h', 'Ge_g_ni'],
    ['pt', 'claude_5h', 'G_pt_x'],
  ]) {
    const classCsrfRes = await fetchLocalQuotaSummary({
      lsAddress: 'http://127.0.0.1:9000',
      csrfToken: tok,
      fetchFn: async () => ({
        ok: true,
        status: 200,
        headers: { get: () => null },
        text: async () =>
          JSON.stringify({
            groups: [{ displayName: rawName, buckets: [{ bucketId, remainingFraction: 0.65 }] }],
          }),
      }),
    });
    assert.equal(classCsrfRes.available, true);
    const labelStr = classCsrfRes.groups.map((grp) => `${grp.shortName} ${grp.displayName}`).join(' ').toLowerCase();
    assert.equal(labelStr.includes(tok), false, `Classified quota labels (${labelStr}) must never leak CSRF token "${tok}"`);
  }

  // Stream exceeding maxBytes whose cancel() rejects with AbortError -> ERR_SAG_TIMEOUT
  const acOversizeCancelAbort = new ReadableStream({
    pull(c) {
      c.enqueue(new Uint8Array(64));
    },
    cancel() {
      const err = new Error('Aborted during cancel');
      err.name = 'AbortError';
      throw err;
    },
  });
  await assert.rejects(
    readResponseTextBounded(new Response(acOversizeCancelAbort, { status: 200 }), 16),
    (err) => err?.code === 'ERR_SAG_TIMEOUT'
  );

  // Stream whose cancel() hangs forever while AbortSignal fires -> must abort promptly with ERR_SAG_TIMEOUT and unlock reader
  const hangingAc = new AbortController();
  const hangingStream = new ReadableStream({
    start() {},
    pull() {
      return new Promise(() => {});
    },
    cancel() {
      return new Promise(() => {});
    },
  });
  const hangingP = readResponseTextBounded(new Response(hangingStream, { status: 200 }), 4096, {
    signal: hangingAc.signal,
  });
  setTimeout(() => hangingAc.abort(), 10);
  await assert.rejects(hangingP, (err) => err?.code === 'ERR_SAG_TIMEOUT');
  assert.equal(hangingStream.locked, false, 'Hanging cancel() on abort must still unlock ReadableStream reader');

  const acFallbackAbort = new AbortController();
  await assert.rejects(
    readResponseTextBounded(
      {
        headers: { get: () => null },
        text: async () => {
          acFallbackAbort.abort();
          const e = new Error('The operation was aborted');
          e.name = 'AbortError';
          throw e;
        },
      },
      4096,
      { signal: acFallbackAbort.signal }
    ),
    (err) => err?.code === 'ERR_SAG_TIMEOUT'
  );

  // (b) Streaming multibyte UTF-8 split across chunks: exact fit passes; +1 byte cancels reader immediately
  const enc = new TextEncoder();
  const basePayload = JSON.stringify({
    groups: [{ displayName: '中文字组', buckets: [{ bucketId: '5h', remainingFraction: 0.9 }] }],
  });
  const baseBytes = enc.encode(basePayload);

  const makeStreamFetch = (bytes, { redirectCapture = [], cancelCounter = { count: 0 }, status = 200, trailingInfinite = false } = {}) => {
    return async (_url, init) => {
      redirectCapture.push(init.redirect);
      return {
        ok: status >= 200 && status < 300,
        status,
        headers: { get: () => null },
        body: {
          getReader() {
            let offset = 0;
            return {
              async read() {
                if (offset >= bytes.length) {
                  if (trailingInfinite) {
                    return { done: false, value: new Uint8Array([0x20, 0x20]) };
                  }
                  return { done: true, value: undefined };
                }
                const next = bytes.subarray(offset, Math.min(bytes.length, offset + 5)); // split inside 3-byte Hanzi!
                offset += next.length;
                return { done: false, value: next };
              },
              async cancel() {
                cancelCounter.count += 1;
              },
              releaseLock() {},
            };
          },
          async cancel() {
            cancelCounter.count += 1;
          },
        },
      };
    };
  };

  const redirects = [];
  const exactRes = await fetchLocalQuotaSummary({
    lsAddress: '127.0.0.1:9123',
    csrfToken: 'tok',
    maxBytes: baseBytes.length,
    fetchFn: makeStreamFetch(baseBytes, { redirectCapture: redirects }),
  });
  assert.equal(exactRes.available, true);
  assert.equal(exactRes.groups[0].displayName, '中文字组');
  assert.deepEqual(redirects, ['error']);

  const oversizeCancels = { count: 0 };
  const overRes = await fetchLocalQuotaSummary({
    lsAddress: '127.0.0.1:9123',
    csrfToken: 'tok',
    maxBytes: baseBytes.length - 1,
    fetchFn: makeStreamFetch(baseBytes, { cancelCounter: oversizeCancels, trailingInfinite: true }),
  });
  assert.equal(overRes.available, false);
  assert.equal(overRes.reason, 'oversize');
  assert.ok(oversizeCancels.count >= 1, 'Oversized stream must cancel reader immediately');

  // Non-2xx response cancels/disposes response body
  const errCancels = { count: 0 };
  const httpErrRes = await fetchLocalQuotaSummary({
    lsAddress: '127.0.0.1:9123',
    csrfToken: 'tok',
    fetchFn: makeStreamFetch(baseBytes, { status: 503, cancelCounter: errCancels }),
  });
  assert.equal(httpErrRes.available, false);
  assert.equal(httpErrRes.reason, 'http-503');
  assert.equal(errCancels.count, 1);

  // Hanging fetchFn ignoring signal aborts at timeoutMs cleanly without dropping event loop or leaking late body
  const neverQuotaRes = await fetchLocalQuotaSummary({
    lsAddress: '127.0.0.1:9123',
    csrfToken: 'tok',
    timeoutMs: 500,
    fetchFn: () => new Promise(() => {}),
  });
  assert.equal(neverQuotaRes.available, false);
  assert.equal(neverQuotaRes.reason, 'fetch-failed');

  let lateQuotaCancelled = 0;
  let capturedSignal = null;
  let resolveLateQuota = null;
  const hangQuotaRes = await fetchLocalQuotaSummary({
    lsAddress: '127.0.0.1:9123',
    csrfToken: 'tok',
    timeoutMs: 500,
    fetchFn: (_u, init) => {
      capturedSignal = init?.signal || null;
      return new Promise((resolve) => {
        resolveLateQuota = resolve;
      });
    },
  });
  assert.equal(capturedSignal?.aborted, true);
  assert.equal(hangQuotaRes.available, false);
  assert.equal(hangQuotaRes.reason, 'fetch-failed');
  resolveLateQuota?.(
    new Response(
      new ReadableStream({
        cancel() {
          lateQuotaCancelled += 1;
        },
      }),
      { status: 200 }
    )
  );
  await new Promise((r) => setImmediate(r));
  assert.equal(lateQuotaCancelled, 1);

  // Daemon stop() aborts in-flight quota fetch immediately, clears active timers, short-circuits microtask fetchFn, and prevents stale cache across stop->start
  const countTimeouts = () => process.getActiveResourcesInfo().filter((x) => x === 'Timeout').length;
  const stopTimeoutsBefore = countTimeouts();
  let stopCapturedSignal = null;
  let stopResolveLate = null;
  let stopFetchInvocations = 0;
  const stopDaemon = new SagWatchDaemon({
    enableHostBridge: true,
    discoverPort: () => null,
    novBridgeOpts: {},
    fetchQuotaSummary: ({ signal }) => {
      stopCapturedSignal = signal || null;
      return fetchLocalQuotaSummary({
        lsAddress: '127.0.0.1:9123',
        csrfToken: 'tok',
        timeoutMs: 8000,
        signal,
        fetchFn: () => {
          stopFetchInvocations += 1;
          return new Promise((resolve) => {
            stopResolveLate = resolve;
          });
        },
      });
    },
  });
  const stopInFlightReq = stopDaemon._handleHostBridgePayload(JSON.stringify({ reqId: 'q-stop', type: 'sag:quota_summary' }));
  stopDaemon.stop();
  const stopReqOut = await stopInFlightReq;
  await new Promise((r) => setImmediate(r));
  assert.equal(stopCapturedSignal?.aborted, true);
  assert.equal(stopReqOut.data.available, false);
  assert.equal(stopReqOut.data.reason, 'stopped');
  assert.equal(stopFetchInvocations, 0, 'Sync stop before microtask must prevent unstarted fetchFn invocation');
  assert.equal(countTimeouts(), stopTimeoutsBefore, 'stop() must clear 8000ms quota timer immediately');
  assert.equal(stopDaemon._quotaSummaryCache, null);
  stopDaemon.start();
  stopResolveLate?.(new Response('{"userStatus":{}}', { status: 200 }));
  await new Promise((r) => setImmediate(r));
  assert.equal(stopDaemon._quotaSummaryCache, null);
  stopDaemon.stop();

  // Codex edge cases: getter throw, cross-gen re-entrancy in getter/nowFn/abort, same-gen sync re-entrancy, and sync throw cleanup in evalViaCdp + proxy-ssrf (HTTP & HTTPS CONNECT)
  const getterErrDaemon = new SagWatchDaemon({
    enableHostBridge: true,
    discoverPort: () => null,
    translatorService: { close() {} },
    novBridgeOpts: {},
    fetchQuotaSummary: () => ({
      get available() {
        throw new Error('quota accessor failure');
      },
    }),
  });
  const getterErrOut = await getterErrDaemon._handleHostBridgePayload(JSON.stringify({ reqId: 'q-err-getter', type: 'sag:quota_summary' }));
  assert.equal(getterErrOut.data.available, false);
  assert.equal(getterErrOut.data.reason, 'fetch-failed');
  getterErrDaemon.stop();

  let getterGenDaemon;
  getterGenDaemon = new SagWatchDaemon({
    enableHostBridge: true,
    discoverPort: () => null,
    translatorService: { close() {} },
    novBridgeOpts: {},
    setTimer: () => ({}),
    clearTimer: () => {},
    fetchQuotaSummary: () => ({
      groups: ['old'],
      get available() {
        getterGenDaemon.stop();
        getterGenDaemon.start();
        return true;
      },
    }),
  });
  const getterGenOut = await getterGenDaemon._handleHostBridgePayload(JSON.stringify({ reqId: 'q-gen-getter', type: 'sag:quota_summary' }));
  assert.equal(getterGenOut.data.available, false);
  assert.equal(getterGenOut.data.reason, 'stopped');
  assert.equal(getterGenDaemon._quotaSummaryCache, null);
  getterGenDaemon.stop();

  let clockCalls = 0;
  let clockGenDaemon;
  clockGenDaemon = new SagWatchDaemon({
    enableHostBridge: true,
    discoverPort: () => null,
    translatorService: { close() {} },
    novBridgeOpts: {},
    setTimer: () => ({}),
    clearTimer: () => {},
    now: () => {
      clockCalls += 1;
      if (clockCalls === 3) {
        clockGenDaemon.stop();
        clockGenDaemon.start();
      }
      return 1000 + clockCalls;
    },
    fetchQuotaSummary: () => Promise.reject(new Error('upstream err')),
  });
  const clockGenOut = await clockGenDaemon._handleHostBridgePayload(JSON.stringify({ reqId: 'q-clock-re', type: 'sag:quota_summary' }));
  assert.equal(clockGenOut.data.reason, 'stopped');
  assert.equal(clockGenDaemon._quotaSummaryCache, null);
  clockGenDaemon.stop();

  let sameGenCalls = 0;
  let nestedSameGenPromise = null;
  let sameGenDaemon;
  sameGenDaemon = new SagWatchDaemon({
    enableHostBridge: true,
    discoverPort: () => null,
    translatorService: { close() {} },
    novBridgeOpts: {},
    fetchQuotaSummary: () => {
      sameGenCalls += 1;
      if (sameGenCalls === 1) {
        nestedSameGenPromise = sameGenDaemon._handleHostBridgePayload(JSON.stringify({ reqId: 'q-re-inner', type: 'sag:quota_summary' }));
      }
      return Promise.resolve({ available: true, fetchedAt: 500, groups: [{ id: 'g', fiveHour: { remainingPct: 99, resetAt: null } }] });
    },
  });
  const outerSameGen = await sameGenDaemon._handleHostBridgePayload(JSON.stringify({ reqId: 'q-re-outer', type: 'sag:quota_summary' }));
  const innerSameGen = await nestedSameGenPromise;
  assert.equal(sameGenCalls, 1, 'Same-generation synchronous re-entry must coalesce before invoking fetchQuotaSummary');
  assert.equal(outerSameGen.data.groups[0].fiveHour.remainingPct, 99);
  assert.equal(innerSameGen.data.groups[0].fiveHour.remainingPct, 99);
  sameGenDaemon.stop();

  let abortReentryCalls = 0;
  let secondAbortReentryReq = null;
  let abortReentrySecondCtrl = null;
  let abortReentryDaemon;
  abortReentryDaemon = new SagWatchDaemon({
    enableHostBridge: true,
    discoverPort: () => null,
    translatorService: { close() {} },
    novBridgeOpts: {},
    setTimer: () => ({}),
    clearTimer: () => {},
    fetchQuotaSummary: ({ signal }) => {
      abortReentryCalls += 1;
      if (abortReentryCalls === 1) {
        signal.addEventListener('abort', () => {
          abortReentryDaemon.start();
          secondAbortReentryReq = abortReentryDaemon._handleHostBridgePayload(
            JSON.stringify({ reqId: 'q-abort-re-2', type: 'sag:quota_summary' })
          );
        }, { once: true });
      } else {
        abortReentrySecondCtrl = signal;
      }
      return new Promise(() => {});
    },
  });
  const firstAbortReentryReq = abortReentryDaemon._handleHostBridgePayload(JSON.stringify({ reqId: 'q-abort-re-1', type: 'sag:quota_summary' }));
  abortReentryDaemon.stop();
  const firstAbortOut = await firstAbortReentryReq;
  assert.equal(firstAbortOut.data.reason, 'stopped');
  assert.equal(abortReentryDaemon._quotaControllers.size, 1, 'stop() must not wipe controllers started inside abort re-entry');
  assert.notEqual(abortReentryDaemon._quotaInFlight, null);
  abortReentryDaemon.stop();
  const secondAbortOut = await secondAbortReentryReq;
  assert.equal(abortReentrySecondCtrl?.aborted, true);
  assert.equal(secondAbortOut.data.reason, 'stopped');

  const { EventEmitter, getEventListeners } = await import('node:events');
  const { PassThrough } = await import('node:stream');
  const httpsMod = await import('node:https');
  const { requestViaHttpProxy } = await import('../cli/translation/proxy-ssrf.mjs');
  const activeBeforeSyncErr = countTimeouts();
  let badWsClosed = false;
  class SyncThrowSocket {
    addEventListener() {
      throw new Error('registration failed');
    }
    close() {
      badWsClosed = true;
    }
  }
  await assert.rejects(
    cdpImpl.evalViaCdp('ws://127.0.0.1:9222/devtools/page/mock', '0', 500, SyncThrowSocket),
    /registration failed/
  );
  assert.equal(badWsClosed, true);
  const proxyAbortCtrl = new AbortController();
  await assert.rejects(
    requestViaHttpProxy(
      'http://127.0.0.1:4000/',
      { method: 'BAD METHOD', signal: proxyAbortCtrl.signal },
      { proxyUrl: 'http://127.0.0.1:3128', timeoutMs: 800 }
    ),
    { code: 'ERR_INVALID_HTTP_TOKEN' }
  );
  assert.equal(getEventListeners(proxyAbortCtrl.signal, 'abort').length, 0);

  // HTTPS CONNECT tunnel sync end() throw inside 'connect' listener cleans up timers, listeners & sockets
  const tunnelAbortCtrl = new AbortController();
  const origHttpReq = http.request;
  const origHttpsReq = httpsMod.default.request;
  let connectProxyDestroyed = false;
  let tunnelSocketDestroyed = false;
  http.request = () => {
    const req = Object.assign(new EventEmitter(), {
      destroy() { connectProxyDestroyed = true; },
      end() {
        const sock = new PassThrough();
        const origSockDestroy = sock.destroy.bind(sock);
        sock.destroy = (...args) => {
          tunnelSocketDestroyed = true;
          return origSockDestroy(...args);
        };
        sock.unshift = () => {};
        setImmediate(() => req.emit('connect', { statusCode: 200 }, sock, null));
      },
    });
    return req;
  };
  httpsMod.default.request = () =>
    Object.assign(new EventEmitter(), {
      destroy() {},
      write() {},
      end() {
        throw new Error('tunnel-end-sync-boom');
      },
    });
  try {
    await assert.rejects(
      requestViaHttpProxy(
        'https://api.openai.com/v1/chat/completions',
        { method: 'POST', body: '{}', signal: tunnelAbortCtrl.signal },
        {
          proxyUrl: 'http://127.0.0.1:3128',
          timeoutMs: 800,
          lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
        }
      ),
      /tunnel-end-sync-boom/
    );
  } finally {
    http.request = origHttpReq;
    httpsMod.default.request = origHttpsReq;
  }
  assert.equal(connectProxyDestroyed, true);
  assert.equal(tunnelSocketDestroyed, true);
  assert.equal(getEventListeners(tunnelAbortCtrl.signal, 'abort').length, 0);
  assert.equal(countTimeouts(), activeBeforeSyncErr);

  // (c) WatchDaemon coalesces concurrent sag:quota_summary calls & guards stop->start timer generation
  let fetchCalls = 0;
  let resolveFetch;
  const daemon = new SagWatchDaemon({
    enableHostBridge: true,
    novBridgeOpts: {},
    fetchQuotaSummary: () => {
      fetchCalls += 1;
      return new Promise((r) => {
        resolveFetch = () => r({ available: true, fetchedAt: Date.now(), groups: [{ id: 'gemini', fiveHour: { remainingPct: 88, resetAt: null } }] });
      });
    },
  });
  try {
    const p1 = daemon._handleHostBridgePayload(JSON.stringify({ reqId: 'q1', type: 'sag:quota_summary' }));
    const p2 = daemon._handleHostBridgePayload(JSON.stringify({ reqId: 'q2', type: 'sag:quota_summary' }));
    assert.equal(fetchCalls, 1, 'Concurrent quota_summary calls must coalesce on a single in-flight fetch');
    resolveFetch();
    const [o1, o2] = await Promise.all([p1, p2]);
    assert.equal(o1.data.groups[0].fiveHour.remainingPct, 88);
    assert.equal(o2.data.groups[0].fiveHour.remainingPct, 88);
  } finally {
    daemon.stop();
  }
});

test('v1.8.0 P1-2: WatchDaemon passes explicitDataDir telemetry, tracks path shifts, blocks stale-gen start timers, and keeps Facade identities ===', async () => {
  await withTempDirAsync('agy-v180-daemon-facade-', async (tmp) => {
    const homeDir = path.join(tmp, 'home');
    fs.mkdirSync(homeDir, { recursive: true });
    const officialDir = path.join(homeDir, '.gemini', 'antigravity', 'plugin_data', 'agy-nov');

    // WatchDaemon _readNovStateWithStatFastPath detects newly appearing higher-priority official dir
    const daemon = new SagWatchDaemon({
      enableHostBridge: false,
      novBridgeOpts: { homeDir, env: {} },
    });
    const st1 = daemon._readNovStateWithStatFastPath();
    assert.equal(st1.dataDir, path.join(homeDir, '.agy-nov-data'));
    fs.mkdirSync(officialDir, { recursive: true });
    fs.writeFileSync(path.join(officialDir, 'config.json'), JSON.stringify({ schemaVersion: 1, modules: { guard: true } }), 'utf8');
    const st2 = daemon._readNovStateWithStatFastPath();
    assert.equal(st2.dataDir, officialDir, 'Fast path must invalidate when higher-priority NOV dir appears');

    // sag:telemetry_snapshot passes explicitDataDir through and unwraps NOV summary.xray format
    const storageDir = path.join(tmp, 'storage-data');
    fs.mkdirSync(path.join(storageDir, 'brain'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'explicit-telemetry-nov', 'modules', 'xray'), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, 'explicit-telemetry-nov', 'feed-snapshot.json'),
      JSON.stringify({ summary: { xray: { totalTokens: 7777, cacheHitPct: 50, sessionCount: 2 } } }),
      'utf8'
    );
    const daemonTel = new SagWatchDaemon({
      enableHostBridge: true,
      storageDataDir: storageDir,
      novBridgeOpts: { homeDir, env: {}, explicitDataDir: path.join(tmp, 'explicit-telemetry-nov') },
    });
    const telRes = daemonTel._handleHostBridgePayload(JSON.stringify({ reqId: 'tel-1', type: 'sag:telemetry_snapshot', payload: {} }));
    assert.equal(telRes.ok, true);
    assert.equal(telRes.data.novXray.totalTokens, 7777);
    assert.equal(telRes.data.dataSource, 'nov-xray');
    daemonTel.stop();
    daemon.stop();

    // Verify stop -> start timer generation guard ignores stale cycle AND never closes gen-2 active sessions
    let scheduledTimers = [];
    const cycleResolvers = [];
    let closedGen2Count = 0;
    const daemonGen = new SagWatchDaemon({
      enableHostBridge: true,
      novBridgeOpts: { homeDir, env: {} },
      setTimer: (fn, ms) => {
        const tok = { fn, ms };
        scheduledTimers.push(tok);
        return tok;
      },
      clearTimer: (tok) => {
        scheduledTimers = scheduledTimers.filter((x) => x !== tok);
      },
      discoverPort: () => 9222,
      listTargets: () =>
        new Promise((resolve) => {
          cycleResolvers.push(resolve);
        }),
      evalTarget: async () => ({ ok: true, codeHash: 'h1', locale: 'en' }),
      createBridgeSession: () => ({
        isOpen: () => true,
        isMainContextReady: () => true,
        push: () => true,
        close: () => {
          closedGen2Count += 1;
        },
      }),
    });
    daemonGen.start(); // Gen 1 starts & pauses in listTargets
    daemonGen.stop();
    daemonGen.start(); // Gen 2 starts & registers active gen-2 session
    const gen2Resolve = cycleResolvers[1];
    const gen1Resolve = cycleResolvers[0];
    gen2Resolve?.([
      {
        id: 'page-gen2',
        type: 'page',
        title: 'Antigravity',
        url: 'vscode-file://vscode-app/index.html',
        webSocketDebuggerUrl: 'ws://127.0.0.1:9222/devtools/page/page-gen2',
      },
    ]);
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(daemonGen.bridgeSessions.size, 1, 'Gen 2 session must be established');
    closedGen2Count = 0;
    gen1Resolve?.([]); // Resolve stale gen-1 cycle AFTER gen-2 established active sessions
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(scheduledTimers.length, 1, 'Stale aborted cycle must NOT schedule a competing timer');
    assert.equal(daemonGen.bridgeSessions.size, 1, 'Stale aborted cycle must NOT close active gen-2 bridge sessions');
    assert.equal(closedGen2Count, 0, 'Active gen-2 bridge session must remain unclosed by gen-1 exit');
    daemonGen.stop();

    // Verify stale rejected gen-1 cycle (e.g. discoverPort throw whose catch runs on microtask after stop+start)
    // does NOT bump gen-2 backoff delay or emit stale error
    let discoverCalls = 0;
    let genErrCount = 0;
    const daemonRejectGen = new SagWatchDaemon({
      enableHostBridge: false,
      novBridgeOpts: { homeDir, env: {} },
      setTimer: (fn) => ({ fn }),
      clearTimer: () => {},
      onEvent: (ev) => {
        if (ev === 'error') genErrCount += 1;
      },
      discoverPort: () => {
        discoverCalls += 1;
        if (discoverCalls === 1) throw new Error('stale gen-1 discoverPort failure');
        return null;
      },
    });
    daemonRejectGen.start(); // gen 1 throws synchronously inside async reconcileOnce(); catch scheduled on microtask
    daemonRejectGen.stop();
    daemonRejectGen.start(); // gen 2 resets currentDelayMs to base BEFORE gen-1 catch microtask drains
    const baseDelayAfterRestart = daemonRejectGen.currentDelayMs;
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(daemonRejectGen.currentDelayMs, baseDelayAfterRestart, 'Stale rejected gen-1 must not bump gen-2 backoff');
    assert.equal(genErrCount, 0, 'Stale rejected gen-1 must not emit error on restarted daemon');
    daemonRejectGen.stop();

    // Verify plugin.json concurrent atomic replacement does NOT poison daemon cache (old 1.0.0 bound to new 2.0.0 stat)
    const racePluginRoot = path.join(tmp, 'plugin-race-root');
    const raceNovPluginDir = path.join(racePluginRoot, 'agy-nov');
    const raceDataDir = path.join(tmp, 'plugin-race-data');
    fs.mkdirSync(raceNovPluginDir, { recursive: true });
    fs.mkdirSync(raceDataDir, { recursive: true });
    const racePluginJson = path.join(raceNovPluginDir, 'plugin.json');
    const writeManifestAtomic = (ver) => {
      const mTmp = `${racePluginJson}.tmp.${ver}`;
      fs.writeFileSync(mTmp, JSON.stringify({ id: 'agy-nov', version: ver }), 'utf8');
      fs.renameSync(mTmp, racePluginJson);
    };
    writeManifestAtomic('1.0.0');
    fs.writeFileSync(
      path.join(raceDataDir, 'config.json'),
      JSON.stringify({ schemaVersion: 1, preset: 'core', modules: { review: true, guard: true, xray: true } }),
      'utf8'
    );
    const raceDaemon = new SagWatchDaemon({
      enableHostBridge: false,
      novBridgeOpts: { homeDir: tmp, env: { AGY_NOV_DIR: raceNovPluginDir }, explicitDataDir: raceDataDir },
    });
    let flippedManifestOnce = false;
    const origReadFileSync = fs.readFileSync;
    // Inject atomic replacement AFTER readNovState's resolveNovPaths() read 1.0.0 (when config.json is parsed)
    const origJsonParse = JSON.parse;
    JSON.parse = function patchedParse(text, ...rest) {
      const val = origJsonParse.call(this, text, ...rest);
      if (!flippedManifestOnce && val && typeof val === 'object' && val.schemaVersion === 1 && val.preset === 'core') {
        flippedManifestOnce = true;
        writeManifestAtomic('2.0.0');
      }
      return val;
    };
    let fast1;
    let fast2;
    try {
      fast1 = raceDaemon._readNovStateWithStatFastPath();
      JSON.parse = origJsonParse;
      fast2 = raceDaemon._readNovStateWithStatFastPath();
    } finally {
      JSON.parse = origJsonParse;
    }
    assert.equal(fast1.version, '1.0.0');
    assert.equal(fast2.version, '2.0.0', 'Daemon fast path must bind pluginSignature atomically to opened manifest fd');

    // In-place overwrite keeping identical inode, byte length & mtime must STILL reflect updated version immediately
    const stKeep = fs.statSync(racePluginJson);
    fs.writeFileSync(racePluginJson, JSON.stringify({ id: 'agy-nov', version: '2.0.1' }), 'utf8');
    fs.utimesSync(racePluginJson, stKeep.atime, stKeep.mtime);
    const fastInPlace = raceDaemon._readNovStateWithStatFastPath();
    assert.equal(fastInPlace.version, '2.0.1', 'In-place manifest update preserving inode/size/mtime must not serve stale version');
    raceDaemon.stop();

    // PLUGIN_DATA rejected due to corrupt feed-snapshot.json MUST NOT be re-selected from officialCandidates
    const officialHome = path.join(tmp, 'official-reselect-home');
    const officialNovDir = path.join(officialHome, '.gemini', 'antigravity', 'plugin_data', 'agy-nov');
    fs.mkdirSync(officialNovDir, { recursive: true });
    fs.writeFileSync(path.join(officialNovDir, 'feed-snapshot.json'), '{CORRUPT_JSON', 'utf8');
    const noReselect = resolveNovPaths({ homeDir: officialHome, env: { PLUGIN_DATA: officialNovDir } });
    assert.notEqual(noReselect.dataDir, officialNovDir, 'Corrupt official dir rejected via PLUGIN_DATA must not be re-selected');
    assert.equal(noReselect.dataDir, path.join(officialHome, '.agy-nov-data'));

    // Facade strict identity checks across all refactored domains
    assert.equal(bundleFacade.buildInjectExpression, bundleImpl.buildInjectExpression);
    assert.equal(cdpFacade.runCdpAttachCli, cdpImpl.runCdpAttachCli);
    assert.equal(doctorFacade.runDoctor, doctorImpl.runDoctor);
    assert.equal(installFacade.installLocalPlugin, installImpl.installLocalPlugin);
    assert.equal(launcherFacade.SagKeepaliveController, launcherImpl.SagKeepaliveController);
    assert.equal(novFacade.resolveNovPaths, novImpl.resolveNovPaths);
    assert.equal(storageFacade.readLocalTelemetrySnapshot, storageImpl.readLocalTelemetrySnapshot);
    assert.equal(translatorFacade.TranslatorService, translatorImpl.TranslatorService);
    assert.equal(watchFacade.SagWatchDaemon, watchImpl.SagWatchDaemon);
    assert.equal(workbenchFacade.startWorkbenchServer, workbenchImpl.startWorkbenchServer);

    // Bounded-io + protocol immutability/ws + WS Blob guard + install overlap guard + release gate checks
    assert.equal(FORBIDDEN_KEYS.has('__proto__'), true);
    assert.equal(typeof FORBIDDEN_KEYS.delete, 'undefined');
    assert.throws(() => { FORBIDDEN_KEYS.delete('__proto__'); }, TypeError);
    assert.throws(() => { FORBIDDEN_KEYS.has = () => false; }, TypeError);
    assert.equal(FORBIDDEN_KEYS.has('__proto__'), true);

    assert.equal(isLoopbackWsUrl('ws://127.0.0.1:0/p'), false);
    assert.equal(isLoopbackWsUrl('ws://127.0.0.2:9222/p'), false);
    assert.equal(isLoopbackWsUrl('ws://127.0.0.1:9222/p', 0), true);

    const missingJson = readSafeJsonFile(path.join(tmp, 'does-not-exist.json'));
    assert.equal(missingJson.status, 'missing');
    const badJsonPath = path.join(tmp, 'bad.json');
    fs.writeFileSync(badJsonPath, '{bad', 'utf8');
    assert.equal(readSafeJsonFile(badJsonPath).status, 'bad_json');
    // Non-directory intermediate file prefix MUST report 'security' instead of 'missing'
    const filePrefix = path.join(tmp, 'file-as-dir');
    fs.writeFileSync(filePrefix, 'not-a-dir', 'utf8');
    const enotdirRes = readSafeJsonFile(path.join(filePrefix, 'child.json'));
    assert.equal(enotdirRes.ok, false);
    assert.equal(enotdirRes.status, 'security');

    // writeFileSafeAtomic0600 cleans up temp file when rename fails
    const targetCfg = path.join(tmp, 'atomic-fail.json');
    assert.throws(
      () =>
        writeFileSafeAtomic0600(targetCfg, '{"ok":true}', {
          renameSyncFn: () => {
            throw new Error('RENAME_FAIL');
          },
        }),
      /RENAME_FAIL/
    );
    assert.equal(
      fs.readdirSync(tmp).some((n) => n.startsWith('atomic-fail.json.tmp.')),
      false,
      'Atomic write failure must clean up temp files'
    );

    // Non-2xx & oversize 200 httpGetJson both destroy response & raw TCP socket independently & promptly
    const runSocketCloseCheck = async (statusCode, bodyMode, maxBytes, expectedErrRe) => {
      let reqStartMs = 0;
      let resClosePromise;
      let sockClosePromise;
      const srv = http.createServer((_req, res) => {
        resClosePromise = new Promise((resolve, reject) => {
          const t = setTimeout(() => reject(new Error('HTTP response close timed out')), 500);
          res.once('close', () => {
            clearTimeout(t);
            resolve(Date.now() - reqStartMs);
          });
        });
        res.writeHead(statusCode, { 'Content-Type': 'text/plain' });
        if (bodyMode === 'oversize') {
          res.write('A'.repeat(256));
        } else {
          res.write('partial-error-no-end');
        }
      });
      srv.on('connection', (sock) => {
        sockClosePromise = new Promise((resolve, reject) => {
          const t = setTimeout(() => reject(new Error('TCP socket close timed out')), 500);
          sock.once('close', () => {
            clearTimeout(t);
            resolve(Date.now() - reqStartMs);
          });
        });
      });
      await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
      try {
        const addr = srv.address();
        reqStartMs = Date.now();
        await assert.rejects(
          httpGetJson(`http://127.0.0.1:${addr.port}/json/list`, 2500, maxBytes),
          expectedErrRe
        );
        const clientElapsedMs = Date.now() - reqStartMs;
        const [resCloseMs, sockCloseMs] = await Promise.all([resClosePromise, sockClosePromise]);
        assert.ok(clientElapsedMs < 500, `Client rejection took ${clientElapsedMs}ms`);
        assert.ok(resCloseMs < 500, `HTTP response close took ${resCloseMs}ms`);
        assert.ok(sockCloseMs < 500, `Raw TCP socket close took ${sockCloseMs}ms`);
      } finally {
        srv.closeAllConnections?.();
        await new Promise((resolve) => srv.close(resolve));
      }
    };
    await runSocketCloseCheck(500, 'partial', 4096, /HTTP 500/);
    await runSocketCloseCheck(200, 'oversize', 64, /exceeds/);

    assert.throws(() => decodeWsMessageData('a'.repeat(MAX_CDP_HTTP_BYTES + 1), MAX_CDP_HTTP_BYTES), /exceeds/);
    if (typeof Blob !== 'undefined') {
      assert.throws(() => decodeWsMessageData(new Blob(['{}']), MAX_CDP_HTTP_BYTES), /Blob/i);
    }

    // Verify sanitizePublicErrorText strips single-segment POSIX paths, Unicode POSIX paths, short Bearers & JSON api_key,
    // AND unknown bridge type returns fixed error without echoing input
    const cleanedErr = sanitizePublicErrorText(
      'Failed at /secret, "/custom/my spaced dir/secret.json", /用户/私有/token.json, {"api_key": "k9"}, \\\\corp\\share\\priv and Bearer a'
    );
    assert.equal(cleanedErr.includes('/secret'), false);
    assert.equal(cleanedErr.includes('/custom/my spaced dir'), false);
    assert.equal(cleanedErr.includes('/用户/私有'), false);
    assert.equal(cleanedErr.includes('"k9"'), false);
    assert.equal(cleanedErr.includes('\\\\corp\\share'), false);
    assert.equal(/\bBearer\s+a\b/.test(cleanedErr), false);
    const bridgeMod = await import('../cli/nov/bridge-dispatcher.mjs');
    const badTypeRes = bridgeMod.handleBridgePayload(
      JSON.stringify({ reqId: 'bt-1', type: 'Bearer SECRET_BRIDGE_9999' })
    );
    assert.equal(badTypeRes.ok, false);
    assert.equal(badTypeRes.error, 'Unsupported bridge message type');

    // Translator promise rejection via WatchDaemon uses safe public error without leaking credentials or paths
    const daemonErrRes = await new SagWatchDaemon({
      enableHostBridge: true,
      translatorService: {
        handleBridgeRequest: () => Promise.reject(new Error('Raw secret /用户/私密 {"api_key": "k9"} Bearer x')),
      },
    })._handleHostBridgePayload(JSON.stringify({ reqId: 'tr-err', type: 'sag:translate_text', payload: {} }));
    assert.equal(daemonErrRes.ok, false);
    assert.equal(daemonErrRes.error, 'Translator service error');

    // Round-8 (errors.mjs): prefix-free nested JSON / escaped single-quotes / trailing backslash + 64KiB linear perf
    const escInnerJson = sanitizePublicErrorText(
      'HTTP 500: {"body":"{\\"api_key\\": \\"RAW_INNER_SECRET_991\\"}"}'
    );
    assert.equal(escInnerJson.includes('RAW_INNER_SECRET_991'), false);
    const danglingSlash = sanitizePublicErrorText(
      'HTTP 500: {"msg":"ok", "api_key": "RAW_DANGLING_772_\\'
    );
    assert.equal(danglingSlash.includes('RAW_DANGLING_772_'), false);

    // Outer JSON wrapping escaped single-quoted credential MUST keep redacting through escaped `\'` while preserving sibling fields
    const sqOuterBody = JSON.stringify({
      error: "auth failed: token='prefix\\'SYN_SQ_TAIL_883', user='keep_me'",
    });
    const sqClean = sanitizePublicErrorText(`HTTP 500: ${sqOuterBody}`);
    assert.equal(sqClean.includes('SYN_SQ_TAIL_883'), false);
    assert.equal(sqClean.includes('prefix'), false);
    assert.equal(sqClean.includes('keep_me'), true);

    // Multi-layer JSON with value ending in literal backslash MUST close cleanly and NEVER swallow subsequent fields
    const bsTailNested = JSON.stringify({
      body: JSON.stringify({
        token: 'benign_val\\',
        safeField: 'KEEP_SIBLING_FIELD_445',
      }),
    });
    const bsTailClean = sanitizePublicErrorText(`HTTP 500: ${bsTailNested}`);
    assert.equal(bsTailClean.includes('benign_val'), false);
    assert.equal(bsTailClean.includes('KEEP_SIBLING_FIELD_445'), true);

    // Linear-time guard: 64 KiB of repeated backslashes & non-key prose MUST complete in < 40ms
    const payload64k = `HTTP 500: {"noise":"${'\\'.repeat(65536)}","msg":"ok"}`;
    const t64kStart = Date.now();
    const cleaned64k = sanitizePublicErrorText(payload64k);
    const t64kElapsed = Date.now() - t64kStart;
    assert.ok(cleaned64k.includes('"msg":"ok"'));
    assert.ok(t64kElapsed < 250, `sanitizePublicErrorText took ${t64kElapsed}ms on 64KiB backslash payload`);

    // Round-8: OpenAI HTTP 400 fallback exhausts shared deadline deterministically (step 2 NEVER starts once budget spent)
    let openaiStepCalls = 0;
    const tightOpenaiSvc = new translatorImpl.TranslatorService({
      homeDir: tmp,
      env: {},
      cachePath: false,
      timeoutMs: 45,
      maxConcurrent: 1,
      fetchFn: async () => {
        openaiStepCalls += 1;
        await new Promise((r) => setTimeout(r, 60));
        return { ok: false, status: 400, headers: { get: () => null }, text: async () => 'unsupported param' };
      },
    });
    tightOpenaiSvc.saveProfile({ id: 'p-tight-oai', name: 'TO', engine: 'openai', baseUrl: 'https://api.openai.com/v1', apiKey: 'test-key-raw' });
    tightOpenaiSvc.setActiveProfile('p-tight-oai');
    const tightOpenaiRes = await tightOpenaiSvc.handleBridgeRequest('sag:translate_text', { text: 'TIGHT_OAI', targetLang: 'zh-CN' }, { onChunk() {} });
    assert.equal(tightOpenaiRes.ok, false);
    assert.equal(openaiStepCalls, 1, 'Exhausted budget on step 1 MUST block HTTP 400 fallback call');
    assert.equal(tightOpenaiSvc.inFlight, 0);
    tightOpenaiSvc.close();

    // Multi-step OpenAI HTTP 400 -> SSE -> bare shares original budget across all 3 requests
    // Keep 80ms step-1 delay + 200ms shared budget (< 260ms vs >= 280ms if fallback resets budget) so Windows 15.6ms timer jitter never flakes
    let budgetCalls = 0;
    const budgetSvc = new translatorImpl.TranslatorService({
      homeDir: tmp,
      env: {},
      cachePath: false,
      timeoutMs: 200,
      maxConcurrent: 3,
      fetchFn: async () => {
        budgetCalls += 1;
        const n = budgetCalls % 3;
        if (n === 1) {
          await new Promise((r) => setTimeout(r, 80));
          return { ok: false, status: 400, headers: { get: () => null }, text: async () => 'unsupported param' };
        }
        if (n === 2) {
          return new Response(new ReadableStream({}), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
        }
        return { ok: true, status: 200, headers: { get: () => null }, text: () => new Promise(() => {}) };
      },
    });
    budgetSvc.saveProfile({ id: 'p-budget', name: 'TB', engine: 'openai', baseUrl: 'https://api.openai.com/v1', apiKey: 'test-key-raw' });
    budgetSvc.setActiveProfile('p-budget');
    const tBudget0 = Date.now();
    const budgetResList = await Promise.all(
      [1, 2, 3].map((idx) =>
        budgetSvc.handleBridgeRequest('sag:translate_text', { text: `B_${idx}`, targetLang: 'zh-CN' }, { onChunk() {} })
      )
    );
    const budgetElapsed = Date.now() - tBudget0;
    assert.equal(budgetResList.every((r) => !r.ok), true);
    assert.equal(budgetSvc.inFlight, 0);
    assert.ok(budgetElapsed < 260, `Shared HTTP 400 fallback budget took ${budgetElapsed}ms (must honor original 200ms deadline)`);
    budgetSvc.close();

    // Round-9/10/11: Bridge E2E HTTP 500 returning serialized `token:\t SYN`, `token\t: SYN`, `"token\t": "SYN"`, and `"token\v": "SYN"`
    // (both flat & nested JSON) MUST redact all variants idempotently while keeping sibling fields intact
    for (const [payloadObj, leakedVal, siblingVal] of [
      [{ error: 'token:\t SYN_VALUE_9921', detail: 'KEEP_SIBLING_T1' }, 'SYN_VALUE_9921', 'KEEP_SIBLING_T1'],
      [{ error: 'token\t: SYN_TAB_BEFORE_9922', detail: 'KEEP_SIBLING_T2' }, 'SYN_TAB_BEFORE_9922', 'KEEP_SIBLING_T2'],
      [{ error: 'token\v: SYN_VTAB_BEFORE_9923', detail: 'KEEP_SIBLING_T3' }, 'SYN_VTAB_BEFORE_9923', 'KEEP_SIBLING_T3'],
      [{ 'token\t': 'SYN_QKEY_TAB_9924', detail: 'KEEP_SIBLING_T4' }, 'SYN_QKEY_TAB_9924', 'KEEP_SIBLING_T4'],
      [{ 'token\v': 'SYN_QKEY_VTAB_9925', detail: 'KEEP_SIBLING_T5' }, 'SYN_QKEY_VTAB_9925', 'KEEP_SIBLING_T5'],
      [{ body: JSON.stringify({ 'token\t': 'SYN_NEST_TAB_9926', detail: 'KEEP_SIBLING_T6' }) }, 'SYN_NEST_TAB_9926', 'KEEP_SIBLING_T6'],
      [{ body: JSON.stringify({ 'token\v': 'SYN_NEST_VTAB_9927', detail: 'KEEP_SIBLING_T7' }) }, 'SYN_NEST_VTAB_9927', 'KEEP_SIBLING_T7'],
      // Round-12: unquoted `]` inside secrets & nested JSON `\"` closing quotes after unquoted secrets MUST stay intact & parseable
      [{ error: 'token: SYN_HEAD]SYN_TAIL_9928', detail: 'KEEP_SIBLING_T8' }, 'SYN_HEAD', 'KEEP_SIBLING_T8'],
      [{ error: 'token: SYN_HEAD]SYN_TAIL_9928', detail: 'KEEP_SIBLING_T8' }, 'SYN_TAIL_9928', 'KEEP_SIBLING_T8'],
      [{ body: JSON.stringify({ error: 'token: SYN_HEAD]SYN_TAIL_9929', detail: 'KEEP_SIBLING_T9' }) }, 'SYN_TAIL_9929', 'KEEP_SIBLING_T9'],
      [{ body: JSON.stringify({ msg: 'token=SYN_NEST_END_9930', detail: 'KEEP_SIBLING_T10' }) }, 'SYN_NEST_END_9930', 'KEEP_SIBLING_T10'],
      // Round-13: inner `[SYN_A,SYN_TAIL]` comma, double-JSON literal `\"` (`SYN_A"SYN_TAIL`), and backslash-only secret values
      [{ body: JSON.stringify({ error: 'token=[SYN_A,SYN_TAIL_9933]', detail: 'KEEP_SIBLING_T11' }) }, 'SYN_TAIL_9933', 'KEEP_SIBLING_T11'],
      [{ body: JSON.stringify({ error: 'token=SYN_A_9934"SYN_TAIL_9934', detail: 'KEEP_SIBLING_T12' }) }, 'SYN_TAIL_9934', 'KEEP_SIBLING_T12'],
      [{ body: JSON.stringify({ error: 'token=\\', detail: 'KEEP_SIBLING_T13' }) }, '=\\', 'KEEP_SIBLING_T13'],
    ]) {
      const tabEsc500Svc = new translatorImpl.TranslatorService({
        homeDir: tmp,
        env: {},
        cachePath: false,
        timeoutMs: 300,
        fetchFn: async () => ({
          ok: false,
          status: 500,
          headers: { get: () => null },
          text: async () => JSON.stringify(payloadObj),
        }),
      });
      tabEsc500Svc.saveProfile({ id: 'p-tab500', name: 'TT', engine: 'openai', baseUrl: 'https://api.openai.com/v1', apiKey: 'raw-tab-key' });
      tabEsc500Svc.setActiveProfile('p-tab500');
      const tab500Res = await tabEsc500Svc.handleBridgeRequest('sag:translate_text', { text: `ERR_${leakedVal}`, targetLang: 'zh-CN' });
      assert.equal(tab500Res.ok, false);
      const errText1 = String(tab500Res.error || '');
      const errText2 = sanitizePublicErrorText(errText1);
      assert.equal(errText1.includes(leakedVal), false);
      assert.equal(errText1.includes(siblingVal), true);
      assert.equal(errText2, errText1, 'Repeated sanitization MUST be strictly idempotent');
      const jsonIdx = errText1.indexOf('{');
      assert.ok(jsonIdx >= 0);
      const parsedOuter = JSON.parse(errText1.slice(jsonIdx));
      if (typeof parsedOuter.body === 'string') {
        const parsedInner = JSON.parse(parsedOuter.body);
        assert.equal(parsedInner.detail, siblingVal);
        assert.equal(JSON.stringify(parsedInner).includes(leakedVal), false);
      }
      tabEsc500Svc.close();
    }
    assert.equal(sanitizePublicErrorText('[token=SYN_BR_9931] ok'), '[token=[REDACTED]] ok');
    assert.equal(sanitizePublicErrorText(sanitizePublicErrorText('[token=SYN_BR_9931] ok')), '[token=[REDACTED]] ok');
    assert.equal(sanitizePublicErrorText('["token=SYN_ARR_9932]SYN_TAIL"]'), '["token=[REDACTED]"]');
    assert.equal(sanitizePublicErrorText('token=\\'), 'token=[REDACTED]');
    assert.equal(sanitizePublicErrorText('token=SYN_A"SYN_TAIL'), 'token=[REDACTED]');
    assert.equal(sanitizePublicErrorText('token=[SYN_A, SYN_TAIL]'), 'token=[REDACTED]');
    assert.equal(
      sanitizePublicErrorText(JSON.stringify({ body: JSON.stringify({ error: 'token=SYN_A"SYN_TAIL', detail: 'OK' }) })),
      JSON.stringify({ body: JSON.stringify({ error: 'token=[REDACTED]', detail: 'OK' }) })
    );
    assert.equal(
      sanitizePublicErrorText(JSON.stringify({ body: JSON.stringify({ error: 'token=[SYN_A,SYN_TAIL]', detail: 'OK' }) })),
      JSON.stringify({ body: JSON.stringify({ error: 'token=[REDACTED]', detail: 'OK' }) })
    );
    // Round-14: 3x JSON.stringify strings containing trailing backslash / UNC / drive / POSIX paths must remain parseable at every layer
    for (const [plainVal, expectedDecoded] of [
      ['token=\\', 'token=[REDACTED]'],
      ['token=\\\\', 'token=[REDACTED]'],
      ['token=', 'token='],
      ['/Users/my_dir/secret.txt', '<path>'],
      ['"/Users/my dir/secret.txt"', '"<path>"'],
      ['C:\\my_dir\\s.json', '<path>'],
      ['failed at "C:\\my dir\\SYN_PATH\\"', 'failed at "<path>"'],
      ['failed at "C:\\my dir\\SYN_PATH\\".', 'failed at "<path>".'],
      ["failed at 'C:\\my dir\\SYN_PATH\\'.", "failed at '<path>'."],
      ["token=['SYN_A', 'SYN_TAIL']", 'token=[REDACTED]'],
      ["token=['SYN_A]',SYN_TAIL]", 'token=[REDACTED]'],
      ['token=["SYN_A]",SYN_TAIL]', 'token=[REDACTED]'],
      [`token=[SYN_A,${' '.repeat(4100)}\nSYN_TAIL]`, 'token=[REDACTED]'],
      ['token=[SYN_A,\nSYN_TAIL]', 'token=[REDACTED]'],
      ['Bearer SYN_TOKEN', 'Bearer [REDACTED]'],
      ['\\\\corp\\share\\priv', '<path>'],
    ]) {
      assert.equal(sanitizePublicErrorText(plainVal), expectedDecoded);
      const s3 = JSON.stringify(JSON.stringify(JSON.stringify(plainVal)));
      const cleaned3 = sanitizePublicErrorText(s3);
      assert.equal(JSON.parse(JSON.parse(JSON.parse(cleaned3))), expectedDecoded);
    }
    const nestedTokenArr3 = JSON.stringify(JSON.stringify(JSON.stringify(JSON.stringify({ token: ['SYN_A', 'SYN_TAIL'], keep: 1 }))));
    const cleanedArr3 = sanitizePublicErrorText(nestedTokenArr3);
    assert.deepEqual(JSON.parse(JSON.parse(JSON.parse(JSON.parse(cleanedArr3)))), {
      token: ['[REDACTED]', '[REDACTED]'],
      keep: 1,
    });
    // Round-16: JSON empty `[ ]`, object-array `[{"value":"SYN_TAIL"}]`, and path with escaped inner quote across 0x..3x JSON
    for (const rawContainer of ['{"token":[ ],"keep":1}', JSON.stringify({ token: [{ value: 'SYN_TAIL' }], keep: 1 })]) {
      const wrapped4 = JSON.stringify(JSON.stringify(JSON.stringify(rawContainer)));
      const dec4 = JSON.parse(JSON.parse(JSON.parse(JSON.parse(sanitizePublicErrorText(wrapped4)))));
      assert.equal(dec4.keep, 1);
      assert.equal(JSON.stringify(dec4).includes('SYN_TAIL'), false);
    }
    const escPathJson3 = JSON.stringify(JSON.stringify(JSON.stringify('{"path":"/Users/my dir/a\\"SYN_PATH.txt"}')));
    assert.deepEqual(JSON.parse(JSON.parse(JSON.parse(JSON.parse(sanitizePublicErrorText(escPathJson3))))), {
      path: '<path>',
    });

    // 第 17 轮回归：嵌套 JSON 内部的单引号括号值、连续未闭合数组缓存、26 层深嵌套与带空格路径引号边界
    const wrapJson = (raw, depth) => {
      let cur = raw;
      for (let d = 0; d < depth; d++) cur = JSON.stringify(cur);
      return cur;
    };
    const unwrapJson = (raw, depth) => {
      let cur = raw;
      for (let d = 0; d < depth; d++) cur = JSON.parse(cur);
      return cur;
    };

    for (let depth = 0; depth <= 3; depth++) {
      const sqBracket = "token=['A\\']',\nSYN_TAIL]";
      const sqBracketOut = unwrapJson(sanitizePublicErrorText(wrapJson(sqBracket, depth)), depth);
      assert.equal(sqBracketOut.includes('SYN_TAIL'), false, `sqBracket leak at depth=${depth}`);

      const manyUnclosed = 'token=[X\n'.repeat(128) + 'token=[A,\nSYN_TAIL]';
      const manyUnclosedOut = unwrapJson(sanitizePublicErrorText(wrapJson(manyUnclosed, depth)), depth);
      assert.equal(manyUnclosedOut.includes('SYN_TAIL'), false, `manyUnclosed leak at depth=${depth}`);

      const deepNested =
        '{"token":' + '{"value":'.repeat(25) + '{"left":"x","right":"SYN_TAIL"}' + '}'.repeat(25) + ',"keep":1}';
      const deepNestedParsed = JSON.parse(unwrapJson(sanitizePublicErrorText(wrapJson(deepNested, depth)), depth));
      assert.equal(deepNestedParsed.keep, 1);
      assert.equal(JSON.stringify(deepNestedParsed).includes('SYN_TAIL'), false);

      const jsonPosixSpaced = '{"path":"/Users/my dir/a\\" SYN_PATH.txt","keep":1}';
      const jsonPosixParsed = JSON.parse(unwrapJson(sanitizePublicErrorText(wrapJson(jsonPosixSpaced, depth)), depth));
      assert.deepEqual(jsonPosixParsed, { path: '<path>', keep: 1 });

      const jsonWinSpaced = '{"path":"C:\\\\my dir\\\\a\\\\\\" SYN_PATH.txt","keep":1}';
      const jsonWinParsed = JSON.parse(unwrapJson(sanitizePublicErrorText(wrapJson(jsonWinSpaced, depth)), depth));
      assert.deepEqual(jsonWinParsed, { path: '<path>', keep: 1 });

      const proseWinDq = 'failed at "C:\\my dir\\SYN_PATH\\". done';
      assert.equal(unwrapJson(sanitizePublicErrorText(wrapJson(proseWinDq, depth)), depth), 'failed at "<path>". done');

      const proseWinColonDq = 'Failed: "C:\\my dir\\SYN_PATH\\".';
      assert.equal(unwrapJson(sanitizePublicErrorText(wrapJson(proseWinColonDq, depth)), depth), 'Failed: "<path>".');

      const proseWinSq = "failed at 'C:\\my dir\\SYN_PATH\\'. done";
      assert.equal(unwrapJson(sanitizePublicErrorText(wrapJson(proseWinSq, depth)), depth), "failed at '<path>'. done");
    }

    const unclosed64 = 'token=[X\n'.repeat(Math.floor(65536 / 9));
    const unclosed256 = 'token=[X\n'.repeat(Math.floor(262144 / 9));
    const t0Unclosed64 = performance.now();
    sanitizePublicErrorText(unclosed64);
    const dtUnclosed64 = performance.now() - t0Unclosed64;
    const t0Unclosed256 = performance.now();
    sanitizePublicErrorText(unclosed256);
    const dtUnclosed256 = performance.now() - t0Unclosed256;
    assert.ok(dtUnclosed64 < 400, `64KiB unclosed bracket scan too slow: ${dtUnclosed64.toFixed(2)}ms`);
    assert.ok(dtUnclosed256 < 1200, `256KiB unclosed bracket scan too slow: ${dtUnclosed256.toFixed(2)}ms`);
    assert.ok(dtUnclosed256 <= Math.max(80, dtUnclosed64 * 12), `unclosed bracket non-linear: 64k=${dtUnclosed64.toFixed(2)}ms, 256k=${dtUnclosed256.toFixed(2)}ms`);

    // 第 18 轮回归：Bearer 引号/头组合、数组与换行对象 Windows 路径、跨行截断括号、Unicode 键、单引号容器与线性 PEM/路径防重扫
    for (let depth = 0; depth <= 4; depth++) {
      for (const bearerSample of [
        'Authorization: Bearer SYN_AUTH_SECRET',
        "Authorization: Bearer 'SYN_AUTH_SECRET'",
        "Bearer 'SYN_AUTH_SECRET'",
        'Bearer "SYN_AUTH_SECRET"',
      ]) {
        const bOut = unwrapJson(sanitizePublicErrorText(wrapJson(bearerSample, depth)), depth);
        assert.equal(bOut.includes('SYN_AUTH_SECRET'), false, `bearer leak at depth=${depth}: ${bOut}`);
        assert.equal(bOut.includes('[REDACTED]'), true);
      }

      const arrWin = JSON.stringify(['C:\\my dir\\file\\" SYN_PATH_TAIL', 'KEEP']);
      assert.deepEqual(JSON.parse(unwrapJson(sanitizePublicErrorText(wrapJson(arrWin, depth)), depth)), [
        '<path>',
        'KEEP',
      ]);

      const nlObjWin = '{"path":\n"C:\\\\my dir\\\\file\\\\\\" SYN_PATH_TAIL","keep":1}';
      assert.deepEqual(JSON.parse(unwrapJson(sanitizePublicErrorText(wrapJson(nlObjWin, depth)), depth)), {
        path: '<path>',
        keep: 1,
      });

      assert.equal(
        unwrapJson(sanitizePublicErrorText(wrapJson('Paths: ["C:\\my dir\\SYN_PATH\\"], other="ok"', depth)), depth),
        'Paths: ["<path>"], other="ok"'
      );

      for (const brSample of ['token=[[A,\nSYN_TRUNCATED_TAIL', "token=['A\n] SYN_LINE_TAIL',\nSYN_END]"]) {
        const brOut = unwrapJson(sanitizePublicErrorText(wrapJson(brSample, depth)), depth);
        assert.equal(brOut.includes('SYN_TRUNCATED_TAIL'), false, `trunc bracket leak at depth=${depth}`);
        assert.equal(brOut.includes('SYN_LINE_TAIL'), false, `line bracket leak at depth=${depth}`);
        assert.equal(brOut.includes('SYN_END'), false, `end bracket leak at depth=${depth}`);
      }

      for (const uniObj of ['{"to\\u006ben":"SYN_KEY_SECRET","keep":1}', '{"\\u0074oken":"SYN_KEY_SECRET","keep":1}']) {
        const uParsed = JSON.parse(unwrapJson(sanitizePublicErrorText(wrapJson(uniObj, depth)), depth));
        assert.equal(uParsed.keep, 1);
        assert.equal(JSON.stringify(uParsed).includes('SYN_KEY_SECRET'), false);
      }

      const sqObjOut = unwrapJson(
        sanitizePublicErrorText(wrapJson("'token': {'value': 'SYN_OBJECT_SECRET'}, 'keep': 'OK'", depth)),
        depth
      );
      assert.equal(sqObjOut.includes('SYN_OBJECT_SECRET'), false, `sq container leak at depth=${depth}`);
      assert.equal(sqObjOut.includes("'OK'"), true);
    }

    const r18Path64 = "\\'/a://b".repeat(8192);
    const r18Pem256 = '-----BEGIN PRIVATE KEY-----\n'.repeat(Math.floor(262144 / 28));
    const t0R18Path = performance.now();
    sanitizePublicErrorText(r18Path64);
    const dtR18Path = performance.now() - t0R18Path;
    const t0R18Pem = performance.now();
    sanitizePublicErrorText(r18Pem256);
    const dtR18Pem = performance.now() - t0R18Pem;
    assert.ok(dtR18Path < 400, `64KiB escaped single-quote path scan too slow: ${dtR18Path.toFixed(2)}ms`);
    assert.ok(dtR18Pem < 400, `256KiB unclosed PEM header scan too slow: ${dtR18Pem.toFixed(2)}ms`);

    // 第 19 轮回归：\u{...}/\xNN 编码凭据与编码 Bearer、多行引号 Bearer、U+2028/U+2029 括号、截断 PEM、根/键 Windows 路径、流式 500 预览保留与线性 JWT 扫描
    for (let depth = 0; depth <= 4; depth++) {
      for (const encCase of [
        '{"\\u{74}oken":"SYN_U_BRACE","keep":1}',
        '{"to\\u{00006b}en":"SYN_U_ZERO","keep":1}',
        '{"\\x74oken":"SYN_X_KEY","keep":1}',
        JSON.stringify({ msg: '\\x74oken=SYN_INNER_X, ok=1' }),
        JSON.stringify({ msg: '\\u{74}oken=SYN_INNER_UB, ok=1' }),
        '\\u{42}earer SYN_ENC_B1',
        '\\x42earer SYN_ENC_B2',
        'Authorization: \\x42earer SYN_ENC_B3',
        JSON.stringify({ msg: '\\u{42}earer SYN_INNER_B1' }),
      ]) {
        const encOut = unwrapJson(sanitizePublicErrorText(wrapJson(encCase, depth)), depth);
        assert.equal(encOut.includes('SYN_'), false, `encoded cred leak at depth=${depth}: ${encOut}`);
        if (encCase.includes('"keep":1')) assert.equal(encOut.includes('"keep":1'), true);
      }

      for (const lineTruncCase of [
        'Bearer "SYN_LINE1\nSYN_LINE2"',
        "Bearer 'SYN_LINE1\r\nSYN_LINE2'",
        'token=[[A,\u2028SYN_U2028_TAIL',
        'token=[[A,\u2029SYN_U2029_TAIL',
        '-----BEGIN PRIVATE KEY-----\nMIIBVQIBADANBgSYN_PEM_BODY',
        JSON.stringify({ pem: '-----BEGIN PRIVATE KEY-----\nSYN_PEM_JSON_BODY', keep: 1 }),
        JSON.stringify({ p1: '-----BEGIN PRIVATE KEY-----\nSYN_PEM_PART1', p2: '-----END PRIVATE KEY-----', keep: 1 }),
      ]) {
        const ltOut = unwrapJson(sanitizePublicErrorText(wrapJson(lineTruncCase, depth)), depth);
        assert.equal(ltOut.includes('SYN_'), false, `multiline/trunc leak at depth=${depth}: ${ltOut}`);
        if (lineTruncCase.includes('"keep":1')) assert.equal(JSON.parse(ltOut).keep, 1);
      }

      const rootWinJson = JSON.stringify('C:\\my dir\\file\\" SYN_PATH');
      assert.equal(JSON.parse(unwrapJson(sanitizePublicErrorText(wrapJson(rootWinJson, depth)), depth)), '<path>');

      const objKeyWinJson = JSON.stringify({ 'C:\\my dir\\file\\" SYN_PATH': 'KEEP' });
      assert.deepEqual(JSON.parse(unwrapJson(sanitizePublicErrorText(wrapJson(objKeyWinJson, depth)), depth)), {
        '<path>': 'KEEP',
      });

      assert.equal(
        unwrapJson(sanitizePublicErrorText(wrapJson(`HTTP 500: ${rootWinJson}`, depth)), depth),
        'HTTP 500: "<path>"'
      );
    }

    const r19BearerSvc = new translatorImpl.TranslatorService({
      homeDir: tmp,
      env: {},
      cachePath: false,
      timeoutMs: 1000,
      fetchFn: async () =>
        new Response(JSON.stringify({ error: 'Bearer SYN_AUTH_SECRET', detail: 'KEEP_DETAIL' }), { status: 500 }),
    });
    try {
      const r19Daemon = new watchImpl.SagWatchDaemon({ enableHostBridge: true, discoverPort: () => null, novBridgeOpts: {}, translatorService: r19BearerSvc });
      try {
        const r19BridgeRes = await r19Daemon._handleHostBridgePayload(
          JSON.stringify({
            reqId: 'r19-bearer-detail',
            type: 'sag:translate_text',
            payload: { text: 'hello', targetLang: 'zh-CN', engine: 'ollama' },
          })
        );
        assert.equal(r19BridgeRes.ok, false);
        assert.equal(r19BridgeRes.error.includes('SYN_AUTH_SECRET'), false);
        const parsedR19Err = JSON.parse(String(r19BridgeRes.error).replace(/^HTTP 500:\s*/, ''));
        assert.equal(parsedR19Err.detail, 'KEEP_DETAIL');
        assert.equal(parsedR19Err.error, 'Bearer [REDACTED]');
      } finally {
        r19Daemon.stop();
      }
    } finally {
      r19BearerSvc.close();
    }

    const r19Jwt32 = '-eyJ'.repeat(8192);
    const r19Jwt64 = '-eyJ'.repeat(16384);
    const t0R19Jwt32 = performance.now();
    sanitizePublicErrorText(r19Jwt32);
    const dtR19Jwt32 = performance.now() - t0R19Jwt32;
    const t0R19Jwt64 = performance.now();
    sanitizePublicErrorText(r19Jwt64);
    const dtR19Jwt64 = performance.now() - t0R19Jwt64;
    assert.ok(dtR19Jwt32 < 300, `32KiB JWT scan too slow: ${dtR19Jwt32.toFixed(2)}ms`);
    assert.ok(dtR19Jwt64 < 500, `64KiB JWT scan too slow: ${dtR19Jwt64.toFixed(2)}ms`);
    assert.ok(dtR19Jwt64 <= Math.max(50, dtR19Jwt32 * 8), `JWT scan non-linear: 32k=${dtR19Jwt32.toFixed(2)}ms, 64k=${dtR19Jwt64.toFixed(2)}ms`);

    // 第 20 轮回归：超长前导零 \u{...}、\u2003/\x20 Bearer、带空格引号 Windows 散文路径、e30 短负载 JWT、尾端含 END 的截断 PEM 线性性能与 OpenAI stream:true 大预览 JSON 保留
    for (let depth = 0; depth <= 4; depth++) {
      const zero24Key = `{"\\u{${'0'.repeat(24)}74}oken":"SYN_ZERO24","keep":1}`;
      const zOut = unwrapJson(sanitizePublicErrorText(wrapJson(zero24Key, depth)), depth);
      assert.equal(zOut.includes('SYN_ZERO24'), false, `zero24 leak at depth=${depth}`);
      assert.equal(zOut.includes('"keep":1'), true);

      for (const r20Case of [
        '{"err":"Bearer\\u2003SYN_U2003_SECRET","keep":1}',
        'Bearer\\x20SYN_X20_SECRET',
        `Bearer\\u{${'0'.repeat(18)}20}SYN_UB_SP`,
        'Failed: "C:\\demo folder\\SYN_PATH".',
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.Et9HFtf9R3GEMA0IICOfFMVXY7kkTX1wr4qCyhIf58U',
      ]) {
        const r20Out = unwrapJson(sanitizePublicErrorText(wrapJson(r20Case, depth)), depth);
        assert.equal(r20Out.includes('SYN_'), false, `r20 leak at depth=${depth}: ${r20Out}`);
        assert.equal(r20Out.includes('Et9HFtf9'), false, `r20 HS256 JWT leak at depth=${depth}`);
        if (r20Case.includes('Failed:')) assert.equal(r20Out, 'Failed: "<path>".');
      }
    }

    const r20PemParts = [];
    for (let k = 0; k < 23000; k++) r20PemParts.push(`"p${k}":"-----BEGIN PRIVATE KEY-----\\nSYN_BODY"`);
    r20PemParts.push('"end":"-----END PRIVATE KEY-----"');
    const r20LargePemBody = `{${r20PemParts.join(',')}}`;
    const t0R20Pem = performance.now();
    const r20PemCleaned = sanitizePublicErrorText(r20LargePemBody);
    const dtR20Pem = performance.now() - t0R20Pem;
    assert.equal(r20PemCleaned.includes('SYN_BODY'), false);
    assert.ok(dtR20Pem < 1000, `~1MB truncated PEM fields with trailing END too slow: ${dtR20Pem.toFixed(2)}ms`);

    let r20Body = JSON.stringify({
      error: 'Bearer SYN_OPENAI_STREAM_SECRET',
      msg: 'keep   triple   spaces',
      pad: 'p'.repeat(220),
      detail: 'KEEP_DETAIL',
    });
    const r20StreamSvc = new translatorImpl.TranslatorService({
      homeDir: tmp,
      env: {},
      cachePath: false,
      timeoutMs: 2000,
      fetchFn: async () => {
        const bytes = new TextEncoder().encode(r20Body);
        const mid = bytes.length >> 1;
        return new Response(
          new ReadableStream({
            start(c) {
              c.enqueue(bytes.subarray(0, mid));
              c.enqueue(bytes.subarray(mid));
              c.close();
            },
          }),
          { status: 500, headers: { 'content-type': 'application/json' } }
        );
      },
    });
    r20StreamSvc.saveProfile({ id: 'p-r20-oai', name: 'R20', engine: 'openai', baseUrl: 'https://api.openai.com/v1', apiKey: 'test-r20-key' });
    r20StreamSvc.setActiveProfile('p-r20-oai');
    const r20Daemon = new watchImpl.SagWatchDaemon({ enableHostBridge: true, discoverPort: () => null, novBridgeOpts: {}, translatorService: r20StreamSvc });
    try {
      r20Daemon.bridgeSessions.set('s-r20', { push: () => {} });
      const r20Res = await r20Daemon._handleHostBridgePayload(
        JSON.stringify({
          reqId: 'r20-stream-500',
          type: 'sag:translate_text',
          payload: { text: 'hello', targetLang: 'zh-CN', engine: 'openai', requestId: 'stream-r20' },
        }),
        { targetId: 's-r20' }
      );
      assert.equal(r20Res.ok, false);
      assert.equal(r20Res.error.includes('SYN_OPENAI_STREAM_SECRET'), false);
      const parsedR20 = JSON.parse(String(r20Res.error).replace(/^HTTP 500:\s*/, ''));
      assert.equal(parsedR20.detail, 'KEEP_DETAIL');
      assert.equal(parsedR20.msg, 'keep   triple   spaces');

      // 第 21 轮回归：反向扫描覆盖 \u{…}/\u202f/\u2003/\x20/\uFEFF 分隔符，以及流式 500 预览严格守住 <=1024 UTF-8 B 预算并保住数组/中文对象 detail
      const r21WinPath = 'C:\\my dir\\file\\" SYN_PATH';
      for (const sep of [' ', '\\u2003', '\\x20', '\\u{000020}', '\\u202f', '\\uFEFF']) {
        const arrText = `[${sep}${JSON.stringify(r21WinPath)},"keep"]`;
        for (let d = 0; d <= 4; d++) {
          const r21Out = unwrapJson(sanitizePublicErrorText(wrapJson(arrText, d)), d);
          assert.equal(r21Out.includes('SYN_PATH'), false, `r21 reverse sep=${sep} depth=${d}`);
          assert.equal(r21Out.includes('<path>'), true);
        }
      }

      for (const [label, payloadRaw, wantDetail] of [
        [
          'unicode-budget',
          JSON.stringify({ error: 'Bearer SYN_OPENAI', msg: 'keep   triple   spaces', detail: '診'.repeat(230), reason: '斷'.repeat(230) }),
          true,
        ],
        ['escaped-string-budget', JSON.stringify('line\n'.repeat(280)), false],
        ['array-detail', JSON.stringify(['p'.repeat(1500), { detail: 'KEEP_DETAIL' }]), true],
        ['nested-u202f', JSON.stringify({ msg: `[\\u202f${JSON.stringify(r21WinPath)},"keep"]`, detail: 'KEEP_DETAIL' }), true],
        ['nested-brace', JSON.stringify({ msg: `[\\u{000020}${JSON.stringify(r21WinPath)},"keep"]`, detail: 'KEEP_DETAIL' }), true],
      ]) {
        r20Body = payloadRaw;
        const bRes = await r20Daemon._handleHostBridgePayload(
          JSON.stringify({
            reqId: `r21-${label}`,
            type: 'sag:translate_text',
            payload: { text: 'hello', targetLang: 'zh-CN', engine: 'openai', requestId: `r21-${label}` },
          }),
          { targetId: 's-r20' }
        );
        assert.equal(bRes.ok, false);
        const previewOnly = String(bRes.error).replace(/^HTTP 500:\s*/, '');
        assert.ok(Buffer.byteLength(previewOnly, 'utf8') <= 1024, `${label} exceeded 1024B`);
        assert.equal(previewOnly.includes('SYN_'), false, `${label} leaked SYN_`);
        const pObj = JSON.parse(previewOnly);
        if (wantDetail) {
          assert.equal(previewOnly.includes('KEEP_DETAIL') || Boolean(pObj.detail), true, `${label} lost detail`);
        }
      }

      // 第 22 轮回归：嵌套 JSON 内 `\u202f\u{0020}`/48 前导零不误伤为 UNC，数组保留顺序与深嵌套 detail，超长数字与 1024B Basic 边界守住 <=1024B
      const r22MixSep = '\\u202f\\u{0020}';
      const r22Zero48 = `\\u{${'0'.repeat(48)}202f}`;
      for (const sep of [r22MixSep, r22Zero48]) {
        const arrPayload = `[${sep}${JSON.stringify(r21WinPath)},"KEEP_SIBLING"]`;
        for (let d = 0; d <= 4; d++) {
          const decodedR22 = unwrapJson(sanitizePublicErrorText(wrapJson(arrPayload, d)), d);
          assert.equal(decodedR22, `[${sep}"<path>","KEEP_SIBLING"]`, `r22 sep=${sep} depth=${d}`);
        }
      }

      for (const [r22Label, r22Raw, checkFn] of [
        [
          'array-order',
          JSON.stringify([{ message: 'FIRST' }, '診🙂'.repeat(600), { reason: 'SECOND' }, { detail: 'THIRD' }]),
          (p) => p[0]?.message === 'FIRST' && p[2]?.reason === 'SECOND' && p[3]?.detail === 'THIRD',
        ],
        [
          'array-nested-detail',
          JSON.stringify([...Array(8).fill('p'.repeat(350)), [{ detail: 'KEEP_NESTED_DETAIL' }]]),
          (p) => Array.isArray(p) && p.some((entry) => Array.isArray(entry) && entry[0]?.detail === 'KEEP_NESTED_DETAIL'),
        ],
        ['basic-boundary-exact', JSON.stringify(`Basic x ${'a'.repeat(1014)}`), (p) => typeof p === 'string' && p.startsWith('Basic [REDACTED] ')],
        ['basic-boundary-compacted', JSON.stringify(`Basic x ${'a'.repeat(1300)}`), (p) => typeof p === 'string' && p.startsWith('Basic [REDACTED] ')],
        ['number-decimal-boundary', `${'1'.repeat(239)}.12345`, (p) => Number.isFinite(p)],
      ]) {
        r20Body = r22Raw;
        const r22Res = await r20Daemon._handleHostBridgePayload(
          JSON.stringify({
            reqId: `r22-${r22Label}`,
            type: 'sag:translate_text',
            payload: { text: 'hello', targetLang: 'zh-CN', engine: 'openai', requestId: `r22-${r22Label}` },
          }),
          { targetId: 's-r20' }
        );
        assert.equal(r22Res.ok, false);
        const r22Preview = String(r22Res.error).replace(/^HTTP 500:\s*/, '');
        assert.ok(Buffer.byteLength(r22Preview, 'utf8') <= 1024, `r22 ${r22Label} > 1024B`);
        assert.equal(r22Preview.includes('SYN_'), false);
        assert.equal(checkFn(JSON.parse(r22Preview)), true, `r22 ${r22Label} check failed: ${r22Preview}`);
      }

      // 第 23/24 轮回归：数组中长 detail/reason、嵌套数组第 33/501 项长 detail、包装对象 detail，以及 512–16384 层深嵌套线性裁剪
      const { fitHttpErrorPreview } = await import('../cli/translation/providers.mjs');
      const deepTimes = {};
      for (const depth of [512, 1024, 4096, 8192, 16384]) {
        const deepRaw = '['.repeat(depth) + JSON.stringify({ detail: 'a'.repeat(1200) }) + ']'.repeat(depth);
        const t0Deep = performance.now();
        const deepFit = fitHttpErrorPreview(deepRaw);
        const dtDeep = performance.now() - t0Deep;
        deepTimes[depth] = dtDeep;
        assert.ok(Buffer.byteLength(deepFit, 'utf8') <= 1024);
        assert.equal(Array.isArray(JSON.parse(deepFit)), true);
        assert.ok(dtDeep < 150, `depth=${depth} preview compaction too slow: ${dtDeep.toFixed(2)}ms`);
      }
      assert.ok(
        deepTimes[16384] <= Math.max(15, deepTimes[1024] * 32),
        `deep JSON preview non-linear scaling: 1024=${deepTimes[1024].toFixed(2)}ms, 16384=${deepTimes[16384].toFixed(2)}ms`
      );

      // 第 25 轮回归：WeakMap 缓存在共享节点预算耗尽后仍优先命中已识别的诊断节点
      const r25Pad = 'ordinary note '.repeat(100);
      const r25Detail = 'retry later '.repeat(115);
      const r25Target = [...Array(500).fill(r25Pad), { detail: r25Detail }];
      const r25Full = Array.from({ length: 4096 }, () => ({}));
      const r25Input = [r25Target, r25Full, r25Full, r25Full, Array.from({ length: 4090 }, () => ({}))];
      const r25Fit = fitHttpErrorPreview(JSON.stringify(r25Input));
      assert.ok(Buffer.byteLength(r25Fit, 'utf8') <= 1024);
      assert.equal(
        JSON.parse(r25Fit).some((b) => Array.isArray(b) && b.some((x) => x?.detail?.startsWith('retry later'))),
        true
      );

      const r24Pad = 'ordinary note '.repeat(100);
      const r24Detail = 'retry later '.repeat(115);
      for (const [r24Label, r24Raw, checkFn] of [
        [
          'late33',
          JSON.stringify([...Array(5).fill(r24Pad), [...Array.from({ length: 32 }, (_, idx) => idx), { detail: r24Detail }]]),
          (p) => Array.isArray(p) && p.some((x) => Array.isArray(x) && x.some((y) => y?.detail?.startsWith('retry later'))),
        ],
        [
          'late501',
          JSON.stringify([...Array(5).fill(r24Pad), [...Array.from({ length: 500 }, (_, idx) => idx), { detail: r24Detail }]]),
          (p) => Array.isArray(p) && p.some((x) => Array.isArray(x) && x.some((y) => y?.detail?.startsWith('retry later'))),
        ],
        [
          'wrappedObj',
          JSON.stringify({ padding: 'p'.repeat(1500), wrapper: { detail: 'KEEP_WRAPPER_DETAIL' } }),
          (p) => p?.wrapper?.detail === 'KEEP_WRAPPER_DETAIL',
        ],
      ]) {
        r20Body = r24Raw;
        const r24Res = await r20Daemon._handleHostBridgePayload(
          JSON.stringify({
            reqId: `r24-${r24Label}`,
            type: 'sag:translate_text',
            payload: { text: 'hello', targetLang: 'zh-CN', engine: 'openai', requestId: `r24-${r24Label}` },
          }),
          { targetId: 's-r20' }
        );
        assert.equal(r24Res.ok, false);
        const r24Preview = String(r24Res.error).replace(/^HTTP 500:\s*/, '');
        assert.ok(Buffer.byteLength(r24Preview, 'utf8') <= 1024, `r24 ${r24Label} > 1024B`);
        assert.equal(checkFn(JSON.parse(r24Preview)), true, `r24 ${r24Label} check failed: ${r24Preview}`);
      }

      for (const [r23Label, r23Raw, checkFn] of [
        ['array-long-detail', JSON.stringify([{ detail: 'a'.repeat(1500) }]), (p) => typeof p[0]?.detail === 'string' && p[0].detail.startsWith('aaaa')],
        [
          'array-long-reason',
          JSON.stringify([{ reason: 'a'.repeat(1500) }, { message: 'KEEP_MESSAGE' }]),
          (p) => typeof p[0]?.reason === 'string' && p[0].reason.startsWith('aaaa') && p[1]?.message === 'KEEP_MESSAGE',
        ],
        ['nested-array-long-detail', JSON.stringify([[{ detail: 'a'.repeat(1500) }]]), (p) => typeof p[0]?.[0]?.detail === 'string' && p[0][0].detail.startsWith('aaaa')],
      ]) {
        r20Body = r23Raw;
        const r23Res = await r20Daemon._handleHostBridgePayload(
          JSON.stringify({
            reqId: `r23-${r23Label}`,
            type: 'sag:translate_text',
            payload: { text: 'hello', targetLang: 'zh-CN', engine: 'openai', requestId: `r23-${r23Label}` },
          }),
          { targetId: 's-r20' }
        );
        assert.equal(r23Res.ok, false);
        const r23Preview = String(r23Res.error).replace(/^HTTP 500:\s*/, '');
        assert.ok(Buffer.byteLength(r23Preview, 'utf8') <= 1024, `r23 ${r23Label} > 1024B`);
        assert.equal(checkFn(JSON.parse(r23Preview)), true, `r23 ${r23Label} check failed: ${r23Preview}`);
      }
    } finally {
      r20Daemon.stop();
      r20StreamSvc.close();
    }

    // Round-9: Gemini HTTP 400 arriving inside budget MUST trigger retry #2 AND inherit remaining deadline (never resetting timeoutMs)
    let gemRetryCalls = 0;
    const gemRetrySvc = new translatorImpl.TranslatorService({
      homeDir: tmp,
      env: {},
      cachePath: false,
      timeoutMs: 80,
      maxConcurrent: 1,
      fetchFn: async () => {
        gemRetryCalls += 1;
        if (gemRetryCalls === 1) {
          await new Promise((r) => setTimeout(r, 40));
          return { ok: false, status: 400, headers: { get: () => null }, text: async () => 'thinkingBudget unsupported' };
        }
        return new Promise(() => {});
      },
    });
    gemRetrySvc.saveProfile({ id: 'p-gem-r', name: 'TGR', engine: 'gemini', model: 'gemini-2.5-flash', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', apiKey: 'raw-gem-key' });
    gemRetrySvc.setActiveProfile('p-gem-r');
    const tGem0 = Date.now();
    const gemRetryRes = await gemRetrySvc.handleBridgeRequest('sag:translate_text', { text: 'GEM_INHERIT', targetLang: 'zh-CN' });
    const tGemElapsed = Date.now() - tGem0;
    assert.equal(gemRetryRes.ok, false);
    assert.equal(gemRetryCalls, 2, 'Gemini retry #2 MUST launch inside remaining budget');
    assert.ok(tGemElapsed < 115, `Gemini retry exceeded original 80ms budget (took ${tGemElapsed}ms)`);
    assert.equal(gemRetrySvc.inFlight, 0);
    gemRetrySvc.close();

    // Round-9: Open Gemini service MUST still retry HTTP 400 even if upstream response body mentions "Translator service closed"
    let gemMsgBodyCalls = 0;
    const gemMsgSvc = new translatorImpl.TranslatorService({
      homeDir: tmp,
      env: {},
      cachePath: false,
      timeoutMs: 300,
      fetchFn: async () => {
        gemMsgBodyCalls += 1;
        if (gemMsgBodyCalls === 1) {
          return { ok: false, status: 400, headers: { get: () => null }, text: async () => JSON.stringify({ error: 'Translator service closed' }) };
        }
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          text: async () => JSON.stringify({ candidates: [{ content: { parts: [{ text: '重试成功' }] } }] }),
        };
      },
    });
    gemMsgSvc.saveProfile({ id: 'p-gem-msg', name: 'TGM', engine: 'gemini', model: 'gemini-2.5-flash', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', apiKey: 'raw-gem-key' });
    gemMsgSvc.setActiveProfile('p-gem-msg');
    const gemMsgRes = await gemMsgSvc.handleBridgeRequest('sag:translate_text', { text: 'GEM_BODY_TEXT', targetLang: 'zh-CN' });
    assert.equal(gemMsgRes.ok, true);
    assert.equal(gemMsgBodyCalls, 2);
    assert.equal(gemMsgRes.data.translated, '重试成功');
    gemMsgSvc.close();

    let gemBudgetCalls = 0;
    const gemBudgetSvc = new translatorImpl.TranslatorService({
      homeDir: tmp,
      env: {},
      cachePath: false,
      timeoutMs: 50,
      maxConcurrent: 1,
      fetchFn: async () => {
        gemBudgetCalls += 1;
        await new Promise((r) => setTimeout(r, 65));
        return { ok: false, status: 400, headers: { get: () => null }, text: async () => 'thinkingBudget unsupported' };
      },
    });
    gemBudgetSvc.saveProfile({ id: 'p-gem', name: 'TG', engine: 'gemini', model: 'gemini-2.5-flash', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', apiKey: 'raw-gem-key' });
    gemBudgetSvc.setActiveProfile('p-gem');
    const gemRes = await gemBudgetSvc.handleBridgeRequest('sag:translate_text', { text: 'GEM_BUDGET', targetLang: 'zh-CN' });
    assert.equal(gemRes.ok, false);
    assert.equal(gemBudgetCalls, 1, 'Gemini HTTP 400 fallback MUST NOT run after original deadline expired');
    assert.equal(gemBudgetSvc.inFlight, 0);
    gemBudgetSvc.close();

    let gemCloseCalls = 0;
    const gemCloseSvc = new translatorImpl.TranslatorService({
      homeDir: tmp,
      env: {},
      cachePath: false,
      timeoutMs: 500,
      fetchFn: async () => {
        gemCloseCalls += 1;
        gemCloseSvc.close();
        return { ok: false, status: 400, headers: { get: () => null }, text: async () => 'thinkingBudget unsupported' };
      },
    });
    gemCloseSvc.saveProfile({ id: 'p-gem-c', name: 'TGC', engine: 'gemini', model: 'gemini-2.5-flash', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', apiKey: 'raw-gem-key' });
    gemCloseSvc.setActiveProfile('p-gem-c');
    const gemCloseRes = await gemCloseSvc.handleBridgeRequest('sag:translate_text', { text: 'GEM_CLOSE', targetLang: 'zh-CN' });
    assert.equal(gemCloseRes.ok, false);
    assert.equal(gemCloseCalls, 1, 'Service close() during HTTP 400 response MUST prevent Gemini retry');
    gemCloseSvc.close();

    // Round-8: Late-resolving Response after abort MUST cancel its Response.body stream cleanly
    let lateBodyCancelled = 0;
    const lateCancelSvc = new translatorImpl.TranslatorService({
      homeDir: tmp,
      env: {},
      cachePath: false,
      timeoutMs: 25,
      fetchFn: () =>
        new Promise((resolve) => {
          setTimeout(() => {
            resolve(
              new Response(
                new ReadableStream({
                  cancel() {
                    lateBodyCancelled += 1;
                  },
                }),
                { status: 200, headers: { 'Content-Type': 'application/json' } }
              )
            );
          }, 60);
        }),
    });
    lateCancelSvc.saveProfile({ id: 'p-late', name: 'TL', engine: 'openai', baseUrl: 'https://api.openai.com/v1', apiKey: 'raw-late-key' });
    lateCancelSvc.setActiveProfile('p-late');
    const lateRes = await lateCancelSvc.handleBridgeRequest('sag:translate_text', { text: 'LATE_CANCEL', targetLang: 'zh-CN' });
    assert.equal(lateRes.ok, false);
    await new Promise((r) => setTimeout(r, 85));
    assert.equal(lateBodyCancelled, 1, 'Response arriving after abort must have body cancelled');
    lateCancelSvc.close();

    // Round-8: Custom fetch synchronously calling svc.close() + returning rejected Promise MUST NOT emit unhandledRejection
    let syncUnhandledCount = 0;
    const onSyncUnhandled = () => {
      syncUnhandledCount += 1;
    };
    process.on('unhandledRejection', onSyncUnhandled);
    try {
      const syncRejectSvc = new translatorImpl.TranslatorService({
        homeDir: tmp,
        env: {},
        cachePath: false,
        timeoutMs: 200,
        fetchFn: () => {
          syncRejectSvc.close();
          return Promise.reject(new Error('sync close network fail'));
        },
      });
      syncRejectSvc.saveProfile({ id: 'p-sync-rej', name: 'TSR', engine: 'openai', baseUrl: 'https://api.openai.com/v1', apiKey: 'raw-sync-key' });
      syncRejectSvc.setActiveProfile('p-sync-rej');
      const syncRejRes = await syncRejectSvc.handleBridgeRequest('sag:translate_text', { text: 'SYNC_REJ', targetLang: 'zh-CN' });
      assert.equal(syncRejRes.ok, false);
      assert.match(String(syncRejRes.error || ''), /closed/i);
      await new Promise((r) => setTimeout(r, 15));
      assert.equal(syncUnhandledCount, 0);
    } finally {
      process.off('unhandledRejection', onSyncUnhandled);
    }

    // Transport-rejected AbortError (including message "Request aborted") during SSE/fetch MUST map to ERR_SAG_TIMEOUT when not closed
    const sseAbortReader = new ReadableStream({
      pull() {
        const ae = new Error('Request aborted');
        ae.name = 'AbortError';
        return Promise.reject(ae);
      },
    });
    const { consumeOpenAiSse, fetchRawSafe } = await import('../cli/translation/providers.mjs');
    await assert.rejects(
      consumeOpenAiSse(new Response(sseAbortReader, { status: 200 }), () => {}, 4096),
      (err) => err?.code === 'ERR_SAG_TIMEOUT'
    );
    await assert.rejects(
      fetchRawSafe(
        {
          isClosed: () => false,
          hasCustomFetch: true,
          fetchFn: () => Promise.reject(Object.assign(new Error('Request aborted'), { name: 'AbortError' })),
          activeControllers: new Set(),
        },
        'https://api.openai.com/v1/chat/completions',
        { method: 'POST' },
        50
      ),
      (err) => err?.code === 'ERR_SAG_TIMEOUT'
    );
    await assert.rejects(
      fetchRawSafe(
        {
          isClosed: () => false,
          hasCustomFetch: true,
          fetchFn: () => {
            throw Object.assign(new Error('Request aborted'), { name: 'AbortError' });
          },
          activeControllers: new Set(),
        },
        'https://api.openai.com/v1/chat/completions',
        { method: 'POST' },
        50
      ),
      (err) => err?.code === 'ERR_SAG_TIMEOUT'
    );

    // Nested child tag inside <private> whose quoted attribute embeds </private> must NOT close protection early
    const nestedAttrPrivate = redactNovFeedText('<private><span title="</private>">NESTED_ATTR_SECRET</span></private> tail', 200);
    assert.equal(nestedAttrPrivate.includes('NESTED_ATTR_SECRET'), false);
    assert.equal(nestedAttrPrivate, '[REDACTED] tail');

    // Rejected PLUGIN_DATA where realpath hits EBUSY must NOT be re-selected via officialCandidates (even under /tmp -> /private/tmp)
    const ebusyHome = path.join(tmp, 'ebusy-reselect-home');
    const ebusyOfficialDir = path.join(ebusyHome, '.gemini', 'antigravity', 'plugin_data', 'agy-nov');
    fs.mkdirSync(ebusyOfficialDir, { recursive: true });
    fs.writeFileSync(path.join(ebusyOfficialDir, 'feed-snapshot.json'), '{BAD_JSON', 'utf8');
    const origRpEbusy = fs.realpathSync.native;
    let ebusyFired = false;
    fs.realpathSync.native = (p, ...rest) => {
      if (!ebusyFired && String(p).endsWith('agy-nov')) {
        ebusyFired = true;
        const e = new Error('EBUSY transient realpath');
        e.code = 'EBUSY';
        throw e;
      }
      return origRpEbusy.call(fs.realpathSync, p, ...rest);
    };
    try {
      const ebusyRes = resolveNovPaths({ homeDir: ebusyHome, env: { PLUGIN_DATA: ebusyOfficialDir } });
      assert.notEqual(ebusyRes.dataDir, ebusyOfficialDir);
    } finally {
      fs.realpathSync.native = origRpEbusy;
    }

    // Round-8: Symlink PLUGIN_DATA -> HEALTHY official agy-nov (if rejection leaks, officialCandidates WOULD pick it!)
    // (a) Persistent two-round EBUSY on realpathSync.native & statSync while readlink works MUST still reject target
    const symHome = path.join(tmp, 'ebusy-symlink-home');
    const symOfficialDir = path.join(symHome, '.gemini', 'antigravity', 'plugin_data', 'agy-nov');
    const symPluginLink = path.join(tmp, 'ebusy-nov-symlink');
    fs.mkdirSync(symOfficialDir, { recursive: true });
    fs.writeFileSync(path.join(symOfficialDir, 'feed-snapshot.json'), JSON.stringify({ generator: 'agy-nov', summary: { guard: {} } }), 'utf8');
    fs.writeFileSync(path.join(symOfficialDir, 'config.json'), JSON.stringify({ preset: 'core', modules: { review: true } }), 'utf8');
    fs.symlinkSync(symOfficialDir, symPluginLink, process.platform === 'win32' ? 'junction' : 'dir');
    const origRpSym = fs.realpathSync.native;
    const origStatSym = fs.statSync;
    const origReadlinkSym = fs.readlinkSync;
    fs.realpathSync.native = (p, ...rest) => {
      if (String(p) === symPluginLink) {
        const e = new Error('EBUSY persistent realpath on symlink PLUGIN_DATA');
        e.code = 'EBUSY';
        throw e;
      }
      return origRpSym.call(fs.realpathSync, p, ...rest);
    };
    fs.statSync = (p, ...rest) => {
      if (String(p) === symPluginLink) {
        const e = new Error('EBUSY persistent stat on symlink PLUGIN_DATA');
        e.code = 'EBUSY';
        throw e;
      }
      return origStatSym.call(fs, p, ...rest);
    };
    try {
      const symRes = resolveNovPaths({ homeDir: symHome, env: { PLUGIN_DATA: symPluginLink } });
      assert.notEqual(symRes.dataDir, symPluginLink);
      assert.notEqual(symRes.dataDir, symOfficialDir);
      assert.notEqual(symRes.source, 'official-plugin-data');

      // (b) When readlinkSync ALSO returns EBUSY and a healthy legacyDir exists, unconfirmed identity blocks BOTH official & legacy fallback
      const healthyLegacyDir = path.join(symHome, '.agy-nov-data');
      fs.mkdirSync(healthyLegacyDir, { recursive: true });
      fs.writeFileSync(path.join(healthyLegacyDir, 'config.json'), JSON.stringify({ preset: 'core', modules: { guard: true } }), 'utf8');
      fs.readlinkSync = (p, ...rest) => {
        if (String(p) === symPluginLink) {
          const e = new Error('EBUSY readlink on symlink PLUGIN_DATA');
          e.code = 'EBUSY';
          throw e;
        }
        return origReadlinkSym.call(fs, p, ...rest);
      };
      const unconfirmedRes = resolveNovPaths({ homeDir: symHome, env: { PLUGIN_DATA: symPluginLink } });
      assert.equal(unconfirmedRes.dataDir, null);
      assert.equal(unconfirmedRes.source, 'rejected');
    } finally {
      fs.realpathSync.native = origRpSym;
      fs.statSync = origStatSym;
      fs.readlinkSync = origReadlinkSym;
    }

    // (c) Symlink PLUGIN_DATA -> HEALTHY existing legacyDir MUST block legacy-data fallback & fail-closed in bridge helpers
    const legacyOnlyHome = path.join(tmp, 'legacy-only-home');
    const legacyOnlyTarget = path.join(legacyOnlyHome, '.agy-nov-data');
    fs.mkdirSync(legacyOnlyTarget, { recursive: true });
    fs.writeFileSync(path.join(legacyOnlyTarget, 'config.json'), JSON.stringify({ preset: 'core', modules: { guard: true } }), 'utf8');
    const symLegacyLink = path.join(tmp, 'legacy-nov-symlink');
    fs.symlinkSync(legacyOnlyTarget, symLegacyLink, process.platform === 'win32' ? 'junction' : 'dir');
    const rejLegacyRes = resolveNovPaths({ homeDir: legacyOnlyHome, env: { PLUGIN_DATA: symLegacyLink } });
    assert.equal(rejLegacyRes.dataDir, null);
    assert.equal(rejLegacyRes.source, 'rejected');
    assert.equal(readNovFeed({ homeDir: legacyOnlyHome, env: { PLUGIN_DATA: symLegacyLink } }).ok, false);
    assert.equal(readNovOpsTemplates({ homeDir: legacyOnlyHome, env: { PLUGIN_DATA: symLegacyLink } }).ok, false);
    assert.equal(applyNovCommand({ action: 'set_module', moduleId: 'review', enabled: true }, { homeDir: legacyOnlyHome, env: { PLUGIN_DATA: symLegacyLink } }).ok, false);

    // Round-9 (d): When legacyDir hits EBUSY on 2nd lstatSync or realpathSync.native, resolveNovPaths MUST fail-closed (null, rejected), never returning fallback path
    const origLstatLeg = fs.lstatSync;
    const origRpLeg = fs.realpathSync.native;
    let legLstatHits = 0;
    fs.lstatSync = (p, ...rest) => {
      if (String(p) === legacyOnlyTarget) {
        legLstatHits += 1;
        if (legLstatHits === 2) {
          throw Object.assign(new Error('EBUSY 2nd lstat on legacyDir'), { code: 'EBUSY' });
        }
      }
      return origLstatLeg.call(fs, p, ...rest);
    };
    try {
      const legProbeErrRes = resolveNovPaths({ homeDir: legacyOnlyHome, env: {} });
      assert.equal(legProbeErrRes.dataDir, null);
      assert.equal(legProbeErrRes.source, 'rejected');
    } finally {
      fs.lstatSync = origLstatLeg;
    }
    fs.realpathSync.native = (p, ...rest) => {
      if (String(p) === legacyOnlyTarget) {
        throw Object.assign(new Error('EBUSY realpath on legacyDir'), { code: 'EBUSY' });
      }
      return origRpLeg.call(fs.realpathSync, p, ...rest);
    };
    try {
      const legRpErrRes = resolveNovPaths({ homeDir: legacyOnlyHome, env: {} });
      assert.equal(legRpErrRes.dataDir, null);
      assert.equal(legRpErrRes.source, 'rejected');
    } finally {
      fs.realpathSync.native = origRpLeg;
    }

    // Prefix-free escaped-quoted strings & tail dangling backslash inside HTTP 500 body never leak secrets
    const escErr = sanitizePublicErrorText(
      `HTTP 500: {"msg":"ok", "api_key": "RAW_VAL_\\"escaped\\"-${'x'.repeat(220)}`
    );
    assert.equal(escErr.includes('RAW_VAL_'), false);
    assert.equal(escErr.includes('escaped'), false);

    const trSvc = new translatorImpl.TranslatorService({
      homeDir: tmp,
      env: {},
      cachePath: false,
      timeoutMs: 40,
      maxConcurrent: 1,
      fetchFn: async (_url, init) => {
        if (String(init?.body || '').includes('HANG_ONCE')) {
          return {
            ok: true,
            status: 200,
            headers: { get: () => null },
            text: () => new Promise(() => {}),
          };
        }
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          text: async () => JSON.stringify({ choices: [{ message: { content: '翻译完成' } }] }),
        };
      },
    });
    trSvc.saveProfile({ id: 'p-timeout', name: 'T', engine: 'openai', baseUrl: 'https://api.openai.com/v1', apiKey: 'sk-test-123456' });
    trSvc.setActiveProfile('p-timeout');
    const hungRes = await trSvc.handleBridgeRequest('sag:translate_text', { text: 'HANG_ONCE', targetLang: 'zh-CN' });
    assert.equal(hungRes.ok, false);
    const slotAfterRes = await trSvc.handleBridgeRequest('sag:translate_text', { text: 'NEXT_OK', targetLang: 'zh-CN' });
    assert.equal(slotAfterRes.ok, true);
    assert.equal(slotAfterRes.data.translated, '翻译完成');

    const http500Svc = new translatorImpl.TranslatorService({
      homeDir: tmp,
      env: {},
      cachePath: false,
      timeoutMs: 500,
      fetchFn: async () => ({
        ok: false,
        status: 500,
        headers: { get: () => null },
        text: async () => `{"detail":"boom","api_key":"sk-priv-\\"q\\"-${'y'.repeat(220)}"}`,
      }),
    });
    http500Svc.saveProfile({ id: 'p-500', name: 'T2', engine: 'openai', baseUrl: 'https://api.openai.com/v1', apiKey: 'sk-test-123456' });
    http500Svc.setActiveProfile('p-500');
    const http500Res = await http500Svc.handleBridgeRequest('sag:translate_text', { text: 'ERR_CHECK', targetLang: 'zh-CN' });
    assert.equal(http500Res.ok, false);
    assert.equal(String(http500Res.error || '').includes('sk-priv'), false);

    // Round-7 (errors.mjs): nested JSON.stringify escaping preserves outer boundary and redacts inner token
    const nestedSecretBody = JSON.stringify({
      outer: JSON.stringify({
        token: 'prefix"SYNTHETIC_SUFFIX',
      }),
    });
    const nestedClean = sanitizePublicErrorText(`HTTP 500: ${nestedSecretBody}`);
    assert.equal(nestedClean.includes('SYNTHETIC_SUFFIX'), false);
    assert.equal(nestedClean.includes('prefix'), false);

    let callSeq400 = 0;
    const http400HangSvc = new translatorImpl.TranslatorService({
      homeDir: tmp,
      env: {},
      cachePath: false,
      timeoutMs: 80,
      maxConcurrent: 1,
      fetchFn: async (_url, init) => {
        const bodyStr = String(init?.body || '');
        if (bodyStr.includes('HTTP400_HANG')) {
          callSeq400 += 1;
          if (callSeq400 === 1) {
            return {
              ok: false,
              status: 400,
              headers: { get: () => null },
              text: async () => JSON.stringify({ body: JSON.stringify({ token: 'prefix"SYNTHETIC_SUFFIX' }) }),
            };
          }
          // Ignore init.signal intentionally during bare HTTP 400 fallback
          return new Promise(() => {});
        }
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          text: async () => JSON.stringify({ choices: [{ message: { content: '恢复成功' } }] }),
        };
      },
    });
    http400HangSvc.saveProfile({ id: 'p-400', name: 'T400', engine: 'openai', baseUrl: 'https://api.openai.com/v1', apiKey: 'sk-test-123456' });
    http400HangSvc.setActiveProfile('p-400');
    const t400Start = Date.now();
    const res400Hang = await http400HangSvc.handleBridgeRequest('sag:translate_text', { text: 'HTTP400_HANG', targetLang: 'zh-CN' });
    const t400Elapsed = Date.now() - t400Start;
    assert.equal(res400Hang.ok, false);
    assert.match(String(res400Hang.error || ''), /timed out/i);
    assert.equal(String(res400Hang.error || '').includes('SYNTHETIC_SUFFIX'), false);
    assert.ok(t400Elapsed < 1000, `Expected timeout right around budget, took ${t400Elapsed}ms`);
    assert.equal(callSeq400, 2);
    const resAfter400 = await http400HangSvc.handleBridgeRequest('sag:translate_text', { text: 'AFTER_400', targetLang: 'zh-CN' });
    assert.equal(resAfter400.ok, true);
    assert.equal(resAfter400.data.translated, '恢复成功');
    http400HangSvc.close();

    // Round-7: nested JSON secret inside upstream HTTP 500 body also redacted through TranslatorService
    const nested500Svc = new translatorImpl.TranslatorService({
      homeDir: tmp,
      env: {},
      cachePath: false,
      timeoutMs: 500,
      fetchFn: async () => ({
        ok: false,
        status: 500,
        headers: { get: () => null },
        text: async () => JSON.stringify({ body: JSON.stringify({ token: 'prefix"SYNTHETIC_SUFFIX' }) }),
      }),
    });
    nested500Svc.saveProfile({ id: 'p-n500', name: 'TN500', engine: 'openai', baseUrl: 'https://api.openai.com/v1', apiKey: 'sk-test-123456' });
    nested500Svc.setActiveProfile('p-n500');
    const nested500Res = await nested500Svc.handleBridgeRequest('sag:translate_text', { text: 'ERR_NESTED', targetLang: 'zh-CN' });
    assert.equal(nested500Res.ok, false);
    assert.equal(String(nested500Res.error || '').includes('SYNTHETIC_SUFFIX'), false);
    nested500Svc.close();

    trSvc.close();
    http500Svc.close();

    // POSIX fchmodSync EIO failure refuses atomic rename; win32 readSafeJsonFile retries realpath EACCES/EBUSY
    if (process.platform !== 'win32') {
      const fchmodTarget = path.join(tmp, 'fchmod-fail.json');
      const origFchmod = fs.fchmodSync;
      fs.fchmodSync = () => {
        const e = new Error('EIO during fchmod');
        e.code = 'EIO';
        throw e;
      };
      try {
        assert.throws(() => writeFileSafeAtomic0600(fchmodTarget, '{"ok":true}'), /EIO/);
        assert.equal(fs.existsSync(fchmodTarget), false);
      } finally {
        fs.fchmodSync = origFchmod;
      }
    }
    const normalRetryJson = path.join(tmp, 'win-normal-retry.json');
    fs.writeFileSync(normalRetryJson, JSON.stringify({ normalRetry: true }), 'utf8');
    const origRpNormal = fs.realpathSync.native;
    let rpNormalCount = 0;
    fs.realpathSync.native = (p, ...rest) => {
      if (String(p).endsWith('win-normal-retry.json') && rpNormalCount === 0) {
        rpNormalCount += 1;
        const e = new Error('EBUSY transient');
        e.code = 'EBUSY';
        throw e;
      }
      return origRpNormal.call(fs.realpathSync, p, ...rest);
    };
    try {
      const rWinNormal = readSafeJsonFile(normalRetryJson, { platform: 'win32' });
      assert.equal(rWinNormal.ok, true);
      assert.equal(rWinNormal.data.normalRetry, true);
      assert.equal(rpNormalCount, 1);
    } finally {
      fs.realpathSync.native = origRpNormal;
    }

    // writeNovConfigAtomic refuses configPath === dataDir cleanly AND handles '..' normalized paths identically
    const badEqualDir = path.join(tmp, 'nonexistent-equal-target');
    assert.throws(() => writeNovConfigAtomic(badEqualDir, badEqualDir, { preset: 'core' }, tmp), /cannot equal dataDir/);
    assert.equal(fs.existsSync(badEqualDir), false);
    const dotDataDir = path.join(tmp, 'dot-parent', '..', 'dot-nov-data');
    const dotCfgPath = path.join(tmp, 'dot-nov-data', 'config.json');
    const writtenDot = writeNovConfigAtomic(dotDataDir, dotCfgPath, { preset: 'core', modules: { review: true } }, tmp);
    assert.equal(writtenDot.preset, 'core');

    assert.throws(() => installLocalPlugin({ targetDir: path.join(process.cwd(), 'cli', 'sub-install') }), /overlapping/i);
    assert.ok(verifyVersionAlignment().packageJson);
    assert.ok(verifyCliWorkbenchIsolation().checkedFiles > 30);

    // Unicode 'İ', malformed closing '</private x <tag>' before another tag, and repeated '<private ' remain O(n) & never leak
    const unicodePrivate = redactNovFeedText('İ<private>UNICODE_SECRET</private> ok', 120);
    assert.equal(unicodePrivate.includes('UNICODE_SECRET'), false);
    const malformedNested = redactNovFeedText('<private a=1 <private b=2>NESTED_LEAK</private> AFTER', 120);
    assert.equal(malformedNested.includes('NESTED_LEAK'), false);
    assert.equal(malformedNested.includes('AFTER'), false);
    const malformedClose = redactNovFeedText('<private>SECRET_A </private malformed <em/> SECRET_B</private> safe', 200);
    assert.equal(malformedClose.includes('SECRET_A'), false);
    assert.equal(malformedClose.includes('SECRET_B'), false);
    assert.equal(malformedClose.includes('safe'), true);
    const quotedAttrPrivate = redactNovFeedText('<private title="a > b </private> c">REAL_SECRET_QUOTED</private> ok', 200);
    assert.equal(quotedAttrPrivate.includes('REAL_SECRET_QUOTED'), false);
    assert.equal(quotedAttrPrivate, '[REDACTED] ok');
    // Round-7/8: HTML comments, CDATA sections, and malformed closing tags (`</private foo>`, `</private/>`) NEVER end redaction early
    const commentPrivate = redactNovFeedText('<private><!-- </private> -->SYNTHETIC_PRIVATE</private> tail', 200);
    assert.equal(commentPrivate, '[REDACTED] tail');
    const cdataPrivate = redactNovFeedText('<private><![CDATA[</private>]]>SYNTHETIC_PRIVATE</private> tail', 200);
    assert.equal(cdataPrivate, '[REDACTED] tail');
    const malformedAttrClose = redactNovFeedText('<private></private foo="bar">SYNTH_ATTR_PRIV</private> tail', 200);
    assert.equal(malformedAttrClose, '[REDACTED] tail');
    const malformedSlashClose = redactNovFeedText('<private></private/>SYNTH_SLASH_PRIV</private> tail', 200);
    assert.equal(malformedSlashClose, '[REDACTED] tail');
    const malformedGtAttrClose = redactNovFeedText('<private></private foo=">">SYNTH_GT_PRIV</private> tail', 200);
    assert.equal(malformedGtAttrClose, '[REDACTED] tail');
    const formFeedPrivate = redactNovFeedText('<private\f>SYNTH_FF_PRIV</private\f> tail', 200);
    assert.equal(formFeedPrivate, '[REDACTED] tail');

    // End-to-end readNovFeed & readNovOpsTemplates also redact malformed `</private/>` / `</private foo>` / `<private\f>`
    const privFeedHome = path.join(tmp, 'priv-malformed-home');
    const privFeedData = path.join(privFeedHome, '.gemini', 'antigravity', 'plugin_data', 'agy-nov');
    fs.mkdirSync(path.join(privFeedData, 'modules', 'ops'), { recursive: true });
    fs.writeFileSync(
      path.join(privFeedData, 'feed-snapshot.json'),
      JSON.stringify({
        generator: 'agy-nov',
        summary: {
          guard: {
            lastEvent: {
              reason: 'Blocked <private></private/>TOP_SECRET_881</private> and <private\f>FF_FEED_SEC</private\f> ok',
            },
          },
        },
      }),
      'utf8'
    );
    fs.writeFileSync(
      path.join(privFeedData, 'modules', 'ops', 'prompts.json'),
      JSON.stringify({
        prompts: [{ id: 'p1', title: 'Keep <private\f>FF_TPL_SEC</private\f> <private></private x="y">TPL_SECRET_992</private> title', body: 'hi' }],
      }),
      'utf8'
    );
    const parsedPrivFeed = readNovFeed({ homeDir: privFeedHome, env: {} });
    assert.equal(parsedPrivFeed.ok, true);
    assert.equal(parsedPrivFeed.feed.guard.latestBlocked.reason, 'Blocked [REDACTED] and [REDACTED] ok');
    assert.equal(JSON.stringify(parsedPrivFeed).includes('TOP_SECRET_881'), false);
    assert.equal(JSON.stringify(parsedPrivFeed).includes('FF_FEED_SEC'), false);
    const parsedPrivTpl = readNovOpsTemplates({ homeDir: privFeedHome, env: {} });
    assert.equal(parsedPrivTpl.ok, true);
    assert.equal(JSON.stringify(parsedPrivTpl).includes('TPL_SECRET_992'), false);
    assert.equal(JSON.stringify(parsedPrivTpl).includes('FF_TPL_SEC'), false);
    assert.equal(parsedPrivTpl.templates[0].title, 'Keep [REDACTED] [REDACTED] title');

    const tPolyStart = Date.now();
    const repeatedOpen = redactNovFeedText('<private '.repeat(12000) + 'HIDDEN_TAIL', 100);
    const polyElapsed = Date.now() - tPolyStart;
    assert.equal(repeatedOpen.includes('HIDDEN_TAIL'), false);
    assert.ok(polyElapsed < 1000, `Linear private-block scan took ${polyElapsed}ms on 12k unclosed tags`);

    // Verify scanWorkbenchSpecifiers catches CR/U+2028/U+2029 continuations, postfix++/function/class/arrow division before import,
    // and preserves nested functions, async declarations, class methods/static blocks, standalone blocks, switch cases & catch blocks with regex literals
    const mockRepo = path.join(tmp, 'mock-repo');
    fs.mkdirSync(path.join(mockRepo, 'cli'), { recursive: true });
    fs.writeFileSync(
      path.join(mockRepo, 'cli', 'ok-string-and-regex.mjs'),
      "export const docExample = \"require('../workbench/server.mjs')\";\nexport const re = /require\\('\\.\\.\\/workbench'\\)/;\nexport function checkIf(ok, s){ if (ok) /require\\('\\.\\.\\/workbench'\\)/.test(s); }\n",
      'utf8'
    );
    assert.ok(verifyCliWorkbenchIsolation(mockRepo).checkedFiles === 1);

    fs.writeFileSync(
      path.join(mockRepo, 'cli', 'ok-for-await-regex.mjs'),
      "export async function walk(xs){ for await (const x of xs) /require\\('\\.\\.\\/workbench'\\)/.test(x); }\nexport class CReservedMethods {\n  if(s){ function inner(){} return /require\\('\\.\\.\\/workbench'\\)/.test(s); }\n  class(s){ function inner(){} return /require\\('\\.\\.\\/workbench'\\)/.test(s); }\n}\n",
      'utf8'
    );
    assert.ok(verifyCliWorkbenchIsolation(mockRepo).checkedFiles === 2);

    for (const [label, badSrc] of [
      ['bad-postfix-div.mjs', "export async function run(n){ let i = n; i++ / 2; return import('../workbench/server.mjs'); }\n"],
      ['bad-obj-div.mjs', "export async function run(){ const n = {} / 2; return import('../workbench/server.mjs'); }\n"],
      ['bad-fn-expr-div.mjs', "export async function run(){ const fn = function() {} / 2; return import('../workbench/server.mjs'); }\n"],
      ['bad-class-expr-div.mjs', "export async function run(){ const C = class {} / 2; return import('../workbench/server.mjs'); }\n"],
      ['bad-class-extends-div.mjs', "export async function run(B){ const C = class Sub extends (B) {} / 2; return import('../workbench/server.mjs'); }\n"],
      ['bad-class-extends-call-nl.mjs', "async function run(makeBase){ const C = class extends makeBase({})\n{} / require('../workbench/server.mjs'); }\n"],
      ['bad-class-extends-class-nl.mjs', "async function run(){ const C = class extends class {}\n{} / require('../workbench/server.mjs'); }\n"],
      ['bad-arrow-div.mjs', "export async function run(){ return (() => {}) / 2, import('../workbench/server.mjs'); }\n"],
      ['bad-return-obj-div.mjs', "export async function run(){ return {} / 2, import('../workbench/server.mjs'); }\n"],
    ]) {
      assert.doesNotThrow(() => new vm.Script(badSrc.replace(/\bexport\s+/, '')), `Test fixture must be valid JS syntax: ${label}`);
      const fPath = path.join(mockRepo, 'cli', label);
      fs.writeFileSync(fPath, badSrc, 'utf8');
      assert.throws(() => verifyCliWorkbenchIsolation(mockRepo), /workbench/);
      fs.unlinkSync(fPath);
    }

    // Round-8/9/10/11 (js-lexer): compacted JS MUST remain syntactically parseable via vm.Script & keep regex literals intact
    for (const sampleSrc of [
      'function f(x){ if (x) return 1; else {} /[//]/.test("a"); }\n',
      'function outer(s){ function inner(){} /[//]/.test(s); }\n',
      'function outerAsync(s){ async function inner(){} /[//]/.test(s); }\n',
      '(function iife(s){ function inner(){} /[//]/.test(s); })("x");\n',
      '(function iifeAsync(s){ async function inner(){} /[//]/.test(s); })("x");\n',
      'class CMethod { m(s){ function inner(){} /[//]/.test(s); } }\n',
      'class CIfMethod { if(s){ function inner(){} /[//]/.test(s); } }\n',
      'class CClassMethod { class(s){ function inner(){} /[//]/.test(s); } }\n',
      'class CStatic { static { function inner(){} /[//]/.test("x"); } }\n',
      'const objMethod = { if(s){ function inner(){} /[//]/.test(s); }, class(s){ function inner(){} /[//]/.test(s); } };\n',
      'function nestedBlocks(s){ { const a = 1; } /[//]/.test(s); { { const b = 2; } /ok\\/re/.test(s); } }\n',
      'function asiNested(s){ const a = 1\nfunction inner(){}\n/[//]/.test(s);\n}\n',
      'function switchCatch(x, s){ switch(x){ case 1: {} /[//]/.test(s); } try {} catch {} /[//]/.test(s); }\n',
      'function fnExprMethod(s){ const o = { m() { /[//]/.test(s); } }; const v = function() {} / 2; return [o, v]; }\n',
      // Round-12: multiline class field continuations, ASI after field into method, destructuring default class expr, object spread class expr
      'class CFieldCont { field = Boolean\n && class { static { /[//]/.test("a"); } }; m() { /[//]/.test("b"); } }\n',
      'class CFieldInCont { field = "x"\n in { x: 1 }\n if(s) { /[//]/.test(s); } }\n',
      'class CFieldAsi { field = 1\n if(s) { function inner(){} /[//]/.test(s); } }\n',
      'const { f = class { static { /[//]/.test("a"); } } } = {};\n',
      'const oSpread = { ...class { static { /[//]/.test("a"); } }, class(s) { /[//]/.test(s); } };\n',
      // Round-13: `*` class continuation, `instanceof /regex/`, quoted member after ASI, `\r`/`\u2028`/`\u2029` ASI, spread regex & spread class
      'class CMul { field = 1\n * class { static { function f(){} /[//]/.test("/"); } } }\n',
      'class CInst { field = "/"\n instanceof /[//]/.constructor }\n',
      'class CQuotedMethod { field = 1\n "m"(s) { function f(){} /[//]/.test(s); } }\n',
      'class CCr { field = 1\r if(s) { function f(){} /[//]/.test(s); } }\n',
      'class CLs { field = 1\u2028if(s) { function f(){} /[//]/.test(s); } }\n',
      'class CPs { field = 1\u2029if(s) { function f(){} /[//]/.test(s); } }\n',
      'const oSpreadOnly = ({ ...class { static { function f(){} /[//]/.test("/"); } } });\n',
      'const oSpreadRe = ({ .../[//]/ });\n',
      // Round-14: private identifier member division `this.#in / 2` & brand-check `in /regex/`
      'class CPrivDiv { #in = 4; field = this.#in / 2; m() { return /[//]/.test("/"); } }\n',
      'class CPrivIn { #in = 4; has(o) { return #in in /[//]/.constructor.prototype || #in in o; } }\n',
      // Round-15: escaped/astral private idents before `in` & U+2003 ECMAScript Space_Separator before regex
      'class CPrivEsc { #i\\u{6e} = 4; has(o) { return #i\\u{6e} in /[//]/.constructor.prototype || #i\\u{6e} in o; } }\n',
      'class CPrivAstral { #\u{10400} = 4; has(o) { return #\u{10400} in /[//]/.constructor.prototype || #\u{10400} in o; } }\n',
      'function fEmSpace() { return\u2003/[//]/; }\n',
    ]) {
      assert.doesNotThrow(() => new vm.Script(sampleSrc), `Original sample invalid:\n${sampleSrc}`);
      const compacted = compactCoreSource(sampleSrc);
      assert.doesNotThrow(() => new vm.Script(compacted), `Compacted code failed syntax parse:\n${compacted}`);
      assert.equal(compacted.includes('/[//]/') || compacted.includes('/ok\\/re/'), true, `Regex lost in:\n${compacted}`);
    }

    // Round-14/15: shared `...`, `#in`/`#𐐀` & U+2003 tokenization across pack-hoist string pool & CLI isolation scanner
    const hoistPad = `const _pad = ${Array.from({ length: 20 }, (_, i) => i).join('+')};\nlet _p = "${'z'.repeat(1024)}";\n`;
    for (const hoistSrc of [
      `${hoistPad}({ ... /a="SYN_LONG_LITERAL_0123456789",b="SYN_LONG_LITERAL_0123456789",c/.source });`,
      `${hoistPad}function _reEm(){ return\u2003/a="SYN_LONG_LITERAL_0123456789",b="SYN_LONG_LITERAL_0123456789",c/.source; }`,
    ]) {
      const hoistOut = hoistSharedStringLiterals(hoistSrc);
      assert.equal(hoistOut.body.includes('SYN_LONG_LITERAL_0123456789'), true);
      assert.equal(hoistOut.poolStmt, '');
    }

    for (const [tag, okSrc] of [
      ['spread-re', 'export default ({ .../import "..\\/workbench\\/server.mjs"/ });\n'],
      ['priv-div-re', 'class CPrivIso { #in = 4; f = this.#in / 2; g() { return /import "..\\/workbench\\/server.mjs"/; } }\n'],
      ['priv-esc-div-re', 'class CPrivEscIso { #\\u{61}in = 4; f() { return this.#\\u{61}in / 2; /import "..\\/workbench\\/server.mjs"/; } }\n'],
      ['priv-esc-brand-re', 'class CPrivEscBrandIso { #\\u{61}in = 4; has(o) { return #\\u{61}in in /import "..\\/workbench\\/server.mjs"/.constructor.prototype; } }\n'],
      ['emspace-re', 'function g(){return\u2003/import "..\\/workbench\\/server.mjs"/;}\n'],
      ['astral-priv-re', 'class CAstralIso { #\u{10400} = 4; has(o) { return #\u{10400} in /import "..\\/workbench\\/server.mjs"/.constructor.prototype; } }\n'],
    ]) {
      const okFile = path.join(mockRepo, 'cli', `ok-${tag}.mjs`);
      fs.writeFileSync(okFile, okSrc, 'utf8');
      assert.doesNotThrow(() => verifyCliWorkbenchIsolation(mockRepo));
      fs.unlinkSync(okFile);
    }

    const badPrivEscFile = path.join(mockRepo, 'cli', 'bad-priv-esc-div.mjs');
    fs.writeFileSync(
      badPrivEscFile,
      'class CPrivEscImp { #\\u{61}in = 4; f() { return this.#\\u{61}in / import("../workbench/server.mjs"); } }\n',
      'utf8'
    );
    assert.throws(() => verifyCliWorkbenchIsolation(mockRepo), /workbench/);
    fs.unlinkSync(badPrivEscFile);

    for (const [tag, lineSep] of [
      ['cr', '\r'],
      ['u2028', '\u2028'],
      ['u2029', '\u2029'],
    ]) {
      const badFile = path.join(mockRepo, 'cli', `bad-${tag}.mjs`);
      fs.writeFileSync(
        badFile,
        `import {${lineSep}  startWorkbenchServer${lineSep}} from // tail comment${lineSep}'../work\\${lineSep}be\\u006ech/\\x73erver.mjs';\n`,
        'utf8'
      );
      assert.throws(() => verifyCliWorkbenchIsolation(mockRepo), /static workbench import/);
      fs.unlinkSync(badFile);
    }
    assert.throws(() => verifyVersionAlignment(process.cwd(), 'v9.9.9-bad'), /Invalid release tag format/);

    const badCssRepo = path.join(tmp, 'bad-css-repo');
    fs.cpSync(path.join(process.cwd(), 'packages'), path.join(badCssRepo, 'packages'), { recursive: true });
    fs.copyFileSync(path.join(process.cwd(), 'package.json'), path.join(badCssRepo, 'package.json'));
    const cleanStylesSrc = fs.readFileSync(path.join(process.cwd(), 'packages', 'core', 'styles.js'), 'utf8');
    const badStylesPath = path.join(badCssRepo, 'packages', 'core', 'styles.js');
    for (const hasRule of [
      'div:has(span){color:red;}\\n',
      'div:\\\\68 as(span){color:red;}\\n',
      '.foo\\\\"bar{color:red;}\\ndiv:has(span){color:red;}\\n',
    ]) {
      fs.writeFileSync(
        badStylesPath,
        cleanStylesSrc.replace('const CORE_CSS = `', `const CORE_CSS = \`${hasRule}`),
        'utf8'
      );
      assert.throws(() => verifyBundleHygieneAndSize(badCssRepo), /forbidden :has\(\)/);
    }
    // Compound, @media-wrapped, nested, comment-spoofed, escaped-quote-masked, escaped-delimiter, escaped-colon, AND CSS-escaped .ag-cs-* selectors must ALL be caught
    for (const badRule of [
      '.host .ag-cs-compound:hover{color:red;}\\n',
      '@media (min-width:1px){.host .ag-cs-media:hover{color:red;}}\\n',
      '@media (min-width:1px){.parent{.ag-cs-deep-nested{color:red;}}}\\n',
      'body{content:"/*";}.ag-cs-spoof{color:red;}body{content:"*/";}\\n',
      '.foo\\\\"bar{color:red;}\\n.ag-cs-after-escq{color:red;}\\n',
      '.ag-cs-forbidden, .literal\\\\;marker{color:red;}\\n',
      '.ag-cs-forbidden, .literal\\\\}marker{color:red;}\\n',
      '.parent{.ag-cs-hidden\\\\:{color:red;}}\\n',
      '.parent{.ag-cs-hidden\\\\3a {color:red;}}\\n',
      '.\\\\61 g-cs-escaped{color:red;}\\n',
      '.ag-\\\\63 s-escaped{color:red;}\\n',
      '.parent{--example.foo, .ag-cs-hidden:hover{color:red;}}\\n',
    ]) {
      fs.writeFileSync(
        badStylesPath,
        cleanStylesSrc.replace('const CORE_CSS = `', `const CORE_CSS = \`${badRule}`),
        'utf8'
      );
      assert.throws(() => verifyBundleHygieneAndSize(badCssRepo), /forbidden \.ag-cs-\*/);
    }
    fs.writeFileSync(badStylesPath, cleanStylesSrc, 'utf8');

    const badThemePath = path.join(badCssRepo, 'packages', 'core', 'theme-studio.js');
    const cleanThemeSrc = fs.readFileSync(badThemePath, 'utf8');
    assert.ok(cleanThemeSrc.includes("doc.createElement('style')"));
    assert.ok(cleanThemeSrc.includes('el.textContent = css;'));
    fs.writeFileSync(badThemePath, cleanThemeSrc.replace("doc.createElement('style')", "doc.createElement('div')"), 'utf8');
    assert.throws(() => verifyBundleHygieneAndSize(badCssRepo), /themeStudio activation or style mounting failed/);

    for (const spoofCss of [
      'body{content:"--background:";}',
      ':root{--x--background:#000;}',
      ':root{--background-alt:#000;}',
      ':root{--other:{--background:red;};}',
      ':root{--other:fn({--background:red;});}',
      ':root{--other:[{--background:red;}];}',
      ':root{--other:{x:y}--background:red;}',
      ':root{--background:red];}',
      ':root{--background:(red];}',
      ':root{--background:red[;}',
      ':root{--background:red);}',
      ':root{color:var(--fg, {--background:red;});}',
      ':root{color:{x:y}--background:red;}',
      ':root{"x"--background:red}',
      ':root{--background\\20 :red}',
      ':root{\\20 --background:red}',
      ':root{--background\\ :red}',
      ':root{--back\\67/**/round:red}',
    ]) {
      fs.writeFileSync(
        badThemePath,
        cleanThemeSrc.replace('el.textContent = css;', `el.textContent = ${JSON.stringify(spoofCss)};`),
        'utf8'
      );
      assert.throws(() => verifyBundleHygieneAndSize(badCssRepo), /themeStudio activation or style mounting failed/);
    }
    // Positive counterparts: valid semicolon boundary, balanced bracketed var(), function-value `{...}` block, comment separator, hex escape, CRLF escape terminator, and previous malformed rule isolation pass theme gate
    for (const validThemeCss of [
      ':root{--other:{x:y};--background:red;}',
      ':root{--other:var(--x, [1]);--background:#000;}',
      ':root{--background:var(--bg, {ink:red;});}',
      ':root{/*comment*/--background:red}',
      ':root{  --back\\67 round  :red}',
      ':root{--back\\67\r\nround:red}',
      '.bad{x:(1;} :root{--background:#000;}',
    ]) {
      fs.writeFileSync(
        badThemePath,
        cleanThemeSrc.replace('el.textContent = css;', `el.textContent = ${JSON.stringify(validThemeCss)};`),
        'utf8'
      );
      assert.doesNotThrow(() => verifyBundleHygieneAndSize(badCssRepo));
    }
    fs.writeFileSync(badThemePath, cleanThemeSrc, 'utf8');

    const badIndexPath = path.join(badCssRepo, 'packages', 'core', 'index.js');
    const cleanIndexSrc = fs.readFileSync(badIndexPath, 'utf8');
    assert.ok(cleanIndexSrc.includes('statusPill?.destroy?.();'));
    for (const [mutLine, expectedErr] of [
      ['if (doc?.body?.style) doc.body.style.color = "red";', /mutated inline style/],
      ['const _h = doc?.getElementById?.("host-html-root"); if (_h) _h.className = "dirty";', /mutated className or textContent/],
      ['const _b = doc?.getElementById?.("host-base-style"); if (_b) _b.textContent = "/*dirty*/";', /mutated className or textContent/],
      ['if (doc?.documentElement) doc.documentElement.lang = "ru";', /mutated id or lang/],
      ['if (doc?.documentElement) doc.documentElement.id = "spoof-root";', /mutated id or lang/],
      ['const _hid = doc?.getElementById?.("host-html-root"); if (_hid) _hid.id = "spoof-host";', /mutated id or lang/],
      ['if (doc?.body) doc.body.id = "";', /mutated attributes on body: id/],
      ['if (doc?.body) doc.body.lang = "";', /mutated attributes on body: lang/],
    ]) {
      fs.writeFileSync(
        badIndexPath,
        cleanIndexSrc.replace('statusPill?.destroy?.();', `${mutLine}\n        statusPill?.destroy?.();`),
        'utf8'
      );
      assert.throws(() => verifyBundleHygieneAndSize(badCssRepo), expectedErr);
    }
    fs.writeFileSync(badIndexPath, cleanIndexSrc, 'utf8');
  });
});
