#!/usr/bin/env node
/**
 * agy-Sag — Cross-Platform Zero-Intrusive CDP Launcher & Keepalive Controller Facade (Zero runtime npm deps)
 * Re-exports modular implementations under ./launch/ for full backward compatibility.
 *
 * Safety rules:
 *   1. Never modifies app.asar or any application binary/bundle.
 *   2. Never force-kills (SIGKILL / kill -9 / taskkill /F) Antigravity under any circumstance.
 *   3. Respects Obsidian Prism coexistence (.daemon.pid & .relaunch-prompt-state.json) and refuses symlinks.
 *   4. If Antigravity is already running without a CDP port, prints safe guidance by default;
 *      only attempts graceful quit + relaunch when --auto-relaunch-cold-start is explicitly set
 *      AND process uptime is within the 5000ms cold-start window (fail-closed otherwise).
 *   5. Enforces two-layer circuit breakers (per-session + cross-run window) persisted atomically with 0600 mode.
 */
import { runKeepaliveCli, runLaunchCli } from './launch/keepalive.mjs';
import { isCliEntry } from './platform-utils.mjs';

export {
  COLD_START_WINDOW_MS,
  DEFAULT_CDP_PORT,
  DEFAULT_COOLDOWN_MS,
  DEFAULT_GRACEFUL_POLL_MS,
  DEFAULT_GRACEFUL_QUIT_TIMEOUT_MS,
  DEFAULT_MAX_SESSION_ATTEMPTS,
  DEFAULT_MAX_WINDOW_ATTEMPTS,
  DEFAULT_WINDOW_MS,
  MAX_CDP_PORT,
  MIN_CDP_PORT,
  PRISM_START_TOLERANCE_MS,
  REMOTE_DEBUGGING_PORT_RE,
  REMOTE_DEBUGGING_PORT_VALUE_RE,
  buildLaunchSpec,
  extractRemoteDebuggingPort,
  getDefaultLaunchStatePath,
  hasRemoteDebuggingPort,
  parseLauncherArgs,
  validateCdpPort,
} from './launch/args-and-spec.mjs';
export {
  detectAntigravityProcesses,
  isAntigravityMainProcess,
  parseUnixPsLine,
  parseWindowsTimestamp,
  requestGracefulQuit,
} from './launch/process-probe.mjs';
export {
  evaluateCircuitBreaker,
  readGeminiConfigReadOnly,
  readLaunchState,
  readPrismRelaunchState,
  recordLaunchAttempt,
  shouldYieldToPrism,
  writeLaunchStateAtomic,
} from './launch/circuit-state.mjs';
export {
  SagKeepaliveController,
  buildLaunchAgentPlist,
  evaluateLaunchPlan,
  executeLaunchPlan,
  runKeepaliveCli,
  runLaunchCli,
} from './launch/keepalive.mjs';
export {
  applyPrismMigration,
  inspectPrismMigration,
} from './launch/prism-migration.mjs';

const isEntry = isCliEntry(import.meta.url);
if (isEntry) {
  const rawArgs = process.argv.slice(2);
  const mode = rawArgs[0] === 'keepalive' ? 'keepalive' : 'launch';
  const subArgs = rawArgs[0] === 'keepalive' || rawArgs[0] === 'launch' ? rawArgs.slice(1) : rawArgs;
  const runner = mode === 'keepalive' ? runKeepaliveCli(subArgs) : runLaunchCli(subArgs);
  runner
    .then((res) => {
      if (res && res.ok === false) {
        process.exitCode = 1;
      }
    })
    .catch((err) => {
      console.error('[agy-Sag:launcher]', err?.message || err);
      process.exitCode = 1;
    });
}
