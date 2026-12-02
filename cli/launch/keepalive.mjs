/**
 * Launch plan evaluation/execution, SagKeepaliveController, LaunchAgent plist generation,
 * and launch/keepalive CLI runners.
 */
import { spawn as nodeSpawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildConfigPatchFromOpts,
  discoverCdpPort,
  httpGetJson,
  mergeMigratedConfigPatch,
  readLocalSagConfig,
} from '../cdp-attach.mjs';
import { quoteShellArgForDisplay } from '../platform-utils.mjs';
import { resolveRepoRoot } from '../shared/paths.mjs';
import { SagWatchDaemon } from '../watch-daemon.mjs';
import {
  COLD_START_WINDOW_MS,
  DEFAULT_CDP_PORT,
  DEFAULT_COOLDOWN_MS,
  DEFAULT_GRACEFUL_POLL_MS,
  DEFAULT_GRACEFUL_QUIT_TIMEOUT_MS,
  DEFAULT_MAX_SESSION_ATTEMPTS,
  DEFAULT_MAX_WINDOW_ATTEMPTS,
  DEFAULT_WINDOW_MS,
  buildLaunchSpec,
  getDefaultLaunchStatePath,
  getEnvCaseInsensitive,
  parseLauncherArgs,
  validateCdpPort,
} from './args-and-spec.mjs';
import {
  evaluateCircuitBreaker,
  readLaunchState,
  recordLaunchAttempt,
  shouldYieldToPrism,
} from './circuit-state.mjs';
import {
  defaultExecFile,
  detectAntigravityProcesses,
  requestGracefulQuit,
} from './process-probe.mjs';

function defaultSpawnDetached(command, args) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let timer = null;
    const child = nodeSpawn(command, args, {
      detached: true,
      stdio: 'ignore',
      shell: false,
      windowsHide: true,
    });
    const finishOk = () => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      child.unref?.();
      resolve(child);
    };
    const finishErr = (err) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      reject(err instanceof Error ? err : new Error(String(err || 'spawn failed')));
    };
    child.once('error', finishErr);
    child.once('spawn', finishOk);
    timer = setTimeout(() => {
      if (typeof child.pid === 'number' && child.pid > 0) finishOk();
      else finishErr(new Error(`Timed out waiting for spawn of ${command}`));
    }, 3000);
  });
}

async function spawnAndWaitVerified(spawnFn, command, args) {
  const res = await Promise.resolve(
    spawnFn(command, args, {
      detached: true,
      stdio: 'ignore',
      shell: false,
      windowsHide: true,
    })
  );
  if (!res || typeof res !== 'object') {
    throw new Error(`Launch spawn returned invalid handle for ${command}`);
  }
  if (typeof res.once === 'function' && res.pid === undefined) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        if (typeof res.pid === 'number' && res.pid > 0) resolve(res);
        else reject(new Error(`Timed out waiting for spawn of ${command}`));
      }, 3000);
      try {
        res.once('error', (err) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(err instanceof Error ? err : new Error(String(err || 'spawn failed')));
        });
        res.once('spawn', () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(res);
        });
      } catch (err) {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(err instanceof Error ? err : new Error(String(err || 'spawn failed')));
        }
      }
    });
  }
  return res;
}

function isRegularExecutableFile(filePath, { platform, existsSyncFn, statSyncFn, accessSyncFn }) {
  try {
    if (!existsSyncFn(filePath)) return false;
    if (statSyncFn) {
      const st = statSyncFn(filePath);
      if (!st || !st.isFile()) return false;
    }
    if (platform !== 'win32' && accessSyncFn) {
      accessSyncFn(filePath, fs.constants.X_OK);
    }
    return true;
  } catch {
    return false;
  }
}

function findExecutableOnPath(cmdName, { platform, env, existsSyncFn, statSyncFn, accessSyncFn }) {
  const pathEnv = getEnvCaseInsensitive(env, 'PATH') || '';
  if (!pathEnv) return null;
  const sep = platform === 'win32' ? ';' : ':';
  const dirs = pathEnv.split(sep).filter(Boolean);
  const pathExtRaw = platform === 'win32' ? (getEnvCaseInsensitive(env, 'PATHEXT') || '.EXE;.CMD;.BAT;.COM') : '';
  const exts = platform === 'win32'
    ? ['', ...pathExtRaw.split(';').map((e) => e.trim()).filter(Boolean)]
    : [''];
  for (const dir of dirs) {
    for (const ext of exts) {
      const candidate = ext && !cmdName.toLowerCase().endsWith(ext.toLowerCase())
        ? (platform === 'win32' ? path.win32.join(dir, `${cmdName}${ext}`) : path.join(dir, `${cmdName}${ext}`))
        : (platform === 'win32' ? path.win32.join(dir, cmdName) : path.join(dir, cmdName));
      if (isRegularExecutableFile(candidate, { platform, existsSyncFn, statSyncFn, accessSyncFn })) {
        return candidate;
      }
    }
  }
  return null;
}

