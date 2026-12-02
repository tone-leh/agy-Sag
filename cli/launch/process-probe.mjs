/**
 * Cross-platform Antigravity process detection, live PID identity verification,
 * and fail-closed graceful quit (never force-killing).
 */
import { execFile as nodeExecFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  DEFAULT_GRACEFUL_POLL_MS,
  DEFAULT_GRACEFUL_QUIT_TIMEOUT_MS,
  extractRemoteDebuggingPort,
  hasRemoteDebuggingPort,
} from './args-and-spec.mjs';

const execFileAsync = promisify(nodeExecFile);

function parseElapsedTimeMs(etimeStr) {
  const m = String(etimeStr || '').trim().match(/^(?:(\d+)-)?(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const days = m[1] ? Number(m[1]) : 0;
  const hours = m[2] ? Number(m[2]) : 0;
  const mins = Number(m[3]);
  const secs = Number(m[4]);
  if (![days, hours, mins, secs].every(Number.isFinite)) return null;
  return (((days * 24 + hours) * 60 + mins) * 60 + secs) * 1000;
}

export function parseUnixPsLine(line, nowMs = Date.now()) {
  const trimmed = String(line || '').trim();
  if (!trimmed) return null;
  const headMatch = trimmed.match(/^(\d+)\s+(\d+)\s+(.+)$/);
  if (!headMatch) return null;

  const pid = Number(headMatch[1]);
  const ppid = Number(headMatch[2]);
  const rest = headMatch[3].trim();
  if (!Number.isInteger(pid) || pid <= 0) return null;

  let startMs = null;
  let commandLine = rest;

  // Format 1: etime + lstart + args
  const bothMatch = rest.match(
    /^((?:\d+-)?(?:\d{1,2}:)?\d{1,2}:\d{2})\s+([A-Z][a-z]{2}\s+[A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+\d{4})\s+(.+)$/
  );
  if (bothMatch) {
    const etimeMs = parseElapsedTimeMs(bothMatch[1]);
    const parsedLstart = Date.parse(bothMatch[2]);
    startMs = Number.isFinite(parsedLstart)
      ? parsedLstart
      : etimeMs !== null
        ? nowMs - etimeMs
        : null;
    commandLine = bothMatch[3].trim();
  } else {
    // Format 2: lstart + args
    const lstartMatch = rest.match(
      /^([A-Z][a-z]{2}\s+[A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+\d{4})\s+(.+)$/
    );
    if (lstartMatch) {
      const parsedLstart = Date.parse(lstartMatch[1]);
      startMs = Number.isFinite(parsedLstart) ? parsedLstart : null;
      commandLine = lstartMatch[2].trim();
    } else {
      // Format 3: etime + args
      const etimeMatch = rest.match(/^((?:\d+-)?(?:\d{1,2}:)?\d{1,2}:\d{2})\s+(.+)$/);
      if (etimeMatch) {
        const etimeMs = parseElapsedTimeMs(etimeMatch[1]);
        startMs = etimeMs !== null ? nowMs - etimeMs : null;
        commandLine = etimeMatch[2].trim();
      }
    }
  }

  return { pid, ppid, startMs, commandLine };
}

export function parseWindowsTimestamp(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const s = String(raw ?? '').trim();
  if (!s) return null;

  // Microsoft JSON /Date(1795441015182)/
  const msDateMatch = s.match(/^\/Date\((\d+)(?:[+-]\d+)?\)\/$/);
  if (msDateMatch) {
    const n = Number(msDateMatch[1]);
    return Number.isFinite(n) ? n : null;
  }

  // WMIC DMTF format: YYYYMMDDHHMMSS.ffffff±OOO
  const wmicMatch = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\.\d+)?([+-]\d{3,4})?$/);
  if (wmicMatch) {
    const [, y, mo, d, h, mi, sec, tz] = wmicMatch;
    let offsetMin = 0;
    if (tz) {
      offsetMin = Number(tz);
    }
    const utcGuess = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(sec));
    return Number.isFinite(utcGuess) ? utcGuess - offsetMin * 60_000 : null;
  }

  const parsed = Date.parse(s);
  return Number.isFinite(parsed) ? parsed : null;
}

function extractFirstCommandToken(cmd) {
  const s = String(cmd || '').trim();
  if (!s) return { token: '', rest: '' };
  const quote = s[0];
  if (quote === '"' || quote === "'") {
    let token = '';
    let i = 1;
    for (; i < s.length; i += 1) {
      const ch = s[i];
      if (ch === '\\' && quote === '"' && i + 1 < s.length) {
        token += s[i + 1];
        i += 1;
        continue;
      }
      if (ch === quote) {
        return { token, rest: s.slice(i + 1).trim() };
      }
      token += ch;
    }
    return { token, rest: '' };
  }
  let token = '';
  let i = 0;
  for (; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '\\' && i + 1 < s.length) {
      token += s[i + 1];
      i += 1;
      continue;
    }
    if (/\s/.test(ch)) {
      return { token, rest: s.slice(i + 1).trim() };
    }
    token += ch;
  }
  return { token, rest: '' };
}

