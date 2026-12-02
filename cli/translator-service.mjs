/**
 * agy-Sag — Multi-Engine Thought & Title Translator Service Facade (Node >= 22, zero runtime deps).
 * Re-exports modular implementations under ./translation/ for full backward compatibility.
 *
 * Security & Privacy Guarantees:
 * 1. Strict opt-in: invoked ONLY when user explicitly enables thoughtTranslate & calls via main-frame CDP binding.
 * 2. Secret isolation: API keys live strictly in a dedicated 0600 file outside ~/.gemini/antigravity/
 *    (macOS/Linux: ~/.config/agy-sag/translator-secrets.json, Windows: %APPDATA%\agy-sag\translator-secrets.json).
 *    Keys are NEVER returned in plaintext to the renderer, NEVER included in config export or storage-doctor backups.
 * 3. SSRF & Redirect protection: blocks cloud metadata hosts, blocks non-http(s) schemes, enforces https for public
 *    hosts (http allowed only for localhost / RFC1918 LAN endpoints like Ollama/LM Studio), and blocks 3xx redirects
 *    so Authorization/API-Key headers can never leak across redirects.
 */
export {
  CACHE_FLUSH_DEBOUNCE_MS,
  DEFAULT_PROVIDERS,
  DEFAULT_TIMEOUT_MS,
  MAX_BATCH_TITLES,
  MAX_CACHE_BYTES,
  MAX_CACHE_ENTRIES,
  MAX_CONCURRENT_REQUESTS,
  MAX_CUSTOM_PROMPT_CHARS,
  MAX_LLM_CHUNK_CHARS,
  MAX_MT_CHUNK_CHARS,
  MAX_RESPONSE_BYTES,
  MAX_TRANSLATE_TEXT_CHARS,
  MAX_WAIT_QUEUE_SIZE,
  MT_COOLDOWN_MS,
  PROXY_MODES,
  REASONING_MODEL_RE,
  SSE_THROTTLE_MS,
  STYLE_PRESETS,
  TRANSLATOR_ENGINES,
} from './translation/constants.mjs';

export {
  getSafeProviderStatus,
  maskApiKey,
  readProviderSecrets,
  resolveCachePath,
  resolveSagConfigDir,
  resolveSecretsPath,
  updateProviderConfig,
  writeProviderSecrets,
} from './translation/secrets-store.mjs';

export {
  isBlockedResolvedIp,
  maskProxyUrl,
  parseMacScutilProxyOutput,
  requestDirectSafe,
  requestViaHttpProxy,
  resolveProxyForUrl,
  resolveVerifiedDnsAddress,
  validateEndpointUrl,
  validateProxyUrl,
} from './translation/proxy-ssrf.mjs';

export {
  buildSystemPrompt,
  isReasoningModel,
  protectCodeTokens,
  restoreCodeTokens,
} from './translation/providers.mjs';

export { TranslatorService } from './translation/service.mjs';
