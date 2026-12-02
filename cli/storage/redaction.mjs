/**
 * Secret redaction, storage CLI argument parsing, path guards, SQLite filename helpers,
 * and safe non-symlink-following directory traversal primitives.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { canonicalRealpathSync, expandTildePath, isPathWithinBase } from '../platform-utils.mjs';

export const DEFAULT_DATA_DIR = path.join(os.homedir(), '.gemini', 'antigravity');

export const MAX_WALK_DEPTH = 16;
export const MAX_SEARCH_LIMIT = 20;
export const SESSION_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
export const SQLITE_DB_EXTS = ['.db', '.sqlite', '.sqlite3', '.vscdb'];

export function redactSecrets(text) {
  return String(text ?? '')
    .replace(
      /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----[\s\S]*?-----END (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/g,
      '[REDACTED_PRIVATE_KEY]'
    )
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer [REDACTED_TOKEN]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_JWT]')
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, '[REDACTED_KEY]')
    .replace(/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, '[REDACTED_KEY]')
    .replace(/\bnpm_[A-Za-z0-9]{20,}\b/g, '[REDACTED_KEY]')
    .replace(/\bgh[pousr]_[A-Za-z0-9]{20,}\b/g, '[REDACTED_KEY]')
    .replace(/\b(?:sk|rk|pk|ak|AIza|ghp|gho|ghu|ghs|ghr|glpat|github_pat)[-_A-Za-z0-9]{10,}\b/g, '[REDACTED_KEY]');
}

export function formatBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '0 B';
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  let idx = 0;
  let val = n;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return idx === 0 ? `${Math.round(val)} B` : `${val.toFixed(val >= 100 ? 0 : val >= 10 ? 1 : 2)} ${units[idx]}`;
}

export function resolveCanonicalPath(targetPath) {
  const abs = path.resolve(targetPath);
  const tail = [];
  let cur = abs;

  while (true) {
    try {
      const real = canonicalRealpathSync(cur);
      return tail.length ? path.join(real, ...tail.reverse()) : real;
    } catch {
      const parent = path.dirname(cur);
      if (parent === cur) return abs;
      tail.push(path.basename(cur));
      cur = parent;
    }
  }
}

export function isPathInsideOrEqual(candidatePath, baseDirPath) {
  const realCandidate = resolveCanonicalPath(candidatePath);
  const realBase = resolveCanonicalPath(baseDirPath);
  return isPathWithinBase(realCandidate, realBase);
}

export function toPosixRel(rootDir, absPath) {
  return path.relative(rootDir, absPath).split(path.sep).join('/');
}

export function isSqliteDbFilename(filename) {
  const lower = String(filename || '').toLowerCase();
  return SQLITE_DB_EXTS.some((ext) => lower.endsWith(ext));
}

export function isSqliteCompanionFilename(filename) {
  const lower = String(filename || '').toLowerCase();
  return SQLITE_DB_EXTS.some(
    (ext) => lower.endsWith(`${ext}-wal`) || lower.endsWith(`${ext}-shm`) || lower.endsWith(`${ext}-journal`)
  );
}

export function getBaseSqliteDbPathFromWalOrShm(fullPath) {
  const lower = String(fullPath || '').toLowerCase();
  for (const ext of SQLITE_DB_EXTS) {
    if (lower.endsWith(`${ext}-wal`) || lower.endsWith(`${ext}-shm`)) {
      return fullPath.slice(0, -4);
    }
    if (lower.endsWith(`${ext}-journal`)) {
      return fullPath.slice(0, -8);
    }
  }
  return null;
}

function probeLstatStrict(filePath) {
  try {
    const stat = fs.lstatSync(filePath);
    return { exists: true, stat, probeError: false, code: null };
  } catch (err) {
    if (err?.code === 'ENOENT') {
      return { exists: false, stat: null, probeError: false, code: 'ENOENT' };
    }
    return { exists: false, stat: null, probeError: true, code: err?.code || 'ERR_PROBE' };
  }
}

export function inspectSqliteCompanions(dbFullPath) {
  const dbProbe = probeLstatStrict(dbFullPath);
  const walProbe = probeLstatStrict(`${dbFullPath}-wal`);
  const shmProbe = probeLstatStrict(`${dbFullPath}-shm`);
  const journalProbe = probeLstatStrict(`${dbFullPath}-journal`);

  const dbStat = dbProbe.stat;
  const dbExists = Boolean(dbStat && !dbStat.isSymbolicLink() && dbStat.isFile());
  const walExists = Boolean(walProbe.stat && !walProbe.stat.isSymbolicLink() && walProbe.stat.isFile());
  const shmExists = Boolean(shmProbe.stat && !shmProbe.stat.isSymbolicLink() && shmProbe.stat.isFile());
  const journalExists = Boolean(journalProbe.stat && !journalProbe.stat.isSymbolicLink() && journalProbe.stat.isFile());

  const companionErrors = [];
  for (const [label, probe] of [
    ['-wal', walProbe],
    ['-shm', shmProbe],
    ['-journal', journalProbe],
  ]) {
    if (probe.probeError) {
      companionErrors.push(`${label}: probe failed (${probe.code})`);
    } else if (probe.exists && (probe.stat.isSymbolicLink() || !probe.stat.isFile())) {
      companionErrors.push(`${label}: unsafe symlink or non-regular companion file`);
    }
  }

  const dbBytes = dbExists ? dbStat.size : 0;
  const walBytes = walExists ? walProbe.stat.size : 0;
  const shmBytes = shmExists ? shmProbe.stat.size : 0;
  const journalBytes = journalExists ? journalProbe.stat.size : 0;
  const active = Boolean(
    dbProbe.probeError ||
      companionErrors.length > 0 ||
      (walExists && walBytes > 0) ||
      (shmExists && shmBytes > 0) ||
      (journalExists && journalBytes > 0)
  );

  return {
    dbStat,
    dbExists,
    dbProbeError: dbProbe.probeError,
    dbBytes,
    walExists,
    walBytes,
    shmExists,
    shmBytes,
    journalExists,
    journalBytes,
    companionErrors,
    active,
  };
}

export function isLockFilename(filename) {
  const name = String(filename || '');
  const lower = name.toLowerCase();
  return (
    isSqliteCompanionFilename(name) ||
    lower.endsWith('.lock') ||
    lower === 'lock' ||
    name.startsWith('Singleton')
  );
}

export function parseStorageArgs(argv = [], homeDir = os.homedir()) {
  const args = Array.isArray(argv) ? argv.map(String) : [];
  const opts = {
    command: 'audit',
    dataDir: DEFAULT_DATA_DIR,
    topN: 10,
    json: false,
    outDir: null,
    outFile: null,
    dryRun: false,
    sessionId: null,
    format: 'md',
    query: '',
    limit: MAX_SEARCH_LIMIT,
    help: false,
  };

  let idx = 0;
  if (args.length > 0 && !args[0].startsWith('-')) {
    const cmd = args[0].trim().toLowerCase();
    if (!['audit', 'backup', 'export', 'search', 'help'].includes(cmd)) {
      throw new Error(`Unknown command: ${args[0]} (expected audit | backup | export | search)`);
    }
    if (cmd === 'help') {
      opts.help = true;
      return opts;
    }
    opts.command = cmd;
    idx = 1;
  }

  let rawOut = null;
  let rawOutFile = null;

  for (; idx < args.length; idx += 1) {
    const a = args[idx];
    if (a === '--help' || a === '-h') {
      opts.help = true;
    } else if (a === '--json') {
      opts.json = true;
    } else if (a === '--dry-run') {
      opts.dryRun = true;
    } else if (a.startsWith('--data-dir=')) {
      const val = a.slice('--data-dir='.length).trim();
      if (!val) throw new Error('Invalid --data-dir value');
      opts.dataDir = expandTildePath(val, homeDir);
    } else if (a === '--data-dir') {
      const val = args[idx + 1];
      if (!val || val.startsWith('--')) throw new Error('Missing value for --data-dir');
      opts.dataDir = expandTildePath(val, homeDir);
      idx += 1;
    } else if (a.startsWith('--top=')) {
      const n = Number(a.slice('--top='.length));
      if (!Number.isInteger(n) || n < 1 || n > 200) throw new Error(`Invalid --top value: ${a}`);
      opts.topN = n;
    } else if (a === '--top') {
      const n = Number(args[idx + 1]);
      if (!Number.isInteger(n) || n < 1 || n > 200) throw new Error(`Invalid --top value: ${args[idx + 1]}`);
      opts.topN = n;
      idx += 1;
    } else if (a.startsWith('--out=')) {
      const val = a.slice('--out='.length).trim();
      if (!val) throw new Error('Invalid --out value');
      rawOut = expandTildePath(val, homeDir);
    } else if (a === '--out') {
      const val = args[idx + 1];
      if (!val || val.startsWith('--')) throw new Error('Missing value for --out');
      rawOut = expandTildePath(val, homeDir);
      idx += 1;
    } else if (a.startsWith('--out-file=')) {
      const val = a.slice('--out-file='.length).trim();
      if (!val) throw new Error('Invalid --out-file value');
      rawOutFile = expandTildePath(val, homeDir);
    } else if (a === '--out-file') {
      const val = args[idx + 1];
      if (!val || val.startsWith('--')) throw new Error('Missing value for --out-file');
      rawOutFile = expandTildePath(val, homeDir);
      idx += 1;
    } else if (a.startsWith('--session=')) {
      const val = a.slice('--session='.length).trim();
      if (!val) throw new Error('Invalid --session value');
      opts.sessionId = val;
    } else if (a === '--session') {
      const val = args[idx + 1];
      if (!val || val.startsWith('--')) throw new Error('Missing value for --session');
      opts.sessionId = val;
      idx += 1;
    } else if (a.startsWith('--format=')) {
      const val = a.slice('--format='.length).trim().toLowerCase();
      if (val !== 'md' && val !== 'json') throw new Error(`Invalid --format value: ${val} (expected md | json)`);
      opts.format = val;
    } else if (a === '--format') {
      const val = String(args[idx + 1] || '').trim().toLowerCase();
      if (val !== 'md' && val !== 'json') throw new Error(`Invalid --format value: ${val} (expected md | json)`);
      opts.format = val;
      idx += 1;
    } else if (a.startsWith('--q=') || a.startsWith('--query=')) {
      const val = a.slice(a.indexOf('=') + 1).trim();
      if (!val) throw new Error('Invalid --q value');
      opts.query = val.slice(0, 120);
    } else if (a === '--q' || a === '--query') {
      const val = args[idx + 1];
      if (!val || val.startsWith('--')) throw new Error(`Missing value for ${a}`);
      opts.query = String(val).trim().slice(0, 120);
      idx += 1;
    } else if (a.startsWith('--limit=')) {
      const n = Number(a.slice('--limit='.length));
      if (!Number.isInteger(n) || n < 1 || n > MAX_SEARCH_LIMIT) throw new Error(`Invalid --limit value: ${a}`);
      opts.limit = n;
    } else if (a === '--limit') {
      const n = Number(args[idx + 1]);
      if (!Number.isInteger(n) || n < 1 || n > MAX_SEARCH_LIMIT) throw new Error(`Invalid --limit value: ${args[idx + 1]}`);
      opts.limit = n;
      idx += 1;
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }

  if (!opts.help && opts.dryRun && opts.command !== 'backup') {
    throw new Error(`--dry-run is only supported by "storage backup" (got "storage ${opts.command}")`);
  }

  if (opts.command === 'backup') {
    opts.outDir = rawOut;
    if (!opts.help && !opts.outDir) {
      throw new Error('backup command requires --out=<dir>');
    }
  } else if (opts.command === 'export') {
    opts.outFile = rawOutFile || rawOut;
    if (!opts.help && !opts.sessionId) {
      throw new Error('export command requires --session=<id>');
    }
  } else if (opts.command === 'search') {
    if (!opts.help && !opts.query) {
      throw new Error('search command requires --q=<keyword>');
    }
  }

  return opts;
}

export function safeLstat(filePath) {
  try {
    return fs.lstatSync(filePath);
  } catch {
    return null;
  }
}

export function walkDirectorySafe(rootDir, { onFile, onDir, onSymlink, onUnreadable, onSpecial, onDepthLimit, shouldStop, getMaxDepth } = {}) {
  function recurse(curDir, depth) {
    if (shouldStop?.()) return;
    const relCur = depth === 0 ? '' : toPosixRel(rootDir, curDir);
    const maxDepth = typeof getMaxDepth === 'function' ? getMaxDepth(relCur, depth) : MAX_WALK_DEPTH;
    if (depth > maxDepth) {
      onDepthLimit?.({ fullPath: curDir, relPath: relCur, depth, maxDepth });
      return;
    }
    let entries;
    try {
      entries = fs.readdirSync(curDir, { withFileTypes: true });
    } catch (err) {
      onUnreadable?.({ fullPath: curDir, relPath: relCur || '.', name: path.basename(curDir), code: err?.code || 'READ_ERROR' });
      return;
    }
    for (const entry of entries) {
      if (shouldStop?.()) return;
      const fullPath = path.join(curDir, entry.name);
      const probed = probeLstatStrict(fullPath);
      if (!probed.exists) {
        if (probed.probeError) {
          onUnreadable?.({ fullPath, relPath: toPosixRel(rootDir, fullPath), name: entry.name, code: probed.code });
        }
        continue;
      }
      const st = probed.stat;
      const relPath = toPosixRel(rootDir, fullPath);
      if (st.isSymbolicLink()) {
        onSymlink?.({ fullPath, relPath, name: entry.name });
        continue;
      }
      if (st.isDirectory()) {
        onDir?.({ fullPath, relPath, name: entry.name, stat: st, depth });
        recurse(fullPath, depth + 1);
      } else if (st.isFile()) {
        onFile?.({ fullPath, relPath, name: entry.name, stat: st, depth });
      } else {
        onSpecial?.({ fullPath, relPath, name: entry.name, stat: st, depth });
      }
    }
  }

  recurse(rootDir, 0);
}
