#!/usr/bin/env node
/**
 * agy-Sag — Zero-ASAR Pure CDP Attacher Facade (Zero runtime npm deps).
 * Re-exports modular implementations under ./cdp/ & ./shared/ for full backward compatibility.
 */
import { runCdpAttachCli } from './cdp/eval-client.mjs';
import { isCliEntry } from './platform-utils.mjs';

export {
  buildConfigPatchFromOpts,
  mergeMigratedConfigPatch,
  parseCliArgs,
  readLocalSagConfig,
  resolveLocalSagConfigPath,
  validateHostLang,
  validatePresetName,
} from './cdp/config-migration.mjs';
export { discoverCdpPort } from './cdp/port-discovery.mjs';
export {
  isAntigravityHostTarget,
  isAntigravityHostUrl,
  isAntigravitySwarmTarget,
  selectSwarmTargets,
  verifyLiveAntigravityHostTarget,
} from './cdp/target-filter.mjs';
export { evalViaCdp, runCdpAttachCli } from './cdp/eval-client.mjs';
export { isLoopbackWsUrl } from './shared/protocol.mjs';
export { httpGetJson } from './shared/transport.mjs';

const isEntry = isCliEntry(import.meta.url);
if (isEntry) {
  runCdpAttachCli(process.argv.slice(2)).catch((err) => {
    console.error('[agy-Sag]', err?.message || err);
    process.exitCode = 1;
  });
}