export function isAntigravityMainProcess(commandLine, platform = process.platform) {
  const cmd = String(commandLine || '').trim();
  if (!cmd) return false;

  // Exclude CLI scripts and child/helper processes
  if (/(?:sag-cli\.mjs|launcher\.mjs|watch-daemon\.mjs|cdp-attach\.mjs|doctor\.mjs|\bagy-sag\b)/i.test(cmd)) {
    return false;
  }
  if (/(?:^|\s)--type=(?:renderer|gpu-process|utility|zygote|broker|ppapi|crashpad-handler)\b/i.test(cmd)) {
    return false;
  }
  if (/Antigravity Helper|chrome_crashpad_handler/i.test(cmd)) {
    return false;
  }

  if (platform === 'darwin') {
    return (
      /\/Antigravity\.app\/Contents\/MacOS\/(?:Electron|Antigravity)(?:\s|$)/i.test(cmd) ||
      /^"?(?:\/[^"\s]+\/)?Antigravity(?:\s|$)/i.test(cmd)
    );
  }
  if (platform === 'win32') {
    return /(?:^|[\\/\s"])Antigravity\.exe(?:"|\s|$)/i.test(cmd);
  }

  // Linux / POSIX: inspect executable basename strictly to avoid false positives like `vim antigravity.md`
  const { token: exeToken, rest } = extractFirstCommandToken(cmd);
  if (!exeToken) return false;
  const baseName = path.posix.basename(exeToken.replace(/\\/g, '/'));
  if (/^(?:antigravity|antigravity-bin|antigravity(?:-[A-Za-z0-9._+-]+)?\.appimage)$/i.test(baseName)) {
    return true;
  }
  if (/^electron(?:\d+)?$/i.test(baseName)) {
    return /(?:^|[\s"'])\/[^\s"']*\/antigravity(?:[\/\s"']|$)/i.test(rest);
  }
  // Support unquoted absolute Linux executable paths containing spaces (e.g. `/opt/My Apps/Antigravity/antigravity --flag`)
  if (cmd.startsWith('/') && !/^\/(?:usr\/)?(?:local\/)?bin\/(?:vim|vi|nano|cat|less|more|grep|rg|awk|sed|bash|zsh|sh|env|python3?|node)\b/i.test(cmd)) {
    const beforeFlags = cmd.split(/\s+--/)[0];
    if (/(?:^|\/)(?:antigravity|antigravity-bin|antigravity(?:-[A-Za-z0-9._+-]+)?\.appimage)(?:\s|$)/i.test(beforeFlags)) {
      return true;
    }
  }
  return false;
}

