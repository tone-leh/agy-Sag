/**
 * LZ77 ASCII codec, VM sandbox evaluation & cross-realm deep/freeze parity checks,
 * string literal escaping primitives, and static CSS minification.
 */
import vm from 'node:vm';

export function isHighSurrogate(code) {
  return code >= 0xd800 && code <= 0xdbff;
}

export function isLowSurrogate(code) {
  return code >= 0xdc00 && code <= 0xdfff;
}

export function sqEsc(s) {
  const str = String(s);
  let body = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (isHighSurrogate(code)) {
      const next = i + 1 < str.length ? str.charCodeAt(i + 1) : 0;
      if (isLowSurrogate(next)) {
        body += str[i] + str[i + 1];
        i += 1;
      } else {
        body += `\\u${code.toString(16).padStart(4, '0')}`;
      }
      continue;
    }
    if (isLowSurrogate(code)) {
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

export function freezeParityEqual(a, b, seen = new WeakSet()) {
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

export function inspectFreezeSpec(rootVal) {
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

export function deepEqualAcrossRealms(a, b) {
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

export function buildLzDecoderSource(fnName = '_sagLz') {
  return `const ${fnName}=(e,s)=>{const t=new Int8Array(128);let q=0;for(let c=32;c<127;c++){if(c!==39&&c!==92&&c!==e.charCodeAt(0))t[c]=q++;}const o=[];for(let i=0;i<s.length;){const ch=s[i];if(ch!==e){o.push(ch);i++;continue;}const x=t[s.charCodeAt(i+1)];if(x===91){o.push(e);i+=2;continue;}let l,d;if(x<56){l=2+x%7;d=1+(x/7|0)*92+t[s.charCodeAt(i+2)];i+=3;}else if(x<90){l=2+x-56;d=1+t[s.charCodeAt(i+2)]*92+t[s.charCodeAt(i+3)];i+=4;}else{l=3+t[s.charCodeAt(i+2)];d=1+(t[s.charCodeAt(i+3)]*92+t[s.charCodeAt(i+4)])*92+t[s.charCodeAt(i+5)];i+=6;}for(let k=0,b=o.length-d;k<l;k++)o.push(o[b+k]);}return o.join('');};`;
}

export function compressWithLzAscii(rawText, { protectLiterals = [] } = {}) {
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

export function evalJsExprInSandbox(exprSrc, prelude = '') {
  const code = prelude ? `${prelude}\n(${exprSrc})` : `(${exprSrc})`;
  const wireSafe = Buffer.from(code, 'utf8').toString('utf8');
  return vm.runInNewContext(wireSafe, Object.create(null), { timeout: 2000 });
}

export function evalUmdModuleInSandbox(code, prelude = '', { probePrototype = false } = {}) {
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

export function minifyStaticCss(css) {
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
