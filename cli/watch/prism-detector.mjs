/**
 * Read-only detection for Obsidian Prism daemon PID files across safe plugin roots.
 */
import os from 'node:os';
import path from 'node:path';
import { readSafeTextFileNoFollow } from '../shared/bounded-io.mjs';
import { resolvePluginRootCandidates } from '../shared/paths.mjs';

export function parsePrismPidFileContent(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  const firstLine = trimmed.split(/\r?\n/)[0]?.trim() || '';
  if (/^\d+$/.test(firstLine)) {
    const pid = Number(firstLine);
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  }
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const pid = Number(parsed?.pid);
      return Number.isInteger(pid) && pid > 0 ? pid : null;
    } catch {
      return null;
    }
  }
  return null;
}

export function isPrismDaemonActive(homeDir = os.homedir(), killFn = process.kill, env = process.env, platform = process.platform) {
  for (const root of resolvePluginRootCandidates({ homeDir, env, platform })) {
    const pluginDir = path.join(root, 'obsidian-prism');
    const pidFile = path.join(pluginDir, '.daemon.pid');
    const res = readSafeTextFileNoFollow(pidFile, {
      maxBytes: 16 * 1024,
      baseDir: pluginDir,
      homeDir: root,
      platform,
    });
    if (!res.ok || !res.exists || typeof res.text !== 'string') continue;
    const pid = parsePrismPidFileContent(res.text);
    if (!pid) continue;
    try {
      killFn(pid, 0);
      return true;
    } catch (err) {
      if (err?.code === 'EPERM') return true;
    }
  }
  return false;
}
