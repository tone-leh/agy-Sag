/**
 * Zero-dependency JS lexical tracker and source compactor for CDP inject bundles.
 * Strips comments, blank lines, and redundant whitespace while preserving strings,
 * regex literals (including character classes), and nested template literals verbatim.
 */

const REGEX_PRECEDING_KEYWORDS = new Set([
  'return',
  'case',
  'default',
  'extends',
  'throw',
  'typeof',
  'instanceof',
  'in',
  'of',
  'void',
  'delete',
  'new',
  'else',
  'do',
  'yield',
  'await',
]);

const REGEX_PRECEDING_PUNCT = new Set([
  '',
  '(',
  ',',
  '=',
  ':',
  '[',
  '!',
  '&',
  '|',
  '?',
  '{',
  '}',
  ';',
  '~',
  '^',
  '+',
  '-',
  '*',
  '/',
  '%',
  '<',
  '>',
  '...',
]);

const LEX_STMT_PAREN_KEYWORDS = new Set(['if', 'while', 'for', 'with', 'catch', 'switch']);
const BLOCK_PRECEDING_KEYWORDS = new Set(['else', 'do', 'try', 'finally', 'catch']);
const ASI_STMT_PREFIX_KEYWORDS = new Set(['return', 'throw', 'break', 'continue', 'yield', 'else', 'do', 'case', 'default', 'debugger']);

export const isIdentStartChar = (ch) => Boolean(ch) && /[\p{ID_Start}$_\\]/u.test(ch);
export const isIdentChar = (ch) => Boolean(ch) && /[\p{ID_Continue}$_\u200C\u200D]/u.test(ch);
export function readIdentUnitAt(src, idx) {
  if (!src || idx < 0 || idx >= src.length) return null;
  const cp = src.codePointAt(idx);
  const unit = cp > 0xffff ? src.slice(idx, idx + 2) : src[idx];
  return isIdentChar(unit) ? { unit, step: unit.length } : null;
}
export const isLineTerminator = (ch) => ch === '\n' || ch === '\r' || ch === '\u2028' || ch === '\u2029';
export const isCodeSpace = (ch) =>
  ch === ' ' || ch === '\t' || ch === '\v' || ch === '\f' || ch === '\ufeff' || Boolean(ch && /\p{Zs}/u.test(ch));
export const isSpreadAt = (src, idx) => src[idx] === '.' && src[idx + 1] === '.' && src[idx + 2] === '.';
export const canStartPrivateIdentAt = (src, idx) =>
  src[idx] === '#' &&
  idx + 1 < src.length &&
  (Boolean(readIdentUnitAt(src, idx + 1)) || (src[idx + 1] === '\\' && src[idx + 2] === 'u'));

export function readUnicodeIdentEscape(src, backslashIdx) {
  if (src[backslashIdx] !== '\\' || src[backslashIdx + 1] !== 'u') return null;
  if (src[backslashIdx + 2] === '{') {
    const closeIdx = src.indexOf('}', backslashIdx + 3);
    if (closeIdx < 0) return null;
    const hex = src.slice(backslashIdx + 3, closeIdx);
    if (!/^[0-9a-fA-F]+$/.test(hex)) return null;
    const cp = parseInt(hex, 16);
    if (!Number.isFinite(cp) || cp > 0x10ffff) return null;
    return { ch: String.fromCodePoint(cp), endIdx: closeIdx };
  }
  const hex = src.slice(backslashIdx + 2, backslashIdx + 6);
  if (!/^[0-9a-fA-F]{4}$/.test(hex)) return null;
  return { ch: String.fromCharCode(parseInt(hex, 16)), endIdx: backslashIdx + 5 };
}

