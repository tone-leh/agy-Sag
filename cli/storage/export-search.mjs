/**
 * Sanitized session export (Markdown / atomic JSON) and read-only session search.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  assertNoSymlinkAncestors,
  atomicRenameWithRetry,
  canonicalRealpathSync,
  expandTildePath,
  isPathWithinBase,
} from '../platform-utils.mjs';
import {
  DEFAULT_DATA_DIR,
  MAX_SEARCH_LIMIT,
  SESSION_ID_RE,
  isPathInsideOrEqual,
  redactSecrets,
  safeLstat,
  toPosixRel,
} from './redaction.mjs';

const DEFAULT_EXPORT_MAX_BYTES = 32 * 1024 * 1024;
const MAX_SEARCH_SESSIONS = 40;
const MAX_SEARCH_FILE_BYTES = 512 * 1024;
const MAX_SEARCH_MATCHES_PER_SESSION = 3;

let exportTmpCounter = 0;

function validateSessionId(sessionId) {
  const sid = String(sessionId ?? '').trim();
  if (!sid || sid.includes('..') || sid.includes('/') || sid.includes('\\') || sid.includes('\0') || !SESSION_ID_RE.test(sid)) {
    throw new Error(`Invalid sessionId "${sid}": path traversal and special path separators are forbidden`);
  }
  return sid;
}

function extractTextFromValue(val) {
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) {
    return val
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object') {
          if (typeof part.text === 'string') return part.text;
          if (typeof part.content === 'string') return part.content;
        }
        return '';
      })
      .filter(Boolean)
      .join('\n');
  }
  if (val && typeof val === 'object') {
    if (typeof val.text === 'string') return val.text;
    if (typeof val.content === 'string') return val.content;
    if (Array.isArray(val.parts)) return extractTextFromValue(val.parts);
  }
  return '';
}

function parseTranscriptJsonl(rawText) {
  const lines = String(rawText || '').split(/\r?\n/);
  const entries = [];
  let malformedLines = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let obj;
    try {
      obj = JSON.parse(trimmed);
    } catch {
      malformedLines += 1;
      continue;
    }
    if (!obj || typeof obj !== 'object') {
      malformedLines += 1;
      continue;
    }

    const rawRole = obj.role || obj.author || obj.sender || obj.type || 'unknown';
    const role = redactSecrets(String(rawRole)).trim().toLowerCase() || 'unknown';
    const rawContent =
      extractTextFromValue(obj.content) ||
      extractTextFromValue(obj.text) ||
      extractTextFromValue(obj.message) ||
      extractTextFromValue(obj.parts) ||
      '';
    const text = redactSecrets(rawContent).trim();
    const tsRaw = obj.timestamp || obj.createdAt || obj.ts || obj.time || null;
    const timestamp = tsRaw !== null && tsRaw !== undefined ? redactSecrets(String(tsRaw)) : null;

    entries.push({
      index: entries.length + 1,
      role,
      timestamp,
      text,
    });
  }

  return { entries, malformedLines };
}

export function exportSanitizedSession({
  dataDir = DEFAULT_DATA_DIR,
  sessionId,
  outFile = null,
  format = 'md',
  maxBytes = DEFAULT_EXPORT_MAX_BYTES,
} = {}) {
  const sid = validateSessionId(sessionId);
  const fmt = String(format || 'md').trim().toLowerCase();
  if (fmt !== 'md' && fmt !== 'json') {
    throw new Error(`Unsupported export format "${format}" (expected md | json)`);
  }
  const byteLimit =
    Number.isFinite(Number(maxBytes)) && Number(maxBytes) > 0
      ? Math.floor(Number(maxBytes))
      : DEFAULT_EXPORT_MAX_BYTES;

  const resolvedDataDir = path.resolve(expandTildePath(dataDir || DEFAULT_DATA_DIR));
  const brainDir = path.join(resolvedDataDir, 'brain');
  const brainStat = safeLstat(brainDir);
  if (brainStat && brainStat.isSymbolicLink()) {
    throw new Error(`Refusing to traverse symlinked brain directory for session: ${sid}`);
  }
  if (!brainStat || !brainStat.isDirectory()) {
    throw new Error(`Brain directory not found for session: ${sid}`);
  }

  let realDataDir;
  let realBrainDir;
  try {
    realDataDir = canonicalRealpathSync(resolvedDataDir);
    realBrainDir = canonicalRealpathSync(brainDir);
  } catch {
    throw new Error(`Unable to resolve real path for dataDir/brain directory: ${sid}`);
  }

  if (!isPathWithinBase(realBrainDir, realDataDir)) {
    throw new Error(`Resolved brain directory escapes dataDir: ${sid}`);
  }

  const sessionDir = path.resolve(brainDir, sid);

  // Defense-in-depth containment check
  if (!isPathWithinBase(sessionDir, brainDir)) {
    throw new Error(`Resolved session path escapes brain directory: ${sid}`);
  }

  const sessionStat = safeLstat(sessionDir);
  if (!sessionStat || sessionStat.isSymbolicLink() || !sessionStat.isDirectory()) {
    throw new Error(`Session directory not found or symlink rejected: ${sid}`);
  }

  const candidates = [
    path.join(sessionDir, '.system_generated', 'logs', 'transcript.jsonl'),
    path.join(sessionDir, 'transcript.jsonl'),
  ];

  let transcriptPath = null;
  for (const cand of candidates) {
    const st = safeLstat(cand);
    if (st && st.isSymbolicLink()) {
      throw new Error(`Refusing to read symlinked transcript for session: ${sid}`);
    }
    if (st && st.isFile()) {
      // Ensure every parent segment between sessionDir and candidate is also not a symlink
      let cur = path.dirname(cand);
      let symlinkFound = false;
      while (cur.startsWith(sessionDir) && cur !== sessionDir) {
        const pst = safeLstat(cur);
        if (pst && pst.isSymbolicLink()) {
          symlinkFound = true;
          break;
        }
        cur = path.dirname(cur);
      }
      if (symlinkFound) {
        throw new Error(`Refusing to traverse symlinked directory for session: ${sid}`);
      }
      transcriptPath = cand;
      break;
    }
  }

  if (!transcriptPath) {
    throw new Error(`Transcript file not found for session: ${sid}`);
  }

  const realTranscriptPath = canonicalRealpathSync(transcriptPath);
  if (!isPathWithinBase(realTranscriptPath, realDataDir) || !isPathWithinBase(realTranscriptPath, realBrainDir)) {
    throw new Error(`Resolved transcript path escapes dataDir for session: ${sid}`);
  }

  const realTranscriptStat = fs.statSync(realTranscriptPath);
  if (realTranscriptStat.size > byteLimit) {
    throw new Error(
      `Transcript file for session "${sid}" exceeds maxBytes limit (${realTranscriptStat.size} > ${byteLimit} bytes)`
    );
  }

  const rawText = fs.readFileSync(realTranscriptPath, 'utf8');
  const { entries, malformedLines } = parseTranscriptJsonl(rawText);
  const sourceRelPath = toPosixRel(resolvedDataDir, transcriptPath);
  const exportedAt = new Date().toISOString();

  let output;
  if (fmt === 'json') {
    output =
      JSON.stringify(
        {
          sessionId: sid,
          format: 'json',
          source: sourceRelPath,
          exportedAt,
          entryCount: entries.length,
          malformedLines,
          entries,
        },
        null,
        2
      ) + '\n';
  } else {
    const lines = [
      '# Antigravity Sanitized Session Export',
      '',
      `- **Session ID**: \`${sid}\``,
      `- **Source**: \`${sourceRelPath}\``,
      `- **Exported At**: ${exportedAt}`,
      `- **Entries**: ${entries.length}`,
    ];
    if (malformedLines > 0) {
      lines.push(`- **Malformed JSONL Lines Skipped**: ${malformedLines}`);
    }
    lines.push('');

    for (const entry of entries) {
      const tsPart = entry.timestamp ? ` (${entry.timestamp})` : '';
      lines.push(`## #${entry.index} · ${entry.role}${tsPart}`);
      lines.push('');
      lines.push(entry.text || '_(empty)_');
      lines.push('');
    }
    output = lines.join('\n').trimEnd() + '\n';
  }

  if (outFile) {
    const resolvedOut = path.resolve(expandTildePath(String(outFile)));
    if (isPathInsideOrEqual(resolvedOut, resolvedDataDir)) {
      throw new Error('Refusing to write export file inside source dataDir');
    }
    assertNoSymlinkAncestors(resolvedOut);
    const outDirPath = path.dirname(resolvedOut);
    fs.mkdirSync(outDirPath, { recursive: true });
    assertNoSymlinkAncestors(resolvedOut);
    const existingOut = safeLstat(resolvedOut);
    if (existingOut && (existingOut.isSymbolicLink() || existingOut.isDirectory())) {
      throw new Error(`Security violation: refusing symlink or directory export target (${resolvedOut})`);
    }
    exportTmpCounter += 1;
    const tmpName = `.sag-export.${process.pid}.${Date.now()}.${exportTmpCounter}.${Math.random().toString(16).slice(2)}.tmp`;
    const tmpPath = path.join(outDirPath, tmpName);
    let createdTmp = false;
    try {
      fs.writeFileSync(tmpPath, output, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
      createdTmp = true;
      assertNoSymlinkAncestors(resolvedOut);
      atomicRenameWithRetry(tmpPath, resolvedOut);
    } catch (err) {
      if (createdTmp) {
        try { fs.unlinkSync(tmpPath); } catch {}
      }
      throw err;
    }
    return {
      ok: true,
      sessionId: sid,
      format: fmt,
      outFile: resolvedOut,
      bytes: Buffer.byteLength(output, 'utf8'),
      entryCount: entries.length,
      malformedLines,
      content: output,
    };
  }

  return output;
}

function buildSearchSnippet(text, queryLower, maxLen = 160) {
  const flat = redactSecrets(String(text || '')).replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  const idx = flat.toLowerCase().indexOf(queryLower);
  if (idx < 0) return flat.slice(0, maxLen);
  const start = Math.max(0, idx - 48);
  const end = Math.min(flat.length, start + maxLen);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < flat.length ? '…' : '';
  return `${prefix}${flat.slice(start, end)}${suffix}`;
}

export function searchSanitizedSessions({
  dataDir = DEFAULT_DATA_DIR,
  query = '',
  limit = MAX_SEARCH_LIMIT,
  maxSessions = MAX_SEARCH_SESSIONS,
} = {}) {
  const resolvedDataDir = path.resolve(expandTildePath(dataDir || DEFAULT_DATA_DIR));
  const cleanQuery = String(query ?? '').trim().slice(0, 120);
  const maxResults = Math.max(1, Math.min(MAX_SEARCH_LIMIT, Number.isFinite(Number(limit)) ? Math.floor(Number(limit)) : MAX_SEARCH_LIMIT));
  const sessionCap = Math.max(1, Math.min(MAX_SEARCH_SESSIONS, Number.isFinite(Number(maxSessions)) ? Math.floor(Number(maxSessions)) : MAX_SEARCH_SESSIONS));

  if (!cleanQuery) {
    return {
      ok: true,
      exists: false,
      dataDir: resolvedDataDir,
      query: '',
      scannedSessions: 0,
      skippedSymlinks: 0,
      skippedLargeFiles: 0,
      totalMatches: 0,
      results: [],
    };
  }

  const brainDir = path.join(resolvedDataDir, 'brain');
  const brainStat = safeLstat(brainDir);
  if (!brainStat || brainStat.isSymbolicLink() || !brainStat.isDirectory()) {
    return {
      ok: true,
      exists: false,
      dataDir: resolvedDataDir,
      query: cleanQuery,
      scannedSessions: 0,
      skippedSymlinks: brainStat?.isSymbolicLink?.() ? 1 : 0,
      skippedLargeFiles: 0,
      totalMatches: 0,
      results: [],
    };
  }

  let realDataDir;
  let realBrainDir;
  try {
    realDataDir = canonicalRealpathSync(resolvedDataDir);
    realBrainDir = canonicalRealpathSync(brainDir);
  } catch {
    return {
      ok: true,
      exists: false,
      dataDir: resolvedDataDir,
      query: cleanQuery,
      scannedSessions: 0,
      skippedSymlinks: 0,
      skippedLargeFiles: 0,
      totalMatches: 0,
      results: [],
    };
  }
  if (!isPathWithinBase(realBrainDir, realDataDir)) {
    return {
      ok: true,
      exists: false,
      dataDir: resolvedDataDir,
      query: cleanQuery,
      scannedSessions: 0,
      skippedSymlinks: 1,
      skippedLargeFiles: 0,
      totalMatches: 0,
      results: [],
    };
  }

  let dirEntries = [];
  try {
    dirEntries = fs.readdirSync(brainDir, { withFileTypes: true });
  } catch {
    dirEntries = [];
  }

  let skippedSymlinks = 0;
  let skippedLargeFiles = 0;
  const sessionCandidates = [];
  for (const entry of dirEntries) {
    if (!SESSION_ID_RE.test(entry.name)) continue;
    const sessionDir = path.join(brainDir, entry.name);
    const st = safeLstat(sessionDir);
    if (!st) continue;
    if (st.isSymbolicLink()) {
      skippedSymlinks += 1;
      continue;
    }
    if (!st.isDirectory()) continue;

    const transcriptCandidates = [
      path.join(sessionDir, '.system_generated', 'logs', 'transcript.jsonl'),
      path.join(sessionDir, 'transcript.jsonl'),
    ];
    let chosenPath = null;
    let chosenStat = null;
    let candSkippedSymlinks = 0;
    for (const tp of transcriptCandidates) {
      const tst = safeLstat(tp);
      if (!tst) continue;
      if (tst.isSymbolicLink()) {
        candSkippedSymlinks += 1;
        continue;
      }
      if (!tst.isFile()) continue;
      let cur = path.dirname(tp);
      let hasSymParent = false;
      while (cur.startsWith(sessionDir) && cur !== sessionDir) {
        const pst = safeLstat(cur);
        if (pst && pst.isSymbolicLink()) {
          hasSymParent = true;
          break;
        }
        cur = path.dirname(cur);
      }
      if (hasSymParent) {
        candSkippedSymlinks += 1;
        continue;
      }
      chosenPath = tp;
      chosenStat = tst;
      break;
    }

    const dirMtimeMs = Math.round(st.mtimeMs || 0);
    const transcriptMtimeMs = chosenStat ? Math.round(chosenStat.mtimeMs || 0) : null;
    sessionCandidates.push({
      sessionId: entry.name,
      sessionDir,
      mtimeMs: transcriptMtimeMs !== null ? transcriptMtimeMs : dirMtimeMs,
      chosenPath,
      chosenStat,
      candSkippedSymlinks,
    });
  }
  sessionCandidates.sort((a, b) => b.mtimeMs - a.mtimeMs || a.sessionId.localeCompare(b.sessionId));

  const queryLower = cleanQuery.toLowerCase();
  const results = [];
  let scannedSessions = 0;
  let totalMatches = 0;

  for (const cand of sessionCandidates.slice(0, sessionCap)) {
    if (results.length >= maxResults) break;
    skippedSymlinks += cand.candSkippedSymlinks;
    const chosenPath = cand.chosenPath;
    const chosenStat = cand.chosenStat;
    if (!chosenPath || !chosenStat) continue;
    if (chosenStat.size > MAX_SEARCH_FILE_BYTES) {
      skippedLargeFiles += 1;
      continue;
    }
    let realTranscript;
    try {
      realTranscript = canonicalRealpathSync(chosenPath);
    } catch {
      continue;
    }
    if (!isPathWithinBase(realTranscript, realBrainDir) || !isPathWithinBase(realTranscript, realDataDir)) {
      skippedSymlinks += 1;
      continue;
    }

    scannedSessions += 1;
    let rawText;
    try {
      rawText = fs.readFileSync(realTranscript, 'utf8');
    } catch {
      continue;
    }
    if (!rawText.toLowerCase().includes(queryLower)) continue;

    const { entries } = parseTranscriptJsonl(rawText);
    const matches = [];
    for (const entry of entries) {
      if (!entry.text || !entry.text.toLowerCase().includes(queryLower)) continue;
      totalMatches += 1;
      if (matches.length < MAX_SEARCH_MATCHES_PER_SESSION) {
        matches.push({
          index: entry.index,
          role: entry.role,
          timestamp: entry.timestamp,
          snippet: buildSearchSnippet(entry.text, queryLower, 160),
        });
      }
    }
    if (matches.length > 0) {
      results.push({
        sessionId: cand.sessionId,
        mtimeMs: Math.round(chosenStat.mtimeMs || cand.mtimeMs || 0),
        matchCount: matches.length,
        matches,
      });
    }
  }

  return {
    ok: true,
    exists: true,
    dataDir: resolvedDataDir,
    query: cleanQuery,
    scannedSessions,
    skippedSymlinks,
    skippedLargeFiles,
    totalMatches,
    results,
  };
}

export function formatStorageSearchHuman(report) {
  const lines = [
    'agy-Sag · Read-Only Session Search (Sanitized)',
    '==============================================',
    `Data Dir: ${report.dataDir}`,
    `Query:    "${report.query}" | Scanned: ${report.scannedSessions} session(s) | Matches: ${report.totalMatches}`,
  ];
  if (!report.results || report.results.length === 0) {
    lines.push('ℹ No matching sanitized entries found.');
    return lines.join('\n');
  }
  for (const r of report.results) {
    lines.push('');
    lines.push(`• Session ${r.sessionId} (${r.matches.length} snippet(s))`);
    for (const m of r.matches) {
      lines.push(`  [#${m.index} · ${m.role}] ${m.snippet}`);
    }
  }
  return lines.join('\n');
}
