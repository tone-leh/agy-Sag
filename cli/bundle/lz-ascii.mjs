/**
 * LZ77 ASCII codec, VM sandbox evaluation & cross-realm deep/freeze parity checks,
 * string literal escaping primitives, and static CSS minification.
 */
import vm from 'node:vm';
import zlib from 'node:zlib';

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

const INF_ALPHA = (() => {
  const out = [];
  for (let c = 32; c <= 125; c += 1) {
    if (c !== 39 && c !== 92) out.push(String.fromCharCode(c));
  }
  return out;
})();

export function buildDeflateDecoderSource(fnName = '_sagInf') {
  return `const ${fnName}=s=>{if(typeof s!=='string')throw 1;const n=s.length;if(!n||n%5===1)throw 1;const bl=((n/5)|0)*4+(n%5?n%5-1:0),raw=new Uint8Array(bl);for(let i=0,j=0;i<n;){const c=i+5<=n?5:n-i,r=c===5?4:c-1;let v=0,p=1;for(let k=0;k<c;k++){const ch=s.charCodeAt(i+k);if(ch<32||ch>125||ch===39||ch===92)throw 1;v+=(ch-32-(ch>39)-(ch>92))*p;p*=92;}if(v>4294967295)throw 1;for(let k=0;k<r;k++){raw[j++]=v&255;v=Math.floor(v/256);}if(v>0)throw 1;i+=c;}let pos=0,bb=0,bc=0;const bits=k=>{while(bc<k){if(pos>=raw.length)throw 1;bb|=raw[pos++]<<bc;bc+=8;}const v=bb&((1<<k)-1);bb>>>=k;bc-=k;return v;},bht=lens=>{const cnt=new Int32Array(16),nxt=new Int32Array(16),mp=new Map();let ml=0;for(let i=0;i<lens.length;i++){const l=lens[i];if(l){cnt[l]++;if(l>ml)ml=l;}}let cd=0;for(let b=1;b<=ml;b++){cd=(cd+cnt[b-1])<<1;if(cd+cnt[b]>(1<<b))throw 1;nxt[b]=cd;}for(let m=0;m<lens.length;m++){const l=lens[m];if(l)mp.set((l<<16)|nxt[l]++,m);}return{mp,ml};},hd=t=>{if(!t.ml)throw 1;let c=0;for(let l=1;l<=t.ml;l++){c=(c<<1)|bits(1);const m=t.mp.get((l<<16)|c);if(m!==undefined)return m;}throw 1;},fL=new Int32Array(288);for(let i=0;i<288;i++)fL[i]=i<144?8:i<256?9:i<280?7:8;const fLT=bht(fL),fDT=bht(new Int32Array(32).fill(5)),LB=new Int32Array(29),LE=new Int32Array(29),DB=new Int32Array(30),DE=new Int32Array(30);for(let i=0,v=3;i<28;i++){const e=i>7?(i-4)>>2:0;LB[i]=v;LE[i]=e;v+=1<<e;}LB[28]=258;for(let i=0,v=1;i<30;i++){const e=i>3?(i-2)>>1:0;DB[i]=v;DE[i]=e;v+=1<<e;}const CO=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];let out=new Uint8Array(Math.max(256,bl*3)),oi=0;const push=b=>{if(oi>=16777216)throw 1;if(oi>=out.length){const nb=new Uint8Array(out.length*2);nb.set(out);out=nb;}out[oi++]=b;};for(let fin=0;!fin;){fin=bits(1);const bt=bits(2);if(bt===3)throw 1;if(bt===0){bb=0;bc=0;if(pos+4>raw.length)throw 1;const ln=raw[pos]|(raw[pos+1]<<8),nl=raw[pos+2]|(raw[pos+3]<<8);pos+=4;if((ln^nl)!==65535||pos+ln>raw.length)throw 1;for(let i=0;i<ln;i++)push(raw[pos++]);}else{let lt=fLT,dt=fDT;if(bt===2){const hl=257+bits(5),hd1=1+bits(5),hc=4+bits(4);if(hl>286||hd1>30)throw 1;const cl=new Int32Array(19);for(let i=0;i<hc;i++)cl[CO[i]]=bits(3);const ct=bht(cl),all=new Int32Array(hl+hd1);for(let i=0;i<hl+hd1;){const m=hd(ct);if(m<16)all[i++]=m;else{if(m===16&&!i)throw 1;const rp=m===16?3+bits(2):m===17?3+bits(3):11+bits(7),vl=m===16?all[i-1]:0;if(i+rp>hl+hd1)throw 1;for(let k=0;k<rp;k++)all[i++]=vl;}}lt=bht(all.subarray(0,hl));dt=bht(all.subarray(hl));}for(;;){const m=hd(lt);if(m===256)break;if(m<256){push(m);continue;}const li=m-257;if(li>=29)throw 1;const ln=LB[li]+(LE[li]?bits(LE[li]):0),di=hd(dt);if(di>=30)throw 1;const ds=DB[di]+(DE[di]?bits(DE[di]):0);if(ds<1||ds>oi)throw 1;for(let k=0;k<ln;k++)push(out[oi-ds]);}}}const u=out.subarray(0,oi);if(typeof TextDecoder!=='undefined')return new TextDecoder('utf-8',{ignoreBOM:true}).decode(u);let r='';for(let i=0;i<u.length;){const a=u[i++];if(a<128){r+=String.fromCharCode(a);continue;}if(a<224){r+=String.fromCharCode(((a&31)<<6)|(u[i++]&63));continue;}if(a<240){r+=String.fromCharCode(((a&15)<<12)|((u[i++]&63)<<6)|(u[i++]&63));continue;}const p=(((a&7)<<18)|((u[i++]&63)<<12)|((u[i++]&63)<<6)|(u[i++]&63))-65536;r+=String.fromCharCode(55296|(p>>10),56320|(p&1023));}return r;};`;
}

export function compressWithDeflateAscii(rawText, { protectLiterals = [] } = {}) {
  const text = String(rawText ?? '');
  if (!text.length) return null;
  if (protectLiterals.some((lit) => lit && text.includes(lit))) return null;
  const rawBuf = Buffer.from(text, 'utf8');
  if (rawBuf.toString('utf8') !== text) return null;
  const gz = zlib.deflateRawSync(rawBuf, { level: 9 });
  let encoded = '';
  for (let i = 0; i < gz.length; ) {
    const r = Math.min(4, gz.length - i);
    let v = 0;
    for (let k = r - 1; k >= 0; k -= 1) v = v * 256 + gz[i + k];
    const chars = r === 4 ? 5 : r + 1;
    for (let k = 0; k < chars; k += 1) {
      encoded += INF_ALPHA[v % 92];
      v = Math.floor(v / 92);
    }
    i += r;
  }
  if (Buffer.byteLength(encoded, 'utf8') >= rawBuf.length) return null;
  return { encoded };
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
