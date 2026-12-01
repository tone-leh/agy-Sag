#!/usr/bin/env node
/**
 * agy-Sag — Read-Only Local Storage Doctor, Safe Backup & Sanitized Session Exporter CLI Facade
 *
 * Zero runtime dependencies (Node.js >= 22 built-ins only).
 * 100% Read-Only during audit: never opens/mutates SQLite databases or follows symlinks.
 * Re-exports modular implementations under ./storage/ for full backward compatibility.
 */
import { isCliEntry } from './platform-utils.mjs';
import { runStorageDoctorCli } from './storage/telemetry-backup.mjs';

export {
  DEFAULT_DATA_DIR,
  parseStorageArgs,
  redactSecrets,
} from './storage/redaction.mjs';
export {
  auditAntigravityStorage,
  formatStorageAuditHuman,
} from './storage/audit.mjs';
export {
  exportSanitizedSession,
  formatStorageSearchHuman,
  searchSanitizedSessions,
} from './storage/export-search.mjs';
export {
  createStorageBackup,
  readLocalTelemetrySnapshot,
  runStorageDoctorCli,
} from './storage/telemetry-backup.mjs';

const isEntry = isCliEntry(import.meta.url);
if (isEntry) {
  runStorageDoctorCli(process.argv.slice(2)).catch((err) => {
    console.error('[agy-Sag:storage-doctor]', err?.message || err);
    process.exitCode = 1;
  });
}
