/**
 * agy-Sag × agy-NOV Dual-Star Zero-Port Bridge Facade (Zero runtime npm deps, ESM).
 * Re-exports modular implementations under ./nov/ for full backward compatibility.
 */
export { MAX_BRIDGE_PAYLOAD_BYTES } from './shared/protocol.mjs';
export {
  ALLOWED_NOV_LOCALES,
  NOV_BASE_TOOLS_COUNT,
  NOV_MODULE_CATEGORIES,
  NOV_MODULE_CATEGORY_IDS,
  NOV_MODULE_IDS,
  NOV_MODULES_CATALOG,
  NOV_PRESET_IDS,
  NOV_PRESETS,
  countNovEnabledTools,
  createDefaultNovConfig,
  detectNovPreset,
  normalizeNovConfig,
} from './nov/catalog.mjs';
export {
  discoverHistoricalNovDataDirs,
  resolveNovPaths,
  sanitizePathCandidate,
} from './nov/discovery.mjs';
export { readNovState } from './nov/config-store.mjs';
export {
  computeNovFeedSignature,
  readNovFeed,
  readNovOpsTemplates,
  redactNovFeedText,
} from './nov/feed-reader.mjs';
export { applyNovCommand, handleBridgePayload } from './nov/bridge-dispatcher.mjs';
