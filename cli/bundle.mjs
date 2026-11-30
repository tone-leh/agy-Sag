// agy-Sag — Zero-Dependency Bundle Builder (ESM)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CORE_DIR = path.resolve(__dirname, '..', 'packages', 'core');

export const CORE_FILES = [
  'i18n.js',
  'coexist.js',
  'context-source.js',
  'precompact-export.js',
  'recovery-handoff.js',
  'bookmark-vault.js',
  'session-watchdog.js',
  'styles.js',
  'host-i18n-packs.js',
  'host-i18n.js',
  'thought-translator.js',
  'draft-guard.js',
  'prompt-queue.js',
  'prompt-library.js',
  'reading-nav.js',
  'safe-auto-accept.js',
  'theme-studio.js',
  'quota-pulse.js',
  'nov-synergy.js',
  'clean-slate.js',
  'status-pill.js',
  'settings/tab-overview.js',
  'settings/tab-ui.js',
  'settings/tab-conversation.js',
  'settings/tab-guard.js',
  'settings/tab-nov.js',
  'settings/tab-advanced.js',
  'prism-bridge.js',
  'outline-bookmarks.js',
  'compact-guard.js',
  'session-radar.js',
  'index.js',
];

const GLOBAL_KEYS = [
  '__agSag',
  '__agSagExtPacks',
  '__agSagCore',
  '__agSagCoexist',
  '__agSagHostI18nPacks',
  '__agSagHostI18n',
  '__agSagThoughtTranslator',
  '__agSagPromptQueue',
  '__agSagPromptLibrary',
  '__agSagReadingNav',
  '__agSagSafeAutoAccept',
  '__agSagThemeStudio',
  '__agSagQuotaPulse',
  '__agSagNovSynergy',
  '__agSagBridgeReceiver',
  '__agSagHostBridge',
  '__agSessionGuard',
  '__agSgCore',
  '__agSgI18n',
  '__agSgCoexist',
  '__agSgContextSource',
  '__agSgPrecompactExport',
  '__agSgRecoveryHandoff',
  '__agSgBookmarkVault',
  '__agSgSessionWatchdog',
  '__agSgDraftGuard',
  '__agSgCleanSlate',
  '__agSgStatusPill',
  '__agSagSettingsTabOverview',
  '__agSagSettingsTabUi',
  '__agSagSettingsTabConversation',
  '__agSagSettingsTabGuard',
  '__agSagSettingsTabNov',
  '__agSagSettingsTabAdvanced',
  '__agSgPrismBridge',
  '__agSgOutlineBookmarks',
  '__agSgStyles',
  '__agSgCompactGuard',
  '__agSgSessionRadar',
];

export const REMOVE_EXPRESSION = `(() => {
  const curOwner = window.__agSagOwner || window.__agSessionGuardOwner;
  if (curOwner && curOwner !== 'standalone') {
    return { ok: true, status: 'yielded', owner: curOwner };
  }
  try { window.__agSag?.destroy?.(); } catch {}
  try { window.__agSessionGuard?.destroy?.(); } catch {}
  try { delete window.__agSagBridgeReceiver; } catch {}
  try { delete window.__agSagHostBridge; } catch {}
  try { delete window.__agSagNovSynergy; } catch {}
  try { document.getElementById('ag-sg-core-css')?.remove(); } catch {}
  try { document.getElementById('ag-sag-theme-css')?.remove(); } catch {}
  try { document.getElementById('ag-sag-queue-css')?.remove(); } catch {}
  try { document.querySelectorAll('[data-ag-sg-owned="1"], [data-ag-sag-owned="1"], .ag-sag-smooth-caret, .ag-sag-ambient-glow, .ag-sag-ctx-toast').forEach((n) => n.remove()); } catch {}
  try { document.querySelectorAll('[data-ag-sag-code-folded], [data-ag-sag-code-enhanced], [data-ag-sag-code-wrap], [data-ag-sag-smooth-caret], [data-ag-sag-caret-host], [data-ag-sag-thought-hidden]').forEach((n) => { n.removeAttribute('data-ag-sag-code-folded'); n.removeAttribute('data-ag-sag-code-enhanced'); n.removeAttribute('data-ag-sag-code-wrap'); n.removeAttribute('data-ag-sag-smooth-caret'); n.removeAttribute('data-ag-sag-caret-host'); if (n.hasAttribute('data-ag-sag-thought-hidden')) { n.removeAttribute('data-ag-sag-thought-hidden'); if (n.style) n.style.display = ''; } }); } catch {}
  try { if (typeof CSS !== 'undefined' && CSS.highlights && CSS.highlights.delete) { for (const h of ['ag-sag-sf0','ag-sag-sf1','ag-sag-sf2','ag-sag-sf3','ag-sag-sf4']) CSS.highlights.delete(h); } } catch {}
  try { document.querySelectorAll('#ag-prism-pulse-bar, [data-ag-prism-pulse-bar="true"], #ag-pulse-status-bar, [data-ag-pulse-bar="true"]').forEach((h) => { h?.shadowRoot?.querySelectorAll?.('[data-ag-sg-owned="1"], [data-ag-sag-owned="1"]')?.forEach?.((n) => n.remove()); }); } catch {}
  try {
    const html = document.documentElement;
    if (html) {
      const toRemove = [];
      if (html.attributes && typeof html.attributes.length === 'number') {
        for (let i = 0; i < html.attributes.length; i++) {
          const name = html.attributes[i]?.name;
          if (name && name.startsWith('data-ag-sag-')) toRemove.push(name);
        }
      }
      for (const fallbackAttr of [
        'data-ag-sag-host-i18n',
        'data-ag-sag-lang',
        'data-ag-sag-theme',
        'data-ag-sag-theme-preset',
        'data-ag-sag-theme-resolved',
        'data-ag-sag-theme-scheme',
        'data-ag-sag-theme-density',
        'data-ag-sag-theme-accent',
        'data-ag-sag-theme-corners',
        'data-ag-sag-theme-surface',
        'data-ag-sag-theme-code-font',
        'data-ag-sag-theme-chat-font',
        'data-ag-sag-theme-ligatures',
        'data-ag-sag-theme-glow',
        'data-ag-sag-theme-policy',
        'data-ag-sag-theme-colors',
        'data-ag-sag-theme-cjk',
        'data-ag-sag-theme-sidebar',
        'data-ag-sag-theme-wide',
        'data-ag-sag-conv-state',
        'data-ag-sag-hibernated',
      ]) {
        if (!toRemove.includes(fallbackAttr)) toRemove.push(fallbackAttr);
      }
      for (const attr of toRemove) {
        try { html.removeAttribute(attr); } catch {}
      }
    }
  } catch {}
  for (const k of ${JSON.stringify(GLOBAL_KEYS)}) {
    try { delete window[k]; } catch {}
    try { delete globalThis[k]; } catch {}
  }
  try { window.__agSagManuallyRemoved = true; } catch {}
  return { ok: true, status: 'removed' };
})()`;