function validateMacAppBundle(appPath, { existsSyncFn, statSyncFn, accessSyncFn }) {
  try {
    if (!existsSyncFn(appPath)) return false;
    if (!statSyncFn) return true;
    const st = statSyncFn(appPath);
    if (!st || !st.isDirectory()) return false;
    const macOsDir = path.join(appPath, 'Contents', 'MacOS');
    const dirSt = statSyncFn(macOsDir);
    if (!dirSt || !dirSt.isDirectory()) return false;
    const entries = fs.readdirSync(macOsDir);
    if (entries.length === 0) return false;
    return entries.some((name) => {
      const bin = path.join(macOsDir, name);
      return isRegularExecutableFile(bin, { platform: 'darwin', existsSyncFn, statSyncFn, accessSyncFn });
    });
  } catch {
    return false;
  }
}

function validateLaunchTargetBeforeExecute(plan, options = {}) {
  const spec = plan.launchSpec || {};
  const platform = options.platform || plan.platform || process.platform;
  const env = options.env || process.env;
  const homeDir = options.homeDir || os.homedir();
  const hasCustomExists = typeof options.existsSyncFn === 'function';
  const existsSyncFn = options.existsSyncFn || fs.existsSync;
  const statSyncFn = options.statSyncFn || (hasCustomExists ? null : fs.statSync);
  const accessSyncFn = options.accessSyncFn || (hasCustomExists ? null : fs.accessSync);

  const explicitFound =
    typeof plan.executableFound === 'boolean'
      ? plan.executableFound
      : typeof spec.executableFound === 'boolean'
        ? spec.executableFound
        : null;

  const command = typeof spec.command === 'string' ? spec.command.trim() : '';
  const fallbackTarget =
    typeof plan.executablePath === 'string' && plan.executablePath.trim()
      ? plan.executablePath.trim()
      : typeof spec.resolvedPath === 'string' && spec.resolvedPath.trim()
        ? spec.resolvedPath.trim()
        : spec.command === 'open' && typeof spec.args?.[1] === 'string'
          ? spec.args[1].trim()
          : command;

  if (explicitFound === false) {
    return {
      ok: false,
      targetPath: fallbackTarget || command || '(unknown)',
    };
  }

  if (!command) {
    return { ok: false, targetPath: fallbackTarget || '(empty command)' };
  }

  if (platform === 'darwin' && command === 'open' && spec.args?.[0] === '-na') {
    const appArg = String(spec.args?.[1] || '').trim();
    const candidates = /[\\/]/.test(appArg)
      ? [appArg]
      : [
          ...(typeof spec.resolvedPath === 'string' && /\.app$/i.test(spec.resolvedPath) ? [spec.resolvedPath] : []),
          '/Applications/Antigravity.app',
          path.join(path.resolve(homeDir), 'Applications', 'Antigravity.app'),
        ];
    const validApp = candidates.find((p) => validateMacAppBundle(p, { existsSyncFn, statSyncFn, accessSyncFn }));
    if (!validApp) {
      return { ok: false, targetPath: appArg || fallbackTarget || '/Applications/Antigravity.app' };
    }
    return { ok: true, targetPath: validApp };
  }

  if (/[\\/]/.test(command)) {
    const ok = isRegularExecutableFile(command, { platform, existsSyncFn, statSyncFn, accessSyncFn });
    return { ok, targetPath: command };
  }

  // Bare command (no path separator) must resolve to an executable on PATH (unless plan's resolvedPath exists)
  const resolvedCandidate =
    typeof spec.resolvedPath === 'string' && /[\\/]/.test(spec.resolvedPath) &&
    isRegularExecutableFile(spec.resolvedPath, { platform, existsSyncFn, statSyncFn, accessSyncFn })
      ? spec.resolvedPath
      : findExecutableOnPath(command, { platform, env, existsSyncFn, statSyncFn, accessSyncFn });
  if (!resolvedCandidate) {
    return { ok: false, targetPath: command };
  }
  return { ok: true, targetPath: resolvedCandidate };
}

