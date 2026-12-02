/**
 * Localhost Antigravity language-server quota summary fetcher with strict
 * loopback origin enforcement, redirect blocking, and streaming UTF-8 byte cap.
 */
import { BoundedIoError } from '../shared/errors.mjs';
import { disposeResponseBody, readResponseTextBounded } from '../shared/bounded-io.mjs';
import { MAX_QUOTA_RESPONSE_BYTES, isLoopbackHostAddress } from '../shared/protocol.mjs';
import { buildLoopbackEndpointUrl, postLoopbackJsonTextBounded } from '../shared/transport.mjs';

const QUOTA_ENDPOINT_PATH = '/exa.language_server_pb.LanguageServerService/RetrieveUserQuotaSummary';

function pickSafeFallback(redactTokens = [], candidates = ['Group', 'Quota', 'Tier', 'Item', '#']) {
  const tokens = (Array.isArray(redactTokens) ? redactTokens : []).filter((s) => typeof s === 'string' && s);
  for (const cand of candidates) {
    const lowCand = cand.toLowerCase();
    if (!tokens.some((tok) => cand.includes(tok) || lowCand.includes(tok.toLowerCase()))) {
      return cand;
    }
  }
  return '***';
}

function containsRedactedToken(text, redactTokens = []) {
  const str = String(text || '');
  const lowStr = str.toLowerCase();
  for (const secret of redactTokens) {
    if (typeof secret !== 'string' || !secret) continue;
    if (str.includes(secret) || lowStr.includes(secret.toLowerCase())) {
      return true;
    }
  }
  return false;
}

