/**
 * Read-only detection for Obsidian Prism daemon PID files across safe plugin roots.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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
  const candidates = [];
  for (const root of resolvePluginRootCandidates({ homeDir, env, platform })) {
    candidates.push(path.join(root, 'obsidian-prism', '.daemon.pid'));
  }
  for (const pidFile of candidates) {
    try {
      const st = fs.lstatSync(pidFile);
      if (st.isSymbolicLink() || !st.isFile() || st.size > 16 * 1024) continue;
      const raw = fs.readFileSync(pidFile, 'utf8');
      const pid = parsePrismPidFileContent(raw);
      if (!pid) continue;
      try {
        killFn(pid, 0);
        return true;
      } catch (err) {
        if (err?.code === 'EPERM') return true;
      }
    } catch {
      continue;
    }
  }
  return false;
}
