#!/usr/bin/env node
/**
 * Prepares translation batches (300 entries per batch) and per-locale glossaries
 * from scratch/i18n/source-entries.json and built-in 465 core packs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { isCliEntry } from '../../cli/platform-utils.mjs';

const require = createRequire(import.meta.url);
const packsMod = require('../../packages/core/host-i18n-packs.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TARGET_LOCALES = ['zh-TW', 'ja', 'ko', 'es', 'fr', 'de', 'ru', 'pt-BR'];
const MAX_EXACT_LEN = 400;
const BATCH_SIZE = 300;

function parsePositiveIntOption(raw, flagName) {
  const s = String(raw ?? '').trim();
  const n = Number(s);
  if (!s || !Number.isInteger(n) || n <= 0 || n > 10_000) {
    throw new Error(`Invalid ${flagName} value "${raw}" (expected integer 1..10000)`);
  }
  return n;
}

function parseArgs(argv) {
  let source = '';
  let out = '';
  let batchSize = BATCH_SIZE;
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--source') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --source');
      source = path.resolve(argv[++i]);
    } else if (a.startsWith('--source=')) {
      source = path.resolve(a.slice('--source='.length));
    } else if (a === '--out') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --out');
      out = path.resolve(argv[++i]);
    } else if (a.startsWith('--out=')) {
      out = path.resolve(a.slice('--out='.length));
    } else if (a === '--batch-size') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --batch-size');
      batchSize = parsePositiveIntOption(argv[++i], '--batch-size');
    } else if (a.startsWith('--batch-size=')) {
      batchSize = parsePositiveIntOption(a.slice('--batch-size='.length), '--batch-size');
    } else if (a) {
      throw new Error(`Unknown option: ${a}`);
    }
  }
  if (!source) {
    console.error('Usage: prepare-batches.mjs --source <source-entries.json> [--out <out-dir>] [--batch-size=300]');
    process.exit(1);
  }
  if (!out) {
    out = path.dirname(source);
  }
  return { source, out, batchSize };
}

export function commitStagedBatches({
  out,
  batchesDir,
  glossaryDir,
  stageBatchesDir,
  stageGlossaryDir,
  stageManifest,
  batchNames,
  locales = TARGET_LOCALES,
  backupRoot,
  readdirSyncFn = fs.readdirSync,
  existsSyncFn = fs.existsSync,
  mkdirSyncFn = fs.mkdirSync,
  renameSyncFn = fs.renameSync,
  rmSyncFn = fs.rmSync,
}) {
  mkdirSyncFn(batchesDir, { recursive: true });
  mkdirSyncFn(glossaryDir, { recursive: true });
  const bakBatches = path.join(backupRoot, 'batches');
  const bakGlossary = path.join(backupRoot, 'glossary');
  mkdirSyncFn(bakBatches, { recursive: true });
  mkdirSyncFn(bakGlossary, { recursive: true });

  const movedFiles = [];
  const oldFilesMoved = [];
  try {
    for (const f of readdirSyncFn(batchesDir)) {
      if (/^b\d+\.json$/.test(f)) {
        const from = path.join(batchesDir, f);
        const to = path.join(bakBatches, f);
        renameSyncFn(from, to);
        oldFilesMoved.push({ orig: from, bak: to });
      }
    }
    for (const loc of locales) {
      const from = path.join(glossaryDir, `${loc}.json`);
      if (existsSyncFn(from)) {
        const to = path.join(bakGlossary, `${loc}.json`);
        renameSyncFn(from, to);
        oldFilesMoved.push({ orig: from, bak: to });
      }
    }
    const manifestDest = path.join(out, 'batches-manifest.json');
    if (existsSyncFn(manifestDest)) {
      const manifestBak = path.join(backupRoot, 'batches-manifest.json');
      renameSyncFn(manifestDest, manifestBak);
      oldFilesMoved.push({ orig: manifestDest, bak: manifestBak });
    }

    for (const name of batchNames) {
      const dest = path.join(batchesDir, `${name}.json`);
      renameSyncFn(path.join(stageBatchesDir, `${name}.json`), dest);
      movedFiles.push(dest);
    }
    for (const loc of locales) {
      const dest = path.join(glossaryDir, `${loc}.json`);
      renameSyncFn(path.join(stageGlossaryDir, `${loc}.json`), dest);
      movedFiles.push(dest);
    }
    renameSyncFn(stageManifest, manifestDest);
    movedFiles.push(manifestDest);
  } catch (commitErr) {
    const rollbackErrors = [];
    for (const written of movedFiles.reverse()) {
      try {
        rmSyncFn(written, { force: true });
      } catch (rbErr) {
        rollbackErrors.push(`remove(${written}): ${rbErr?.message || String(rbErr)}`);
      }
    }
    for (const old of oldFilesMoved.reverse()) {
      try {
        renameSyncFn(old.bak, old.orig);
      } catch (rbErr) {
        rollbackErrors.push(`restore(${old.bak} -> ${old.orig}): ${rbErr?.message || String(rbErr)}`);
      }
    }
    if (rollbackErrors.length > 0) {
      const err = new Error(
        `Batch commit failed (${commitErr?.message || String(commitErr)}); rollback failed (${rollbackErrors.join('; ')}); preserved backup at ${backupRoot}`
      );
      err.rollbackFailed = true;
      err.rollbackErrors = rollbackErrors;
      err.preservedBackupDir = backupRoot;
      throw err;
    }
    throw commitErr;
  }
}

function main() {
  const { source, out, batchSize } = parseArgs(process.argv.slice(2));
  const raw = fs.readFileSync(source, 'utf8');
  const entries = JSON.parse(raw);

  const filtered = [];
  let skippedLong = 0;
  for (const item of entries) {
    if (item.kind === 'exact') {
      if (typeof item.en !== 'string' || !item.en.trim()) continue;
      if (item.en.length > MAX_EXACT_LEN) {
        skippedLong += 1;
        continue;
      }
      filtered.push({
        id: item.id,
        kind: 'exact',
        en: item.en,
        zh: typeof item.zh === 'string' ? item.zh : '',
      });
    } else if (item.kind === 'pattern') {
      if (typeof item.regex !== 'string' || !item.regex) continue;
      filtered.push({
        id: item.id,
        kind: 'pattern',
        regex: item.regex,
        flags: typeof item.flags === 'string' ? item.flags : '',
        zhTemplate: typeof item.zh === 'string' ? item.zh : '',
      });
    }
  }

  const batchesDir = path.join(out, 'batches');
  const glossaryDir = path.join(out, 'glossary');
  const stageRoot = path.join(out, `.i18n-prep-staging.${process.pid}.${Date.now()}`);
  const stageBatchesDir = path.join(stageRoot, 'batches');
  const stageGlossaryDir = path.join(stageRoot, 'glossary');
  fs.mkdirSync(stageBatchesDir, { recursive: true });
  fs.mkdirSync(stageGlossaryDir, { recursive: true });

  const batchNames = [];
  let summary;
  let preserveStageOnError = false;
  try {
    for (let i = 0; i < filtered.length; i += batchSize) {
      const idx = Math.floor(i / batchSize) + 1;
      const name = `b${String(idx).padStart(2, '0')}`;
      const slice = filtered.slice(i, i + batchSize);
      fs.writeFileSync(path.join(stageBatchesDir, `${name}.json`), JSON.stringify(slice, null, 2));
      batchNames.push(name);
    }

    // Ensure extended packs aren't loaded so glossary strictly uses built-in 465 core packs
    packsMod.clearExtendedPacks?.();
    const keepList = Array.from(packsMod.KEEP_UNTRANSLATED_EXACT || []);

    for (const loc of TARGET_LOCALES) {
      const core = packsMod.getPack(loc);
      const terms = {};
      for (const [en, trans] of Object.entries(core.exact || {})) {
        if (en.length <= 40 && typeof trans === 'string' && trans.trim()) {
          terms[en] = trans;
        }
      }
      fs.writeFileSync(
        path.join(stageGlossaryDir, `${loc}.json`),
        JSON.stringify({ locale: loc, keepUntranslated: keepList, terms }, null, 2)
      );
    }

    summary = {
      source,
      out,
      totalInput: entries.length,
      skippedLong,
      keptForTranslation: filtered.length,
      exactKept: filtered.filter((e) => e.kind === 'exact').length,
      patternKept: filtered.filter((e) => e.kind === 'pattern').length,
      batchCount: batchNames.length,
      batchNames,
      locales: TARGET_LOCALES,
    };
    const stageManifest = path.join(stageRoot, 'batches-manifest.json');
    fs.writeFileSync(stageManifest, JSON.stringify(summary, null, 2));

    const backupRoot = path.join(stageRoot, 'backup');
    try {
      commitStagedBatches({
        out,
        batchesDir,
        glossaryDir,
        stageBatchesDir,
        stageGlossaryDir,
        stageManifest,
        batchNames,
        locales: TARGET_LOCALES,
        backupRoot,
      });
    } catch (err) {
      if (err?.rollbackFailed) {
        preserveStageOnError = true;
      }
      throw err;
    }
  } finally {
    if (!preserveStageOnError) {
      fs.rmSync(stageRoot, { recursive: true, force: true });
    }
  }
  console.log(JSON.stringify(summary, null, 2));
}

if (isCliEntry(import.meta.url)) {
  main();
}