export function defaultExecFile(file, args, options = {}) {
  return execFileAsync(file, args, {
    timeout: 5000,
    maxBuffer: 4 * 1024 * 1024,
    killSignal: 'SIGKILL',
    windowsHide: true,
    ...options,
  });
}

function parseWindowsProcessOutput(stdout, { strictJson = false } = {}) {
  const trimmed = String(stdout || '').replace(/^\uFEFF/, '').trim();
  if (!trimmed) return [];

  if (strictJson) {
    const parsed = JSON.parse(trimmed);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    const mapped = list
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const pid = Number(item.ProcessId ?? item.pid);
        const ppid = Number(item.ParentProcessId ?? item.ppid ?? 0);
        const commandLine = String(item.CommandLine ?? item.commandLine ?? '').trim();
        const startMs = parseWindowsTimestamp(item.CreationDate ?? item.startMs);
        if (!Number.isInteger(pid) || pid <= 0) return null;
        return { pid, ppid: Number.isFinite(ppid) ? ppid : 0, startMs, commandLine };
      })
      .filter(Boolean);
    if (mapped.some((m) => !m.commandLine)) {
      throw new Error('Windows process CommandLine unavailable (incomplete query result)');
    }
    return mapped;
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return list
      .map((item) => {
        const pid = Number(item?.ProcessId ?? item?.pid);
        const ppid = Number(item?.ParentProcessId ?? item?.ppid ?? 0);
        const commandLine = String(item?.CommandLine ?? item?.commandLine ?? '').trim();
        const startMs = parseWindowsTimestamp(item?.CreationDate ?? item?.startMs);
        if (!Number.isInteger(pid) || pid <= 0) return null;
        return { pid, ppid: Number.isFinite(ppid) ? ppid : 0, startMs, commandLine };
      })
      .filter(Boolean);
  }

  if (/^no instance\(s\) available\.?$/i.test(trimmed)) {
    return [];
  }

  // WMIC /format:list fallback
  const records = [];
  let current = {};
  let sawKeyValue = false;
  for (const rawLine of trimmed.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      if (Object.keys(current).length > 0) {
        records.push(current);
        current = {};
      }
      continue;
    }
    const eq = line.indexOf('=');
    if (eq > 0) {
      sawKeyValue = true;
      const k = line.slice(0, eq).trim();
      const v = line.slice(eq + 1).trim();
      current[k] = v;
    }
  }
  if (Object.keys(current).length > 0) records.push(current);
  if (!sawKeyValue) {
    throw new Error(`Unrecognized WMIC process output: ${trimmed.slice(0, 120)}`);
  }

  const wmicMapped = records
    .map((item) => {
      const pid = Number(item.ProcessId);
      const ppid = Number(item.ParentProcessId || 0);
      const commandLine = String(item.CommandLine || '').trim();
      const startMs = parseWindowsTimestamp(item.CreationDate);
      if (!Number.isInteger(pid) || pid <= 0) return null;
      return { pid, ppid: Number.isFinite(ppid) ? ppid : 0, startMs, commandLine };
    })
    .filter(Boolean);
  if (wmicMapped.some((m) => !m.commandLine)) {
    throw new Error('Windows WMIC CommandLine unavailable (incomplete query result)');
  }
  return wmicMapped;
}