export async function evaluateLaunchPlan(options = {}) {
  const platform = options.platform || process.platform;
  const homeDir = path.resolve(options.homeDir || os.homedir());
  const port = validateCdpPort(options.port ?? DEFAULT_CDP_PORT);
  const nowFn = options.nowFn || (() => Date.now());
  const nowMs = nowFn();
  const killFn = options.killFn || process.kill;
  const execFileFn = options.execFileFn || defaultExecFile;
  const existsSyncFn = options.existsSyncFn || fs.existsSync;
  const statePath = path.resolve(options.statePath || getDefaultLaunchStatePath(homeDir));

  const env = options.env || process.env;
  const launchSpec = buildLaunchSpec({
    platform,
    port,
    homeDir,
    env,
    existsSyncFn,
  });

  const processes = await detectAntigravityProcesses({
    platform,
    execFileFn,
    nowFn,
    procDir: options.procDir ?? '/proc',
  });
  const prism = shouldYieldToPrism({ homeDir, processes, killFn, env, platform });

  let launchState;
  try {
    launchState = readLaunchState(statePath);
  } catch (err) {
    return {
      ok: false,
      action: 'blocked-unsafe-state',
      code: 'STATE_SECURITY_ERROR',
      error: err?.message || String(err),
      platform,
      port,
      launchSpec,
      processes,
      prism,
      prismYielded: prism.prismYielded,
      circuitBreaker: { tripped: true, layer: 'security', reason: err?.message || String(err) },
      statePath,
      nowMs,
    };
  }

  const breaker = evaluateCircuitBreaker({
    state: launchState,
    sessionAttempts: options.sessionAttempts ?? 0,
    nowMs,
    maxSessionAttempts: options.maxSessionAttempts ?? DEFAULT_MAX_SESSION_ATTEMPTS,
    windowMs: options.windowMs ?? DEFAULT_WINDOW_MS,
    maxWindowAttempts: options.maxWindowAttempts ?? DEFAULT_MAX_WINDOW_ATTEMPTS,
  });

  if (processes.detectionFailed) {
    return {
      ok: false,
      action: 'blocked-detection-failed',
      code: 'PROCESS_DETECTION_FAILED',
      error: `Unable to verify whether Antigravity is running (${processes.detectionError || 'process detection failed'}); refusing to launch (fail-closed).`,
      platform,
      port,
      launchSpec,
      processes,
      prism,
      prismYielded: false,
      circuitBreaker: breaker,
      statePath,
      nowMs,
    };
  }

  if (prism.prismYielded) {
    return {
      ok: true,
      action: 'yield-to-prism',
      reason: prism.reason,
      message: 'Obsidian Prism is active or already handling relaunch; agy-Sag yields cleanly.',
      platform,
      port,
      launchSpec,
      processes,
      prism,
      prismYielded: true,
      circuitBreaker: breaker,
      statePath,
      nowMs,
    };
  }

  const withCdp = processes.filter((p) => p.hasRemoteDebuggingPort);
  if (withCdp.length > 0) {
    const discovered = discoverCdpPort(null, platform, homeDir, env);
    const activePort = withCdp[0].debuggingPort || discovered || port;
    return {
      ok: true,
      action: 'already-running-with-cdp',
      activePort,
      message: `Antigravity is already running with --remote-debugging-port (${activePort}).`,
      platform,
      port: activePort,
      launchSpec,
      processes,
      prism,
      prismYielded: false,
      circuitBreaker: breaker,
      statePath,
      nowMs,
    };
  }

  if (processes.length > 0) {
    const coldStartWindowMs = options.coldStartWindowMs ?? COLD_START_WINDOW_MS;
    const allWithinColdStart = processes.every(
      (p) =>
        typeof p.startMs === 'number' &&
        Number.isFinite(p.startMs) &&
        nowMs - p.startMs >= 0 &&
        nowMs - p.startMs <= coldStartWindowMs
    );

    if (!options.autoRelaunchColdStart) {
      const displayCmd = [launchSpec.command, ...launchSpec.args]
        .map((a) => quoteShellArgForDisplay(a, platform))
        .join(' ');
      return {
        ok: true,
        action: 'guide-only',
        requiresManualRelaunch: true,
        message: `Antigravity is running without --remote-debugging-port. Quit Antigravity manually and relaunch via: ${displayCmd}`,
        platform,
        port,
        launchSpec,
        processes,
        prism,
        prismYielded: false,
        circuitBreaker: breaker,
        statePath,
        nowMs,
      };
    }

    if (!allWithinColdStart) {
      return {
        ok: false,
        action: 'blocked-not-cold-start',
        code: 'COLD_START_WINDOW_EXCEEDED',
        error: `Refusing auto-relaunch: Antigravity uptime exceeds ${coldStartWindowMs}ms cold-start safety window (fail-closed).`,
        platform,
        port,
        launchSpec,
        processes,
        prism,
        prismYielded: false,
        circuitBreaker: breaker,
        statePath,
        nowMs,
      };
    }

    if (breaker.tripped) {
      return {
        ok: false,
        action: 'blocked-circuit-breaker',
        code: 'CIRCUIT_BREAKER_TRIPPED',
        error: breaker.reason,
        platform,
        port,
        launchSpec,
        processes,
        prism,
        prismYielded: false,
        circuitBreaker: breaker,
        statePath,
        nowMs,
      };
    }

    return {
      ok: true,
      action: 'graceful-relaunch',
      message: `Antigravity is within ${coldStartWindowMs}ms cold-start window; ready for graceful quit and CDP relaunch on port ${port}.`,
      platform,
      port,
      launchSpec,
      processes,
      prism,
      prismYielded: false,
      circuitBreaker: breaker,
      statePath,
      nowMs,
    };
  }

  // No Antigravity process currently running
  if (breaker.tripped) {
    return {
      ok: false,
      action: 'blocked-circuit-breaker',
      code: 'CIRCUIT_BREAKER_TRIPPED',
      error: breaker.reason,
      platform,
      port,
      launchSpec,
      processes,
      prism,
      prismYielded: false,
      circuitBreaker: breaker,
      statePath,
      nowMs,
    };
  }

  const displayWarning =
    platform === 'linux' && !getEnvCaseInsensitive(env, 'DISPLAY') && !getEnvCaseInsensitive(env, 'WAYLAND_DISPLAY')
      ? 'No DISPLAY or WAYLAND_DISPLAY detected in Linux environment; GUI launch requires an active desktop session.'
      : null;

  return {
    ok: true,
    action: 'launch',
    message: `Ready to launch Antigravity with --remote-debugging-port=${port}.`,
    ...(displayWarning ? { displayWarning } : {}),
    platform,
    port,
    launchSpec,
    processes,
    prism,
    prismYielded: false,
    circuitBreaker: breaker,
    statePath,
    nowMs,
  };
}

