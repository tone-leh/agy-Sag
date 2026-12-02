/**
 * Read-only storage audit: SQLite DB/WAL/SHM lock detection, header magic probes,
 * metadata anomaly scanning, brain/orphan classification, and human-readable formatter.
 */
import fs from 'node:fs';
import path from 'node:path';
import { expandTildePath } from '../platform-utils.mjs';
import { readSafeTextFileNoFollow } from '../shared/bounded-io.mjs';
import {
  DEFAULT_DATA_DIR,
  MAX_WALK_DEPTH,
  formatBytes,
  getBaseSqliteDbPathFromWalOrShm,
  inspectSqliteCompanions,
  isSqliteDbFilename,
  safeLstat,
  toPosixRel,
  walkDirectorySafe,
} from './redaction.mjs';

const MAX_METADATA_SCAN_BYTES = 512 * 1024;
const DEFAULT_AUDIT_MAX_FILES = 50_000;
const DEFAULT_AUDIT_MAX_METADATA_SCANS = 2_000;
const DEFAULT_AUDIT_MAX_DURATION_MS = 4_000;
const SQLITE_MAGIC_HEADER = Buffer.from('SQLite format 3\0', 'ascii');

function compareTopFile(a, b) {
  return b.bytes - a.bytes || a.relPath.localeCompare(b.relPath);
}

function insertTopFile(topFiles, item, limit) {
  if (limit <= 0) return;
  if (topFiles.length >= limit && compareTopFile(item, topFiles[topFiles.length - 1]) >= 0) {
    return;
  }
  let lo = 0;
  let hi = topFiles.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (compareTopFile(item, topFiles[mid]) < 0) hi = mid;
    else lo = mid + 1;
  }
  topFiles.splice(lo, 0, item);
  if (topFiles.length > limit) topFiles.length = limit;
}

function isScannableMetadataFile(relPath, bytes) {
  if (bytes <= 0 || bytes > MAX_METADATA_SCAN_BYTES) return false;
  const lower = relPath.toLowerCase();
  return lower.endsWith('.json') || lower.endsWith('.pbtxt') || lower.endsWith('.txt');
}

function probeSqliteHeaderReadOnly(dbPath, fileBytes) {
  if (fileBytes === 0) {
    return { valid: false, reason: 'corrupt-sqlite-header', bytes: 0 };
  }
  let fd = null;
  try {
    let openFlags = fs.constants.O_RDONLY;
    if (process.platform !== 'win32') {
      if (typeof fs.constants?.O_NOFOLLOW === 'number') openFlags |= fs.constants.O_NOFOLLOW;
      if (typeof fs.constants?.O_NONBLOCK === 'number') openFlags |= fs.constants.O_NONBLOCK;
    }
    fd = fs.openSync(dbPath, openFlags);
    const st = fs.fstatSync(fd);
    if (!st.isFile()) {
      return { valid: true, reason: null, bytes: fileBytes };
    }
    const header = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, header, 0, 16, 0);
    if (bytesRead < 16 || !header.equals(SQLITE_MAGIC_HEADER)) {
      return { valid: false, reason: 'corrupt-sqlite-header', bytes: fileBytes };
    }
    return { valid: true, reason: null, bytes: fileBytes };
  } catch {
    return { valid: true, reason: null, bytes: fileBytes };
  } finally {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch {}
    }
  }
}

