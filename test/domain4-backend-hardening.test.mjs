import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

import { buildInjectExpression, readExtendedPackFile } from '../cli/bundle.mjs';
import { parseCliArgs, readLocalSagConfig, mergeMigratedConfigPatch, buildConfigPatchFromOpts } from '../cli/cdp/config-migration.mjs';
import { evaluateDoctorHealth, inspectMarketplaceCompliance, inspectPrismInstall, runDoctor, inspectNovInstall, formatDoctorHuman } from '../cli/cdp/doctor-probes.mjs';
import { SagKeepaliveController, executeLaunchPlan, runKeepaliveCli, parseLauncherArgs, readPrismRelaunchState } from '../cli/launcher.mjs';
import { applyPrismMigration, inspectPrismMigration } from '../cli/launch/prism-migration.mjs';
import { copyFileSafeAtomic } from '../cli/platform-utils.mjs';
import { installLocalPlugin, parseInstallArgs } from '../cli/install-plugin.mjs';
import { runSagCli } from '../cli/sag-cli.mjs';
import { auditAntigravityStorage, createStorageBackup, formatStorageAuditHuman, parseStorageArgs } from '../cli/storage-doctor.mjs';
import { inspectSqliteCompanions } from '../cli/storage/redaction.mjs';
import { commitStagedBatches } from '../scripts/i18n/prepare-batches.mjs';
import { commitStagedExtPacks } from '../scripts/i18n/build-ext-packs.mjs';
import { updateProviderConfig } from '../cli/translation/secrets-store.mjs';
import {
  TranslatorService,
  isBlockedResolvedIp,
  readProviderSecrets,
  requestDirectSafe,
  requestViaHttpProxy,
  resolveVerifiedDnsAddress,
  validateEndpointUrl,
  writeProviderSecrets,
} from '../cli/translator-service.mjs';
import { fetchLocalQuotaSummary, normalizeLocalQuotaSummary, parseWatchArgs, SagWatchDaemon } from '../cli/watch-daemon.mjs';
import {
  verifyBundleHygieneAndSize,
  verifyDocsVersionSync,
  verifyMarketplaceAndPackageManifest,
  verifyVersionAlignment,
} from '../cli/installer/release-gates.mjs';
import { runWorkbenchCli, startWorkbenchServer } from '../workbench/server.mjs';

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-sag-d4-'));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function withTempDirAsync(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-sag-d4-'));
  try {
    return await fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('Domain 4 Batch 4A: CLI help/arg whitelists, Keepalive strict --dry-run, Watch JSON stdout & Doctor health contract', async () => {
  await withTempDirAsync(async (tmp) => {
    // 1. CLI argument parsers accept --help without losing default shape, and reject unknown/conflicting flags
    assert.equal(parseInstallArgs(['--help']).help, true);
    assert.throws(() => parseInstallArgs(['--bogus-flag']), /Unknown/i);

    assert.equal(parseLauncherArgs(['--help']).help, true);
    assert.throws(() => parseLauncherArgs(['--not-a-flag']), /Unknown/i);

    assert.equal(parseWatchArgs(['--help']).help, true);
    assert.throws(() => parseWatchArgs(['--wat']), /Unknown/i);

    assert.equal(parseCliArgs(['--help']).help, true);
    assert.throws(() => parseCliArgs(['--attach', '--remove']), /Conflicting action/i);
    assert.throws(() => parseCliArgs(['--remove'], { fixedAction: 'attach' }), /Conflicting action/i);
    assert.throws(() => parseCliArgs(['--unknown-opt']), /Unknown option/i);

    // 2. sag-cli rejects unknown subcommands/flags cleanly & runs storage/help without writing to host
    const errs = [];
    const outs = [];
    const ioBase = { stdout: (s) => outs.push(s), stderr: (s) => errs.push(s), homeDir: tmp, env: {}, platform: process.platform };
    const badCmd = await runSagCli(['nonexistent-subcmd'], ioBase);
    assert.equal(badCmd.ok, false);
    assert.equal(badCmd.exitCode, 1);

    const helpRes = await runSagCli(['storage', '--help'], ioBase);
    assert.equal(helpRes.ok, true);
    assert.equal(helpRes.exitCode, 0);
    assert.ok(!outs.join('\n').includes('storage backup redacted'), 'Help text must not claim redacted backup');

    await assert.rejects(() => runSagCli(['storage', 'backup', '--unknown'], ioBase), /Unknown argument/i);

    // 3. Keepalive strict --dry-run: never enters daemon loop or CDP/process spawn probes
    let touchedProbes = false;
    const kaDry = await runKeepaliveCli(['--dry-run', '--json'], {
      homeDir: tmp,
      env: {},
      stdout: () => {},
      stderr: () => {},
      execFileFn: async () => ({ stdout: '' }),
      spawnFn: () => { touchedProbes = true; throw new Error('Must not spawn on dry-run'); },
      listTargets: async () => { touchedProbes = true; return []; },
    });
    assert.equal(kaDry.ok, true);
    assert.equal(kaDry.dryRun, true);
    assert.equal(touchedProbes, false, 'keepalive --dry-run must evaluate plan without probing windows or spawning');

    // 4. Watch --once --json keeps stdout pure JSON (no multi-JSON logs mixed into stdout)
    const watchStdout = [];
    const watchStderr = [];
    const daemon = new SagWatchDaemon({
      once: true,
      json: true,
      explicitPort: 61999,
      homeDir: tmp,
      env: {},
      listTargets: async () => [],
      stdout: (s) => watchStdout.push(s),
      stderr: (s) => watchStderr.push(s),
    });
    await daemon.reconcileOnce();
    assert.equal(watchStdout.length, 0);
    await daemon.stop();

    // 5. Doctor rejects non-array /json CDP responses, corrupt NOV config, and enforces strict healthStatus
    const badCdpDoc = await runDoctor({
      port: 61998,
      homeDir: tmp,
      env: {},
      repoRoot: tmp,
      prismInstall: {
        installed: { found: false, version: null, channel: null, unifiedSettingsHookReady: false },
        devCheckout: { found: false, version: null, channel: null, unifiedSettingsHookReady: false },
      },
      listTargets: async () => ({ unexpected: true }),
    });
    assert.equal(badCdpDoc.cdp.reachable, false);
    assert.equal(badCdpDoc.cdp.invalidResponse, true);

    const novDataDir = path.join(tmp, '.agy-nov-data');
    fs.mkdirSync(novDataDir, { recursive: true });
    fs.writeFileSync(path.join(novDataDir, 'config.json'), '{corrupt json', 'utf8');
    const novReport = inspectNovInstall({ homeDir: tmp, env: { AGY_NOV_DATA_DIR: novDataDir } });
    assert.equal(novReport.configCorrupt, true);

    const hBad = evaluateDoctorHealth({
      node: { ok: true },
      cdp: { port: 61998, reachable: false, invalidResponse: true },
      sagInstall: { found: false },
      prismInstall: { installed: { found: false } },
      novInstall: { installed: false },
    });
    assert.equal(hBad.ok, false);
    assert.equal(hBad.healthStatus, 'unreachable');

    const human = formatDoctorHuman({
      ok: true,
      healthStatus: 'setup-required',
      exitCode: 0,
      node: { ok: true, version: process.version },
      cdp: { port: 9222, reachable: true, hostTargets: 1 },
      sagInstall: { found: false },
      prismInstall: { installed: { found: false } },
      novInstall: { installed: false, enabledCount: 0, preset: 'custom' },
      remediation: [],
    });
    assert.doesNotMatch(human, /\b0600\b|\bpayload\b|双星协同桥已就绪/i);
  });
});

test('Domain 4 Batch 4B-1/2: Config migration array & preset handling + Prism atomic secret-endpoint isolation', () => {
  withTempDir((tmp) => {
    // 1. readLocalSagConfig keeps bounded autoAcceptCustomPatterns (including []) and strips invalid scalar types
    const cfgPath = path.join(tmp, 'sag-cfg.json');
    fs.writeFileSync(
      cfgPath,
      JSON.stringify({
        compactThreshold: 'bad-type',
        countdownSeconds: 'NaN',
        themePreset: 42,
        autoAcceptPolicy: 'custom',
        autoAcceptCustomPatterns: ['  git status  ', '', 123],
        modules: {
          thoughtTranslate: true,
          safeAutoAccept: 'yes',
        },
      }),
      'utf8'
    );
    const loaded = readLocalSagConfig({ explicitPath: cfgPath });
    assert.ok(loaded);
    assert.equal(loaded.compactThreshold, undefined, 'Invalid compactThreshold string must be stripped');
    assert.equal(loaded.countdownSeconds, undefined, 'Invalid countdownSeconds must be stripped');
    assert.equal(loaded.themePreset, undefined, 'Invalid numeric themePreset must be stripped');
    assert.deepEqual(loaded.autoAcceptCustomPatterns, ['git status']);
    assert.equal(loaded.modules.thoughtTranslate, true);
    assert.equal(loaded.modules.safeAutoAccept, undefined);

    // Explicit [] empty autoAcceptCustomPatterns survives
    fs.writeFileSync(cfgPath, JSON.stringify({ autoAcceptCustomPatterns: [] }), 'utf8');
    const emptyArrLoaded = readLocalSagConfig({ explicitPath: cfgPath });
    assert.deepEqual(emptyArrLoaded.autoAcceptCustomPatterns, []);

    // 2. mergeMigratedConfigPatch preserves thoughtTranslate on --preset=power, NOT on --preset=i18n-only or explicit override
    const loadedWithThought = { modules: { thoughtTranslate: true } };
    const powerMerged = mergeMigratedConfigPatch(buildConfigPatchFromOpts({ preset: 'power' }), loadedWithThought);
    assert.equal(powerMerged.modules.thoughtTranslate, true);

    const i18nMerged = mergeMigratedConfigPatch(buildConfigPatchFromOpts({ preset: 'i18n-only' }), loadedWithThought);
    assert.equal(i18nMerged.modules.thoughtTranslate, false, '--preset=i18n-only must keep thoughtTranslate=false');

    const explicitOff = mergeMigratedConfigPatch({ modules: { thoughtTranslate: false } }, loadedWithThought);
    assert.equal(explicitOff.modules.thoughtTranslate, false, 'Explicit caller false must not be forced back to true');

    // 3. applyPrismMigration validates secrets BEFORE writing config.json, and unbinds old openai key when baseUrl changes
    const prismPluginDir = path.join(tmp, '.gemini', 'config', 'plugins', 'obsidian-prism');
    const prismConfigDir = path.join(tmp, '.gemini', 'config');
    const xdgDir = path.join(tmp, 'xdg-cfg');
    fs.mkdirSync(prismPluginDir, { recursive: true });
    fs.mkdirSync(xdgDir, { recursive: true });

    fs.writeFileSync(path.join(prismPluginDir, 'config.json'), JSON.stringify({ palette: 'obsidian', thoughtTranslate: true }));
    fs.writeFileSync(
      path.join(prismConfigDir, 'obsidian-prism-thought.json'),
      JSON.stringify({
        activeProfileId: 'custom_ep',
        profiles: [{ id: 'custom_ep', name: 'NewProxy', baseUrl: 'https://new-endpoint.example/v1', model: 'gpt-4o-mini', apiKey: '' }],
      })
    );

    // Corrupt existing secrets file -> applyPrismMigration must abort BEFORE writing config.json
    const resolvedSagDir = path.join(xdgDir, 'agy-sag');
    fs.mkdirSync(resolvedSagDir, { recursive: true });
    const badSecretsPath = path.join(resolvedSagDir, 'translator-secrets.json');
    fs.writeFileSync(badSecretsPath, '{corrupted json!', 'utf8');
    assert.throws(
      () =>
        applyPrismMigration({
          prismPluginDir,
          prismConfigDir,
          homeDir: tmp,
          env: { XDG_CONFIG_HOME: xdgDir },
          platform: 'linux',
          dryRun: false,
        }),
      /corrupted secrets store/i
    );
    assert.equal(
      fs.existsSync(path.join(resolvedSagDir, 'config.json')),
      false,
      'config.json must not be half-written when secrets preflight fails'
    );

    // Valid existing secrets with old baseUrl & old apiKey -> migrating new baseUrl without new key MUST drop old apiKey
    fs.unlinkSync(badSecretsPath);
    writeProviderSecrets(
      {
        providers: {
          openai: { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: 'sk-old-openai-secret' },
        },
      },
      { explicitPath: badSecretsPath }
    );
    const migRes = applyPrismMigration({
      prismPluginDir,
      prismConfigDir,
      homeDir: tmp,
      env: { XDG_CONFIG_HOME: xdgDir },
      platform: 'linux',
      dryRun: false,
    });
    assert.equal(migRes.written, true);
    assert.equal(migRes.sagConfigDir, resolvedSagDir, 'Respects XDG_CONFIG_HOME consistently');
    const savedSecrets = JSON.parse(fs.readFileSync(badSecretsPath, 'utf8'));
    assert.equal(savedSecrets.providers.openai.baseUrl, 'https://new-endpoint.example/v1');
    assert.equal(savedSecrets.providers.openai.apiKey, '', 'Old OpenAI secret must NOT be paired with new baseUrl');
  });
});

test('Domain 4 Batch 4B-3: DNS SSRF protection, endpoint-scoped cache, per-window cancel & disk clear error reporting', async () => {
  await withTempDirAsync(async (tmp) => {
    // 1. IPv4 / IPv6 / IPv4-mapped / CGNAT / link-local SSRF rules
    for (const badIp of [
      '127.0.0.1',
      '10.20.30.40',
      '172.16.5.4',
      '192.168.1.2',
      '100.64.0.1',
      '169.254.169.254',
      '::1',
      'fc00::1',
      'fe80::1%en0',
      '::ffff:127.0.0.1',
      '::ffff:7f00:1',
      '0:0:0:0:0:ffff:a9fe:a9fe',
    ]) {
      assert.equal(isBlockedResolvedIp(badIp, { allowPrivateLocal: false }), true, `Public mode must block ${badIp}`);
    }
    assert.equal(isBlockedResolvedIp('8.8.8.8', { allowPrivateLocal: false }), false);
    assert.equal(isBlockedResolvedIp('127.0.0.1', { allowPrivateLocal: true }), false);
    assert.equal(isBlockedResolvedIp('169.254.169.254', { allowPrivateLocal: true }), true, 'Metadata IP stays blocked even locally');

    // Public hostname resolving to private IP fails before connecting
    await assert.rejects(
      () =>
        resolveVerifiedDnsAddress('rebind.example.com', {
          allowPrivateLocal: false,
          lookupFn: async () => [{ address: '1.1.1.1', family: 4 }, { address: '127.0.0.1', family: 4 }],
        }),
      /SSRF blocked/i
    );

    // 2. Real loopback requestDirectSafe rejects 3xx redirects without following them
    const srv = http.createServer((req, res) => {
      if (req.url === '/redir') {
        res.writeHead(302, { Location: 'http://127.0.0.1:9999/steal' });
        res.end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    try {
      const { port } = srv.address();
      await assert.rejects(
        () => requestDirectSafe(`http://127.0.0.1:${port}/redir`, { method: 'GET' }),
        /Upstream redirect blocked/i
      );
    } finally {
      await new Promise((r) => srv.close(r));
    }

    // 3. Cache key isolates profiles/endpoints under identical engine & model; per-window cancelRequest isolates requestIds
    const secretsPath = path.join(tmp, 'secrets.json');
    const cachePath = path.join(tmp, 'cache.json');
    writeProviderSecrets(
      {
        proxyMode: 'direct',
        activeProfileId: 'p1',
        profiles: [
          { id: 'p1', name: 'P1', engine: 'openai', baseUrl: 'https://ep-one.example/v1', model: 'gpt-4o-mini', apiKey: 'k1' },
          { id: 'p2', name: 'P2', engine: 'openai', baseUrl: 'https://ep-two.example/v1', model: 'gpt-4o-mini', apiKey: 'k2' },
        ],
      },
      { explicitPath: secretsPath }
    );

    const fetchCalls = [];
    const svc = new TranslatorService({
      secretsPath,
      cachePath,
      env: {},
      fetchFn: async (url, init) => {
        fetchCalls.push(String(url));
        if (String(url).includes('slow.example')) {
          return new Promise((_resolve, reject) => {
            init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true });
          });
        }
        return new Response(
          JSON.stringify({ choices: [{ message: { content: `from:${url}` } }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      },
    });

    const r1 = await svc.translate({ profileId: 'p1', text: 'Same text' });
    const r2 = await svc.translate({ profileId: 'p2', text: 'Same text' });
    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    assert.notEqual(r1.data.translated, r2.data.translated, 'Different profile/endpoint must not share cached translation');
    assert.equal(fetchCalls.length, 2);

    // Per-window cancel isolation: same requestId across winA & winB -> cancelling winA leaves winB running!
    writeProviderSecrets(
      {
        proxyMode: 'direct',
        activeProfileId: 'slowA',
        profiles: [
          { id: 'slowA', name: 'A', engine: 'openai', baseUrl: 'https://slow.example/a/v1', model: 'm', apiKey: 'k' },
          { id: 'fastB', name: 'B', engine: 'openai', baseUrl: 'https://fast.example/b/v1', model: 'm', apiKey: 'k' },
        ],
      },
      { explicitPath: secretsPath }
    );
    let resolveFast;
    const svc2 = new TranslatorService({
      secretsPath,
      env: {},
      fetchFn: (url, init) => {
        if (String(url).includes('slow.example')) {
          return new Promise((_, reject) => {
            init.signal.addEventListener('abort', () => reject(Object.assign(new Error('cancelled'), { name: 'AbortError' })), { once: true });
          });
        }
        return new Promise((resolve) => {
          resolveFast = () =>
            resolve(
              new Response(JSON.stringify({ choices: [{ message: { content: 'winB ok' } }] }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
              })
            );
        });
      },
    });

    const pWinA = svc2.translate({ profileId: 'slowA', requestId: 'shared-req-1', text: 'A text' }, { scopeKey: 'win-A' });
    const pWinB = svc2.translate({ profileId: 'fastB', requestId: 'shared-req-1', text: 'B text' }, { scopeKey: 'win-B' });
    await new Promise((r) => setTimeout(r, 20));
    const cancelRes = svc2.cancelRequest('shared-req-1', 'win-A');
    assert.equal(cancelRes.data.cancelled, true);
    resolveFast?.();
    const [resA, resB] = await Promise.all([pWinA, pWinB]);
    assert.equal(resA.ok, false, 'win-A request should be aborted');
    assert.equal(resB.ok, true, 'win-B request with same requestId must finish unaffected');
    svc.close();
    svc2.close();

    // 4. clearCache reports failure if cache flush fails on disk
    const badCacheTarget = path.join(tmp, 'dir-as-cache');
    fs.mkdirSync(badCacheTarget, { recursive: true });
    const svcBadDisk = new TranslatorService({ secretsPath, cachePath: badCacheTarget, env: {} });
    const clearFail = svcBadDisk.clearCache();
    assert.equal(clearFail.ok, false);
    assert.match(clearFail.error || '', /clear|cache/i);
    svcBadDisk.close();
  });
});

test('Domain 4 Batch 4B-4 & 4C: Installer dry-run parity/exec-bits/lock/cleanup, Backup realpath+WAL recheck, Workbench HTTP & Release Gates', async () => {
  await withTempDirAsync(async (tmp) => {
    // 1. Installer --dry-run runs same preflight checks and preserves mode reporting
    const nonOwned = path.join(tmp, 'unmanaged-target');
    fs.mkdirSync(nonOwned, { recursive: true });
    fs.writeFileSync(path.join(nonOwned, 'foreign.txt'), 'keep me', 'utf8');
    assert.throws(
      () => installLocalPlugin({ targetDir: nonOwned, dryRun: true }),
      /unmanaged directory/i,
      '--dry-run must enforce same unmanaged-directory refusal as live install'
    );

    const symTarget = path.join(tmp, 'sym-target');
    fs.mkdirSync(path.join(tmp, 'real-dir'), { recursive: true });
    fs.symlinkSync(path.join(tmp, 'real-dir'), symTarget, process.platform === 'win32' ? 'junction' : 'dir');
    assert.throws(
      () => installLocalPlugin({ targetDir: symTarget, dryRun: true }),
      /symlink/i,
      '--dry-run must reject symlink target'
    );

    const realInstallDir = path.join(tmp, 'installed-plugin');
    const firstInstall = installLocalPlugin({ targetDir: realInstallDir, dryRun: false });
    assert.equal(firstInstall.ok, true);
    if (process.platform !== 'win32') {
      const cliMode = fs.statSync(path.join(realInstallDir, 'cli', 'sag-cli.mjs')).mode & 0o777;
      assert.equal(cliMode & 0o100, 0o100, 'cli/sag-cli.mjs must keep owner executable bit');
    }

    // Add unmanaged user file and run upgrade with --dry-run (counts preservedFiles accurately without mutating)
    fs.writeFileSync(path.join(realInstallDir, 'user-notes.txt'), 'notes', { mode: 0o600 });
    const dryUpgrade = installLocalPlugin({ targetDir: realInstallDir, dryRun: true });
    assert.equal(dryUpgrade.preservedFiles, 1);
    assert.ok(dryUpgrade.willOverwrite >= 50);

    // Simulate post-commit rmSync failure on backupDir -> install succeeds with cleanupWarning (zero rollback)
    const upgradeWarn = installLocalPlugin({
      targetDir: realInstallDir,
      dryRun: false,
      _ops: {
        rmSync: () => {
          throw Object.assign(new Error('EBUSY mock cleanup lock'), { code: 'EBUSY' });
        },
      },
    });
    assert.equal(upgradeWarn.ok, true);
    assert.match(upgradeWarn.cleanupWarning || '', /EBUSY/);
    assert.ok(fs.existsSync(path.join(realInstallDir, 'plugin.json')));

    // 2. createStorageBackup blocks canonical realpath recursion AND re-checks WAL before copy
    const dataDir = path.join(tmp, 'ag-data');
    fs.mkdirSync(path.join(dataDir, 'brain'), { recursive: true });
    const insideLink = path.join(tmp, 'link-to-data');
    fs.symlinkSync(dataDir, insideLink, process.platform === 'win32' ? 'junction' : 'dir');
    assert.throws(
      () => createStorageBackup({ dataDir, outDir: path.join(insideLink, 'bak') }),
      /infinite recursion/i
    );

    const dbPath = path.join(dataDir, 'state.vscdb');
    fs.writeFileSync(dbPath, Buffer.from('SQLite format 3\0mockdata'));
    fs.writeFileSync(path.join(dataDir, 'brain', 'note.txt'), 'ok', 'utf8');
    const bakOut = path.join(tmp, 'bak-out');
    let hookTriggered = false;
    const bakRes = createStorageBackup({
      dataDir,
      outDir: bakOut,
      dryRun: false,
      copyFileFn: (src, dest, root, opts) => {
        if (!hookTriggered && path.basename(src) === 'note.txt') {
          hookTriggered = true;
          // Activate WAL lock concurrently before state.vscdb is copied!
          fs.writeFileSync(`${dbPath}-wal`, Buffer.alloc(512, 1));
        }
        return fs.statSync(src).size;
      },
    });
    assert.equal(bakRes.walActive, true);
    assert.ok(bakRes.skipped.some((s) => s.relPath === 'state.vscdb' && s.reason === 'sqlite-wal-active'));
    assert.equal(typeof bakRes.skippedCount, 'number');
    assert.equal(typeof bakRes.failedCount, 'number');
    assert.equal(typeof bakRes.bytesWritten, 'number');

    // 3. Workbench HTTP security: HEAD, 405, Host header guard
    const wbSrv = await startWorkbenchServer(0);
    try {
      const { port } = wbSrv.address();
      const headRes = await fetch(`http://127.0.0.1:${port}/workbench-core.js`, { method: 'HEAD' });
      assert.equal(headRes.status, 200);
      assert.equal((await headRes.text()).length, 0);

      const postRes = await fetch(`http://127.0.0.1:${port}/`, { method: 'POST' });
      assert.equal(postRes.status, 405);

      const badHostStatus = await new Promise((resolve, reject) => {
        const req = http.request(
          { host: '127.0.0.1', port, path: '/', method: 'GET', headers: { Host: 'evil.attacker.com:4179' } },
          (res) => {
            res.resume();
            resolve(res.statusCode);
          }
        );
        req.on('error', reject);
        req.end();
      });
      assert.equal(badHostStatus, 403);
    } finally {
      await new Promise((r) => wbSrv.close(r));
    }

    // 4. i18n prepare-batches rejects invalid --batch-size cleanly even when source exists, and fails missing source independently
    const dummyBatchSource = path.join(tmp, 'dummy-entries.json');
    fs.writeFileSync(dummyBatchSource, '[]', 'utf8');
    const badBatchSize = await new Promise((resolve) => {
      const p = spawn(process.execPath, ['scripts/i18n/prepare-batches.mjs', `--source=${dummyBatchSource}`, '--batch-size=-5'], {
        cwd: process.cwd(),
        stdio: 'pipe',
      });
      let stderr = '';
      p.stderr.on('data', (c) => { stderr += String(c); });
      p.on('close', (code) => resolve({ code, stderr }));
    });
    assert.notEqual(badBatchSize.code, 0);
    assert.match(badBatchSize.stderr, /batch-size/i);

    const missingSourceOut = await new Promise((resolve) => {
      const p = spawn(process.execPath, ['scripts/i18n/prepare-batches.mjs', '--source=missing.json', '--batch-size=20'], {
        cwd: process.cwd(),
        stdio: 'pipe',
      });
      p.on('close', (code) => resolve(code));
    });
    assert.notEqual(missingSourceOut, 0);

    // 5. Release gates: all dependency fields, minifier parity, ruDefer margin, doc sync
    assert.ok(verifyVersionAlignment(process.cwd()).packageJson);
    const bundleGate = verifyBundleHygieneAndSize(process.cwd());
    assert.ok(bundleGate.ruDeferMarginBytes > 0);
    // Test verifyDocsVersionSync catches stale README or missing CHANGELOG heading cleanly
    const mockGateRepo = path.join(tmp, 'mock-gate-repo');
    fs.mkdirSync(mockGateRepo, { recursive: true });
    fs.writeFileSync(path.join(mockGateRepo, 'package.json'), JSON.stringify({ version: '2.0.0' }));
    fs.writeFileSync(path.join(mockGateRepo, 'CHANGELOG.md'), '## [1.0.0]\n');
    fs.writeFileSync(path.join(mockGateRepo, 'README.md'), '# agy-Sag\nv2.0.0\n');
    fs.writeFileSync(path.join(mockGateRepo, 'README.zh-CN.md'), '# agy-Sag\nv2.0.0\n');
    assert.throws(() => verifyDocsVersionSync(mockGateRepo), /CHANGELOG\.md missing heading/);
  });
});

test('Domain 4 Round 2 regressions: workbench --help, storage export --dry-run, power+--lang, proxy DNS SSRF, -journal lock, keepalive stop/restart, null plugin.json & >1MiB ext pack gate', async () => {
  await withTempDirAsync(async (tmp) => {
    // 1. workbench --help, storage export --dry-run & --status --preset rejections
    const wbHelp = await runWorkbenchCli(['--help']);
    assert.equal(wbHelp.ok, true);
    assert.equal(wbHelp.help, true);
    assert.throws(() => parseStorageArgs(['export', '--session=s1', '--dry-run']), /--dry-run is only supported/i);
    assert.throws(() => parseCliArgs(['--status', '--preset=power']), /not valid with/i);

    // 2. --preset=power + --lang preserves migrated thoughtTranslate; --preset=i18n-only + --lang keeps false
    const powerLang = mergeMigratedConfigPatch(
      buildConfigPatchFromOpts({ preset: 'power', lang: 'zh-CN' }),
      { modules: { thoughtTranslate: true } }
    );
    assert.equal(powerLang.modules.thoughtTranslate, true);
    assert.equal(powerLang.hostI18nLocale, 'zh-CN');

    const i18nLang = mergeMigratedConfigPatch(
      buildConfigPatchFromOpts({ preset: 'i18n-only', lang: 'zh-CN' }),
      { modules: { thoughtTranslate: true } }
    );
    assert.equal(i18nLang.modules.thoughtTranslate, false);

    // 3. applyPrismMigration preserves existing user config fields & enforces case-sensitive URL path matching + fails when no source exists
    const emptyPrism = path.join(tmp, 'empty-prism');
    const emptyCfg = path.join(tmp, 'empty-cfg');
    const emptySag = path.join(tmp, 'empty-sag');
    assert.throws(
      () => applyPrismMigration({ prismPluginDir: emptyPrism, prismConfigDir: emptyCfg, sagConfigDir: emptySag, dryRun: false, homeDir: tmp }),
      /No valid Obsidian Prism/i
    );

    const pPlug = path.join(tmp, 'p-plug');
    const pCfg = path.join(tmp, 'p-cfg');
    const pSag = path.join(tmp, 'p-sag');
    fs.mkdirSync(pPlug, { recursive: true });
    fs.mkdirSync(pCfg, { recursive: true });
    fs.mkdirSync(pSag, { recursive: true });
    fs.writeFileSync(path.join(pPlug, 'config.json'), JSON.stringify({ palette: 'obsidian', thoughtTranslate: true }));
    fs.writeFileSync(
      path.join(pCfg, 'obsidian-prism-thought.json'),
      JSON.stringify({
        activeProfileId: 'c1',
        profiles: [{ id: 'c1', name: 'Case', baseUrl: 'https://api.example.com/PathB', model: 'm1', apiKey: '' }],
      })
    );
    fs.writeFileSync(path.join(pSag, 'config.json'), JSON.stringify({ compactThreshold: 72, modules: { readingNav: true } }));
    writeProviderSecrets(
      { providers: { openai: { baseUrl: 'https://api.example.com/pathb', model: 'm0', apiKey: 'sk-case-old' } } },
      { explicitPath: path.join(pSag, 'translator-secrets.json') }
    );
    applyPrismMigration({ prismPluginDir: pPlug, prismConfigDir: pCfg, sagConfigDir: pSag, dryRun: false, homeDir: tmp });
    const preservedCfg = JSON.parse(fs.readFileSync(path.join(pSag, 'config.json'), 'utf8'));
    assert.equal(preservedCfg.compactThreshold, 72, 'Existing user settings must survive Prism migration');
    assert.equal(preservedCfg.modules.readingNav, true);
    const caseSec = JSON.parse(fs.readFileSync(path.join(pSag, 'translator-secrets.json'), 'utf8'));
    assert.equal(caseSec.providers.openai.apiKey, '', 'Case-different URL path must not reuse previous API key');

    // 4. Proxy DNS SSRF & CGNAT/ULA URL IP validation
    assert.equal(validateEndpointUrl('https://100.64.0.1/v1').ok, false);
    assert.equal(validateEndpointUrl('https://[fc00::1]/v1').ok, false);
    await assert.rejects(
      () =>
        requestViaHttpProxy(
          'https://internal-rebind.example.com/v1/chat/completions',
          { method: 'POST' },
          {
            proxyUrl: 'http://127.0.0.1:8080',
            lookupFn: async () => [{ address: '169.254.169.254', family: 4 }],
          }
        ),
      /SSRF blocked/i
    );

    // 5. SQLite -journal lock blocks backup just like -wal/-shm
    const jData = path.join(tmp, 'j-data');
    fs.mkdirSync(jData, { recursive: true });
    fs.writeFileSync(path.join(jData, 'conv.db'), Buffer.from('SQLite format 3\0data'));
    fs.writeFileSync(path.join(jData, 'conv.db-journal'), Buffer.alloc(128, 7));
    const jDry = createStorageBackup({ dataDir: jData, outDir: path.join(tmp, 'j-out'), dryRun: true });
    assert.equal(jDry.walActive, true);
    assert.ok(jDry.skipped.some((s) => s.relPath === 'conv.db' && /sqlite-wal-active/i.test(s.reason)));

    // 6. Doctor null plugin.json & sparse probe formatting
    const nullPlugRepo = path.join(tmp, 'null-plug-repo');
    fs.mkdirSync(path.join(nullPlugRepo, 'sidecars', 'daemon'), { recursive: true });
    fs.writeFileSync(path.join(nullPlugRepo, 'plugin.json'), 'null', 'utf8');
    fs.writeFileSync(path.join(nullPlugRepo, 'sidecars', 'daemon', 'sidecar.json'), JSON.stringify({ command: 'node', args: ['a'] }));
    assert.equal(inspectMarketplaceCompliance(nullPlugRepo).ok, false);
    const sparseText = formatDoctorHuman({
      ok: false,
      healthStatus: 'partial',
      exitCode: 1,
      node: { ok: true, version: process.version },
      cdp: { port: 9222, reachable: true, hostWindowCount: 1, totalTargets: 1 },
      windows: [{ ok: true, title: 'Sparse', url: 'app://x', probe: { sag: { state: 'mounted' } } }],
      hints: [],
    });
    assert.match(sparseText, /Sparse/);

    // 7. Keepalive start->stop->start keeps internal daemon active & aborted launch stops before spawn
    let kaSpawned = false;
    const kaCtrl = new SagKeepaliveController({
      port: 61799,
      homeDir: tmp,
      env: {},
      autoRelaunch: true,
      listTargets: async () => [],
      execFileFn: async () => {
        kaCtrl.stop();
        return { stdout: '' };
      },
      spawnFn: () => {
        kaSpawned = true;
        return { pid: 1 };
      },
      existsSyncFn: () => true,
      statSyncFn: () => ({ isFile: () => true, mode: 0o755 }),
      accessSyncFn: () => {},
    });
    const abortedCycle = await kaCtrl.reconcileOnce();
    assert.equal(abortedCycle.status, 'stopped');
    assert.equal(kaSpawned, false, 'stop() during process detection must abort spawn');
    kaCtrl.start();
    assert.equal(kaCtrl.running, true);
    assert.equal(kaCtrl.daemon.running, true);
    kaCtrl.stop();

    // 8. Oversize >1 MiB ext pack fails strict loader & strict bundle build
    const oversizeExt = path.join(tmp, 'ext-oversize');
    fs.mkdirSync(oversizeExt, { recursive: true });
    fs.writeFileSync(path.join(oversizeExt, 'ru.json'), JSON.stringify({ exact: { a: 'b'.repeat(1_100_000) }, patterns: [] }));
    assert.throws(
      () => readExtendedPackFile('ru', process.cwd(), { extDir: oversizeExt, strict: true }),
      /exceeds|oversize/i
    );
    assert.throws(
      () => buildInjectExpression({ hostI18nLocale: 'ru' }, { extLocale: 'ru', extDir: oversizeExt, strictExtPack: true }),
      /exceeds|oversize/i
    );
  });
});

test('Domain 4 Round 3 hardening: proxy DNS pinning/delegation, keepalive PID-verify abort race, SQLite mid-copy drift + audit -journal, missing ext/ gate, empty Host 403, ancestor symlink root, invalid Prism roots & installer backup parity', async () => {
  await withTempDirAsync(async (tmp) => {
    // 1. Proxy SSRF: pin verified public IP in CONNECT target, allow Fake-IP & ENOTFOUND only on trusted proxies, reject ECONNREFUSED
    const seenConnectTargets = [];
    const mockProxySrv = http.createServer((_req, res) => {
      res.writeHead(405);
      res.end();
    });
    mockProxySrv.on('connect', (req, clientSocket) => {
      seenConnectTargets.push(req.url);
      clientSocket.write('HTTP/1.1 502 MockProxyStopped\r\n\r\n');
      clientSocket.destroy();
    });
    await new Promise((resolve) => mockProxySrv.listen(0, '127.0.0.1', resolve));
    const proxyPort = mockProxySrv.address().port;
    try {
      // 1a. Normal public IP resolution -> pinned IP sent in CONNECT authority (prevents proxy rebinding)
      await assert.rejects(
        requestViaHttpProxy(
          'https://pin-me.example.com/v1/chat/completions',
          { method: 'POST' },
          {
            proxyUrl: `http://127.0.0.1:${proxyPort}`,
            lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
          }
        ),
        /502/
      );
      assert.deepEqual(seenConnectTargets, ['93.184.216.34:443']);

      // 1b. TUN Fake-IP (198.18.0.7) is blocked by default (even on 127.0.0.1 proxy) unless trustProxyDns: true is explicit
      await assert.rejects(
        requestViaHttpProxy(
          'https://tun-default-deny.example.com/v1/chat/completions',
          { method: 'POST' },
          {
            proxyUrl: `http://127.0.0.1:${proxyPort}`,
            lookupFn: async () => [{ address: '198.18.0.7', family: 4 }],
          }
        ),
        /SSRF blocked|Fake-IP/i
      );

      await assert.rejects(
        requestViaHttpProxy(
          'https://tun-delegate.example.com/v1/chat/completions',
          { method: 'POST' },
          {
            proxyUrl: `http://127.0.0.1:${proxyPort}`,
            trustProxyDns: true,
            lookupFn: async () => [{ address: '198.18.0.7', family: 4 }],
          }
        ),
        /502/
      );
      assert.equal(seenConnectTargets[1], 'tun-delegate.example.com:443');

      // 1b-2. Mixed Fake-IP + public IP prefers pinning verified public IP (no hostname delegation fallback)
      await assert.rejects(
        requestViaHttpProxy(
          'https://mixed-dns.example.com/v1/chat/completions',
          { method: 'POST' },
          {
            proxyUrl: `http://127.0.0.1:${proxyPort}`,
            trustProxyDns: true,
            lookupFn: async () => [
              { address: '198.18.0.7', family: 4 },
              { address: '93.184.216.34', family: 4 },
            ],
          }
        ),
        /502/
      );
      assert.equal(seenConnectTargets[2], '93.184.216.34:443');

      // 1c. TUN Fake-IP & ENOTFOUND must be rejected on remote proxy without trustProxyDns
      await assert.rejects(
        requestViaHttpProxy(
          'https://fakeip-remote.example.com/v1',
          { method: 'GET' },
          {
            proxyUrl: 'http://remote-untrusted-proxy.example.com:8080',
            lookupFn: async () => [{ address: '198.18.0.7', family: 4 }],
          }
        ),
        /SSRF blocked|Fake-IP/i
      );
      await assert.rejects(
        requestViaHttpProxy(
          'https://enotfound-remote.example.com/v1',
          { method: 'GET' },
          {
            proxyUrl: 'http://remote-untrusted-proxy.example.com:8080',
            lookupFn: async () => {
              const e = new Error('getaddrinfo ENOTFOUND');
              e.code = 'ENOTFOUND';
              throw e;
            },
          }
        ),
        /DNS resolution failed/i
      );

      // 1d. Non-ENOTFOUND DNS errors (ECONNREFUSED) fail closed even with trustProxyDns: true
      await assert.rejects(
        requestViaHttpProxy(
          'https://refused-dns.example.com/v1',
          { method: 'GET' },
          {
            proxyUrl: `http://127.0.0.1:${proxyPort}`,
            trustProxyDns: true,
            lookupFn: async () => {
              const e = new Error('connect ECONNREFUSED');
              e.code = 'ECONNREFUSED';
              throw e;
            },
          }
        ),
        /DNS resolution failed/i
      );
      // 1e. NAT64 Fake-IP (64:ff9b::198.18.0.7) is classified same as IPv4 Fake-IP; direct literal Fake-IP/NAT64-local URLs are rejected; secrets-store rejects non-boolean trustProxyDns ("false")
      assert.equal(validateEndpointUrl('http://[64:ff9b::198.18.0.7]/v1', { allowPrivateHttp: true }).ok, false);
      assert.equal(validateEndpointUrl('http://[::ffff:198.18.0.7]/v1', { allowPrivateHttp: true }).ok, false);
      assert.equal(validateEndpointUrl('http://[64:ff9b::127.0.0.1]/v1', { allowPrivateHttp: true }).ok, false);
      await assert.rejects(
        requestViaHttpProxy('https://[64:ff9b::198.18.0.7]/v1', { method: 'GET' }, { proxyUrl: `http://127.0.0.1:${proxyPort}`, trustProxyDns: true }),
        /Blocked unsafe host|SSRF blocked/i
      );
      await assert.rejects(
        requestViaHttpProxy('https://[::ffff:198.18.0.7]/v1', { method: 'GET' }, { proxyUrl: `http://127.0.0.1:${proxyPort}`, trustProxyDns: true }),
        /Blocked unsafe host|SSRF blocked/i
      );
      await assert.rejects(
        requestViaHttpProxy(
          'https://nat64-fakeip.example.com/v1',
          { method: 'GET' },
          {
            proxyUrl: `http://127.0.0.1:${proxyPort}`,
            lookupFn: async () => [{ address: '64:ff9b::198.18.0.7', family: 6 }],
          }
        ),
        /SSRF blocked|Fake-IP/i
      );
      await assert.rejects(
        requestViaHttpProxy(
          'https://nat64-fakeip-ok.example.com/v1',
          { method: 'GET' },
          {
            proxyUrl: `http://127.0.0.1:${proxyPort}`,
            trustProxyDns: true,
            lookupFn: async () => [{ address: '64:ff9b::198.18.0.7', family: 6 }],
          }
        ),
        /502/
      );
      const strictBoolPath = path.join(tmp, 'strict-trust-secrets.json');
      fs.writeFileSync(strictBoolPath, JSON.stringify({ version: 1, trustProxyDns: 'false', providers: {} }));
      assert.equal(readProviderSecrets({ explicitPath: strictBoolPath, homeDir: tmp }).trustProxyDns, false);
      const badStrRes = updateProviderConfig({ trustProxyDns: 'false' }, { explicitPath: strictBoolPath, homeDir: tmp });
      assert.equal(badStrRes.ok, false);
      assert.match(badStrRes.error, /boolean/i);
    } finally {
      await new Promise((resolve) => mockProxySrv.close(resolve));
    }

    // 2. Keepalive PID-verify async abort race prevents SIGTERM & spawn; daemon external translator ownership vs factory
    let aborted = false;
    let killCalled = false;
    let spawnedDuringRace = false;
    const dummyBin = path.join(tmp, 'mock-ag-bin');
    fs.writeFileSync(dummyBin, '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    const raceCmd =
      process.platform === 'darwin'
        ? '/Applications/Antigravity.app/Contents/MacOS/Antigravity'
        : process.platform === 'win32'
          ? 'C:\\Program Files\\Antigravity\\Antigravity.exe'
          : '/usr/bin/antigravity';
    const raceRes = await executeLaunchPlan(
      {
        ok: true,
        action: 'graceful-relaunch',
        platform: process.platform,
        port: 61888,
        launchSpec: { command: dummyBin, args: ['--remote-debugging-port=61888'] },
        processes: [{ pid: 999991, commandLine: raceCmd, startMs: 1000 }],
        statePath: path.join(tmp, 'launch-state.json'),
      },
      {
        isAbortedFn: () => aborted,
        verifyProcessesFn: async (pids) => {
          aborted = true;
          return {
            ok: true,
            byPid: new Map([[pids[0], { pid: pids[0], commandLine: raceCmd, startMs: 1000 }]]),
          };
        },
        killFn: () => {
          killCalled = true;
        },
        execFileFn: async () => {
          killCalled = true;
          return { stdout: '' };
        },
        spawnFn: () => {
          spawnedDuringRace = true;
          return { pid: 123 };
        },
        existsSyncFn: () => true,
        statSyncFn: () => ({ isFile: () => true, mode: 0o755 }),
        accessSyncFn: () => {},
      }
    );
    assert.equal(raceRes.action, 'aborted-by-stop');
    assert.equal(raceRes.aborted, true);
    assert.equal(raceRes.quitResult?.signaled, false);
    assert.equal(killCalled, false, 'Must NEVER send termination signal when aborted during PID verification');
    assert.equal(spawnedDuringRace, false);

    // 2b. Even if target process exits naturally during async PID verification, abort still cancels replacement spawn
    let abortedExit = false;
    let spawnedOnSelfExit = false;
    const selfExitAbortRes = await executeLaunchPlan(
      {
        ok: true,
        action: 'graceful-relaunch',
        platform: process.platform,
        port: 61888,
        launchSpec: { command: dummyBin, args: ['--remote-debugging-port=61888'] },
        processes: [{ pid: 999992, commandLine: raceCmd, startMs: 1000 }],
        statePath: path.join(tmp, 'launch-state-selfexit.json'),
      },
      {
        isAbortedFn: () => abortedExit,
        verifyProcessesFn: async () => {
          abortedExit = true;
          return { ok: true, byPid: new Map() };
        },
        isProcessAliveFn: () => false,
        spawnFn: () => {
          spawnedOnSelfExit = true;
          return { pid: 124 };
        },
        existsSyncFn: () => true,
        statSyncFn: () => ({ isFile: () => true, mode: 0o755 }),
        accessSyncFn: () => {},
      }
    );
    assert.equal(selfExitAbortRes.action, 'aborted-by-stop');
    assert.equal(spawnedOnSelfExit, false);

    let extClosed = false;
    const extTranslator = {
      _closed: false,
      close() {
        extClosed = true;
        this._closed = true;
      },
    };
    const extWithFactoryDaemon = new SagWatchDaemon({
      homeDir: tmp,
      env: {},
      explicitPort: 61889,
      translatorService: extTranslator,
      translatorServiceFactory: () => ({ id: 99, close() {} }),
      listTargets: async () => [],
    });
    extWithFactoryDaemon.start();
    extWithFactoryDaemon.stop();
    assert.equal(extClosed, false, 'External shared translatorService must not be closed even when factory is supplied');
    extWithFactoryDaemon.prepareForStart();
    assert.equal(extWithFactoryDaemon.translatorService, extTranslator);
    extWithFactoryDaemon.stop();

    let factorySeq = 0;
    const factDaemon = new SagWatchDaemon({
      homeDir: tmp,
      env: {},
      explicitPort: 61890,
      translatorServiceFactory: () => {
        const id = ++factorySeq;
        let closed = false;
        return {
          id,
          get wasClosed() { return closed; },
          close() {
            closed = true;
          },
        };
      },
      listTargets: async () => [],
    });
    const firstBuilt = factDaemon.translatorService;
    factDaemon.start();
    factDaemon.stop();
    assert.equal(firstBuilt.wasClosed, true);
    assert.equal(factDaemon.translatorService, null, 'stop() must clear closed owned reference');
    factDaemon.prepareForStart();
    assert.equal(factDaemon.translatorService.id, 2, 'Factory instance without _closed flag must rebuild on restart');
    factDaemon.stop();

    // 3. SQLite mid-copy concurrent mutation/lock discards staged copy & marks partial/ok=false; audit checks -journal + unsafe companion
    const midDir = path.join(tmp, 'sqlite-mid');
    const midOut = path.join(tmp, 'sqlite-mid-out');
    fs.mkdirSync(midDir, { recursive: true });
    const midDb = path.join(midDir, 'state.vscdb');
    fs.writeFileSync(midDb, Buffer.from('SQLite format 3\0clean'));
    const midRes = createStorageBackup({
      dataDir: midDir,
      outDir: midOut,
      dryRun: false,
      copyFileFn: (src, stageDst) => {
        fs.writeFileSync(stageDst, Buffer.from('corrupt-half-copy'));
        // Activate rollback journal mid-copy
        fs.writeFileSync(`${src}-journal`, Buffer.alloc(64, 5));
        return 17;
      },
    });
    assert.equal(midRes.walActive, true);
    assert.equal(midRes.ok, false, 'Concurrent lock during SQLite copy must mark backup partial/ok:false');
    assert.equal(midRes.partial, true);
    assert.equal(midRes.copiedFiles, 0);
    assert.equal(fs.existsSync(path.join(midOut, 'state.vscdb')), false, 'Inconsistent mid-copy SQLite must be discarded');
    const journalAudit = auditAntigravityStorage({ dataDir: midDir });
    assert.equal(journalAudit.sqlite.walActive, true);
    assert.equal(journalAudit.sqlite.journalExists, true);
    assert.ok(journalAudit.sqlite.journalBytes > 0);
    const auditTxt = formatStorageAuditHuman(journalAudit);
    assert.match(auditTxt, /WAL ACTIVE/i);
    assert.match(auditTxt, /journal=/i);

    // 3b. Pure source stat drift during copy (no WAL/journal created) also discards staged copy & marks partial
    const driftDir = path.join(tmp, 'sqlite-drift');
    const driftOut = path.join(tmp, 'sqlite-drift-out');
    fs.mkdirSync(driftDir, { recursive: true });
    const driftDb = path.join(driftDir, 'drift.vscdb');
    fs.writeFileSync(driftDb, Buffer.from('SQLite format 3\0v1'));
    const driftRes = createStorageBackup({
      dataDir: driftDir,
      outDir: driftOut,
      dryRun: false,
      copyFileFn: (src, stageDst) => {
        fs.writeFileSync(stageDst, Buffer.from('stale'));
        fs.writeFileSync(src, Buffer.from('SQLite format 3\0v2-changed-concurrently'));
        return 5;
      },
    });
    assert.equal(driftRes.ok, false);
    assert.equal(driftRes.partial, true);
    assert.equal(driftRes.copiedFiles, 0);
    assert.ok(driftRes.copyErrors.some((e) => e.reason === 'sqlite-concurrent-write'));
    assert.equal(fs.existsSync(path.join(driftOut, 'drift.vscdb')), false);

    // 3c. Companion file symlink/directory treated fail-closed as active in BOTH inspectSqliteCompanions AND auditAntigravityStorage
    const symAuditDir = path.join(tmp, 'sym-wal-audit');
    fs.mkdirSync(symAuditDir, { recursive: true });
    const symWalDb = path.join(symAuditDir, 'sym-wal.db');
    fs.writeFileSync(symWalDb, Buffer.from('SQLite format 3\0x'));
    fs.symlinkSync(path.join(tmp, 'nonexistent-target'), `${symWalDb}-wal`);
    assert.equal(inspectSqliteCompanions(symWalDb).active, true);
    assert.equal(auditAntigravityStorage({ dataDir: symAuditDir }).sqlite.walActive, true);

    const dirJournalAuditDir = path.join(tmp, 'dir-journal-audit');
    fs.mkdirSync(dirJournalAuditDir, { recursive: true });
    fs.mkdirSync(path.join(dirJournalAuditDir, 'conversation_summaries.db-journal'));
    assert.equal(auditAntigravityStorage({ dataDir: dirJournalAuditDir }).sqlite.walActive, true);

    // 3d. Non-regular source during copy fails single file with partial/ok=false rather than throwing top-level; custom db name & disappearing EACCES / FIFO caught
    const fifoParent = path.join(tmp, 'nonreg-src-bak');
    const fifoOut = path.join(tmp, 'nonreg-out-bak');
    fs.mkdirSync(fifoParent, { recursive: true });
    const regDb = path.join(fifoParent, 'custom_state.vscdb');
    fs.writeFileSync(regDb, Buffer.from('SQLite format 3\0ok'));
    fs.writeFileSync(path.join(fifoParent, 'sibling.json'), '{"ok":1}');
    const origSwapDir = path.join(tmp, 'swap-dir');
    fs.mkdirSync(origSwapDir, { recursive: true });
    const swapRes = createStorageBackup({
      dataDir: fifoParent,
      outDir: fifoOut,
      dryRun: false,
      copyFileFn: (src, dst, root, opts) => {
        if (src === regDb) {
          fs.rmSync(src, { force: true });
          fs.mkdirSync(src);
        }
        return copyFileSafeAtomic(src, dst, root, opts);
      },
    });
    assert.equal(swapRes.ok, false);
    assert.equal(swapRes.partial, true);
    assert.ok(swapRes.copyErrors.some((e) => /ENOTREG_SOURCE|non-regular|EISDIR/i.test(e.reason) || /custom_state\.vscdb/.test(e.relPath)));
    assert.equal(fs.existsSync(path.join(fifoOut, 'sibling.json')), true);

    // Vanishing or dangling-symlinked source between walk and pre-copy realpath turns into partial copyError, never throwing
    const vanishBakSrc = path.join(tmp, 'vanish-src-bak');
    const vanishBakOut = path.join(tmp, 'vanish-out-bak');
    fs.mkdirSync(vanishBakSrc, { recursive: true });
    const vanishTarget = path.join(vanishBakSrc, 'ephemeral.txt');
    fs.writeFileSync(vanishTarget, 'bye');
    fs.writeFileSync(path.join(vanishBakSrc, 'keep.txt'), 'stay');
    const danglingSwapSrc = path.join(vanishBakSrc, 'swap-sym.txt');
    fs.writeFileSync(danglingSwapSrc, 'tmp');
    const origBackupLstat = fs.lstatSync;
    const vanishCalls = new Map();
    fs.lstatSync = (p, ...rest) => {
      const key = String(p);
      if (key === vanishTarget || key === danglingSwapSrc) {
        const count = (vanishCalls.get(key) || 0) + 1;
        vanishCalls.set(key, count);
        if (count >= 2) {
          if (key === vanishTarget) throw Object.assign(new Error('EACCES'), { code: 'EACCES' });
          const st = origBackupLstat.call(fs, key, ...rest);
          if (st.isFile()) {
            fs.unlinkSync(key);
            fs.symlinkSync(path.join(tmp, 'never-existed-dangling'), key);
          }
          return origBackupLstat.call(fs, key, ...rest);
        }
      }
      return origBackupLstat.call(fs, p, ...rest);
    };
    let vanishBakRes;
    try {
      vanishBakRes = createStorageBackup({ dataDir: vanishBakSrc, outDir: vanishBakOut, dryRun: false });
    } finally {
      fs.lstatSync = origBackupLstat;
    }
    assert.equal(vanishBakRes.ok, false);
    assert.equal(vanishBakRes.partial, true);
    assert.ok(vanishBakRes.copyErrors.some((e) => e.relPath === 'ephemeral.txt' && /EACCES/i.test(e.reason)));
    assert.ok(vanishBakRes.copyErrors.some((e) => e.relPath === 'swap-sym.txt' && /SYMLINK/i.test(e.reason)));
    assert.equal(fs.readFileSync(path.join(vanishBakOut, 'keep.txt'), 'utf8'), 'stay');

    const customWalDir = path.join(tmp, 'custom-wal-only');
    fs.mkdirSync(customWalDir, { recursive: true });
    const customWalOnly = path.join(customWalDir, 'isolated_custom.sqlite-wal');
    fs.writeFileSync(customWalOnly, Buffer.alloc(32, 9));
    assert.equal(auditAntigravityStorage({ dataDir: customWalDir }).sqlite.walActive, true);
    if (process.platform !== 'win32') {
      const fifoAuditDir = path.join(tmp, 'fifo-audit');
      fs.mkdirSync(fifoAuditDir, { recursive: true });
      execFileSync('mkfifo', [path.join(fifoAuditDir, 'weird.vscdb-journal')]);
      assert.equal(auditAntigravityStorage({ dataDir: fifoAuditDir }).sqlite.walActive, true);
    }
    const origLstat = fs.lstatSync;
    const vanishEaccesDir = path.join(tmp, 'vanish-eacces');
    fs.mkdirSync(vanishEaccesDir, { recursive: true });
    const vanishWal = path.join(vanishEaccesDir, 'vanished_nondefault.db-wal');
    fs.writeFileSync(vanishWal, 'x');
    let vanishProbeCount = 0;
    fs.lstatSync = (p, ...rest) => {
      if (String(p) === vanishWal) {
        vanishProbeCount += 1;
        if (vanishProbeCount === 1) throw Object.assign(new Error('EACCES'), { code: 'EACCES' });
        throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
      }
      return origLstat.call(fs, p, ...rest);
    };
    try {
      const vanishAudit = auditAntigravityStorage({ dataDir: vanishEaccesDir });
      assert.equal(vanishAudit.sqlite.walActive, true, 'First-pass EACCES before subsequent ENOENT must preserve active status');
    } finally {
      fs.lstatSync = origLstat;
    }

    // Disappearing non-empty regular WAL seen during walk before companion recheck must preserve walActive: true
    const transientRegWalDir = path.join(tmp, 'transient-regular-wal');
    fs.mkdirSync(transientRegWalDir, { recursive: true });
    const transientDb = path.join(transientRegWalDir, 'transient.db');
    const transientWal = `${transientDb}-wal`;
    fs.writeFileSync(transientDb, Buffer.from('SQLite format 3\0ok'));
    fs.writeFileSync(transientWal, Buffer.alloc(64, 5));
    const origLstatForRegWal = fs.lstatSync;
    let regWalSeenOnce = false;
    fs.lstatSync = (p, ...rest) => {
      if (String(p) === transientWal) {
        if (!regWalSeenOnce) {
          regWalSeenOnce = true;
          return origLstatForRegWal.call(fs, p, ...rest);
        }
        throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
      }
      return origLstatForRegWal.call(fs, p, ...rest);
    };
    try {
      const regWalAudit = auditAntigravityStorage({ dataDir: transientRegWalDir });
      assert.equal(regWalAudit.sqlite.walActive, true, 'Transient non-empty WAL seen during initial walk must preserve walActive: true');
      assert.ok(regWalAudit.sqlite.activeDbPaths.includes('transient.db'));
    } finally {
      fs.lstatSync = origLstatForRegWal;
    }

    // 4. Missing ext pack directory fails i18n validate; build-ext-packs refuses missing/empty batch dirs cleanly
    const noExtRepo = path.join(tmp, 'no-ext-repo');
    fs.mkdirSync(noExtRepo, { recursive: true });
    const valMissingOut = [];
    const valMissingRes = await runSagCli(['i18n', 'validate', '--json'], {
      repoRoot: noExtRepo,
      stdout: (s) => valMissingOut.push(String(s)),
      rawStdout: (s) => valMissingOut.push(String(s)),
    });
    assert.equal(valMissingRes.ok, false);
    assert.equal(valMissingRes.exitCode, 1);
    assert.match(valMissingOut.join('\n'), /Missing extended packs directory/i);

    const dummyBuildSource = path.join(tmp, 'empty-src-entries.json');
    fs.writeFileSync(dummyBuildSource, '[]', 'utf8');
    const emptyEntriesLocDir = path.join(tmp, 'empty-entries-batches');
    fs.mkdirSync(path.join(emptyEntriesLocDir, 'ru'), { recursive: true });
    fs.writeFileSync(path.join(emptyEntriesLocDir, 'ru', 'b01.json'), '{}', 'utf8');
    const emptyBuildRun = await new Promise((resolve) => {
      const p = spawn(
        process.execPath,
        [
          'scripts/i18n/build-ext-packs.mjs',
          `--source=${dummyBuildSource}`,
          `--batches-out=${emptyEntriesLocDir}`,
          '--locales=ru',
        ],
        { cwd: process.cwd(), stdio: 'pipe' }
      );
      let stderr = '';
      p.stderr.on('data', (d) => { stderr += String(d); });
      p.on('close', (code) => resolve({ code, stderr }));
    });
    assert.notEqual(emptyBuildRun.code, 0);
    assert.match(emptyBuildRun.stderr, /0 translation entries/i);
    const missingBatchDir = path.join(tmp, 'missing-batches');
    const missingBatchRun = await new Promise((resolve) => {
      const p = spawn(
        process.execPath,
        [
          'scripts/i18n/build-ext-packs.mjs',
          `--source=${dummyBuildSource}`,
          `--batches-out=${missingBatchDir}`,
          '--locales=ru',
        ],
        { cwd: process.cwd(), stdio: 'pipe' }
      );
      let stderr = '';
      p.stderr.on('data', (d) => { stderr += String(d); });
      p.on('close', (code) => resolve({ code, stderr }));
    });
    assert.notEqual(missingBatchRun.code, 0);
    assert.match(missingBatchRun.stderr, /Missing translation batches directory|No translation batch files/i);

    // 4b. commitStagedExtPacks & commitStagedBatches preserve old outputs on commit failure and preserve backup if rollback fails
    const rbExtDir = path.join(tmp, 'rb-ext-commit');
    fs.mkdirSync(rbExtDir, { recursive: true });
    const stageP1 = path.join(rbExtDir, 'stage-1.json');
    const stageP2 = path.join(rbExtDir, 'stage-2.json');
    const outP1 = path.join(rbExtDir, 'ja.json');
    const outP2 = path.join(rbExtDir, 'ko.json');
    fs.writeFileSync(stageP1, '{"new":1}');
    fs.writeFileSync(stageP2, '{"new":2}');
    fs.writeFileSync(outP1, '{"orig":1}');
    fs.writeFileSync(outP2, '{"orig":2}');
    assert.throws(
      () =>
        commitStagedExtPacks({
          stagedFiles: [
            { stagePath: stageP1, outPath: outP1 },
            { stagePath: stageP2, outPath: outP2 },
          ],
          renameSyncFn: (s, d) => {
            if (d === outP2) throw new Error('simulated second ext rename failure');
            fs.renameSync(s, d);
          },
        }),
      /simulated second ext rename failure/
    );
    assert.equal(fs.readFileSync(outP1, 'utf8'), '{"orig":1}');

    const extDiskBakDir = path.join(tmp, 'rb-ext-disk-backup');
    assert.throws(
      () =>
        commitStagedExtPacks({
          stagedFiles: [
            { stagePath: path.join(rbExtDir, 'stage-3.json'), outPath: outP1 },
            { stagePath: stageP2, outPath: outP2 },
          ],
          backupDir: extDiskBakDir,
          renameSyncFn: (s, d) => {
            if (d === outP2) throw new Error('commit-fail');
            fs.writeFileSync(d, '{"partial":true}');
          },
          writeFileSyncFn: (p, data) => {
            if (String(p) === outP1) throw new Error('rollback-disk-full');
            fs.writeFileSync(p, data);
          },
        }),
      new RegExp(`preserved backups at .*${path.basename(extDiskBakDir)}`, 'i')
    );
    assert.equal(fs.readFileSync(path.join(extDiskBakDir, 'ja.json'), 'utf8'), '{"orig":1}');

    assert.throws(
      () =>
        commitStagedExtPacks({
          stagedFiles: [
            { stagePath: stageP1, outPath: outP1 },
            { stagePath: stageP2, outPath: outP1 },
          ],
          backupDir: path.join(tmp, 'dup-bak'),
        }),
      /Duplicate target ext pack path/i
    );
    assert.throws(
      () =>
        commitStagedExtPacks({
          stagedFiles: [
            { stagePath: stageP1, outPath: outP1 },
            { stagePath: stageP2, outPath: path.join(rbExtDir, 'JA.JSON') },
          ],
          backupDir: path.join(tmp, 'dup-case-bak'),
        }),
      /Duplicate target ext pack path/i
    );

    const batchOut = path.join(tmp, 'batch-rb-out');
    const batchDir = path.join(batchOut, 'batches');
    const glDir = path.join(batchOut, 'glossary');
    const stBDir = path.join(batchOut, 'st', 'batches');
    const stGDir = path.join(batchOut, 'st', 'glossary');
    const stMan = path.join(batchOut, 'st', 'manifest.json');
    const bakRoot = path.join(batchOut, 'st', 'backup');
    fs.mkdirSync(batchDir, { recursive: true });
    fs.mkdirSync(glDir, { recursive: true });
    fs.mkdirSync(stBDir, { recursive: true });
    fs.mkdirSync(stGDir, { recursive: true });
    fs.writeFileSync(path.join(batchDir, 'b01.json'), '{"old":1}');
    fs.writeFileSync(path.join(stBDir, 'b01.json'), '{"new":1}');
    fs.writeFileSync(stMan, '{}');
    assert.throws(
      () =>
        commitStagedBatches({
          out: batchOut,
          batchesDir: batchDir,
          glossaryDir: glDir,
          stageBatchesDir: stBDir,
          stageGlossaryDir: stGDir,
          stageManifest: stMan,
          batchNames: ['b01'],
          locales: [],
          backupRoot: bakRoot,
          renameSyncFn: (from, to) => {
            if (from === stMan) throw new Error('manifest-commit-fail');
            fs.renameSync(from, to);
          },
        }),
      /manifest-commit-fail/
    );
    assert.equal(fs.readFileSync(path.join(batchDir, 'b01.json'), 'utf8'), '{"old":1}');

    fs.writeFileSync(path.join(stBDir, 'b01.json'), '{"new":2}');
    let bFailWrite = false;
    assert.throws(
      () =>
        commitStagedBatches({
          out: batchOut,
          batchesDir: batchDir,
          glossaryDir: glDir,
          stageBatchesDir: stBDir,
          stageGlossaryDir: stGDir,
          stageManifest: stMan,
          batchNames: ['b01'],
          locales: [],
          backupRoot: bakRoot,
          renameSyncFn: (from, to) => {
            if (from === stMan) {
              bFailWrite = true;
              throw new Error('manifest-fail');
            }
            if (bFailWrite && to.endsWith('b01.json')) throw new Error('restore-fail');
            fs.renameSync(from, to);
          },
        }),
      /preserved backup at/i
    );
    assert.equal(fs.existsSync(path.join(bakRoot, 'batches', 'b01.json')), true, 'Backup file must survive rollback failure');

    // 5. Workbench HTTP rejects HTTP/1.0 missing Host, HTTP/1.1 missing Host, and empty Host all with 403
    const wbSrv2 = await startWorkbenchServer(0);
    try {
      const wbPort = wbSrv2.address().port;
      const sendRawHttp = (rawReq) =>
        new Promise((resolve, reject) => {
          const sock = net.connect(wbPort, '127.0.0.1', () => {
            sock.write(rawReq);
          });
          let raw = '';
          sock.on('data', (chunk) => { raw += chunk.toString('utf8'); });
          sock.on('end', () => resolve(raw));
          sock.on('error', reject);
        });
      assert.match(await sendRawHttp('GET / HTTP/1.0\r\n\r\n'), /^HTTP\/1\.1 403 /);
      assert.match(await sendRawHttp('GET / HTTP/1.1\r\nConnection: close\r\n\r\n'), /^HTTP\/1\.1 403 /);
      assert.match(await sendRawHttp('GET / HTTP/1.1\r\nHost:   \r\nConnection: close\r\n\r\n'), /^HTTP\/1\.1 403 /);
    } finally {
      await new Promise((r) => wbSrv2.close(r));
    }

    // 6. Ancestor symlink beyond immediate parent is caught cleanly with distinguishable real fixtures
    const symHome = path.join(tmp, 'sym-home');
    const externalReal = path.join(tmp, 'external-real');
    fs.mkdirSync(symHome, { recursive: true });
    fs.mkdirSync(path.join(externalReal, 'agy-sag'), { recursive: true });
    fs.mkdirSync(path.join(externalReal, 'config', 'plugins', 'obsidian-prism'), { recursive: true });
    fs.writeFileSync(path.join(externalReal, 'agy-sag', 'config.json'), JSON.stringify({ compactThreshold: 75 }));
    fs.writeFileSync(
      path.join(externalReal, 'agy-sag', 'translator-secrets.json'),
      JSON.stringify({
        version: 1,
        profiles: [{ id: 'prof_sym', name: 'SymProfile', engine: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: 'sk-sym' }],
      })
    );
    fs.writeFileSync(
      path.join(externalReal, 'config', 'plugins', 'obsidian-prism', '.relaunch-prompt-state.json'),
      JSON.stringify({ hostPid: 123, hostStartMs: Date.now() })
    );
    fs.symlinkSync(externalReal, path.join(symHome, '.config'), process.platform === 'win32' ? 'junction' : 'dir');
    assert.equal(readLocalSagConfig({ homeDir: symHome, env: {} }), null);
    assert.deepEqual(readProviderSecrets({ homeDir: symHome, env: {} }).profiles, []);

    // Verify positive read works under a normal (non-symlinked) .gemini/config/plugins/obsidian-prism tree first
    const realHomeGemini = path.join(tmp, 'real-home-gemini');
    fs.mkdirSync(path.join(realHomeGemini, '.gemini', 'config', 'plugins', 'obsidian-prism'), { recursive: true });
    fs.writeFileSync(
      path.join(realHomeGemini, '.gemini', 'config', 'plugins', 'obsidian-prism', '.relaunch-prompt-state.json'),
      JSON.stringify({ hostPid: 123, hostStartMs: Date.now() })
    );
    const okRelaunch = readPrismRelaunchState(realHomeGemini, { platform: process.platform });
    assert.equal(okRelaunch.ok, true);
    assert.equal(okRelaunch.state?.hostPid, 123);

    const symHomeGemini = path.join(tmp, 'sym-home-gemini');
    fs.mkdirSync(symHomeGemini, { recursive: true });
    fs.symlinkSync(externalReal, path.join(symHomeGemini, '.gemini'), process.platform === 'win32' ? 'junction' : 'dir');
    const symRelaunch = readPrismRelaunchState(symHomeGemini, { platform: process.platform });
    assert.equal(symRelaunch.ok, false);
    assert.equal(symRelaunch.symlinkRejected, true);

    // 6b. Sandbox inspectPrismInstall never auto-scans sibling checkout even when AGY_PRISM_LIVE_CHECK=1
    const fakeSiblingRoot = path.join(tmp, 'sandbox-repo-parent');
    const fakeRepoDir = path.join(fakeSiblingRoot, 'agy-Sag');
    const fakePrismSibling = path.join(fakeSiblingRoot, 'obsidian-prism-dev');
    fs.mkdirSync(fakeRepoDir, { recursive: true });
    fs.mkdirSync(fakePrismSibling, { recursive: true });
    fs.writeFileSync(path.join(fakePrismSibling, 'package.json'), JSON.stringify({ name: 'obsidian-prism', version: '9.9.9' }));
    const sbPrismCheck = inspectPrismInstall({
      homeDir: tmp,
      repoRoot: fakeRepoDir,
      env: { AGY_SAG_TEST_SANDBOX: '1', AGY_PRISM_LIVE_CHECK: '1' },
    });
    assert.equal(sbPrismCheck.devCheckout.found, false);

    // 7. Prism migration rejects invalid roots, typed-bad values, mixed invalid-generic + valid-thought, and preserves stylePreset/proxyMode
    for (const badPayload of [
      'null',
      '[]',
      '{"unrelated":"value"}',
      '{"modules":{"other":true}}',
      '{"palette":123}',
      '{"hostLocalization":123,"proxyMode":"custom"}',
      '{"plugins":{"obsidian-prism":{}},"proxyMode":"custom"}',
      '{"plugins":{"obsidian-prism":{"unrelated":true}},"stylePreset":"concise"}',
      '{"plugins":{"obsidian-prism":{"hostLocalization":null}},"proxyMode":"custom"}',
      '{"plugins":{"obsidian-prism":{"thoughtTranslate":"garbage"}},"stylePreset":"concise"}',
    ]) {
      const badPlug = path.join(tmp, `bad-plug-${Buffer.byteLength(badPayload)}-${badPayload.slice(1, 7).replace(/[^a-z0-9]/gi, 'x')}`);
      const badCfg = path.join(tmp, `bad-cfg-${Buffer.byteLength(badPayload)}-${badPayload.slice(1, 7).replace(/[^a-z0-9]/gi, 'x')}`);
      const badSag = path.join(tmp, `bad-sag-${Buffer.byteLength(badPayload)}-${badPayload.slice(1, 7).replace(/[^a-z0-9]/gi, 'x')}`);
      fs.mkdirSync(badPlug, { recursive: true });
      fs.mkdirSync(badCfg, { recursive: true });
      fs.writeFileSync(path.join(badPlug, 'config.json'), badPayload, 'utf8');
      const badInsp = inspectPrismMigration({ prismPluginDir: badPlug, prismConfigDir: badCfg, sagConfigDir: badSag, homeDir: tmp });
      assert.equal(badInsp.sources.prismConfigFound, false);
      assert.equal(badInsp.suggestedConfig.modules?.quotaPulse, undefined);
      assert.throws(
        () => applyPrismMigration({ prismPluginDir: badPlug, prismConfigDir: badCfg, sagConfigDir: badSag, dryRun: false, homeDir: tmp }),
        /No valid Obsidian Prism/i
      );
    }

    const genFallbackPlug = path.join(tmp, 'gen-fallback-plug');
    const genFallbackCfg = path.join(tmp, 'gen-fallback-cfg');
    fs.mkdirSync(genFallbackPlug, { recursive: true });
    fs.mkdirSync(genFallbackCfg, { recursive: true });
    fs.writeFileSync(path.join(genFallbackCfg, 'config.json'), JSON.stringify({ proxyMode: 'custom', stylePreset: 'natural', language: 'fr' }));
    assert.equal(
      inspectPrismMigration({ prismPluginDir: genFallbackPlug, prismConfigDir: genFallbackCfg, sagConfigDir: path.join(tmp, 'gen-sag'), homeDir: tmp }).sources.prismConfigFound,
      false,
      'Generic config.json fallback without Prism markers must not be treated as Prism source'
    );

    // Valid thought config + unrecognized generic config.json must NOT leak generic config fields and MUST preserve validated proxyMode/stylePreset in secrets
    fs.writeFileSync(
      path.join(genFallbackCfg, 'obsidian-prism-thought.json'),
      JSON.stringify({
        proxyMode: 'custom',
        stylePreset: 'concise',
        profiles: [{ id: 'p_t1', name: 'T1', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: 'sk-t1' }],
      })
    );
    const mixedSag = path.join(tmp, 'mixed-sag');
    const mixedRes = applyPrismMigration({
      prismPluginDir: genFallbackPlug,
      prismConfigDir: genFallbackCfg,
      sagConfigDir: mixedSag,
      dryRun: false,
      homeDir: tmp,
    });
    assert.equal(mixedRes.sources.prismConfigFound, false);
    assert.equal(mixedRes.sources.thoughtConfigFound, true);
    assert.equal(mixedRes.suggestedConfig.hostI18nLocale, undefined, 'Unrecognized generic config.json must not bleed into suggestedConfig');
    const mixedSecrets = JSON.parse(fs.readFileSync(path.join(mixedSag, 'translator-secrets.json'), 'utf8'));
    assert.equal(mixedSecrets.proxyMode, 'custom', 'Validated thoughtCfg.proxyMode must persist to secrets');
    assert.equal(mixedSecrets.stylePreset, 'concise', 'Validated thoughtCfg.stylePreset must persist to secrets');

    // Profile-less thought config specifying proxyMode + stylePreset still persists both into translator-secrets.json
    const noProfCfg = path.join(tmp, 'no-prof-cfg');
    const noProfSag = path.join(tmp, 'no-prof-sag');
    fs.mkdirSync(noProfCfg, { recursive: true });
    fs.writeFileSync(
      path.join(noProfCfg, 'obsidian-prism-thought.json'),
      JSON.stringify({ enabled: true, proxyMode: 'custom', stylePreset: 'concise', customProxyUrl: 'http://127.0.0.1:7890' })
    );
    const noProfRes = applyPrismMigration({
      prismPluginDir: path.join(tmp, 'no-prof-plug'),
      prismConfigDir: noProfCfg,
      sagConfigDir: noProfSag,
      dryRun: false,
      homeDir: tmp,
    });
    assert.equal(noProfRes.secretsWritten, true);
    const noProfSecrets = JSON.parse(fs.readFileSync(path.join(noProfSag, 'translator-secrets.json'), 'utf8'));
    assert.equal(noProfSecrets.proxyMode, 'custom');
    assert.equal(noProfSecrets.stylePreset, 'concise');
    assert.equal(noProfSecrets.customProxyUrl, 'http://127.0.0.1:7890');

    // Profile-less thought config with ONLY valid customProxyUrl or customPrompt must still be accepted & persisted
    const proxyOnlyCfg = path.join(tmp, 'proxy-only-cfg');
    const proxyOnlySag = path.join(tmp, 'proxy-only-sag');
    fs.mkdirSync(proxyOnlyCfg, { recursive: true });
    fs.writeFileSync(path.join(proxyOnlyCfg, 'obsidian-prism-thought.json'), JSON.stringify({ customProxyUrl: 'http://127.0.0.1:8899' }));
    const proxyOnlyRes = applyPrismMigration({
      prismPluginDir: path.join(tmp, 'proxy-only-plug'),
      prismConfigDir: proxyOnlyCfg,
      sagConfigDir: proxyOnlySag,
      dryRun: false,
      homeDir: tmp,
    });
    assert.equal(proxyOnlyRes.sources.thoughtConfigFound, true);
    assert.equal(proxyOnlyRes.secretsWritten, true);
    assert.equal(JSON.parse(fs.readFileSync(path.join(proxyOnlySag, 'translator-secrets.json'), 'utf8')).customProxyUrl, 'http://127.0.0.1:8899');

    const promptOnlyCfg = path.join(tmp, 'prompt-only-cfg');
    const promptOnlySag = path.join(tmp, 'prompt-only-sag');
    fs.mkdirSync(promptOnlyCfg, { recursive: true });
    fs.writeFileSync(path.join(promptOnlyCfg, 'obsidian-prism-thought.json'), JSON.stringify({ customPrompt: 'Keep technical terms exact.' }));
    const promptOnlyRes = applyPrismMigration({
      prismPluginDir: path.join(tmp, 'prompt-only-plug'),
      prismConfigDir: promptOnlyCfg,
      sagConfigDir: promptOnlySag,
      dryRun: false,
      homeDir: tmp,
    });
    assert.equal(promptOnlyRes.sources.thoughtConfigFound, true);
    assert.equal(promptOnlyRes.secretsWritten, true);
    assert.equal(JSON.parse(fs.readFileSync(path.join(promptOnlySag, 'translator-secrets.json'), 'utf8')).customPrompt, 'Keep technical terms exact.');

    // Valid settings inside plugins['obsidian-prism'] alone must be recognized & merged into suggestedConfig/modules
    const nestedOnlyCfg = path.join(tmp, 'nested-only-cfg');
    const nestedOnlySag = path.join(tmp, 'nested-only-sag');
    fs.mkdirSync(nestedOnlyCfg, { recursive: true });
    fs.writeFileSync(
      path.join(nestedOnlyCfg, 'config.json'),
      JSON.stringify({
        plugins: {
          'obsidian-prism': {
            hostLocalization: { enabled: true, locale: 'ja' },
            thoughtTranslate: 'mt',
            proxyMode: 'custom',
          },
        },
      })
    );
    const nestedOnlyRes = applyPrismMigration({
      prismPluginDir: path.join(tmp, 'nested-only-plug'),
      prismConfigDir: nestedOnlyCfg,
      sagConfigDir: nestedOnlySag,
      dryRun: false,
      homeDir: tmp,
    });
    assert.equal(nestedOnlyRes.sources.prismConfigFound, true);
    assert.equal(nestedOnlyRes.suggestedConfig.hostI18n, true);
    assert.equal(nestedOnlyRes.suggestedConfig.hostI18nLocale, 'ja');
    assert.equal(nestedOnlyRes.suggestedConfig.thoughtTranslate, true);
    assert.equal(nestedOnlyRes.suggestedConfig.thoughtEngine, 'mt');
    assert.equal(nestedOnlyRes.suggestedConfig.thoughtProxyMode, 'custom');
    assert.equal(nestedOnlyRes.suggestedConfig.modules.hostI18n, true);
    assert.equal(nestedOnlyRes.suggestedConfig.modules.thoughtTranslate, true);
    assert.equal(JSON.parse(fs.readFileSync(path.join(nestedOnlySag, 'translator-secrets.json'), 'utf8')).proxyMode, 'custom');

    // Top-level palette: 'native' overriding nested palette: 'tokyo' must NOT leave inherited modules.themeStudio=true
    const nativeOverPlug = path.join(tmp, 'native-over-plug');
    fs.mkdirSync(nativeOverPlug, { recursive: true });
    fs.writeFileSync(
      path.join(nativeOverPlug, 'config.json'),
      JSON.stringify({ palette: 'native', plugins: { 'obsidian-prism': { palette: 'tokyo', hostLocalization: 'ja' } } })
    );
    const nativeOverInsp = inspectPrismMigration({
      prismPluginDir: nativeOverPlug,
      prismConfigDir: path.join(tmp, 'native-over-cfg'),
      sagConfigDir: path.join(tmp, 'native-over-sag'),
      homeDir: tmp,
    });
    assert.equal(nativeOverInsp.suggestedConfig.themePreset, 'native');
    assert.equal(nativeOverInsp.suggestedConfig.modules.themeStudio, undefined);
    assert.equal(nativeOverInsp.suggestedConfig.hostI18nLocale, 'ja');

    const rbPlug = path.join(tmp, 'rb-plug');
    const rbCfg = path.join(tmp, 'rb-cfg');
    const rbSag = path.join(tmp, 'rb-sag');
    fs.mkdirSync(rbPlug, { recursive: true });
    fs.mkdirSync(rbCfg, { recursive: true });
    fs.mkdirSync(rbSag, { recursive: true });
    fs.writeFileSync(path.join(rbPlug, 'config.json'), JSON.stringify({ palette: 'tokyo' }));
    fs.writeFileSync(path.join(rbCfg, 'obsidian-prism-thought.json'), JSON.stringify({
      profiles: [{ id: 'p1', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: 'sk-rb-1' }],
    }));
    fs.writeFileSync(path.join(rbSag, 'translator-secrets.json'), JSON.stringify({ version: 1, providers: {} }));
    let writeCount = 0;
    assert.throws(
      () =>
        applyPrismMigration({
          prismPluginDir: rbPlug,
          prismConfigDir: rbCfg,
          sagConfigDir: rbSag,
          dryRun: false,
          homeDir: tmp,
          writeJsonFn: (p) => {
            writeCount += 1;
            if (writeCount >= 2) throw new Error('disk write or rollback fault');
            fs.writeFileSync(p, '{}');
          },
        }),
      /rollback failed/i
    );

    // 8. Installer dryRun & live pre-rename check on recoverable orphaned backup + manifest/pack integrity
    const instTarget = path.join(tmp, 'inst-plugins', 'agy-sag');
    const orphanBak = path.join(tmp, 'inst-plugins', '.agy-sag.bak.orphan1');
    fs.mkdirSync(orphanBak, { recursive: true });
    fs.writeFileSync(path.join(orphanBak, 'plugin.json'), JSON.stringify({ name: 'agy-sag', version: '1.10.0' }));
    fs.writeFileSync(path.join(orphanBak, 'user-custom.txt'), 'keep me');
    const orphanDry = installLocalPlugin({ repoRoot: process.cwd(), targetDir: instTarget, dryRun: true });
    assert.equal(orphanDry.willRecoverOrphanedBackup, true);
    assert.equal(orphanDry.preservedFiles, 1);

    // Corrupt target inside orphaned backup fails inspection BEFORE moving backup into targetDir
    fs.symlinkSync(
      path.join(tmp, 'outside-symlink-dst'),
      path.join(orphanBak, 'cli'),
      process.platform === 'win32' ? 'junction' : 'dir'
    );
    assert.throws(
      () => installLocalPlugin({ repoRoot: process.cwd(), targetDir: instTarget, dryRun: false }),
      /symlink/i
    );
    assert.equal(fs.existsSync(orphanBak), true, 'Failed lock-time check must leave orphaned backup in place');
    assert.equal(fs.existsSync(instTarget), false, 'Failed lock-time check must not move backup to targetDir');

    // Clean recoverable orphaned backup installs cleanly and keeps preservedFiles on live install
    fs.unlinkSync(path.join(orphanBak, 'cli'));
    const orphanLiveRes = installLocalPlugin({ repoRoot: process.cwd(), targetDir: instTarget, dryRun: false });
    assert.equal(orphanLiveRes.ok, true);
    assert.equal(orphanLiveRes.preservedFiles, 1);
    assert.equal(fs.readFileSync(path.join(instTarget, 'user-custom.txt'), 'utf8'), 'keep me');

    const mfGate = verifyMarketplaceAndPackageManifest(process.cwd(), { requirePackCheck: false });
    assert.equal(mfGate.ok, true);
    assert.ok(mfGate.checkedAllowlist >= 10);
    assert.equal(verifyDocsVersionSync(process.cwd()).ok, true);
  });
});

test('Loop 2 BLOCKER 1 & 2: fetchLocalQuotaSummary pins loopback direct HTTP bypassing proxy env and keeps reset-only buckets end-to-end', async () => {
  const futureIso = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
  let mode = 'reset-only';
  const srv = http.createServer((req, res) => {
    if (mode === 'redirect') {
      res.writeHead(302, { Location: 'https://evil.example/' });
      res.end();
      return;
    }
    if (mode === 'oversize') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"groups":[{"displayName":"' + 'A'.repeat(256) + '"}]}');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        groups: [
          {
            displayName: 'Gemini',
            buckets: [
              { bucketId: '5h', remainingFraction: null, resetTime: futureIso },
              { bucketId: 'weekly', resetTime: futureIso },
            ],
          },
        ],
      })
    );
  });

  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const { port } = srv.address();
  const prevEnv = {
    HTTP_PROXY: process.env.HTTP_PROXY,
    HTTPS_PROXY: process.env.HTTPS_PROXY,
    ALL_PROXY: process.env.ALL_PROXY,
    http_proxy: process.env.http_proxy,
    https_proxy: process.env.https_proxy,
    all_proxy: process.env.all_proxy,
  };
  const origFetch = globalThis.fetch;

  try {
    process.env.HTTP_PROXY = 'http://127.0.0.1:1';
    process.env.HTTPS_PROXY = 'http://127.0.0.1:1';
    process.env.ALL_PROXY = 'http://127.0.0.1:1';
    process.env.http_proxy = 'http://127.0.0.1:1';
    process.env.https_proxy = 'http://127.0.0.1:1';
    process.env.all_proxy = 'http://127.0.0.1:1';
    globalThis.fetch = async () => {
      throw new Error('globalThis.fetch must not be used for default loopback quota transport');
    };

    const resIp = await fetchLocalQuotaSummary({ lsAddress: `http://127.0.0.1:${port}`, csrfToken: 'tok-direct-1' });
    assert.equal(resIp.available, true);
    assert.equal(resIp.groups.length, 1);
    assert.deepEqual(resIp.groups[0].fiveHour, { remainingPct: null, resetAt: futureIso });
    assert.deepEqual(resIp.groups[0].weekly, { remainingPct: null, resetAt: futureIso });

    const resHost = await fetchLocalQuotaSummary({ lsAddress: `http://localhost:${port}`, csrfToken: 'tok-direct-2' });
    assert.equal(resHost.available, true);

    mode = 'redirect';
    const redirRes = await fetchLocalQuotaSummary({ lsAddress: `http://127.0.0.1:${port}`, csrfToken: 'tok-direct-3' });
    assert.equal(redirRes.available, false);
    assert.equal(redirRes.reason, 'http-302');

    mode = 'oversize';
    const overRes = await fetchLocalQuotaSummary({
      lsAddress: `http://127.0.0.1:${port}`,
      csrfToken: 'tok-direct-4',
      maxBytes: 48,
    });
    assert.equal(overRes.available, false);
    assert.equal(overRes.reason, 'oversize');

    const directNorm = normalizeLocalQuotaSummary({
      groups: [{ displayName: 'Claude', buckets: [{ bucketId: 'weekly', resetTime: futureIso }] }],
    });
    assert.equal(directNorm.available, true);
    assert.deepEqual(directNorm.groups[0].weekly, { remainingPct: null, resetAt: futureIso });

    // BLOCKER 2 type guard: boolean/array/invalid string remaining must stay null while keeping resetAt
    const coercedNorm = normalizeLocalQuotaSummary({
      groups: [
        {
          displayName: 'CoercionCheck',
          buckets: [
            { bucketId: '5h', remainingFraction: false, resetTime: futureIso },
            { bucketId: 'weekly', remainingFraction: [0.5], resetTime: futureIso },
          ],
        },
        {
          displayName: 'TrueBoolCheck',
          buckets: [
            { bucketId: '5h', remainingFraction: true, resetTime: futureIso },
            { bucketId: 'weekly', remaining: 'bad-num', resetTime: futureIso },
          ],
        },
        {
          displayName: 'InvalidDateRollCheck',
          buckets: [
            { bucketId: '5h', remainingFraction: 0.5, resetTime: '2027-02-31T00:00:00Z' },
            { bucketId: 'weekly', remainingFraction: null, resetTime: '2027-02-30T12:00:00Z' },
          ],
        },
      ],
    });
    assert.equal(coercedNorm.available, true);
    assert.deepEqual(coercedNorm.groups[0].fiveHour, { remainingPct: null, resetAt: futureIso });
    assert.deepEqual(coercedNorm.groups[0].weekly, { remainingPct: null, resetAt: futureIso });
    assert.deepEqual(coercedNorm.groups[1].fiveHour, { remainingPct: null, resetAt: futureIso });
    assert.deepEqual(coercedNorm.groups[1].weekly, { remainingPct: null, resetAt: futureIso });
    assert.deepEqual(coercedNorm.groups[2].fiveHour, { remainingPct: 50, resetAt: null }, '2027-02-31 must not roll over to March');
    assert.equal(coercedNorm.groups[2].weekly, null, 'Invalid date without remainingPct must drop empty bucket');
  } finally {
    globalThis.fetch = origFetch;
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await new Promise((resolve) => srv.close(resolve));
  }

  // Loop 3 BLOCKER 1 (HTTPS + NODE_USE_ENV_PROXY=1): preserve SAN DNS:localhost while pinning socket to 127.0.0.1
  const opensslCandidates =
    process.platform === 'win32'
      ? ['openssl', 'C:\\Program Files\\Git\\usr\\bin\\openssl.exe']
      : ['openssl'];
  let opensslBin = null;
  for (const cand of opensslCandidates) {
    try {
      execFileSync(cand, ['version'], { stdio: 'ignore' });
      opensslBin = cand;
      break;
    } catch {}
  }
  if (opensslBin) {
    await withTempDirAsync(async (tmpTls) => {
      const https = await import('node:https');
      const keyPath = path.join(tmpTls, 'localhost.key');
      const certPath = path.join(tmpTls, 'localhost.crt');
      const wrongCertPath = path.join(tmpTls, 'iponly.crt');
      const caBundlePath = path.join(tmpTls, 'ca-bundle.pem');
      const cnfLocal = path.join(tmpTls, 'localhost.cnf');
      const cnfIp = path.join(tmpTls, 'iponly.cnf');
      fs.writeFileSync(
        cnfLocal,
        '[req]\ndistinguished_name=dn\nx509_extensions=ext\nprompt=no\n[dn]\nCN=localhost\n[ext]\nsubjectAltName=DNS:localhost\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n'
      );
      fs.writeFileSync(
        cnfIp,
        '[req]\ndistinguished_name=dn\nx509_extensions=ext\nprompt=no\n[dn]\nCN=127.0.0.1\n[ext]\nsubjectAltName=IP:127.0.0.1\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n'
      );
      execFileSync(opensslBin, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', keyPath, '-out', certPath, '-days', '2', '-config', cnfLocal], {
        stdio: 'ignore',
      });
      execFileSync(opensslBin, ['req', '-x509', '-key', keyPath, '-out', wrongCertPath, '-days', '2', '-config', cnfIp], {
        stdio: 'ignore',
      });
      fs.writeFileSync(caBundlePath, `${fs.readFileSync(certPath, 'utf8')}\n${fs.readFileSync(wrongCertPath, 'utf8')}`);
      const httpsSrv = https.createServer(
        { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) },
        (_req, res) => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ groups: [{ displayName: 'Gemini', buckets: [{ bucketId: '5h', remainingFraction: 0.9, resetTime: futureIso }] }] }));
        }
      );
      await new Promise((r) => httpsSrv.listen(0, '127.0.0.1', r));
      const tlsPort = httpsSrv.address().port;
      let wrongReqCount = 0;
      const wrongSrv = https.createServer(
        { key: fs.readFileSync(keyPath), cert: fs.readFileSync(wrongCertPath) },
        (_req, res) => {
          wrongReqCount += 1;
          res.writeHead(200);
          res.end('{}');
        }
      );
      await new Promise((r) => wrongSrv.listen(0, '127.0.0.1', r));
      const wrongPort = wrongSrv.address().port;
      try {
        const execFileAsync = promisify(execFile);
        const modUrl = new URL('../cli/watch-daemon.mjs', import.meta.url).href;
        const trUrl = new URL('../cli/shared/transport.mjs', import.meta.url).href;
        const { stdout: outJson } = await execFileAsync(
          process.execPath,
          [
            '--input-type=module',
            '-e',
            `import { fetchLocalQuotaSummary } from ${JSON.stringify(modUrl)};
             import { postLoopbackJsonTextBounded } from ${JSON.stringify(trUrl)};
             const ok = await fetchLocalQuotaSummary({ lsAddress: 'https://localhost:${tlsPort}', csrfToken: 'tls-tok-1' });
             const bad = await fetchLocalQuotaSummary({ lsAddress: 'https://localhost:${wrongPort}', csrfToken: 'tls-tok-2' });
             let wrongErrCode = null;
             try {
               await postLoopbackJsonTextBounded('https://localhost:${wrongPort}/test', { bodyText: '{}' });
             } catch (err) {
               wrongErrCode = err?.code || err?.message || 'unknown';
             }
             console.log(JSON.stringify({ ok, bad, wrongErrCode }));`,
          ],
          {
            encoding: 'utf8',
            env: {
              ...process.env,
              NODE_EXTRA_CA_CERTS: caBundlePath,
              NODE_USE_ENV_PROXY: '1',
              HTTP_PROXY: 'http://127.0.0.1:1',
              HTTPS_PROXY: 'http://127.0.0.1:1',
              ALL_PROXY: 'http://127.0.0.1:1',
            },
          }
        );
        const parsedOut = JSON.parse(outJson.trim());
        assert.equal(parsedOut.ok.available, true, 'https://localhost cert with DNS:localhost SAN must succeed even with NODE_USE_ENV_PROXY=1');
        assert.equal(parsedOut.ok.groups[0].fiveHour.remainingPct, 90);
        assert.equal(parsedOut.bad.available, false, 'https://localhost must still reject cert lacking DNS:localhost SAN');
        assert.equal(parsedOut.wrongErrCode, 'ERR_TLS_CERT_ALTNAME_INVALID', 'Direct TLS handshake against IP-only cert must reject with ERR_TLS_CERT_ALTNAME_INVALID');
        assert.equal(wrongReqCount, 0, 'Wrong-SAN server HTTP handler must never be reached when TLS SAN fails');
      } finally {
        await new Promise((r) => httpsSrv.close(r));
        await new Promise((r) => wrongSrv.close(r));
      }
    });
  }

  // Loop 3 + Loop 4 backup transparency & partial-on-unreadable failure (both dryRun, live backup, and CLI exit code)
  await withTempDirAsync(async (tmpBak) => {
    const src = path.join(tmpBak, 'src-data');
    const out = path.join(tmpBak, 'out-bak');
    const deepDir = path.join(src, 'brain', ...Array.from({ length: 20 }, (_, i) => `d${i + 1}`));
    fs.mkdirSync(deepDir, { recursive: true });
    fs.writeFileSync(path.join(deepDir, 'too-deep.txt'), 'deep');
    const convSub = path.join(src, 'conversations', 'locked-dir');
    fs.mkdirSync(convSub, { recursive: true });
    fs.writeFileSync(path.join(src, 'conversations', 'ok.pb'), 'hello');
    // Best-effort FIFO special file on POSIX
    let hasFifo = false;
    if (process.platform !== 'win32') {
      try {
        execFileSync('mkfifo', [path.join(src, 'conversations', 'pipe.fifo')], { stdio: 'ignore' });
        hasFifo = true;
      } catch {}
    }
    const isRootUser = typeof process.getuid === 'function' && process.getuid() === 0;
    let lockedMode = false;
    if (process.platform !== 'win32' && !isRootUser) {
      try {
        fs.chmodSync(convSub, 0o000);
        lockedMode = true;
      } catch {}
    }
    try {
      const dry = createStorageBackup({ dataDir: src, outDir: out, dryRun: true });
      assert.ok(
        dry.skipped.some((s) => s.reason === 'depth-limit-exceeded'),
        `Expected depth-limit-exceeded in skipped: ${JSON.stringify(dry.skipped)}`
      );
      assert.ok(dry.warnings.some((w) => /traversal depth cap/i.test(w)));
      if (hasFifo) {
        assert.ok(dry.skipped.some((s) => s.reason === 'special-file'));
        assert.ok(dry.warnings.some((w) => /special filesystem entr/i.test(w)));
      }
      if (lockedMode) {
        assert.equal(dry.ok, false, 'dryRun backup must report ok=false when unreadable paths exist');
        assert.equal(dry.partial, true);
        assert.equal(dry.hasReadErrors, true);
        assert.ok(
          dry.skipped.some((s) => s.relPath === 'conversations/locked-dir' && /^unreadable:/i.test(s.reason)),
          `Expected unreadable dir in skipped: ${JSON.stringify(dry.skipped)}`
        );
        assert.ok(dry.warnings.some((w) => /unreadable path/i.test(w)));

        const realBak = createStorageBackup({ dataDir: src, outDir: out, dryRun: false });
        assert.equal(realBak.ok, false, 'Live backup must report ok=false (never false-success) when readdir hits EACCES');
        assert.equal(realBak.partial, true);
        assert.equal(realBak.hasReadErrors, true);

        const cliOutDir = path.join(tmpBak, 'out-cli');
        const execFileAsync = promisify(execFile);
        const doctorCli = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../cli/storage-doctor.mjs');
        let dryCliStdout = '';
        try {
          const dryCli = await execFileAsync(process.execPath, [doctorCli, 'backup', '--dry-run', `--data-dir=${src}`, `--out=${cliOutDir}`], {
            encoding: 'utf8',
          });
          dryCliStdout = dryCli.stdout || '';
        } catch (err) {
          dryCliStdout = err?.stdout || '';
        }
        assert.match(dryCliStdout, /DRY RUN PARTIAL: 1 file\(s\)/, 'dry-run CLI must show planned fileCount instead of 0 file(s)');

        let cliExitCode = 0;
        let cliStdout = '';
        try {
          const res = await execFileAsync(process.execPath, [doctorCli, 'backup', `--data-dir=${src}`, `--out=${cliOutDir}`], {
            encoding: 'utf8',
          });
          cliStdout = res.stdout || '';
        } catch (err) {
          cliExitCode = typeof err?.code === 'number' ? err.code : 1;
          cliStdout = err?.stdout || '';
        }
        assert.notEqual(cliExitCode, 0, 'storage-doctor backup CLI must exit non-zero when scan encounters EACCES');
        assert.match(cliStdout, /BACKUP PARTIAL/);
        assert.match(cliStdout, /unreadable path/i);
      }
    } finally {
      if (lockedMode) {
        try { fs.chmodSync(convSub, 0o755); } catch {}
      }
    }
  });
});