export async function executeLaunchPlan(plan, options = {}) {
  if (!plan.ok) return plan;

  if (
    plan.action === 'yield-to-prism' ||
    plan.action === 'already-running-with-cdp' ||
    plan.action === 'guide-only'
  ) {
    return { ...plan, executed: false };
  }

  if (options.dryRun) {
    return { ...plan, dryRun: true, executed: false };
  }
  if (typeof options.isAbortedFn === 'function' && options.isAbortedFn()) {
    return { ...plan, ok: false, aborted: true, action: 'aborted-by-stop', executed: false };
  }

  const targetCheck = validateLaunchTargetBeforeExecute(plan, options);
  if (!targetCheck.ok) {
    return {
      ...plan,
      ok: false,
      action: 'blocked-missing-executable',
      code: 'EXECUTABLE_NOT_FOUND',
      error: `Antigravity executable not found or not executable: ${targetCheck.targetPath}`,
      executed: false,
    };
  }
  if (typeof options.isAbortedFn === 'function' && options.isAbortedFn()) {
    return { ...plan, ok: false, aborted: true, action: 'aborted-by-stop', executed: false };
  }

  const nowFn = options.nowFn || (() => Date.now());
  const spawnFn = options.spawnFn || defaultSpawnDetached;

  // Persist launch attempt BEFORE quitting the host during graceful-relaunch so a transient
  // state-file lock or permission failure never leaves Antigravity closed without relaunching.
  const updatedState = recordLaunchAttempt(plan.statePath, nowFn(), {
    windowMs: options.windowMs ?? DEFAULT_WINDOW_MS,
    maxWindowAttempts: options.maxWindowAttempts ?? DEFAULT_MAX_WINDOW_ATTEMPTS,
    cooldownMs: options.cooldownMs ?? DEFAULT_COOLDOWN_MS,
  });

  if (plan.action === 'graceful-relaunch') {
    if (typeof options.isAbortedFn === 'function' && options.isAbortedFn()) {
      return { ...plan, ok: false, aborted: true, action: 'aborted-by-stop', updatedState, executed: false };
    }
    const quitRes = await requestGracefulQuit({
      processes: plan.processes,
      platform: plan.platform,
      execFileFn: options.execFileFn || defaultExecFile,
      killFn: options.killFn || process.kill,
      isProcessAliveFn: options.isProcessAliveFn,
      verifyProcessesFn: options.verifyProcessesFn,
      procDir: options.procDir || '/proc',
      sleepFn: options.sleepFn,
      nowFn,
      timeoutMs: options.gracefulQuitTimeoutMs ?? DEFAULT_GRACEFUL_QUIT_TIMEOUT_MS,
      pollMs: options.gracefulPollMs ?? DEFAULT_GRACEFUL_POLL_MS,
      isAbortedFn: options.isAbortedFn,
    });
    if (!quitRes.ok) {
      if ((quitRes.aborted || quitRes.code === 'ABORTED_BEFORE_SIGNAL') && !quitRes.signaled) {
        return {
          ...plan,
          ok: false,
          aborted: true,
          action: 'aborted-by-stop',
          quitResult: quitRes,
          updatedState,
          executed: false,
        };
      }
      return {
        ...plan,
        ok: false,
        action: 'failed-graceful-quit',
        code: quitRes.code,
        error: quitRes.error,
        quitResult: quitRes,
        updatedState,
        executed: false,
      };
    }
    if (!quitRes.signaled && typeof options.isAbortedFn === 'function' && options.isAbortedFn()) {
      return {
        ...plan,
        ok: false,
        aborted: true,
        action: 'aborted-by-stop',
        quitResult: quitRes,
        updatedState,
        executed: false,
      };
    }
    // Note: if graceful-relaunch already signaled and terminated the running IDE, proceed to spawn replacement
    // so stop() mid-relaunch never strands the user with a closed IDE.
  } else if (typeof options.isAbortedFn === 'function' && options.isAbortedFn()) {
    return { ...plan, ok: false, aborted: true, action: 'aborted-by-stop', updatedState, executed: false };
  }

  let child;
  try {
    child = await spawnAndWaitVerified(spawnFn, plan.launchSpec.command, plan.launchSpec.args);
  } catch (err) {
    return {
      ...plan,
      ok: false,
      action: 'failed-spawn',
      code: err?.code || 'SPAWN_FAILED',
      error: err?.message || String(err),
      updatedState,
      executed: false,
    };
  }

  return {
    ...plan,
    ok: true,
    executed: true,
    spawnedPid: child?.pid ?? null,
    updatedState,
  };
}

