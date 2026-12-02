import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  parseDoctorArgs,
  checkNodeRuntime,
  inspectPrismInstall,
  buildRemediationHints,
  runDoctor,
  formatDoctorHuman,
} from '../cli/doctor.mjs';
import { installLocalPlugin } from '../cli/install-plugin.mjs';

test('Doctor CLI: parses arguments and validates Node >= 22 runtime check', () => {
  assert.deepEqual(parseDoctorArgs(['--json', '--port=61743']), { port: 61743, prismDir: null, json: true });
  assert.throws(() => parseDoctorArgs(['--port=99999']));

  assert.equal(checkNodeRuntime('v22.14.0', true).ok, true);
  assert.equal(checkNodeRuntime('v20.11.0', true).ok, false);
  assert.equal(checkNodeRuntime('v22.0.0', false).ok, false);
});

test('Doctor CLI: inspects installed Obsidian Prism beta & unified settings hook from mock filesystem', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-sg-doc-'));
  try {
    const installedDir = path.join(tmp, '.gemini', 'config', 'plugins', 'obsidian-prism');
    fs.mkdirSync(installedDir, { recursive: true });
    fs.writeFileSync(
      path.join(installedDir, 'package.json'),
      JSON.stringify({ name: 'obsidian-prism', version: '1.0.8-beta.3' })
    );
    fs.writeFileSync(
      path.join(installedDir, 'settings-panel.js'),
      "const SETTINGS_SEC_ID = 'ag-cs-settings-sec'; sa(el, 'data-ag-cs-group', 'modules');"
    );

    const res = inspectPrismInstall({ homeDir: tmp, repoRoot: path.join(tmp, 'agy-Sag'), env: {} });
    assert.equal(res.installed.found, true);
    assert.equal(res.installed.version, '1.0.8-beta.3');
    assert.equal(res.installed.channel, 'beta');
    assert.equal(res.installed.unifiedSettingsHookReady, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('Doctor CLI: reports healthy Obsidian Prism + agy-Sag coexistence and formats readable summary', async () => {
  const docTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-sg-doc-health-'));
  try {
  const report = await runDoctor({
    platform: 'darwin',
    homeDir: docTmp,
    env: {},
    nodeInfo: { ok: true, version: 'v22.15.0', major: 22, hasWebSocket: true },
    novInstall: { found: false },
    prismInstall: {
      installed: { found: true, version: '1.0.8-beta.3', channel: 'beta', unifiedSettingsHookReady: true },
      devCheckout: { found: false, version: null, channel: null, unifiedSettingsHookReady: false },
    },
    discoverPort: () => 61743,
    listTargets: async () => [
      { type: 'page', title: 'Antigravity — Workspace', url: 'https://127.0.0.1:61747/c/1111', webSocketDebuggerUrl: 'ws://127.0.0.1:61743/devtools/page/1' },
      { type: 'page', title: 'DevTools', url: 'devtools://devtools/bundled/inspector.html', webSocketDebuggerUrl: 'ws://127.0.0.1:61743/devtools/page/2' },
    ],
    evalTarget: async () => ({
      lang: 'zh-CN',
      theme: 'light',
      sag: {
        state: 'mounted',
        owner: 'standalone',
        version: '1.0.0',
        codeHash: 'abcd1234',
        threshold: 80,
        mode: 'confirm',
        prismSettingsEmbedded: true,
        bookmarkCount: 3,
        draftCount: 1,
      },
      obsidianPrism: {
        active: true,
        versionHint: '1.0.8-beta.3',
        settingsPanelMounted: true,
        modulesGroupFound: true,
        metricsBridgePresent: true,
        pulseBarPresent: true,
      },
      context: { usedPct: 62, source: 'host-bridge' },
    }),
  });

  assert.equal(report.ok, true);
  assert.equal(report.healthStatus, 'healthy');
  assert.equal(report.cdp.hostWindowCount, 1);
  assert.equal(report.windows[0].probe.sag.prismSettingsEmbedded, true);

  const text = formatDoctorHuman(report);
  assert.ok(text.includes('Obsidian Prism (installed): v1.0.8-beta.3 [beta]'));
  assert.ok(text.includes('settings unified'));
  assert.ok(text.includes('草稿 1'));
  assert.ok(text.includes('Settings -> Appearance'));
  assert.ok(text.includes('migrate-from-prism --dry-run'));
  } finally {
    fs.rmSync(docTmp, { recursive: true, force: true });
  }
});

test('Doctor CLI: emits platform-specific remediation hints when CDP port is missing', () => {
  const hintsMac = buildRemediationHints({ node: { ok: true }, cdp: { port: null, reachable: false }, windows: [] }, 'darwin');
  assert.ok(hintsMac.some((h) => h.includes('open -a Antigravity --args --remote-debugging-port=0')));

  const hintsWin = buildRemediationHints({ node: { ok: true }, cdp: { port: null, reachable: false }, windows: [] }, 'win32');
  assert.ok(hintsWin.some((h) => h.includes('--remote-debugging-port=0')));
});

test('Plugin installer: copies plugin.json, sidecar manifest, core modules & CLI cleanly into target dir', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-sg-plg-'));
  try {
    const target = path.join(tmp, 'agy-sag');
    const res = installLocalPlugin({ targetDir: target });
    assert.equal(res.ok, true);
    assert.ok(res.filesCopied >= 18);
    assert.equal(fs.existsSync(path.join(target, 'plugin.json')), true);
    assert.equal(fs.existsSync(path.join(target, 'sidecars', 'daemon', 'sidecar.json')), true);
    assert.equal(fs.existsSync(path.join(target, 'sidecars', 'daemon', 'main.mjs')), true);
    assert.equal(fs.existsSync(path.join(target, 'packages', 'core', 'prism-bridge.js')), true);

    // Re-installing over an existing agy-sag directory cleans obsolete manifest files while preserving unrecognized local files (even inside managed subdirs)
    const mfPath = path.join(target, '.agy-sag-install-manifest.json');
    const prevMf = JSON.parse(fs.readFileSync(mfPath, 'utf8'));
    prevMf.files.push('packages/core/stale-obsolete.js');
    fs.writeFileSync(mfPath, JSON.stringify(prevMf, null, 2));
    fs.writeFileSync(path.join(target, 'packages', 'core', 'stale-obsolete.js'), 'old');
    fs.writeFileSync(path.join(target, 'packages', 'core', 'user-local-addon.json'), '{"custom":true}');
    fs.writeFileSync(path.join(target, 'user-custom-notes.txt'), 'keep me');
    const res2 = installLocalPlugin({ targetDir: target });
    assert.equal(res2.ok, true);
    assert.equal(fs.existsSync(path.join(target, 'packages', 'core', 'stale-obsolete.js')), false, 'Re-install cleans obsolete files tracked by prior install manifest');
    assert.equal(fs.readFileSync(path.join(target, 'packages', 'core', 'user-local-addon.json'), 'utf8'), '{"custom":true}', 'Re-install preserves unrecognized local files inside subdirs');
    assert.equal(fs.readFileSync(path.join(target, 'user-custom-notes.txt'), 'utf8'), 'keep me', 'Re-install preserves unmanaged user files');
    const parentEntries = fs.readdirSync(tmp);
    assert.equal(parentEntries.some((n) => n.includes('.staging.') || n.includes('.bak.')), false);

    // Conflict when a planned file path is occupied by an existing directory aborts cleanly before swap
    const conflictTarget = path.join(tmp, 'conflict-dir-target');
    installLocalPlugin({ targetDir: conflictTarget });
    const blockedPath = path.join(conflictTarget, 'packages', 'core', 'prism-bridge.js');
    fs.rmSync(blockedPath);
    fs.mkdirSync(blockedPath, { recursive: true });
    fs.writeFileSync(path.join(blockedPath, 'inner.txt'), 'user dir');
    assert.throws(() => installLocalPlugin({ targetDir: conflictTarget }), /refusing to overwrite directory|Upgrade conflict/i);
    assert.equal(fs.readFileSync(path.join(blockedPath, 'inner.txt'), 'utf8'), 'user dir');

    // Refuses overwriting non-empty directory that does not belong to agy-sag
    const nonOwnedDir = path.join(tmp, 'random-user-dir');
    fs.mkdirSync(nonOwnedDir, { recursive: true });
    fs.writeFileSync(path.join(nonOwnedDir, 'important.txt'), 'user data');
    assert.throws(() => installLocalPlugin({ targetDir: nonOwnedDir }), /unmanaged directory|manifest/i);
    assert.equal(fs.readFileSync(path.join(nonOwnedDir, 'important.txt'), 'utf8'), 'user data');

    // Fault-injected rename rollback restores previous plugin dir without masking original error
    const failErr = new Error('Simulated commit rename failure');
    let renCalls = 0;
    assert.throws(
      () =>
        installLocalPlugin({
          targetDir: target,
          _ops: {
            renameSync: (from, to) => {
              renCalls += 1;
              if (renCalls === 2) throw failErr;
              return fs.renameSync(from, to);
            },
          },
        }),
      (err) => err === failErr
    );
    assert.equal(fs.readFileSync(path.join(target, 'user-custom-notes.txt'), 'utf8'), 'keep me', 'Rollback restores original dir intact');
    assert.equal(fs.readdirSync(tmp).some((n) => n.includes('.staging.') || n.includes('.bak.')), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
