/**
 * Launcher constants, CLI argument parsing, CDP port extraction, and launch-spec resolution.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validateHostLang, validatePresetName } from '../cdp-attach.mjs';

export const DEFAULT_CDP_PORT = 9222;
export const MIN_CDP_PORT = 1024;
export const MAX_CDP_PORT = 65535;
export const REMOTE_DEBUGGING_PORT_RE = /(?:^|[\s"])--remote-debugging-port(?:=|\s|"|$)/;
export const REMOTE_DEBUGGING_PORT_VALUE_RE = /(?:^|[\s"])--remote-debugging-port(?:="?\s*|"\s+"?|\s+"?)(\d+)(?=["\s]|$)/;

export const PRISM_START_TOLERANCE_MS = 15000;
export const COLD_START_WINDOW_MS = 5000;
export const DEFAULT_GRACEFUL_QUIT_TIMEOUT_MS = 8000;
export const DEFAULT_GRACEFUL_POLL_MS = 250;

export const DEFAULT_MAX_SESSION_ATTEMPTS = 3;
export const DEFAULT_WINDOW_MS = 10 * 60 * 1000;
export const DEFAULT_MAX_WINDOW_ATTEMPTS = 5;
export const DEFAULT_COOLDOWN_MS = 5 * 60 * 1000;

export function validateCdpPort(raw, flagText = `--port=${raw}`) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < MIN_CDP_PORT || n > MAX_CDP_PORT) {
    throw new Error(`Invalid --port (expected ${MIN_CDP_PORT}..${MAX_CDP_PORT}): ${flagText}`);
  }
  return n;
}

export function parseLauncherArgs(argv = []) {
  const opts = {
    port: DEFAULT_CDP_PORT,
    explicitPort: false,
    dryRun: false,
    json: false,
    autoRelaunchColdStart: false,
    autoRelaunch: false,
    once: false,
    intervalMs: 3000,
    maxBackoffMs: 30000,
    threshold: null,
    mode: null,
    preset: null,
    lang: null,
    statePath: null,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = String(argv[i] ?? '');
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--auto-relaunch-cold-start') opts.autoRelaunchColdStart = true;
    else if (a === '--auto-relaunch') opts.autoRelaunch = true;
    else if (a === '--once') opts.once = true;
    else if (a.startsWith('--port=')) {
      opts.port = validateCdpPort(a.slice('--port='.length), a);
      opts.explicitPort = true;
    } else if (a.startsWith('--interval=')) {
      const n = Number(a.slice('--interval='.length));
      if (!Number.isFinite(n) || n < 500 || n > 60000) {
        throw new Error(`Invalid --interval (expected 500..60000 ms): ${a}`);
      }
      opts.intervalMs = Math.round(n);
    } else if (a.startsWith('--max-backoff=')) {
      const n = Number(a.slice('--max-backoff='.length));
      if (!Number.isFinite(n) || n < 500 || n > 300000) {
        throw new Error(`Invalid --max-backoff (expected 500..300000 ms): ${a}`);
      }
      opts.maxBackoffMs = Math.round(n);
    } else if (a.startsWith('--threshold=')) {
      const raw = a.slice('--threshold='.length).trim();
      if (raw === 'off') opts.threshold = 'off';
      else {
        const n = Number(raw);
        if (!Number.isFinite(n) || n < 50 || n > 98) {
          throw new Error(`Invalid --threshold (expected off or 50..98): ${a}`);
        }
        opts.threshold = Math.round(n);
      }
    } else if (a.startsWith('--mode=')) {
      const raw = a.slice('--mode='.length).trim();
      if (!['auto-silent', 'confirm', 'fill-only', 'auto-countdown'].includes(raw)) {
        throw new Error(`Invalid --mode (expected auto-silent|confirm|fill-only|auto-countdown): ${a}`);
      }
      opts.mode = raw;
    } else if (a.startsWith('--preset=')) {
      opts.preset = validatePresetName(a.slice('--preset='.length), a);
    } else if (a.startsWith('--lang=')) {
      opts.lang = validateHostLang(a.slice('--lang='.length), a);
    } else if (a.startsWith('--state-path=')) {
      const val = a.slice('--state-path='.length).trim();
      if (!val) throw new Error(`Invalid --state-path value: ${a}`);
      opts.statePath = val;
    } else if (a) {
      throw new Error(`Unknown launcher option: ${a}`);
    }
  }

  if (opts.maxBackoffMs < opts.intervalMs) {
    opts.maxBackoffMs = opts.intervalMs;
  }
  return opts;
}

export function hasRemoteDebuggingPort(commandLine) {
  return REMOTE_DEBUGGING_PORT_RE.test(String(commandLine || ''));
}

export function extractRemoteDebuggingPort(commandLine) {
  const m = String(commandLine || '').match(REMOTE_DEBUGGING_PORT_VALUE_RE);
  if (!m) return null;
  const p = Number(m[1]);
  return Number.isInteger(p) && p > 0 && p <= MAX_CDP_PORT ? p : null;
}

export function getDefaultLaunchStatePath(homeDir = os.homedir()) {
  return path.join(path.resolve(homeDir), '.gemini', 'antigravity', 'agy-sag', 'launch-state.json');
}

export function getEnvCaseInsensitive(env, key) {
  if (!env || typeof env !== 'object') return undefined;
  if (env[key] !== undefined && String(env[key]).trim()) return String(env[key]).trim();
  const target = String(key).toLowerCase();
  for (const [k, v] of Object.entries(env)) {
    if (k.toLowerCase() === target && v !== undefined && String(v).trim()) {
      return String(v).trim();
    }
  }
  return undefined;
}

export function buildLaunchSpec({
  platform = process.platform,
  port = DEFAULT_CDP_PORT,
  homeDir = os.homedir(),
  env = process.env,
  existsSyncFn = fs.existsSync,
} = {}) {
  const validPort = validateCdpPort(port);
  const debugFlag = `--remote-debugging-port=${validPort}`;
  const rawHome = String(homeDir || os.homedir());
  const safeExists = (p) => {
    try {
      return Boolean(existsSyncFn(p));
    } catch {
      return false;
    }
  };

  const explicitBin = getEnvCaseInsensitive(env, 'ANTIGRAVITY_BIN');
  if (explicitBin) {
    if (platform === 'darwin' && /\.app\/?$/i.test(explicitBin)) {
      const appPath = explicitBin.replace(/\/+$/, '');
      return {
        platform,
        port: validPort,
        command: 'open',
        args: ['-na', appPath, '--args', debugFlag],
        resolvedPath: appPath,
        executableFound: safeExists(appPath),
        shell: false,
      };
    }
    return {
      platform,
      port: validPort,
      command: explicitBin,
      args: [debugFlag],
      resolvedPath: explicitBin,
      executableFound: safeExists(explicitBin),
      shell: false,
    };
  }

  if (platform === 'darwin') {
    const resolvedHome = path.resolve(rawHome);
    const candidates = [
      '/Applications/Antigravity.app',
      path.join(resolvedHome, 'Applications', 'Antigravity.app'),
    ];
    const detectedApp = candidates.find(safeExists);
    return {
      platform,
      port: validPort,
      command: 'open',
      args: ['-na', 'Antigravity', '--args', debugFlag],
      resolvedPath: detectedApp || '/Applications/Antigravity.app',
      executableFound: Boolean(detectedApp),
      shell: false,
    };
  }

  if (platform === 'win32') {
    const winHome = /^[A-Za-z]:[\\/]/.test(rawHome) || rawHome.includes('\\') ? rawHome : path.resolve(rawHome);
    const userProfile = getEnvCaseInsensitive(env, 'USERPROFILE') || winHome;
    const localAppData =
      getEnvCaseInsensitive(env, 'LOCALAPPDATA') || path.win32.join(userProfile, 'AppData', 'Local');
    const programFiles = getEnvCaseInsensitive(env, 'ProgramFiles') || 'C:\\Program Files';
    const programFilesX86 = getEnvCaseInsensitive(env, 'ProgramFiles(x86)') || 'C:\\Program Files (x86)';
    const candidates = [
      path.win32.join(localAppData, 'Programs', 'Antigravity', 'Antigravity.exe'),
      path.win32.join(localAppData, 'Antigravity', 'Antigravity.exe'),
      path.win32.join(userProfile, 'scoop', 'apps', 'antigravity', 'current', 'Antigravity.exe'),
      path.win32.join(programFiles, 'Antigravity', 'Antigravity.exe'),
      path.win32.join(programFilesX86, 'Antigravity', 'Antigravity.exe'),
    ];
    const detectedExe = candidates.find(safeExists);
    const chosen = detectedExe || candidates[0];
    return {
      platform,
      port: validPort,
      command: chosen,
      args: [debugFlag],
      resolvedPath: chosen,
      executableFound: Boolean(detectedExe),
      shell: false,
    };
  }

  // linux & other POSIX
  const posixHome = rawHome.startsWith('/') ? rawHome : path.resolve(rawHome);
  const linuxCandidates = [
    path.posix.join(posixHome, '.local', 'bin', 'antigravity'),
    path.posix.join(posixHome, '.local', 'share', 'flatpak', 'exports', 'bin', 'com.google.Antigravity'),
    '/var/lib/flatpak/exports/bin/com.google.Antigravity',
    '/usr/share/antigravity/antigravity',
    '/usr/lib/antigravity/antigravity',
    '/opt/Antigravity/antigravity',
    '/opt/antigravity/antigravity',
    '/snap/bin/antigravity',
    '/usr/bin/antigravity',
    '/usr/local/bin/antigravity',
  ];
  const detectedBin = linuxCandidates.find(safeExists);
  const chosen = detectedBin || 'antigravity';
  return {
    platform,
    port: validPort,
    command: chosen,
    args: [debugFlag],
    resolvedPath: chosen,
    executableFound: Boolean(detectedBin),
    shell: false,
  };
}
