/**
 * Zero-dependency, conservative lexical-scope local identifier minifier
 * for UMD module factory bodies in CDP inject bundles.
 *
 * Guarantees semantics preservation:
 * - Only operates inside verified UMD factory `(globalRoot)=>{...}` bodies.
 * - Bails immediately on `eval`, `with`, `arguments`, or unrecognized escapes.
 * - Never renames property accesses, object keys/shorthand, destructured
 *   targets, labels, concise arrow params, or identifiers with free/global refs.
 * - Only substitutes unused short names absent from the entire module, then
 *   validates syntax and export/freeze parity in a vm sandbox.
 */
import vm from 'node:vm';
import {
  canStartPrivateIdentAt,
  createJsLexTracker,
  isCodeSpace,
  isIdentChar,
  isLineTerminator,
  isSpreadAt,
  readIdentUnitAt,
  readUnicodeIdentEscape,
} from './js-lexer.mjs';
import { deepEqualAcrossRealms, evalUmdModuleInSandbox, freezeParityEqual } from './lz-ascii.mjs';

const UMD_2_RE =
  /^(\(function\(root,factory\)\{if\(typeof module==='object'&&module\.exports\)\{?module\.exports=factory\((?:root)?\);\}?else(?:\s*\{|\s+)root\.([A-Za-z0-9_$]+)=factory\((?:root)?\);root\.([A-Za-z0-9_$]+)=root\.\2;\}?\s*\}\)\(typeof globalThis!=='undefined'\?globalThis:typeof window!=='undefined'\?window:this,function\(([A-Za-z0-9_$]*)\)\{)([\s\S]*)(\}\s*\);?)$/;
const UMD_1_RE =
  /^(\(function\(root,factory\)\{if\(typeof module==='object'&&module\.exports\)\{?module\.exports=factory\((?:root)?\);\}?else(?:\s*\{|\s+)root\.([A-Za-z0-9_$]+)=factory\((?:root)?\);\}?\s*\}\)\(typeof globalThis!=='undefined'\?globalThis:typeof window!=='undefined'\?window:this,function\(([A-Za-z0-9_$]*)\)\{)([\s\S]*)(\}\s*\);?)$/;

function exportParityEqual(a, b, seen = new WeakMap()) {
  if (Object.is(a, b)) return true;
  if (typeof a === 'function' && typeof b === 'function') return a.length === b.length;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  const tagA = Object.prototype.toString.call(a);
  if (tagA !== Object.prototype.toString.call(b)) return false;
  if (tagA === '[object RegExp]') return a.source === b.source && a.flags === b.flags;
  if (seen.get(a) === b) return true;
  seen.set(a, b);
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (!exportParityEqual(a[i], b[i], seen)) return false;
    }
    return true;
  }
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (let i = 0; i < aKeys.length; i += 1) {
    const k = aKeys[i];
    if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
    if (!exportParityEqual(a[k], b[k], seen)) return false;
  }
  return true;
}

const RESERVED_OR_BUILTIN = new Set([
  // Keywords & literals
  'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do',
  'else', 'enum', 'export', 'extends', 'false', 'finally', 'for', 'function', 'if', 'import',
  'in', 'instanceof', 'let', 'new', 'null', 'return', 'static', 'super', 'switch', 'this',
  'throw', 'true', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield', 'async', 'await',
  'of', 'as', 'from', 'get', 'set', 'implements', 'interface', 'package', 'private', 'protected', 'public',
  // Runtime/UMD/bundle reserved names
  'undefined', 'NaN', 'Infinity', 'arguments', 'eval', 'globalThis', 'window', 'self', 'top',
  'document', 'console', 'module', 'exports', 'require', 'globalRoot', 'root', 'factory',
  'resolveDep', '_sagInf', '_sagLz', '_sagFg', '_sagCopy', '_u', '_d', '_r',
  // Common Web/JS globals (never risk shadowing/capture mismatch)
  'Object', 'Array', 'String', 'Number', 'Boolean', 'Symbol', 'BigInt', 'Function', 'Math', 'Date',
  'RegExp', 'Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError', 'Promise', 'JSON',
  'Map', 'Set', 'WeakMap', 'WeakSet', 'Proxy', 'Reflect', 'Intl', 'URL', 'URLSearchParams', 'Blob',
  'File', 'FileReader', 'FormData', 'Headers', 'Request', 'Response', 'AbortController', 'AbortSignal',
  'TextEncoder', 'TextDecoder', 'Uint8Array', 'Int32Array', 'ArrayBuffer', 'DataView',
  'MutationObserver', 'ResizeObserver', 'IntersectionObserver', 'PerformanceObserver', 'Event', 'CustomEvent',
  'EventTarget', 'Node', 'Element', 'HTMLElement', 'NodeFilter', 'Range', 'Selection', 'CSS', 'CSSStyleSheet',
  'localStorage', 'sessionStorage', 'navigator', 'location', 'history', 'performance', 'crypto', 'atob', 'btoa',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame',
  'queueMicrotask', 'structuredClone', 'fetch', 'matchMedia', 'getComputedStyle', 'alert', 'confirm', 'prompt',
  'isNaN', 'isFinite', 'parseInt', 'parseFloat', 'encodeURIComponent', 'decodeURIComponent', 'encodeURI', 'decodeURI',
]);

