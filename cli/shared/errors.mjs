/**
 * Domain-structured error classes for agy-Sag CLI and sidecar modules.
 * Errors retain internal diagnostics while offering sanitized public messages
 * that never leak local filesystem paths, credentials, or upstream bodies.
 */

export class SagDomainError extends Error {
  constructor(message, { code = 'ERR_SAG_INTERNAL', httpStatus = null, expose = false, cause = null } = {}) {
    super(String(message || 'Internal error'), cause !== undefined && cause !== null ? { cause } : undefined);
    this.name = new.target.name;
    this.code = String(code || 'ERR_SAG_INTERNAL');
    this.httpStatus = Number.isInteger(httpStatus) ? httpStatus : null;
    this.expose = Boolean(expose);
  }

  toPublicMessage(fallback = 'Operation failed') {
    return this.expose ? this.message : fallback;
  }
}

export class SecurityViolationError extends SagDomainError {
  constructor(message, opts = {}) {
    super(message, { code: 'ERR_SAG_SECURITY', expose: false, ...opts });
  }
}

export class BoundedIoError extends SagDomainError {
  constructor(message, opts = {}) {
    super(message, { code: 'ERR_SAG_BOUNDED_IO', expose: false, ...opts });
  }
}

export class LockConflictError extends SagDomainError {
  constructor(message, opts = {}) {
    super(message, { code: 'ERR_SAG_LOCK_CONFLICT', expose: true, ...opts });
  }
}

export class ProtocolError extends SagDomainError {
  constructor(message, opts = {}) {
    super(message, { code: 'ERR_SAG_PROTOCOL', expose: false, ...opts });
  }
}

export class ValidationError extends SagDomainError {
  constructor(message, opts = {}) {
    super(message, { code: 'ERR_SAG_VALIDATION', expose: true, ...opts });
  }
}

const KEY_WORDS = [
  'authorization',
  'csrf_token',
  'csrf-token',
  'csrftoken',
  'password',
  'api_key',
  'api-key',
  'apikey',
  'secret',
  'passwd',
  'cookie',
  'token',
  'auth',
  'csrf',
];

function parseHexAt(s, start, len) {
  if (start + len > s.length) return -1;
  let val = 0;
  for (let i = 0; i < len; i += 1) {
    const c = s.charCodeAt(start + i);
    let d = -1;
    if (c >= 48 && c <= 57) d = c - 48;
    else if (c >= 65 && c <= 70) d = c - 55;
    else if (c >= 97 && c <= 102) d = c - 87;
    else return -1;
    val = (val << 4) | d;
  }
  return val;
}

function isValidEscapeRun(run, quoteStack) {
  if (!quoteStack || quoteStack.length === 0) return run === 1;
  const topD = Math.min(16, quoteStack[quoteStack.length - 1].d);
  return run === 1 << topD || run === 1 << (topD + 1);
}

function readEncodedUnitAt(s, pos, quoteStack) {
  const n = s.length;
  if (pos >= n) return null;
  if (s[pos] !== '\\') {
    return { code: s.charCodeAt(pos), next: pos + 1 };
  }
  let run = 0;
  while (pos + run < n && s[pos + run] === '\\') run += 1;
  if (!isValidEscapeRun(run, quoteStack) || pos + run >= n) return null;
  const esc = s[pos + run];
  if (esc === 'u') {
    if (s[pos + run + 1] === '{') {
      let p = pos + run + 2;
      while (p < n && s[p] === '0') p += 1;
      let endBrace = p;
      while (endBrace < n && endBrace - p <= 6 && s[endBrace] !== '}') endBrace += 1;
      if (endBrace < n && s[endBrace] === '}') {
        const hexLen = endBrace - p;
        if (hexLen === 0 && p === pos + run + 2) return null;
        const cp = hexLen === 0 ? 0 : parseHexAt(s, p, hexLen);
        if (cp >= 0 && cp <= 0x10ffff) return { code: cp, next: endBrace + 1 };
      }
      return null;
    }
    const cp = parseHexAt(s, pos + run + 1, 4);
    if (cp >= 0) return { code: cp, next: pos + run + 5 };
    return null;
  }
  if (esc === 'x') {
    const cp = parseHexAt(s, pos + run + 1, 2);
    if (cp >= 0) return { code: cp, next: pos + run + 3 };
  }
  return null;
}

function decodeAsciiFoldedWord(s, idx, maxLen, quoteStack) {
  const firstCh = s[idx];
  if (!firstCh) return null;
  if (firstCh === '\\' && idx > 0 && s[idx - 1] === '\\') return null;
  const firstUnit = readEncodedUnitAt(s, idx, quoteStack);
  if (!firstUnit) return null;
  const firstFold = firstUnit.code >= 65 && firstUnit.code <= 90 ? firstUnit.code + 32 : firstUnit.code;
  const codes = [firstFold];
  const ends = [firstUnit.next];
  let cur = firstUnit.next;
  while (codes.length < maxLen && cur < s.length) {
    const u = readEncodedUnitAt(s, cur, quoteStack);
    if (!u) break;
    codes.push(u.code >= 65 && u.code <= 90 ? u.code + 32 : u.code);
    ends.push(u.next);
    cur = u.next;
  }
  return { codes, ends };
}

function matchCredKeyAt(s, idx, quoteStack) {
  const sc = s[idx];
  if (!sc) return 0;
  if (sc !== '\\') {
    const ch = s.charCodeAt(idx) | 0x20;
    // Fast reject on first lowercase char (`a`, `c`, `p`, `s`, `t`)
    if (ch !== 97 && ch !== 99 && ch !== 112 && ch !== 115 && ch !== 116) return 0;
  } else if (idx > 0 && s[idx - 1] === '\\') {
    return 0;
  }
  const decoded = decodeAsciiFoldedWord(s, idx, 13, quoteStack);
  if (!decoded) return 0;
  const { codes, ends } = decoded;
  const c0 = codes[0];
  if (c0 !== 97 && c0 !== 99 && c0 !== 112 && c0 !== 115 && c0 !== 116) return 0;
  for (let w = 0; w < KEY_WORDS.length; w += 1) {
    const kw = KEY_WORDS[w];
    if (codes.length < kw.length) continue;
    let ok = true;
    for (let j = 0; j < kw.length; j += 1) {
      if (codes[j] !== kw.charCodeAt(j)) {
        ok = false;
        break;
      }
    }
    if (ok) return ends[kw.length - 1] - idx;
  }
  return 0;
}

function matchBearerAt(s, idx, quoteStack) {
  const sc = s[idx];
  if (!sc) return 0;
  if (sc !== '\\' && (s.charCodeAt(idx) | 0x20) !== 98) return 0;
  if (idx > 0 && /[A-Za-z0-9_]/.test(s[idx - 1])) return 0;
  const decoded = decodeAsciiFoldedWord(s, idx, 6, quoteStack);
  if (!decoded || decoded.codes.length < 6) return 0;
  const kw = 'bearer';
  for (let j = 0; j < 6; j += 1) {
    if (decoded.codes[j] !== kw.charCodeAt(j)) return 0;
  }
  return decoded.ends[5] - idx;
}