function readLinuxProcProcesses(procDir = '/proc') {
  const dirents = fs.readdirSync(procDir, { withFileTypes: true });
  let bootTimeSec = null;
  try {
    const procStat = fs.readFileSync(path.join(procDir, 'stat'), 'utf8');
    const btimeMatch = procStat.match(/^btime\s+(\d+)/m);
    if (btimeMatch) bootTimeSec = Number(btimeMatch[1]);
  } catch {}

  const entries = [];
  let pidDirsFound = 0;
  let readableCmdlines = 0;
  for (const ent of dirents) {
    if (!/^\d+$/.test(ent.name)) continue;
    const pid = Number(ent.name);
    if (!Number.isInteger(pid) || pid <= 0) continue;
    pidDirsFound += 1;
    const cmdlinePath = path.join(procDir, ent.name, 'cmdline');
    let rawCmd;
    try {
      rawCmd = fs.readFileSync(cmdlinePath, 'utf8');
      readableCmdlines += 1;
    } catch {
      continue;
    }
    const parts = rawCmd.split('\0').filter((s) => s.length > 0);
    if (parts.length === 0) continue;
    const commandLine = parts
      .map((part, idx) => (idx === 0 && /\s/.test(part) ? `"${part}"` : part))
      .join(' ');

    let ppid = 0;
    let startMs = null;
    try {
      const statRaw = fs.readFileSync(path.join(procDir, ent.name, 'stat'), 'utf8');
      const rparen = statRaw.lastIndexOf(')');
      if (rparen > 0) {
        const fields = statRaw.slice(rparen + 2).trim().split(/\s+/);
        // fields[0]=state, fields[1]=ppid, fields[19]=starttime (clock ticks after boot)
        const parsedPpid = Number(fields[1]);
        if (Number.isFinite(parsedPpid)) ppid = parsedPpid;
        const startTicks = Number(fields[19]);
        if (bootTimeSec !== null && Number.isFinite(startTicks)) {
          // Standard Linux USER_HZ is 100
          startMs = Math.round((bootTimeSec + startTicks / 100) * 1000);
        }
      }
    } catch {}

    entries.push({ pid, ppid, startMs, commandLine });
  }
  if (pidDirsFound > 0 && readableCmdlines === 0) {
    throw new Error(`All ${pidDirsFound} /proc/<pid>/cmdline entries were unreadable`);
  }
  return entries;
}

function makeDetectionFailedResult(errorMessage) {
  const out = [];
  out.detectionFailed = true;
  out.detectionError = String(errorMessage || 'Process detection failed');
  return out;
}

export async function detectAntigravityProcesses({
  platform = process.platform,
  execFileFn = defaultExecFile,
  nowFn = () => Date.now(),
  procDir = '/proc',
} = {}) {
  const nowMs = nowFn();
  let entries = [];

  if (platform === 'win32') {
    const psCmd =
      "[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; Get-CimInstance Win32_Process -Filter \"Name='Antigravity.exe'\" | Select-Object ProcessId,ParentProcessId,CreationDate,CommandLine | ConvertTo-Json -Compress";
    const errors = [];
    let succeeded = false;

    for (const psExe of ['powershell.exe', 'pwsh']) {
      try {
        const res = await execFileFn(psExe, ['-NoProfile', '-NonInteractive', '-Command', psCmd], {
          windowsHide: true,
        });
        const outText = String(res?.stdout ?? (typeof res === 'string' ? res : '')).trim();
        const errText = String(res?.stderr ?? '').trim();
        if ((typeof res?.exitCode === 'number' && res.exitCode !== 0) || (!outText && errText)) {
          throw new Error(errText || `Non-zero exit code ${res.exitCode}`);
        }
        entries = parseWindowsProcessOutput(res?.stdout ?? res, { strictJson: true });
        succeeded = true;
        break;
      } catch (err) {
        errors.push(`${psExe}: ${err?.message || String(err)}`);
      }
    }

    if (!succeeded) {
      try {
        const res = await execFileFn(
          'wmic',
          ['process', 'where', "name='Antigravity.exe'", 'get', 'ProcessId,ParentProcessId,CreationDate,CommandLine', '/format:list'],
          { windowsHide: true }
        );
        const outText = String(res?.stdout ?? (typeof res === 'string' ? res : '')).trim();
        const errText = String(res?.stderr ?? '').trim();
        if ((typeof res?.exitCode === 'number' && res.exitCode !== 0) || (!outText && errText)) {
          throw new Error(errText || `Non-zero exit code ${res.exitCode}`);
        }
        entries = parseWindowsProcessOutput(res?.stdout ?? res, { strictJson: false });
        succeeded = true;
      } catch (err) {
        errors.push(`wmic: ${err?.message || String(err)}`);
      }
    }

    if (!succeeded) {
      return makeDetectionFailedResult(errors.join('; '));
    }
  } else {
    try {
      const res = await execFileFn('ps', ['-eo', 'pid=,ppid=,etime=,lstart=,args='], {
        maxBuffer: 16 * 1024 * 1024,
        env: { ...process.env, LANG: 'C', LC_ALL: 'C' },
      });
      const stdout = String(res?.stdout ?? res ?? '');
      const nonEmptyLines = stdout.split(/\r?\n/).filter((l) => l.trim().length > 0);
      for (const line of nonEmptyLines) {
        const parsed = parseUnixPsLine(line, nowMs);
        if (parsed) entries.push(parsed);
      }
      if (nonEmptyLines.length > 0 && entries.length === 0) {
        throw new Error('Unparseable ps output (0 valid process lines)');
      }
    } catch (psErr) {
      if (platform === 'linux') {
        try {
          entries = readLinuxProcProcesses(procDir);
        } catch (procErr) {
          return makeDetectionFailedResult(
            `ps: ${psErr?.message || String(psErr)}; proc(${procDir}): ${procErr?.message || String(procErr)}`
          );
        }
      } else {
        return makeDetectionFailedResult(`ps: ${psErr?.message || String(psErr)}`);
      }
    }
  }

  return entries
    .filter((item) => isAntigravityMainProcess(item.commandLine, platform))
    .map((item) => ({
      pid: item.pid,
      ppid: item.ppid,
      startMs: item.startMs,
      uptimeMs: item.startMs !== null && Number.isFinite(item.startMs) ? Math.max(0, nowMs - item.startMs) : null,
      commandLine: item.commandLine,
      hasRemoteDebuggingPort: hasRemoteDebuggingPort(item.commandLine),
      debuggingPort: extractRemoteDebuggingPort(item.commandLine),
    }));
}

