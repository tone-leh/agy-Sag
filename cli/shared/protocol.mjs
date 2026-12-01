/**
 * Shared protocol validation, size limits, prototype-pollution guards,
 * loopback checks, and safe inline JSON serialization.
 */

export const MAX_BRIDGE_PAYLOAD_BYTES = 64 * 1024;
export const MAX_NOV_SNAPSHOT_BYTES = 64 * 1024;
export const MAX_NOV_TEMPLATES_BYTES = 256 * 1024;
export const MAX_QUOTA_RESPONSE_BYTES = 256 * 1024;
export const MAX_TRANSLATE_RESPONSE_BYTES = 1024 * 1024;
export const MAX_CDP_HTTP_BYTES = 4 * 1024 * 1024;

export const FORBIDDEN_KEY_LIST = Object.freeze(['__proto__', 'constructor', 'prototype']);

export const FORBIDDEN_KEYS = Object.freeze({
  has(key) {
    return key === '__proto__' || key === 'constructor' || key === 'prototype';
  },
});

export function isPlainObject(val) {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const proto = Object.getPrototypeOf(val);
  return proto === Object.prototype || proto === null;
}

export function assertNoForbiddenKeysDeep(value, pathLabel = 'payload', depth = 0) {
  if (depth > 8) throw new Error(`${pathLabel} nesting depth exceeds safe limit`);
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      assertNoForbiddenKeysDeep(value[i], `${pathLabel}[${i}]`, depth + 1);
    }
    return;
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Rejected forbidden key "${key}" in ${pathLabel}`);
    }
    assertNoForbiddenKeysDeep(value[key], `${pathLabel}.${key}`, depth + 1);
  }
}

export function hasForbiddenTopLevelKeys(obj) {
  return Boolean(obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).some((k) => FORBIDDEN_KEYS.has(k)));
}

export function isLoopbackHostname(rawHostname) {
  const host = String(rawHostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return false;
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return true;
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^0{0,4}:0{0,4}:0{0,4}:0{0,4}:0{0,4}:0{0,4}:0{0,4}:0{0,3}1$/.test(host)) return true;
  if (/^::ffff:127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^::ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}$/.test(host)) return true;
  return false;
}

export function isLoopbackHostAddress(rawAddr) {
  const s = String(rawAddr || '').trim();
  if (!s) return false;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `http://${s}`);
    return isLoopbackHostname(u.hostname);
  } catch {
    return false;
  }
}

export function isLoopbackWsUrl(wsUrl, expectedPort = null, { allowTls = false, allowAny127 = false } = {}) {
  if (typeof wsUrl !== 'string' || !wsUrl.trim()) return false;
  try {
    const parsed = new URL(wsUrl.trim());
    if (parsed.protocol !== 'ws:' && !(allowTls && parsed.protocol === 'wss:')) return false;
    if (parsed.username || parsed.password) return false;
    const normHost = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    const isStrictHost = normHost === '127.0.0.1' || normHost === 'localhost' || normHost === '::1';
    if (allowAny127 ? !isLoopbackHostname(parsed.hostname) : !isStrictHost) return false;

    const defaultPort = parsed.protocol === 'wss:' ? 443 : 80;
    let effectivePort = defaultPort;
    if (parsed.port !== '') {
      const portNum = Number(parsed.port);
      if (!Number.isInteger(portNum) || portNum <= 0 || portNum > 65535) return false;
      effectivePort = portNum;
    }

    const hasExpectedPort = Number.isInteger(expectedPort) && expectedPort > 0;
    if (hasExpectedPort && effectivePort !== expectedPort) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function serializeInlineJson(value) {
  return (JSON.stringify(value) ?? 'null')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
    .replace(/</g, '\\u003c');
}

export function serializeCdpJsonArg(value) {
  return (JSON.stringify(value) ?? 'null').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}
