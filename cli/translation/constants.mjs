/**
 * Constants, language maps, SSRF blocklist, and normalization primitives
 * for the agy-Sag multi-engine translator service.
 */
import { MAX_TRANSLATE_RESPONSE_BYTES } from '../shared/protocol.mjs';

export const TRANSLATOR_ENGINES = Object.freeze(['mt', 'openai', 'anthropic', 'gemini', 'ollama']);
export const PROXY_MODES = Object.freeze(['auto', 'off', 'custom']);
export const STYLE_PRESETS = Object.freeze(['technical', 'concise']);
export const MAX_TRANSLATE_TEXT_CHARS = 48000;
export const MAX_LLM_CHUNK_CHARS = 4500;
export const MAX_MT_CHUNK_CHARS = 1800;
export const MAX_BATCH_TITLES = 20;
export const MAX_CUSTOM_PROMPT_CHARS = 600;
export const MAX_CACHE_ENTRIES = 600;
export const MAX_CACHE_BYTES = 800 * 1024;
export const CACHE_FLUSH_DEBOUNCE_MS = 2000;
export const MAX_CONCURRENT_REQUESTS = 3;
export const MAX_WAIT_QUEUE_SIZE = 32;
export const MAX_RESPONSE_BYTES = MAX_TRANSLATE_RESPONSE_BYTES;
export const DEFAULT_TIMEOUT_MS = 25000;
export const MT_COOLDOWN_MS = 120000;
export const SSE_THROTTLE_MS = 60;
export const MAC_PROXY_CACHE_TTL_MS = 60000;
export const REASONING_MODEL_RE =
  /deepseek[-_]?r1|reasoner|qwen.*(?:qwq|thinking)|glm[-_]?z1|gemini-(?:2\.5|3|4)|^o[134](?:-|$)/i;

export const DEFAULT_PROVIDERS = Object.freeze({
  mt: Object.freeze({ endpoint: '' }),
  openai: Object.freeze({ baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: '' }),
  anthropic: Object.freeze({ baseUrl: 'https://api.anthropic.com/v1', model: 'claude-3-5-haiku-latest', apiKey: '' }),
  gemini: Object.freeze({ baseUrl: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash', apiKey: '' }),
  ollama: Object.freeze({ baseUrl: 'http://127.0.0.1:11434', model: 'qwen2.5:7b', apiKey: '' }),
});

export const LANG_NAME_MAP = Object.freeze({
  'zh-CN': 'Simplified Chinese',
  'zh-TW': 'Traditional Chinese',
  ja: 'Japanese',
  ko: 'Korean',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  ru: 'Russian',
  'pt-BR': 'Brazilian Portuguese',
  en: 'English',
});

export const LANG_TONE_GUIDE = Object.freeze({
  'zh-CN': 'Use natural, idiomatic first-person Simplified Chinese engineering notes (e.g., "我先检查…", "这里需要注意…"); avoid stiff word-for-word translationese.',
  'zh-TW': 'Use natural, idiomatic first-person Traditional Chinese (Taiwan technical terminology) engineering notes; avoid stiff translationese.',
  ja: 'Use natural first-person Japanese engineering notes with clear, idiomatic developer phrasing.',
  ko: 'Use natural first-person Korean engineering notes with idiomatic developer phrasing.',
  es: 'Use natural first-person Spanish engineering notes with clear technical phrasing.',
  fr: 'Use natural first-person French engineering notes with clear technical phrasing.',
  de: 'Use natural first-person German engineering notes with crisp technical phrasing.',
  ru: 'Use natural first-person Russian engineering notes with accurate technical phrasing.',
  'pt-BR': 'Use natural first-person Brazilian Portuguese engineering notes with clear technical phrasing.',
  en: 'Use crisp, natural first-person English engineering notes.',
});

export const MT_LANG_CODE_MAP = Object.freeze({
  'zh-CN': 'zh-CN',
  'zh-TW': 'zh-TW',
  ja: 'ja',
  ko: 'ko',
  es: 'es',
  fr: 'fr',
  de: 'de',
  ru: 'ru',
  'pt-BR': 'pt',
  en: 'en',
});

export const BING_LANG_CODE_MAP = Object.freeze({
  'zh-CN': 'zh-Hans',
  'zh-TW': 'zh-Hant',
  ja: 'ja',
  ko: 'ko',
  es: 'es',
  fr: 'fr',
  de: 'de',
  ru: 'ru',
  'pt-BR': 'pt',
  en: 'en',
});

export const BLOCKED_METADATA_HOSTS = new Set([
  '169.254.169.254',
  '169.254.170.2',
  '100.100.100.200',
  'metadata.google.internal',
  'metadata',
  'fd00:ec2::254',
  '0.0.0.0',
  '::',
]);

export function getEnvCI(env, key) {
  if (!env || typeof env !== 'object') return '';
  if (typeof env[key] === 'string' && env[key].trim()) return env[key].trim();
  const target = key.toLowerCase();
  for (const k of Object.keys(env)) {
    if (k.toLowerCase() === target && typeof env[k] === 'string' && env[k].trim()) {
      return env[k].trim();
    }
  }
  return '';
}

export function cleanStr(v, maxLen = 512) {
  return typeof v === 'string' ? v.trim().slice(0, maxLen) : '';
}