export function createJsLexTracker() {
  const mkContainer = (kind) => ({
    kind, // 'top' | 'block' | 'fn-expr-body' | 'class-body-decl' | 'class-body-expr' | 'obj' | 'stmt-paren' | 'expr-paren' | 'fn-decl-args' | 'fn-expr-args' | 'bracket'
    ternary: 0,
    pendingClasses: [], // stack of pending 'decl' | 'expr' for nested `class extends class {}`
    pendingFn: '', // '' | 'decl-args' | 'decl-body' | 'expr-args' | 'expr-body'
    arrowBodyPending: false,
    inFieldInit: false,
    fieldInitBreakCandidate: false,
    inPropVal: false,
  });

  const state = {
    containers: [mkContainer('top')],
    sawForHead: false,
    pendingArrowEqIdx: -2,
    pendingQuestionIdx: -2,
    atStmtStart: true,
    lineStmtBoundary: false,
    lastSigChar: '',
    lastIdent: '',
    lastIdentIsProp: false,
    curIdent: '',
    curIdentIsProp: false,
    lastTokenWasExprEnd: false,
    prevPlusMinus: null,
  };

  const curContainer = () => state.containers[state.containers.length - 1];
  const isStmtContainer = () => {
    const k = curContainer().kind;
    return k === 'top' || k === 'block' || k === 'fn-expr-body';
  };
  const isClassBodyContainer = () => {
    const k = curContainer().kind;
    return k === 'class-body-decl' || k === 'class-body-expr';
  };
  const isMemberHeaderPos = () => {
    const cf = curContainer();
    return (isClassBodyContainer() && !cf.inFieldInit) || (cf.kind === 'obj' && !cf.inPropVal);
  };

  const canStartRegex = () => {
    if (state.lastIdent) return !state.lastIdentIsProp && REGEX_PRECEDING_KEYWORDS.has(state.lastIdent);
    return REGEX_PRECEDING_PUNCT.has(state.lastSigChar);
  };

  const flushIdent = (onIdent) => {
    if (!state.curIdent) return;
    const id = state.curIdent;
    const isProp = state.curIdentIsProp;
    const prevIdent = state.lastIdent;
    const prevIsProp = state.lastIdentIsProp;
    const cf = curContainer();
    if (cf.fieldInitBreakCandidate) {
      if (!(!isProp && (id === 'instanceof' || id === 'in'))) {
        cf.inFieldInit = false;
      }
      cf.fieldInitBreakCandidate = false;
    }
    const effStmtStart = state.atStmtStart || state.lineStmtBoundary;
    const inStmtScope = isStmtContainer();
    const memberHeader = !isProp && isMemberHeaderPos();

    state.lastIdent = id;
    state.lastIdentIsProp = isProp;
    state.sawForHead = !memberHeader && !prevIsProp && prevIdent === 'for' && !isProp && id === 'await';
    cf.arrowBodyPending = false;
    state.lineStmtBoundary = false;

    if (memberHeader) {
      // Reserved words used as class/object member names (e.g. `class C { if(s){} class(s){} }`)
      cf.pendingFn = '';
      state.atStmtStart = false;
    } else if (!isProp && id === 'function') {
      cf.pendingFn = effStmtStart && inStmtScope ? 'decl-args' : 'expr-args';
      state.atStmtStart = false;
    } else if (!isProp && id === 'class') {
      const clsKind = cf.pendingClasses.length === 0 && effStmtStart && inStmtScope ? 'decl' : 'expr';
      cf.pendingClasses.push(clsKind);
      cf.pendingFn = '';
      state.atStmtStart = false;
    } else if (!isProp && id === 'async') {
      state.atStmtStart = effStmtStart;
    } else if (!isProp && id === 'export' && effStmtStart && inStmtScope) {
      state.atStmtStart = true;
    } else if (!isProp && id === 'default' && !prevIsProp && prevIdent === 'export' && inStmtScope) {
      state.atStmtStart = true;
    } else if (!isProp && BLOCK_PRECEDING_KEYWORDS.has(id) && inStmtScope) {
      cf.pendingFn = '';
      cf.pendingClasses.length = 0;
      state.atStmtStart = true;
    } else {
      if (cf.pendingFn !== 'decl-args' && cf.pendingFn !== 'expr-args') cf.pendingFn = '';
      state.atStmtStart = false;
    }

    if (typeof onIdent === 'function') onIdent(id);
    state.curIdentIsProp = false;
    state.lastSigChar = '';
    state.lastTokenWasExprEnd = isProp || memberHeader || !REGEX_PRECEDING_KEYWORDS.has(id);
    state.prevPlusMinus = null;
    state.curIdent = '';
  };

  const markExprEnd = (sigChar = ')') => {
    const cf = curContainer();
    state.lastSigChar = sigChar;
    state.lastIdent = '';
    state.lastIdentIsProp = false;
    state.sawForHead = false;
    cf.pendingFn = '';
    cf.arrowBodyPending = false;
    state.atStmtStart = false;
    state.lineStmtBoundary = false;
    state.lastTokenWasExprEnd = true;
    state.prevPlusMinus = null;
  };

  const onSpaceOrNewline = (isNewline = false, onIdent) => {
    flushIdent(onIdent);
    state.prevPlusMinus = null;
    const cf = curContainer();
    if (isNewline && isClassBodyContainer() && cf.inFieldInit && state.lastTokenWasExprEnd) {
      cf.fieldInitBreakCandidate = true;
    }
    if (
      isNewline &&
      isStmtContainer() &&
      cf.pendingClasses.length === 0 &&
      !cf.pendingFn &&
      !cf.arrowBodyPending &&
      (state.atStmtStart ||
        state.lastTokenWasExprEnd ||
        (!state.lastIdentIsProp && ASI_STMT_PREFIX_KEYWORDS.has(state.lastIdent)))
    ) {
      state.lineStmtBoundary = true;
    }
  };

  const onPunct = (ch, idx, onIdent) => {
    flushIdent(onIdent);
    const cf = curContainer();
    if (cf.fieldInitBreakCandidate) {
      if (ch === ';' || ch === '}' || ch === '#') {
        cf.inFieldInit = false;
      }
      cf.fieldInitBreakCandidate = false;
    }

    // Roll back pending ternary `?` if this char finishes `?.` or `??`
    if (state.pendingQuestionIdx === idx - 1 && (ch === '.' || ch === '?')) {
      cf.ternary = Math.max(0, cf.ternary - 1);
      state.pendingQuestionIdx = -2;
      if (ch === '?') {
        state.lastSigChar = '?';
        state.lastIdent = '';
        state.lastIdentIsProp = false;
        state.sawForHead = false;
        cf.arrowBodyPending = false;
        state.atStmtStart = false;
        state.lineStmtBoundary = false;
        state.lastTokenWasExprEnd = false;
        state.prevPlusMinus = null;
        return;
      }
    }

    if (ch === '>' && state.pendingArrowEqIdx === idx - 1) {
      state.pendingArrowEqIdx = -2;
      cf.arrowBodyPending = true;
      state.atStmtStart = false;
      state.lineStmtBoundary = false;
      state.lastSigChar = '=';
      state.lastIdent = '';
      state.lastIdentIsProp = false;
      state.lastTokenWasExprEnd = false;
      state.prevPlusMinus = null;
      return;
    }

    if (ch !== '*' && ch !== '(') {
      if (cf.pendingFn === 'decl-args' || cf.pendingFn === 'expr-args') cf.pendingFn = '';
    }
    if (ch !== '{') {
      cf.arrowBodyPending = false;
    }

    if (ch === '{') {
      const inStmtScope = isStmtContainer();
      const afterBlockKw = !state.lastIdentIsProp && BLOCK_PRECEDING_KEYWORDS.has(state.lastIdent);
      let bKind = 'obj';
      if (cf.pendingFn === 'decl-body') {
        bKind = 'block';
      } else if (cf.pendingFn === 'expr-body' || cf.arrowBodyPending) {
        bKind = 'fn-expr-body';
      } else if (cf.pendingClasses.length > 0) {
        const poppedClassKind = cf.pendingClasses.pop();
        bKind = poppedClassKind === 'decl' ? 'class-body-decl' : 'class-body-expr';
      } else if (isClassBodyContainer() && !cf.inFieldInit && (state.lastSigChar === ')' || (!state.lastIdentIsProp && state.lastIdent === 'static'))) {
        // Class method body (`m() {}`, `if() {}`, `class() {}`) or class static block (`static {}`) is a statement scope
        bKind = 'block';
      } else if (cf.kind === 'obj' && !cf.inPropVal && state.lastSigChar === ')') {
        bKind = 'fn-expr-body';
      } else if ((afterBlockKw || state.atStmtStart || state.lineStmtBoundary) && inStmtScope) {
        bKind = 'block';
      }
      cf.pendingFn = '';
      cf.arrowBodyPending = false;
      state.containers.push(mkContainer(bKind));
      state.atStmtStart = bKind === 'block' || bKind === 'fn-expr-body';
      state.lineStmtBoundary = false;
      state.lastSigChar = '{';
      state.lastIdent = '';
      state.lastIdentIsProp = false;
      state.sawForHead = false;
      state.lastTokenWasExprEnd = false;
      state.prevPlusMinus = null;
      return;
    }

    if (ch === '}') {
      let popped = null;
      if (state.containers.length > 1) {
        popped = state.containers.pop();
      }
      const nextTop = curContainer();
      nextTop.pendingFn = '';
      nextTop.arrowBodyPending = false;
      const bKind = popped?.kind;
      if (nextTop.kind === 'class-body-decl' || nextTop.kind === 'class-body-expr') {
        if (bKind === 'block') nextTop.inFieldInit = false;
      }
      if (bKind === 'obj' || bKind === 'fn-expr-body' || bKind === 'class-body-expr') {
        markExprEnd(')');
        return;
      }
      state.lastSigChar = '}';
      state.atStmtStart = isStmtContainer();
      state.lineStmtBoundary = false;
      state.lastIdent = '';
      state.lastIdentIsProp = false;
      state.sawForHead = false;
      state.lastTokenWasExprEnd = false;
      state.prevPlusMinus = null;
      return;
    }

    if (ch === '(') {
      let pKind = 'expr-paren';
      if (cf.pendingFn === 'decl-args') {
        pKind = 'fn-decl-args';
      } else if (cf.pendingFn === 'expr-args') {
        pKind = 'fn-expr-args';
      } else if (!isMemberHeaderPos() && (state.sawForHead || (!state.lastIdentIsProp && LEX_STMT_PAREN_KEYWORDS.has(state.lastIdent)))) {
        pKind = 'stmt-paren';
      }
      cf.pendingFn = '';
      state.containers.push(mkContainer(pKind));
      state.atStmtStart = false;
      state.lineStmtBoundary = false;
      state.lastSigChar = '(';
      state.lastIdent = '';
      state.lastIdentIsProp = false;
      state.sawForHead = false;
      state.lastTokenWasExprEnd = false;
      state.prevPlusMinus = null;
      return;
    }

    if (ch === ')') {
      const popped = state.containers.length > 1 ? state.containers.pop() : null;
      const nextTop = curContainer();
      const pKind = popped?.kind;
      nextTop.pendingFn = pKind === 'fn-decl-args' ? 'decl-body' : pKind === 'fn-expr-args' ? 'expr-body' : '';
      state.lastSigChar = pKind === 'stmt-paren' ? ';' : ')';
      state.atStmtStart = pKind === 'stmt-paren' && isStmtContainer();
      state.lineStmtBoundary = false;
      state.lastIdent = '';
      state.lastIdentIsProp = false;
      state.sawForHead = false;
      state.lastTokenWasExprEnd = pKind !== 'stmt-paren';
      state.prevPlusMinus = null;
      return;
    }

    if (ch === '[') {
      state.containers.push(mkContainer('bracket'));
      state.atStmtStart = false;
      state.lineStmtBoundary = false;
      state.lastSigChar = '[';
      state.lastIdent = '';
      state.lastIdentIsProp = false;
      state.sawForHead = false;
      state.lastTokenWasExprEnd = false;
      state.prevPlusMinus = null;
      return;
    }

    if (ch === ']') {
      if (curContainer().kind === 'bracket' && state.containers.length > 1) {
        state.containers.pop();
      }
      markExprEnd(']');
      return;
    }

    if (ch !== '*') {
      cf.pendingFn = '';
    }
    if (ch === ';') {
      cf.pendingClasses.length = 0;
      if (isClassBodyContainer()) cf.inFieldInit = false;
      state.atStmtStart = isStmtContainer();
      state.lineStmtBoundary = false;
      state.lastSigChar = ';';
      state.lastIdent = '';
      state.lastIdentIsProp = false;
      state.sawForHead = false;
      state.lastTokenWasExprEnd = false;
      state.prevPlusMinus = null;
      return;
    }

    if (ch === ',' && cf.kind === 'obj') {
      cf.inPropVal = false;
    } else if (ch === '...' && cf.kind === 'obj') {
      cf.inPropVal = true;
    }

    if (ch === '?') {
      cf.ternary += 1;
      state.pendingQuestionIdx = idx;
    } else if (ch === ':') {
      cf.pendingClasses.length = 0;
      if (cf.kind === 'obj') cf.inPropVal = true;
      if (isStmtContainer()) {
        if (cf.ternary > 0) {
          cf.ternary -= 1;
          state.atStmtStart = false;
        } else {
          state.atStmtStart = true;
        }
      } else {
        state.atStmtStart = false;
      }
      state.lineStmtBoundary = false;
      state.lastSigChar = ':';
      state.lastIdent = '';
      state.lastIdentIsProp = false;
      state.sawForHead = false;
      state.lastTokenWasExprEnd = false;
      state.prevPlusMinus = null;
      return;
    } else if (ch === '=') {
      if (isClassBodyContainer() && state.lastSigChar !== '=') {
        cf.inFieldInit = true;
      } else if (cf.kind === 'obj') {
        cf.inPropVal = true;
      }
      if (state.pendingArrowEqIdx !== idx - 1) {
        state.pendingArrowEqIdx = idx;
      } else {
        state.pendingArrowEqIdx = -2;
      }
      state.atStmtStart = false;
    } else {
      state.atStmtStart = false;
    }
    state.lineStmtBoundary = false;

    if (ch === '+' || ch === '-') {
      if (state.prevPlusMinus && state.prevPlusMinus.ch === ch && state.prevPlusMinus.index === idx - 1) {
        if (state.prevPlusMinus.postfixCandidate) {
          markExprEnd(')');
          return;
        }
        state.lastSigChar = ch;
        state.lastIdent = '';
        state.lastIdentIsProp = false;
        state.lastTokenWasExprEnd = false;
        state.prevPlusMinus = null;
        return;
      }
      const postfixCandidate =
        state.lastTokenWasExprEnd ||
        state.lastSigChar === ')' ||
        state.lastSigChar === ']' ||
        state.lastSigChar === "'" ||
        state.lastSigChar === '"';
      state.prevPlusMinus = { ch, index: idx, postfixCandidate };
      state.lastSigChar = ch;
      state.lastIdent = '';
      state.lastIdentIsProp = false;
      state.lastTokenWasExprEnd = false;
      return;
    }
    state.prevPlusMinus = null;
    state.lastSigChar = ch;
    state.lastIdent = '';
    state.lastIdentIsProp = false;
    state.lastTokenWasExprEnd = ch === ']';
  };

  const beginStringLiteral = () => {
    const cf = curContainer();
    if (cf.fieldInitBreakCandidate) {
      cf.inFieldInit = false;
      cf.fieldInitBreakCandidate = false;
    }
  };

  const beginPrivateIdent = () => {
    state.curIdentIsProp = state.lastSigChar === '.';
    state.curIdent = '#';
  };

  return {
    state,
    flushIdent,
    canStartRegex,
    markExprEnd,
    onSpaceOrNewline,
    onPunct,
    beginStringLiteral,
    beginPrivateIdent,
  };
}

