/**
 * Strict CDP target filtering and live top-frame verification for Antigravity host windows.
 */
import { isLoopbackWsUrl } from '../shared/protocol.mjs';

export function isAntigravityHostUrl(rawUrl) {
  const url = String(rawUrl || '').toLowerCase();
  if (!url) return false;
  if (/^(?:devtools|chrome|chrome-extension|data|blob|plugin):/.test(url)) return false;
  if (/\/launchpad(?:\.html)?(?:[?#]|$)/i.test(url)) return false;
  if (/^(?:vscode-file|app):/.test(url)) {
    return /(?:^app:\/\/antigravity\/|\/antigravity\/|\/workbench\/workbench|workbench\.html|^vscode-file:\/\/vscode-app\/index\.html(?:[?#]|$))/i.test(url);
  }
  if (/^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?\//.test(url)) {
    return true;
  }
  return false;
}

export function isAntigravityHostTarget(target, opts = null) {
  const expectedPort =
    opts && typeof opts === 'object' && Number.isInteger(opts.expectedPort) && opts.expectedPort > 0
      ? opts.expectedPort
      : null;
  if (!target || target.type !== 'page' || target.parentId || !isLoopbackWsUrl(target.webSocketDebuggerUrl, expectedPort)) return false;
  const url = String(target.url || '').toLowerCase();
  const title = String(target.title || '');
  if (/^(?:devtools|chrome|chrome-extension|data|blob|plugin):/.test(url)) return false;
  if (/\/launchpad(?:\.html)?(?:[?#]|$)/i.test(url)) return false;
  if (/^(?:vscode-file|app):/.test(url)) {
    return isAntigravityHostUrl(url);
  }
  if (/^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?\//.test(url) && /antigravity/i.test(title)) {
    return true;
  }
  return false;
}

const SWARM_TARGET_URL_RE = /^plugin:\/\/swarm--swarm_board(?:[-/]|$)/i;

export function isAntigravitySwarmTarget(target, opts = null) {
  const expectedPort =
    opts && typeof opts === 'object' && Number.isInteger(opts.expectedPort) && opts.expectedPort > 0
      ? opts.expectedPort
      : null;
  if (!target || (target.type !== 'page' && target.type !== 'iframe')) return false;
  if (!isLoopbackWsUrl(target.webSocketDebuggerUrl, expectedPort)) return false;
  const url = String(target.url || '').trim();
  return SWARM_TARGET_URL_RE.test(url);
}

export function selectSwarmTargets(targets, opts = null) {
  if (!Array.isArray(targets)) return [];
  return targets.filter((t) => isAntigravitySwarmTarget(t, opts));
}

const LIVE_MAIN_FRAME_PROBE_EXPR =
  '(() => ({ isTop: typeof window !== "undefined" && window.top === window, href: String(typeof location !== "undefined" ? location.href : ""), title: String(typeof document !== "undefined" ? document.title : "") }))()';

export async function verifyLiveAntigravityHostTarget(target, evalFn, opts = null) {
  if (!isAntigravityHostTarget(target, opts)) {
    return { ok: false, reason: 'target-not-host' };
  }
  const url = String(target?.url || '').trim();
  if (/^https?:\/\//i.test(url)) {
    const probe = await evalFn(target.webSocketDebuggerUrl, LIVE_MAIN_FRAME_PROBE_EXPR);
    if (!probe || probe.isTop !== true) {
      return { ok: false, reason: 'subframe-rejected' };
    }
    const liveHref = String(probe.href || '').trim();
    const liveTitle = String(probe.title || target.title || '');
    if (!isAntigravityHostUrl(liveHref) || (/^https?:\/\//i.test(liveHref) && !/antigravity/i.test(liveTitle))) {
      return { ok: false, reason: 'live-url-mismatch' };
    }
  }
  return { ok: true };
}