export async function runLaunchCli(argv = [], deps = {}) {
  const opts = parseLauncherArgs(argv);
  const out = deps.out || {
    stdout: typeof deps.stdout === 'function' ? deps.stdout : (s) => console.log(s),
    stderr: typeof deps.stderr === 'function' ? deps.stderr : (s) => console.error(s),
  };
  if (opts.help) {
    const usage = [
      'Usage: agy-sag launch [--port=<1024..65535>] [--dry-run] [--auto-relaunch-cold-start] [--state-path=<path>] [--print-launchagent] [--json] [--help]',
    ].join('\n');
    out.stdout(usage);
    return { ok: true, help: true, data: usage };
  }
  const evalOpts = {
    ...deps,
    port: opts.explicitPort ? opts.port : (deps.port ?? opts.port),
    autoRelaunchColdStart: opts.autoRelaunchColdStart || Boolean(deps.autoRelaunchColdStart),
    statePath: opts.statePath || deps.statePath,
  };
  const plan = await evaluateLaunchPlan(evalOpts);
  const result = await executeLaunchPlan(plan, { ...evalOpts, dryRun: opts.dryRun || Boolean(deps.dryRun) });

  if (opts.json) {
    out.stdout(JSON.stringify(result, null, 2));
  } else if (!result.ok) {
    out.stderr(`[agy-Sag:launch] ${result.error || result.action}`);
  } else {
    out.stdout(`[agy-Sag:launch] (${result.action}) ${result.message}`);
  }

  return result;
}

export class SagKeepaliveController {
  constructor(options = {}) {
    this.port = validateCdpPort(options.port ?? DEFAULT_CDP_PORT);
    this.explicitPort = Boolean(options.explicitPort);
    this.platform = options.platform || process.platform;
    this.homeDir = path.resolve(options.homeDir || os.homedir());
    this.env = options.env || process.env;
    this.procDir = options.procDir ?? '/proc';
    this.statePath = path.resolve(options.statePath || getDefaultLaunchStatePath(this.homeDir));
    this.autoRelaunch = Boolean(options.autoRelaunch || options.autoRelaunchColdStart);
    this.autoRelaunchColdStart = Boolean(options.autoRelaunchColdStart);
    this.maxSessionAttempts = options.maxSessionAttempts ?? DEFAULT_MAX_SESSION_ATTEMPTS;
    this.windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
    this.maxWindowAttempts = options.maxWindowAttempts ?? DEFAULT_MAX_WINDOW_ATTEMPTS;
    this.cooldownMs = options.cooldownMs ?? DEFAULT_COOLDOWN_MS;
    this.dryRun = Boolean(options.dryRun);

    this.nowFn = options.nowFn || (() => Date.now());
    this.execFileFn = options.execFileFn || defaultExecFile;
    this.spawnFn = options.spawnFn || defaultSpawnDetached;
    this.killFn = options.killFn || process.kill;
    this.existsSyncFn = options.existsSyncFn || fs.existsSync;
    this._hasCustomExistsSync = typeof options.existsSyncFn === 'function';
    this.statSyncFn = options.statSyncFn;
    this.accessSyncFn = options.accessSyncFn;
    this.verifyProcessesFn = options.verifyProcessesFn;
    this.isProcessAliveFn = options.isProcessAliveFn;
    this.sleepFn = options.sleepFn;
    this.setTimer = options.setTimer || ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = options.clearTimer || ((t) => clearTimeout(t));
    this.onEvent = typeof options.onEvent === 'function' ? options.onEvent : () => {};

    this.sessionAttempts = 0;
    this.disconnectCount = 0;
    this.activePort = this.explicitPort ? this.port : null;
    this.running = false;
    this._stopped = false;
    this._runGen = 0;
    this.timer = null;
    this._externalDaemon = Boolean(options.daemon);

    const baseDiscoverPort =
      options.discoverPort || ((p) => discoverCdpPort(p, this.platform, this.homeDir, this.env));

    this.daemon =
      options.daemon ||
      new SagWatchDaemon({
        port: this.explicitPort ? this.port : null,
        config: options.config || null,
        homeDir: this.homeDir,
        env: this.env,
        platform: this.platform,
        intervalMs: options.intervalMs ?? 3000,
        maxBackoffMs: options.maxBackoffMs ?? 30000,
        discoverPort: (p) => {
          const explicit = p ?? null;
          if (explicit) return explicit;
          const discovered = baseDiscoverPort(null);
          if (discovered) return discovered;
          return this.activePort;
        },
        listTargets: options.listTargets || ((p) => httpGetJson(`http://127.0.0.1:${p}/json/list`)),
        evalTarget: options.evalTarget,
        enableHostBridge: options.enableHostBridge,
        translatorService: options.translatorService,
        ownTranslatorService: options.ownTranslatorService,
        translatorServiceFactory: options.translatorServiceFactory,
        translatorOpts: options.translatorOpts,
        novBridgeOpts: options.novBridgeOpts,
        now: this.nowFn,
        onEvent: (ev) => this.emit(`watch:${ev.event}`, ev),
      });
  }

