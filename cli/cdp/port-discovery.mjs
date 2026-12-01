/**
 * Cross-platform Antigravity DevToolsActivePort discovery across macOS, Windows, and Linux.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function discoverCdpPort(
  explicitPort = null,
  platform = process.platform,
  homeDir = os.homedir(),
  env = process.env
) {
  if (Number.isInteger(explicitPort) && explicitPort > 0) return explicitPort;
  const candidates = [];
  if (platform === 'darwin') {
    candidates.push(path.join(homeDir, 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort'));
  } else if (platform === 'win32') {
    const appData = env?.APPDATA || path.join(homeDir, 'AppData', 'Roaming');
    const localAppData = env?.LOCALAPPDATA || path.join(homeDir, 'AppData', 'Local');
    candidates.push(path.join(appData, 'Antigravity', 'DevToolsActivePort'));
    const localCand = path.join(localAppData, 'Antigravity', 'DevToolsActivePort');
    if (!candidates.includes(localCand)) {
      candidates.push(localCand);
    }
  } else {
    const xdgConfigHome = typeof env?.XDG_CONFIG_HOME === 'string' ? env.XDG_CONFIG_HOME.trim() : '';
    if (xdgConfigHome) {
      candidates.push(path.join(xdgConfigHome, 'Antigravity', 'DevToolsActivePort'));
      candidates.push(path.join(xdgConfigHome, 'antigravity', 'DevToolsActivePort'));
    }
    candidates.push(path.join(homeDir, '.config', 'Antigravity', 'DevToolsActivePort'));
    candidates.push(path.join(homeDir, '.config', 'antigravity', 'DevToolsActivePort'));
    candidates.push(
      path.join(homeDir, '.var', 'app', 'com.google.Antigravity', 'config', 'Antigravity', 'DevToolsActivePort')
    );
    candidates.push(
      path.join(homeDir, 'snap', 'antigravity', 'current', '.config', 'Antigravity', 'DevToolsActivePort')
    );
  }
  const seen = new Set();
  for (const file of candidates) {
    if (!file || seen.has(file)) continue;
    seen.add(file);
    try {
      if (!fs.existsSync(file)) continue;
      const firstLine = fs.readFileSync(file, 'utf8').split(/\r?\n/)[0]?.trim();
      const port = Number(firstLine);
      if (Number.isInteger(port) && port > 0 && port <= 65535) return port;
    } catch {}
  }
  return null;
}
