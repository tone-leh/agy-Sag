/**
 * Cross-platform Antigravity DevToolsActivePort discovery across macOS, Windows, and Linux.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isPathWithinBase } from '../platform-utils.mjs';
import { readSafeTextFileNoFollow } from '../shared/bounded-io.mjs';

export function discoverCdpPort(
  explicitPort = null,
  platform = process.platform,
  homeDir = os.homedir(),
  env = process.env
) {
  if (Number.isInteger(explicitPort) && explicitPort > 0) return explicitPort;
  const resolvedHome = path.resolve(String(homeDir || os.homedir()));
  const xdgConfigHome =
    platform !== 'darwin' && platform !== 'win32' && typeof env?.XDG_CONFIG_HOME === 'string' && env.XDG_CONFIG_HOME.trim()
      ? path.resolve(env.XDG_CONFIG_HOME.trim())
      : '';
  const candidates = [];
  if (platform === 'darwin') {
    candidates.push(path.join(resolvedHome, 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort'));
  } else if (platform === 'win32') {
    const appData = env?.APPDATA || path.join(resolvedHome, 'AppData', 'Roaming');
    const localAppData = env?.LOCALAPPDATA || path.join(resolvedHome, 'AppData', 'Local');
    candidates.push(path.join(appData, 'Antigravity', 'DevToolsActivePort'));
    const localCand = path.join(localAppData, 'Antigravity', 'DevToolsActivePort');
    if (!candidates.includes(localCand)) {
      candidates.push(localCand);
    }
  } else {
    if (xdgConfigHome) {
      candidates.push(path.join(xdgConfigHome, 'Antigravity', 'DevToolsActivePort'));
      candidates.push(path.join(xdgConfigHome, 'antigravity', 'DevToolsActivePort'));
    }
    candidates.push(path.join(resolvedHome, '.config', 'Antigravity', 'DevToolsActivePort'));
    candidates.push(path.join(resolvedHome, '.config', 'antigravity', 'DevToolsActivePort'));
    candidates.push(
      path.join(resolvedHome, '.var', 'app', 'com.google.Antigravity', 'config', 'Antigravity', 'DevToolsActivePort')
    );
    candidates.push(
      path.join(resolvedHome, 'snap', 'antigravity', 'current', '.config', 'Antigravity', 'DevToolsActivePort')
    );
  }
  const seen = new Set();
  for (const file of candidates) {
    if (!file || seen.has(file)) continue;
    seen.add(file);
    let targetFile = path.resolve(file);
    let safeHomeDir = isPathWithinBase(targetFile, resolvedHome, platform)
      ? resolvedHome
      : xdgConfigHome && isPathWithinBase(targetFile, xdgConfigHome, platform)
        ? xdgConfigHome
        : path.dirname(path.dirname(targetFile));

    const snapCurrentDir = path.join(resolvedHome, 'snap', 'antigravity', 'current');
    if (platform === 'linux' && isPathWithinBase(targetFile, snapCurrentDir, platform)) {
      try {
        const snapBase = path.join(resolvedHome, 'snap', 'antigravity');
        const realSnapBase = fs.realpathSync(snapBase);
        const realSnapRev = fs.realpathSync(snapCurrentDir);
        if (!isPathWithinBase(realSnapRev, realSnapBase, platform)) continue;
        targetFile = path.join(realSnapRev, path.relative(snapCurrentDir, targetFile));
        safeHomeDir = realSnapBase;
      } catch {
        continue;
      }
    }

    const res = readSafeTextFileNoFollow(targetFile, {
      maxBytes: 8192,
      baseDir: path.dirname(targetFile),
      homeDir: safeHomeDir,
      platform,
    });
    if (!res.ok || !res.exists || typeof res.text !== 'string') continue;
    const firstLine = res.text.split(/\r?\n/)[0]?.trim();
    const port = Number(firstLine);
    if (Number.isInteger(port) && port > 0 && port <= 65535) return port;
  }
  return null;
}