  emit(event, data = {}) {
    try {
      this.onEvent({ ts: new Date(this.nowFn()).toISOString(), event, ...data });
    } catch {}
  }

  async reconcileOnce() {
    if (this._stopped) {
      return { status: 'stopped', launchResult: null, watchResult: null, nextDelayMs: this.daemon.currentDelayMs };
    }
    const callGen = this._runGen;

    const watchResult = await this.daemon.reconcileOnce();
    if (this._stopped || this._runGen !== callGen) {
      return { status: 'stopped', launchResult: null, watchResult, nextDelayMs: watchResult.nextDelayMs };
    }

    if (watchResult.status === 'ok') {
      this.disconnectCount = 0;
      this.emit('keepalive-healthy', { port: watchResult.port, hostPages: watchResult.hostPages });
      return { status: 'ok', watchResult, launchResult: null, nextDelayMs: watchResult.nextDelayMs };
    }

    // CDP disconnected or port missing
    this.disconnectCount += 1;
    this.emit('keepalive-disconnected', {
      reason: watchResult.status,
      disconnectCount: this.disconnectCount,
      nextDelayMs: watchResult.nextDelayMs,
    });

    if (!this.autoRelaunch) {
      return {
        status: 'waiting-cdp',
        watchResult,
        launchResult: null,
        nextDelayMs: watchResult.nextDelayMs,
      };
    }

    const plan = await evaluateLaunchPlan({
      platform: this.platform,
      homeDir: this.homeDir,
      env: this.env,
      procDir: this.procDir,
      port: this.port,
      statePath: this.statePath,
      sessionAttempts: this.sessionAttempts,
      maxSessionAttempts: this.maxSessionAttempts,
      windowMs: this.windowMs,
      maxWindowAttempts: this.maxWindowAttempts,
      autoRelaunchColdStart: this.autoRelaunchColdStart,
      nowFn: this.nowFn,
      execFileFn: this.execFileFn,
      killFn: this.killFn,
      existsSyncFn: this.existsSyncFn,
    });
    if (this._stopped || this._runGen !== callGen) {
      return { status: 'stopped', launchResult: null, watchResult, nextDelayMs: watchResult.nextDelayMs };
    }

    const launchResult = await executeLaunchPlan(plan, {
      dryRun: this.dryRun,
      isAbortedFn: () => this._stopped || this._runGen !== callGen,
      platform: this.platform,
      homeDir: this.homeDir,
      env: this.env,
      procDir: this.procDir,
      nowFn: this.nowFn,
      spawnFn: this.spawnFn,
      execFileFn: this.execFileFn,
      killFn: this.killFn,
      ...(this._hasCustomExistsSync ? { existsSyncFn: this.existsSyncFn } : {}),
      ...(this.statSyncFn ? { statSyncFn: this.statSyncFn } : {}),
      ...(this.accessSyncFn ? { accessSyncFn: this.accessSyncFn } : {}),
      ...(this.verifyProcessesFn ? { verifyProcessesFn: this.verifyProcessesFn } : {}),
      isProcessAliveFn: this.isProcessAliveFn,
      sleepFn: this.sleepFn,
      windowMs: this.windowMs,
      maxWindowAttempts: this.maxWindowAttempts,
      cooldownMs: this.cooldownMs,
    });
    if (this._stopped || this._runGen !== callGen) {
      if (launchResult.executed) {
        const verifiedPort = launchResult.activePort || launchResult.port || this.port;
        this.activePort = verifiedPort;
      }
      return { status: 'stopped', launchResult: launchResult.executed ? launchResult : null, watchResult, nextDelayMs: watchResult.nextDelayMs };
    }

    if (launchResult.updatedState) {
      this.sessionAttempts += 1;
    }

    if (launchResult.executed) {
      if (!launchResult.updatedState) {
        this.sessionAttempts += 1;
      }
      const verifiedPort = launchResult.activePort || launchResult.port || this.port;
      this.activePort = verifiedPort;
      this.emit('keepalive-relaunched', {
        port: verifiedPort,
        sessionAttempts: this.sessionAttempts,
        spawnedPid: launchResult.spawnedPid,
      });
    } else if (launchResult.action === 'already-running-with-cdp' && launchResult.activePort) {
      this.activePort = launchResult.activePort;
    } else if (launchResult.prismYielded) {
      this.emit('keepalive-yielded', { reason: launchResult.reason });
    } else if (!launchResult.ok) {
      this.emit('keepalive-blocked', { code: launchResult.code, error: launchResult.error });
    }

    return {
      status: launchResult.ok ? watchResult.status : 'blocked',
      watchResult,
      launchResult,
      nextDelayMs: watchResult.nextDelayMs,
    };
  }