function defaultIsProcessAlive(pid, killFn = process.kill) {
  try {
    killFn(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

function normalizeExeIdentity(commandLine, platform = process.platform) {
  const { token } = extractFirstCommandToken(String(commandLine || '').trim());
  if (!token) return '';
  const cleaned = token.replace(/\\/g, '/');
  return platform === 'win32' ? cleaned.toLowerCase() : cleaned;
}

async function probeLiveProcessesByPid(pids, { platform, execFileFn, nowFn, procDir }) {
  const uniquePids = [...new Set(pids.map((p) => Number(p)).filter((p) => Number.isInteger(p) && p > 0))];
  if (uniquePids.length === 0) return { ok: true, byPid: new Map() };
  const nowMs = nowFn();
  const byPid = new Map();

  if (platform === 'win32') {
    const filterExpr = uniquePids.map((id) => `ProcessId=${id}`).join(' OR ');
    const psCmd = `[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; Get-CimInstance Win32_Process -Filter "${filterExpr}" | Select-Object ProcessId,ParentProcessId,CreationDate,CommandLine | ConvertTo-Json -Compress`;
    const errors = [];
    for (const psExe of ['powershell.exe', 'pwsh']) {
      try {
        const res = await execFileFn(psExe, ['-NoProfile', '-NonInteractive', '-Command', psCmd], { windowsHide: true });
        const outText = String(res?.stdout ?? (typeof res === 'string' ? res : '')).trim();
        const errText = String(res?.stderr ?? '').trim();
        if ((typeof res?.exitCode === 'number' && res.exitCode !== 0) || (!outText && errText)) {
          throw new Error(errText || `Non-zero exit code ${res.exitCode}`);
        }
        const entries = outText ? parseWindowsProcessOutput(outText, { strictJson: true }) : [];
        for (const entry of entries) byPid.set(entry.pid, entry);
        return { ok: true, byPid };
      } catch (err) {
        errors.push(`${psExe}: ${err?.message || err}`);
      }
    }
    try {
      const wmicClause = uniquePids.map((id) => `ProcessId=${id}`).join(' or ');
      const res = await execFileFn(
        'wmic',
        ['process', 'where', `(${wmicClause})`, 'get', 'ProcessId,ParentProcessId,CreationDate,CommandLine', '/format:list'],
        { windowsHide: true }
      );
      const outText = String(res?.stdout ?? (typeof res === 'string' ? res : '')).trim();
      const entries = outText ? parseWindowsProcessOutput(outText, { strictJson: false }) : [];
      for (const entry of entries) byPid.set(entry.pid, entry);
      return { ok: true, byPid };
    } catch (err) {
      errors.push(`wmic: ${err?.message || err}`);
    }
    return { ok: false, error: errors.join('; ') };
  }

  try {
    const res = await execFileFn('ps', ['-p', uniquePids.join(','), '-o', 'pid=,ppid=,etime=,lstart=,args='], {
      maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, LANG: 'C', LC_ALL: 'C' },
    });
    const stdout = String(res?.stdout ?? res ?? '');
    const nonEmptyLines = stdout.split(/\r?\n/).filter((l) => l.trim().length > 0);
    for (const line of nonEmptyLines) {
      const parsed = parseUnixPsLine(line, nowMs);
      if (parsed) byPid.set(parsed.pid, parsed);
    }
    if (nonEmptyLines.length > 0 && byPid.size === 0) {
      throw new Error('Unparseable ps output during live PID identity verification');
    }
    return { ok: true, byPid };
  } catch (psErr) {
    if (platform === 'linux') {
      try {
        const procEntries = readLinuxProcProcesses(procDir || '/proc');
        for (const entry of procEntries) {
          if (uniquePids.includes(entry.pid)) byPid.set(entry.pid, entry);
        }
        return { ok: true, byPid };
      } catch (procErr) {
        return { ok: false, error: `ps: ${psErr?.message || psErr}; proc: ${procErr?.message || procErr}` };
      }
    }
    return { ok: false, error: `ps: ${psErr?.message || psErr}` };
  }
}

export async function requestGracefulQuit({
  processes = [],
  platform = process.platform,
  execFileFn = defaultExecFile,
  killFn = process.kill,
  isProcessAliveFn = (pid) => defaultIsProcessAlive(pid, killFn),
  verifyProcessesFn = null,
  procDir = '/proc',
  sleepFn = (ms) => new Promise((r) => setTimeout(r, ms)),
  nowFn = () => Date.now(),
  timeoutMs = DEFAULT_GRACEFUL_QUIT_TIMEOUT_MS,
  pollMs = DEFAULT_GRACEFUL_POLL_MS,
  isAbortedFn = null,
} = {}) {
  if (!Array.isArray(processes) || processes.length === 0) {
    return { ok: true, signaled: false, exitedPids: [] };
  }

  // Strictly require non-empty commandLine matching Antigravity main executable identity
  const candidateProcesses = processes.filter(
    (proc) =>
      proc &&
      Number.isInteger(Number(proc.pid)) &&
      Number(proc.pid) > 0 &&
      typeof proc.commandLine === 'string' &&
      proc.commandLine.trim().length > 0 &&
      isAntigravityMainProcess(proc.commandLine, platform)
  );
  if (candidateProcesses.length !== processes.length || candidateProcesses.length === 0) {
    return {
      ok: false,
      signaled: false,
      code: 'PROCESS_IDENTITY_MISMATCH',
      error: 'Refusing graceful quit: target process list lacks valid Antigravity main executable identity',
      remainingPids: processes.map((p) => p?.pid).filter(Boolean),
    };
  }

  if (typeof isAbortedFn === 'function' && isAbortedFn()) {
    return {
      ok: false,
      aborted: true,
      signaled: false,
      code: 'ABORTED_BEFORE_SIGNAL',
      error: 'Graceful quit aborted before probing target processes',
      remainingPids: candidateProcesses.map((p) => Number(p.pid)),
    };
  }

  // Re-verify live identity (current commandLine + startMs) immediately before signaling to defeat PID reuse
  const liveProbe = typeof verifyProcessesFn === 'function'
    ? await verifyProcessesFn(candidateProcesses.map((p) => Number(p.pid)))
    : await probeLiveProcessesByPid(candidateProcesses.map((p) => Number(p.pid)), {
        platform,
        execFileFn,
        nowFn,
        procDir,
      });

  if (!liveProbe || liveProbe.ok !== true) {
    return {
      ok: false,
      code: 'PROCESS_IDENTITY_MISMATCH',
      error: `Refusing graceful quit: failed to re-verify live process identity (${liveProbe?.error || 'probe failed'})`,
      remainingPids: candidateProcesses.map((p) => p.pid),
    };
  }

  const verifiedProcesses = [];
  const alreadyExitedPids = [];
  for (const proc of candidateProcesses) {
    const pid = Number(proc.pid);
    const live = liveProbe.byPid instanceof Map ? liveProbe.byPid.get(pid) : null;
    if (!live) {
      if (isProcessAliveFn(pid)) {
        return {
          ok: false,
          code: 'PROCESS_IDENTITY_MISMATCH',
          error: `Refusing graceful quit: PID ${pid} is alive but could not be verified as Antigravity`,
          remainingPids: candidateProcesses.map((p) => p.pid),
        };
      }
      alreadyExitedPids.push(pid);
      continue;
    }
    if (!live.commandLine || !isAntigravityMainProcess(live.commandLine, platform)) {
      return {
        ok: false,
        code: 'PROCESS_IDENTITY_MISMATCH',
        error: `Refusing graceful quit: PID ${pid} live commandLine no longer matches Antigravity`,
        remainingPids: candidateProcesses.map((p) => p.pid),
      };
    }
    const snapExe = normalizeExeIdentity(proc.commandLine, platform);
    const liveExe = normalizeExeIdentity(live.commandLine, platform);
    if (!snapExe || !liveExe || snapExe !== liveExe) {
      return {
        ok: false,
        code: 'PROCESS_IDENTITY_MISMATCH',
        error: `Refusing graceful quit: PID ${pid} executable path changed (${snapExe} != ${liveExe})`,
        remainingPids: candidateProcesses.map((p) => p.pid),
      };
    }
    if (typeof proc.startMs === 'number' && Number.isFinite(proc.startMs)) {
      if (typeof live.startMs !== 'number' || !Number.isFinite(live.startMs) || Math.abs(live.startMs - proc.startMs) > 2000) {
        return {
          ok: false,
          code: 'PROCESS_IDENTITY_MISMATCH',
          error: `Refusing graceful quit: PID ${pid} start time mismatch (possible PID reuse)`,
          remainingPids: candidateProcesses.map((p) => p.pid),
        };
      }
    }
    verifiedProcesses.push(proc);
  }

  if (typeof isAbortedFn === 'function' && isAbortedFn()) {
    return {
      ok: false,
      aborted: true,
      signaled: false,
      code: 'ABORTED_BEFORE_SIGNAL',
      error: 'Graceful quit aborted before signaling Antigravity',
      remainingPids: verifiedProcesses.map((p) => Number(p.pid)),
    };
  }

  if (verifiedProcesses.length === 0) {
    return { ok: true, signaled: false, exitedPids: alreadyExitedPids };
  }

  let signaledCount = 0;
  try {
    if (platform === 'darwin') {
      for (const proc of verifiedProcesses) {
        if (signaledCount === 0 && typeof isAbortedFn === 'function' && isAbortedFn()) {
          return {
            ok: false,
            aborted: true,
            signaled: false,
            code: 'ABORTED_BEFORE_SIGNAL',
            error: 'Graceful quit aborted before signaling Antigravity',
            remainingPids: verifiedProcesses.map((p) => Number(p.pid)),
          };
        }
        const pid = Number(proc.pid);
        let terminatedViaAppKit = false;
        try {
          const jxa = `ObjC.import("AppKit"); const app = $.NSRunningApplication.runningApplicationWithProcessIdentifier(${pid}); if (!app || app.isNil()) throw new Error("PID_NOT_FOUND"); if (!app.terminate()) throw new Error("TERMINATE_REFUSED");`;
          await execFileFn('osascript', ['-l', 'JavaScript', '-e', jxa]);
          terminatedViaAppKit = true;
          signaledCount += 1;
        } catch {
          terminatedViaAppKit = false;
        }
        if (!terminatedViaAppKit) {
          if (signaledCount === 0 && typeof isAbortedFn === 'function' && isAbortedFn()) {
            return {
              ok: false,
              aborted: true,
              signaled: false,
              code: 'ABORTED_BEFORE_SIGNAL',
              error: 'Graceful quit aborted before signaling Antigravity',
              remainingPids: verifiedProcesses.map((p) => Number(p.pid)),
            };
          }
          try {
            killFn(pid, 'SIGTERM');
            signaledCount += 1;
          } catch (err) {
            if (err?.code === 'ESRCH' || !isProcessAliveFn(pid)) continue;
            throw err;
          }
        }
      }
    } else if (platform === 'win32') {
      for (const proc of verifiedProcesses) {
        if (signaledCount === 0 && typeof isAbortedFn === 'function' && isAbortedFn()) {
          return {
            ok: false,
            aborted: true,
            signaled: false,
            code: 'ABORTED_BEFORE_SIGNAL',
            error: 'Graceful quit aborted before signaling Antigravity',
            remainingPids: verifiedProcesses.map((p) => Number(p.pid)),
          };
        }
        // Strictly without /F (never force-kill)
        try {
          await execFileFn('taskkill', ['/PID', String(proc.pid)], { windowsHide: true });
          signaledCount += 1;
        } catch (err) {
          if (!isProcessAliveFn(proc.pid)) continue;
          throw err;
        }
      }
    } else {
      for (const proc of verifiedProcesses) {
        if (signaledCount === 0 && typeof isAbortedFn === 'function' && isAbortedFn()) {
          return {
            ok: false,
            aborted: true,
            signaled: false,
            code: 'ABORTED_BEFORE_SIGNAL',
            error: 'Graceful quit aborted before signaling Antigravity',
            remainingPids: verifiedProcesses.map((p) => Number(p.pid)),
          };
        }
        try {
          killFn(proc.pid, 'SIGTERM');
          signaledCount += 1;
        } catch (err) {
          if (err?.code === 'ESRCH' || !isProcessAliveFn(proc.pid)) continue;
          throw err;
        }
      }
    }
  } catch (err) {
    return {
      ok: false,
      signaled: signaledCount > 0,
      code: 'GRACEFUL_QUIT_SIGNAL_FAILED',
      error: err?.message || String(err),
      remainingPids: verifiedProcesses.map((p) => p.pid),
    };
  }

  const deadline = nowFn() + timeoutMs;
  while (true) {
    const alive = verifiedProcesses.filter((p) => isProcessAliveFn(p.pid));
    if (alive.length === 0) {
      return { ok: true, signaled: signaledCount > 0, exitedPids: [...alreadyExitedPids, ...verifiedProcesses.map((p) => p.pid)] };
    }
    if (nowFn() >= deadline) {
      return {
        ok: false,
        signaled: signaledCount > 0,
        code: 'GRACEFUL_QUIT_TIMEOUT',
        error: `Timed out after ${timeoutMs}ms waiting for Antigravity to quit gracefully (fail-closed, never force-killing)`,
        remainingPids: alive.map((p) => p.pid),
      };
    }
    await sleepFn(pollMs);
  }
}