export function readCoreSources() {
  return CORE_FILES.map((file) => ({
    file,
    code: fs.readFileSync(path.join(CORE_DIR, file), 'utf8'),
  }));
}

const REGEX_PRECEDING_KEYWORDS = new Set([
  'return',
  'case',
  'throw',
  'typeof',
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
]);
const LEX_STMT_PAREN_KEYWORDS = new Set(['if', 'while', 'for', 'with']);

const isIdentChar = (ch) => Boolean(ch) && /[\p{ID_Continue}$_\u200C\u200D]/u.test(ch);

function readUnicodeIdentEscape(src, backslashIdx) {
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

function createJsLexTracker() {
  const state = {
    parenStack: [],
    lastSigChar: '',
    lastIdent: '',
    lastIdentIsProp: false,
    curIdent: '',
    curIdentIsProp: false,
    lastTokenWasExprEnd: false,
    prevPlusMinus: null,
  };
  const flushIdent = (onIdent) => {
    if (!state.curIdent) return;
    state.lastIdent = state.curIdent;
    state.lastIdentIsProp = state.curIdentIsProp;
    if (typeof onIdent === 'function') onIdent(state.curIdent);
    state.curIdentIsProp = false;
    state.lastSigChar = '';
    state.lastTokenWasExprEnd = state.lastIdentIsProp || !REGEX_PRECEDING_KEYWORDS.has(state.lastIdent);
    state.prevPlusMinus = null;
    state.curIdent = '';
  };
  const canStartRegex = () => {
    if (state.lastIdent) return !state.lastIdentIsProp && REGEX_PRECEDING_KEYWORDS.has(state.lastIdent);
    return REGEX_PRECEDING_PUNCT.has(state.lastSigChar);
  };
  const markExprEnd = (sigChar = ')') => {
    state.lastSigChar = sigChar;
    state.lastIdent = '';
    state.lastIdentIsProp = false;
    state.lastTokenWasExprEnd = true;
    state.prevPlusMinus = null;
  };
  const onSpaceOrNewline = (onIdent) => {
    flushIdent(onIdent);
    state.prevPlusMinus = null;
  };
  const onPunct = (ch, idx, onIdent) => {
    flushIdent(onIdent);
    if (ch === '(') {
      state.parenStack.push(!state.lastIdentIsProp && LEX_STMT_PAREN_KEYWORDS.has(state.lastIdent) ? 'stmt' : 'expr');
      state.lastSigChar = '(';
      state.lastIdent = '';
      state.lastIdentIsProp = false;
      state.lastTokenWasExprEnd = false;
      state.prevPlusMinus = null;
      return;
    }
    if (ch === ')') {
      const pKind = state.parenStack.pop();
      state.lastSigChar = pKind === 'stmt' ? ';' : ')';
      state.lastIdent = '';
      state.lastIdentIsProp = false;
      state.lastTokenWasExprEnd = pKind !== 'stmt';
      state.prevPlusMinus = null;
      return;
    }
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
  return { state, flushIdent, canStartRegex, markExprEnd, onSpaceOrNewline, onPunct };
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

function scanAndCompactJs(src) {
  const s = String(src ?? '').replace(/\r\n/g, '\n');
  if (!s) return { code: '', mode: 'code', tplDepth: 0 };

  let mode = 'code'; // 'code' | 'sq' | 'dq' | 'lineComment' | 'blockComment' | 'regex' | 'tpl'
  let inRegexClass = false;
  let blockCommentHasNewline = false;
  const tplStack = []; // stack of open '{' counts inside each nested ${...}
  const lex = createJsLexTracker();
  const { state: st, flushIdent, canStartRegex, markExprEnd, onSpaceOrNewline, onPunct } = lex;
  let lineHasCode = false;
  let pendingSpace = false;
  let lastOutChar = '';
  const chunks = [];

  const pushRaw = (ch) => {
    chunks.push(ch);
    lastOutChar = ch;
  };

  const flushPendingSpace = (nextCh, force = false) => {
    if (!pendingSpace) return;
    if (force || needsCodeSpace(lastOutChar, nextCh)) {
      pushRaw(' ');
    }
    pendingSpace = false;
  };

  const NO_ASI_AFTER = new Set([';', '{', ',', '(', '[', '=', '?', ':']);
  const emitCodeChar = (ch) => {
    if (ch === '\n') {
      flushIdent();
      pendingSpace = false;
      if (lineHasCode) {
        if (!NO_ASI_AFTER.has(lastOutChar)) {
          pushRaw('\n');
        }
        lineHasCode = false;
      }
      return;
    }
    if (ch === ' ' || ch === '\t') {
      onSpaceOrNewline();
      if (lineHasCode) pendingSpace = true;
      return;
    }
    flushPendingSpace(ch);
    pushRaw(ch);
    lineHasCode = true;
  };

  const len = s.length;
  for (let i = 0; i < len; i += 1) {
    const ch = s[i];
    const next = i + 1 < len ? s[i + 1] : '';

    if (mode === 'lineComment') {
      if (ch === '\n') {
        mode = 'code';
        st.prevPlusMinus = null;
        emitCodeChar('\n');
      }
      continue;
    }

    if (mode === 'blockComment') {
      if (ch === '\n') {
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
      flushPendingSpace(ch);
      pushRaw(ch);
      lineHasCode = true;
      mode = ch === "'" ? 'sq' : 'dq';
      continue;
    }
    if (ch === '`') {
      flushIdent();
      flushPendingSpace(ch);
      pushRaw(ch);
      lineHasCode = true;
      mode = 'tpl';
      continue;
    }
    if (ch === '/') {
      flushIdent();
      if (canStartRegex()) {
        flushPendingSpace('/', isIdentChar(lastOutChar) || lastOutChar === '/');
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
        flushPendingSpace('}');
        pushRaw('}');
        lineHasCode = true;
        mode = 'tpl';
        continue;
      }
    }

    if (ch === '\\' && next === 'u') {
      const dec = readUnicodeIdentEscape(s, i);
      if (dec) {
        if (!st.curIdent) st.curIdentIsProp = st.lastSigChar === '.';
        for (let k = i; k <= dec.endIdx; k += 1) emitCodeChar(s[k]);
        st.curIdent += dec.ch;
        i = dec.endIdx;
        continue;
      }
    }

    if (isIdentChar(ch)) {
      if (!st.curIdent) st.curIdentIsProp = st.lastSigChar === '.';
      emitCodeChar(ch);
      st.curIdent += ch;
      continue;
    }

    if (ch === ' ' || ch === '\t' || ch === '\n') {
      emitCodeChar(ch);
      continue;
    }

    emitCodeChar(ch);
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

export const EXT_PACK_LOCALES = Object.freeze([
  'zh-CN',
  'zh-TW',
  'ja',
  'ko',
  'es',
  'fr',
  'de',
  'ru',
  'pt-BR',
]);

export function resolveInjectExtLocale(rawLocale, navigatorLang = '') {
  const candidate = String(rawLocale || '').trim();
  const effective = !candidate || candidate.toLowerCase() === 'auto' ? String(navigatorLang || '').trim() : candidate;
  if (!effective) return null;
  const s = effective.toLowerCase().replace(/_/g, '-');
  if (s === 'en' || s.startsWith('en-')) return null;
  if (/^zh-(?:tw|hk|mo|hant)/.test(s) || /^yue\b/.test(s)) return 'zh-TW';
  if (s === 'zh' || s.startsWith('zh-')) return 'zh-CN';
  if (s === 'ja' || s.startsWith('ja-') || s === 'jp') return 'ja';
  if (s === 'ko' || s.startsWith('ko-') || s === 'kr') return 'ko';
  if (s === 'es' || s.startsWith('es-')) return 'es';
  if (s === 'fr' || s.startsWith('fr-')) return 'fr';
  if (s === 'de' || s.startsWith('de-')) return 'de';
  if (s === 'ru' || s.startsWith('ru-')) return 'ru';
  if (s === 'pt' || s.startsWith('pt-')) return 'pt-BR';
  return null;
}

export function readExtendedPackFile(locale, repoRoot = path.resolve(__dirname, '..')) {
  if (!EXT_PACK_LOCALES.includes(locale)) return null;
  const filePath = path.join(repoRoot, 'packages', 'core', 'locales', 'ext', `${locale}.json`);
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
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

function sqEsc(s) {
  const str = String(s);
  let body = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < str.length ? str.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        body += str[i] + str[i + 1];
        i += 1;
      } else {
        body += `\\u${code.toString(16).padStart(4, '0')}`;
      }
      continue;
    }
    if (code >= 0xdc00 && code <= 0xdfff) {
      body += `\\u${code.toString(16).padStart(4, '0')}`;
      continue;
    }
    const ch = str[i];
    if (ch === '\\') body += '\\\\';
    else if (ch === "'") body += "\\'";
    else if (code === 0) body += '\\x00';
    else if (ch === '\r') body += '\\r';
    else if (ch === '\n') body += '\\n';
    else if (code === 0x2028) body += '\\u2028';
    else if (code === 0x2029) body += '\\u2029';
    else body += ch;
  }
  return `'${body}'`;
}

function isHighSurrogate(code) {
  return code >= 0xd800 && code <= 0xdbff;
}

function isLowSurrogate(code) {
  return code >= 0xdc00 && code <= 0xdfff;
}

function freezeParityEqual(a, b, seen = new WeakSet()) {
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return true;
  if (Object.isFrozen(a) !== Object.isFrozen(b)) return false;
  if (seen.has(a)) return true;
  seen.add(a);
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (!freezeParityEqual(a[i], b[i], seen)) return false;
    }
    return true;
  }
  const aKeys = Object.keys(a);
  for (let i = 0; i < aKeys.length; i += 1) {
    const k = aKeys[i];
    if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
    if (!freezeParityEqual(a[k], b[k], seen)) return false;
  }
  return true;
}

function inspectFreezeSpec(rootVal) {
  let totalObjs = 0;
  let frozenObjs = 0;
  const frozenPaths = [];
  const walk = (v, pathParts) => {
    if (v === null || typeof v !== 'object') return;
    totalObjs += 1;
    const f = Object.isFrozen(v);
    if (f) {
      frozenObjs += 1;
      frozenPaths.push(pathParts);
    }
    if (Array.isArray(v)) {
      for (let i = 0; i < v.length; i += 1) walk(v[i], [...pathParts, i]);
      return;
    }
    const keys = Object.keys(v);
    for (let i = 0; i < keys.length; i += 1) {
      walk(v[keys[i]], [...pathParts, keys[i]]);
    }
  };
  walk(rootVal, []);
  if (totalObjs === 0 || frozenObjs === 0) return { mode: 'none', paths: [] };
  if (frozenObjs === totalObjs) return { mode: 'deep', paths: [] };
  if (Object.isFrozen(rootVal) && frozenObjs === 1) return { mode: 'shallow', paths: [] };
  if (Array.isArray(rootVal) && Object.isFrozen(rootVal)) {
    const objItems = rootVal.filter((el) => el !== null && typeof el === 'object');
    if (
      objItems.length > 0 &&
      objItems.every((el) => Object.isFrozen(el)) &&
      frozenObjs === 1 + objItems.length
    ) {
      return { mode: 'array2', paths: [] };
    }
  }
  return { mode: 'paths', paths: frozenPaths };
}

function deepEqualAcrossRealms(a, b) {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  const aIsArr = Array.isArray(a);
  const bIsArr = Array.isArray(b);
  if (aIsArr !== bIsArr) return false;
  if (aIsArr) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (!deepEqualAcrossRealms(a[i], b[i])) return false;
    }
    return true;
  }
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (let i = 0; i < aKeys.length; i += 1) {
    const k = aKeys[i];
    if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
    if (!deepEqualAcrossRealms(a[k], b[k])) return false;
  }
  return true;
}

