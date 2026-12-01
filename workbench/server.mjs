#!/usr/bin/env node
/**
 * agy-Sag — All-in-One Offline Interactive Workbench Facade.
 * Re-exports modular implementations under ./http/, ./page/, ./scenarios/, and ./checks/.
 */
import { isCliEntry } from '../cli/platform-utils.mjs';
import { runWorkbenchCli } from './checks/smoke.mjs';

export {
  SMOKE_REQUIRED_MARKERS,
  runWorkbenchCli,
  runWorkbenchSmoke,
} from './checks/smoke.mjs';
export {
  computeCoreSourcesSignature,
  getBundleInjectScript,
  getWorkbenchCoreScript,
  resetWorkbenchScriptCaches,
  startWorkbenchServer,
} from './http/static-cache.mjs';
export { buildHtmlPage } from './page/html-builder.mjs';
export { registerWorkbenchScenarios } from './scenarios/combo-scenarios.mjs';

const isEntry = isCliEntry(import.meta.url);
if (isEntry) {
  runWorkbenchCli(process.argv.slice(2)).catch((err) => {
    console.error('[agy-Sag] Workbench failed:', err?.message || err);
    process.exitCode = 1;
  });
}