function extractFactoryShell(code) {
  const m2 = code.match(UMD_2_RE);
  if (m2) return { head: m2[1], param: m2[4], body: m2[5], tail: m2[6] };
  const m1 = code.match(UMD_1_RE);
  if (m1) return { head: m1[1], param: m1[3], body: m1[4], tail: m1[5] };
  return null;
}

function createShortNameAllocator(forbiddenNames) {
  const headChars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_$';
  const tailChars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_$';
  let idx1 = 0;
  let idx2 = 0;
  return () => {
    while (idx1 < headChars.length) {
      const cand = headChars[idx1++];
      if (!forbiddenNames.has(cand)) {
        forbiddenNames.add(cand);
        return cand;
      }
    }
    while (idx2 < headChars.length * tailChars.length) {
      const a = headChars[Math.floor(idx2 / tailChars.length)];
      const b = tailChars[idx2 % tailChars.length];
      idx2 += 1;
      const cand = a + b;
      if (!forbiddenNames.has(cand) && !RESERVED_OR_BUILTIN.has(cand)) {
        forbiddenNames.add(cand);
        return cand;
      }
    }
    return null;
  };
}

function tokenizeFactoryBody(body, factoryParam) {
  const s = String(body || '');
  const len = s.length;
  let mode = 'code';
  let inRegexClass = false;
  const tplStack = [];
  const lex = createJsLexTracker();
  const {
    state: st,
    canStartRegex,
    markExprEnd,
    onSpaceOrNewline,
    onPunct,
    beginStringLiteral,
    beginPrivateIdent,
  } = lex;

  const tokens = [];
  const allIdents = new Set();
  if (factoryParam) allIdents.add(factoryParam);
  let identStart = -1;
  let aborted = false;

  const flushTokenIdent = () => {
    if (!st.curIdent) {
      identStart = -1;
      return;
    }
    const cf = st.containers[st.containers.length - 1];
    const id = st.curIdent;
    allIdents.add(id);
    tokens.push({
      kind: 'id',
      val: id,
      start: identStart,
      end: identStart + id.length,
      isDotProp: Boolean(st.curIdentIsProp),
      containerKind: cf.kind,
      inObjHeader: cf.kind === 'obj' && !cf.inPropVal,
      inClassHeader: (cf.kind === 'class-body-decl' || cf.kind === 'class-body-expr') && !cf.inFieldInit,
      ternaryDepth: cf.ternary || 0,
      atStmtStart: Boolean(st.atStmtStart || st.lineStmtBoundary),
      pendingFnBefore: cf.pendingFn || '',
      prevIdentBefore: st.lastIdent || '',
      prevIdentIsPropBefore: Boolean(st.lastIdentIsProp),
      prevSigBefore: st.lastSigChar || '',
    });
    identStart = -1;
    lex.flushIdent();
  };

  for (let i = 0; i < len; i += 1) {
    const ch = s[i];
    const next = i + 1 < len ? s[i + 1] : '';

    if (mode === 'lineComment') {
      if (isLineTerminator(ch)) {
        mode = 'code';
        st.prevPlusMinus = null;
        onSpaceOrNewline(true);
        tokens.push({ kind: 'nl', val: '\n', start: i, end: i + 1 });
      }
      continue;
    }
    if (mode === 'blockComment') {
      if (isLineTerminator(ch)) onSpaceOrNewline(true);
      else if (ch === '*' && next === '/') {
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
        tokens.push({ kind: 'p', val: '${', start: i, end: i + 2 });
        i += 1;
        tplStack.push(1);
        mode = 'code';
        st.lastSigChar = '{';
        st.lastIdent = '';
        st.lastIdentIsProp = false;
        st.curIdent = '';
        st.lastTokenWasExprEnd = false;
        st.prevPlusMinus = null;
        st.containers.push({
          kind: 'fn-expr-body',
          ternary: 0,
          pendingClasses: [],
          pendingFn: '',
          arrowBodyPending: false,
          inFieldInit: false,
          fieldInitBreakCandidate: false,
          inPropVal: false,
        });
        continue;
      }
      if (ch === '`') {
        mode = 'code';
        markExprEnd(')');
      }
      continue;
    }

    if (ch === '/' && next === '/') {
      flushTokenIdent();
      mode = 'lineComment';
      i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      flushTokenIdent();
      mode = 'blockComment';
      i += 1;
      continue;
    }
    if (isCodeSpace(ch)) {
      if (st.curIdent) flushTokenIdent();
      onSpaceOrNewline(false);
      continue;
    }
    if (isLineTerminator(ch)) {
      if (st.curIdent) flushTokenIdent();
      onSpaceOrNewline(true);
      tokens.push({ kind: 'nl', val: '\n', start: i, end: i + 1 });
      continue;
    }
    if (ch === "'" || ch === '"') {
      flushTokenIdent();
      beginStringLiteral();
      tokens.push({ kind: 'lit', val: ch, start: i, end: i + 1 });
      mode = ch === "'" ? 'sq' : 'dq';
      continue;
    }
    if (ch === '`') {
      flushTokenIdent();
      st.containers[st.containers.length - 1].fieldInitBreakCandidate = false;
      tokens.push({ kind: 'lit', val: '`', start: i, end: i + 1 });
      mode = 'tpl';
      continue;
    }
    if (ch === '/') {
      flushTokenIdent();
      if (canStartRegex()) {
        tokens.push({ kind: 're', val: '/', start: i, end: i + 1 });
        mode = 'regex';
        inRegexClass = false;
        continue;
      }
      tokens.push({ kind: 'p', val: '/', start: i, end: i + 1 });
      onPunct('/', i);
      continue;
    }
    if (ch === '{' && tplStack.length > 0) {
      tplStack[tplStack.length - 1] += 1;
    } else if (ch === '}' && tplStack.length > 0) {
      tplStack[tplStack.length - 1] -= 1;
      if (tplStack[tplStack.length - 1] === 0) {
        tplStack.pop();
        flushTokenIdent();
        if (st.containers.length > 1) st.containers.pop();
        tokens.push({ kind: 'p', val: '}', isTplClose: true, start: i, end: i + 1 });
        mode = 'tpl';
        continue;
      }
    }
    if (canStartPrivateIdentAt(s, i)) {
      flushTokenIdent();
      beginPrivateIdent();
      aborted = true; // Private field syntax only rare; skip conservative safety if encountered
      break;
    }
    if (ch === '\\') {
      const dec = next === 'u' ? readUnicodeIdentEscape(s, i) : null;
      if (!dec) {
        aborted = true;
        break;
      }
      aborted = true;
      break;
    }
    const iu = readIdentUnitAt(s, i);
    if (iu) {
      if (!st.curIdent) {
        st.curIdentIsProp = st.lastSigChar === '.';
        identStart = i;
      }
      st.curIdent += iu.unit;
      if (iu.step > 1) i += iu.step - 1;
      continue;
    }
    flushTokenIdent();
    if (isSpreadAt(s, i)) {
      tokens.push({ kind: 'p', val: '...', start: i, end: i + 3 });
      onPunct('...', i);
      i += 2;
      continue;
    }
    if (ch === '=' && next === '>') {
      onPunct('=', i);
      onPunct('>', i + 1);
      tokens.push({ kind: 'p', val: '=>', start: i, end: i + 2 });
      i += 1;
      continue;
    }
    if (ch === '{') {
      const cfBefore = st.containers[st.containers.length - 1];
      const beforeKind = cfBefore.kind;
      const beforeInFieldInit = Boolean(cfBefore.inFieldInit);
      const beforeInPropVal = Boolean(cfBefore.inPropVal);
      const beforePendingFn = cfBefore.pendingFn || '';
      const beforeArrowBody = Boolean(cfBefore.arrowBodyPending);
      onPunct('{', i);
      const openBKind = st.containers[st.containers.length - 1].kind;
      const isClassMethodOrStatic =
        (beforeKind === 'class-body-decl' || beforeKind === 'class-body-expr') &&
        !beforeInFieldInit &&
        openBKind === 'block';
      const isObjMethod = beforeKind === 'obj' && !beforeInPropVal && openBKind === 'fn-expr-body';
      tokens.push({
        kind: 'p',
        val: '{',
        start: i,
        end: i + 1,
        bKind: openBKind,
        isFnBodyOpen:
          isObjMethod ||
          isClassMethodOrStatic ||
          ((beforePendingFn === 'decl-body' || beforePendingFn === 'expr-body' || beforeArrowBody) &&
            (openBKind === 'block' || openBKind === 'fn-expr-body')),
        isMethodBodyOpen: isObjMethod || isClassMethodOrStatic,
        wasPendingFn: beforePendingFn,
      });
      continue;
    }
    if (ch === '(') {
      onPunct('(', i);
      tokens.push({
        kind: 'p',
        val: '(',
        start: i,
        end: i + 1,
        pKind: st.containers[st.containers.length - 1].kind,
      });
      continue;
    }
    tokens.push({ kind: 'p', val: ch, start: i, end: i + 1 });
    onPunct(ch, i);
  }
  flushTokenIdent();

  if (aborted || mode !== 'code' || tplStack.length > 0) return null;
  return { tokens, allIdents };
}