const LZ_ASCII_CHARS = (() => {
  const out = [];
  for (let c = 32; c <= 126; c += 1) {
    if (c !== 39 && c !== 92) out.push(String.fromCharCode(c));
  }
  return out;
})();

function buildLzDecoderSource(fnName = '_sagLz') {
  return `const ${fnName}=(e,s)=>{const t=new Int8Array(128);let q=0;for(let c=32;c<127;c++){if(c!==39&&c!==92&&c!==e.charCodeAt(0))t[c]=q++;}const o=[];for(let i=0;i<s.length;){const ch=s[i];if(ch!==e){o.push(ch);i++;continue;}const x=t[s.charCodeAt(i+1)];if(x===91){o.push(e);i+=2;continue;}let l,d;if(x<56){l=2+x%7;d=1+(x/7|0)*92+t[s.charCodeAt(i+2)];i+=3;}else if(x<90){l=2+x-56;d=1+t[s.charCodeAt(i+2)]*92+t[s.charCodeAt(i+3)];i+=4;}else{l=3+t[s.charCodeAt(i+2)];d=1+(t[s.charCodeAt(i+3)]*92+t[s.charCodeAt(i+4)])*92+t[s.charCodeAt(i+5)];i+=6;}for(let k=0,b=o.length-d;k<l;k++)o.push(o[b+k]);}return o.join('');};`;
}

