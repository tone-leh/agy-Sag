/**
 * Offline Workbench automated HTTP + VM smoke verification and CLI runner.
 */
import vm from 'node:vm';
import { DEFAULT_PORT, startWorkbenchServer } from '../http/static-cache.mjs';

export const SMOKE_REQUIRED_MARKERS = Object.freeze([
  'mountSag',
  'ag-sg-radar-bar',
  'ag-sg-bm-dock',
  'ag-sg-recovery-bar',
  'ag-sg-vault-modal',
  '__agSagHostI18n',
  '__agSagPromptQueue',
  '__agSagSafeAutoAccept',
  '__agSagThemeStudio',
  '__agSagQuotaPulse',
  '__agSagNovSynergy',
  'ag-sag-synergy',
  'agSag.hostI18n.customPacks.v1',
  'requestExtendedPack',
  'ag-sag-hud-seg',
  '__agSagPromptLibrary',
  '__agSagReadingNav',
  'sag:nov_feed',
  'sag:storage_audit',
  'ag-sag-ambient-glow',
  'ag-sag-smooth-caret',
  'detectConvStateFromDom',
  'auxiliary-pane',
  'artifact-view',
  'data-has-browser-hole',
  'nov:disconnected',
  'hostI18nConflictPolicy',
  'data-pane-w="320"',
  'pl-queue-outline',
  'setupStates',
]);

export async function runWorkbenchSmoke() {
  const srv = await startWorkbenchServer(0);
  try {
    const { port } = srv.address();
    const res = await fetch(`http://127.0.0.1:${port}/`);
    const html = await res.text();
    const coreRes = await fetch(`http://127.0.0.1:${port}/workbench-core.js`);
    const coreJs = await coreRes.text();
    const combined = `${html}\n${coreJs}`;
    const missing = SMOKE_REQUIRED_MARKERS.filter((m) => !combined.includes(m));
    if (res.status !== 200 || coreRes.status !== 200 || !html.includes('/workbench-core.js') || missing.length > 0) {
      throw new Error(`Unexpected smoke response: status=${res.status}, coreStatus=${coreRes.status}, missing=[${missing.join(', ')}]`);
    }
    const bundleHtmlRes = await fetch(`http://127.0.0.1:${port}/?mode=bundle`);
    const bundleHtml = await bundleHtmlRes.text();
    if (bundleHtmlRes.status !== 200 || !bundleHtml.includes('auxiliary-pane') || !bundleHtml.includes('/bundle-inject.js')) {
      throw new Error(`Unexpected /?mode=bundle response: status=${bundleHtmlRes.status}`);
    }
    const ruExtRes = await fetch(`http://127.0.0.1:${port}/ext/ru.json`);
    if (ruExtRes.status !== 200) {
      throw new Error(`Unexpected /ext/ru.json response: status=${ruExtRes.status}`);
    }
    const bRes = await fetch(`http://127.0.0.1:${port}/bundle-inject.js`);
    const bundleJs = await bRes.text();
    const bundleBytes = Buffer.byteLength(bundleJs, 'utf8');
    if (bRes.status !== 200 || bundleBytes < 100000 || bundleBytes >= 960000 || !bundleJs.includes('agy-Sag')) {
      throw new Error(`Unexpected /bundle-inject.js response: status=${bRes.status}, bytes=${bundleBytes}`);
    }
    const noop = () => {};
    const mkNode = (tag) => ({
      tagName: String(tag || 'DIV').toUpperCase(),
      nodeType: 1,
      style: {},
      attributes: [],
      children: [],
      setAttribute() {},
      getAttribute() { return null; },
      removeAttribute() {},
      appendChild(c) { this.children.push(c); return c; },
      remove() {},
      querySelector() { return null; },
      querySelectorAll() { return []; },
      addEventListener: noop,
      removeEventListener: noop,
      closest() { return null; },
      contains() { return false; },
    });
    const doc = {
      documentElement: { ...mkNode('html'), lang: 'en', getAttribute: () => null },
      head: mkNode('head'),
      body: mkNode('body'),
      createElement: mkNode,
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: noop,
      removeEventListener: noop,
    };
    const sandbox = {
      document: doc,
      navigator: { language: 'en' },
      addEventListener: noop,
      removeEventListener: noop,
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      console,
    };
    sandbox.window = sandbox;
    sandbox.self = sandbox;
    sandbox.top = sandbox;
    sandbox.globalThis = sandbox;
    const mountRes = vm.runInNewContext(bundleJs, sandbox, { timeout: 5000 });
    if (!mountRes?.ok || !sandbox.__agSag) {
      throw new Error(`Workbench /bundle-inject.js failed to mount cleanly in smoke VM`);
    }
    sandbox.__agSag.destroy?.();
    if ('__agSag' in sandbox) {
      throw new Error('Workbench /bundle-inject.js destroy() left __agSag global behind');
    }
    const bytes = Buffer.byteLength(html, 'utf8');
    console.log(
      `[agy-Sag] Workbench smoke OK (HTTP ${res.status}, ${bytes} B, ${SMOKE_REQUIRED_MARKERS.length} markers, bundle=${bundleBytes} B mounted+destroyed)`
    );
    return { ok: true, status: res.status, bytes, bundleBytes, markers: SMOKE_REQUIRED_MARKERS };
  } finally {
    srv.close();
  }
}

export async function runWorkbenchCli(argv = process.argv.slice(2)) {
  if (argv.includes('--smoke')) {
    return runWorkbenchSmoke();
  }
  const portArg = argv.find((a) => a.startsWith('--port='));
  const port = portArg ? Number(portArg.slice('--port='.length)) : DEFAULT_PORT;
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid --port value: ${portArg}`);
  }
  const srv = await startWorkbenchServer(port);
  const actualPort = srv.address()?.port ?? port;
  console.log(`[agy-Sag] All-in-One Offline Workbench listening at http://127.0.0.1:${actualPort}`);
  return srv;
}