  start() {
    if (this.running) return;
    this._runGen += 1;
    const startGen = this._runGen;
    this._stopped = false;
    this.running = true;
    this.daemon?.prepareForStart?.();
    const tick = async () => {
      if (!this.running || this._stopped || this._runGen !== startGen) return;
      let nextDelayMs = this.daemon?.currentDelayMs || 3000;
      try {
        const res = await this.reconcileOnce();
        if (!this.running || this._stopped || this._runGen !== startGen) return;
        if (res && typeof res.nextDelayMs === 'number' && Number.isFinite(res.nextDelayMs)) {
          nextDelayMs = res.nextDelayMs;
        }
      } catch (err) {
        if (!this.running || this._stopped || this._runGen !== startGen) return;
        if (typeof this.daemon?._bumpBackoff === 'function') {
          nextDelayMs = this.daemon._bumpBackoff(2);
        } else {
          nextDelayMs = Math.min(30000, Math.round(nextDelayMs * 2));
        }
        this.emit('error', { error: err?.message || String(err), nextDelayMs });
      } finally {
        if (this.running && !this._stopped && this._runGen === startGen) {
          this.timer = this.setTimer(tick, nextDelayMs);
          this.timer?.unref?.();
        }
      }
    };
    void tick();
  }

  stop() {
    this._stopped = true;
    this._runGen += 1;
    this.running = false;
    if (this.timer) {
      this.clearTimer(this.timer);
      this.timer = null;
    }
    this.daemon.stop?.();
    this.emit('keepalive-stopped', { sessionAttempts: this.sessionAttempts });
  }
}

