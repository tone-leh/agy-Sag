/**
 * agy-NOV 13 native module definitions, categories, 5 presets, and config normalization.
 */

export const NOV_MODULE_IDS = Object.freeze([
  'review',
  'guard',
  'xray',
  'turbo',
  'radar',
  'verify',
  'worktree',
  'spec',
  'studio',
  'canvas',
  'mem',
  'ops',
  'remote',
]);

export const NOV_MODULE_CATEGORY_IDS = Object.freeze([
  'core-dev',
  'safety',
  'observability',
  'workspace',
  'connectivity',
]);

export const NOV_MODULE_CATEGORIES = Object.freeze({
  'core-dev': Object.freeze({
    id: 'core-dev',
    label: 'Code & Speed',
    description: 'PR-grade diff review, worktrees, and token-saving batch codebase tools.',
  }),
  safety: Object.freeze({
    id: 'safety',
    label: 'Safety Shield',
    description: 'Pre-tool secret leak firewall, command guard, zero-Git snapshots, and stop verify gate.',
  }),
  observability: Object.freeze({
    id: 'observability',
    label: 'Context & Radar',
    description: 'Token/cache X-Ray, cross-session search, and multi-session completion radar.',
  }),
  workspace: Object.freeze({
    id: 'workspace',
    label: 'Spec, Studio & Workspace',
    description: 'Spec flow DAG, local data/doc studio, visual canvas, memory graph, and prompt ops.',
  }),
  connectivity: Object.freeze({
    id: 'connectivity',
    label: 'Mobile & IM Alerts',
    description: 'Off by default: local mobile page and IM notifications or approvals.',
  }),
});

export const NOV_BASE_TOOLS_COUNT = 2; // nov_open + nov_status

export const NOV_MODULES_CATALOG = Object.freeze({
  review: Object.freeze({
    id: 'review',
    category: 'core-dev',
    tier: 'offline',
    toolsCount: 2,
    defaultEnabled: true,
    name: 'Diff Review',
    shortLabel: 'Review',
    hasUiTab: true,
  }),
  guard: Object.freeze({
    id: 'guard',
    category: 'safety',
    tier: 'offline',
    toolsCount: 4,
    defaultEnabled: true,
    name: 'Guard & Snapshots',
    shortLabel: 'Guard',
    hasUiTab: true,
  }),
  xray: Object.freeze({
    id: 'xray',
    category: 'observability',
    tier: 'offline',
    toolsCount: 4,
    defaultEnabled: true,
    name: 'Context X-Ray',
    shortLabel: 'X-Ray',
    hasUiTab: true,
  }),
  turbo: Object.freeze({
    id: 'turbo',
    category: 'core-dev',
    tier: 'offline',
    toolsCount: 3,
    defaultEnabled: false,
    name: 'Turbo & Output Guard',
    shortLabel: 'Turbo',
    hasUiTab: true,
  }),
  radar: Object.freeze({
    id: 'radar',
    category: 'observability',
    tier: 'offline',
    toolsCount: 2,
    defaultEnabled: false,
    name: 'Session Radar & Chime',
    shortLabel: 'Radar',
    hasUiTab: true,
  }),
  verify: Object.freeze({
    id: 'verify',
    category: 'safety',
    tier: 'offline',
    toolsCount: 4,
    defaultEnabled: false,
    name: 'Verify Gate',
    shortLabel: 'Verify',
    hasUiTab: true,
  }),
  worktree: Object.freeze({
    id: 'worktree',
    category: 'core-dev',
    tier: 'offline',
    toolsCount: 4,
    defaultEnabled: false,
    name: 'Worktree Orchestrator',
    shortLabel: 'Worktree',
    hasUiTab: true,
  }),
  spec: Object.freeze({
    id: 'spec',
    category: 'workspace',
    tier: 'offline',
    toolsCount: 4,
    defaultEnabled: false,
    name: 'Spec Flow & Task DAG',
    shortLabel: 'Spec',
    hasUiTab: true,
  }),
  studio: Object.freeze({
    id: 'studio',
    category: 'workspace',
    tier: 'offline',
    toolsCount: 4,
    defaultEnabled: false,
    name: 'Workspace Studio',
    shortLabel: 'Studio',
    hasUiTab: true,
  }),
  canvas: Object.freeze({
    id: 'canvas',
    category: 'workspace',
    tier: 'offline',
    toolsCount: 4,
    defaultEnabled: false,
    name: 'Visual Canvas',
    shortLabel: 'Canvas',
    hasUiTab: true,
  }),
  mem: Object.freeze({
    id: 'mem',
    category: 'workspace',
    tier: 'offline',
    toolsCount: 3,
    defaultEnabled: false,
    name: 'Memory Graph',
    shortLabel: 'Memory',
    hasUiTab: true,
  }),
  ops: Object.freeze({
    id: 'ops',
    category: 'workspace',
    tier: 'offline',
    toolsCount: 3,
    defaultEnabled: false,
    name: 'Prompt Vault & Budget Doctor',
    shortLabel: 'Ops',
    hasUiTab: true,
  }),
  remote: Object.freeze({
    id: 'remote',
    category: 'connectivity',
    tier: 'network',
    toolsCount: 4,
    defaultEnabled: false,
    name: 'Mobile & IM Remote',
    shortLabel: 'Remote',
    hasUiTab: true,
  }),
});