function trailingOneBits(n) {
  let d = 0;
  while (d < 16 && ((n >> d) & 1) === 1) d += 1;
  return d;
}

function advanceDoubleQuoteStack(quoteStack, bsRun, openQuoteEndPos = -1) {
  for (let k = quoteStack.length - 1; k >= 0; k -= 1) {
    const f = quoteStack[k];
    if ((bsRun & f.closeMask) === f.closeRem) {
      quoteStack.length = k;
      return;
    }
  }
  if (quoteStack.length < 24) {
    const d = trailingOneBits(bsRun);
    quoteStack.push({
      d,
      closeMask: (1 << (d + 1)) - 1,
      closeRem: (1 << d) - 1,
      openQuoteEndPos,
      bracketDepth: 0,
      bracketMemo: null,
      pathNoClose: null,
    });
  }
}

function findMatchingOuterDoubleQuote(quoteStack, bsRun) {
  for (let k = quoteStack.length - 1; k >= 0; k -= 1) {
    const f = quoteStack[k];
    if ((bsRun & f.closeMask) === f.closeRem) return k;
  }
  return -1;
}

function isAnyWs(ch) {
  return (
    ch === ' ' ||
    ch === '\t' ||
    ch === '\r' ||
    ch === '\n' ||
    ch === '\f' ||
    ch === '\v' ||
    (ch.charCodeAt(0) >= 128 && /\s/.test(ch))
  );
}

function skipSerializedWhitespace(s, pos, quoteStack) {
  const n = s.length;
  const wrapD = quoteStack.length > 0 ? Math.min(16, quoteStack[quoteStack.length - 1].d) : -1;
  const wsBsCount = wrapD >= 0 ? 1 << wrapD : -1;
  let cur = pos;
  while (cur < n) {
    if (isAnyWs(s[cur])) {
      cur += 1;
      continue;
    }
    if (s[cur] === '\\') {
      let run = 0;
      while (cur + run < n && s[cur + run] === '\\') run += 1;
      if (cur + run < n) {
        const esc = s[cur + run];
        if (wsBsCount > 0 && run === wsBsCount && (esc === 't' || esc === 'n' || esc === 'r' || esc === 'f' || esc === 'v')) {
          cur += run + 1;
          continue;
        }
        if ((esc === 'u' || esc === 'x') && isValidEscapeRun(run, quoteStack)) {
          const unit = readEncodedUnitAt(s, cur, quoteStack);
          if (unit && unit.code >= 0 && unit.code <= 0x10ffff && isAnyWs(String.fromCodePoint(unit.code))) {
            cur = unit.next;
            continue;
          }
        }
      }
    }
    break;
  }
  return cur;
}

function stepBracketQuoteState(curState, qChar, run, quoteStack) {
  if (!curState) {
    const ownD = trailingOneBits(run);
    const wrapD =
      qChar === "'" && quoteStack.length > 0
        ? Math.min(16, quoteStack[quoteStack.length - 1].d + 1)
        : 0;
    const totalBits = Math.min(20, ownD + wrapD + 1);
    return {
      q: qChar,
      mask: (1 << totalBits) - 1,
      rem: ownD === 0 ? 0 : ((1 << ownD) - 1) << wrapD,
    };
  }
  if (curState.q === qChar && (run & curState.mask) === curState.rem) {
    return null;
  }
  return curState;
}

function getOrComputeBracketCloseMap(s, startPos, quoteStack, topMemoRef) {
  const owner = quoteStack.length > 0 ? quoteStack[quoteStack.length - 1] : topMemoRef;
  if (owner.bracketMemo && startPos >= owner.bracketMemo.startPos) {
    return owner.bracketMemo.map;
  }
  const map = new Map();
  const stack = [];
  let inQuote = null;
  let k = startPos;
  while (k < s.length) {
    const ch = s[k];
    if (ch === '\\') {
      let run = 0;
      while (k + run < s.length && s[k + run] === '\\') run += 1;
      const after = s[k + run];
      if (after === '"') {
        if (findMatchingOuterDoubleQuote(quoteStack, run) >= 0) break;
        if (stack.length > 0 || inQuote) {
          inQuote = stepBracketQuoteState(inQuote, '"', run, quoteStack);
        }
        k += run + 1;
        continue;
      }
      if (after === "'") {
        if (stack.length > 0 || inQuote) {
          inQuote = stepBracketQuoteState(inQuote, "'", run, quoteStack);
        }
        k += run + 1;
        continue;
      }
      k += run;
      continue;
    }
    if (ch === '"' && findMatchingOuterDoubleQuote(quoteStack, 0) >= 0) break;
    if (inQuote) {
      if (ch === '"' || ch === "'") {
        inQuote = stepBracketQuoteState(inQuote, ch, 0, quoteStack);
      }
      k += 1;
      continue;
    }
    if (ch === '[' ) {
      stack.push(k);
      k += 1;
      continue;
    }
    if (ch === ']') {
      if (stack.length > 0) {
        map.set(stack.pop(), k);
      }
      k += 1;
      continue;
    }
    if ((ch === "'" || ch === '"') && stack.length > 0) {
      inQuote = stepBracketQuoteState(null, ch, 0, quoteStack);
      k += 1;
      continue;
    }
    k += 1;
  }
  owner.bracketMemo = { startPos, map };
  return map;
}