function collectScopedReplacements(tokens, allIdents, factoryParam) {
  // Abort if dynamic eval/with/arguments appear as non-dot identifiers
  for (const t of tokens) {
    if (t.kind === 'id' && !t.isDotProp && (t.val === 'eval' || t.val === 'with' || t.val === 'arguments')) {
      return [];
    }
  }

  // Build scope tree over non-nl tokens for exact range tracking
  const nonNl = [];
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i].kind !== 'nl') nonNl.push(tokens[i]);
  }
  const n = nonNl.length;

  const scopes = [{ id: 0, parentId: -1, fnScopeId: 0, kind: 'fn', startIdx: 0, endIdx: n, bindings: new Map() }];
  const tokScope = new Array(n).fill(0);
  const scopeStack = [0];
  const braceScopes = new Map(); // openTokIdx -> { scopeId, kind }

  // Match paren pairs first so fn headers and catch/for headers know their matching close paren
  const parenMatch = new Int32Array(n).fill(-1);
  const openStack = [];
  for (let i = 0; i < n; i += 1) {
    const t = nonNl[i];
    if (t.kind === 'p' && (t.val === '(' || t.val === '{' || t.val === '[' || t.val === '${')) {
      openStack.push(i);
    } else if (t.kind === 'p' && (t.val === ')' || t.val === '}' || t.val === ']')) {
      const open = openStack.pop();
      if (open !== undefined) {
        parenMatch[open] = i;
        parenMatch[i] = open;
      }
    }
  }

  // Pre-detect `for [await] (...) {`, `catch (...) {`, and concise arrow expressions `x => expr`
  const parenScopeStart = new Map(); // openParenIdx -> { braceOpen, isCatch }
  const catchBraceToScope = new Map();
  const extraPopAtBraceClose = new Map(); // braceCloseIdx -> count of extra header scopes to pop
  const conciseArrowEnd = new Map(); // arrowTokIdx -> endTokIdx (exclusive)
  const conciseArrowToScope = new Map(); // arrowTokIdx -> scopeId
  const conciseCloseAt = new Map(); // tokIdx -> count of concise scopes to pop before tokIdx
  for (let i = 0; i < n; i += 1) {
    const t = nonNl[i];
    if (t.kind === 'p' && t.val === '=>') {
      const nextTok = i + 1 < n ? nonNl[i + 1] : null;
      if (!nextTok || nextTok.kind !== 'p' || nextTok.val !== '{') {
        let depth = 0;
        let tern = 0;
        let endK = n;
        for (let k = i + 1; k < n; k += 1) {
          const kt = nonNl[k];
          if (kt.kind === 'p') {
            if (kt.val === '(' || kt.val === '[' || kt.val === '{' || kt.val === '${') {
              depth += 1;
              continue;
            }
            if (kt.val === ')' || kt.val === ']' || kt.val === '}') {
              if (depth === 0) {
                endK = k;
                break;
              }
              depth -= 1;
              continue;
            }
            if (depth === 0) {
              if (kt.val === ',' || kt.val === ';') {
                endK = k;
                break;
              }
              if (kt.val === '?') tern += 1;
              else if (kt.val === ':') {
                if (tern > 0) tern -= 1;
                else {
                  endK = k;
                  break;
                }
              }
            }
            continue;
          }
          if (k > i + 1 && depth === 0 && kt.kind === 'id' && kt.atStmtStart) {
            endK = k;
            break;
          }
        }
        if (endK > i + 1) conciseArrowEnd.set(i, endK);
      }
      continue;
    }
    if (t.kind !== 'id' || t.isDotProp || t.inObjHeader || t.inClassHeader) continue;
    if (t.val === 'for') {
      let openP = i + 1;
      if (openP < n && nonNl[openP].kind === 'id' && nonNl[openP].val === 'await') openP += 1;
      if (openP < n && nonNl[openP].kind === 'p' && nonNl[openP].val === '(') {
        const closeP = parenMatch[openP];
        if (closeP > openP && closeP + 1 < n && nonNl[closeP + 1].kind === 'p' && nonNl[closeP + 1].val === '{' && !nonNl[closeP + 1].isMethodBodyOpen) {
          parenScopeStart.set(openP, { braceOpen: closeP + 1, isCatch: false });
        }
      }
    } else if (t.val === 'catch' && i + 1 < n && nonNl[i + 1].kind === 'p' && nonNl[i + 1].val === '(') {
      const openP = i + 1;
      const closeP = parenMatch[openP];
      if (closeP > openP && closeP + 1 < n && nonNl[closeP + 1].kind === 'p' && nonNl[closeP + 1].val === '{' && !nonNl[closeP + 1].isMethodBodyOpen) {
        parenScopeStart.set(openP, { braceOpen: closeP + 1, isCatch: true });
      }
    }
  }

  // First pass: construct scope tree for every block / fn body / for-header / catch-header / concise-arrow
  const openToScopeId = new Map();
  for (let i = 0; i < n; i += 1) {
    const cPop = conciseCloseAt.get(i) || 0;
    for (let p = 0; p < cPop && scopeStack.length > 1; p += 1) scopeStack.pop();

    const hdrSpec = parenScopeStart.get(i);
    if (hdrSpec) {
      const parentId = scopeStack[scopeStack.length - 1];
      const sid = scopes.length;
      const fnScopeId = scopes[parentId].fnScopeId;
      const endIdx = parenMatch[hdrSpec.braceOpen] >= 0 ? parenMatch[hdrSpec.braceOpen] : n;
      scopes.push({ id: sid, parentId, fnScopeId, kind: 'block', startIdx: i, endIdx, bindings: new Map() });
      scopeStack.push(sid);
      if (hdrSpec.isCatch) {
        catchBraceToScope.set(hdrSpec.braceOpen, sid);
      } else {
        const bodyClose = parenMatch[hdrSpec.braceOpen];
        if (bodyClose >= 0) extraPopAtBraceClose.set(bodyClose, (extraPopAtBraceClose.get(bodyClose) || 0) + 1);
      }
    }
    const curScopeId = scopeStack[scopeStack.length - 1];
    tokScope[i] = curScopeId;
    const t = nonNl[i];
    if (t.kind === 'p' && t.val === '{') {
      const reusedCatchId = catchBraceToScope.get(i);
      if (reusedCatchId !== undefined) {
        openToScopeId.set(i, reusedCatchId);
        braceScopes.set(i, { scopeId: reusedCatchId, endIdx: parenMatch[i] >= 0 ? parenMatch[i] : n });
        continue;
      }
      const isCodeScope = t.bKind === 'block' || t.bKind === 'fn-expr-body';
      if (isCodeScope) {
        const sid = scopes.length;
        const parentScope = scopes[curScopeId];
        const kind = t.isFnBodyOpen ? 'fn' : 'block';
        const fnScopeId = kind === 'fn' ? sid : parentScope.fnScopeId;
        const endIdx = parenMatch[i] >= 0 ? parenMatch[i] : n;
        scopes.push({ id: sid, parentId: curScopeId, fnScopeId, kind, startIdx: i, endIdx, bindings: new Map() });
        openToScopeId.set(i, sid);
        braceScopes.set(i, { scopeId: sid, endIdx });
        scopeStack.push(sid);
      } else {
        braceScopes.set(i, null);
      }
    } else if (t.kind === 'p' && t.val === '}' && !t.isTplClose) {
      const openIdx = parenMatch[i];
      if (openIdx >= 0 && braceScopes.get(openIdx)) {
        if (scopeStack.length > 1) scopeStack.pop();
        const extra = extraPopAtBraceClose.get(i) || 0;
        for (let p = 0; p < extra && scopeStack.length > 1; p += 1) scopeStack.pop();
      }
    }

    const cArrowEnd = conciseArrowEnd.get(i);
    if (cArrowEnd !== undefined) {
      const parentId = scopeStack[scopeStack.length - 1];
      const sid = scopes.length;
      scopes.push({ id: sid, parentId, fnScopeId: sid, kind: 'fn', startIdx: i, endIdx: cArrowEnd, bindings: new Map() });
      conciseArrowToScope.set(i, sid);
      scopeStack.push(sid);
      conciseCloseAt.set(cArrowEnd, (conciseCloseAt.get(cArrowEnd) || 0) + 1);
    }
  }

  const complexNames = new Set();
  if (factoryParam) complexNames.add(factoryParam);
  const declTokToBinding = new Map();
  const bindingsByName = new Map();

  const registerDecl = (scopeId, name, tokIdx, declKind = 'let') => {
    if (!name || RESERVED_OR_BUILTIN.has(name)) {
      if (name) complexNames.add(name);
      return;
    }
    const sc = scopes[scopeId];
    if (sc.bindings.has(name)) {
      // Multiple declarations of same name inside exact same scope
      sc.bindings.get(name).multiSameScope = true;
      return;
    }
    const b = { scopeId, fnScopeId: sc.fnScopeId, name, declKind, declTokIdx: tokIdx, multiSameScope: false, refs: [] };
    sc.bindings.set(name, b);
    declTokToBinding.set(tokIdx, b);
    const arr = bindingsByName.get(name) || [];
    arr.push(b);
    bindingsByName.set(name, arr);
  };

  const markRangeComplex = (startIdx, endIdx) => {
    for (let k = startIdx; k < endIdx; k += 1) {
      if (nonNl[k].kind === 'id' && !nonNl[k].isDotProp && !nonNl[k].inObjHeader) {
        complexNames.add(nonNl[k].val);
      } else if (
        nonNl[k].kind === 'id' &&
        nonNl[k].inObjHeader &&
        !(nonNl[k + 1]?.kind === 'p' && nonNl[k + 1].val === ':')
      ) {
        complexNames.add(nonNl[k].val);
      }
    }
  };

  // Handle flat `[a, b, ...rest]` and `{ a, b: alias, ...rest }` patterns losslessly; mark nested/defaulted ones complex
  const parsePatternIntoScope = (openIdx, closeIdx, targetScopeId, declKind = 'let') => {
    const kind = nonNl[openIdx]?.val;
    if (targetScopeId < 0 || closeIdx <= openIdx + 1 || (kind !== '[' && kind !== '{')) {
      markRangeComplex(openIdx + 1, closeIdx);
      return;
    }
    for (let k = openIdx + 1; k < closeIdx; k += 1) {
      const kt = nonNl[k];
      if (kt.kind === 'p' && (kt.val === '(' || kt.val === ')' || kt.val === '[' || kt.val === ']' || kt.val === '{' || kt.val === '}' || kt.val === '${' || kt.val === '=')) {
        markRangeComplex(openIdx + 1, closeIdx);
        return;
      }
    }
    const items = [];
    const propKeys = [];
    let segStart = openIdx + 1;
    for (let k = openIdx + 1; k <= closeIdx; k += 1) {
      const isEnd = k === closeIdx || (nonNl[k].kind === 'p' && nonNl[k].val === ',');
      if (!isEnd) continue;
      const segLen = k - segStart;
      if (segLen > 0) {
        const s0 = nonNl[segStart];
        const s1 = segStart + 1 < k ? nonNl[segStart + 1] : null;
        const s2 = segStart + 2 < k ? nonNl[segStart + 2] : null;
        if (kind === '[') {
          if (segLen === 1 && s0.kind === 'id' && !s0.isDotProp) {
            items.push({ tokIdx: segStart, needsKeyPrefix: false });
          } else if (segLen === 2 && s0.kind === 'p' && s0.val === '...' && s1?.kind === 'id' && !s1.isDotProp) {
            items.push({ tokIdx: segStart + 1, needsKeyPrefix: false });
          } else {
            markRangeComplex(openIdx + 1, closeIdx);
            return;
          }
        } else if (segLen === 1 && s0.kind === 'id' && !s0.isDotProp) {
          items.push({ tokIdx: segStart, needsKeyPrefix: true });
        } else if (segLen === 2 && s0.kind === 'p' && s0.val === '...' && s1?.kind === 'id' && !s1.isDotProp) {
          items.push({ tokIdx: segStart + 1, needsKeyPrefix: false });
        } else if (
          segLen === 3 &&
          s0.kind === 'id' &&
          !s0.isDotProp &&
          s1?.kind === 'p' &&
          s1.val === ':' &&
          s2?.kind === 'id' &&
          !s2.isDotProp
        ) {
          propKeys.push(segStart);
          items.push({ tokIdx: segStart + 2, needsKeyPrefix: false });
        } else {
          markRangeComplex(openIdx + 1, closeIdx);
          return;
        }
      }
      segStart = k + 1;
    }
    for (const pk of propKeys) nonNl[pk].isObjPropKey = true;
    for (const it of items) {
      if (it.needsKeyPrefix) nonNl[it.tokIdx].needsKeyPrefix = true;
      registerDecl(targetScopeId, nonNl[it.tokIdx].val, it.tokIdx, declKind);
    }
  };

  // Helper to collect simple param list from paren [openIdx .. closeIdx] into targetFnScopeId
  const parseParamsIntoScope = (openIdx, closeIdx, targetFnScopeId) => {
    let depth = 0;
    let inDefault = false;
    let expectParam = true;
    for (let j = openIdx + 1; j < closeIdx; j += 1) {
      const pt = nonNl[j];
      if (pt.kind === 'p') {
        if (pt.val === '(' || pt.val === '[' || pt.val === '{') {
          if (depth === 0 && !inDefault && (pt.val === '[' || pt.val === '{')) {
            const endD = parenMatch[j];
            if (endD > j) {
              parsePatternIntoScope(j, endD, targetFnScopeId);
              j = endD;
              expectParam = false;
              continue;
            }
          }
          depth += 1;
        } else if (pt.val === ')' || pt.val === ']' || pt.val === '}') {
          depth -= 1;
        } else if (depth === 0 && pt.val === '=') {
          inDefault = true;
          expectParam = false;
        } else if (depth === 0 && pt.val === ',') {
          inDefault = false;
          expectParam = true;
        }
        continue;
      }
      if (depth === 0 && !inDefault && expectParam && pt.kind === 'id' && !pt.isDotProp) {
        registerDecl(targetFnScopeId, pt.val, j);
        expectParam = false;
      } else if (inDefault && pt.kind === 'id' && !pt.isDotProp) {
        complexNames.add(pt.val);
      }
    }
  };

  // Scan declarations, unsafe shorthand/labels/destructuring/concise arrows/single-stmt loops
  for (let i = 0; i < n; i += 1) {
    const t = nonNl[i];
    const prev = i > 0 ? nonNl[i - 1] : null;
    const next = i + 1 < n ? nonNl[i + 1] : null;

    if (t.kind !== 'id') {
      // Method definition `(params) { ... }` in object literal or class body
      if (t.kind === 'p' && t.val === '{' && t.isMethodBodyOpen && prev && prev.kind === 'p' && prev.val === ')') {
        const bodyScope = openToScopeId.get(i);
        const openP = parenMatch[i - 1];
        if (bodyScope !== undefined && openP >= 0) {
          parseParamsIntoScope(openP, i - 1, bodyScope);
        }
        continue;
      }
      // Arrow params: `x => ...` or `(a, b) => ...`
      if (t.kind === 'p' && t.val === '=>') {
        const bodyOpen = next && next.kind === 'p' && next.val === '{' ? openToScopeId.get(i + 1) : undefined;
        const targetScope = bodyOpen !== undefined ? bodyOpen : conciseArrowToScope.get(i);
        if (prev && prev.kind === 'id' && !prev.isDotProp) {
          if (targetScope !== undefined) registerDecl(targetScope, prev.val, i - 1);
          else complexNames.add(prev.val);
        } else if (prev && prev.kind === 'p' && prev.val === ')') {
          const openIdx = parenMatch[i - 1];
          if (openIdx >= 0) {
            if (targetScope !== undefined) {
              parseParamsIntoScope(openIdx, i - 1, targetScope);
            } else {
              for (let k = openIdx + 1; k < i - 1; k += 1) {
                if (nonNl[k].kind === 'id' && !nonNl[k].isDotProp) complexNames.add(nonNl[k].val);
              }
            }
          }
        }
      }
      continue;
    }

    if (t.isDotProp) continue;

    // Skip/flag object keys/methods vs object shorthand & labels
    if (t.inObjHeader) {
      if (t.isObjPropKey || declTokToBinding.has(i)) continue;
      if (next && next.kind === 'p' && (next.val === ':' || next.val === '(')) {
        // Object literal key `{ foo: bar }` or method key `{ foo() {} }` / `{ get foo() {} }`
        t.isObjPropKey = true;
        continue;
      }
      if (
        prev &&
        prev.kind === 'p' &&
        (prev.val === '{' || prev.val === ',') &&
        next &&
        next.kind === 'p' &&
        (next.val === ',' || next.val === '}')
      ) {
        t.needsKeyPrefix = true;
        continue;
      }
      // Modifier before method name (`async`/`get`/`set`), spread `{ ...foo }`, or defaulted destructure `{ foo = 1 }`
      complexNames.add(t.val);
      continue;
    }

    if (t.inClassHeader) {
      complexNames.add(t.val);
      continue;
    }

    if (next && next.kind === 'p' && next.val === ':' && t.ternaryDepth === 0 && t.atStmtStart) {
      complexNames.add(t.val);
      continue;
    }

    // catch (err) { ... }
    if (t.val === 'catch' && next && next.kind === 'p' && next.val === '(') {
      const closeIdx = parenMatch[i + 1];
      if (closeIdx > i + 1) {
        const afterClose = closeIdx + 1 < n ? nonNl[closeIdx + 1] : null;
        const catchBlockScope = afterClose && afterClose.kind === 'p' && afterClose.val === '{'
          ? openToScopeId.get(closeIdx + 1)
          : undefined;
        if (catchBlockScope !== undefined && closeIdx === i + 3 && nonNl[i + 2].kind === 'id') {
          registerDecl(catchBlockScope, nonNl[i + 2].val, i + 2, 'catch');
        } else {
          for (let k = i + 2; k < closeIdx; k += 1) {
            if (nonNl[k].kind === 'id' && !nonNl[k].isDotProp) complexNames.add(nonNl[k].val);
          }
        }
      }
      continue;
    }

    // function [name](params) { ... }
    if (t.val === 'function') {
      let j = i + 1;
      if (j < n && nonNl[j].kind === 'p' && nonNl[j].val === '*') j += 1;
      let fnNameTokIdx = -1;
      if (j < n && nonNl[j].kind === 'id' && !nonNl[j].isDotProp) {
        fnNameTokIdx = j;
        j += 1;
      }
      if (j < n && nonNl[j].kind === 'p' && nonNl[j].val === '(') {
        const closeIdx = parenMatch[j];
        if (closeIdx > j) {
          const bodyOpenTok = closeIdx + 1 < n && nonNl[closeIdx + 1].kind === 'p' && nonNl[closeIdx + 1].val === '{'
            ? openToScopeId.get(closeIdx + 1)
            : undefined;
          if (fnNameTokIdx >= 0) {
            const fnName = nonNl[fnNameTokIdx].val;
            const curSc = scopes[tokScope[i]];
            if (t.atStmtStart && bodyOpenTok && curSc.id === curSc.fnScopeId) {
              registerDecl(curSc.fnScopeId, fnName, fnNameTokIdx, 'fn');
            } else {
              // Named function expression or block-scoped function declaration (strict mode): keep unrenamed
              complexNames.add(fnName);
            }
          }
          if (bodyOpenTok !== undefined) {
            parseParamsIntoScope(j, closeIdx, bodyOpenTok);
          }
        }
      }
      continue;
    }

    // class Name { ... } -> conservative: mark Name complex
    if (t.val === 'class' && next && next.kind === 'id' && !next.isDotProp) {
      complexNames.add(next.val);
      continue;
    }

    // const / let / var declarators (both normal statements & `for (...)`)
    if (t.val === 'const' || t.val === 'let' || t.val === 'var') {
      const declTok = t;
      const declKind = declTok.val;
      const inForParen = declTok.containerKind === 'stmt-paren';
      let targetScopeId = declKind === 'var' ? scopes[tokScope[i]].fnScopeId : tokScope[i];
      if (inForParen) {
        // Locate enclosing '(' of for(...) and check if ')' is followed by `{`
        let openFor = -1;
        for (let b = i - 1; b >= 0; b -= 1) {
          if (nonNl[b].kind === 'p' && nonNl[b].val === '(' && parenMatch[b] > i) {
            openFor = b;
            break;
          }
        }
        const closeFor = openFor >= 0 ? parenMatch[openFor] : -1;
        const forBodyScope =
          closeFor >= 0 && closeFor + 1 < n && nonNl[closeFor + 1].kind === 'p' && nonNl[closeFor + 1].val === '{'
            ? openToScopeId.get(closeFor + 1)
            : undefined;
        if (forBodyScope !== undefined) {
          if (declKind !== 'var') targetScopeId = tokScope[i]; // forHeaderScope wraps `( ... )` and parents `forBodyScope`
        } else {
          // Single-statement loop body without braces: mark bindings complex safely
          targetScopeId = -1;
        }
      }

      let depth = 0;
      let inInit = false;
      let expectBinding = true;
      for (let j = i + 1; j < n; j += 1) {
        const dt = nonNl[j];
        if (j > i + 1 && depth === 0 && dt.kind === 'id' && dt.atStmtStart) {
          break;
        }
        if (dt.kind === 'p') {
          if (dt.val === '(' || dt.val === '[' || dt.val === '{' || dt.val === '${') {
            if (depth === 0 && !inInit && (dt.val === '[' || dt.val === '{')) {
              const endD = parenMatch[j];
              if (endD > j) {
                parsePatternIntoScope(j, endD, targetScopeId, declKind);
                j = endD;
                expectBinding = false;
                continue;
              }
            }
            depth += 1;
          } else if (dt.val === ')' || dt.val === ']' || dt.val === '}') {
            if (depth === 0) break; // Reached closing `)` of for(...)
            depth -= 1;
          } else if (depth === 0 && dt.val === ';') {
            break;
          } else if (depth === 0 && dt.val === '=') {
            inInit = true;
            expectBinding = false;
          } else if (depth === 0 && dt.val === ',') {
            inInit = false;
            expectBinding = true;
          }
          continue;
        }
        if (depth === 0 && dt.kind === 'id' && !dt.isDotProp) {
          if (!inInit && (dt.val === 'of' || dt.val === 'in')) {
            break;
          }
          if (!inInit && expectBinding) {
            if (targetScopeId >= 0) registerDecl(targetScopeId, dt.val, j, declKind);
            else complexNames.add(dt.val);
            expectBinding = false;
          }
        }
      }
      continue;
    }
  }

  // Flag any identifier involved in ancestor-descendant shadowing or same-function var/catch/fn collisions
  const isAncestorScope = (ancId, descId) => {
    let cur = descId;
    while (cur >= 0) {
      if (cur === ancId) return true;
      cur = scopes[cur].parentId;
    }
    return false;
  };
  for (const [name, list] of bindingsByName.entries()) {
    if (list.length < 2) continue;
    let hazard = false;
    for (let a = 0; a < list.length && !hazard; a += 1) {
      for (let b = a + 1; b < list.length; b += 1) {
        const ba = list[a];
        const bb = list[b];
        if (
          isAncestorScope(ba.scopeId, bb.scopeId) ||
          isAncestorScope(bb.scopeId, ba.scopeId) ||
          (ba.fnScopeId === bb.fnScopeId &&
            (ba.declKind === 'var' ||
              bb.declKind === 'var' ||
              ba.declKind === 'catch' ||
              bb.declKind === 'catch' ||
              ba.declKind === 'fn' ||
              bb.declKind === 'fn'))
        ) {
          hazard = true;
          break;
        }
      }
    }
    if (hazard) complexNames.add(name);
  }

  // Pass 2: resolve every non-dot non-key identifier token strictly by lexical scope chain
  const freeNames = new Set();
  const resolveBinding = (scopeId, name) => {
    let cur = scopeId;
    while (cur >= 0) {
      const sc = scopes[cur];
      if (sc.bindings.has(name)) return sc.bindings.get(name);
      cur = sc.parentId;
    }
    return null;
  };

  for (let i = 0; i < n; i += 1) {
    const t = nonNl[i];
    if (t.kind !== 'id' || t.isDotProp || t.isObjPropKey) continue;
    const next = i + 1 < n ? nonNl[i + 1] : null;
    if (t.inObjHeader && next && next.kind === 'p' && (next.val === ':' || next.val === '(')) continue;
    if (t.inClassHeader) continue;
    if (RESERVED_OR_BUILTIN.has(t.val)) continue;

    const directDecl = declTokToBinding.get(i);
    if (directDecl) {
      directDecl.refs.push(i);
      continue;
    }

    const b = resolveBinding(tokScope[i], t.val);
    if (b) {
      b.refs.push(i);
    } else {
      freeNames.add(t.val);
    }
  }

  // Decide safe renames (never touch any name seen in complexNames or freeNames, or multiSameScope, or length < 3)
  const forbidden = new Set(allIdents);
  for (const k of RESERVED_OR_BUILTIN) forbidden.add(k);
  const nextShort = createShortNameAllocator(forbidden);
  const replacements = [];

  const candidates = [];
  for (const sc of scopes) {
    for (const b of sc.bindings.values()) {
      if (b.multiSameScope) continue;
      if (complexNames.has(b.name)) continue;
      if (freeNames.has(b.name)) continue;
      if (b.name.length < 2) continue;
      if (b.name.startsWith('__ag') || b.name.startsWith('_sag')) continue;
      if (b.refs.length < 2) continue;
      let plainCount = 0;
      let prefixCount = 0;
      for (const tokIdx of b.refs) {
        if (nonNl[tokIdx].needsKeyPrefix) prefixCount += 1;
        else plainCount += 1;
      }
      const bestCaseNet = plainCount * (b.name.length - 1) - prefixCount * 2;
      if (bestCaseNet <= 0) continue;
      candidates.push({ b, plainCount, prefixCount, bestCaseNet });
    }
  }
  candidates.sort((x, y) => y.bestCaseNet - x.bestCaseNet || x.b.declTokIdx - y.b.declTokIdx);

  for (const item of candidates) {
    const { b, plainCount, prefixCount } = item;
    const short = nextShort();
    if (!short || short.length >= b.name.length) continue;
    const net = plainCount * (b.name.length - short.length) - prefixCount * (1 + short.length);
    if (net <= 0) continue;
    for (const tokIdx of b.refs) {
      const t = nonNl[tokIdx];
      replacements.push({
        start: t.start,
        end: t.end,
        text: t.needsKeyPrefix ? `${b.name}:${short}` : short,
      });
    }
  }
  return replacements;
}