function inspectMetadataAnomalies(fullPath, relPath, bytes, anomalies, rootDir = null) {
  if (bytes <= 0 || bytes > MAX_METADATA_SCAN_BYTES) return;
  const lower = relPath.toLowerCase();
  const isJson = lower.endsWith('.json');
  const isPbtxt = lower.endsWith('.pbtxt') || lower.endsWith('.txt');
  if (!isJson && !isPbtxt) return;

  const parentDir = path.dirname(fullPath);
  const readRes = readSafeTextFileNoFollow(fullPath, {
    maxBytes: MAX_METADATA_SCAN_BYTES,
    baseDir: parentDir,
    homeDir: rootDir || parentDir,
  });
  if (!readRes.ok || !readRes.exists || typeof readRes.text !== 'string') return;
  const text = readRes.text;

  if (/(?:["']?project_id["']?\s*:\s*""|"project_id"\s*:\s*null)/i.test(text)) {
    anomalies.push({
      type: 'empty-project-id',
      relPath,
      detail: 'Detected empty project_id field in metadata file (read-only finding)',
    });
  }

  if (isJson) {
    try {
      JSON.parse(text);
    } catch {
      anomalies.push({
        type: 'invalid-json',
        relPath,
        detail: 'Malformed JSON file (read-only finding)',
      });
    }
  }
}

function inspectSqliteStatus(
  resolvedDir,
  discoveredDbPaths = [],
  firstProbeIssues = null,
  firstPassActiveSignals = null
) {
  const candidateSet = new Set();
  for (const p of discoveredDbPaths || []) {
    if (p) candidateSet.add(path.resolve(p));
  }
  const defaultDb = path.join(resolvedDir, 'conversation_summaries.db');
  const defaultComp = inspectSqliteCompanions(defaultDb);
  if (
    defaultComp.dbExists ||
    defaultComp.walExists ||
    defaultComp.shmExists ||
    defaultComp.journalExists ||
    defaultComp.active
  ) {
    candidateSet.add(defaultDb);
  }

  const sortedPaths = [...candidateSet].sort((a, b) =>
    toPosixRel(resolvedDir, a).localeCompare(toPosixRel(resolvedDir, b))
  );

  const databases = [];
  const activeDbPaths = [];
  const warnings = [];

  for (const dbPath of sortedPaths) {
    const comp = inspectSqliteCompanions(dbPath);
    const initialIssues =
      firstProbeIssues && firstProbeIssues.has(dbPath) ? [...firstProbeIssues.get(dbPath)] : [];
    const initialSignals =
      firstPassActiveSignals && firstPassActiveSignals.has(dbPath) ? [...firstPassActiveSignals.get(dbPath)] : [];
    const combinedErrors = Array.from(new Set([...(comp.companionErrors || []), ...initialIssues]));
    const disappearedActiveSignals = !comp.active ? initialSignals : [];
    const effectiveActive = Boolean(comp.active || combinedErrors.length > 0 || disappearedActiveSignals.length > 0);
    if (!comp.dbExists && !comp.walExists && !comp.shmExists && !comp.journalExists && !effectiveActive) continue;

    const { dbExists, dbBytes, walExists, walBytes, shmExists, shmBytes, journalExists, journalBytes } = comp;
    const relDbPath = toPosixRel(resolvedDir, dbPath);

    databases.push({
      dbPath: relDbPath,
      dbExists,
      dbBytes,
      walExists,
      walBytes,
      shmExists,
      shmBytes,
      journalExists,
      journalBytes,
      walActive: effectiveActive,
    });

    if (effectiveActive) {
      activeDbPaths.push(relDbPath);
      const notes = [];
      if (combinedErrors.length > 0) notes.push(`probe issues: ${combinedErrors.join(', ')}`);
      if (disappearedActiveSignals.length > 0) {
        notes.push(`initial scan observed: ${disappearedActiveSignals.join(', ')}`);
      }
      const errSuffix = notes.length > 0 ? `; ${notes.join('; ')}` : '';
      warnings.push(
        `SQLite journal/WAL active (${relDbPath}: wal=${walBytes} B, shm=${shmBytes} B, journal=${journalBytes} B${errSuffix}). Close Antigravity before modifying or copying SQLite files directly.`
      );
    }
  }

  const primary =
    databases.find((d) => d.dbPath === 'conversation_summaries.db') ||
    databases.find((d) => d.walActive) ||
    databases[0] ||
    null;

  return {
    dbPath: primary ? primary.dbPath : null,
    dbExists: databases.some((d) => d.dbExists),
    dbBytes: primary ? primary.dbBytes : 0,
    walExists: databases.some((d) => d.walExists),
    walBytes: databases.reduce((sum, d) => sum + d.walBytes, 0),
    shmExists: databases.some((d) => d.shmExists),
    shmBytes: databases.reduce((sum, d) => sum + d.shmBytes, 0),
    journalExists: databases.some((d) => d.journalExists),
    journalBytes: databases.reduce((sum, d) => sum + d.journalBytes, 0),
    walActive: activeDbPaths.length > 0,
    activeDbPaths,
    databases,
    warnings,
  };
}

export function auditAntigravityStorage({
  dataDir = DEFAULT_DATA_DIR,
  topN = 10,
  maxFiles = DEFAULT_AUDIT_MAX_FILES,
  maxMetadataScans = DEFAULT_AUDIT_MAX_METADATA_SCANS,
  maxDurationMs = DEFAULT_AUDIT_MAX_DURATION_MS,
} = {}) {
  const resolvedDir = path.resolve(expandTildePath(dataDir || DEFAULT_DATA_DIR));
  const topLimit = Number.isInteger(topN) && topN > 0 ? topN : 10;
  const fileLimit =
    Number.isFinite(Number(maxFiles)) && Number(maxFiles) > 0
      ? Math.floor(Number(maxFiles))
      : DEFAULT_AUDIT_MAX_FILES;
  const metadataLimit =
    Number.isFinite(Number(maxMetadataScans)) && Number(maxMetadataScans) >= 0
      ? Math.floor(Number(maxMetadataScans))
      : DEFAULT_AUDIT_MAX_METADATA_SCANS;
  const durationLimit =
    Number.isFinite(Number(maxDurationMs)) && Number(maxDurationMs) > 0
      ? Math.floor(Number(maxDurationMs))
      : DEFAULT_AUDIT_MAX_DURATION_MS;

  let rootStat = null;
  try {
    rootStat = fs.statSync(resolvedDir);
  } catch {
    rootStat = null;
  }

  if (!rootStat || !rootStat.isDirectory()) {
    return {
      ok: true,
      exists: false,
      dataDir: resolvedDir,
      totalFiles: 0,
      totalDirs: 0,
      totalBytes: 0,
      skippedSymlinks: 0,
      truncated: false,
      truncatedDirs: [],
      topFiles: [],
      brain: { exists: false, sessionCount: 0, totalBytes: 0, sessions: [] },
      conversations: { exists: false, fileCount: 0, totalBytes: 0, files: [] },
      sqlite: {
        dbPath: null,
        dbExists: false,
        dbBytes: 0,
        walExists: false,
        walBytes: 0,
        shmExists: false,
        shmBytes: 0,
        walActive: false,
        activeDbPaths: [],
        databases: [],
        warnings: [],
      },
      orphans: [],
      corruptFiles: [],
      anomalies: [],
      warnings: [],
    };
  }

  const startedAt = Date.now();
  let totalFiles = 0;
  let totalDirs = 0;
  let totalBytes = 0;
  let skippedSymlinks = 0;
  let truncated = false;
  const truncationReasons = new Set();
  const truncatedDirs = [];
  let metadataScanned = 0;
  let stopRequested = false;

  const topFiles = [];
  const corruptFiles = [];
  const anomalies = [];
  const discoveredDbPaths = new Set();
  const firstProbeIssues = new Map();
  const recordFirstProbeIssue = (targetDb, note) => {
    if (!targetDb || !note) return;
    const key = path.resolve(targetDb);
    if (!firstProbeIssues.has(key)) firstProbeIssues.set(key, new Set());
    firstProbeIssues.get(key).add(note);
  };
  const firstPassActiveSignals = new Map();
  const recordFirstPassActiveSignal = (targetDb, note) => {
    if (!targetDb || !note) return;
    const key = path.resolve(targetDb);
    if (!firstPassActiveSignals.has(key)) firstPassActiveSignals.set(key, new Set());
    firstPassActiveSignals.get(key).add(note);
  };

  let convExists = false;
  const convFiles = [];
  let convTotalBytes = 0;
  const convIdSet = new Set();

  let brainExists = false;
  let brainTotalBytes = 0;
  const brainSessionMap = new Map();

  let opsCount = 0;
  const checkStop = () => {
    if (stopRequested) return true;
    if (totalFiles >= fileLimit) {
      truncated = true;
      truncationReasons.add('max-files');
      stopRequested = true;
      return true;
    }
    opsCount += 1;
    if ((opsCount & 15) === 0 && Date.now() - startedAt >= durationLimit) {
      truncated = true;
      truncationReasons.add('max-duration');
      stopRequested = true;
      return true;
    }
    return false;
  };

  walkDirectorySafe(resolvedDir, {
    shouldStop: checkStop,
    getMaxDepth: (relPath) => (relPath === 'brain' || relPath.startsWith('brain/') ? MAX_WALK_DEPTH + 2 : MAX_WALK_DEPTH),
    onDepthLimit: ({ relPath }) => {
      truncatedDirs.push(relPath);
    },
    onSymlink: ({ fullPath, name } = {}) => {
      skippedSymlinks += 1;
      if (name && isSqliteDbFilename(name)) {
        discoveredDbPaths.add(fullPath);
        recordFirstProbeIssue(fullPath, `${name}: symlink target skipped`);
      } else if (fullPath) {
        const baseDb = getBaseSqliteDbPathFromWalOrShm(fullPath);
        if (baseDb) {
          discoveredDbPaths.add(baseDb);
          recordFirstProbeIssue(baseDb, `${name || path.basename(fullPath)}: symlink companion skipped`);
        }
      }
    },
    onUnreadable: ({ fullPath, name, code } = {}) => {
      if (name && isSqliteDbFilename(name)) {
        discoveredDbPaths.add(fullPath);
        recordFirstProbeIssue(fullPath, `${name}: probe failed (${code || 'ERR_PROBE'})`);
      } else if (fullPath) {
        const baseDb = getBaseSqliteDbPathFromWalOrShm(fullPath);
        if (baseDb) {
          discoveredDbPaths.add(baseDb);
          recordFirstProbeIssue(baseDb, `${name || path.basename(fullPath)}: probe failed (${code || 'ERR_PROBE'})`);
        }
      }
    },
    onSpecial: ({ fullPath, name } = {}) => {
      if (name && isSqliteDbFilename(name)) {
        discoveredDbPaths.add(fullPath);
        recordFirstProbeIssue(fullPath, `${name}: non-regular special file`);
      } else if (fullPath) {
        const baseDb = getBaseSqliteDbPathFromWalOrShm(fullPath);
        if (baseDb) {
          discoveredDbPaths.add(baseDb);
          recordFirstProbeIssue(baseDb, `${name || path.basename(fullPath)}: non-regular special companion file`);
        }
      }
    },
    onDir: ({ fullPath, relPath, name, depth }) => {
      totalDirs += 1;
      if (isSqliteDbFilename(name)) discoveredDbPaths.add(fullPath);
      else {
        const baseDb = getBaseSqliteDbPathFromWalOrShm(fullPath);
        if (baseDb) discoveredDbPaths.add(baseDb);
      }
      if (depth === 0) {
        if (name === 'conversations') convExists = true;
        else if (name === 'brain') brainExists = true;
      } else if (depth === 1 && relPath.startsWith('brain/')) {
        if (!brainSessionMap.has(name)) {
          brainSessionMap.set(name, {
            sessionId: name,
            relPath: `brain/${name}`,
            bytes: 0,
            fileCount: 0,
            nestedTranscriptBytes: null,
            rootTranscriptBytes: null,
          });
        }
      }
    },
    onFile: ({ fullPath, relPath, name, stat }) => {
      totalFiles += 1;
      totalBytes += stat.size;
      insertTopFile(
        topFiles,
        {
          relPath,
          bytes: stat.size,
          mtimeMs: Math.round(stat.mtimeMs),
        },
        topLimit
      );

      if (isSqliteDbFilename(name)) {
        discoveredDbPaths.add(fullPath);
      } else {
        const companionBase = getBaseSqliteDbPathFromWalOrShm(fullPath);
        if (companionBase) {
          discoveredDbPaths.add(companionBase);
          const lowerName = String(name || '').toLowerCase();
          if (
            lowerName.endsWith('-shm') ||
            ((lowerName.endsWith('-wal') || lowerName.endsWith('-journal')) && stat.size > 0)
          ) {
            recordFirstPassActiveSignal(companionBase, `${name} (${stat.size} B)`);
          }
        }
      }

      if (name.toLowerCase().endsWith('.jsonl') && stat.size === 0) {
        corruptFiles.push({
          relPath,
          bytes: 0,
          reason: 'empty-jsonl',
        });
      }

      if (isScannableMetadataFile(relPath, stat.size)) {
        if (metadataScanned < metadataLimit) {
          metadataScanned += 1;
          inspectMetadataAnomalies(fullPath, relPath, stat.size, anomalies, resolvedDir);
        } else {
          truncated = true;
          truncationReasons.add('max-metadata-scans');
        }
      }

      if (relPath.startsWith('conversations/')) {
        convTotalBytes += stat.size;
        convFiles.push({ relPath, name, bytes: stat.size });
        const stem = name.replace(/\.[^.]+$/, '');
        if (stem) convIdSet.add(stem);
      } else if (relPath.startsWith('brain/')) {
        const firstSlash = relPath.indexOf('/');
        const secondSlash = relPath.indexOf('/', firstSlash + 1);
        if (secondSlash > firstSlash + 1) {
          const sessionId = relPath.slice(firstSlash + 1, secondSlash);
          let sess = brainSessionMap.get(sessionId);
          if (!sess) {
            sess = {
              sessionId,
              relPath: `brain/${sessionId}`,
              bytes: 0,
              fileCount: 0,
              nestedTranscriptBytes: null,
              rootTranscriptBytes: null,
            };
            brainSessionMap.set(sessionId, sess);
          }
          sess.bytes += stat.size;
          sess.fileCount += 1;
          brainTotalBytes += stat.size;
          const tail = relPath.slice(secondSlash + 1);
          if (tail === '.system_generated/logs/transcript.jsonl') {
            sess.nestedTranscriptBytes = stat.size;
          } else if (tail === 'transcript.jsonl') {
            sess.rootTranscriptBytes = stat.size;
          }
        }
      }
    },
  });

  const brainSessions = [];
  const orphans = [];
  const skipOrphanDetection = stopRequested;

  for (const sess of brainSessionMap.values()) {
    let transcriptRel = null;
    let transcriptBytes = 0;
    if (sess.nestedTranscriptBytes !== null) {
      transcriptRel = `brain/${sess.sessionId}/.system_generated/logs/transcript.jsonl`;
      transcriptBytes = sess.nestedTranscriptBytes;
    } else if (sess.rootTranscriptBytes !== null) {
      transcriptRel = `brain/${sess.sessionId}/transcript.jsonl`;
      transcriptBytes = sess.rootTranscriptBytes;
    }

    const hasTranscript = transcriptRel !== null;
    const corruptTranscript = hasTranscript && transcriptBytes === 0;
    const hasConversationMatch = convIdSet.has(sess.sessionId);
    const sessionHitTruncatedDir = truncatedDirs.some(
      (t) => t === sess.relPath || t.startsWith(`${sess.relPath}/`)
    );

    let orphanReason = null;
    if (!skipOrphanDetection) {
      if (sess.fileCount === 0) {
        if (!sessionHitTruncatedDir) {
          orphanReason = 'empty-session-dir';
        }
      } else if (convFiles.length > 0 && !hasConversationMatch && !hasTranscript) {
        orphanReason = 'orphan-brain-dir';
      }
    }

    if (orphanReason) {
      orphans.push({
        sessionId: sess.sessionId,
        relPath: sess.relPath,
        bytes: sess.bytes,
        fileCount: sess.fileCount,
        reason: orphanReason,
      });
    }

    brainSessions.push({
      sessionId: sess.sessionId,
      relPath: sess.relPath,
      bytes: sess.bytes,
      fileCount: sess.fileCount,
      hasTranscript,
      transcriptPath: transcriptRel,
      transcriptBytes,
      corruptTranscript,
      hasConversationMatch,
      isOrphan: Boolean(orphanReason),
    });
  }

  brainSessions.sort((a, b) => b.bytes - a.bytes || a.sessionId.localeCompare(b.sessionId));

  const sqlite = inspectSqliteStatus(resolvedDir, [...discoveredDbPaths], firstProbeIssues, firstPassActiveSignals);

  // Pure read-only 16-byte magic header probe on inactive SQLite databases (skip active WAL/SHM to avoid lock contention & false positives)
  for (const db of sqlite.databases) {
    if (!db.dbExists || db.walActive) continue;
    const absDbPath = path.join(resolvedDir, ...db.dbPath.split('/'));
    const probe = probeSqliteHeaderReadOnly(absDbPath, db.dbBytes);
    if (!probe.valid) {
      corruptFiles.push({
        relPath: db.dbPath,
        bytes: db.dbBytes,
        reason: 'corrupt-sqlite-header',
      });
    }
  }

  const warnings = [...sqlite.warnings];
  if (skippedSymlinks > 0) {
    warnings.push(`Skipped ${skippedSymlinks} symlink(s) during read-only traversal for safety.`);
  }
  const emptyJsonlCount = corruptFiles.filter((c) => c.reason === 'empty-jsonl').length;
  const corruptSqliteCount = corruptFiles.filter((c) => c.reason === 'corrupt-sqlite-header').length;
  if (emptyJsonlCount > 0) {
    warnings.push(`Detected ${emptyJsonlCount} zero-byte .jsonl file(s).`);
  }
  if (corruptSqliteCount > 0) {
    warnings.push(`Detected ${corruptSqliteCount} SQLite database file(s) with invalid or 0-byte header.`);
  }
  if (orphans.length > 0) {
    warnings.push(`Detected ${orphans.length} empty or suspected orphan session director(y/ies) under brain/.`);
  }
  if (anomalies.length > 0) {
    warnings.push(`Detected ${anomalies.length} metadata anomal(y/ies) (read-only audit; no files were modified).`);
  }
  if (truncated) {
    warnings.push(
      `Audit truncated before completion (${[...truncationReasons].join(', ')}); reported totals may be partial.`
    );
  }
  if (skipOrphanDetection) {
    const traversalReasons = [...truncationReasons].filter((r) => r === 'max-files' || r === 'max-duration');
    warnings.push(
      `Skipped orphan session detection due to truncated traversal (${traversalReasons.join(', ') || 'traversal-limit'}).`
    );
  }
  if (truncatedDirs.length > 0) {
    warnings.push(
      `Truncated ${truncatedDirs.length} deep director(y/ies) exceeding max depth (${MAX_WALK_DEPTH}).`
    );
  }

  return {
    ok: true,
    exists: true,
    dataDir: resolvedDir,
    totalFiles,
    totalDirs,
    totalBytes,
    skippedSymlinks,
    truncated,
    truncatedDirs,
    topFiles,
    brain: {
      exists: brainExists,
      sessionCount: brainSessions.length,
      totalBytes: brainTotalBytes,
      sessions: brainSessions,
    },
    conversations: {
      exists: convExists,
      fileCount: convFiles.length,
      totalBytes: convTotalBytes,
      files: convFiles.sort((a, b) => b.bytes - a.bytes || a.relPath.localeCompare(b.relPath)),
    },
    sqlite,
    orphans,
    corruptFiles,
    anomalies,
    warnings,
  };
}

export function formatStorageAuditHuman(report) {
  const lines = [];
  lines.push('agy-Sag · Storage Doctor');
  lines.push('========================');
  lines.push(`Data Dir: ${report.dataDir}`);

  if (!report.exists) {
    lines.push('ℹ Storage directory does not exist (nothing to audit).');
    return lines.join('\n');
  }

  lines.push(
    `✔ Totals: ${report.totalFiles} file(s), ${report.totalDirs} dir(s), ${formatBytes(report.totalBytes)}` +
      (report.skippedSymlinks ? ` (skipped ${report.skippedSymlinks} symlink(s))` : '')
  );
  lines.push(
    `• brain/: ${report.brain.sessionCount} session(s) · ${formatBytes(report.brain.totalBytes)}`
  );
  lines.push(
    `• conversations/: ${report.conversations.fileCount} file(s) · ${formatBytes(report.conversations.totalBytes)}`
  );

  const sq = report.sqlite;
  if (sq.dbExists || sq.walExists || sq.shmExists || sq.journalExists) {
    const journalPart = sq.journalBytes > 0 ? `, journal=${formatBytes(sq.journalBytes)}` : '';
    const walTag = sq.walActive
      ? `⚠ WAL ACTIVE (wal=${formatBytes(sq.walBytes)}, shm=${formatBytes(sq.shmBytes)}${journalPart})`
      : '✔ WAL clean';
    const activeSuffix =
      Array.isArray(sq.activeDbPaths) && sq.activeDbPaths.length > 1
        ? ` [active: ${sq.activeDbPaths.join(', ')}]`
        : '';
    lines.push(
      `• SQLite (${sq.dbPath || 'conversation_summaries.db'}): ${formatBytes(sq.dbBytes)} · ${walTag}${activeSuffix}`
    );
  } else {
    lines.push('• SQLite: no SQLite database present');
  }

  if (report.topFiles.length > 0) {
    lines.push('');
    lines.push(`Top ${report.topFiles.length} Largest Files:`);
    for (const f of report.topFiles) {
      lines.push(`  - ${formatBytes(f.bytes).padStart(10)}  ${f.relPath}`);
    }
  }

  if (report.orphans.length > 0) {
    lines.push('');
    lines.push(`Orphan / Empty Brain Directories (${report.orphans.length}):`);
    for (const o of report.orphans) {
      lines.push(`  ⚠ ${o.relPath} [${o.reason}] (${formatBytes(o.bytes)})`);
    }
  }

  if (report.corruptFiles.length > 0) {
    lines.push('');
    lines.push(`Corrupt / Empty Files (${report.corruptFiles.length}):`);
    for (const c of report.corruptFiles) {
      lines.push(`  ✖ ${c.relPath} [${c.reason}]`);
    }
  }

  if (report.anomalies.length > 0) {
    lines.push('');
    lines.push(`Read-Only Metadata Anomalies (${report.anomalies.length}):`);
    for (const a of report.anomalies) {
      lines.push(`  ⚠ ${a.relPath} [${a.type}] — ${a.detail}`);
    }
  }

  if (report.warnings.length > 0) {
    lines.push('');
    lines.push('Safety Warnings:');
    for (const w of report.warnings) {
      lines.push(`  • ${w}`);
    }
  }

  return lines.join('\n');
}