function escapeXmlEntity(raw) {
  return String(raw ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeLaunchAgentPath(raw, fallback = '') {
  const s = String(raw || fallback || '').trim();
  if (!s) return '';
  if (s.startsWith('/')) return path.posix.resolve(s);
  return path.resolve(s);
}

export function buildLaunchAgentPlist({
  nodePath = process.execPath,
  cliPath = path.join(resolveRepoRoot(import.meta.url), 'cli', 'sag-cli.mjs'),
  label = 'local.agy-sag-keepalive',
  logDir = path.join(os.homedir(), 'Library', 'Logs', 'agy-sag'),
} = {}) {
  const safeLabel = escapeXmlEntity(String(label || 'local.agy-sag-keepalive').trim() || 'local.agy-sag-keepalive');
  const safeNode = escapeXmlEntity(normalizeLaunchAgentPath(nodePath, process.execPath));
  const safeCli = escapeXmlEntity(normalizeLaunchAgentPath(cliPath, ''));
  const resolvedLogDir = normalizeLaunchAgentPath(
    logDir,
    path.join(os.homedir(), 'Library', 'Logs', 'agy-sag')
  );
  const joinLog = resolvedLogDir.startsWith('/') ? path.posix.join : path.join;
  const safeOutLog = escapeXmlEntity(joinLog(resolvedLogDir, 'keepalive.out.log'));
  const safeErrLog = escapeXmlEntity(joinLog(resolvedLogDir, 'keepalive.err.log'));

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    '<dict>',
    '  <key>Label</key>',
    `  <string>${safeLabel}</string>`,
    '  <key>ProgramArguments</key>',
    '  <array>',
    `    <string>${safeNode}</string>`,
    `    <string>${safeCli}</string>`,
    '    <string>keepalive</string>',
    '  </array>',
    '  <key>RunAtLoad</key>',
    '  <true/>',
    '  <key>KeepAlive</key>',
    '  <dict>',
    '    <key>SuccessfulExit</key>',
    '    <false/>',
    '  </dict>',
    '  <key>ProcessType</key>',
    '  <string>Background</string>',
    '  <key>StandardOutPath</key>',
    `  <string>${safeOutLog}</string>`,
    '  <key>StandardErrorPath</key>',
    `  <string>${safeErrLog}</string>`,
    '</dict>',
    '</plist>',
    '',
  ].join('\n');
}

export async function runKeepaliveCli(argv = [], deps = {}) {
  const opts = parseLauncherArgs(argv);
  const out = deps.out || {
    stdout: typeof deps.stdout === 'function' ? deps.stdout : (s) => console.log(s),
    stderr: typeof deps.stderr === 'function' ? deps.stderr : (s) => console.error(s),
  };
  if (opts.help) {
    const usage = [
      'Usage: agy-sag keepalive [--port=<1024..65535>] [--interval=<ms>] [--max-backoff=<ms>] [--auto-relaunch] [--auto-relaunch-cold-start] [--once] [--dry-run] [--json] [--help]',
    ].join('\n');
    out.stdout(usage);
    return { ok: true, help: true, data: usage };
  }

  const isMockedCall = Boolean(deps.listTargets || deps.evalTarget || deps.spawnFn || deps.execFileFn || deps.discoverPort);
  const shouldLoadLocal =
    deps.loadLocalConfig === true || (deps.loadLocalConfig !== false && !isMockedCall);
  const localCfg = shouldLoadLocal
    ? readLocalSagConfig({
        explicitPath: deps.localConfigPath || null,
        platform: deps.platform,
        homeDir: deps.homeDir,
        env: deps.env,
      })
    : null;
  const rawCliPatch = buildConfigPatchFromOpts(opts, localCfg);
  const cfgPatch = mergeMigratedConfigPatch(rawCliPatch, localCfg);
  const effectivePort = opts.explicitPort ? opts.port : (deps.port ?? opts.port);

  // Strict preflight-only behavior on --dry-run: build plan cleanly without probing or attaching live IDE windows
  if (opts.dryRun || Boolean(deps.dryRun)) {
    const plan = await evaluateLaunchPlan({
      ...deps,
      port: effectivePort,
      autoRelaunchColdStart: opts.autoRelaunchColdStart || Boolean(deps.autoRelaunchColdStart),
      statePath: opts.statePath || deps.statePath,
    });
    const launchResult = await executeLaunchPlan(plan, {
      ...deps,
      dryRun: true,
      statePath: opts.statePath || deps.statePath,
    });
    const preview = {
      ok: Boolean(launchResult.ok),
      dryRun: true,
      status: 'dry-run',
      executed: false,
      port: effectivePort,
      configPatch: cfgPatch,
      launchResult,
      nextDelayMs: opts.intervalMs,
    };
    if (opts.json) out.stdout(JSON.stringify(preview, null, 2));
    else out.stdout(`[agy-Sag:keepalive] Dry-run only (action=${launchResult.action}, port=${effectivePort}, targets not modified)`);
    return preview;
  }

  const controller = new SagKeepaliveController({
    ...deps,
    port: effectivePort,
    explicitPort: opts.explicitPort || Boolean(deps.explicitPort),
    config: Object.keys(cfgPatch).length ? cfgPatch : deps.config,
    intervalMs: opts.intervalMs,
    maxBackoffMs: opts.maxBackoffMs,
    autoRelaunch: opts.autoRelaunch || opts.autoRelaunchColdStart || Boolean(deps.autoRelaunch),
    autoRelaunchColdStart: opts.autoRelaunchColdStart || Boolean(deps.autoRelaunchColdStart),
    dryRun: false,
    statePath: opts.statePath || deps.statePath,
    enableHostBridge: opts.once ? false : deps.enableHostBridge,
    onEvent:
      deps.onEvent ||
      ((ev) => {
        if (opts.json) {
          if (!opts.once) out.stdout(JSON.stringify(ev));
        } else {
          out.stdout(`[agy-Sag:keepalive] ${ev.event}${ev.port ? ` (port=${ev.port})` : ''}`);
        }
      }),
  });

  if (opts.once) {
    const res = await controller.reconcileOnce();
    if (opts.json) out.stdout(JSON.stringify(res, null, 2));
    return res;
  }

  const keepAliveHandle = setInterval(() => {}, 60_000);
  const baseStop = controller.stop.bind(controller);
  let cleaned = false;
  const onSig = () => {
    controller.stop();
    process.exitCode = 0;
  };
  controller.stop = () => {
    if (!cleaned) {
      cleaned = true;
      clearInterval(keepAliveHandle);
      process.off('SIGINT', onSig);
      process.off('SIGTERM', onSig);
    }
    baseStop();
  };
  process.on('SIGINT', onSig);
  process.on('SIGTERM', onSig);

  controller.start();
  return { controller, keepAliveHandle };
}
