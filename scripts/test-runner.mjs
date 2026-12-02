#!/usr/bin/env node
/**
 * Isolated workspace test runner for agy-Sag (zero runtime deps).
 * Redirects HOME / XDG / AppData to a disposable temp directory and clears
 * host-specific environment overrides so `npm test` never reads or mutates
 * real ~/.gemini, ~/.config/agy-sag, Obsidian Prism, or agy-NOV directories.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEST_DIR = path.join(ROOT_DIR, 'test');

const EXTRA_ARGS = process.argv.slice(2);
const testFiles =
  EXTRA_ARGS.length > 0
    ? EXTRA_ARGS
    : fs
        .readdirSync(TEST_DIR)
        .filter((name) => name.endsWith('.test.mjs'))
        .sort()
        .map((name) => path.join('test', name));

const sandboxHome = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-sag-test-home-'));
const xdgCfg = path.join(sandboxHome, '.config');
const xdgData = path.join(sandboxHome, '.local', 'share');
const xdgCache = path.join(sandboxHome, '.cache');
const appData = path.join(sandboxHome, 'AppData', 'Roaming');
const localAppData = path.join(sandboxHome, 'AppData', 'Local');

for (const dir of [sandboxHome, xdgCfg, xdgData, xdgCache, appData, localAppData]) {
  fs.mkdirSync(dir, { recursive: true });
}

const cleanEnv = { ...process.env };
for (const key of [
  'ANTIGRAVITY_BIN',
  'ANTIGRAVITY_CDP_PORT',
  'ANTIGRAVITY_PORT',
  'AGY_NOV_DATA_DIR',
  'AGY_NOV_DIR',
  'AGY_PRISM_DIR',
  'AGY_PRISM_LIVE_CHECK',
  'AGY_PRISM_REPO',
  'GEMINI_HOME',
  'OBSIDIAN_PRISM_HOME',
  'PLUGIN_DATA',
  'ALL_PROXY',
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'all_proxy',
  'http_proxy',
  'https_proxy',
]) {
  delete cleanEnv[key];
}

Object.assign(cleanEnv, {
  AGY_SAG_TEST_SANDBOX: '1',
  HOME: sandboxHome,
  USERPROFILE: sandboxHome,
  XDG_CONFIG_HOME: xdgCfg,
  XDG_DATA_HOME: xdgData,
  XDG_CACHE_HOME: xdgCache,
  APPDATA: appData,
  LOCALAPPDATA: localAppData,
});

let exitCode = 1;
try {
  const res = spawnSync(process.execPath, ['--test', ...testFiles], {
    cwd: ROOT_DIR,
    env: cleanEnv,
    stdio: 'inherit',
  });
  if (typeof res.status === 'number') {
    exitCode = res.status;
  } else if (res.error) {
    console.error('[agy-Sag:test]', res.error.message || String(res.error));
    exitCode = 1;
  }
} finally {
  try {
    fs.rmSync(sandboxHome, { recursive: true, force: true });
  } catch {}
}

process.exit(exitCode);
