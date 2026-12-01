#!/usr/bin/env node
/**
 * agy-Sag — Native Antigravity Plugin Installer Facade (Zero runtime deps).
 * Re-exports modular implementations under ./installer/ for full backward compatibility.
 */
import { runInstallPluginCli } from './installer/plugin-installer.mjs';
import { isCliEntry } from './platform-utils.mjs';

export {
  PLUGIN_ROOT_FILES,
  PLUGIN_SUBDIRS,
  REQUIRED_INSTALL_FILES,
  installLocalPlugin,
  parseInstallArgs,
  runInstallPluginCli,
} from './installer/plugin-installer.mjs';

const isEntry = isCliEntry(import.meta.url);
if (isEntry) {
  try {
    runInstallPluginCli(process.argv.slice(2));
  } catch (err) {
    console.error('[agy-Sag:install]', err?.message || err);
    process.exitCode = 1;
  }
}