function sanitizeQuotaLabel(rawName, fallback, redactTokens = []) {
  const safeFallback = pickSafeFallback(redactTokens, [fallback, 'Group', 'Quota', 'Tier', 'Item', '#']);
  const cleaned = String(rawName || '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return safeFallback;
  if (containsRedactedToken(cleaned, redactTokens)) {
    return safeFallback;
  }
  if (
    /\b(?:bearer\s+\S+|eyJ[A-Za-z0-9_-]{8,}|(?:sk|gh[pousr]|github_pat_|glpat-|AKIA|ASIA)[-_A-Za-z0-9]{4,}|(?:csrf|token|secret|password|auth)\s*[:=])/i.test(cleaned)
  ) {
    return safeFallback;
  }
  return cleaned.slice(0, 32);
}

function classifyQuotaGroup(rawGroup, idx = 0, redactTokens = []) {
  const safeFallback = pickSafeFallback(redactTokens, [`Group ${idx + 1}`, `Quota ${idx + 1}`, `Tier ${idx + 1}`, 'Group', 'Quota', '#']);
  const rawJoined = `${String(rawGroup?.displayName || rawGroup?.name || rawGroup?.id || '')} ${(Array.isArray(rawGroup?.buckets) ? rawGroup.buckets : []).map((b) => String(b?.bucketId || '')).join(' ')}`;
  const name = sanitizeQuotaLabel(rawGroup?.displayName || rawGroup?.name || rawGroup?.id || '', safeFallback, redactTokens);
  let res;
  if (/argon|wtu/i.test(rawJoined)) {
    const fallbackDisp = pickSafeFallback(redactTokens, ['Gemini (Argon)', safeFallback]);
    const label = sanitizeQuotaLabel(name, fallbackDisp, redactTokens);
    res = { id: 'argon', shortName: 'Argon', displayName: label === safeFallback ? fallbackDisp : label };
  } else if (/claude|anthropic|sonnet|opus|haiku|gpt|openai|3p/i.test(rawJoined)) {
    const fallbackDisp = pickSafeFallback(redactTokens, ['Claude / GPT', safeFallback]);
    const label = sanitizeQuotaLabel(name, fallbackDisp, redactTokens);
    res = { id: 'claude', shortName: 'Claude / GPT', displayName: label === safeFallback ? fallbackDisp : label };
  } else if (/gemini|google/i.test(rawJoined)) {
    const fallbackDisp = pickSafeFallback(redactTokens, ['Gemini', safeFallback]);
    const label = sanitizeQuotaLabel(name, fallbackDisp, redactTokens);
    res = { id: 'gemini', shortName: 'Gemini', displayName: label === safeFallback ? fallbackDisp : label };
  } else {
    res = { id: `group_${idx + 1}`, shortName: name.slice(0, 14), displayName: name };
  }
  // Enforce token & secret scrubbing uniformly on every final returned shortName and displayName
  res.shortName = sanitizeQuotaLabel(res.shortName, safeFallback, redactTokens).slice(0, 14);
  res.displayName = sanitizeQuotaLabel(res.displayName, safeFallback, redactTokens);
  return res;
}

export function normalizeLocalQuotaSummary(raw, nowMs = Date.now(), { redactTokens = [] } = {}) {
  const rawGroups = Array.isArray(raw?.response?.groups)
    ? raw.response.groups
    : Array.isArray(raw?.groups)
      ? raw.groups
      : [];
  const groups = [];
  for (let i = 0; i < rawGroups.length; i += 1) {
    const g = rawGroups[i];
    if (!g || typeof g !== 'object') continue;
    const meta = classifyQuotaGroup(g, i, redactTokens);
    const buckets = Array.isArray(g.buckets) ? g.buckets : [];
    const parseStrictResetIso = (rawVal) => {
      const s = typeof rawVal === 'string' ? rawVal.trim() : '';
      if (!s) return null;
      const isoRe = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|[+-]\d{2}:\d{2}))?$/;
      const m = isoRe.exec(s);
      if (!m) return null;
      const y = Number(m[1]);
      const mo = Number(m[2]);
      const d = Number(m[3]);
      if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
      const h = m[4] !== undefined ? Number(m[4]) : 0;
      const mi = m[5] !== undefined ? Number(m[5]) : 0;
      const se = m[6] !== undefined ? Number(m[6]) : 0;
      if (h > 23 || mi > 59 || se > 59) return null;
      const probe = new Date(Date.UTC(y, mo - 1, d, h, mi, se));
      if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) {
        return null;
      }
      if (m[7] && m[7] !== 'Z') {
        const tzH = Number(m[7].slice(1, 3));
        const tzM = Number(m[7].slice(4, 6));
        if (tzH > 23 || tzM > 59) return null;
      }
      const parsed = Date.parse(s);
      return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
    };
    const normBucket = (b) => {
      if (!b || typeof b !== 'object') return null;
      const rawFrac = b.remainingFraction !== undefined ? b.remainingFraction : b.remaining;
      let remainingPct = null;
      if (typeof rawFrac === 'number') {
        if (Number.isFinite(rawFrac) && rawFrac >= 0 && rawFrac <= 1) {
          remainingPct = Math.round(rawFrac * 100);
        }
      } else if (typeof rawFrac === 'string') {
        const s = rawFrac.trim();
        if (/^(?:0(?:\.\d+)?|1(?:\.0+)?|\.\d+)$/.test(s)) {
          const frac = Number(s);
          if (Number.isFinite(frac) && frac >= 0 && frac <= 1) {
            remainingPct = Math.round(frac * 100);
          }
        }
      }
      const resetAt = parseStrictResetIso(b.resetTime);
      if (remainingPct === null && resetAt === null) return null;
      return {
        remainingPct,
        resetAt,
      };
    };
    let fiveHour = null;
    let weekly = null;
    for (const b of buckets) {
      const bid = String(b?.bucketId || '').toLowerCase();
      const parsed = normBucket(b);
      if (!parsed) continue;
      if (bid.includes('weekly') || bid.includes('7d')) {
        weekly = parsed;
      } else if (bid.includes('5h') || bid.includes('5_hour') || bid.includes('hour') || !fiveHour) {
        if (!fiveHour) fiveHour = parsed;
      } else if (!weekly) {
        weekly = parsed;
      }
    }
    if (fiveHour || weekly) {
      groups.push({
        id: meta.id,
        shortName: meta.shortName,
        displayName: meta.displayName,
        fiveHour,
        weekly,
      });
    }
  }
  return {
    available: groups.length > 0,
    fetchedAt: nowMs,
    groups,
  };
}

