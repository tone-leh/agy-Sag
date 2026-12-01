/**
 * Automated release & CI quality gates:
 *   1. 4-point version alignment (package.json, plugin.json, packages/core/index.js VERSION, bundle fallback, optional git tag)
 *   2. CLI static dependency isolation (zero static workbench imports anywhere inside cli/)
 *   3. Bundle hygiene & byte budget gates (zero :has(), zero .ag-cs-, zero eval(), ruDefer < 960,000 B, ruSync <= 1,540,000 B, VM clean mount/destroy)
 *   4. Isolated staged installation smoke (copy to spaced temp dir without workbench/, run --help / presets --json / i18n validate / missing workbench check under isolated cwd & HOME)
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { buildInjectExpression } from '../bundle.mjs';
import {
  canStartPrivateIdentAt,
  createJsLexTracker,
  isCodeSpace,
  isIdentChar,
  isLineTerminator,
  isSpreadAt,
  readIdentUnitAt,
  readUnicodeIdentEscape,
} from '../bundle/js-lexer.mjs';
import { isCliEntry } from '../platform-utils.mjs';
import { resolveRepoRoot } from '../shared/paths.mjs';
import { installLocalPlugin } from './plugin-installer.mjs';

const require = createRequire(import.meta.url);
const REPO_ROOT = resolveRepoRoot(import.meta.url);

export const RU_DEFER_MAX_BYTES = 960_000;
export const RU_SYNC_MAX_BYTES = 1_540_000;

function collectMjsFiles(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === '.git') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) collectMjsFiles(full, out);
    else if (ent.isFile() && ent.name.endsWith('.mjs')) out.push(full);
  }
  return out;
}

function decodeJsStringEscapes(rawLit) {
  return String(rawLit || '').replace(/\\(\r\n|[\n\r\u2028\u2029]|x[0-9a-fA-F]{2}|u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|.)/g, (_full, seq) => {
    if (seq === '\r\n' || seq === '\n' || seq === '\r' || seq === '\u2028' || seq === '\u2029') return '';
    if (seq.startsWith('x')) return String.fromCharCode(parseInt(seq.slice(1), 16));
    if (seq.startsWith('u{')) return String.fromCodePoint(parseInt(seq.slice(2, -1), 16));
    if (seq.startsWith('u')) return String.fromCharCode(parseInt(seq.slice(1), 16));
    if (seq === 'n') return '\n';
    if (seq === 'r') return '\r';
    if (seq === 't') return '\t';
    return seq;
  });
}

function scanWorkbenchSpecifiers(src) {
  const input = String(src || '');
  const n = input.length;
  const tokens = []; // { type: 'id' | 'str' | 'punct' | 'regex', val: string }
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
  const tplBraceDepths = [];
  let i = 0;

  const consumeTemplateChunk = (isResume = false) => {
    let raw = '';
    while (i < n) {
      const c = input[i];
      if (c === '\\' && i + 1 < n) {
        if (input[i + 1] === '\r' && input[i + 2] === '\n') {
          i += 3;
          continue;
        }
        if (isLineTerminator(input[i + 1])) {
          i += 2;
          continue;
        }
        raw += c + input[i + 1];
        i += 2;
        continue;
      }
      if (c === '$' && input[i + 1] === '{') {
        i += 2;
        if (!isResume || raw) tokens.push({ type: 'str', val: decodeJsStringEscapes(raw) });
        tplBraceDepths.push(1);
        tokens.push({ type: 'punct', val: '${' });
        st.lastSigChar = '{';
        st.lastIdent = '';
        st.lastIdentIsProp = false;
        st.curIdent = '';
        st.curIdentIsProp = false;
        st.lastTokenWasExprEnd = false;
        st.prevPlusMinus = null;
        return;
      }
      if (c === '`') {
        i += 1;
        break;
      }
      raw += c;
      i += 1;
    }
    if (!isResume) {
      tokens.push({ type: 'str', val: decodeJsStringEscapes(raw) });
    }
    markExprEnd(')');
  };

  while (i < n) {
    const ch = input[i];
    const next = input[i + 1];
    // Whitespace / line terminators
    if (isLineTerminator(ch) || isCodeSpace(ch)) {
      onSpaceOrNewline(isLineTerminator(ch));
      i += 1;
      continue;
    }
    // Single-line comment terminates at LF, CR, U+2028, or U+2029 per ECMAScript spec
    if (ch === '/' && next === '/') {
      flushIdent();
      st.prevPlusMinus = null;
      i += 2;
      while (i < n && !isLineTerminator(input[i])) i += 1;
      continue;
    }
    // Block comment
    if (ch === '/' && next === '*') {
      flushIdent();
      st.prevPlusMinus = null;
      i += 2;
      let bcHasNewline = false;
      while (i < n && !(input[i] === '*' && input[i + 1] === '/')) {
        if (isLineTerminator(input[i])) bcHasNewline = true;
        i += 1;
      }
      if (bcHasNewline) onSpaceOrNewline(true);
      i += 2;
      continue;
    }
    // Slash: regex literal vs division operator using shared JS lexical tracker
    if (ch === '/') {
      flushIdent();
      if (canStartRegex()) {
        i += 1;
        let inClass = false;
        while (i < n) {
          const rc = input[i];
          if (rc === '\\' && i + 1 < n) {
            i += 2;
            continue;
          }
          if (rc === '[') {
            inClass = true;
          } else if (rc === ']') {
            inClass = false;
          } else if (rc === '/' && !inClass) {
            i += 1;
            while (i < n && /[A-Za-z]/.test(input[i])) i += 1;
            break;
          } else if (isLineTerminator(rc)) {
            break;
          }
          i += 1;
        }
        tokens.push({ type: 'regex', val: '' });
        markExprEnd(')');
        continue;
      }
      tokens.push({ type: 'punct', val: '/' });
      onPunct('/', i);
      i += 1;
      continue;
    }
    // String literals (decoding JS line continuations & escapes)
    if (ch === "'" || ch === '"') {
      flushIdent();
      beginStringLiteral();
      const q = ch;
      let raw = '';
      i += 1;
      while (i < n) {
        const c = input[i];
        if (c === '\\' && i + 1 < n) {
          if (input[i + 1] === '\r' && input[i + 2] === '\n') {
            i += 3;
            continue;
          }
          if (isLineTerminator(input[i + 1])) {
            i += 2;
            continue;
          }
          raw += c + input[i + 1];
          i += 2;
          continue;
        }
        if (c === q) {
          i += 1;
          break;
        }
        raw += c;
        i += 1;
      }
      tokens.push({ type: 'str', val: decodeJsStringEscapes(raw) });
      markExprEnd(q);
      continue;
    }
    // Template literal
    if (ch === '`') {
      flushIdent();
      st.containers[st.containers.length - 1].fieldInitBreakCandidate = false;
      i += 1;
      consumeTemplateChunk(false);
      continue;
    }
    // Private identifier (e.g. `this.#in / 2`, `#𐐀 in o`, or `this.#\u{61}in / 2`)
    const readIdentWordAt = (startPos, prefix = '') => {
      let cur = startPos;
      let word = prefix;
      while (cur < n) {
        if (input[cur] === '\\' && input[cur + 1] === 'u') {
          const dec = readUnicodeIdentEscape(input, cur);
          if (!dec || !isIdentChar(dec.ch)) break;
          word += dec.ch;
          cur = dec.endIdx + 1;
          continue;
        }
        const u = readIdentUnitAt(input, cur);
        if (!u) break;
        word += u.unit;
        cur += u.step;
      }
      return { word, nextPos: cur };
    };
    if (canStartPrivateIdentAt(input, i)) {
      flushIdent();
      beginPrivateIdent();
      const { word, nextPos } = readIdentWordAt(i + 1, '#');
      st.curIdent = word;
      flushIdent();
      tokens.push({ type: 'id', val: word });
      i = nextPos;
      continue;
    }
    // Identifier / keyword (reusing JS lexer ident, unicode escape & property tracking)
    const firstIdentUnit = readIdentUnitAt(input, i);
    const firstEscUnit =
      !firstIdentUnit && ch === '\\' && next === 'u' ? readUnicodeIdentEscape(input, i) : null;
    if ((firstIdentUnit && !/[0-9]/.test(ch)) || (firstEscUnit && isIdentChar(firstEscUnit.ch))) {
      st.curIdentIsProp = st.lastSigChar === '.';
      const { word, nextPos } = readIdentWordAt(i, '');
      st.curIdent = word;
      flushIdent();
      tokens.push({ type: 'id', val: word });
      i = nextPos;
      continue;
    }
    // Template expression brace balance
    if (ch === '{' && tplBraceDepths.length > 0) {
      tplBraceDepths[tplBraceDepths.length - 1] += 1;
    } else if (ch === '}' && tplBraceDepths.length > 0) {
      tplBraceDepths[tplBraceDepths.length - 1] -= 1;
      if (tplBraceDepths[tplBraceDepths.length - 1] === 0) {
        tplBraceDepths.pop();
        flushIdent();
        i += 1;
        tokens.push({ type: 'punct', val: '}' });
        consumeTemplateChunk(true);
        continue;
      }
    }
    if (isSpreadAt(input, i)) {
      flushIdent();
      tokens.push({ type: 'punct', val: '...' });
      onPunct('...', i);
      i += 3;
      continue;
    }
    tokens.push({ type: 'punct', val: ch });
    onPunct(ch, i);
    i += 1;
  }

  let hasStatic = false;
  let hasDynamic = false;
  const hasWorkbenchRef = (spec) => /(?:^|[\\/])workbench(?:[\\/]|$)/.test(String(spec || '').replace(/\\/g, '/'));

  for (let idx = 0; idx < tokens.length; idx += 1) {
    const t = tokens[idx];
    if (t.type !== 'id') continue;

    // 1) Dynamic import('...') vs static side-effect import '...' vs static import/export ... from '...'
    if (t.val === 'import') {
      const nextTok = tokens[idx + 1];
      if (nextTok?.type === 'punct' && nextTok.val === '(') {
        const argTok = tokens[idx + 2];
        if (argTok?.type === 'str' && hasWorkbenchRef(argTok.val)) {
          hasDynamic = true;
        }
        continue;
      }
      if (nextTok?.type === 'str') {
        if (hasWorkbenchRef(nextTok.val)) hasStatic = true;
        continue;
      }
      // Scan forward until statement end (`;`) or EOF for `from '...'`
      for (let j = idx + 1; j < tokens.length; j += 1) {
        if (tokens[j].type === 'punct' && tokens[j].val === ';') break;
        if (tokens[j].type === 'id' && tokens[j].val === 'from' && tokens[j + 1]?.type === 'str') {
          if (hasWorkbenchRef(tokens[j + 1].val)) hasStatic = true;
          break;
        }
      }
    } else if (t.val === 'export') {
      for (let j = idx + 1; j < tokens.length; j += 1) {
        if (tokens[j].type === 'punct' && (tokens[j].val === ';' || tokens[j].val === '{' || tokens[j].val === '(')) {
          if (tokens[j].val === ';' || tokens[j].val === '(') break;
          // Skip brace list { a, b } before `from`
          if (tokens[j].val === '{') {
            while (j < tokens.length && !(tokens[j].type === 'punct' && tokens[j].val === '}')) j += 1;
            continue;
          }
        }
        if (tokens[j].type === 'id' && tokens[j].val === 'from' && tokens[j + 1]?.type === 'str') {
          if (hasWorkbenchRef(tokens[j + 1].val)) hasStatic = true;
          break;
        }
        if (tokens[j].type === 'id' && (tokens[j].val === 'const' || tokens[j].val === 'let' || tokens[j].val === 'function' || tokens[j].val === 'class' || tokens[j].val === 'default' || tokens[j].val === 'async')) {
          break;
        }
      }
    } else if (t.val === 'require') {
      if (tokens[idx + 1]?.type === 'punct' && tokens[idx + 1].val === '(' && tokens[idx + 2]?.type === 'str') {
        if (hasWorkbenchRef(tokens[idx + 2].val)) hasStatic = true;
      }
    }
  }
  return { hasStatic, hasDynamic };
}

export function verifyVersionAlignment(repoRoot = REPO_ROOT, expectedTag = '') {
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
  const plugin = JSON.parse(fs.readFileSync(path.join(repoRoot, 'plugin.json'), 'utf8'));
  const coreMod = require(path.join(repoRoot, 'packages', 'core', 'index.js'));
  const injectedExpr = buildInjectExpression(null, { source: 'standalone', deferExtPack: true, repoRoot });
  const versionFallbackMatch = injectedExpr.match(
    /version:\s*(?:api\s*\?\.\s*version|[^,}\n]+)\s*\|\|\s*(?:'([^']+)'|"([^"]+)")/
  );
  const bundleFallback = versionFallbackMatch ? (versionFallbackMatch[1] || versionFallbackMatch[2]) : '';
  if (!bundleFallback) {
    throw new Error('Failed to extract real fallback version literal from buildInjectExpression output');
  }

  const versions = {
    packageJson: String(pkg?.version || '').trim(),
    pluginJson: String(plugin?.version || '').trim(),
    coreIndex: String(coreMod?.VERSION || '').trim(),
    bundleFallback: String(bundleFallback || '').trim(),
  };

  if (!versions.packageJson || !/^\d+\.\d+\.\d+$/.test(versions.packageJson)) {
    throw new Error(`Invalid package.json version (strict semver X.Y.Z required): ${versions.packageJson}`);
  }
  for (const [k, v] of Object.entries(versions)) {
    if (v !== versions.packageJson) {
      throw new Error(`Version mismatch: packageJson=${versions.packageJson}, ${k}=${v}`);
    }
  }
  if (expectedTag) {
    if (!/^v\d+\.\d+\.\d+$/.test(expectedTag)) {
      throw new Error(`Invalid release tag format (expected exact vX.Y.Z): ${expectedTag}`);
    }
    const tagVer = expectedTag.slice(1);
    if (tagVer !== versions.packageJson) {
      throw new Error(`Tag version mismatch: expectedTag=${expectedTag}, packageJson=${versions.packageJson}`);
    }
  }
  if (pkg.dependencies && Object.keys(pkg.dependencies).length > 0) {
    throw new Error(`Zero-dependency invariant violated: dependencies=${Object.keys(pkg.dependencies).join(',')}`);
  }
  return versions;
}

export function verifyCliWorkbenchIsolation(repoRoot = REPO_ROOT) {
  const cliDir = path.join(repoRoot, 'cli');
  const files = collectMjsFiles(cliDir);
  const violations = [];

  for (const f of files) {
    const rel = path.relative(repoRoot, f).replace(/\\/g, '/');
    const scan = scanWorkbenchSpecifiers(fs.readFileSync(f, 'utf8'));
    if (scan.hasStatic) {
      violations.push(`${rel}: static workbench import/require`);
      continue;
    }
    if (rel !== 'cli/sag-cli.mjs' && scan.hasDynamic) {
      violations.push(`${rel}: unexpected dynamic workbench import`);
    }
  }
  if (violations.length > 0) {
    throw new Error(`CLI-workbench isolation violated:\n${violations.join('\n')}`);
  }
  return { checkedFiles: files.length };
}

export function verifyBundleHygieneAndSize(repoRoot = REPO_ROOT) {
  const ruDefer = buildInjectExpression({ hostI18nLocale: 'ru', modules: { hostI18n: true } }, {
    source: 'standalone',
    extLocale: 'ru',
    deferExtPack: true,
    repoRoot,
  });
  const ruSync = buildInjectExpression({ hostI18nLocale: 'ru', modules: { hostI18n: true } }, {
    source: 'standalone',
    extLocale: 'ru',
    deferExtPack: false,
    repoRoot,
  });

  const ruDeferBytes = Buffer.byteLength(ruDefer, 'utf8');
  const ruSyncBytes = Buffer.byteLength(ruSync, 'utf8');
  if (ruDeferBytes >= RU_DEFER_MAX_BYTES) {
    throw new Error(`Bundle size gate failed: ruDefer=${ruDeferBytes} B >= ${RU_DEFER_MAX_BYTES} B`);
  }
  if (ruSyncBytes > RU_SYNC_MAX_BYTES) {
    throw new Error(`Bundle size gate failed: ruSync=${ruSyncBytes} B > ${RU_SYNC_MAX_BYTES} B`);
  }

  const stylesPath = path.join(repoRoot, 'packages', 'core', 'styles.js');
  try {
    delete require.cache[require.resolve(stylesPath)];
  } catch {}
  const stylesMod = require(stylesPath);
  const coreCss = String(stylesMod?.CORE_CSS || stylesMod?.CSS_TEXT || stylesMod?.STYLES_CSS || '');
  if (coreCss.length < 100) {
    throw new Error('Failed to load non-empty CORE_CSS from packages/core/styles.js');
  }
  const cssParts = [coreCss];
  const collectedStyleText = [];

  const noop = () => {};
  const byId = new Map();
  const mkNode = (tag) => {
    const node = {
      tagName: String(tag || 'DIV').toUpperCase(),
      nodeType: 1,
      className: '',
      style: {},
      attributes: new Map(),
      children: [],
      parentNode: null,
      get parentElement() { return this.parentNode; },
      _id: '',
      _textContent: '',
      get id() { return this._id; },
      set id(v) {
        if (this._id && byId.get(this._id) === this) byId.delete(this._id);
        this._id = String(v ?? '');
        this.attributes.set('id', this._id);
        if (this._id) byId.set(this._id, this);
      },
      get lang() { return this.attributes.get('lang') ?? ''; },
      set lang(v) {
        this.attributes.set('lang', String(v ?? ''));
      },
      get textContent() { return this._textContent; },
      set textContent(v) {
        this._textContent = String(v ?? '');
        if (this.tagName === 'STYLE') collectedStyleText.push(this._textContent);
      },
      setAttribute(k, v) {
        const key = String(k);
        const val = String(v ?? '');
        this.attributes.set(key, val);
        if (key === 'id') {
          if (this._id && byId.get(this._id) === this) byId.delete(this._id);
          this._id = val;
          if (val) byId.set(val, this);
        }
      },
      getAttribute(k) { return this.attributes.get(String(k)) ?? null; },
      removeAttribute(k) {
        const key = String(k);
        this.attributes.delete(key);
        if (key === 'id' && this._id && byId.get(this._id) === this) {
          byId.delete(this._id);
          this._id = '';
        }
      },
      appendChild(c) {
        if (!c) return c;
        c.parentNode = this;
        this.children.push(c);
        if (c.id) byId.set(c.id, c);
        return c;
      },
      removeChild(c) {
        this.children = this.children.filter((x) => x !== c);
        if (c && c.parentNode === this) c.parentNode = null;
        if (c?.id && byId.get(c.id) === c) byId.delete(c.id);
        return c;
      },
      remove() {
        if (this.parentNode) this.parentNode.removeChild(this);
        else if (this._id && byId.get(this._id) === this) byId.delete(this._id);
      },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      addEventListener: noop,
      removeEventListener: noop,
      closest() { return null; },
      contains() { return false; },
    };
    return node;
  };
  const rootHtmlEl = mkNode('html');
  rootHtmlEl.lang = 'en';
  const doc = {
    documentElement: rootHtmlEl,
    head: mkNode('head'),
    body: mkNode('body'),
    createElement: mkNode,
    getElementById: (id) => byId.get(String(id)) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: noop,
    removeEventListener: noop,
  };
  const hostHtmlNode = mkNode('div');
  hostHtmlNode.id = 'host-html-root';
  const hostHeadNode = mkNode('style');
  hostHeadNode.id = 'host-base-style';
  const hostBodyNode = mkNode('div');
  hostBodyNode.id = 'host-app-shell';
  doc.documentElement.appendChild(hostHtmlNode);
  doc.documentElement.setAttribute('data-host-shell', '1');
  doc.head.appendChild(hostHeadNode);
  doc.body.appendChild(hostBodyNode);
  doc.body.setAttribute('data-host-body', '1');

  const hostNodes = [
    [doc.documentElement, 'html'],
    [doc.head, 'head'],
    [doc.body, 'body'],
    [hostHtmlNode, 'host-html-root'],
    [hostHeadNode, 'host-base-style'],
    [hostBodyNode, 'host-app-shell'],
  ];
  const initialSnapshots = new Map(
    hostNodes.map(([n]) => [
      n,
      {
        id: String(n.id || ''),
        lang: String(n.lang || ''),
        attrs: new Map(n.attributes),
        className: String(n.className || ''),
        textContent: String(n.textContent || ''),
        styles: new Map(
          Object.entries(n.style || {})
            .filter(([, v]) => String(v ?? '') !== '')
            .map(([k, v]) => [k, String(v)])
        ),
      },
    ])
  );

  const sandbox = {
    document: doc,
    navigator: { language: 'en' },
    addEventListener: noop,
    removeEventListener: noop,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    console,
    eval: () => { throw new Error('FORBIDDEN_EVAL'); },
    Function: () => { throw new Error('FORBIDDEN_FUNCTION'); },
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.top = sandbox;
  sandbox.globalThis = sandbox;

  const expectedVersion = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8')).version;
  const mountRes = vm.runInNewContext(ruDefer, sandbox, { timeout: 5000 });
  if (!mountRes?.ok || !sandbox.__agSag || mountRes.version !== expectedVersion) {
    throw new Error(`Bundle VM mount check failed (ok=${mountRes?.ok}, version=${mountRes?.version}, expected=${expectedVersion})`);
  }
  const themeUpdate = sandbox.__agSag.updateConfig?.({ themePreset: 'obsidian-prism', modules: { themeStudio: true } });
  const liveCfg = sandbox.__agSag.getConfig?.();
  const themeStyleEl = doc.getElementById('ag-sag-theme-css');

  // Lexer-safe CSS comment + quoted string stripper & CSS escape decoder:
  // normalizes CSS newlines (`\r\n`/`\r`/`\f` -> `\n`) per CSS Syntax 3 §3.3, preserves `\`-escaped quotes
  // outside strings (`\"`), stops unescaped bad-strings on newlines, emits two spaces for `/*...*/` so
  // `\67/**/round` stays two separate tokens instead of merging via hex escape space, and prevents `"x"--prop` spoofs.
  const normalizeCssBreaks = (str) =>
    String(str || '').replace(/\r\n?/g, '\n').replace(/\f/g, '\n').replace(/\u0000/g, '\uFFFD');

  const stripCssCommentsAndStrings = (rawCss) => {
    const src = normalizeCssBreaks(rawCss);
    let out = '';
    for (let idx = 0; idx < src.length; idx += 1) {
      const c = src[idx];
      if (c === '\\') {
        out += c;
        if (idx + 1 < src.length) {
          out += src[idx + 1];
          idx += 1;
        }
        continue;
      }
      if (c === "'" || c === '"') {
        const q = c;
        idx += 1;
        while (idx < src.length && src[idx] !== q) {
          if (src[idx] === '\\') {
            idx += 1;
            idx += 1;
            continue;
          }
          if (src[idx] === '\n') {
            idx -= 1;
            break;
          }
          idx += 1;
        }
        // Emit non-whitespace string sentinel so `"x"--background:red` never morphs into `--background:red`
        out += '""';
        continue;
      }
      if (c === '/' && src[idx + 1] === '*') {
        idx += 2;
        while (idx < src.length && !(src[idx] === '*' && src[idx + 1] === '/')) idx += 1;
        idx += 1;
        // Two spaces preserve token separation even right after `\67` hex escape (`--back\67/**/round`)
        out += '  ';
        continue;
      }
      out += c;
    }
    return out;
  };

  const decodeCssEscapes = (str) =>
    normalizeCssBreaks(str).replace(/\\(?:([0-9a-fA-F]{1,6})[ \t\r\n\f]?|([^\r\n\f]))/g, (_m, hex, lit) => {
      if (hex) {
        const cp = parseInt(hex, 16);
        return cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff) ? '\uFFFD' : String.fromCodePoint(cp);
      }
      return lit || '';
    });

  const trimUnescapedCssWhitespace = (rawStr) => {
    const s = normalizeCssBreaks(rawStr);
    const isCssWs = (ch) => ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n' || ch === '\f';
    let start = -1;
    let end = -1;
    for (let k = 0; k < s.length; k += 1) {
      const ch = s[k];
      if (ch === '\\') {
        if (start < 0) start = k;
        k += 1;
        if (k < s.length && /[0-9a-fA-F]/.test(s[k])) {
          let hexCount = 1;
          while (hexCount < 6 && k + 1 < s.length && /[0-9a-fA-F]/.test(s[k + 1])) {
            k += 1;
            hexCount += 1;
          }
          if (k + 1 < s.length && isCssWs(s[k + 1])) k += 1;
        }
        end = k + 1;
        continue;
      }
      if (!isCssWs(ch)) {
        if (start < 0) start = k;
        end = k + 1;
      }
    }
    return start < 0 ? '' : s.slice(start, end);
  };

  const findFirstUnescapedColon = (str) => {
    let pDepth = 0;
    for (let k = 0; k < str.length; k += 1) {
      const ch = str[k];
      if (ch === '\\') {
        k += 1;
        if (k < str.length && /[0-9a-fA-F]/.test(str[k])) {
          let hexCount = 1;
          while (hexCount < 6 && k + 1 < str.length && /[0-9a-fA-F]/.test(str[k + 1])) {
            k += 1;
            hexCount += 1;
          }
          if (k + 1 < str.length && /[ \t\r\n\f]/.test(str[k + 1])) k += 1;
        }
        continue;
      }
      if (ch === '(' || ch === '[') pDepth += 1;
      else if ((ch === ')' || ch === ']') && pDepth > 0) pDepth -= 1;
      else if (ch === ':' && pDepth === 0) return k;
    }
    return -1;
  };

  const isValidCssIdent = (rawStr) => {
    const trimmed = trimUnescapedCssWhitespace(rawStr);
    if (!trimmed) return false;
    for (let k = 0; k < trimmed.length; k += 1) {
      const ch = trimmed[k];
      if (ch === '\\') {
        k += 1;
        if (k >= trimmed.length || trimmed[k] === '\n' || trimmed[k] === '\r' || trimmed[k] === '\f') {
          return false;
        }
        if (/[0-9a-fA-F]/.test(trimmed[k])) {
          let hexCount = 1;
          while (hexCount < 6 && k + 1 < trimmed.length && /[0-9a-fA-F]/.test(trimmed[k + 1])) {
            k += 1;
            hexCount += 1;
          }
          if (k + 1 < trimmed.length && /[ \t\r\n\f]/.test(trimmed[k + 1])) k += 1;
        }
        continue;
      }
      const cp = ch.codePointAt(0) || 0;
      if (cp < 0x80 && !/[A-Za-z0-9_-]/.test(ch)) return false;
    }
    return true;
  };

  const isValidCssCustomPropName = (rawStr) => {
    const trimmed = trimUnescapedCssWhitespace(rawStr);
    return isValidCssIdent(trimmed) && decodeCssEscapes(trimmed).startsWith('--');
  };

  const isDeclValueBrace = (declBuf) => {
    const colonIdx = findFirstUnescapedColon(declBuf);
    if (colonIdx <= 0) return false;
    const lhsRaw = declBuf.slice(0, colonIdx);
    if (isValidCssCustomPropName(lhsRaw)) return true;
    const rhsRaw = declBuf.slice(colonIdx + 1);
    return isValidCssIdent(lhsRaw) && !/[^\s]/.test(decodeCssEscapes(rhsRaw));
  };

  const scanCssTokens = (rawCss, onEvent) => {
    const cleaned = stripCssCommentsAndStrings(rawCss);
    // Track brace frames: { kind: 'rule' | 'decl-value', invalidDecl: boolean, parenDepthAtOpen: number }
    const braceFrames = [];
    const parenStack = [];
    let buf = '';
    const topFrame = () => braceFrames[braceFrames.length - 1];
    const activeRuleFrame = () => {
      for (let k = braceFrames.length - 1; k >= 0; k -= 1) {
        if (braceFrames[k].kind === 'rule') return braceFrames[k];
      }
      return null;
    };
    const inDeclValueFrame = () => {
      const tf = topFrame();
      return Boolean(tf && tf.kind === 'decl-value');
    };
    const markInvalidDecl = () => {
      const rf = activeRuleFrame();
      if (rf) rf.invalidDecl = true;
    };

    for (let idx = 0; idx < cleaned.length; idx += 1) {
      const ch = cleaned[idx];
      if (ch === '\\') {
        const start = idx;
        idx += 1;
        if (idx < cleaned.length && /[0-9a-fA-F]/.test(cleaned[idx])) {
          let hexCount = 1;
          while (hexCount < 6 && idx + 1 < cleaned.length && /[0-9a-fA-F]/.test(cleaned[idx + 1])) {
            idx += 1;
            hexCount += 1;
          }
          if (idx + 1 < cleaned.length && /[ \t\r\n\f]/.test(cleaned[idx + 1])) {
            idx += 1;
          }
        }
        if (!inDeclValueFrame()) {
          buf += cleaned.slice(start, idx + 1);
        }
        continue;
      }
      if (ch === '(' || ch === '[') {
        parenStack.push(ch);
        if (!inDeclValueFrame()) buf += ch;
        continue;
      }
      if (ch === ')' || ch === ']') {
        const expected = ch === ')' ? '(' : '[';
        if (parenStack.length > 0 && parenStack[parenStack.length - 1] === expected) {
          parenStack.pop();
        } else {
          markInvalidDecl();
        }
        if (!inDeclValueFrame()) buf += ch;
        continue;
      }
      if (ch === '{') {
        const isVal =
          inDeclValueFrame() ||
          (braceFrames.length > 0 && (parenStack.length > 0 || isDeclValueBrace(buf)));
        if (onEvent('openBrace', { buf, isVal }) === true) return true;
        braceFrames.push({
          kind: isVal ? 'decl-value' : 'rule',
          invalidDecl: false,
          parenDepthAtOpen: parenStack.length,
        });
        if (!isVal) buf = '';
      } else if (ch === '}') {
        const tf = topFrame();
        if (
          tf &&
          tf.kind === 'rule' &&
          !tf.invalidDecl &&
          parenStack.length === tf.parenDepthAtOpen
        ) {
          if (onEvent('stmtEnd', { buf }) === true) return true;
        }
        let poppedKind = '';
        if (braceFrames.length > 0) {
          const popped = braceFrames.pop();
          poppedKind = popped.kind;
          if (popped.kind === 'decl-value' && parenStack.length !== popped.parenDepthAtOpen) {
            markInvalidDecl();
          }
          parenStack.length = Math.min(parenStack.length, popped.parenDepthAtOpen);
        }
        if (poppedKind !== 'decl-value') buf = '';
      } else if (ch === ';') {
        if (inDeclValueFrame()) continue;
        const tf = topFrame();
        const atRuleParenBase = tf ? parenStack.length === tf.parenDepthAtOpen : parenStack.length === 0;
        if (atRuleParenBase) {
          if (tf && tf.kind === 'rule') {
            if (!tf.invalidDecl && onEvent('stmtEnd', { buf }) === true) return true;
            tf.invalidDecl = false;
          }
          buf = '';
        } else {
          buf += ch;
        }
      } else if (!inDeclValueFrame()) {
        buf += ch;
      }
    }
    const tf = topFrame();
    if (
      tf &&
      tf.kind === 'rule' &&
      !tf.invalidDecl &&
      parenStack.length === tf.parenDepthAtOpen &&
      buf
    ) {
      if (onEvent('stmtEnd', { buf }) === true) return true;
    }
    return false;
  };

  const hasCssCustomPropDecl = (rawCss, propName) =>
    scanCssTokens(rawCss, (kind, { buf }) => {
      if (kind !== 'stmtEnd' || !buf) return false;
      const colonIdx = findFirstUnescapedColon(buf);
      if (colonIdx <= 0) return false;
      const rawProp = trimUnescapedCssWhitespace(buf.slice(0, colonIdx));
      if (!isValidCssCustomPropName(rawProp)) return false;
      return decodeCssEscapes(rawProp) === propName;
    });

  if (
    !themeUpdate ||
    liveCfg?.modules?.themeStudio !== true ||
    liveCfg?.themePreset !== 'obsidian-prism' ||
    doc.documentElement.getAttribute('data-ag-sag-theme') !== '1' ||
    doc.documentElement.getAttribute('data-ag-sag-theme-preset') !== 'obsidian-prism' ||
    !themeStyleEl ||
    themeStyleEl.tagName !== 'STYLE' ||
    (themeStyleEl.parentNode !== doc.head && themeStyleEl.parentNode !== doc.documentElement) ||
    !hasCssCustomPropDecl(themeStyleEl.textContent, '--background')
  ) {
    throw new Error('Bundle VM themeStudio activation or style mounting failed');
  }
  const allRuntimeCss = [...cssParts, ...collectedStyleText].join('\n');
  const cleanAllRuntimeCss = decodeCssEscapes(stripCssCommentsAndStrings(allRuntimeCss));
  if (/:has\s*\(/i.test(cleanAllRuntimeCss)) {
    throw new Error('Runtime CSS contains forbidden :has() selector');
  }
  const hasForbiddenPrismSelector = (cssText) =>
    scanCssTokens(cssText, (kind, { buf, isVal }) => {
      if (kind !== 'openBrace' || isVal) return false;
      return /\.ag-cs-[a-z0-9_-]*/i.test(decodeCssEscapes(buf));
    });
  if (hasForbiddenPrismSelector(allRuntimeCss)) {
    throw new Error('Runtime CSS defines forbidden .ag-cs-* selector');
  }
  if (/\beval\s*\(/.test(ruDefer)) {
    throw new Error('Generated bundle contains forbidden eval() call');
  }
  sandbox.__agSag.destroy?.();
  if ('__agSag' in sandbox) {
    throw new Error('Bundle destroy() left __agSag global behind');
  }
  if ('__agSagOwner' in sandbox || '__agSessionGuardOwner' in sandbox) {
    throw new Error('Bundle destroy() left owner global behind');
  }
  const verifyPreservedSingleHostChild = (container, expectedChild, label) => {
    const kids = Array.isArray(container?.children) ? container.children : [];
    if (kids.length !== 1 || kids[0] !== expectedChild || (Array.isArray(expectedChild.children) && expectedChild.children.length > 0)) {
      throw new Error(`Bundle destroy() modified or left DOM node(s) behind under ${label}`);
    }
  };
  verifyPreservedSingleHostChild(doc.documentElement, hostHtmlNode, 'html');
  verifyPreservedSingleHostChild(doc.head, hostHeadNode, 'head');
  verifyPreservedSingleHostChild(doc.body, hostBodyNode, 'body');
  for (const [node, label] of hostNodes) {
    const snap = initialSnapshots.get(node);
    const curStyles = new Map(
      Object.entries(node.style || {})
        .filter(([, v]) => String(v ?? '') !== '')
        .map(([k, v]) => [k, String(v)])
    );
    const styleMismatch =
      curStyles.size !== snap.styles.size ||
      [...curStyles.entries()].some(([k, v]) => snap.styles.get(k) !== v);
    if (styleMismatch) {
      throw new Error(`Bundle destroy() mutated inline style on ${label}`);
    }
    if (String(node.id || '') !== snap.id || String(node.lang || '') !== snap.lang) {
      throw new Error(`Bundle destroy() mutated id or lang on ${label}`);
    }
    if (String(node.className || '') !== snap.className || String(node.textContent || '') !== snap.textContent) {
      throw new Error(`Bundle destroy() mutated className or textContent on ${label}`);
    }
    const baseAttrs = snap.attrs;
    const curEntries = [...(node.attributes?.entries?.() || [])];
    const changed =
      curEntries.length !== baseAttrs.size ||
      curEntries.some(([k, v]) => !baseAttrs.has(k) || baseAttrs.get(k) !== v);
    if (changed) {
      const addedKeys = curEntries.map(([k]) => k).filter((k) => !baseAttrs.has(k));
      throw new Error(`Bundle destroy() mutated attributes on ${label}: ${addedKeys.join(',') || 'changed'}`);
    }
  }
  return { ruDeferBytes, ruSyncBytes, version: mountRes.version };
}

export function verifyIsolatedStagedInstall(repoRoot = REPO_ROOT) {
  const baseTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-sag gate space '));
  try {
    const installDir = path.join(baseTmp, 'installed plugin dir');
    const detachedCwd = path.join(baseTmp, 'detached cwd');
    const isolatedHome = path.join(baseTmp, 'isolated home');
    fs.mkdirSync(detachedCwd, { recursive: true });
    fs.mkdirSync(isolatedHome, { recursive: true });

    const installRes = installLocalPlugin({ repoRoot, targetDir: installDir, dryRun: false });
    if (!installRes.ok || installRes.filesCopied < 50) {
      throw new Error(`Staged install copied too few files: ${installRes.filesCopied}`);
    }
    if (fs.existsSync(path.join(installDir, 'workbench'))) {
      throw new Error('Staged plugin install must not bundle workbench/');
    }

    const cliEntry = path.join(installDir, 'cli', 'sag-cli.mjs');
    const cleanEnv = {
      ...process.env,
      HOME: isolatedHome,
      USERPROFILE: isolatedHome,
    };
    const runInstalled = (args) =>
      execFileSync(process.execPath, [cliEntry, ...args], {
        cwd: detachedCwd,
        env: cleanEnv,
        encoding: 'utf8',
        timeout: 15000,
      });

    const helpOut = runInstalled(['--help']);
    if (!helpOut.includes('agy-Sag')) throw new Error('Installed --help output missing agy-Sag');

    const presetsJson = JSON.parse(runInstalled(['presets', '--json']));
    if (!presetsJson?.ok || !Array.isArray(presetsJson.presets) || !presetsJson.presets.some((p) => p.id === 'essential')) {
      throw new Error('Installed presets --json invalid');
    }

    const i18nJson = JSON.parse(runInstalled(['i18n', 'validate', '--json']));
    if (!i18nJson?.ok) {
      throw new Error(`Installed i18n validate failed: ${JSON.stringify(i18nJson?.errors || [])}`);
    }

    let wbRejectedCleanly = false;
    try {
      runInstalled(['workbench', '--smoke']);
    } catch (err) {
      const stderr = String(err?.stderr || err?.message || '');
      if (/Offline workbench is not bundled in this installed copy/i.test(stderr)) {
        wbRejectedCleanly = true;
      }
    }
    if (!wbRejectedCleanly) {
      throw new Error('Installed CLI did not emit clean missing-workbench message');
    }

    return { filesCopied: installRes.filesCopied };
  } finally {
    fs.rmSync(baseTmp, { recursive: true, force: true });
  }
}

export function runReleaseGates({ repoRoot = REPO_ROOT, expectedTag = process.env.EXPECTED_TAG || '' } = {}) {
  const versions = verifyVersionAlignment(repoRoot, expectedTag);
  const iso = verifyCliWorkbenchIsolation(repoRoot);
  const bundle = verifyBundleHygieneAndSize(repoRoot);
  const staged = verifyIsolatedStagedInstall(repoRoot);
  const report = { ok: true, versions, isolation: iso, bundle, stagedInstall: staged };
  console.log(
    `[agy-Sag] Release gates OK (v${versions.packageJson}, ${iso.checkedFiles} cli files clean, ruDefer=${bundle.ruDeferBytes} B < ${RU_DEFER_MAX_BYTES} B, staged=${staged.filesCopied} files)`
  );
  return report;
}

if (isCliEntry(import.meta.url)) {
  try {
    runReleaseGates();
  } catch (err) {
    console.error('[agy-Sag:release-gates]', err?.message || err);
    process.exitCode = 1;
  }
}
