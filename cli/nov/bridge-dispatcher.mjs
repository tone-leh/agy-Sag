/**
 * Whitelisted command executor and CDP binding payload dispatcher for agy-NOV bridge.
 */
import os from 'node:os';
import { sanitizePublicErrorText } from '../shared/errors.mjs';
import { hasUnexpandedPlaceholder } from '../shared/paths.mjs';
import { MAX_BRIDGE_PAYLOAD_BYTES, isPlainObject } from '../shared/protocol.mjs';
import {
  ALLOWED_ACTION_KEYS,
  ALLOWED_COMMAND_ACTIONS,
  ALLOWED_NOV_LOCALES,
  BRIDGE_TYPE_TO_ACTION,
  MUTATING_BRIDGE_ACTIONS,
  NOV_MODULE_IDS,
  NOV_MODULES_CATALOG,
  NOV_PRESET_IDS,
  NOV_PRESETS,
} from './catalog.mjs';
import { readNovState, writeNovConfigAtomic } from './config-store.mjs';

function validateExplicitDataDirOption(explicitDataDir) {
  if (explicitDataDir === undefined || explicitDataDir === null) return null;
  if (typeof explicitDataDir !== 'string') return 'Invalid explicitDataDir: must be a string';
  if (explicitDataDir.includes('\0')) return 'Invalid explicitDataDir: NUL byte not allowed';
  const trimmed = explicitDataDir.trim();
  if (!trimmed) return 'Invalid explicitDataDir: empty path';
  if (hasUnexpandedPlaceholder(trimmed)) return 'Invalid explicitDataDir: unexpanded placeholder not allowed';
  return null;
}

export function applyNovCommand(cmd, opts = {}) {
  if (!isPlainObject(cmd)) {
    return { ok: false, error: 'Command must be a plain object' };
  }

  const action = typeof cmd.action === 'string' ? cmd.action.trim() : '';
  if (!ALLOWED_COMMAND_ACTIONS.has(action)) {
    return {
      ok: false,
      error: `Invalid action "${cmd.action ?? ''}" (allowed: get_state | set_module | apply_preset | set_locale)`,
    };
  }

  const allowedKeys = ALLOWED_ACTION_KEYS[action];
  const unexpectedKeys = Object.keys(cmd).filter((k) => !allowedKeys.has(k));
  if (unexpectedKeys.length > 0) {
    return { ok: false, error: `Unexpected field(s) for ${action}: ${unexpectedKeys.join(', ')}` };
  }

  const explicitErr = validateExplicitDataDirOption(opts.explicitDataDir);
  if (explicitErr) {
    return { ok: false, error: explicitErr };
  }

  if (action === 'get_state') {
    return { ok: true, state: readNovState(opts) };
  }

  if (action === 'set_module') {
    if (typeof cmd.moduleId !== 'string' || !NOV_MODULE_IDS.includes(cmd.moduleId)) {
      return {
        ok: false,
        error: `Invalid moduleId "${cmd.moduleId ?? ''}" (allowed: ${NOV_MODULE_IDS.join(', ')})`,
      };
    }
    if (typeof cmd.enabled !== 'boolean') {
      return { ok: false, error: 'Invalid enabled value: expected boolean' };
    }
  } else if (action === 'apply_preset') {
    if (typeof cmd.preset !== 'string' || !Object.prototype.hasOwnProperty.call(NOV_PRESETS, cmd.preset)) {
      return {
        ok: false,
        error: `Invalid preset "${cmd.preset ?? ''}" (allowed: ${NOV_PRESET_IDS.join(', ')})`,
      };
    }
  } else if (action === 'set_locale') {
    if (typeof cmd.locale !== 'string' || !ALLOWED_NOV_LOCALES.includes(cmd.locale)) {
      return {
        ok: false,
        error: `Invalid locale "${cmd.locale ?? ''}" (allowed: ${ALLOWED_NOV_LOCALES.join(', ')})`,
      };
    }
  }

  if (
    Object.prototype.hasOwnProperty.call(cmd, 'expectedUpdatedAt') &&
    cmd.expectedUpdatedAt !== undefined &&
    cmd.expectedUpdatedAt !== null &&
    typeof cmd.expectedUpdatedAt !== 'string'
  ) {
    return { ok: false, error: 'Invalid expectedUpdatedAt: expected string' };
  }

  const homeDir = opts.homeDir || os.homedir();
  const currentState = readNovState(opts);
  if (!currentState.dataDir || !currentState.configPath) {
    return {
      ok: false,
      error: 'Rejected or inaccessible agy-NOV data directory',
    };
  }
  if (currentState.configCorrupt) {
    return {
      ok: false,
      error: `Refusing to update malformed agy-NOV config.json: ${currentState.configError || 'Invalid JSON'}`,
    };
  }
  const current = currentState.config;
  const expectedUpdatedAt = typeof cmd.expectedUpdatedAt === 'string' ? cmd.expectedUpdatedAt.trim() : '';
  if (
    expectedUpdatedAt &&
    (!currentState.configExists || !current?.updatedAt || current.updatedAt !== expectedUpdatedAt)
  ) {
    return {
      ok: false,
      conflict: true,
      stale: true,
      error: 'agy-NOV config.json changed concurrently on disk; reload before saving',
    };
  }

  let nextConfig;
  if (action === 'set_module') {
    const nextModules = {
      ...current.modules,
      [cmd.moduleId]: cmd.enabled,
    };
    nextConfig = {
      ...current,
      modules: nextModules,
      defaultTab:
        cmd.enabled && NOV_MODULES_CATALOG[cmd.moduleId].hasUiTab ? cmd.moduleId : current.defaultTab,
    };
  } else if (action === 'apply_preset') {
    const presetSpec = NOV_PRESETS[cmd.preset];
    nextConfig = {
      ...current,
      preset: cmd.preset,
      modules: { ...presetSpec.modules },
      defaultTab: NOV_MODULE_IDS.find((id) => presetSpec.modules[id] && NOV_MODULES_CATALOG[id].hasUiTab) || 'review',
    };
  } else if (action === 'set_locale') {
    nextConfig = {
      ...current,
      locale: cmd.locale,
    };
  }

  try {
    writeNovConfigAtomic(currentState.dataDir, currentState.configPath, nextConfig, homeDir, {
      expectedSignature: currentState.signature,
      expectedUpdatedAt: expectedUpdatedAt || undefined,
    });
    return { ok: true, state: readNovState(opts) };
  } catch (err) {
    const msg = err?.message || String(err);
    const lockBusy = /in progress|lock/i.test(msg);
    const conflict = lockBusy || /changed concurrently|conflict/i.test(msg);
    return { ok: false, conflict, lockBusy, error: msg };
  }
}