function tryRedactSerializedJsonContainer(s, vStart, quoteStack) {
  const n = s.length;
  if (s[vStart] !== '[' && s[vStart] !== '{') return null;
  const wrapDepth = quoteStack.length === 0 ? 0 : quoteStack[quoteStack.length - 1].d + 1;
  const elemBs = (1 << wrapDepth) - 1;
  const elemMask = (1 << (wrapDepth + 1)) - 1;
  const elemQuoteOpen = `${'\\'.repeat(elemBs)}"`;

  const allowSingleQuote = s[vStart] === '{';

  const parseSerializedJsonString = (pos) => {
    let bs = 0;
    while (pos + bs < n && s[pos + bs] === '\\') bs += 1;
    if (pos + bs >= n) return null;
    const q = s[pos + bs];
    let ownD;
    let wrapD;
    if (q === '"') {
      if (bs !== elemBs || findMatchingOuterDoubleQuote(quoteStack, bs) >= 0) return null;
      ownD = wrapDepth;
      wrapD = 0;
    } else if (allowSingleQuote && q === "'") {
      wrapD = wrapDepth;
      const escBs = 1 << wrapD;
      if (bs === 0) ownD = 0;
      else if (bs === escBs) ownD = 1;
      else return null;
    } else {
      return null;
    }
    const openQuote = s.slice(pos, pos + bs + 1);
    const totalBits = Math.min(20, ownD + wrapD + 1);
    const closeMask = (1 << totalBits) - 1;
    const closeRem = ownD === 0 ? 0 : ((1 << ownD) - 1) << wrapD;
    let j = pos + bs + 1;
    while (j < n) {
      const vc = s[j];
      if (q === '"' && (vc === '\r' || vc === '\n')) return null;
      if (vc === '\\') {
        let cRun = 0;
        while (j + cRun < n && s[j + cRun] === '\\') cRun += 1;
        const afterSlash = s[j + cRun];
        if (afterSlash === q) {
          if ((cRun & closeMask) === closeRem) {
            return { nextPos: j + cRun + 1, raw: s.slice(pos, j + cRun + 1), quote: openQuote };
          }
          if (q === '"' && findMatchingOuterDoubleQuote(quoteStack, cRun) >= 0) return null;
        } else if (q === "'" && afterSlash === '"' && findMatchingOuterDoubleQuote(quoteStack, cRun) >= 0) {
          return null;
        }
        j += cRun + (j + cRun < n ? 1 : 0);
        continue;
      }
      if (vc === q) {
        if ((0 & closeMask) === closeRem) {
          return { nextPos: j + 1, raw: s.slice(pos, j + 1), quote: openQuote };
        }
        if (q === '"' && findMatchingOuterDoubleQuote(quoteStack, 0) >= 0) return null;
      } else if (q === "'" && vc === '"' && findMatchingOuterDoubleQuote(quoteStack, 0) >= 0) {
        return null;
      }
      j += 1;
    }
    return null;
  };

  // Iterative stack-based parser handles arbitrary JSON and single-quoted object nesting depths in strict O(N) time
  const parts = [];
  const frames = [];
  let cur = vStart;

  const pushScalarOrContainer = (pos) => {
    const ch = s[pos];
    const topQuoteHint = frames.length > 0 ? frames[frames.length - 1].quoteHint : null;
    if (ch === '[') {
      parts.push('[');
      const ws = skipSerializedWhitespace(s, pos + 1, quoteStack);
      parts.push(s.slice(pos + 1, ws));
      frames.push({ kind: 'arr', expect: 'valOrEnd', quoteHint: topQuoteHint });
      return ws;
    }
    if (ch === '{') {
      parts.push('{');
      const ws = skipSerializedWhitespace(s, pos + 1, quoteStack);
      parts.push(s.slice(pos + 1, ws));
      frames.push({ kind: 'obj', expect: 'keyOrEnd', quoteHint: topQuoteHint });
      return ws;
    }
    const strRes = parseSerializedJsonString(pos);
    if (strRes) {
      parts.push(strRes.quote, '[REDACTED]', strRes.quote);
      if (frames.length > 0) frames[frames.length - 1].expect = 'comma';
      return strRes.nextPos;
    }
    for (const kw of ['null', 'true', 'false']) {
      if (s.startsWith(kw, pos)) {
        const after = s[pos + kw.length];
        if (!after || !/[A-Za-z0-9_]/.test(after)) {
          parts.push(kw);
          if (frames.length > 0) frames[frames.length - 1].expect = 'comma';
          return pos + kw.length;
        }
      }
    }
    if (/^-?[0-9]/.test(s.slice(pos, pos + 2))) {
      let numEnd = pos + 1;
      while (numEnd < n && /[0-9.eE+-]/.test(s[numEnd])) numEnd += 1;
      const numQ = topQuoteHint || elemQuoteOpen;
      parts.push(numQ, '[REDACTED]', numQ);
      if (frames.length > 0) frames[frames.length - 1].expect = 'comma';
      return numEnd;
    }
    return -1;
  };

  cur = pushScalarOrContainer(vStart);
  if (cur < 0) return null;

  while (frames.length > 0 && cur < n) {
    const ws = skipSerializedWhitespace(s, cur, quoteStack);
    if (ws > cur) {
      parts.push(s.slice(cur, ws));
      cur = ws;
    }
    if (cur >= n) return null;
    const top = frames[frames.length - 1];
    if (top.expect === 'valOrEnd' || top.expect === 'keyOrEnd') {
      if ((top.kind === 'arr' && s[cur] === ']') || (top.kind === 'obj' && s[cur] === '}')) {
        parts.push(s[cur]);
        cur += 1;
        frames.pop();
        if (frames.length > 0) frames[frames.length - 1].expect = 'comma';
        continue;
      }
      top.expect = top.kind === 'arr' ? 'val' : 'key';
    }
    if (top.expect === 'comma') {
      if ((top.kind === 'arr' && s[cur] === ']') || (top.kind === 'obj' && s[cur] === '}')) {
        parts.push(s[cur]);
        cur += 1;
        frames.pop();
        if (frames.length > 0) frames[frames.length - 1].expect = 'comma';
        continue;
      }
      if (s[cur] !== ',') return null;
      parts.push(',');
      const wsAfter = skipSerializedWhitespace(s, cur + 1, quoteStack);
      parts.push(s.slice(cur + 1, wsAfter));
      cur = wsAfter;
      top.expect = top.kind === 'arr' ? 'val' : 'key';
      continue;
    }
    if (top.expect === 'key') {
      const keyStr = parseSerializedJsonString(cur);
      if (!keyStr) return null;
      top.quoteHint = keyStr.quote;
      parts.push(keyStr.raw);
      cur = keyStr.nextPos;
      top.expect = 'colon';
      continue;
    }
    if (top.expect === 'colon') {
      if (s[cur] !== ':') return null;
      parts.push(':');
      const wsAfter = skipSerializedWhitespace(s, cur + 1, quoteStack);
      parts.push(s.slice(cur + 1, wsAfter));
      cur = wsAfter;
      top.expect = 'val';
      continue;
    }
    if (top.expect === 'val') {
      const nextPos = pushScalarOrContainer(cur);
      if (nextPos < 0) return null;
      cur = nextPos;
      continue;
    }
    return null;
  }

  if (frames.length !== 0) return null;
  return { endIdx: cur, replacement: parts.join('') };
}

