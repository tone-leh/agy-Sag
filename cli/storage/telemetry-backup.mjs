/**
 * Read-only local disk / agy-NOV X-Ray telemetry snapshot (with bounded module-level cache),
 * atomic symlink-safe storage backup, and standalone storage-doctor CLI runner.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  assertNoSymlinkAncestors,
  canonicalRealpathSync,
  canonicalizeAllowMissingSync,
  copyFileSafeAtomic,
  expandTildePath,
  isPathWithinBase,
} from '../platform-utils.mjs';
import { auditAntigravityStorage, formatStorageAuditHuman } from './audit.mjs';
import {
  exportSanitizedSession,
  formatStorageSearchHuman,
  searchSanitizedSessions,
} from './export-search.mjs';
import {
  DEFAULT_DATA_DIR,
  MAX_WALK_DEPTH,
  SESSION_ID_RE,
  formatBytes,
  getBaseSqliteDbPathFromWalOrShm,
  inspectSqliteCompanions,
  isLockFilename,
  isPathInsideOrEqual,
  isSqliteDbFilename,
  parseStorageArgs,
  safeLstat,
  toPosixRel,
  walkDirectorySafe,
} from './redaction.mjs';

const DEFAULT_BACKUP_MAX_FILE_BYTES = 512 * 1024 * 1024;
const DEFAULT_BACKUP_MAX_TOTAL_BYTES = 2 * 1024 * 1024 * 1024;
const BACKUP_PRIORITY_ROOTS = new Set(['conversations', 'annotations', 'brain']);
const TELEMETRY_CACHE_TTL_MS = 10_000;
const TELEMETRY_CACHE_MAX_ENTRIES = 64;
const TELEMETRY_TRANSCRIPT_READ_CAP = 512 * 1024;
const TELEMETRY_TRANSCRIPT_TURN_SCAN_CAP = 8 * 1024 * 1024;
const TELEMETRY_NOV_JSON_MAX_BYTES = 256 * 1024;
const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const DEFAULT_CONTEXT_MAX_TOKENS = 512_000;

// Module-level unique telemetry snapshot cache (cacheKey -> { ts, value })
const telemetryCache = new Map();

function readFilePrefixNoFollowSync(filePath, maxBytes) {
  let fd = null;
  try {
    let flags = fs.constants.O_RDONLY;
    if (process.platform !== 'win32' && typeof fs.constants?.O_NOFOLLOW === 'number') {
      flags |= fs.constants.O_NOFOLLOW;
    }
    fd = fs.openSync(filePath, flags);
    const st = fs.fstatSync(fd);
    if (!st.isFile()) return null;
    const toRead = Math.min(st.size, maxBytes);
    if (toRead <= 0) return { size: st.size, mtimeMs: Math.round(st.mtimeMs || 0), buf: Buffer.alloc(0), truncated: false };
    const buf = Buffer.allocUnsafe(toRead);
    let offset = 0;
    while (offset < toRead) {
      const n = fs.readSync(fd, buf, offset, toRead - offset, offset);
      if (n <= 0) break;
      offset += n;
    }
    return {
      size: st.size,
      mtimeMs: Math.round(st.mtimeMs || 0),
      buf: offset === toRead ? buf : buf.subarray(0, offset),
      truncated: st.size > maxBytes,
    };
  } catch {
    return null;
  } finally {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch {}
    }
  }
}

function readSafeNovXraySummary(novDataDir) {
  if (!novDataDir || !String(novDataDir).trim()) return { data: null, skippedSymlinks: 0 };
  const resolvedNov = path.resolve(expandTildePath(String(novDataDir)));
  const rootSt = safeLstat(resolvedNov);
  if (!rootSt || rootSt.isSymbolicLink() || !rootSt.isDirectory()) {
    return { data: null, skippedSymlinks: rootSt?.isSymbolicLink?.() ? 1 : 0 };
  }
  let realNov;
  try {
    realNov = canonicalRealpathSync(resolvedNov);
  } catch {
    return { data: null, skippedSymlinks: 0 };
  }

  let skippedSymlinks = 0;
  const candidates = [
    { file: path.join(resolvedNov, 'xray', 'summary.json'), kind: 'xray-summary' },
    { file: path.join(resolvedNov, 'feed-snapshot.json'), kind: 'feed-snapshot' },
  ];

  for (const cand of candidates) {
    let cur = path.dirname(cand.file);
    let symFound = false;
    while (cur.startsWith(resolvedNov) && cur !== resolvedNov) {
      const pst = safeLstat(cur);
      if (pst && pst.isSymbolicLink()) {
        symFound = true;
        break;
      }
      cur = path.dirname(cur);
    }
    if (symFound) {
      skippedSymlinks += 1;
      continue;
    }
    const st = safeLstat(cand.file);
    if (!st) continue;
    if (st.isSymbolicLink()) {
      skippedSymlinks += 1;
      continue;
    }
    if (!st.isFile() || st.size <= 0 || st.size > TELEMETRY_NOV_JSON_MAX_BYTES) continue;

    let realFile;
    try {
      realFile = canonicalRealpathSync(cand.file);
    } catch {
      continue;
    }
    if (!isPathWithinBase(realFile, realNov)) {
      skippedSymlinks += 1;
      continue;
    }

    const prefix = readFilePrefixNoFollowSync(realFile, TELEMETRY_NOV_JSON_MAX_BYTES);
    if (!prefix || prefix.truncated) continue;

    let parsed;
    try {
      parsed = JSON.parse(prefix.buf.toString('utf8'));
    } catch {
      continue;
    }
    if (!parsed || typeof parsed !== 'object') continue;

    // Extract strictly sanitized numeric & safe metadata fields only (zero secrets/prose leakage)
    const src =
      parsed.summary?.xray && typeof parsed.summary.xray === 'object'
        ? parsed.summary.xray
        : parsed.xray && typeof parsed.xray === 'object'
          ? parsed.xray
          : parsed;
    const toPosNum = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
    const usedTokens = toPosNum(src.usedTokens ?? src.contextTokens ?? src.totalTokens ?? src.peakContextTokens);
    const maxTokens = toPosNum(src.maxTokens ?? src.contextWindow);
    const usedFraction =
      typeof src.usedFraction === 'number' && Number.isFinite(src.usedFraction) && src.usedFraction >= 0
        ? src.usedFraction
        : usedTokens !== null && maxTokens && maxTokens > 0
          ? usedTokens / maxTokens
          : null;
    const rawCid = String(src.cascadeId || src.sessionId || '').trim();
    const safeCid = rawCid && SESSION_ID_RE.test(rawCid) ? rawCid : null;
    const sessionCount = toPosNum(src.sessionCount ?? src.sessionsCount);
    const turnCount = toPosNum(src.turnCount ?? src.turns);
    const totalTokens = toPosNum(src.totalTokens ?? usedTokens);
    const cacheHitPct = toPosNum(src.cacheHitPct);

    if (usedTokens === null && usedFraction === null && totalTokens === null && sessionCount === null && turnCount === null) {
      continue;
    }

    return {
      data: {
        kind: cand.kind,
        ...(safeCid ? { cascadeId: safeCid } : {}),
        ...(usedTokens !== null ? { usedTokens: Math.round(usedTokens) } : {}),
        ...(maxTokens !== null && maxTokens > 0 ? { maxTokens: Math.round(maxTokens) } : {}),
        ...(usedFraction !== null ? { usedFraction } : {}),
        ...(totalTokens !== null ? { totalTokens: Math.round(totalTokens) } : {}),
        ...(cacheHitPct !== null ? { cacheHitPct: Math.min(100, Math.round(cacheHitPct)) } : {}),
        ...(sessionCount !== null ? { sessionCount: Math.round(sessionCount) } : {}),
        ...(turnCount !== null ? { turnCount: Math.round(turnCount) } : {}),
        mtimeMs: prefix.mtimeMs,
      },
      skippedSymlinks,
    };
  }

  return { data: null, skippedSymlinks };
}

export function readLocalTelemetrySnapshot({
  dataDir = DEFAULT_DATA_DIR,
  cascadeId = null,
  novDataDir = null,
  nowMs = Date.now(),
} = {}) {
  const now = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
  const resolvedDataDir = path.resolve(expandTildePath(dataDir || DEFAULT_DATA_DIR));
  const resolvedNovDir = novDataDir && String(novDataDir).trim() ? path.resolve(expandTildePath(String(novDataDir))) : '';
  const rawCid = cascadeId !== null && cascadeId !== undefined ? String(cascadeId).trim() : '';
  const safeCid = rawCid && SESSION_ID_RE.test(rawCid) ? rawCid : null;
  const cacheKey = `${resolvedDataDir}\0${safeCid || ''}\0${resolvedNovDir}`;

  const hit = telemetryCache.get(cacheKey);
  if (hit && now - hit.ts >= 0 && now - hit.ts < TELEMETRY_CACHE_TTL_MS) {
    return { ...hit.value, cached: true };
  }

  let skippedSymlinks = 0;
  let session = null;
  let hasDiskData = false;
  const sessionActivity = new Map(); // sessionId -> { mtimeMs, estSteps }

  const rootStat = safeLstat(resolvedDataDir);
  let realDataDir = null;
  if (rootStat && !rootStat.isSymbolicLink() && rootStat.isDirectory()) {
    try {
      realDataDir = canonicalRealpathSync(resolvedDataDir);
    } catch {
      realDataDir = null;
    }
  } else if (rootStat?.isSymbolicLink?.()) {
    skippedSymlinks += 1;
  }

  const readSessionTranscriptMetrics = (brainDir, realBrainDir, sid) => {
    const sessDir = path.resolve(brainDir, sid);
    if (!isPathWithinBase(sessDir, brainDir)) return null;
    const sst = safeLstat(sessDir);
    if (!sst) return null;
    if (sst.isSymbolicLink()) {
      skippedSymlinks += 1;
      return null;
    }
    if (!sst.isDirectory()) return null;

    const candidates = [
      path.join(sessDir, '.system_generated', 'logs', 'transcript.jsonl'),
      path.join(sessDir, 'transcript.jsonl'),
    ];
    for (const tp of candidates) {
      let cur = path.dirname(tp);
      let symFound = false;
      while (cur.startsWith(sessDir) && cur !== sessDir) {
        const pst = safeLstat(cur);
        if (pst && pst.isSymbolicLink()) {
          symFound = true;
          break;
        }
        cur = path.dirname(cur);
      }
      if (symFound) {
        skippedSymlinks += 1;
        continue;
      }
      const tst = safeLstat(tp);
      if (!tst) continue;
      if (tst.isSymbolicLink()) {
        skippedSymlinks += 1;
        continue;
      }
      if (!tst.isFile()) continue;

      let realTp;
      try {
        realTp = canonicalRealpathSync(tp);
      } catch {
        continue;
      }
      if (!isPathWithinBase(realTp, realBrainDir) || !isPathWithinBase(realTp, realDataDir)) {
        skippedSymlinks += 1;
        continue;
      }

      const prefix = readFilePrefixNoFollowSync(realTp, TELEMETRY_TRANSCRIPT_READ_CAP);
      if (!prefix) continue;

      const ROLE_PRIORITY = { role: 4, author: 3, sender: 2, type: 1 };
      const createLineMetricsScanner = () => {
        let nonEmptyLines = 0;
        let jsonRoleRows = 0;
        let userTurns = 0;

        let lineHasNonWs = false;
        let isObjLine = false;
        let lineChunks = [];
        let lineBytes = 0;
        let lineOverflow = false;
        let braceDepth = 0;
        let bracketDepth = 0;
        let inStr = false;
        let esc = false;
        let uHexLeft = 0;
        let uHexBuf = '';
        let strVal = '';
        let strTooLong = false;
        let phase = 'key'; // 'key' | 'colon' | 'val' | 'after'
        let pendingKey = '';
        let roleRank = 0;
        let capturedRole = '';

        const resetLine = () => {
          lineHasNonWs = false;
          isObjLine = false;
          lineChunks = [];
          lineBytes = 0;
          lineOverflow = false;
          braceDepth = 0;
          bracketDepth = 0;
          inStr = false;
          esc = false;
          uHexLeft = 0;
          uHexBuf = '';
          strVal = '';
          strTooLong = false;
          phase = 'key';
          pendingKey = '';
          roleRank = 0;
          capturedRole = '';
        };

        const flushLine = () => {
          if (lineHasNonWs) nonEmptyLines += 1;
          if (isObjLine) {
            if (!lineOverflow && lineBytes > 0) {
              try {
                const rawStr = lineChunks.length === 1 ? lineChunks[0].toString('utf8') : Buffer.concat(lineChunks, lineBytes).toString('utf8');
                const obj = JSON.parse(rawStr.trim());
                const rawRole = obj?.role ?? obj?.author ?? obj?.sender ?? obj?.type;
                if (typeof rawRole === 'string' && rawRole.trim()) {
                  jsonRoleRows += 1;
                  if (rawRole.trim().toLowerCase() === 'user') userTurns += 1;
                }
              } catch {}
            } else if (capturedRole) {
              jsonRoleRows += 1;
              if (capturedRole === 'user') userTurns += 1;
            }
          }
          resetLine();
        };

        const feedByte = (b) => {
          if (b === 0x0a) {
            flushLine();
            return;
          }
          if (!lineHasNonWs) {
            if (b === 0x20 || b === 0x09 || b === 0x0d) return;
            lineHasNonWs = true;
            isObjLine = b === 0x7b;
          }
          if (!isObjLine) return;
          if (!lineOverflow) {
            if (lineBytes + 1 <= 65536) {
              lineBytes += 1;
            } else {
              lineOverflow = true;
              lineChunks = [];
            }
          }
          if (inStr) {
            const wantToken = braceDepth === 1 && bracketDepth === 0 && !strTooLong && (phase === 'key' || (phase === 'val' && pendingKey));
            if (uHexLeft > 0) {
              const isHex = (b >= 0x30 && b <= 0x39) || (b >= 0x41 && b <= 0x46) || (b >= 0x61 && b <= 0x66);
              if (!isHex) {
                uHexLeft = 0;
                uHexBuf = '';
                strTooLong = true;
                if (b !== 0x22) return;
              } else {
                uHexBuf += String.fromCharCode(b);
                uHexLeft -= 1;
                if (uHexLeft === 0) {
                  const cp = parseInt(uHexBuf, 16);
                  uHexBuf = '';
                  if (wantToken && strVal.length < 48) strVal += String.fromCharCode(cp);
                  else strTooLong = true;
                }
                return;
              }
            }
            if (esc) {
              esc = false;
              if (b === 0x75) {
                uHexLeft = 4;
                uHexBuf = '';
              } else if (!wantToken) {
                // ignore escapes inside long content values
              } else if (strVal.length < 48 && (b === 0x22 || b === 0x5c || b === 0x2f)) {
                strVal += String.fromCharCode(b);
              } else if (strVal.length < 48 && (b === 0x62 || b === 0x66 || b === 0x6e || b === 0x72 || b === 0x74)) {
                const ctrlChar = b === 0x62 ? '\b' : b === 0x66 ? '\f' : b === 0x6e ? '\n' : b === 0x72 ? '\r' : '\t';
                strVal += ctrlChar;
              } else {
                strTooLong = true;
              }
              return;
            }
            if (b === 0x5c) {
              esc = true;
              return;
            }
            if (b === 0x22) {
              inStr = false;
              if (braceDepth === 1 && bracketDepth === 0 && !strTooLong && uHexLeft === 0) {
                const tok = strVal.trim().toLowerCase();
                if (phase === 'key') {
                  if (ROLE_PRIORITY[tok]) {
                    pendingKey = tok;
                    phase = 'colon';
                  } else {
                    pendingKey = '';
                    phase = 'after';
                  }
                } else if (phase === 'val' && pendingKey) {
                  const rank = ROLE_PRIORITY[pendingKey] || 0;
                  if (tok && rank > roleRank) {
                    roleRank = rank;
                    capturedRole = tok;
                  }
                  pendingKey = '';
                  phase = 'after';
                }
              }
              uHexLeft = 0;
              uHexBuf = '';
              strVal = '';
              strTooLong = false;
              return;
            }
            if (wantToken) {
              if (strVal.length < 48 && b >= 0x20 && b <= 0x7e) {
                strVal += String.fromCharCode(b);
              } else {
                strTooLong = true;
              }
            }
            return;
          }
          if (b === 0x22) {
            inStr = true;
            strVal = '';
            strTooLong = false;
            return;
          }
          if (b === 0x7b) {
            braceDepth += 1;
            if (braceDepth === 2 && bracketDepth === 0 && phase === 'val') {
              pendingKey = '';
              phase = 'after';
            }
            return;
          }
          if (b === 0x7d) {
            if (braceDepth > 0) braceDepth -= 1;
            return;
          }
          if (braceDepth === 1) {
            if (b === 0x5b) {
              bracketDepth += 1;
              if (phase === 'val') {
                pendingKey = '';
                phase = 'after';
              }
              return;
            }
            if (b === 0x5d) {
              if (bracketDepth > 0) bracketDepth -= 1;
              return;
            }
            if (bracketDepth === 0) {
              if (b === 0x3a && phase === 'colon') {
                phase = 'val';
              } else if (b === 0x2c) {
                pendingKey = '';
                phase = 'key';
              }
            }
          }
        };

        const feedBuffer = (chunk) => {
          if (!chunk || chunk.length === 0) return;
          let lineStart = 0;
          for (let i = 0; i < chunk.length; i += 1) {
            const b = chunk[i];
            if (!lineOverflow && isObjLine && b !== 0x0a && lineBytes + 1 <= 65536) {
              // Fast path handles short JSON.parse buffering below per-line slice
            }
            if (b === 0x0a) {
              if (!lineOverflow && isObjLine && i > lineStart) {
                const seg = chunk.subarray(lineStart, i);
                if (lineBytes <= 65536) lineChunks.push(seg);
              }
              flushLine();
              lineStart = i + 1;
              continue;
            }
            feedByte(b);
          }
          if (!lineOverflow && isObjLine && chunk.length > lineStart && lineBytes <= 65536) {
            lineChunks.push(Buffer.from(chunk.subarray(lineStart)));
          }
        };

        return {
          feedBuffer,
          finish(treatPartialEofAsComplete = true) {
            if (treatPartialEofAsComplete) flushLine();
            else resetLine();
            return { nonEmptyLines, jsonRoleRows, userTurns };
          },
        };
      };

      const scanTranscriptBoundedNoFollowSync = (targetPath, firstPrefix, maxBytes) => {
        if (!firstPrefix.truncated) {
          const sc = createLineMetricsScanner();
          sc.feedBuffer(firstPrefix.buf);
          const m = sc.finish(true);
          return { ...m, bytesRead: firstPrefix.buf.length, truncatedAtCap: false };
        }
        let fd = null;
        try {
          let flags = fs.constants.O_RDONLY;
          if (process.platform !== 'win32' && typeof fs.constants?.O_NOFOLLOW === 'number') {
            flags |= fs.constants.O_NOFOLLOW;
          }
          fd = fs.openSync(targetPath, flags);
          const st = fs.fstatSync(fd);
          if (!st.isFile()) return null;
          const sc = createLineMetricsScanner();
          const chunkBuf = Buffer.allocUnsafe(64 * 1024);
          let totalRead = 0;
          const cap = Math.min(st.size, maxBytes);
          while (totalRead < cap) {
            const want = Math.min(chunkBuf.length, cap - totalRead);
            const n = fs.readSync(fd, chunkBuf, 0, want, totalRead);
            if (n <= 0) break;
            sc.feedBuffer(chunkBuf.subarray(0, n));
            totalRead += n;
          }
          const truncatedAtCap = st.size > maxBytes;
          const m = sc.finish(!truncatedAtCap);
          return { ...m, bytesRead: totalRead, truncatedAtCap };
        } catch {
          return null;
        } finally {
          if (fd !== null) {
            try { fs.closeSync(fd); } catch {}
          }
        }
      };

      const scanned = scanTranscriptBoundedNoFollowSync(realTp, prefix, TELEMETRY_TRANSCRIPT_TURN_SCAN_CAP);
      if (!scanned) continue;
      const stepCount =
        scanned.truncatedAtCap && scanned.bytesRead > 0 && scanned.nonEmptyLines > 0
          ? Math.max(scanned.nonEmptyLines, Math.round((scanned.nonEmptyLines * prefix.size) / scanned.bytesRead))
          : scanned.nonEmptyLines;
      // Never extrapolate turnCount from raw file size when truncated past scan cap
      const turnCount = !scanned.truncatedAtCap && scanned.jsonRoleRows > 0 ? scanned.userTurns : null;
      const usedTokens =
        prefix.size > 0 || stepCount > 0
          ? Math.max(2000, Math.round(prefix.size / 3.6) + stepCount * 420 + 4000)
          : 0;
      return {
        cascadeId: sid,
        exists: true,
        transcriptPath: toPosixRel(resolvedDataDir, tp),
        bytes: prefix.size,
        stepCount,
        ...(turnCount !== null ? { turnCount } : {}),
        estimated: prefix.truncated,
        usedTokens,
        maxTokens: DEFAULT_CONTEXT_MAX_TOKENS,
        mtimeMs: prefix.mtimeMs,
      };
    }
    return null;
  };

  if (realDataDir) {
    // 1) Scan brain/ top-level entries & optionally inspect target cascadeId
    const brainDir = path.join(resolvedDataDir, 'brain');
    const brainSt = safeLstat(brainDir);
    if (brainSt && brainSt.isSymbolicLink()) {
      skippedSymlinks += 1;
    } else if (brainSt && brainSt.isDirectory()) {
      let realBrainDir = null;
      try {
        realBrainDir = canonicalRealpathSync(brainDir);
      } catch {
        realBrainDir = null;
      }
      if (realBrainDir && isPathWithinBase(realBrainDir, realDataDir)) {
        hasDiskData = true;
        if (safeCid) {
          session = readSessionTranscriptMetrics(brainDir, realBrainDir, safeCid);
        }
        let entries = [];
        try {
          entries = fs.readdirSync(brainDir, { withFileTypes: true });
        } catch {
          entries = [];
        }
        let brainScanned = 0;
        for (const ent of entries) {
          if (brainScanned >= 1000) break;
          if (!SESSION_ID_RE.test(ent.name)) continue;
          const full = path.join(brainDir, ent.name);
          const st = safeLstat(full);
          if (!st) continue;
          if (st.isSymbolicLink()) {
            skippedSymlinks += 1;
            continue;
          }
          if (!st.isDirectory()) continue;
          brainScanned += 1;
          let mtimeMs = Math.round(st.mtimeMs || 0);
          let estSteps = 1;
          if (session && session.cascadeId === ent.name) {
            mtimeMs = Math.max(mtimeMs, session.mtimeMs || 0);
            estSteps = Math.max(1, session.stepCount || 1);
          } else {
            let nestedSt = null;
            const sgDir = path.join(full, '.system_generated');
            const sgSt = safeLstat(sgDir);
            if (sgSt && sgSt.isSymbolicLink()) {
              skippedSymlinks += 1;
            } else if (sgSt && sgSt.isDirectory()) {
              const logsDir = path.join(sgDir, 'logs');
              const logsSt = safeLstat(logsDir);
              if (logsSt && logsSt.isSymbolicLink()) {
                skippedSymlinks += 1;
              } else if (logsSt && logsSt.isDirectory()) {
                nestedSt = safeLstat(path.join(logsDir, 'transcript.jsonl'));
                if (nestedSt && nestedSt.isSymbolicLink()) {
                  skippedSymlinks += 1;
                  nestedSt = null;
                }
              }
            }
            const rootTpSt = !nestedSt ? safeLstat(path.join(full, 'transcript.jsonl')) : null;
            if (rootTpSt && rootTpSt.isSymbolicLink()) skippedSymlinks += 1;
            const tpSt = nestedSt && !nestedSt.isSymbolicLink() && nestedSt.isFile()
              ? nestedSt
              : rootTpSt && !rootTpSt.isSymbolicLink() && rootTpSt.isFile()
                ? rootTpSt
                : null;
            if (tpSt) {
              mtimeMs = Math.max(mtimeMs, Math.round(tpSt.mtimeMs || 0));
              estSteps = Math.max(1, Math.round(tpSt.size / 1024));
            }
          }
          const prev = sessionActivity.get(ent.name);
          if (!prev || mtimeMs > prev.mtimeMs) {
            sessionActivity.set(ent.name, { mtimeMs, estSteps: Math.max(estSteps, prev?.estSteps || 0) });
          }
        }
      }
    }

    // 2) Scan conversations/ top-level entries (mtimeMs & size-based step fallback)
    const convDir = path.join(resolvedDataDir, 'conversations');
    const convSt = safeLstat(convDir);
    if (convSt && convSt.isSymbolicLink()) {
      skippedSymlinks += 1;
    } else if (convSt && convSt.isDirectory()) {
      let realConvDir = null;
      try {
        realConvDir = canonicalRealpathSync(convDir);
      } catch {
        realConvDir = null;
      }
      if (realConvDir && isPathWithinBase(realConvDir, realDataDir)) {
        hasDiskData = true;
        let entries = [];
        try {
          entries = fs.readdirSync(convDir, { withFileTypes: true });
        } catch {
          entries = [];
        }
        let convScanned = 0;
        const MAX_CONV_TELEMETRY_ENTRIES = 2000;
        for (const ent of entries) {
          if (convScanned >= MAX_CONV_TELEMETRY_ENTRIES) break;
          convScanned += 1;
          const full = path.join(convDir, ent.name);
          const st = safeLstat(full);
          if (!st) continue;
          if (st.isSymbolicLink()) {
            skippedSymlinks += 1;
            continue;
          }
          if (!st.isFile()) continue;
          const sid = ent.name.replace(/\.[^.]+$/, '') || ent.name;
          const mtimeMs = Math.round(st.mtimeMs || 0);
          const estSteps = Math.max(1, Math.round(st.size / 2048));
          const prev = sessionActivity.get(sid);
          if (!prev) {
            sessionActivity.set(sid, { mtimeMs, estSteps });
          } else {
            sessionActivity.set(sid, {
              mtimeMs: Math.max(prev.mtimeMs, mtimeMs),
              estSteps: Math.max(prev.estSteps, estSteps),
            });
          }
        }
      }
    }
  }

  let active5hSessions = 0;
  let active5hSteps = 0;
  let active7dSessions = 0;
  let active7dSteps = 0;
  for (const item of sessionActivity.values()) {
    const age = now - item.mtimeMs;
    if (age >= -60_000 && age <= SEVEN_DAYS_MS) {
      active7dSessions += 1;
      active7dSteps += item.estSteps;
      if (age <= FIVE_HOURS_MS) {
        active5hSessions += 1;
        active5hSteps += item.estSteps;
      }
    }
  }

  // 3) Optional read-only agy-NOV X-Ray summary merge (<= 256 KB, no symlinks)
  const novRes = readSafeNovXraySummary(resolvedNovDir);
  skippedSymlinks += novRes.skippedSymlinks;
  const novXray = novRes.data;

  const dataSource = novXray ? 'nov-xray' : hasDiskData || session ? 'local-disk' : 'none';
  const snapshot = {
    ok: true,
    readOnly: true,
    cached: false,
    timestamp: now,
    dataDir: resolvedDataDir,
    dataSource,
    cascadeId: safeCid,
    session,
    activity: {
      active5hSessions,
      active5hSteps,
      active7dSessions,
      active7dSteps,
    },
    active5hSessions,
    active5hSteps,
    active7dSessions,
    active7dSteps,
    novXray,
    skippedSymlinks,
  };

  if (telemetryCache.size >= TELEMETRY_CACHE_MAX_ENTRIES) {
    const oldestKey = telemetryCache.keys().next().value;
    if (oldestKey !== undefined) telemetryCache.delete(oldestKey);
  }
  telemetryCache.set(cacheKey, { ts: now, value: snapshot });
  return snapshot;
}

export function createStorageBackup({
  dataDir = DEFAULT_DATA_DIR,
  outDir,
  dryRun = false,
  maxFileBytes = DEFAULT_BACKUP_MAX_FILE_BYTES,
  maxTotalBytes = DEFAULT_BACKUP_MAX_TOTAL_BYTES,
  copyFileFn = copyFileSafeAtomic,
} = {}) {
  if (!outDir || !String(outDir).trim()) {
    throw new Error('createStorageBackup requires a non-empty outDir');
  }

  const fileByteLimit =
    Number.isFinite(Number(maxFileBytes)) && Number(maxFileBytes) > 0
      ? Math.floor(Number(maxFileBytes))
      : DEFAULT_BACKUP_MAX_FILE_BYTES;
  const totalByteLimit =
    Number.isFinite(Number(maxTotalBytes)) && Number(maxTotalBytes) > 0
      ? Math.floor(Number(maxTotalBytes))
      : DEFAULT_BACKUP_MAX_TOTAL_BYTES;

  const resolvedSrc = path.resolve(expandTildePath(dataDir || DEFAULT_DATA_DIR));
  const resolvedOut = path.resolve(expandTildePath(String(outDir)));
  const realSrcCheck = canonicalizeAllowMissingSync(resolvedSrc);
  const realOutCheck = canonicalizeAllowMissingSync(resolvedOut);

  // Prevent infinite recursion when outDir is equal to or inside dataDir (both lexical and canonical realpath)
  if (isPathInsideOrEqual(resolvedOut, resolvedSrc) || isPathInsideOrEqual(realOutCheck, realSrcCheck)) {
    throw new Error('Backup outDir cannot be the same as or inside source dataDir (infinite recursion risk)');
  }

  let rootStat = null;
  try {
    rootStat = fs.statSync(resolvedSrc);
  } catch {
    rootStat = null;
  }
  if (!rootStat || !rootStat.isDirectory()) {
    return {
      ok: false,
      exists: false,
      dryRun: Boolean(dryRun),
      dataDir: resolvedSrc,
      outDir: resolvedOut,
      walActive: false,
      activeDbPaths: [],
      warnings: ['Source dataDir does not exist'],
      fileCount: 0,
      totalBytes: 0,
      bytesWritten: 0,
      copiedFiles: 0,
      skippedCount: 0,
      failedCount: 0,
      files: [],
      skipped: [],
    };
  }

  const activeDbPaths = [];
  const activeDbSet = new Set();
  const warnings = [];
  const skippedActiveDbs = [];
  const skippedOversizedFiles = [];
  const skippedOverTotalBudget = [];
  const skippedDepthDirs = [];
  const skippedUnreadablePaths = [];
  const skippedSpecialPaths = [];
  const candidateFiles = [];
  const files = [];
  const skipped = [];

  const checkSqliteActiveLock = (dbFullPath, dbRelPath) => {
    const comp = inspectSqliteCompanions(dbFullPath);
    if (comp.active && !activeDbSet.has(dbRelPath)) {
      activeDbSet.add(dbRelPath);
      activeDbPaths.push(dbRelPath);
      warnings.push(
        `SQLite journal/WAL active (${dbRelPath}: wal=${comp.walBytes} B, shm=${comp.shmBytes} B, journal=${comp.journalBytes} B). Close Antigravity before modifying or copying SQLite files directly.`
      );
    }
    return comp.active;
  };

  walkDirectorySafe(resolvedSrc, {
    getMaxDepth: (relPath) => (relPath === 'brain' || relPath.startsWith('brain/') ? MAX_WALK_DEPTH + 2 : MAX_WALK_DEPTH),
    onSymlink: ({ relPath }) => {
      skipped.push({ relPath, reason: 'symlink' });
    },
    onDepthLimit: ({ relPath, depth, maxDepth }) => {
      const rp = relPath || '.';
      skippedDepthDirs.push(rp);
      skipped.push({ relPath: rp, reason: 'depth-limit-exceeded', depth, maxDepth });
    },
    onUnreadable: ({ relPath, code }) => {
      const rp = relPath || '.';
      skippedUnreadablePaths.push(rp);
      skipped.push({ relPath: rp, reason: `unreadable: ${code || 'READ_ERROR'}` });
    },
    onSpecial: ({ relPath }) => {
      const rp = relPath || '.';
      skippedSpecialPaths.push(rp);
      skipped.push({ relPath: rp, reason: 'special-file' });
    },
    onFile: ({ fullPath, relPath, name, stat }) => {
      const topSegment = relPath.split('/')[0];
      const isRootFile = !relPath.includes('/');
      const isPriorityTree = BACKUP_PRIORITY_ROOTS.has(topSegment);

      if (isLockFilename(name)) {
        const companionBase = getBaseSqliteDbPathFromWalOrShm(fullPath);
        if (companionBase && stat.size > 0) {
          checkSqliteActiveLock(companionBase, toPosixRel(resolvedSrc, companionBase));
        }
        skipped.push({ relPath, bytes: stat.size, reason: 'lock-or-wal-file' });
        return;
      }

      if (isSqliteDbFilename(name) && checkSqliteActiveLock(fullPath, relPath)) {
        skippedActiveDbs.push(relPath);
        skipped.push({ relPath, bytes: stat.size, reason: 'sqlite-wal-active' });
        return;
      }

      if (!isPriorityTree && !isRootFile) {
        skipped.push({ relPath, bytes: stat.size, reason: 'non-essential-subdir' });
        return;
      }

      if (stat.size > fileByteLimit) {
        skippedOversizedFiles.push(relPath);
        skipped.push({ relPath, bytes: stat.size, reason: 'exceeds-max-file-bytes' });
        return;
      }

      candidateFiles.push({
        srcPath: fullPath,
        relPath,
        bytes: stat.size,
      });
    },
  });

  activeDbPaths.sort((a, b) => a.localeCompare(b));
  const walActive = activeDbPaths.length > 0;
  candidateFiles.sort((a, b) => a.relPath.localeCompare(b.relPath));

  let plannedBytes = 0;
  for (const item of candidateFiles) {
    if (plannedBytes + item.bytes > totalByteLimit) {
      skippedOverTotalBudget.push(item.relPath);
      skipped.push({ relPath: item.relPath, bytes: item.bytes, reason: 'exceeds-max-total-bytes' });
      continue;
    }
    plannedBytes += item.bytes;
    files.push(item);
  }

  if (skippedActiveDbs.length > 0) {
    warnings.push(`Skipped active SQLite database(s) with WAL/SHM lock: ${skippedActiveDbs.join(', ')}`);
  }
  if (skippedOversizedFiles.length > 0) {
    warnings.push(
      `Skipped ${skippedOversizedFiles.length} file(s) exceeding maxFileBytes limit (${formatBytes(fileByteLimit)}).`
    );
  }
  if (skippedOverTotalBudget.length > 0) {
    warnings.push(
      `Skipped ${skippedOverTotalBudget.length} file(s) exceeding maxTotalBytes budget (${formatBytes(totalByteLimit)}).`
    );
  }
  if (skippedDepthDirs.length > 0) {
    warnings.push(
      `Skipped ${skippedDepthDirs.length} deep director(y/ies) exceeding traversal depth cap: ${skippedDepthDirs.slice(0, 5).join(', ')}`
    );
  }
  if (skippedUnreadablePaths.length > 0) {
    warnings.push(
      `Skipped ${skippedUnreadablePaths.length} unreadable path(s) during directory scan: ${skippedUnreadablePaths.slice(0, 5).join(', ')}`
    );
  }
  if (skippedSpecialPaths.length > 0) {
    warnings.push(
      `Skipped ${skippedSpecialPaths.length} special filesystem entr(y/ies) (FIFO/socket/device): ${skippedSpecialPaths.slice(0, 5).join(', ')}`
    );
  }

  const hasReadErrors = skippedUnreadablePaths.length > 0;
  const totalBytes = plannedBytes;

  if (dryRun) {
    const conflicts = [];
    for (const f of files) {
      const destCandidate = path.join(resolvedOut, ...f.relPath.split('/'));
      const st = safeLstat(destCandidate);
      if (st) {
        conflicts.push({
          relPath: f.relPath,
          kind: st.isSymbolicLink() ? 'symlink' : st.isDirectory() ? 'directory' : 'existing-file',
        });
      }
    }
    if (conflicts.length > 0) {
      warnings.push(`${conflicts.length} file(s) already exist at destination and would be replaced on backup`);
    }
    return {
      ok: !hasReadErrors,
      ...(hasReadErrors ? { partial: true, hasReadErrors: true, unreadableCount: skippedUnreadablePaths.length } : {}),
      exists: true,
      dryRun: true,
      dataDir: resolvedSrc,
      outDir: resolvedOut,
      walActive,
      activeDbPaths,
      warnings,
      fileCount: files.length,
      totalBytes,
      bytesWritten: 0,
      copiedFiles: 0,
      skippedCount: skipped.length,
      failedCount: 0,
      conflictCount: conflicts.length,
      conflicts,
      files: files.map(({ relPath, bytes }) => ({ relPath, bytes })),
      skipped,
    };
  }

  assertNoSymlinkAncestors(resolvedOut);
  const preOutStat = safeLstat(resolvedOut);
  if (preOutStat && (preOutStat.isSymbolicLink() || !preOutStat.isDirectory())) {
    throw new Error(`Security violation: backup outDir must not be a symlink or non-directory (${resolvedOut})`);
  }
  fs.mkdirSync(resolvedOut, { recursive: true });
  assertNoSymlinkAncestors(resolvedOut);
  const realDestRoot = canonicalRealpathSync(resolvedOut);
  const realSrcRoot = canonicalRealpathSync(resolvedSrc);
  if (isPathInsideOrEqual(realDestRoot, realSrcRoot)) {
    throw new Error('Backup outDir cannot be the same as or inside source dataDir (infinite recursion risk)');
  }

  let copiedFiles = 0;
  let copiedBytes = 0;
  const copiedList = [];
  const copyErrors = [];

  for (const f of files) {
    const destPath = path.join(resolvedOut, ...f.relPath.split('/'));
    if (!isPathWithinBase(destPath, resolvedOut)) {
      throw new Error(`Security violation: backup destination escapes outDir (${destPath})`);
    }
    let srcPreStat;
    try {
      srcPreStat = fs.lstatSync(f.srcPath);
    } catch (err) {
      const errReason = `copy-failed: ${err?.code || 'ERR_LSTAT'}`;
      skipped.push({ relPath: f.relPath, bytes: f.bytes, reason: errReason });
      copyErrors.push({ relPath: f.relPath, reason: errReason });
      continue;
    }
    if (srcPreStat.isSymbolicLink() || !srcPreStat.isFile()) {
      const errReason = srcPreStat.isSymbolicLink()
        ? 'copy-failed: ENOTREG_SOURCE_SYMLINK'
        : 'copy-failed: ENOTREG_SOURCE';
      skipped.push({ relPath: f.relPath, bytes: f.bytes, reason: errReason });
      copyErrors.push({ relPath: f.relPath, reason: errReason });
      continue;
    }
    let realFileSrc;
    try {
      realFileSrc = canonicalRealpathSync(f.srcPath);
    } catch (err) {
      if (err?.code === 'ENOENT' || err?.code === 'ENOTDIR' || err?.code === 'EACCES') {
        const errReason = `copy-failed: ${err.code}`;
        skipped.push({ relPath: f.relPath, bytes: f.bytes, reason: errReason });
        copyErrors.push({ relPath: f.relPath, reason: errReason });
        continue;
      }
      throw err;
    }
    if (isPathInsideOrEqual(realFileSrc, realDestRoot) || isPathInsideOrEqual(realFileSrc, resolvedOut)) {
      throw new Error(`Security violation: source file resolves inside backup outDir (${f.srcPath})`);
    }
    // Check every directory segment inside destRoot and the target file itself against symlinks/junctions
    const relParent = path.relative(resolvedOut, path.dirname(destPath));
    let cur = resolvedOut;
    if (relParent && relParent !== '.') {
      for (const seg of relParent.split(path.sep)) {
        if (!seg || seg === '.') continue;
        cur = path.join(cur, seg);
        const segStat = safeLstat(cur);
        if (segStat && segStat.isSymbolicLink()) {
          throw new Error(`Security violation: refusing symlink directory inside backup destination (${cur})`);
        }
        if (segStat && !segStat.isDirectory()) {
          throw new Error(`Security violation: non-directory segment inside backup destination (${cur})`);
        }
      }
    }
    const existingDestStat = safeLstat(destPath);
    if (existingDestStat && existingDestStat.isSymbolicLink()) {
      throw new Error(`Security violation: refusing symlink target inside backup destination (${destPath})`);
    }

    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    const realParentDir = canonicalRealpathSync(path.dirname(destPath));
    if (!isPathWithinBase(realParentDir, realDestRoot)) {
      throw new Error(`Security violation: resolved backup parent escapes destRoot (${destPath})`);
    }
    const realDestFile = path.join(realParentDir, path.basename(destPath));
    if (realDestFile === realFileSrc) {
      throw new Error(`Backup source and destination resolve to identical file (${destPath})`);
    }
    const postDestStat = safeLstat(destPath);
    if (postDestStat && postDestStat.isSymbolicLink()) {
      throw new Error(`Security violation: refusing symlink target inside backup destination (${destPath})`);
    }

    const isSqlite = isSqliteDbFilename(path.basename(f.srcPath));
    if (isSqlite && checkSqliteActiveLock(f.srcPath, f.relPath)) {
      skippedActiveDbs.push(f.relPath);
      skipped.push({ relPath: f.relPath, bytes: f.bytes, reason: 'sqlite-wal-active' });
      continue;
    }

    const remainingTotalBytes = totalByteLimit - copiedBytes;
    if (remainingTotalBytes <= 0) {
      skipped.push({ relPath: f.relPath, bytes: f.bytes, reason: 'exceeds-max-total-bytes' });
      continue;
    }
    const perFileMaxBytes = Math.min(fileByteLimit, remainingTotalBytes);

    if (isSqlite) {
      const readPreciseLstat = (p) => {
        try {
          return fs.lstatSync(p, { bigint: true });
        } catch {
          return null;
        }
      };
      const preSrcStat = readPreciseLstat(f.srcPath);
      const stageDest = path.join(
        path.dirname(destPath),
        `.${path.basename(destPath)}.bakstage.${process.pid}.${Date.now()}`
      );
      try {
        try { fs.rmSync(stageDest, { force: true }); } catch {}
        const actualCopied = copyFileFn(f.srcPath, stageDest, realDestRoot, { maxBytes: perFileMaxBytes });
        const concurrentLock = checkSqliteActiveLock(f.srcPath, f.relPath);
        const postSrcStat = readPreciseLstat(f.srcPath);
        const srcMutated =
          !preSrcStat ||
          !postSrcStat ||
          preSrcStat.isSymbolicLink() ||
          postSrcStat.isSymbolicLink() ||
          !postSrcStat.isFile() ||
          postSrcStat.dev !== preSrcStat.dev ||
          postSrcStat.ino !== preSrcStat.ino ||
          postSrcStat.size !== preSrcStat.size ||
          postSrcStat.mtimeNs !== preSrcStat.mtimeNs ||
          postSrcStat.ctimeNs !== preSrcStat.ctimeNs;

        if (concurrentLock || srcMutated) {
          try { fs.rmSync(stageDest, { force: true }); } catch {}
          if (srcMutated && !concurrentLock) {
            if (!activeDbSet.has(f.relPath)) {
              activeDbSet.add(f.relPath);
              activeDbPaths.push(f.relPath);
            }
            warnings.push(
              `Skipped SQLite database modified during backup (${f.relPath}); discarded inconsistent copy.`
            );
          }
          const driftReason = concurrentLock ? 'sqlite-wal-active-during-copy' : 'sqlite-concurrent-write';
          skippedActiveDbs.push(f.relPath);
          skipped.push({
            relPath: f.relPath,
            bytes: f.bytes,
            reason: driftReason,
          });
          copyErrors.push({ relPath: f.relPath, reason: driftReason });
          continue;
        }

        const stageStat = safeLstat(stageDest);
        if (stageStat) {
          if (stageStat.isSymbolicLink() || !stageStat.isFile()) {
            throw new Error(`Security violation: staged SQLite backup is not a regular file (${stageDest})`);
          }
          fs.renameSync(stageDest, destPath);
        } else if (copyFileFn === copyFileSafeAtomic) {
          throw Object.assign(new Error(`Staged SQLite backup missing before commit (${stageDest})`), {
            code: 'STAGE_MISSING',
          });
        }
        const recordedBytes =
          typeof actualCopied === 'number' && Number.isFinite(actualCopied) ? actualCopied : f.bytes;
        copiedFiles += 1;
        copiedBytes += recordedBytes;
        copiedList.push({ relPath: f.relPath, bytes: recordedBytes });
      } catch (err) {
        try { fs.rmSync(stageDest, { force: true }); } catch {}
        if (/Security violation/i.test(err?.message || '')) throw err;
        const errReason = `copy-failed: ${err?.code || err?.message || 'error'}`;
        skipped.push({ relPath: f.relPath, bytes: f.bytes, reason: errReason });
        copyErrors.push({ relPath: f.relPath, reason: errReason });
      }
      continue;
    }

    try {
      const actualCopied = copyFileFn(f.srcPath, destPath, realDestRoot, { maxBytes: perFileMaxBytes });
      const recordedBytes = typeof actualCopied === 'number' && Number.isFinite(actualCopied) ? actualCopied : f.bytes;
      copiedFiles += 1;
      copiedBytes += recordedBytes;
      copiedList.push({ relPath: f.relPath, bytes: recordedBytes });
    } catch (err) {
      if (/Security violation/i.test(err?.message || '')) throw err;
      const errReason = `copy-failed: ${err?.code || err?.message || 'error'}`;
      skipped.push({ relPath: f.relPath, bytes: f.bytes, reason: errReason });
      copyErrors.push({ relPath: f.relPath, reason: errReason });
    }
  }

  if (copyErrors.length > 0) {
    warnings.push(`Failed to copy ${copyErrors.length} file(s): ${copyErrors.map((e) => `${e.relPath} (${e.reason})`).join(', ')}`);
  }

  const isPartial = copyErrors.length > 0 || hasReadErrors;
  return {
    ok: !isPartial,
    ...(isPartial
      ? {
          partial: true,
          ...(copyErrors.length > 0 ? { copyErrors } : {}),
          ...(hasReadErrors ? { hasReadErrors: true, unreadableCount: skippedUnreadablePaths.length } : {}),
        }
      : {}),
    exists: true,
    dryRun: false,
    dataDir: resolvedSrc,
    outDir: resolvedOut,
    walActive: activeDbPaths.length > 0 || walActive,
    activeDbPaths: [...activeDbPaths].sort((a, b) => a.localeCompare(b)),
    warnings,
    fileCount: files.length,
    totalBytes: copiedBytes,
    bytesWritten: copiedBytes,
    copiedFiles,
    skippedCount: skipped.length,
    failedCount: copyErrors.length,
    files: copiedList,
    skipped,
  };
}

function formatUsage() {
  return [
    'Usage:',
    '  node cli/storage-doctor.mjs audit [--data-dir=<dir>] [--top=<n>] [--json]',
    '  node cli/storage-doctor.mjs backup --out=<dir> [--data-dir=<dir>] [--dry-run] [--json]',
    '  node cli/storage-doctor.mjs export --session=<id> [--data-dir=<dir>] [--format=md|json] [--out=<file>]',
    '  node cli/storage-doctor.mjs search --q=<keyword> [--data-dir=<dir>] [--limit=<1..20>] [--json]',
  ].join('\n');
}

export async function runStorageDoctorCli(argv = process.argv.slice(2)) {
  const opts = parseStorageArgs(argv);
  if (opts.help) {
    console.log(formatUsage());
    return;
  }

  if (opts.command === 'audit') {
    const report = auditAntigravityStorage({ dataDir: opts.dataDir, topN: opts.topN });
    if (opts.json) console.log(JSON.stringify(report, null, 2));
    else console.log(formatStorageAuditHuman(report));
    return;
  }

  if (opts.command === 'backup') {
    const res = createStorageBackup({
      dataDir: opts.dataDir,
      outDir: opts.outDir,
      dryRun: opts.dryRun,
    });
    if (opts.json) {
      console.log(JSON.stringify(res, null, 2));
    } else {
      const mode = res.dryRun
        ? !res.ok || res.partial
          ? 'DRY RUN PARTIAL'
          : 'DRY RUN'
        : res.partial || !res.ok
          ? 'BACKUP PARTIAL'
          : 'BACKUP COMPLETE';
      const actualFiles = res.dryRun ? res.fileCount : Number.isInteger(res.copiedFiles) ? res.copiedFiles : res.fileCount;
      const errCount = Array.isArray(res.copyErrors) ? res.copyErrors.length : 0;
      const errSuffix = errCount > 0 ? `, ${errCount} failed (planned ${res.fileCount})` : '';
      console.log(`[storage-doctor] ${mode}: ${actualFiles} file(s)${errSuffix}, ${formatBytes(res.totalBytes)} -> ${res.outDir}`);
      if (res.walActive) {
        console.log('⚠ WAL active detected; live SQLite WAL/SHM/DB lock files were skipped safely.');
      }
      for (const w of res.warnings) console.log(`  • ${w}`);
    }
    if (!res.ok) process.exitCode = 1;
    return;
  }

  if (opts.command === 'search') {
    const report = searchSanitizedSessions({
      dataDir: opts.dataDir,
      query: opts.query,
      limit: opts.limit,
    });
    if (opts.json) console.log(JSON.stringify(report, null, 2));
    else console.log(formatStorageSearchHuman(report));
    return;
  }

  if (opts.command === 'export') {
    const res = exportSanitizedSession({
      dataDir: opts.dataDir,
      sessionId: opts.sessionId,
      outFile: opts.outFile,
      format: opts.format,
    });
    if (typeof res === 'string') {
      process.stdout.write(res);
    } else if (opts.json) {
      console.log(JSON.stringify({ ...res, content: undefined }, null, 2));
    } else {
      console.log(
        `[storage-doctor] Exported ${res.entryCount} entries (${formatBytes(res.bytes)}) -> ${res.outFile}`
      );
    }
  }
}