function buildModulesMap(enabledList) {
  const enabledSet = new Set(enabledList);
  const out = {};
  for (const id of NOV_MODULE_IDS) {
    out[id] = enabledSet.has(id);
  }
  return Object.freeze(out);
}

export function countNovEnabledTools(modules = {}) {
  let count = NOV_BASE_TOOLS_COUNT;
  for (const id of NOV_MODULE_IDS) {
    if (modules[id]) {
      count += NOV_MODULES_CATALOG[id].toolsCount;
    }
  }
  return count;
}

function makePresetSpec(id, label, enabledModules) {
  const modules = buildModulesMap(enabledModules);
  return Object.freeze({
    id,
    label,
    enabledModules: Object.freeze([...enabledModules]),
    modules,
    toolsCount: countNovEnabledTools(modules),
  });
}

export const NOV_PRESETS = Object.freeze({
  minimal: makePresetSpec('minimal', 'Minimal Shield', ['guard']),
  core: makePresetSpec('core', 'Core (Default)', ['review', 'guard', 'xray']),
  power: makePresetSpec('power', 'Power Dev (9 Offline)', [
    'review',
    'guard',
    'xray',
    'turbo',
    'radar',
    'verify',
    'worktree',
    'spec',
    'ops',
  ]),
  'local-all': makePresetSpec('local-all', 'Local All (12 Offline)', [
    'review',
    'guard',
    'xray',
    'turbo',
    'radar',
    'verify',
    'worktree',
    'spec',
    'studio',
    'canvas',
    'mem',
    'ops',
  ]),
  full: makePresetSpec('full', 'Full Suite (All 13)', [...NOV_MODULE_IDS]),
});

export const NOV_PRESET_IDS = Object.freeze(Object.keys(NOV_PRESETS));

export const ALLOWED_NOV_LOCALES = Object.freeze([
  'auto',
  'en',
  'zh-CN',
  'zh-TW',
  'ja',
  'ko',
  'es',
  'fr',
  'de',
]);

export const ALLOWED_COMMAND_ACTIONS = new Set(['get_state', 'set_module', 'apply_preset', 'set_locale']);
export const ALLOWED_ACTION_KEYS = Object.freeze({
  get_state: new Set(['action']),
  set_module: new Set(['action', 'moduleId', 'enabled', 'expectedUpdatedAt']),
  apply_preset: new Set(['action', 'preset', 'expectedUpdatedAt']),
  set_locale: new Set(['action', 'locale', 'expectedUpdatedAt']),
});

export const BRIDGE_TYPE_TO_ACTION = Object.freeze(
  Object.assign(Object.create(null), {
    'nov:get_state': 'get_state',
    'nov:set_module': 'set_module',
    'nov:apply_preset': 'apply_preset',
    'nov:set_locale': 'set_locale',
  })
);

export const MUTATING_BRIDGE_ACTIONS = new Set(['set_module', 'apply_preset', 'set_locale']);

export function detectNovPreset(modules = {}) {
  for (const presetId of NOV_PRESET_IDS) {
    const target = NOV_PRESETS[presetId].modules;
    if (NOV_MODULE_IDS.every((id) => Boolean(modules[id]) === Boolean(target[id]))) {
      return presetId;
    }
  }
  return 'custom';
}

export function createDefaultNovConfig() {
  return {
    schemaVersion: 1,
    preset: 'core',
    modules: { ...NOV_PRESETS.core.modules },
    defaultTab: 'review',
    locale: 'auto',
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeNovConfig(raw, opts = {}) {
  const preserveMissingUpdatedAt = Boolean(opts && opts.preserveMissingUpdatedAt);
  const base = createDefaultNovConfig();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return preserveMissingUpdatedAt ? { ...base, updatedAt: '' } : base;
  }

  const rawModules =
    raw.modules && typeof raw.modules === 'object' && !Array.isArray(raw.modules) ? raw.modules : {};
  const modules = { ...base.modules };
  for (const id of NOV_MODULE_IDS) {
    if (typeof rawModules[id] === 'boolean') {
      modules[id] = rawModules[id];
    }
  }

  const enabledTabs = NOV_MODULE_IDS.filter((id) => modules[id] && NOV_MODULES_CATALOG[id].hasUiTab);
  const defaultTab =
    typeof raw.defaultTab === 'string' &&
    NOV_MODULE_IDS.includes(raw.defaultTab) &&
    modules[raw.defaultTab] &&
    NOV_MODULES_CATALOG[raw.defaultTab].hasUiTab
      ? raw.defaultTab
      : enabledTabs[0] || 'review';

  const locale = ALLOWED_NOV_LOCALES.includes(raw.locale) ? raw.locale : 'auto';
  const hasExplicitUpdatedAt = typeof raw.updatedAt === 'string' && raw.updatedAt.trim().length > 0;
  const updatedAt = hasExplicitUpdatedAt ? raw.updatedAt.trim() : preserveMissingUpdatedAt ? '' : base.updatedAt;
  const startupView = raw.startupView === 'hub' || raw.startupView === 'last' ? raw.startupView : undefined;

  return {
    schemaVersion: 1,
    preset: detectNovPreset(modules),
    modules,
    defaultTab,
    locale,
    ...(startupView ? { startupView } : {}),
    updatedAt,
  };
}