export async function fetchLocalQuotaSummary({
  lsAddress = process.env.ANTIGRAVITY_LS_ADDRESS || '',
  csrfToken = process.env.ANTIGRAVITY_CSRF_TOKEN || '',
  fetchFn = null,
  nowFn = () => Date.now(),
  timeoutMs = 3000,
  maxBytes = MAX_QUOTA_RESPONSE_BYTES,
  signal = null,
} = {}) {
  const nowMs = nowFn();
  const addr = String(lsAddress || '').trim();
  const token = String(csrfToken || '').trim();
  if (!addr || !token) {
    return { available: false, reason: 'unavailable', fetchedAt: nowMs, groups: [] };
  }
  if (!isLoopbackHostAddress(addr)) {
    return { available: false, reason: 'non-loopback', fetchedAt: nowMs, groups: [] };
  }
  let url;
  try {
    url = buildLoopbackEndpointUrl(addr, QUOTA_ENDPOINT_PATH, { allowHttps: true });
  } catch {
    return { available: false, reason: 'non-loopback', fetchedAt: nowMs, groups: [] };
  }
  const hasExplicitFetch = fetchFn !== null && fetchFn !== undefined;
  if (hasExplicitFetch && typeof fetchFn !== 'function') {
    return { available: false, reason: 'no-fetch', fetchedAt: nowMs, groups: [] };
  }
  if (signal?.aborted) {
    return { available: false, reason: 'aborted', fetchedAt: nowMs, groups: [] };
  }

  const ac = new AbortController();
  const clampedTimeout = Math.max(500, Math.min(8000, Number(timeoutMs) || 3000));
  const timer = setTimeout(() => ac.abort(new Error('Quota fetch timed out')), clampedTimeout);
  const onExternalAbort = () => {
    ac.abort(signal?.reason instanceof Error ? signal.reason : new BoundedIoError('Quota fetch aborted', { code: 'ERR_SAG_ABORTED' }));
  };
  if (signal && typeof signal.addEventListener === 'function') {
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    let text;
    if (typeof fetchFn === 'function') {
      const res = await new Promise((resolve, reject) => {
        let settled = false;
        const onAbort = () => {
          if (settled) return;
          settled = true;
          reject(new BoundedIoError(signal?.aborted ? 'Quota fetch aborted' : 'Quota fetch timed out', { code: 'ERR_SAG_TIMEOUT' }));
        };
        if (ac.signal.aborted) {
          onAbort();
          return;
        }
        ac.signal.addEventListener('abort', onAbort, { once: true });
        Promise.resolve()
          .then(() => {
            if (settled || ac.signal.aborted || signal?.aborted) {
              onAbort();
              return null;
            }
            return fetchFn(url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-codeium-csrf-token': token,
              },
              body: '{}',
              redirect: 'error',
              signal: ac.signal,
            });
          })
          .then(
            (val) => {
              ac.signal.removeEventListener('abort', onAbort);
              if (settled || ac.signal.aborted || signal?.aborted) {
                if (val) disposeResponseBody(val);
                onAbort();
                return;
              }
              settled = true;
              resolve(val);
            },
            (err) => {
              ac.signal.removeEventListener('abort', onAbort);
              if (settled) return;
              settled = true;
              reject(err);
            }
          );
      });
      if (!res || !res.ok) {
        await disposeResponseBody(res);
        return { available: false, reason: `http-${res?.status || 0}`, fetchedAt: nowMs, groups: [] };
      }
      text = await readResponseTextBounded(res, maxBytes, { signal: ac.signal });
    } else {
      const directRes = await postLoopbackJsonTextBounded(
        url,
        {
          'Content-Type': 'application/json',
          'x-codeium-csrf-token': token,
        },
        '{}',
        { timeoutMs: clampedTimeout, maxBytes, signal: ac.signal }
      );
      if (!directRes || !directRes.ok) {
        return { available: false, reason: `http-${directRes?.status || 0}`, fetchedAt: nowMs, groups: [] };
      }
      text = directRes.text;
    }
    if (!text) {
      return { available: false, reason: 'oversize', fetchedAt: nowMs, groups: [] };
    }
    const parsed = JSON.parse(text);
    return normalizeLocalQuotaSummary(parsed, nowMs, { redactTokens: [token] });
  } catch (err) {
    if (signal?.aborted) {
      return { available: false, reason: 'aborted', fetchedAt: nowMs, groups: [] };
    }
    if (err instanceof BoundedIoError && err.code === 'ERR_SAG_OVERSIZE') {
      return { available: false, reason: 'oversize', fetchedAt: nowMs, groups: [] };
    }
    return { available: false, reason: 'fetch-failed', fetchedAt: nowMs, groups: [] };
  } finally {
    clearTimeout(timer);
    if (signal && typeof signal.removeEventListener === 'function') {
      try { signal.removeEventListener('abort', onExternalAbort); } catch {}
    }
  }
}