function attachBridgeMeta(result, meta) {
  Object.defineProperty(result, '_meta', {
    value: Object.freeze(meta),
    enumerable: false,
    configurable: true,
  });
  return result;
}

export function handleBridgePayload(rawPayload, opts = {}) {
  let msg;
  if (typeof rawPayload === 'string') {
    if (
      rawPayload.length > MAX_BRIDGE_PAYLOAD_BYTES ||
      Buffer.byteLength(rawPayload, 'utf8') > MAX_BRIDGE_PAYLOAD_BYTES
    ) {
      return attachBridgeMeta(
        { reqId: null, ok: false, error: 'Bridge payload exceeds maximum size limit' },
        { type: null, action: null, mutated: false }
      );
    }
    try {
      msg = JSON.parse(rawPayload);
    } catch {
      return attachBridgeMeta(
        { reqId: null, ok: false, error: 'Malformed JSON bridge payload' },
        { type: null, action: null, mutated: false }
      );
    }
  } else if (isPlainObject(rawPayload)) {
    msg = rawPayload;
  } else {
    return attachBridgeMeta(
      { reqId: null, ok: false, error: 'Bridge payload must be a JSON string or object' },
      { type: null, action: null, mutated: false }
    );
  }

  if (!isPlainObject(msg)) {
    return attachBridgeMeta(
      { reqId: null, ok: false, error: 'Bridge payload must decode to a plain object' },
      { type: null, action: null, mutated: false }
    );
  }

  const reqId =
    typeof msg.reqId === 'string' || (typeof msg.reqId === 'number' && Number.isFinite(msg.reqId))
      ? String(msg.reqId)
      : null;

  const type = typeof msg.type === 'string' ? msg.type.trim() : '';
  const payload = msg.payload === undefined || msg.payload === null ? {} : msg.payload;

  if (!isPlainObject(payload)) {
    return attachBridgeMeta(
      { reqId, ok: false, error: 'Bridge message payload must be a plain object' },
      { type, action: null, mutated: false }
    );
  }

  if (type === 'sag:ping') {
    return attachBridgeMeta(
      {
        reqId,
        ok: true,
        data: {
          pong: true,
          ts: new Date().toISOString(),
          protocol: 'agy-sag-nov-bridge/1',
        },
      },
      { type, action: null, mutated: false }
    );
  }

  const action = BRIDGE_TYPE_TO_ACTION[type];
  if (!action) {
    return attachBridgeMeta(
      { reqId, ok: false, error: 'Unsupported bridge message type' },
      { type, action: null, mutated: false }
    );
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'action')) {
    return attachBridgeMeta(
      { reqId, ok: false, error: 'Bridge payload must not contain reserved field "action"' },
      { type, action, mutated: false }
    );
  }

  const res = applyNovCommand({ ...payload, action }, opts);
  if (!res.ok) {
    return attachBridgeMeta(
      {
        reqId,
        ok: false,
        ...(res.conflict ? { conflict: true } : {}),
        ...(res.lockBusy ? { lockBusy: true } : {}),
        ...(res.stale ? { stale: true } : {}),
        error: sanitizePublicErrorText(res.error, 'Bridge command failed'),
      },
      { type, action, mutated: false }
    );
  }
  return attachBridgeMeta(
    { reqId, ok: true, data: res.state },
    { type, action, mutated: MUTATING_BRIDGE_ACTIONS.has(action) }
  );
}