function needsCodeSpace(prevCh, nextCh) {
  if (!prevCh || !nextCh || prevCh === '\n' || prevCh === ' ') return false;
  if (isIdentChar(prevCh) && isIdentChar(nextCh)) return true;
  if ((/[0-9]/.test(prevCh) && nextCh === '.') || (prevCh === '.' && /[0-9]/.test(nextCh))) return true;
  if (prevCh === nextCh && '+-*/&|?<>=.'.includes(prevCh)) return true;
  if (prevCh === '/' && (nextCh === '*' || nextCh === '/')) return true;
  if (prevCh === '?' && nextCh === '.') return true;
  if (prevCh === '<' && nextCh === '!') return true;
  if (prevCh === '-' && nextCh === '>') return true;
  if (prevCh === '=' && nextCh === '>') return true;
  if (nextCh === '=' && '+-*/%&|^!<>?='.includes(prevCh)) return true;
  return false;
}

export function scanAndCompactJs(src) {
  const s = String(src ?? '').replace(/\r\n/g, '\n');
  if (!s) return { code: '', mode: 'code', tplDepth: 0 };

  let mode = 'code'; // 'code' | 'sq' | 'dq' | 'lineComment' | 'blockComment' | 'regex' | 'tpl'
  let inRegexClass = false;
  let blockCommentHasNewline = false;
  const tplStack = []; // stack of open '{' counts inside each nested ${...}
  const lex = createJsLexTracker();
  const {
    state: st,
    flushIdent,
    canStartRegex,
    markExprEnd,
    onSpaceOrNewline,
    onPunct,
    beginStringLiteral,
    beginPrivateIdent,
  } = lex;
  let lineHasCode = false;
  let pendingSpace = false;
  let pendingNewline = false;
  let newlineIdent = '';
  let lastTokenStartedDigit = false;
  let lastCharIsNumericDot = false;
  let newlineEndedWithDigit = false;
  let lastOutChar = '';
  let lastOutIsIdent = false;
  const chunks = [];

  const pushRaw = (ch, isIdentOut = false) => {
    const prevWasNumericDot = ch === '.' && !isIdentOut && lastTokenStartedDigit && lastOutIsIdent;
    chunks.push(ch);
    lastOutChar = ch;
    lastOutIsIdent = isIdentOut;
    lastCharIsNumericDot = prevWasNumericDot;
    if (!isIdentOut) lastTokenStartedDigit = false;
  };

  const flushPendingSpace = (nextCh, force = false) => {
    if (!pendingSpace) return;
    if (force || needsCodeSpace(lastOutChar, nextCh)) {
      pushRaw(' ');
    }
    pendingSpace = false;
  };

  const peekNextSigAfter = (startIdx) => {
    const srcLen = s.length;
    for (let j = startIdx; j < srcLen; j += 1) {
      const c = s[j];
      if (isCodeSpace(c) || isLineTerminator(c)) continue;
      if (c === '/' && s[j + 1] === '/') {
        j += 2;
        while (j < srcLen && !isLineTerminator(s[j])) j += 1;
        continue;
      }
      if (c === '/' && s[j + 1] === '*') {
        j += 2;
        while (j + 1 < srcLen && !(s[j] === '*' && s[j + 1] === '/')) j += 1;
        j += 1;
        continue;
      }
      return c;
    }
    return '';
  };

  const flushPendingNewline = (nextCh, srcIdx = -1) => {
    if (!pendingNewline) return;
    pendingNewline = false;
    let canDropBefore = Boolean(nextCh && NO_ASI_BEFORE.has(nextCh) && !ASI_STMT_PREFIX_KEYWORDS.has(newlineIdent));
    if (canDropBefore && nextCh === '.') {
      const prevOk = !newlineEndedWithDigit && (lastOutIsIdent || lastOutChar === ')' || lastOutChar === ']');
      const afterDot = srcIdx >= 0 ? peekNextSigAfter(srcIdx + 1) : '';
      canDropBefore = Boolean(prevOk && afterDot && isIdentStartChar(afterDot));
    }
    newlineIdent = '';
    newlineEndedWithDigit = false;
    if (!canDropBefore) {
      pushRaw('\n', false);
      pendingSpace = false;
    }
  };

  const NO_ASI_AFTER = new Set([';', '{', ',', '(', '[', '=', '?', ':', '.', '*', '%', '^', '&', '|', '<', '>', '!', '~']);
  const NO_ASI_BEFORE = new Set(['}', ')', ']', ',', ':', '?', '.', ';']);
  const emitCodeChar = (ch, isIdentOut = false, srcIdx = -1) => {
    if (isLineTerminator(ch)) {
      const identBefore = st.lastIdentIsProp ? '' : st.lastIdent;
      const endedDigit = lastTokenStartedDigit || lastCharIsNumericDot || (!st.curIdent && lastOutIsIdent && /^[0-9]$/.test(lastOutChar));
      onSpaceOrNewline(true);
      pendingSpace = false;
      if (lineHasCode) {
        if (!NO_ASI_AFTER.has(lastOutChar) || lastCharIsNumericDot) {
          pendingNewline = true;
          newlineIdent = identBefore;
          newlineEndedWithDigit = Boolean(endedDigit);
        }
        lineHasCode = false;
      }
      lastCharIsNumericDot = false;
      return;
    }
    if (isCodeSpace(ch)) {
      onSpaceOrNewline(false);
      if (lineHasCode) pendingSpace = true;
      return;
    }
    flushPendingNewline(ch, srcIdx);
    flushPendingSpace(ch, isIdentOut && lastOutIsIdent);
    pushRaw(ch, isIdentOut);
    lineHasCode = true;
  };

  const len = s.length;
  for (let i = 0; i < len; i += 1) {
    const ch = s[i];
    const next = i + 1 < len ? s[i + 1] : '';

    if (mode === 'lineComment') {
      if (isLineTerminator(ch)) {
        mode = 'code';
        st.prevPlusMinus = null;
        emitCodeChar('\n');
      }
      continue;
    }

    if (mode === 'blockComment') {
      if (isLineTerminator(ch)) {
        blockCommentHasNewline = true;
      } else if (ch === '*' && next === '/') {
        mode = 'code';
        i += 1;
        st.prevPlusMinus = null;
        if (blockCommentHasNewline) {
          emitCodeChar('\n');
        } else if (lineHasCode) {
          pendingSpace = true;
        }
        blockCommentHasNewline = false;
      }
      continue;
    }

    if (mode === 'sq' || mode === 'dq') {
      pushRaw(ch);
      if (ch === '\\' && i + 1 < len) {
        pushRaw(s[i + 1]);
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
      pushRaw(ch);
      if (ch === '\\' && i + 1 < len) {
        pushRaw(s[i + 1]);
        i += 1;
        continue;
      }
      if (ch === '[' && !inRegexClass) {
        inRegexClass = true;
      } else if (ch === ']' && inRegexClass) {
        inRegexClass = false;
      } else if (ch === '/' && !inRegexClass) {
        mode = 'code';
        markExprEnd(')');
      }
      continue;
    }

    if (mode === 'tpl') {
      pushRaw(ch);
      if (ch === '\\' && i + 1 < len) {
        pushRaw(s[i + 1]);
        i += 1;
        continue;
      }
      if (ch === '$' && next === '{') {
        pushRaw('{');
        i += 1;
        tplStack.push(1);
        mode = 'code';
        lineHasCode = true;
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
        mode = 'code';
        lineHasCode = true;
        markExprEnd(')');
      }
      continue;
    }

    // mode === 'code'
    if (ch === '/' && next === '/') {
      flushIdent();
      mode = 'lineComment';
      i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      flushIdent();
      mode = 'blockComment';
      blockCommentHasNewline = false;
      i += 1;
      continue;
    }
    if (ch === "'" || ch === '"') {
      flushIdent();
      beginStringLiteral();
      flushPendingNewline(ch);
      flushPendingSpace(ch);
      pushRaw(ch);
      lineHasCode = true;
      mode = ch === "'" ? 'sq' : 'dq';
      continue;
    }
    if (ch === '`') {
      flushIdent();
      st.containers[st.containers.length - 1].fieldInitBreakCandidate = false;
      flushPendingNewline(ch);
      flushPendingSpace(ch);
      pushRaw(ch);
      lineHasCode = true;
      mode = 'tpl';
      continue;
    }
    if (ch === '/') {
      flushIdent();
      if (canStartRegex()) {
        flushPendingNewline(ch);
        flushPendingSpace('/', lastOutIsIdent || isIdentChar(lastOutChar) || lastOutChar === '/');
        pushRaw(ch);
        lineHasCode = true;
        mode = 'regex';
        inRegexClass = false;
        continue;
      }
      emitCodeChar(ch);
      onPunct('/', i);
      continue;
    }

    if (ch === '{' && tplStack.length > 0) {
      tplStack[tplStack.length - 1] += 1;
    } else if (ch === '}' && tplStack.length > 0) {
      tplStack[tplStack.length - 1] -= 1;
      if (tplStack[tplStack.length - 1] === 0) {
        tplStack.pop();
        flushIdent();
        flushPendingNewline('}');
        flushPendingSpace('}');
        pushRaw('}');
        lineHasCode = true;
        mode = 'tpl';
        continue;
      }
    }

    if (canStartPrivateIdentAt(s, i)) {
      flushIdent();
      beginPrivateIdent();
      emitCodeChar('#');
      continue;
    }

    if (ch === '\\' && next === 'u') {
      const dec = readUnicodeIdentEscape(s, i);
      if (dec) {
        const startsUnicodeIdent = !st.curIdent;
        if (startsUnicodeIdent) st.curIdentIsProp = st.lastSigChar === '.';
        for (let k = i; k <= dec.endIdx; k += 1) emitCodeChar(s[k], true);
        if (startsUnicodeIdent) lastTokenStartedDigit = false;
        st.curIdent += dec.ch;
        i = dec.endIdx;
        continue;
      }
    }

    const identUnit = readIdentUnitAt(s, i);
    if (identUnit) {
      const startsIdentToken = !st.curIdent;
      if (startsIdentToken) st.curIdentIsProp = st.lastSigChar === '.';
      emitCodeChar(identUnit.unit, true, i);
      if (startsIdentToken) lastTokenStartedDigit = /^[0-9]$/.test(identUnit.unit);
      st.curIdent += identUnit.unit;
      if (identUnit.step > 1) i += identUnit.step - 1;
      continue;
    }

    if (isLineTerminator(ch) || isCodeSpace(ch)) {
      emitCodeChar(ch, false, i);
      continue;
    }

    if (isSpreadAt(s, i)) {
      flushIdent();
      emitCodeChar('.', false, i);
      emitCodeChar('.', false, i + 1);
      emitCodeChar('.', false, i + 2);
      onPunct('...', i);
      i += 2;
      continue;
    }

    emitCodeChar(ch, false, i);
    onPunct(ch, i);
  }

  return {
    code: chunks.join('').replace(/\n+$/, ''),
    mode: mode === 'lineComment' ? 'code' : mode,
    tplDepth: tplStack.length,
  };
}

/**
 * Zero-dependency, lexer-aware JS compactor for CDP inject bundles.
 * Safely strips comments, blank lines, and redundant code whitespace while
 * preserving strings, regex literals (including character classes), and
 * arbitrarily nested multiline template literals verbatim.
 */
export function compactCoreSource(src) {
  return scanAndCompactJs(src).code;
}

export function inspectCoreLexState(src) {
  const { mode, tplDepth } = scanAndCompactJs(src);
  return { mode, tplDepth };
}
