#!/usr/bin/env node
/**
 * agy-Sag — Zero-Dependency Environment, Prism Coexistence & Dual-Star Doctor CLI Facade.
 */
import { runDoctorCli } from './cdp/doctor-probes.mjs';
import { isCliEntry } from './platform-utils.mjs';

export {
  DOCTOR_PROBE_EXPRESSION,
  buildRemediationHints,
  checkNodeRuntime,
  evaluateDoctorHealth,
  formatDoctorHuman,
  inspectMarketplaceCompliance,
  inspectNovInstall,
  inspectPrismInstall,
  parseDoctorArgs,
  runDoctor,
  runDoctorCli,
} from './cdp/doctor-probes.mjs';

const isEntry = isCliEntry(import.meta.url);
if (isEntry) {
  runDoctorCli(process.argv.slice(2)).catch((err) => {
    console.error('[agy-Sag:doctor]', err?.message || err);
    process.exitCode = 1;
  });
}