function compressWithLzAscii(rawText, { protectLiterals = [] } = {}) {
  const text = String(rawText ?? '');
  if (!text.length) return null;

  const protectedMask = protectLiterals.length ? new Uint8Array(text.length) : null;
  if (protectedMask) {
    for (const lit of protectLiterals) {
      if (!lit) continue;
      const idx = text.indexOf(lit);
      if (idx >= 0) {
        protectedMask.fill(1, idx, idx + lit.length);
      }
    }
  }

  let esc = LZ_ASCII_CHARS.find((ch) => !text.includes(ch));
  if (!esc) {
    let minOcc = Infinity;
    for (const ch of LZ_ASCII_CHARS) {
      const occ = text.split(ch).length - 1;
      if (occ < minOcc) {
        minOcc = occ;
        esc = ch;
      }
    }
  }
  const alpha = LZ_ASCII_CHARS.filter((c) => c !== esc);
  const B = alpha.length; // 92
  const DMAX3 = 8 * B; // 736 (dist 1..736)
  const DMAX4 = B * B; // 8464 (dist 1..8464)
  const DMAX5 = B * B * B; // 778688 (dist 1..778688)

  const posMap = new Map();
  const out = [];
  const n = text.length;
  const pushPos = (idx) => {
    if (idx + 2 > n) return;
    const key = text.slice(idx, idx + 2);
    let arr = posMap.get(key);
    if (!arr) {
      arr = [idx];
      posMap.set(key, arr);
    } else {
      arr.push(idx);
      if (arr.length > 256) arr.shift();
    }
  };

  for (let i = 0; i < n; ) {
    let bestLen = 0;
    let bestDist = 0;
    let bestGain = 0;
    let bestKind = 0;
    const isProtected = protectedMask && protectedMask[i] === 1;
    const startsMidPair = i > 0 && isLowSurrogate(text.charCodeAt(i)) && isHighSurrogate(text.charCodeAt(i - 1));

    if (!isProtected && !startsMidPair && i + 2 <= n) {
      const key = text.slice(i, i + 2);
      const list = posMap.get(key);
      if (list) {
        let maxAvail = 94;
        if (protectedMask) {
          for (let k = 0; k < maxAvail && i + k < n; k += 1) {
            if (protectedMask[i + k]) {
              maxAvail = k;
              break;
            }
          }
        }
        if (maxAvail >= 2) {
          const trimEndSurrogate = (len) => {
            if (len > 0 && i + len < n && isHighSurrogate(text.charCodeAt(i + len - 1)) && isLowSurrogate(text.charCodeAt(i + len))) {
              return len - 1;
            }
            return len;
          };
          for (let j = list.length - 1; j >= 0; j -= 1) {
            const p = list[j];
            if (p > 0 && isLowSurrogate(text.charCodeAt(p)) && isHighSurrogate(text.charCodeAt(p - 1))) continue;
            const dist = i - p;
            if (dist <= 0 || dist > DMAX5) continue;
            let l = 2;
            while (l < maxAvail && i + l < n && text[p + l] === text[i + l]) l += 1;
            if (l < 2) continue;
            if (dist <= DMAX3) {
              const l3 = trimEndSurrogate(Math.min(l, 8));
              if (l3 >= 2) {
                const b3 = Buffer.byteLength(text.slice(i, i + l3), 'utf8');
                if (b3 - 3 > bestGain) {
                  bestGain = b3 - 3;
                  bestLen = l3;
                  bestDist = dist;
                  bestKind = 3;
                }
              }
            }
            if (dist <= DMAX4) {
              const l4 = trimEndSurrogate(Math.min(l, 35));
              if (l4 >= 2) {
                const b4 = Buffer.byteLength(text.slice(i, i + l4), 'utf8');
                if (b4 - 4 > bestGain) {
                  bestGain = b4 - 4;
                  bestLen = l4;
                  bestDist = dist;
                  bestKind = 4;
                }
              }
            }
            const l5 = trimEndSurrogate(l);
            if (l5 >= 4) {
              const b5 = Buffer.byteLength(text.slice(i, i + l5), 'utf8');
              if (b5 - 6 > bestGain) {
                bestGain = b5 - 6;
                bestLen = l5;
                bestDist = dist;
                bestKind = 5;
              }
            }
          }
        }
      }
    }

    if (bestGain > 0) {
      const d = bestDist - 1;
      if (bestKind === 3) {
        const slot = Math.floor(d / B) * 7 + (bestLen - 2);
        out.push(esc, alpha[slot], alpha[d % B]);
      } else if (bestKind === 4) {
        out.push(esc, alpha[56 + (bestLen - 2)], alpha[Math.floor(d / B)], alpha[d % B]);
      } else {
        out.push(
          esc,
          alpha[90],
          alpha[bestLen - 3],
          alpha[Math.floor(d / (B * B))],
          alpha[Math.floor(d / B) % B],
          alpha[d % B]
        );
      }
      for (let k = 0; k < bestLen; k += 1) pushPos(i + k);
      i += bestLen;
    } else {
      const ch = text[i];
      out.push(ch === esc ? esc + alpha[91] : ch);
      pushPos(i);
      i += 1;
    }
  }

  const encoded = out.join('');
  if (Buffer.byteLength(encoded, 'utf8') >= Buffer.byteLength(text, 'utf8')) return null;
  return { esc, encoded };
}

function evalJsExprInSandbox(exprSrc, prelude = '') {
  const code = prelude ? `${prelude}\n(${exprSrc})` : `(${exprSrc})`;
  const wireSafe = Buffer.from(code, 'utf8').toString('utf8');
  return vm.runInNewContext(wireSafe, Object.create(null), { timeout: 2000 });
}

