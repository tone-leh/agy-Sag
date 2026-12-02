/**
 * Read-only environment, Obsidian Prism coexistence, agy-NOV companion, and CDP window probes.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NOV_MODULE_IDS, readNovState } from '../nov-bridge.mjs';
import { resolvePluginRootCandidates, resolveRepoRoot } from '../shared/paths.mjs';
import { httpGetJson } from '../shared/transport.mjs';
import { evalViaCdp } from './eval-client.mjs';
import { discoverCdpPort } from './port-discovery.mjs';
import { isAntigravityHostTarget } from './target-filter.mjs';

const REPO_ROOT = resolveRepoRoot(import.meta.url);

export const DOCTOR_PROBE_EXPRESSION = `(() => {
  const html = document.documentElement;
  const settingsSec = document.getElementById('ag-cs-settings-sec');
  const modulesGroup = settingsSec?.querySelector?.('[data-ag-cs-group="modules"]') || null;
  const sgApi = window.__agSag || window.__agSessionGuard || null;
  const sgState = sgApi?.getDebugState?.() || null;
  const owner = window.__agSagOwner || window.__agSessionGuardOwner || null;

  let versionHint = '';
  try {
    const aboutTxt = settingsSec?.querySelector?.('[data-ag-cs-about="1"]')?.textContent || '';
    const m = aboutTxt.match(/Obsidian\\s+Prism\\s+v([0-9]+\\.[0-9]+\\.[0-9]+(?:-(?:beta|alpha|rc)\\.[0-9]+)?)/i);
    if (m && m[1]) versionHint = m[1];
  } catch {}

  let bookmarkCount = 0;
  let draftCount = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || '';
      if (k.startsWith('agSag.bookmarks.v1:') || k.startsWith('agSessionGuard.bookmarks.v1:')) {
        const arr = JSON.parse(localStorage.getItem(k) || '[]');
        if (Array.isArray(arr)) bookmarkCount += arr.length;
      } else if (k.startsWith('agSag.draft.v1:') || k.startsWith('agSessionGuard.draft.v1:')) {
        draftCount += 1;
      }
    }
  } catch {}

  let ctxPct = sgState?.compactGuard?.lastSnapshot?.usedPct ?? null;
  let ctxSource = sgState?.compactGuard?.lastSnapshot?.source || '';
  if (ctxPct === null) {
    try {
      const snap = window.__agPrismMetricsBridge?.getLatestSnapshot?.();
      const frac = snap?.speed?.context?.usedFraction ?? snap?.context?.usedFraction;
      if (typeof frac === 'number' && Number.isFinite(frac)) {
        ctxPct = Math.round(Math.max(0, frac) * 100);
        ctxSource = 'prism-bridge';
      }
    } catch {}
  }

  let quotaSummary = null;
  try {
    quotaSummary = sgApi?.quotaPulse?.getSummary?.() || null;
  } catch {}

  const state =
    owner && owner !== 'standalone'
      ? 'yielded'
      : sgState && !sgState.destroyed
        ? 'mounted'
        : 'missing';

  return {
    lang: html?.getAttribute?.('data-ag-sag-lang') || html?.getAttribute?.('data-ag-cs-lang') || html?.getAttribute?.('lang') || navigator.language || '',
    theme: html?.getAttribute?.('data-ag-sag-theme-preset') || html?.getAttribute?.('data-ag-cs-theme') || '',
    sag: {
      state,
      owner: owner || (state === 'mounted' ? 'standalone' : null),
      version: sgApi?.version || null,
      codeHash: sgApi?.__agSgHash || null,
      threshold: sgState?.compactGuard?.config?.compactThreshold ?? null,
      mode: sgState?.compactGuard?.config?.compactTriggerMode ?? null,
      prismSettingsEmbedded: Boolean(sgState?.prismBridge?.embedded),
      bookmarkCount,
      draftCount,
    },
    sagModules: {
      hostI18nLocale: sgState?.hostI18n?.locale || sgState?.compactGuard?.config?.hostI18nLocale || null,
      hostI18nActive: Boolean(sgState?.hostI18n?.active),
      queueCount: Number(sgState?.promptQueue?.itemCount || 0),
      autoAcceptEnabled: Boolean(sgState?.safeAutoAccept?.enabled),
      themePreset: sgState?.themeStudio?.settings?.preset || sgState?.compactGuard?.config?.themePreset || 'native',
      quotaHealth: quotaSummary?.health || (sgState?.quotaPulse?.observed?.rateLimited ? 'limited' : 'ok'),
    },
    novSynergy: sgState?.novSynergy
      ? {
          bridgeConnected: Boolean(sgState.novSynergy.bridgeConnected),
          bridgeAvailable: Boolean(sgState.novSynergy.bridgeAvailable),
        }
      : null,
    obsidianPrism: {
      active: Boolean(
        html?.hasAttribute?.('data-ag-cs-style') ||
          settingsSec ||
          window.__agPrismMetricsBridge ||
          document.querySelector('#ag-prism-pulse-bar, [data-ag-prism-pulse-bar="true"]')
      ),
      versionHint: versionHint || null,
      settingsPanelMounted: Boolean(settingsSec),
      modulesGroupFound: Boolean(modulesGroup),
      metricsBridgePresent: Boolean(window.__agPrismMetricsBridge),
      pulseBarPresent: Boolean(document.querySelector('#ag-prism-pulse-bar, [data-ag-prism-pulse-bar="true"]')),
    },
    context: {
      usedPct: ctxPct,
      source: ctxSource || null,
    },
  };
})()`;

export function parseDoctorArgs(argv) {
  const opts = {
    port: null,
    prismDir: null,
    json: false,
  };
  for (const raw of argv || []) {
    const a = String(raw ?? '');
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--json') opts.json = true;
    else if (a.startsWith('--port=')) {
      const p = Number(a.slice('--port='.length));
      if (!Number.isInteger(p) || p <= 0 || p > 65535) throw new Error(`Invalid --port value: ${a}`);
      opts.port = p;
    } else if (a.startsWith('--prism-dir=')) {
      const p = a.slice('--prism-dir='.length).trim();
      if (!p) throw new Error(`Invalid --prism-dir value: ${a}`);
      opts.prismDir = p;
    } else if (a) {
      throw new Error(`Unknown doctor option: ${a}`);
    }
  }
  return opts;
}

export function checkNodeRuntime(version = process.version, hasWebSocket = typeof WebSocket === 'function') {
  const m = String(version || '').match(/^v?(\d+)\.(\d+)\.(\d+)/);
  const major = m ? Number(m[1]) : 0;
  const ok = major >= 22 && Boolean(hasWebSocket);
  return {
    ok,
    version: String(version || ''),
    major,
    hasWebSocket: Boolean(hasWebSocket),
  };
}

function readPrismPackageAt(dir) {
  if (!dir) return null;
  try {
    const pkgPath = path.join(dir, 'package.json');
    if (!fs.existsSync(pkgPath)) return null;
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (!pkg || pkg.name !== 'obsidian-prism') return null;
    const settingsPath = path.join(dir, 'settings-panel.js');
    let unifiedSettingsHookReady = false;
    if (fs.existsSync(settingsPath)) {
      const src = fs.readFileSync(settingsPath, 'utf8');
      unifiedSettingsHookReady =
        src.includes('ag-cs-settings-sec') &&
        src.includes('data-ag-cs-group') &&
        src.includes("'modules'");
    }
    const ver = String(pkg.version || '');
    return {
      found: true,
      dir,
      version: ver,
      channel: /-beta\./i.test(ver) ? 'beta' : 'stable',
      unifiedSettingsHookReady,
    };
  } catch {
    return null;
  }
}

export function inspectPrismInstall({
  homeDir = os.homedir(),
  repoRoot = REPO_ROOT,
  explicitPrismDir = null,
  env = process.env,
  platform = process.platform,
} = {}) {
  const installedCandidates = [];
  if (explicitPrismDir) installedCandidates.push(path.resolve(explicitPrismDir));
  if (env?.AGY_PRISM_DIR) installedCandidates.push(path.resolve(env.AGY_PRISM_DIR));
  for (const root of resolvePluginRootCandidates({ homeDir, env, platform })) {
    installedCandidates.push(path.join(root, 'obsidian-prism'));
  }

  let installed = null;
  for (const dir of installedCandidates) {
    const res = readPrismPackageAt(dir);
    if (res) {
      installed = res;
      break;
    }
  }

  const inSandbox = env?.AGY_SAG_TEST_SANDBOX === '1';
  const explicitRepo = env?.AGY_PRISM_REPO ? path.resolve(env.AGY_PRISM_REPO) : null;

  const devCandidates = explicitRepo
    ? [explicitRepo]
    : !inSandbox
      ? [
          path.resolve(repoRoot, '..', 'obsidian-prism-dev'),
          path.resolve(repoRoot, '..', 'obsidian-prism'),
        ]
      : [];

  let devCheckout = null;
  for (const dir of devCandidates) {
    if (installed && path.resolve(dir) === path.resolve(installed.dir)) continue;
    const res = readPrismPackageAt(dir);
    if (res) {
      devCheckout = res;
      break;
    }
  }

  return {
    installed: installed || { found: false, version: null, channel: null, unifiedSettingsHookReady: false },
    devCheckout: devCheckout || { found: false, version: null, channel: null, unifiedSettingsHookReady: false },
  };
}

export function inspectMarketplaceCompliance(repoRoot = REPO_ROOT) {
  const ALLOWED_MANIFEST_KEYS = new Set([
    'name',
    'displayName',
    'description',
    'version',
    'logo',
    'author',
    'homepage',
    'repository',
    'license',
    'keywords',
  ]);
  const issues = [];
  const manifestPath = path.join(repoRoot, 'plugin.json');
  let manifest = null;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch {
    issues.push('plugin.json missing or invalid JSON');
  }
  if (manifest && typeof manifest === 'object' && !Array.isArray(manifest)) {
    for (const key of Object.keys(manifest)) {
      if (!ALLOWED_MANIFEST_KEYS.has(key)) {
        issues.push(`Unsupported plugin.json field: ${key}`);
      }
    }
    if (typeof manifest.name !== 'string' || !/^[a-z0-9-]+$/.test(manifest.name)) {
      issues.push('plugin.json name must be lowercase kebab-case');
    }
    if (typeof manifest.version !== 'string' || !/^\d+\.\d+\.\d+/.test(manifest.version)) {
      issues.push('plugin.json version must be semver');
    }
    const desc = String(manifest.description || '');
    if (!desc || desc.length > 160) {
      issues.push(`plugin.json description length (${desc.length}) should be 1..160 chars`);
    }
    if (manifest.logo && !fs.existsSync(path.join(repoRoot, String(manifest.logo)))) {
      issues.push(`plugin.json logo asset not found: ${manifest.logo}`);
    }
  } else if (issues.length === 0) {
    issues.push('plugin.json root must be a JSON object');
  }
  const sidecarPath = path.join(repoRoot, 'sidecars', 'daemon', 'sidecar.json');
  try {
    const sc = JSON.parse(fs.readFileSync(sidecarPath, 'utf8'));
    if (!sc || typeof sc !== 'object' || Array.isArray(sc) || typeof sc.command !== 'string' || !Array.isArray(sc.args)) {
      issues.push('sidecars/daemon/sidecar.json missing command/args');
    }
  } catch {
    issues.push('sidecars/daemon/sidecar.json missing or invalid JSON');
  }
  return { ok: issues.length === 0, issues, version: manifest?.version || null };
}

export function inspectNovInstall({ homeDir = os.homedir(), env = process.env, explicitDataDir = null, platform = process.platform } = {}) {
  const defaultRoot = resolvePluginRootCandidates({ homeDir, env, platform })[0] || path.join(homeDir, '.gemini', 'config', 'plugins');
  const defaultDir = path.join(defaultRoot, 'agy-nov');
  const state = readNovState({ homeDir, env, explicitDataDir, platform });
  const enabledModules = Array.isArray(state.enabledModules)
    ? state.enabledModules
    : NOV_MODULE_IDS.filter((id) => Boolean(state.config?.modules?.[id]));

  return {
    found: Boolean(state.installed),
    dir: state.pluginDir || defaultDir,
    version: state.version ?? null,
    dataDir: state.dataDir,
    configPath: state.configPath,
    configExists: Boolean(state.configExists),
    configCorrupt: Boolean(state.configCorrupt),
    configError: state.configError || null,
    configState: state.configCorrupt ? 'corrupt' : (state.configExists ? 'configured' : 'defaults'),
    preset: state.config?.preset || 'core',
    locale: state.config?.locale || 'auto',
    enabledModules,
    enabledCount: enabledModules.length,
    totalModules: NOV_MODULE_IDS.length,
    enabledToolsCount: state.enabledToolsCount ?? 0,
    bridgeReady: false,
  };
}

export function buildRemediationHints(report, platform = process.platform) {
  const hints = [];
  const appendNovCompanionHint = () => {
    if (report.novInstall && !report.novInstall.found) {
      hints.push(
        '推荐搭配安装 agy-NOV（零 CDP 原生协议工作台：PR Diff 审阅、PreToolUse 安全护盾、Token 透视与手机远程审批），与 agy-Sag 组成双星协同工作台。'
      );
    }
  };

  if (!report.node?.ok) {
    hints.push('Upgrade to Node.js >= 22.0.0 so built-in global WebSocket is available without npm dependencies.');
  }
  if (!report.cdp?.port || !report.cdp?.reachable) {
    if (platform === 'darwin') {
      hints.push('Start Antigravity with CDP enabled: open -a Antigravity --args --remote-debugging-port=0 (or fixed port for 2.33+: open -na Antigravity --args --remote-debugging-port=9222)');
      hints.push('Or run the built-in launcher/keepalive: node cli/sag-cli.mjs launch --dry-run');
    } else if (platform === 'win32') {
      hints.push('Launch Antigravity with --remote-debugging-port=0 or --remote-debugging-port=9222 (run: node cli/sag-cli.mjs launch --dry-run for exact Windows shortcut guidance).');
    } else {
      hints.push('Launch Antigravity with --remote-debugging-port=0 or --remote-debugging-port=9222 (add to .desktop Exec= or run: node cli/sag-cli.mjs launch --dry-run).');
    }
    hints.push('If Antigravity uses a custom port, run: npm run doctor -- --port=<PORT>');
    appendNovCompanionHint();
    return hints;
  }

  const pages = Array.isArray(report.windows) ? report.windows : [];
  if (pages.length === 0) {
    hints.push('CDP is reachable, but no Antigravity conversation host window was found. Open an Antigravity window and re-run.');
    appendNovCompanionHint();
    return hints;
  }

  const missingCount = pages.filter((w) => (w.probe?.sag || w.probe?.sessionGuard)?.state === 'missing').length;
  if (missingCount > 0) {
    hints.push(`Attach agy-Sag to ${missingCount} unmounted window(s): npm run attach (or keep auto-attached with: npm run watch)`);
  }

  const prismActive = pages.some((w) => w.probe?.obsidianPrism?.active);
  const yieldedCount = pages.filter((w) => (w.probe?.sag || w.probe?.sessionGuard)?.state === 'yielded').length;
  if (yieldedCount > 0) {
    hints.push('Obsidian Prism natively owns agy-Sag on yielded window(s); standalone auto-yielded cleanly with zero duplicates.');
  } else if (prismActive && missingCount === 0) {
    hints.push('Obsidian Prism + agy-Sag are coexisting smoothly: open Antigravity Settings -> Appearance to configure both in one place.');
  }

  if (
    report.prismInstall?.installed?.found &&
    report.prismInstall?.devCheckout?.found &&
    report.prismInstall.installed.version !== report.prismInstall.devCheckout.version
  ) {
    hints.push(
      `Local Prism dev repo is v${report.prismInstall.devCheckout.version} while installed plugin is v${report.prismInstall.installed.version}; run npm test to validate latest beta compatibility.`
    );
  }
  appendNovCompanionHint();
  return hints;
}

export function evaluateDoctorHealth(report) {
  const r = report || {};
  const nodeOk = Boolean(r.node?.ok);
  const manifestOk = r.marketplace ? Boolean(r.marketplace.ok) : true;
  const cdp = r.cdp || {};
  const windows = Array.isArray(r.windows) ? r.windows : [];
  const hostCount = windows.length || Number(cdp.hostWindowCount) || 0;
  const mounted = windows.filter((w) => {
    const sg = w.probe?.sag || w.probe?.sessionGuard;
    return sg?.state === 'mounted' || sg?.state === 'yielded';
  }).length;
  const failed = windows.filter((w) => !w.ok || !w.probe).length;

  if (!nodeOk || !manifestOk || Boolean(cdp.invalidResponse) || (cdp.port && !cdp.reachable) || (hostCount > 0 && mounted === 0 && failed > 0)) {
    return { ok: false, healthStatus: 'unreachable', exitCode: 1 };
  }
  if (cdp.reachable && hostCount > 0 && mounted === hostCount && failed === 0) {
    return { ok: true, healthStatus: 'healthy', exitCode: 0 };
  }
  if (cdp.reachable && hostCount > 0 && mounted > 0) {
    return { ok: false, healthStatus: 'partial', exitCode: 1 };
  }
  return { ok: false, healthStatus: 'setup-required', exitCode: 1 };
}

function isWindowNovBridgeConnected(w) {
  return Boolean(
    w &&
      w.ok &&
      (w.probe?.sag || w.probe?.sessionGuard)?.state === 'mounted' &&
      w.probe?.novSynergy?.bridgeConnected === true
  );
}

export async function runDoctor(options = {}) {
  const platform = options.platform || process.platform;
  const homeDir = options.homeDir || os.homedir();
  const env = options.env || process.env;
  const nodeInfo = options.nodeInfo || checkNodeRuntime();
  const prismInstall =
    options.prismInstall ||
    inspectPrismInstall({
      homeDir,
      repoRoot: options.repoRoot || REPO_ROOT,
      explicitPrismDir: options.prismDir || null,
      env,
      platform,
    });
  const novInstall =
    options.novInstall ||
    inspectNovInstall({
      homeDir,
      env,
      platform,
    });

  const discoverFn = options.discoverPort || ((p) => discoverCdpPort(p, platform, homeDir, env));
  const listFn = options.listTargets || ((port) => httpGetJson(`http://127.0.0.1:${port}/json/list`));
  const evalFn = options.evalTarget || ((wsUrl, expr) => evalViaCdp(wsUrl, expr));

  const port = discoverFn(options.port ?? null);
  const cdp = { port, reachable: false, error: null, totalTargets: 0, hostWindowCount: 0 };
  const windows = [];

  if (port) {
    try {
      const targets = await listFn(port);
      if (!Array.isArray(targets)) {
        cdp.reachable = false;
        cdp.invalidResponse = true;
        cdp.error = 'Malformed target list from Antigravity debug port (expected JSON array)';
      } else {
        cdp.reachable = true;
        cdp.totalTargets = targets.length;
        const hostPages = targets.filter((t) => isAntigravityHostTarget(t, { expectedPort: port }));
        cdp.hostWindowCount = hostPages.length;

        for (const page of hostPages) {
          try {
            const probe = await evalFn(page.webSocketDebuggerUrl, DOCTOR_PROBE_EXPRESSION);
            windows.push({
              title: page.title || '',
              url: page.url || '',
              ok: Boolean(probe && (probe.sag || probe.sessionGuard)),
              probe: probe || null,
            });
          } catch (err) {
            windows.push({
              title: page.title || '',
              url: page.url || '',
              ok: false,
              error: err?.message || String(err),
              probe: null,
            });
          }
        }
      }
    } catch (err) {
      cdp.error = err?.message || String(err);
    }
  }

  const marketplace = options.marketplace || inspectMarketplaceCompliance(options.repoRoot || REPO_ROOT);
  const report = {
    ok: false,
    healthStatus: 'setup-required',
    checkedAt: new Date().toISOString(),
    platform,
    node: nodeInfo,
    marketplace,
    prismInstall,
    novInstall,
    cdp,
    windows,
    hints: [],
  };
  const health = evaluateDoctorHealth(report);
  report.ok = health.ok;
  report.healthStatus = health.healthStatus;
  if (report.novInstall && typeof report.novInstall === 'object') {
    report.novInstall.bridgeReady = Boolean(
      report.novInstall.found && windows.some((w) => isWindowNovBridgeConnected(w))
    );
  }
  report.hints = buildRemediationHints(report, platform);
  return report;
}

export function formatDoctorHuman(report) {
  const health = evaluateDoctorHealth(report);
  const statusLabels = {
    healthy: '运行正常 (healthy)',
    'setup-required': '待连接或挂载 (setup-required)',
    partial: '部分窗口可用 (partial)',
    unreachable: '环境异常或调试端口不可达 (unreachable)',
  };
  const lines = [];
  lines.push('agy-Sag · 环境体检 (Doctor)');
  lines.push('===========================');
  lines.push(`Overall: ${statusLabels[health.healthStatus] || health.healthStatus}`);

  const n = report.node;
  lines.push(`${n.ok ? '✔' : '✖'} Node.js: ${n.version} (WebSocket: ${n.hasWebSocket ? 'available' : 'missing'})`);
  if (report.marketplace) {
    lines.push(
      report.marketplace.ok
        ? `✔ Plugin Manifest: plugin.json v${report.marketplace.version || '?'} + sidecar.json ok`
        : `✖ Plugin Manifest: ${report.marketplace.issues.join('; ')}`
    );
  }

  const pi = report.prismInstall?.installed;
  const pd = report.prismInstall?.devCheckout;
  if (pi?.found) {
    const hook = pi.unifiedSettingsHookReady ? 'settings unified' : 'settings hook unknown';
    lines.push(`✔ Obsidian Prism (installed): v${pi.version} [${pi.channel}] · ${hook}`);
  } else {
    lines.push('ℹ Obsidian Prism (installed): not detected (standalone mode ready)');
  }
  if (pd?.found) {
    const hook = pd.unifiedSettingsHookReady ? 'settings unified' : 'settings hook unknown';
    lines.push(`ℹ Obsidian Prism (dev checkout): v${pd.version} [${pd.channel}] · ${hook}`);
  }

  if (report.novInstall?.found) {
    const verPart = report.novInstall.version ? ` v${report.novInstall.version}` : '';
    lines.push(`✔ 双星协同：agy-NOV${verPart} + agy-Sag`);
    const cfgPart = report.novInstall.configPath ? ` · 配置文件: ${report.novInstall.configPath}` : '';
    if (report.novInstall.configCorrupt) {
      lines.push(
        `  ⚠ NOV 配置损坏，当前回退默认设置（运行 agy-sag nov status 检查）：${report.novInstall.configError || '格式无效'}${cfgPart}`
      );
    } else if (report.novInstall.preset) {
      const enabledCount = report.novInstall.enabledCount ?? 0;
      const cfgStateTxt = report.novInstall.configExists ? '配置已生效' : '使用默认配置';
      const activeWindowLinked = Array.isArray(report.windows) && report.windows.some((w) => isWindowNovBridgeConnected(w));
      const linkTxt = activeWindowLinked ? '已在活跃窗口挂载' : '本机配置就绪（启动桌面后可用）';
      lines.push(
        `  ↳ 预设: ${report.novInstall.preset}（已开启 ${enabledCount} 项功能，语言: ${report.novInstall.locale || 'auto'}，${cfgStateTxt}，${linkTxt}）${cfgPart}`
      );
    }
  } else if (report.novInstall) {
    lines.push('ℹ agy-NOV (配套插件): 未安装（可选安装以启用 PR Diff 审阅与安全护盾等功能）');
  }

  if (report.cdp.port && report.cdp.reachable) {
    lines.push(
      `✔ Antigravity 调试连接: 端口 ${report.cdp.port} 已连通（发现 ${report.cdp.hostWindowCount} 个主窗口 / 共 ${report.cdp.totalTargets} 个页面）`
    );
  } else if (report.cdp.port) {
    lines.push(`✖ Antigravity 调试连接: 端口 ${report.cdp.port} 不可达（${report.cdp.error || 'connection failed'}）`);
  } else {
    lines.push('⚠ Antigravity 调试连接: 尚未找到激活端口（请通过 agy-sag launch --dry-run 查看启动方式）');
  }

  const windows = Array.isArray(report.windows) ? report.windows : [];
  if (windows.length > 0) {
    lines.push('');
    lines.push('Host Windows:');
    for (const w of windows) {
      if (!w.ok && !w.probe) {
        lines.push(`  ✖ ${w.title || w.url}: probe failed (${w.error || 'unknown'})`);
        continue;
      }
      const sg = w.probe?.sag || w.probe?.sessionGuard;
      if (!sg) {
        lines.push(`  ✖ ${w.title || w.url}: agy-Sag 尚未挂载到此窗口（可运行 agy-sag attach）`);
        continue;
      }
      const pr = w.probe?.obsidianPrism || {};
      const sm = w.probe?.sagModules;
      const icon = sg.state === 'mounted' || sg.state === 'yielded' ? '✔' : '⚠';
      const usedPct = w.probe?.context?.usedPct ?? null;
      const ctxTxt = usedPct !== null && usedPct !== undefined ? `${usedPct}%` : 'n/a';
      const prismTxt = pr.active
        ? `Prism ${pr.versionHint ? `v${pr.versionHint}` : 'active'}${sg.prismSettingsEmbedded ? ' (settings unified)' : ''}`
        : 'no Prism';
      lines.push(
        `  ${icon} ${w.title || '(untitled)'} — agy-Sag: ${sg.state}${sg.threshold ? ` (${sg.threshold}%/${sg.mode})` : ''} | ${prismTxt} | 上下文占用 ${ctxTxt} | 书签 ${sg.bookmarkCount ?? 0} | 草稿 ${sg.draftCount ?? 0}`
      );
      if (sm && typeof sm === 'object') {
        const i18nTxt = sm.hostI18nActive ? `${sm.hostI18nLocale || 'active'}` : `关闭 (${sm.hostI18nLocale || 'en'})`;
        lines.push(
          `    功能概览 (Settings -> Appearance): 界面翻译 ${i18nTxt} · 排队 ${sm.queueCount ?? 0} · 自动审批 ${sm.autoAcceptEnabled ? '开启' : '关闭'} · 主题 ${sm.themePreset || 'native'} · 配额 ${sm.quotaHealth || 'ok'}`
        );
      }
    }
  }

  const hints = Array.isArray(report.hints) ? report.hints : [];
  if (hints.length > 0) {
    lines.push('');
    lines.push('Next Steps / Notes:');
    for (const h of hints) {
      lines.push(`  • ${h}`);
    }
  }
  if (report.prismInstall?.installed?.found) {
    lines.push('  • 如计划停用 Obsidian Prism 并切换至纯 agy-Sag：请勿删除 Prism 插件目录的 plugin.json（以保留桌面冷启动调试监听），并可运行 agy-sag migrate-from-prism --dry-run 预览配置平滑迁移。');
  }

  return lines.join('\n');
}

export async function runDoctorCli(argv = process.argv.slice(2), deps = {}) {
  const opts = parseDoctorArgs(argv);
  const out = deps.out || { stdout: (s) => console.log(s), stderr: (s) => console.error(s) };
  if (opts.help) {
    const usage = 'Usage: agy-sag doctor [--port=<1..65535>] [--prism-dir=<path>] [--json] [--help]';
    out.stdout(usage);
    return { ok: true, help: true, data: usage };
  }
  const report = await runDoctor({ ...opts, ...deps });
  if (opts.json) {
    out.stdout(JSON.stringify(report, null, 2));
  } else {
    out.stdout(formatDoctorHuman(report));
  }
  const health = evaluateDoctorHealth(report);
  if (health.exitCode !== 0) {
    process.exitCode = health.exitCode;
  }
  return report;
}