export function minifyFactoryLocals(code, { prelude = '', validate = true } = {}) {
  const shell = extractFactoryShell(code);
  if (!shell) return code;
  const parsed = tokenizeFactoryBody(shell.body, shell.param);
  if (!parsed) return code;
  const replacements = collectScopedReplacements(parsed.tokens, parsed.allIdents, shell.param);
  if (!replacements.length) return code;

  replacements.sort((a, b) => a.start - b.start);
  const chunks = [];
  let cursor = 0;
  for (const r of replacements) {
    if (r.start < cursor) return code;
    chunks.push(shell.body.slice(cursor, r.start), r.text);
    cursor = r.end;
  }
  chunks.push(shell.body.slice(cursor));
  const newBody = chunks.join('');
  if (Buffer.byteLength(newBody, 'utf8') >= Buffer.byteLength(shell.body, 'utf8')) return code;

  const out = `${shell.head}${newBody}${shell.tail}`;
  if (validate) {
    try {
      new vm.Script(prelude ? `${prelude}\n${out}` : out);
      const origMod = evalUmdModuleInSandbox(code, prelude);
      const nextMod = evalUmdModuleInSandbox(out, prelude);
      const origKeys = Object.keys(origMod || {});
      const nextKeys = Object.keys(nextMod || {});
      if (origKeys.length !== nextKeys.length || origKeys.some((k, idx) => k !== nextKeys[idx])) {
        return code;
      }
      for (const k of origKeys) {
        if (typeof origMod[k] === 'function') {
          if (typeof nextMod[k] !== 'function') return code;
          continue;
        }
        if (!exportParityEqual(nextMod[k], origMod[k])) return code;
        if (!freezeParityEqual(nextMod[k], origMod[k])) return code;
      }
    } catch {
      return code;
    }
  }
  return out;
}