function evalUmdModuleInSandbox(code, prelude = '', { probePrototype = false } = {}) {
  const sandbox = {
    module: { exports: {} },
    exports: null,
    globalThis: null,
    window: {},
  };
  sandbox.exports = sandbox.module.exports;
  sandbox.globalThis = sandbox;
  const full = prelude ? `${prelude}\n${code}` : code;
  const wireSafe = Buffer.from(full, 'utf8').toString('utf8');
  if (!probePrototype) {
    vm.runInNewContext(wireSafe, sandbox, { timeout: 3000 });
    return sandbox.module.exports;
  }
  const probeFn = `(()=>{
    Object.prototype.__sagHostProbe={nested:{ok:1}};
    let exportsOut=null,protoClean=false;
    try{
      ${wireSafe}
      exportsOut=module.exports;
      protoClean=!Object.isFrozen(Object.prototype.__sagHostProbe)&&!Object.isFrozen(Object.prototype.__sagHostProbe.nested);
    }finally{
      delete Object.prototype.__sagHostProbe;
    }
    return {exports:exportsOut,protoClean};
  })()`;
  return vm.runInNewContext(probeFn, sandbox, { timeout: 3000 });
}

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

function encodeDictLiteral(dict) {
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

function minifyStaticCss(css) {
  const s = String(css ?? '');
  let out = '';
  let quote = '';
  const len = s.length;
  for (let i = 0; i < len; i += 1) {
    const ch = s[i];
    if (quote) {
      out += ch;
      if (ch === '\\' && i + 1 < len) {
        out += s[i + 1];
        i += 1;
      } else if (ch === quote) {
        quote = '';
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
      continue;
    }
    if (
      ch === ' ' ||
      ch === '\t' ||
      ch === '\n' ||
      ch === '\r' ||
      (ch === '/' && i + 1 < len && s[i + 1] === '*')
    ) {
      let j = i;
      while (j < len) {
        const c = s[j];
        if (c === ' ' || c === '\t' || c === '\n' || c === '\r') {
          j += 1;
        } else if (c === '/' && j + 1 < len && s[j + 1] === '*') {
          j += 2;
          while (j < len && !(s[j] === '*' && j + 1 < len && s[j + 1] === '/')) {
            j += 1;
          }
          j += 2;
        } else {
          break;
        }
      }
      const prev = out.length > 0 ? out[out.length - 1] : '';
      const next = j < len ? s[j] : '';
      i = j - 1;
      if (!prev || !next) continue;
      // Preserve valid empty custom property declarations such as `--x: ;`
      if (prev === ':' && (next === ';' || next === '}')) {
        out += ' ';
        continue;
      }
      if ('{};,>~:'.includes(prev) || '{};,>~'.includes(next)) {
        continue;
      }
      out += ' ';
      continue;
    }
    out += ch;
  }
  return out;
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

function packExtExactLossless(exactObj) {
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

function findArrayConstRange(code, constName) {
  const marker = `const ${constName}=`;
  const start = code.indexOf(marker);
  if (start < 0) return null;
  const arrStart = start + marker.length;
  if (code[arrStart] !== '[') return null;
  let depth = 0;
  let quote = '';
  let arrEnd = -1;
  for (let i = arrStart; i < code.length; i += 1) {
    const c = code[i];
    if (quote) {
      if (c === '\\') { i += 1; continue; }
      if (c === quote) quote = '';
      continue;
    }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (c === '[') depth += 1;
    else if (c === ']') {
      depth -= 1;
      if (depth === 0) { arrEnd = i + 1; break; }
    }
  }
  return arrEnd < 0 ? null : { start, arrStart, arrEnd };
}

function packStringArrayConst(code, constName, { allow2D = true, lzFn = '', tryTranspose = false } = {}) {
  const range = findArrayConstRange(code, constName);
  if (!range) return code;
  const { arrStart, arrEnd } = range;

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
  const prelude = lzFn ? buildLzDecoderSource(lzFn) : '';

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

  // Candidate 2: LZ-ASCII over row-major & optional column-transposed layout (clusters same-language terms together)
  if (lzFn) {
    const lzRow = compressWithLzAscii(flat);
    if (lzRow) {
      const expr = `${lzFn}(${sqEsc(lzRow.esc)},${sqEsc(lzRow.encoded)}).split(${sqEsc(rowSep)}).map(r=>r.split(${sqEsc(colSep)}))`;
      try {
        if (deepEqualAcrossRealms(evalJsExprInSandbox(expr, prelude), parsed)) {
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
      const lzCol = compressWithLzAscii(transFlat);
      if (lzCol) {
        const expr = `(()=>{const _c=${lzFn}(${sqEsc(lzCol.esc)},${sqEsc(lzCol.encoded)}).split(${sqEsc(rowSep)}).map(s=>s.split(${sqEsc(colSep)})),_r=[];for(let i=0;i<_c[0].length;i++){const row=[];for(let j=0;j<_c.length;j++)row.push(_c[j][i]);_r.push(row);}return _r;})()`;
        try {
          if (deepEqualAcrossRealms(evalJsExprInSandbox(expr, prelude), parsed)) {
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

function packHostI18nExactRows(code, { lzFn = '' } = {}) {
  let out = packStringArrayConst(code, 'EXACT_ROWS', { lzFn, tryTranspose: true });
  out = packStringArrayConst(out, 'PATTERN_ROWS', { lzFn, tryTranspose: true });
  return out;
}

function staticObjectRange(code, constName) {
  const marker = `const ${constName}=`;
  const start = code.indexOf(marker);
  if (start < 0) return null;
  const objStart = start + marker.length;
  if (code[objStart] !== '{') return null;
  let depth = 0;
  let quote = '';
  let objEnd = -1;
  for (let i = objStart; i < code.length; i += 1) {
    const c = code[i];
    if (quote) {
      if (c === '\\') { i += 1; continue; }
      if (c === quote) quote = '';
      continue;
    }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (c === '{') depth += 1;
    else if (c === '}') {
      depth -= 1;
      if (depth === 0) { objEnd = i + 1; break; }
    }
  }
  return objEnd < 0 ? null : { start, objStart, objEnd };
}

function packStaticJsonConst(code, constName, obj, bpePasses = 5) {
  if (!obj || typeof obj !== 'object') return code;
  const range = staticObjectRange(code, constName);
  if (!range) return code;
  const { objStart, objEnd } = range;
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

function packStaticCssConstInCode(code, constName, { useDict = false, runtimeCss = null, lzFn = '', protectLiterals = [] } = {}) {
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

  if (lzFn) {
    const lzCss = compressWithLzAscii(min, { protectLiterals });
    if (lzCss) {
      const lzExpr = `${lzFn}(${sqEsc(lzCss.esc)},${sqEsc(lzCss.encoded)})`;
      const litsOk = protectLiterals.every((lit) => !min.includes(lit) || lzExpr.includes(lit));
      if (litsOk && Buffer.byteLength(lzExpr, 'utf8') < Buffer.byteLength(replacement, 'utf8')) {
        const decPrelude = buildLzDecoderSource(lzFn);
        try {
          if (evalJsExprInSandbox(lzExpr, decPrelude) === min) {
            replacement = lzExpr;
            bestPrelude = decPrelude;
          }
        } catch {}
      }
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
  let depth = 0;
  let quote = '';
  let exprEnd = -1;
  for (let i = openPos; i < code.length; i += 1) {
    const c = code[i];
    if (quote) {
      if (c === '\\') { i += 1; continue; }
      if (c === quote) quote = '';
      continue;
    }
    if (c === "'" || c === '"' || c === '`') { quote = c; continue; }
    if (c === openCh) depth += 1;
    else if (c === closeCh) {
      depth -= 1;
      if (depth === 0) { exprEnd = i + 1; break; }
    }
  }
  return exprEnd < 0 ? null : { name: constName, start, exprStart, exprEnd };
}

function packFrozenGroupConst(code, constNames, runtimeMap = {}, { lzFn = '', deepFreeze = true, dropDeadConsts = [] } = {}) {
  if (!lzFn || !Array.isArray(constNames) || constNames.length < 2) return code;
  const ranges = [];
  const data = {};
  const freezeSpecs = {};
  for (const name of constNames) {
    const r = findFrozenConstRange(code, name);
    if (!r) continue;
    let val = runtimeMap?.[name];
    if (val === undefined || val === null) {
      try {
        val = evalJsExprInSandbox(code.slice(r.exprStart, r.exprEnd));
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
  const lz = compressWithLzAscii(rawJson);
  if (!lz) return code;

  const deepNames = ranges.map((r) => r.name).filter((n) => freezeSpecs[n]?.mode === 'deep');
  const arr2Names = ranges.map((r) => r.name).filter((n) => freezeSpecs[n]?.mode === 'array2');
  const shallowNames = ranges.map((r) => r.name).filter((n) => freezeSpecs[n]?.mode === 'shallow');
  const pathEntries = ranges
    .map((r) => [r.name, freezeSpecs[r.name]])
    .filter(([, spec]) => spec?.mode === 'paths' && spec.paths.length > 0);

  const steps = [`const d=JSON.parse(${lzFn}(${sqEsc(lz.esc)},${sqEsc(lz.encoded)}));`];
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
    const probeRes = evalUmdModuleInSandbox(out, buildLzDecoderSource(lzFn), { probePrototype: true });
    if (!probeRes?.protoClean) return code;
    const nextMod = probeRes.exports;
    // Also check exact init expression values + freeze parity for unexported constants
    const fgCheck = evalJsExprInSandbox(`(()=>{${initExpr}return _sagFg;})()`, buildLzDecoderSource(lzFn));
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

function packFrozenArrayConst(code, constName) {
  const marker = `const ${constName}=Object.freeze([`;
  const start = code.indexOf(marker);
  if (start < 0) return code;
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
  if (exprEnd < 0) return code;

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

function packFrozenObjectConst(code, constName, runtimeObj = null) {
  const marker = `const ${constName}=Object.freeze(`;
  const start = code.indexOf(marker);
  if (start < 0) return code;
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
  if (exprEnd < 0) return code;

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

function packI18nCopies(code, module, { lzFn = '' } = {}) {
  const names = ['PACKS', 'SAG_UI_PACKS', 'STATUS_COPY', 'SETTINGS_COPY', 'SETTINGS_ACTIONS', 'INTERACTION_COPY', 'QUEUE_COPY', 'RNAV_COPY', 'PL_UI_COPY', 'PACKS_EXTRA']
    .filter((name) => module[name] && typeof module[name] === 'object');
  const data = Object.fromEntries(names.map((name) => [name, module[name]]));
  const ranges = names.map((name) => ({ name, ...staticObjectRange(code, name) }));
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

  if (lzFn) {
    const lzPrelude = buildLzDecoderSource(lzFn);
    const sepCandidates = ['\u001e', '\u001f', '~', '^', '`', '|', '¦', '§', '¤', '¬'];
    const allCells = rows.map((r) => r.join('')).join('');
    const freeSeps = sepCandidates.filter((ch) => !allCells.includes(ch));
    if (freeSeps.length >= 2) {
      const [colSep, rowSep] = freeSeps;
      const flat = rows.map((r) => r.join(colSep)).join(rowSep);
      const lzRows = compressWithLzAscii(flat);
      if (lzRows) {
        const lzDecoded = `const _sagCopy=(()=>{const _r=${lzFn}(${sqEsc(lzRows.esc)},${sqEsc(lzRows.encoded)}).split(${sqEsc(rowSep)}).map(s=>s.split(${sqEsc(colSep)})),p={};let k,c;for(const [id,...v] of _r){if(${JSON.stringify(names)}.includes(id)){c=p[id]={};k=v;}else c[id]=k.length?Object.fromEntries(k.map((x,i)=>[x,v[i]])):v[0];}return p;})();`;
        if (Buffer.byteLength(lzDecoded) < Buffer.byteLength(shared)) {
          try {
            const restored = evalUmdModuleInSandbox(lzDecoded + 'module.exports=_sagCopy;', lzPrelude);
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

function compactCorePart(part, opts = {}) {
  const lzFn = opts?.lzFn || '';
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
      protectLiterals: ['calc(100% + 10px)'],
    });
  } else if (part.file === 'prompt-queue.js') {
    code = packStaticCssConstInCode(code, 'QUEUE_CSS', { useDict: true, lzFn });
  } else if (part.file === 'status-pill.js') {
    code = packStaticCssConstInCode(code, 'PRISM_SHADOW_CSS', { useDict: true, lzFn });
  } else if (part.file === 'prompt-library.js') {
    const grouped = packFrozenGroupConst(
      code,
      ['BUILTIN_SLASH_ITEMS', 'NOV_PLAYBOOK_ITEMS', 'BUILTIN_TEMPLATES'],
      null,
      { lzFn, deepFreeze: true }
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
      { lzFn, deepFreeze: true }
    );
    if (grouped !== code) {
      code = grouped;
    } else {
      code = packFrozenArrayConst(code, 'NOV_MODULES_META');
      code = packFrozenArrayConst(code, 'NOV_PRESETS_META');
      code = packFrozenObjectConst(code, 'NOV_MODULE_CATEGORIES');
    }
  } else if (part.file === 'coexist.js') {
    const coNames = ['MODULE_CATALOG', 'MODULE_GROUPS', 'MODULE_META', 'DEFAULT_CONFIG', 'PRESETS'];
    const grouped = packFrozenGroupConst(code, coNames, null, { lzFn, deepFreeze: true });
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
      { lzFn, deepFreeze: true }
    );
  } else if (part.file === 'prism-bridge.js') {
    code = packFrozenGroupConst(
      code,
      ['THRESHOLD_PRESETS', 'STALL_PRESETS', 'SUBTAB_IDS', 'LEGACY_TAB_MAP', 'SETTINGS_INDEX'],
      null,
      { lzFn, deepFreeze: false }
    );
  } else if (part.file === 'safe-auto-accept.js') {
    code = packFrozenObjectConst(code, 'POLICY_PRESETS');
  } else if (part.file === 'host-i18n-packs.js') {
    code = packHostI18nExactRows(code, { lzFn });
    code = packFrozenGroupConst(code, ['META', 'KEEP_UNTRANSLATED_EXACT'], null, { lzFn, deepFreeze: true });
  } else if (part.file === 'i18n.js') {
    try {
      const i18nMod = evalUmdModuleInSandbox(part.code);
      code = packI18nCopies(code, i18nMod, { lzFn });
    } catch {}
  }
  return code;
}

function stripBrowserUmdShell(code) {
  const m2 = code.match(
    /^\(function\(root,factory\)\{if\(typeof module==='object'&&module\.exports\)\{module\.exports=factory\(root\);\}else\{root\.([A-Za-z0-9_$]+)=factory\(root\);root\.([A-Za-z0-9_$]+)=root\.\1;\}\s*\}\)\(typeof globalThis!=='undefined'\?globalThis:typeof window!=='undefined'\?window:this,(function\([A-Za-z0-9_$]*\)\{[\s\S]*\})\s*\);?$/
  );
  let out = code;
  if (m2) {
    out = `_u(${m2[3]},'${m2[1]}','${m2[2]}')`;
  } else {
    const m1 = code.match(
      /^\(function\(root,factory\)\{if\(typeof module==='object'&&module\.exports\)\{?module\.exports=factory\((?:root)?\);\}?else\{?root\.([A-Za-z0-9_$]+)=factory\((?:root)?\);\}?\s*\}\)\(typeof globalThis!=='undefined'\?globalThis:typeof window!=='undefined'\?window:this,(function\([A-Za-z0-9_$]*\)\{[\s\S]*\})\s*\);?$/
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
  if ((quote !== "'" && quote !== '"') || rawToken[rawToken.length - 1] !== quote) return null;
  let out = '';
  for (let i = 1; i < rawToken.length - 1; i += 1) {
    const ch = rawToken[i];
    if (ch === '\n' || ch === '\r' || ch === '\u2028' || ch === '\u2029') return null;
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
  if (out.length < 9 || out.length > 180) return null;
  if (out === 'use strict' || out === 'use asm' || out.includes('\u0000')) return null;
  for (let i = 0; i < out.length; i += 1) {
    const code = out.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < out.length ? out.charCodeAt(i + 1) : 0;
      if (next < 0xdc00 || next > 0xdfff) return null;
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return null;
    }
  }
  return out;
}

const HOIST_ALLOW_PREV_SIG = new Set(['=', '(', '[', ',', '?', ':', '!', '&', '|', '+']);
const HOIST_ALLOW_PREV_IDENT = new Set(['return', 'throw', 'typeof', 'void', 'yield', 'await']);
const HOIST_ALLOW_NEXT_SIG = new Set([',', ')', ']', ';', '}', '+', '=', '!', '&', '|', '?', '<', '>', '.', '\n']);

function hoistSharedStringLiterals(body, { lzFn = '' } = {}) {
  if (typeof body !== 'string' || body.length < 1024) return { body, poolStmt: '' };

  let mode = 'code';
  let inRegexClass = false;
  const tplStack = [];
  const lex = createJsLexTracker();
  const { state: st, canStartRegex, markExprEnd, onSpaceOrNewline, onPunct } = lex;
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
      if (ch === '\n') {
        if (pendingStr && !pendingStr.nextSigChar) pendingStr.nextSigChar = '\n';
        mode = 'code';
        st.prevPlusMinus = null;
      }
      continue;
    }
    if (mode === 'blockComment') {
      if (ch === '*' && next === '/') {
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
    if (ch === ' ' || ch === '\t') {
      onSpaceOrNewline(recordIdent);
      continue;
    }
    if (ch === '\n') {
      onSpaceOrNewline(recordIdent);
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
    if (isIdentChar(ch)) {
      if (!st.curIdent) st.curIdentIsProp = st.lastSigChar === '.';
      st.curIdent += ch;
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
    if (occ.prevIdent) {
      if (occ.prevIdentIsProp || !HOIST_ALLOW_PREV_IDENT.has(occ.prevIdent)) continue;
    } else if (!HOIST_ALLOW_PREV_SIG.has(occ.prevSig)) {
      continue;
    }
    const val = decodeSafeJsStringLiteral(occ.raw);
    if (val === null) continue;
    let g = groups.get(val);
    if (!g) {
      g = { val, occs: [], rawBytesSum: 0 };
      groups.set(val, g);
    }
    g.occs.push(occ);
    g.rawBytesSum += occ.rawLen;
  }

  const ranked = [...groups.values()]
    .map((g) => {
      const itemCost = Buffer.byteLength(JSON.stringify(g.val), 'utf8') + 1;
      const estNet = g.rawBytesSum - g.occs.length * 6 - itemCost;
      return { ...g, itemCost, estNet };
    })
    .filter((g) => g.occs.length >= 2 && g.estNet > 4)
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
      return realNet > 2;
    });
  }
  if (selected.length === 0) return { body, poolStmt: '' };

  const poolValues = selected.map((g) => g.val);
  const poolJson = JSON.stringify(poolValues);
  let poolStmt = `const ${poolVar}=${poolJson};`;
  if (lzFn && poolJson.length >= 120) {
    const lz = compressWithLzAscii(poolJson);
    if (lz) {
      const lzStmt = `const ${poolVar}=JSON.parse(${lzFn}(${sqEsc(lz.esc)},${sqEsc(lz.encoded)}));`;
      if (Buffer.byteLength(lzStmt, 'utf8') < Buffer.byteLength(poolStmt, 'utf8')) {
        poolStmt = lzStmt;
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
    const checkSrc = `${lzFn && poolStmt.includes(`${lzFn}(`) ? buildLzDecoderSource(lzFn) + '\n' : ''}${poolStmt}\n${hoistedBody}`;
    new vm.Script(checkSrc);
  } catch {
    return { body, poolStmt: '' };
  }

  return { body: hoistedBody, poolStmt };
}

function combineCoreParts(parts, useCompact) {
  const lzFn = useCompact ? '_sagLz' : '';
  const bodyParts = parts.map((p) => {
    if (!useCompact) return `/* ${p.file} */\n${p.code}`;
    const c = compactCorePart(p, { lzFn });
    return stripBrowserUmdShell(c);
  });
  let body = bodyParts.join('\n;\n');
  if (!useCompact) return body;
  const hoisted = hoistSharedStringLiterals(body, { lzFn });
  body = hoisted.body;
  const prelude = [];
  const needsLz = body.includes(`${lzFn}(`) || (hoisted.poolStmt && hoisted.poolStmt.includes(`${lzFn}(`));
  if (needsLz) prelude.push(buildLzDecoderSource(lzFn));
  if (hoisted.poolStmt) prelude.push(hoisted.poolStmt);
  if (body.includes('_u(') || body.includes('_d;')) {
    prelude.push(
      "const _r=typeof globalThis!=='undefined'?globalThis:typeof window!=='undefined'?window:this,_d=k=>_r[k]||null,_u=(f,...ks)=>{const a=f(_r);if(typeof module==='object'&&module.exports)module.exports=a;else for(const k of ks)_r[k]=a;};"
    );
  }
  return prelude.length ? `${prelude.join('\n')}\n${body}` : body;
}

export function computeCoreHash(parts = readCoreSources(), opts = {}) {
  const useCompact = opts.compact !== false;
  const combined = combineCoreParts(parts, useCompact);
  return crypto.createHash('sha256').update(combined).digest('hex').slice(0, 16);
}

export function buildInjectExpression(config = null, opts = {}) {
  const parts = Array.isArray(opts.parts) ? opts.parts : readCoreSources();
  const useCompact = opts.compact !== false;
  const combined = combineCoreParts(parts, useCompact);
  const codeHash = crypto.createHash('sha256').update(combined).digest('hex').slice(0, 16);
  const cfgJson = JSON.stringify(config && typeof config === 'object' ? config : null);
  const sourceJson = JSON.stringify(typeof opts.source === 'string' && opts.source ? opts.source : 'standalone');

  const resolvedExtLoc = opts.deferExtPack
    ? null
    : resolveInjectExtLocale(
        opts.extLocale ?? (config && typeof config === 'object' ? config.hostI18nLocale : null),
        opts.navigatorLang || ''
      );
  const extPack = resolvedExtLoc ? readExtendedPackFile(resolvedExtLoc) : null;
  let extPrelude = '';
  if (extPack) {
    const compactPatterns = Array.isArray(extPack.patterns)
      ? extPack.patterns.map((p) => (p?.flags && p.flags !== 'i' ? [p.source, p.replace, p.flags] : [p?.source || '', p?.replace || '']))
      : [];
    const exactObj = extPack.exact && typeof extPack.exact === 'object' ? extPack.exact : {};
    const packedExact = packExtExactLossless(exactObj);
    let packedPrelude = '';
    if (packedExact) {
      const metaJson = JSON.stringify({ locale: extPack.meta?.locale || resolvedExtLoc });
      const dictSrc = encodeDictLiteral(packedExact.d);
      const patSrc = JSON.stringify(compactPatterns);
      const candidatePrelude = `(()=>{const _k=${sqEsc(packedExact.k)},_d=${dictSrc},_p=${patSrc};let _s=${sqEsc(packedExact.s)};for(let i=_d.length-1;i>=0;i--)_s=_s.split(_k[i]).join(_d[i]);window.__agSagExtPacks=window.__agSagExtPacks||{};window.__agSagExtPacks[${JSON.stringify(resolvedExtLoc)}]={meta:${metaJson},exact:JSON.parse(_s),patterns:_p.map(x=>({source:x[0],flags:x[2]||'i',replace:x[1]}))};})();`;
      try {
        const probeBox = { window: {} };
        vm.runInNewContext(candidatePrelude, probeBox, { timeout: 2000 });
        if (deepEqualAcrossRealms(probeBox.window.__agSagExtPacks?.[resolvedExtLoc]?.exact, exactObj)) {
          packedPrelude = candidatePrelude;
        }
      } catch {}
    }
    if (packedPrelude) {
      extPrelude = packedPrelude;
    } else {
      const wirePack = {
        meta: { locale: extPack.meta?.locale || resolvedExtLoc },
        exact: exactObj,
        p: compactPatterns,
      };
      extPrelude = `(()=>{const _w=${JSON.stringify(wirePack)};window.__agSagExtPacks=window.__agSagExtPacks||{};window.__agSagExtPacks[${JSON.stringify(resolvedExtLoc)}]={meta:_w.meta,exact:_w.exact,patterns:_w.p.map(x=>({source:x[0],flags:x[2]||'i',replace:x[1]}))};})();`;
    }
  }

  return `(() => {
  try {
    if (window.self !== window.top) return { ok: false, status: 'skipped-subframe' };
  } catch {
    return { ok: false, status: 'skipped-subframe' };
  }
  const targetHash = ${JSON.stringify(codeHash)};
  const bootCfg = ${cfgJson};
  const source = ${sourceJson};
  const respectManualRemove = ${JSON.stringify(Boolean(opts.respectManualRemove))};
  const curOwner = window.__agSagOwner || window.__agSessionGuardOwner;
  if (curOwner && curOwner !== source) {
    return { ok: true, yielded: true, owner: curOwner, codeHash: targetHash, brand: 'agy-Sag' };
  }
  if (respectManualRemove && window.__agSagManuallyRemoved) {
    return { ok: true, yielded: true, removedByUser: true, codeHash: targetHash, brand: 'agy-Sag' };
  }
  try { delete window.__agSagManuallyRemoved; } catch {}
  ${extPrelude}
  const prev = window.__agSag || window.__agSessionGuard;
  if (prev && !prev.getDebugState?.()?.destroyed && prev.__agSgHash === targetHash) {
    if (typeof prev.syncExtPacks === 'function') prev.syncExtPacks();
    if (bootCfg && typeof prev.updateConfig === 'function') prev.updateConfig(bootCfg);
    if (typeof prev.evaluateNow === 'function') void prev.evaluateNow();
    return { ok: true, reused: true, codeHash: targetHash, brand: 'agy-Sag' };
  }
  ${combined}
  const api = (window.__agSagCore || window.__agSgCore)?.mountSag?.({
    win: window,
    doc: document,
    source,
    ...(bootCfg ? { config: bootCfg } : {}),
  }) || (window.__agSagCore || window.__agSgCore)?.mountSessionGuard?.({
    win: window,
    doc: document,
    source,
    ...(bootCfg ? { config: bootCfg } : {}),
  });
  if (api) api.__agSgHash = targetHash;
  return { ok: Boolean(api), yielded: Boolean(api?.yielded), codeHash: targetHash, brand: 'agy-Sag', version: api?.version || '1.7.2' };
})()`;
}
