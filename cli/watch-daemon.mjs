#!/usr/bin/env node
/**
 * agy-Sag — Zero-ASAR Standalone Watch Daemon Facade (Zero runtime npm deps).
 * Re-exports modular implementations under ./watch/ for full backward compatibility.
 */
import { isCliEntry } from './platform-utils.mjs';
import { startWatchDaemonCli } from './watch/daemon-core.mjs';

export {
  PROBE_EXPRESSION,
  SagWatchDaemon,
  SessionGuardWatchDaemon,
  parseWatchArgs,
  startWatchDaemonCli,
} from './watch/daemon-core.mjs';
export {
  HOST_BRIDGE_BINDING_NAME,
  HostBridgeSession,
  serializeInlineJson,
} from './watch/host-bridge-session.mjs';
export {
  isPrismDaemonActive,
  parsePrismPidFileContent,
} from './watch/prism-detector.mjs';
export {
  fetchLocalQuotaSummary,
  normalizeLocalQuotaSummary,
} from './watch/quota-summary.mjs';

const isEntry = isCliEntry(import.meta.url);
if (isEntry) {
  startWatchDaemonCli(process.argv.slice(2)).catch((err) => {
    console.error('[agy-Sag:watch]', err?.message || err);
    process.exitCode = 1;
  });
}