function scanUnquotedSecretEnd(s, vStart, quoteStack, outerBracketDepth, topMemoRef) {
  const n = s.length;
  const startsRedacted = s.startsWith('[REDACTED]', vStart);
  let j = startsRedacted ? vStart + '[REDACTED]'.length : vStart;

  // Use the exact same O(N) memoized bracket scanner when value opens with `[`
  if (s[vStart] === '[') {
    const closeMap = getOrComputeBracketCloseMap(s, vStart, quoteStack, topMemoRef);
    const matchedCloseIdx = closeMap.get(vStart);
    if (matchedCloseIdx !== undefined) {
      j = matchedCloseIdx + 1;
    }
  }

  const braceMode = s[vStart] === '{';
  let innerBracketDepth = 0;
  let innerBraceDepth = 0;
  let inInnerQuote = null;
  const inUnclosedContainer = () => innerBracketDepth > 0 || innerBraceDepth > 0;

  while (j < n) {
    const vc = s[j];
    const inContainer = inUnclosedContainer();
    if (vc === '\\') {
      let run = 0;
      while (j + run < n && s[j + run] === '\\') run += 1;
      if (j + run >= n) {
        j += run;
        break;
      }
      const afterSlash = s[j + run];
      if (afterSlash === '"') {
        const matchIdx = findMatchingOuterDoubleQuote(quoteStack, run);
        if (matchIdx >= 0) {
          j += run - quoteStack[matchIdx].closeRem;
          break;
        }
        if (inContainer) {
          inInnerQuote = stepBracketQuoteState(inInnerQuote, '"', run, quoteStack);
        }
        j += run + 1;
        continue;
      }
      if (inContainer && inInnerQuote) {
        if (afterSlash === "'") {
          inInnerQuote = stepBracketQuoteState(inInnerQuote, "'", run, quoteStack);
          j += run + 1;
        } else {
          j += run;
        }
        continue;
      }
      const topQuote = quoteStack.length > 0 ? quoteStack[quoteStack.length - 1] : null;
      if (topQuote) {
        const wsBs = 1 << Math.min(16, topQuote.d);
        const litBs = wsBs * 2;
        if (run >= wsBs && (run - wsBs) % litBs === 0) {
          const wsEnd = skipSerializedWhitespace(s, j + (run - wsBs), quoteStack);
          if (wsEnd > j + (run - wsBs)) {
            if (inContainer) {
              j = wsEnd;
              continue;
            }
            j += run - wsBs;
            break;
          }
        }
      } else {
        const wsEnd = skipSerializedWhitespace(s, j, quoteStack);
        if (wsEnd > j) {
          if (inContainer) {
            j = wsEnd;
            continue;
          }
          break;
        }
      }
      if (afterSlash === "'") {
        if (inContainer || run % 2 === 1) {
          j += run + 1;
          continue;
        }
        j += run;
        break;
      }
      j += run;
      continue;
    }
    if (vc === '"' && findMatchingOuterDoubleQuote(quoteStack, 0) >= 0) {
      break;
    }
    if (inContainer && inInnerQuote) {
      if (vc === '"' || vc === "'") {
        inInnerQuote = stepBracketQuoteState(inInnerQuote, vc, 0, quoteStack);
      }
      j += 1;
      continue;
    }
    if (vc === '[') {
      innerBracketDepth += 1;
      j += 1;
      continue;
    }
    if (vc === ']') {
      if (innerBracketDepth > 0) {
        innerBracketDepth -= 1;
        j += 1;
        continue;
      }
      if (innerBraceDepth === 0 && outerBracketDepth === 0) {
        j += 1;
        continue;
      }
      break;
    }
    if (vc === '{' && (braceMode || innerBracketDepth > 0)) {
      innerBraceDepth += 1;
      j += 1;
      continue;
    }
    if (vc === '}') {
      if (innerBraceDepth > 0) {
        innerBraceDepth -= 1;
        j += 1;
        if (braceMode && innerBraceDepth === 0 && innerBracketDepth === 0) break;
        continue;
      }
      break;
    }
    if (vc === '"') {
      if (inContainer) inInnerQuote = stepBracketQuoteState(null, '"', 0, quoteStack);
      j += 1;
      continue;
    }
    if (inContainer) {
      if (vc === "'") {
        inInnerQuote = stepBracketQuoteState(null, "'", 0, quoteStack);
        j += 1;
        continue;
      }
      if (isAnyWs(vc) || vc === ',' || vc === ';' || vc === ':') {
        j += 1;
        continue;
      }
    }
    if (/[\s,;'"}\]]/.test(vc)) break;
    j += 1;
  }

  return { endIdx: j, startsRedacted };
}

function redactKeyValCredentials(input) {
  const s = String(input || '');
  const n = s.length;
  const chunks = [];
  const quoteStack = [];
  const topMemoRef = { bracketMemo: null };
  let topBracketDepth = 0;
  let lastEmit = 0;
  let i = 0;

  const getBracketDepth = () =>
    quoteStack.length > 0 ? quoteStack[quoteStack.length - 1].bracketDepth : topBracketDepth;
  const adjustBracketDepth = (delta) => {
    if (quoteStack.length > 0) {
      const top = quoteStack[quoteStack.length - 1];
      top.bracketDepth = Math.max(0, top.bracketDepth + delta);
    } else {
      topBracketDepth = Math.max(0, topBracketDepth + delta);
    }
  };

  const scanQuotedCredEnd = (qValStart, bsCount, q) => {
    const openPrefix = s.slice(qValStart, qValStart + bsCount + 1);
    const ownD = trailingOneBits(bsCount);
    const wrapD =
      q === "'" && quoteStack.length > 0 ? Math.min(16, quoteStack[quoteStack.length - 1].d + 1) : 0;
    const totalBits = Math.min(20, ownD + wrapD + 1);
    const effCloseMask = (1 << totalBits) - 1;
    const effCloseRem = ownD === 0 ? 0 : ((1 << ownD) - 1) << wrapD;

    let j = qValStart + bsCount + 1;
    let closedSuffix = '';
    while (j < n) {
      const vc = s[j];
      if (vc === '\\') {
        let run = 0;
        while (j + run < n && s[j + run] === '\\') run += 1;
        const afterSlash = s[j + run];
        if (afterSlash === q) {
          if ((run & effCloseMask) === effCloseRem) {
            closedSuffix = openPrefix;
            j = j + run + 1;
            break;
          }
          if (q === '"' && findMatchingOuterDoubleQuote(quoteStack, run) >= 0) break;
        } else if (q === "'" && afterSlash === '"' && findMatchingOuterDoubleQuote(quoteStack, run) >= 0) {
          break;
        }
        j += run + (j + run < n ? 1 : 0);
        continue;
      }
      if (vc === q) {
        if ((0 & effCloseMask) === effCloseRem) {
          closedSuffix = openPrefix;
          j += 1;
        }
        break;
      }
      if (q === "'" && vc === '"' && findMatchingOuterDoubleQuote(quoteStack, 0) >= 0) {
        break;
      }
      j += 1;
    }
    return { endIdx: j, openPrefix, closedSuffix };
  };

  const redactSpanAt = (spanStart, allowContainer) => {
    if (allowContainer && (s[spanStart] === '[' || s[spanStart] === '{')) {
      const jsonContainerRedacted = tryRedactSerializedJsonContainer(s, spanStart, quoteStack);
      if (jsonContainerRedacted) {
        chunks.push(s.slice(lastEmit, spanStart), jsonContainerRedacted.replacement);
        lastEmit = jsonContainerRedacted.endIdx;
        return jsonContainerRedacted.endIdx;
      }
    }
    let bsCount = 0;
    while (spanStart + bsCount < n && s[spanStart + bsCount] === '\\') bsCount += 1;
    const q = s[spanStart + bsCount];
    const outerCloseIdx = q === '"' ? findMatchingOuterDoubleQuote(quoteStack, bsCount) : -1;
    if (outerCloseIdx >= 0 && bsCount === quoteStack[outerCloseIdx].closeRem) {
      // Do not treat an active enclosing JSON closing quote immediately after `key: ` or `Bearer ` as a value start
      return spanStart;
    }
    if ((q === '"' && outerCloseIdx < 0) || q === "'") {
      const { endIdx, openPrefix, closedSuffix } = scanQuotedCredEnd(spanStart, bsCount, q);
      chunks.push(s.slice(lastEmit, spanStart), openPrefix, '[REDACTED]', closedSuffix);
      lastEmit = endIdx;
      return endIdx;
    }
    const { endIdx, startsRedacted } = scanUnquotedSecretEnd(
      s,
      spanStart,
      quoteStack,
      getBracketDepth(),
      topMemoRef
    );
    if (endIdx > spanStart && !(startsRedacted && endIdx === spanStart + '[REDACTED]'.length)) {
      chunks.push(s.slice(lastEmit, spanStart), '[REDACTED]');
      lastEmit = endIdx;
    }
    return endIdx;
  };

  while (i < n) {
    const c = s[i];
    let bsAdvOnMiss = 0;
    if (c === '\\') {
      let run = 0;
      while (i + run < n && s[i + run] === '\\') run += 1;
      if (i + run < n && s[i + run] === '"') {
        advanceDoubleQuoteStack(quoteStack, run);
        i += run + 1;
        continue;
      }
      const nextEscCh = s[i + run];
      if ((nextEscCh === 'u' || nextEscCh === 'x') && isValidEscapeRun(run, quoteStack)) {
        bsAdvOnMiss = run;
      } else {
        i += run;
        continue;
      }
    }
    if (c === '"') {
      advanceDoubleQuoteStack(quoteStack, 0);
      i += 1;
      continue;
    }
    if (c === '[') {
      adjustBracketDepth(1);
      i += 1;
      continue;
    }
    if (c === ']') {
      adjustBracketDepth(-1);
      i += 1;
      continue;
    }

    const bearerLen = matchBearerAt(s, i, quoteStack);
    if (bearerLen > 0) {
      const bStart = skipSerializedWhitespace(s, i + bearerLen, quoteStack);
      if (bStart > i + bearerLen && bStart < n) {
        i = redactSpanAt(bStart, false);
        continue;
      }
    }

    const kwLen = matchCredKeyAt(s, i, quoteStack);
    if (kwLen > 0) {
      let p = skipSerializedWhitespace(s, i + kwLen, quoteStack);
      let keyEndBs = 0;
      while (p + keyEndBs < n && s[p + keyEndBs] === '\\') keyEndBs += 1;
      const keyCloseCh = s[p + keyEndBs];
      const hasClosingKeyQuote = keyCloseCh === '"' || keyCloseCh === "'";
      if (hasClosingKeyQuote) {
        p = p + keyEndBs + 1;
      } else if (keyEndBs > 0) {
        i = p + keyEndBs;
        continue;
      }
      const pSpace = skipSerializedWhitespace(s, p, quoteStack);
      if (pSpace < n && (s[pSpace] === ':' || s[pSpace] === '=')) {
        if (keyCloseCh === '"') {
          advanceDoubleQuoteStack(quoteStack, keyEndBs);
        }
        const vStart = skipSerializedWhitespace(s, pSpace + 1, quoteStack);
        if (vStart >= n) {
          i = n;
          break;
        }
        const vBearerLen = matchBearerAt(s, vStart, quoteStack);
        if (vBearerLen > 0) {
          const vBearerVal = skipSerializedWhitespace(s, vStart + vBearerLen, quoteStack);
          if (vBearerVal > vStart + vBearerLen && vBearerVal < n) {
            i = redactSpanAt(vBearerVal, false);
            continue;
          }
        }
        i = redactSpanAt(vStart, true);
        continue;
      }
      if (hasClosingKeyQuote) {
        if (keyCloseCh === '"') advanceDoubleQuoteStack(quoteStack, keyEndBs);
        i = pSpace;
        continue;
      }
      i = pSpace;
      continue;
    }

    i += bsAdvOnMiss > 0 ? bsAdvOnMiss : 1;
  }

  chunks.push(s.slice(lastEmit));
  return chunks.join('');
}

function redactPathsSafe(input) {
  const s = String(input || '');
  const n = s.length;
  const chunks = [];
  const quoteStack = [];
  const topPathRef = { pathNoClose: null };
  let lastEmit = 0;
  let i = 0;

  const isPathPrefixAt = (pos) => {
    if (pos >= n) return false;
    const ch = s[pos];
    if (ch === '/') return s[pos + 1] !== '/';
    if (((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z')) && s[pos + 1] === ':') {
      return s[pos + 2] === '/' || s[pos + 2] === '\\';
    }
    if (ch === '\\' && s[pos + 1] === '\\') {
      let bs = 2;
      while (pos + bs < n && s[pos + bs] === '\\') bs += 1;
      const hostStart = s[pos + bs];
      return Boolean(hostStart && !/[\s'"\r\n\\]/.test(hostStart));
    }
    return false;
  };

  const isTrailingPathDelimAt = (pos) => {
    if (pos >= n) return true;
    const ch = s[pos];
    if (ch === '"') return findMatchingOuterDoubleQuote(quoteStack, 0) >= 0;
    if (ch === '\\') {
      let nr = 0;
      while (pos + nr < n && s[pos + nr] === '\\') nr += 1;
      if (pos + nr < n && s[pos + nr] === '"') {
        return findMatchingOuterDoubleQuote(quoteStack, nr) >= 0;
      }
      return false;
    }
    return /[\s,;:.)\]}!?]/.test(ch);
  };

  const isHexDigit = (code) =>
    (code >= 48 && code <= 57) || (code >= 65 && code <= 70) || (code >= 97 && code <= 102);

  const skipSerializedWhitespaceReverse = (pos) => {
    const wsBsCount = quoteStack.length > 0 ? 1 << Math.min(16, quoteStack[quoteStack.length - 1].d) : -1;
    let p = pos;
    while (p >= 0) {
      if (isAnyWs(s[p])) {
        p -= 1;
        continue;
      }
      const ch = s[p];
      if (wsBsCount > 0 && (ch === 'n' || ch === 't' || ch === 'r' || ch === 'f' || ch === 'v')) {
        let bs = 0;
        while (p - 1 - bs >= 0 && s[p - 1 - bs] === '\\') bs += 1;
        if (bs === wsBsCount) {
          p = p - 1 - bs;
          continue;
        }
      }
      if (ch === '}' && p >= 4) {
        let hStart = p - 1;
        while (hStart >= 0 && isHexDigit(s.charCodeAt(hStart))) hStart -= 1;
        if (hStart >= 2 && hStart < p - 1 && s[hStart] === '{' && s[hStart - 1] === 'u') {
          let nz = hStart + 1;
          while (nz < p - 1 && s[nz] === '0') nz += 1;
          const hexLen = p - nz;
          if (hexLen <= 6) {
            const cp = parseHexAt(s, nz, hexLen);
            if (cp >= 0 && cp <= 0x10ffff && isAnyWs(String.fromCodePoint(cp))) {
              let bs = 0;
              while (hStart - 2 - bs >= 0 && s[hStart - 2 - bs] === '\\') bs += 1;
              if (isValidEscapeRun(bs, quoteStack)) {
                p = hStart - 2 - bs;
                continue;
              }
            }
          }
        }
      } else if (p >= 5 && s[p - 4] === 'u') {
        const cp = parseHexAt(s, p - 3, 4);
        if (cp >= 0 && cp <= 0x10ffff && isAnyWs(String.fromCodePoint(cp))) {
          let bs = 0;
          while (p - 5 - bs >= 0 && s[p - 5 - bs] === '\\') bs += 1;
          if (isValidEscapeRun(bs, quoteStack)) {
            p = p - 5 - bs;
            continue;
          }
        }
      } else if (p >= 3 && s[p - 2] === 'x') {
        const cp = parseHexAt(s, p - 1, 2);
        if (cp >= 0 && cp <= 0x10ffff && isAnyWs(String.fromCodePoint(cp))) {
          let bs = 0;
          while (p - 3 - bs >= 0 && s[p - 3 - bs] === '\\') bs += 1;
          if (isValidEscapeRun(bs, quoteStack)) {
            p = p - 3 - bs;
            continue;
          }
        }
      }
      break;
    }
    return p;
  };

  const matchesOuterQuoteCloseAt = (pos) => {
    if (pos >= n || quoteStack.length === 0) return false;
    let br = 0;
    while (pos + br < n && s[pos + br] === '\\') br += 1;
    return s[pos + br] === '"' && findMatchingOuterDoubleQuote(quoteStack, br) >= 0;
  };

  const classifyJsonPathContext = (pos) => {
    const p = skipSerializedWhitespaceReverse(pos - 1);
    if (p < 0) return 'json_root_candidate';
    if (quoteStack.length > 0 && p === quoteStack[quoteStack.length - 1].openQuoteEndPos) {
      return 'json_root_candidate';
    }
    const ch = s[p];
    if (ch === '{') return 'json_obj_key_candidate';
    if (ch === '[') return 'json_arr_candidate';
    if (ch === ',') return 'json_comma_candidate';
    if (ch === ':') {
      const pKey = skipSerializedWhitespaceReverse(p - 1);
      if (pKey >= 0 && s[pKey] === '"') return 'json_obj_val';
      return 'prose_after_colon';
    }
    return 'prose';
  };

  const matchesStrictDelimForCtx = (ctx, afterClose) => {
    if (ctx === 'posix' || ctx === 'json_obj_val' || ctx === 'prose') return true;
    if (ctx === 'json_root_candidate' || ctx === 'prose_after_colon') {
      return quoteStack.length === 0 ? afterClose >= n : matchesOuterQuoteCloseAt(afterClose);
    }
    if (ctx === 'json_obj_key_candidate') {
      return afterClose < n && s[afterClose] === ':';
    }
    if (ctx === 'json_arr_candidate') {
      return afterClose < n && (s[afterClose] === ',' || s[afterClose] === ']');
    }
    if (ctx === 'json_comma_candidate') {
      return afterClose < n && (s[afterClose] === ',' || s[afterClose] === ']' || s[afterClose] === ':');
    }
    return true;
  };

  const tryMatchQuotedPath = (openStart, openBs, qChar) => {
    const openPrefix = s.slice(openStart, openStart + openBs + 1);
    const vStart = openStart + openBs + 1;
    if (!isPathPrefixAt(vStart)) return null;
    const ctx = s[vStart] === '/' ? 'posix' : qChar === '"' ? classifyJsonPathContext(openStart) : 'prose';
    const allowTrailingProseBs = ctx !== 'posix' && ctx !== 'json_obj_val';
    const ownD = trailingOneBits(openBs);
    const ownMask = (1 << (ownD + 1)) - 1;
    const ownRem = (1 << ownD) - 1;
    const owner = quoteStack.length > 0 ? quoteStack[quoteStack.length - 1] : topPathRef;
    const noCloseKey = `${qChar}:${ownD}:${ctx}`;
    if (owner.pathNoClose && (owner.pathNoClose.get(noCloseKey) || -1) > vStart) {
      return null;
    }

    let proseCandidate = null;
    let j = vStart;
    while (j < n) {
      const vc = s[j];
      if (vc === '\r' || vc === '\n') {
        if (proseCandidate) return proseCandidate;
        if (!owner.pathNoClose) owner.pathNoClose = new Map();
        owner.pathNoClose.set(noCloseKey, j);
        return null;
      }
      if (vc === '\\') {
        let cRun = 0;
        while (j + cRun < n && s[j + cRun] === '\\') cRun += 1;
        const afterSlash = s[j + cRun];
        if (qChar === "'" && afterSlash === '"') {
          if (findMatchingOuterDoubleQuote(quoteStack, cRun) >= 0) {
            if (proseCandidate) return proseCandidate;
            if (!owner.pathNoClose) owner.pathNoClose = new Map();
            owner.pathNoClose.set(noCloseKey, j);
            return null;
          }
          j += cRun + 1;
          continue;
        }
        if (afterSlash === qChar) {
          if ((cRun & ownMask) === ownRem) {
            const matchedEnd = j + cRun - ownRem;
            const inner = s.slice(vStart, matchedEnd);
            if (inner.startsWith('/') && inner.includes('://')) return null;
            const afterClose = skipSerializedWhitespace(s, j + cRun + 1, quoteStack);
            if (proseCandidate === null || matchesStrictDelimForCtx(ctx, afterClose)) {
              const closePrefix = s.slice(matchedEnd, j + cRun + 1);
              return { endIdx: j + cRun + 1, text: `${openPrefix}<path>${closePrefix}` };
            }
            return proseCandidate;
          }
          if (
            allowTrailingProseBs &&
            (cRun & ownRem) === ownRem &&
            isTrailingPathDelimAt(j + cRun + 1)
          ) {
            const matchedEnd = j + cRun - ownRem;
            const inner = s.slice(vStart, matchedEnd);
            if (!(inner.startsWith('/') && inner.includes('://'))) {
              const closePrefix = s.slice(matchedEnd, j + cRun + 1);
              const cand = { endIdx: j + cRun + 1, text: `${openPrefix}<path>${closePrefix}` };
              if (ctx === 'prose') return cand;
              if (!proseCandidate) proseCandidate = cand;
            }
          }
          if (qChar === '"' && findMatchingOuterDoubleQuote(quoteStack, cRun) >= 0) {
            if (proseCandidate) return proseCandidate;
            if (!owner.pathNoClose) owner.pathNoClose = new Map();
            owner.pathNoClose.set(noCloseKey, j);
            return null;
          }
          j += cRun + 1;
          continue;
        }
        j += cRun;
        continue;
      }
      if (vc === qChar) {
        if (ownD === 0) {
          const inner = s.slice(vStart, j);
          if (inner.startsWith('/') && inner.includes('://')) return null;
          const afterClose = skipSerializedWhitespace(s, j + 1, quoteStack);
          if (proseCandidate === null || matchesStrictDelimForCtx(ctx, afterClose)) {
            return { endIdx: j + 1, text: `${openPrefix}<path>${qChar}` };
          }
          return proseCandidate;
        }
        if (qChar === '"' && findMatchingOuterDoubleQuote(quoteStack, 0) >= 0) {
          if (proseCandidate) return proseCandidate;
          if (!owner.pathNoClose) owner.pathNoClose = new Map();
          owner.pathNoClose.set(noCloseKey, j);
          return null;
        }
      } else if (qChar === "'" && vc === '"' && findMatchingOuterDoubleQuote(quoteStack, 0) >= 0) {
        if (proseCandidate) return proseCandidate;
        if (!owner.pathNoClose) owner.pathNoClose = new Map();
        owner.pathNoClose.set(noCloseKey, j);
        return null;
      }
      j += 1;
    }
    if (proseCandidate) return proseCandidate;
    if (!owner.pathNoClose) owner.pathNoClose = new Map();
    owner.pathNoClose.set(noCloseKey, n);
    return null;
  };

  while (i < n) {
    const c = s[i];
    if (c === '\\') {
      let run = 0;
      while (i + run < n && s[i + run] === '\\') run += 1;
      const after = s[i + run];
      if (after === '"') {
        const matchIdx = findMatchingOuterDoubleQuote(quoteStack, run);
        if (matchIdx >= 0) {
          advanceDoubleQuoteStack(quoteStack, run, i + run);
          i += run + 1;
          continue;
        }
        const matched = tryMatchQuotedPath(i, run, '"');
        if (matched) {
          chunks.push(s.slice(lastEmit, i), matched.text);
          lastEmit = matched.endIdx;
          i = matched.endIdx;
          continue;
        }
        advanceDoubleQuoteStack(quoteStack, run, i + run);
        i += run + 1;
        continue;
      }
      if (after === "'") {
        const matched = tryMatchQuotedPath(i, run, "'");
        if (matched) {
          chunks.push(s.slice(lastEmit, i), matched.text);
          lastEmit = matched.endIdx;
          i = matched.endIdx;
          continue;
        }
        i += run + 1;
        continue;
      }
      i += run;
      continue;
    }

    if (c === '"') {
      const matchIdx = findMatchingOuterDoubleQuote(quoteStack, 0);
      if (matchIdx >= 0) {
        advanceDoubleQuoteStack(quoteStack, 0, i);
        i += 1;
        continue;
      }
      const matched = tryMatchQuotedPath(i, 0, '"');
      if (matched) {
        chunks.push(s.slice(lastEmit, i), matched.text);
        lastEmit = matched.endIdx;
        i = matched.endIdx;
        continue;
      }
      advanceDoubleQuoteStack(quoteStack, 0, i);
      i += 1;
      continue;
    }

    if (c === "'") {
      const matched = tryMatchQuotedPath(i, 0, "'");
      if (matched) {
        chunks.push(s.slice(lastEmit, i), matched.text);
        lastEmit = matched.endIdx;
        i = matched.endIdx;
        continue;
      }
      i += 1;
      continue;
    }

    i += 1;
  }

  chunks.push(s.slice(lastEmit));
  const stage1 = chunks.join('');
  const m = stage1.length;
  const out = [];
  const uQuoteStack = [];
  let uLast = 0;
  let pos = 0;

  const isBoundary = (ch) =>
    ch === ' ' ||
    ch === '\t' ||
    ch === '\r' ||
    ch === '\n' ||
    ch === '\f' ||
    ch === '\v' ||
    ch === ',' ||
    ch === ';' ||
    ch === ':' ||
    ch === "'" ||
    ch === '"' ||
    ch === '\\';
  const isPosixStop = (ch) =>
    isBoundary(ch) || ch === ')' || ch === ']' || ch === '>';
  const scanSegEnd = (start) => {
    let k = start;
    while (k < m && !isBoundary(stage1[k])) k += 1;
    return k;
  };

  while (pos < m) {
    const ch = stage1[pos];

    if (ch === '"') {
      advanceDoubleQuoteStack(uQuoteStack, 0);
      pos += 1;
      continue;
    }

    // 1. Extended Windows path `\\?\...` & UNC path `\\server\share...` (visited strictly once per backslash run: O(N))
    if (ch === '\\') {
      let bs = 1;
      while (pos + bs < m && stage1[pos + bs] === '\\') bs += 1;
      if (pos + bs < m && stage1[pos + bs] === '"') {
        advanceDoubleQuoteStack(uQuoteStack, bs);
        pos += bs + 1;
        continue;
      }
      if (uQuoteStack.length > 0) {
        const minUncBs = 1 << Math.min(16, uQuoteStack[uQuoteStack.length - 1].d + 2);
        if (bs < minUncBs && pos + bs < m) {
          const escCh = stage1[pos + bs];
          if ((escCh === 'u' || escCh === 'x') && isValidEscapeRun(bs, uQuoteStack)) {
            const unit = readEncodedUnitAt(stage1, pos, uQuoteStack);
            if (unit) {
              pos = unit.next;
              continue;
            }
          } else if (
            (escCh === 'n' || escCh === 't' || escCh === 'r' || escCh === 'f' || escCh === 'v') &&
            isValidEscapeRun(bs, uQuoteStack)
          ) {
            pos += bs + 1;
            continue;
          }
        }
      }
      if (bs >= 2) {
        if (stage1[pos + bs] === '?' && stage1[pos + bs + 1] === '\\') {
          let k = pos + bs + 1;
          while (k < m && stage1[k] === '\\') k += 1;
          if (
            k + 1 < m &&
            ((stage1[k] >= 'A' && stage1[k] <= 'Z') || (stage1[k] >= 'a' && stage1[k] <= 'z')) &&
            stage1[k + 1] === ':'
          ) {
            k += 2;
            while (k < m && stage1[k] === '\\') k += 1;
          }
          const firstEnd = scanSegEnd(k);
          if (firstEnd > k) {
            let end = firstEnd;
            while (end < m && stage1[end] === '\\') {
              let sep = end;
              while (sep < m && stage1[sep] === '\\') sep += 1;
              const segEnd = scanSegEnd(sep);
              if (segEnd === sep) break;
              end = segEnd;
            }
            out.push(stage1.slice(uLast, pos), '<path>');
            uLast = end;
            pos = end;
            continue;
          }
        }
        if (pos === 0 || /[\s(:=\[>"']/.test(stage1[pos - 1])) {
          const s1End = scanSegEnd(pos + bs);
          if (s1End > pos + bs) {
            let sep2 = s1End;
            while (sep2 < m && stage1[sep2] === '\\') sep2 += 1;
            if (sep2 > s1End) {
              const s2End = scanSegEnd(sep2);
              if (s2End > sep2) {
                let end = s2End;
                while (end < m && stage1[end] === '\\') {
                  let sep = end;
                  while (sep < m && stage1[sep] === '\\') sep += 1;
                  const segEnd = scanSegEnd(sep);
                  if (segEnd === sep) break;
                  end = segEnd;
                }
                out.push(stage1.slice(uLast, pos), '<path>');
                uLast = end;
                pos = end;
                continue;
              }
            }
          }
        }
      }
      pos += bs;
      continue;
    }

    // 2. Drive paths (`C:\foo\bar` or `C:/foo/bar`)
    if (
      ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z')) &&
      stage1[pos + 1] === ':' &&
      (stage1[pos + 2] === '/' || stage1[pos + 2] === '\\') &&
      (pos === 0 || !/[A-Za-z0-9]/.test(stage1[pos - 1]))
    ) {
      let k = pos + 2;
      if (stage1[k] === '/') {
        const end = scanSegEnd(k);
        if (end > k + 1) {
          out.push(stage1.slice(uLast, pos), '<path>');
          uLast = end;
          pos = end;
          continue;
        }
      } else {
        while (k < m && stage1[k] === '\\') k += 1;
        const firstEnd = scanSegEnd(k);
        if (firstEnd > k) {
          let end = firstEnd;
          while (end < m && stage1[end] === '\\') {
            let sep = end;
            while (sep < m && stage1[sep] === '\\') sep += 1;
            const segEnd = scanSegEnd(sep);
            if (segEnd === sep) break;
            end = segEnd;
          }
          out.push(stage1.slice(uLast, pos), '<path>');
          uLast = end;
          pos = end;
          continue;
        }
      }
    }

    // 3. Unquoted POSIX paths (`/secret`, `/用户/私有/token.json`)
    if (
      ch === '/' &&
      stage1[pos + 1] !== '/' &&
      (pos === 0 || /[\s(:=\[>"']/.test(stage1[pos - 1]))
    ) {
      let end = pos + 1;
      while (end < m && !isPosixStop(stage1[end])) end += 1;
      if (end > pos + 1) {
        out.push(stage1.slice(uLast, pos), '<path>');
        uLast = end;
        pos = end;
        continue;
      }
    }

    pos += 1;
  }

  out.push(stage1.slice(uLast));
  return out.join('');
}

function redactPemBlocks(s) {
  if (!s.includes('-----BEGIN ')) return s;
  const beginRe = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/g;
  const endRe = /-----END [A-Z0-9 ]*PRIVATE KEY-----/g;
  const quoteStack = [];
  let qPos = 0;

  const syncQuotesUpTo = (target) => {
    while (qPos < target) {
      const ch = s[qPos];
      if (ch === '\\') {
        let run = 0;
        while (qPos + run < target && s[qPos + run] === '\\') run += 1;
        if (qPos + run < target && s[qPos + run] === '"') {
          advanceDoubleQuoteStack(quoteStack, run, qPos + run);
          qPos += run + 1;
        } else {
          qPos += run;
        }
      } else if (ch === '"') {
        advanceDoubleQuoteStack(quoteStack, 0, qPos);
        qPos += 1;
      } else {
        qPos += 1;
      }
    }
  };

  const scanPemBoundary = (startPos, limit) => {
    let j = startPos;
    while (j < limit) {
      const ch = s[j];
      if (ch === '\\') {
        let run = 0;
        while (j + run < limit && s[j + run] === '\\') run += 1;
        const after = s[j + run];
        if (after === '"') {
          const mIdx = findMatchingOuterDoubleQuote(quoteStack, run);
          if (mIdx >= 0) return j + run - quoteStack[mIdx].closeRem;
          j += run + 1;
          continue;
        }
        if (after === "'" && quoteStack.length === 0) return j + run;
        j += run;
        continue;
      }
      if (ch === '"') {
        if (quoteStack.length === 0 || findMatchingOuterDoubleQuote(quoteStack, 0) >= 0) return j;
      } else if (ch === "'" && quoteStack.length === 0) {
        return j;
      }
      j += 1;
    }
    return limit;
  };

  const parts = [];
  let lastEmit = 0;
  let noMoreEnd = false;
  let nextEndMatch = null;
  let bMatch;
  while ((bMatch = beginRe.exec(s)) !== null) {
    const bStart = bMatch.index;
    const bEnd = bStart + bMatch[0].length;
    syncQuotesUpTo(bStart);
    let stopPos;
    if (!noMoreEnd) {
      if (!nextEndMatch || nextEndMatch.index < bEnd) {
        endRe.lastIndex = bEnd;
        nextEndMatch = endRe.exec(s);
      }
      if (nextEndMatch) {
        const truncPos = scanPemBoundary(bEnd, nextEndMatch.index);
        stopPos = truncPos < nextEndMatch.index ? truncPos : nextEndMatch.index + nextEndMatch[0].length;
      } else {
        noMoreEnd = true;
        stopPos = scanPemBoundary(bEnd, s.length);
      }
    } else {
      stopPos = scanPemBoundary(bEnd, s.length);
    }
    parts.push(s.slice(lastEmit, bStart), '[REDACTED]');
    lastEmit = stopPos;
    syncQuotesUpTo(stopPos);
    beginRe.lastIndex = stopPos;
  }
  if (lastEmit === 0) return s;
  parts.push(s.slice(lastEmit));
  return parts.join('');
}

function isJwtBodyChar(code) {
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 95 ||
    code === 45
  );
}

function isWordBoundaryChar(code) {
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 95
  );
}

function redactJwtTokens(s) {
  if (!s.includes('eyJ')) return s;
  const n = s.length;
  const parts = [];
  let lastEmit = 0;
  let searchFrom = 0;

  while (searchFrom < n) {
    const pos = s.indexOf('eyJ', searchFrom);
    if (pos < 0) break;
    if (pos > 0 && isWordBoundaryChar(s.charCodeAt(pos - 1))) {
      searchFrom = pos + 3;
      continue;
    }
    let d1 = pos + 3;
    while (d1 < n && isJwtBodyChar(s.charCodeAt(d1))) d1 += 1;
    if (d1 >= n || s.charCodeAt(d1) !== 46 || d1 - pos < 8) {
      searchFrom = d1 + 1;
      continue;
    }
    let d2 = d1 + 1;
    while (d2 < n && isJwtBodyChar(s.charCodeAt(d2))) d2 += 1;
    if (d2 >= n || s.charCodeAt(d2) !== 46 || d2 - (d1 + 1) < 3) {
      searchFrom = d1 + 1;
      continue;
    }
    let d3 = d2 + 1;
    while (d3 < n && isJwtBodyChar(s.charCodeAt(d3))) d3 += 1;
    if (d3 - (d2 + 1) < 8) {
      searchFrom = d1 + 1;
      continue;
    }
    let jwtEnd = d3;
    while (jwtEnd > d2 + 1 + 8 && !isWordBoundaryChar(s.charCodeAt(jwtEnd - 1))) {
      jwtEnd -= 1;
    }
    if (!isWordBoundaryChar(s.charCodeAt(jwtEnd - 1))) {
      searchFrom = d1 + 1;
      continue;
    }
    parts.push(s.slice(lastEmit, pos), '[REDACTED]');
    lastEmit = jwtEnd;
    searchFrom = jwtEnd;
  }

  if (lastEmit === 0) return s;
  parts.push(s.slice(lastEmit));
  return parts.join('');
}

export function sanitizePublicErrorText(rawMessage, fallback = 'Operation failed') {
  const s = String(rawMessage || '').trim();
  if (!s) return fallback;
  // Strip credentials (including arbitrary JSON escaping depths & truncated/dangling-slash values),
  // quoted spaced paths, UNC/extended Windows paths, and single- or multi-segment Unicode/ASCII POSIX paths
  let cleaned = redactJwtTokens(redactPemBlocks(s))
    .replace(/\b(?:sk-proj-|sk-ant-|sk_(?:live|test)_|sk-|gh[pousr]_|github_pat_|glpat-|AIza|AKIA|ASIA|xox[baprs]-|npm_)[A-Za-z0-9_-]{4,}\b/g, '[REDACTED]');

  cleaned = redactKeyValCredentials(cleaned);
  cleaned = redactPathsSafe(cleaned).trim();
  return cleaned || fallback;
}

export function toPublicErrorMessage(err, fallback = 'Operation failed') {
  if (err instanceof SagDomainError) {
    return err.expose ? sanitizePublicErrorText(err.message, fallback) : fallback;
  }
  return fallback;
}
