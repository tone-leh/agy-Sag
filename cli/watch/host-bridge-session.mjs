/**
 * Main-frame-scoped persistent CDP Runtime.addBinding bidirectional bridge session.
 */
import { isAntigravityHostUrl } from '../cdp/target-filter.mjs';
import { MAX_CDP_HTTP_BYTES, isLoopbackWsUrl, serializeInlineJson } from '../shared/protocol.mjs';
import { decodeWsMessageData } from '../shared/transport.mjs';

export const HOST_BRIDGE_BINDING_NAME = '__agSagHostBridge';
const MAX_EXECUTION_CONTEXTS = 1024;
const HOST_BRIDGE_HANDSHAKE_TIMEOUT_MS = 8000;

export { serializeInlineJson };

export class HostBridgeSession {
  constructor({
    targetId,
    wsUrl,
    WebSocketImpl = globalThis.WebSocket,
    handshakeTimeoutMs = HOST_BRIDGE_HANDSHAKE_TIMEOUT_MS,
    onPayload,
    onOpen = () => {},
    onReady = () => {},
    onClose = () => {},
    onEvent = () => {},
  }) {
    const rawTargetId = targetId !== undefined && targetId !== null ? String(targetId).trim() : '';
    this.pageTargetId = rawTargetId && !/^wss?:\/\//i.test(rawTargetId) ? rawTargetId : null;
    this.targetId = rawTargetId || String(wsUrl || '');
    this.wsUrl = wsUrl;
    this.WebSocketImpl = WebSocketImpl;
    this.handshakeTimeoutMs =
      Number.isFinite(Number(handshakeTimeoutMs)) && Number(handshakeTimeoutMs) > 0
        ? Math.floor(Number(handshakeTimeoutMs))
        : HOST_BRIDGE_HANDSHAKE_TIMEOUT_MS;
    this.onPayload = typeof onPayload === 'function' ? onPayload : () => ({ reqId: null, ok: false, error: 'No handler' });
    this.onOpen = typeof onOpen === 'function' ? onOpen : () => {};
    this.onReady = typeof onReady === 'function' ? onReady : () => {};
    this.onClose = typeof onClose === 'function' ? onClose : () => {};
    this.onEvent = typeof onEvent === 'function' ? onEvent : () => {};

    this.ws = null;
    this.nextId = 1;
    this.ready = false;
    this.closed = false;
    this.mainFrameId = null;
    this.mainContextId = null;
    this._authoritativeMainFrameId = null;
    this._boundContextId = null;
    this._frameTreeReqId = null;
    this._frameTreeResolved = false;
    this._frameTreeSupported = true;
    this._executionContexts = new Map();
    this._handshakeTimer = null;
    this._lastNovStateSig = undefined;
    this._lastNovFeedSig = undefined;
    this._bindingFailureCount = 0;
    this._unreadyBindAttempts = 0;
  }

  _clearHandshakeTimer() {
    if (this._handshakeTimer !== null) {
      clearTimeout(this._handshakeTimer);
      this._handshakeTimer = null;
    }
  }

  _pruneExecutionContexts() {
    if (this._executionContexts.size <= MAX_EXECUTION_CONTEXTS) return;
    for (const [entryId, entry] of this._executionContexts) {
      if (this._executionContexts.size <= MAX_EXECUTION_CONTEXTS) break;
      if (entryId === this.mainContextId) continue;
      if (entry.isDefault === false) this._executionContexts.delete(entryId);
    }
    if (this._executionContexts.size > MAX_EXECUTION_CONTEXTS) {
      for (const [entryId, entry] of this._executionContexts) {
        if (this._executionContexts.size <= MAX_EXECUTION_CONTEXTS) break;
        if (entryId === this.mainContextId) continue;
        if (this._authoritativeMainFrameId && entry.frameId === this._authoritativeMainFrameId) continue;
        this._executionContexts.delete(entryId);
      }
    }
    if (this._executionContexts.size > MAX_EXECUTION_CONTEXTS) {
      for (const entryId of this._executionContexts.keys()) {
        if (this._executionContexts.size <= MAX_EXECUTION_CONTEXTS) break;
        if (entryId === this.mainContextId) continue;
        this._executionContexts.delete(entryId);
      }
    }
  }

  isOpen() {
    if (this.closed || !this.ws) return false;
    const openState = typeof this.ws.OPEN === 'number' ? this.ws.OPEN : 1;
    return this.ready && this.ws.readyState === openState;
  }

  isMainContextReady() {
    return (
      this.isOpen() &&
      this._frameTreeResolved &&
      Boolean(this._authoritativeMainFrameId) &&
      typeof this.mainContextId === 'number'
    );
  }

  _sendCdpWithId(method, params) {
    if (this.closed || !this.ws) return null;
    const openState = typeof this.ws.OPEN === 'number' ? this.ws.OPEN : 1;
    if (this.ws.readyState !== openState) return null;
    const id = this.nextId++;
    const msg = params === undefined ? { id, method } : { id, method, params };
    try {
      this.ws.send(JSON.stringify(msg));
      return id;
    } catch {
      return null;
    }
  }

  _sendCdp(method, params) {
    return this._sendCdpWithId(method, params) !== null;
  }

  _requestFrameTree() {
    const reqId = this._sendCdpWithId('Page.getFrameTree');
    if (reqId !== null) {
      this._frameTreeReqId = reqId;
      this._frameTreeResolved = false;
    }
    return reqId;
  }

  _findLatestDefaultContextForFrame(frameId) {
    if (!frameId) return null;
    let matched = null;
    for (const ctx of this._executionContexts.values()) {
      if (ctx.isDefault && ctx.frameId === frameId) matched = ctx;
    }
    return matched;
  }

  _bindMainContext(ctxId) {
    if (!this.isOpen() || typeof ctxId !== 'number') return false;
    const alreadyBound = this.mainContextId === ctxId && this._boundContextId === ctxId;
    this.mainContextId = ctxId;
    if (alreadyBound) return true;
    const sent = this._sendCdp('Runtime.addBinding', {
      name: HOST_BRIDGE_BINDING_NAME,
      executionContextId: ctxId,
    });
    if (!sent) return false;
    this._boundContextId = ctxId;
    this._bindingFailureCount = 0;
    this._unreadyBindAttempts = 0;
    this.onEvent('bridge-ready', {
      targetId: this.targetId,
      mainFrameId: this.mainFrameId,
      mainContextId: ctxId,
    });
    try {
      this.onReady(this);
    } catch {}
    return true;
  }

  _reconcileMainContext() {
    if (this._frameTreeResolved && this._authoritativeMainFrameId) {
      this.mainFrameId = this._authoritativeMainFrameId;
      const matched = this._findLatestDefaultContextForFrame(this._authoritativeMainFrameId);
      if (matched) return this._bindMainContext(matched.id);
      this.mainContextId = null;
      this._boundContextId = null;
      return false;
    }
    this.mainContextId = null;
    this._boundContextId = null;
    return false;
  }

  ensureBinding() {
    if (!this.isOpen()) return false;
    if (!this._frameTreeResolved || !this._authoritativeMainFrameId || typeof this.mainContextId !== 'number') {
      if (this._frameTreeReqId === null && (!this._frameTreeResolved || !this._authoritativeMainFrameId)) {
        this._requestFrameTree();
      }
      return false;
    }
    const sent = this._sendCdp('Runtime.addBinding', {
      name: HOST_BRIDGE_BINDING_NAME,
      executionContextId: this.mainContextId,
    });
    if (sent) this._boundContextId = this.mainContextId;
    return sent;
  }

  open() {
    if (this.closed || this.ws || typeof this.WebSocketImpl !== 'function' || !this.wsUrl) return false;
    if (!isLoopbackWsUrl(this.wsUrl)) {
      this.closed = true;
      this.onEvent('bridge-error', {
        targetId: this.targetId,
        error: `Refusing non-loopback CDP WebSocket URL: ${this.wsUrl}`,
      });
      this.onClose(this);
      return false;
    }
    let ws;
    try {
      ws = new this.WebSocketImpl(this.wsUrl);
    } catch (err) {
      this.closed = true;
      this.onEvent('bridge-error', { targetId: this.targetId, error: err?.message || String(err) });
      this.onClose(this);
      return false;
    }
    this.ws = ws;

    const handleOpen = () => {
      this._clearHandshakeTimer();
      if (this.closed || this.ws !== ws) {
        try { ws.close(); } catch {}
        return;
      }
      this.ready = true;
      this._sendCdp('Page.enable');
      this._requestFrameTree();
      this._sendCdp('Runtime.enable');
      this.onEvent('bridge-open', { targetId: this.targetId });
      try { this.onOpen(this); } catch {}
    };

    const handleMessage = (ev) => {
      if (this.closed || this.ws !== ws) return;
      let msg;
      try {
        const raw = decodeWsMessageData(ev?.data, MAX_CDP_HTTP_BYTES);
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      if (this._frameTreeReqId !== null && msg.id === this._frameTreeReqId) {
        this._frameTreeReqId = null;
        const topFrame = msg.result?.frameTree?.frame || null;
        const topFrameId = typeof topFrame?.id === 'string' && topFrame.id ? topFrame.id : null;
        const topFrameUrl = typeof topFrame?.url === 'string' ? topFrame.url.trim() : '';
        const urlAllowed = !topFrameUrl || isAntigravityHostUrl(topFrameUrl);
        if (topFrameId && !msg.error && urlAllowed) {
          this._frameTreeResolved = true;
          this._frameTreeSupported = true;
          this._authoritativeMainFrameId = topFrameId;
          this.mainFrameId = topFrameId;
          this._reconcileMainContext();
        } else {
          this._frameTreeResolved = false;
          this._frameTreeSupported = false;
          this._authoritativeMainFrameId = null;
          this.mainFrameId = null;
          this.mainContextId = null;
          this._boundContextId = null;
          this._bindingFailureCount += 1;
          this.onEvent('bridge-frame-tree-failed', {
            targetId: this.targetId,
            error: !urlAllowed
              ? `Disallowed top frame URL: ${topFrameUrl}`
              : msg.error?.message || 'Missing authoritative top frame id',
          });
        }
        return;
      }

      if (msg.method === 'Page.frameAttached') {
        const childId = typeof msg.params?.frameId === 'string' && msg.params.frameId ? msg.params.frameId : null;
        const parentId = typeof msg.params?.parentFrameId === 'string' && msg.params.parentFrameId ? msg.params.parentFrameId : null;
        if (childId && parentId && this.mainFrameId === childId && this._authoritativeMainFrameId !== childId) {
          this.mainFrameId = null;
          this.mainContextId = null;
          this._boundContextId = null;
          this._reconcileMainContext();
        }
        return;
      }

      if (msg.method === 'Page.frameNavigated') {
        const frame = msg.params?.frame;
        const frameId = typeof frame?.id === 'string' && frame.id ? frame.id : null;
        if (frameId) {
          if (frame.parentId) {
            if (this.mainFrameId === frameId && this._authoritativeMainFrameId !== frameId) {
              this.mainFrameId = null;
              this.mainContextId = null;
              this._boundContextId = null;
              this._reconcileMainContext();
            }
          } else if (this._frameTreeResolved) {
            const navUrl = typeof frame?.url === 'string' ? frame.url.trim() : '';
            if (navUrl && !isAntigravityHostUrl(navUrl)) {
              this._frameTreeResolved = false;
              this._authoritativeMainFrameId = null;
              this.mainFrameId = null;
              this.mainContextId = null;
              this._boundContextId = null;
              return;
            }
            this._authoritativeMainFrameId = frameId;
            this.mainFrameId = frameId;
            this._reconcileMainContext();
          } else if (this.isOpen() && this._frameTreeReqId === null) {
            this._requestFrameTree();
          }
        }
        return;
      }

      if (msg.method === 'Runtime.executionContextCreated') {
        const ctx = msg.params?.context;
        if (ctx && typeof ctx.id === 'number') {
          const aux = ctx.auxData && typeof ctx.auxData === 'object' ? ctx.auxData : {};
          const type = typeof aux.type === 'string' ? aux.type : null;
          const isDefault = aux.isDefault === true && (type === null || type === 'default');
          const frameId = typeof aux.frameId === 'string' && aux.frameId ? aux.frameId : null;
          this._executionContexts.set(ctx.id, { id: ctx.id, frameId, isDefault, type });
          this._pruneExecutionContexts();
          if (isDefault) this._reconcileMainContext();
        }
        return;
      }

      if (msg.method === 'Runtime.executionContextDestroyed') {
        const destroyedId = msg.params?.executionContextId;
        if (typeof destroyedId === 'number') {
          this._executionContexts.delete(destroyedId);
          if (destroyedId === this.mainContextId) {
            this.mainContextId = null;
            if (this._boundContextId === destroyedId) this._boundContextId = null;
            this._reconcileMainContext();
          }
        }
        return;
      }

      if (msg.method === 'Runtime.executionContextsCleared') {
        this._executionContexts.clear();
        this._frameTreeResolved = false;
        this._authoritativeMainFrameId = null;
        this.mainFrameId = null;
        this.mainContextId = null;
        this._boundContextId = null;
        if (this.isOpen()) this._requestFrameTree();
        return;
      }

      if (msg.method === 'Runtime.bindingCalled') {
        const params = msg.params || {};
        if (params.name !== HOST_BRIDGE_BINDING_NAME) return;
        if (!this._frameTreeResolved || this.mainContextId === null) {
          this.onEvent('bridge-ignored', {
            targetId: this.targetId,
            reason: 'main-context-unready',
            executionContextId: typeof params.executionContextId === 'number' ? params.executionContextId : null,
          });
          return;
        }
        if (typeof params.executionContextId !== 'number' || params.executionContextId !== this.mainContextId) {
          this.onEvent('bridge-ignored', {
            targetId: this.targetId,
            reason: 'non-main-context',
            executionContextId: typeof params.executionContextId === 'number' ? params.executionContextId : null,
            expectedContextId: this.mainContextId,
          });
          return;
        }
        void this._dispatchBindingCall(params.payload, this.mainContextId);
      }
    };

    const handleCloseOrError = (kind, err) => {
      if (this.ws !== ws) return;
      this._clearHandshakeTimer();
      const wasClosed = this.closed;
      this.ready = false;
      this.closed = true;
      this.ws = null;
      this.mainContextId = null;
      this._boundContextId = null;
      this._frameTreeReqId = null;
      this._executionContexts.clear();
      if (kind === 'error') {
        this.onEvent('bridge-error', {
          targetId: this.targetId,
          error: err?.message || (typeof err === 'string' ? err : 'WebSocket error'),
        });
      }
      if (!wasClosed) {
        try { ws.close?.(); } catch {}
        this.onEvent('bridge-closed', { targetId: this.targetId });
        this.onClose(this);
      }
    };

    ws.addEventListener('open', handleOpen);
    ws.addEventListener('message', handleMessage);
    ws.addEventListener('close', () => handleCloseOrError('close'));
    ws.addEventListener('error', (err) => handleCloseOrError('error', err));

    this._clearHandshakeTimer();
    this._handshakeTimer = setTimeout(() => {
      this._handshakeTimer = null;
      if (this.closed || this.ready || this.ws !== ws) return;
      handleCloseOrError('error', new Error(`CDP WebSocket handshake timeout (${this.handshakeTimeoutMs}ms)`));
    }, this.handshakeTimeoutMs);
    this._handshakeTimer?.unref?.();
    return true;
  }

  async _dispatchBindingCall(rawPayload, callContextId = this.mainContextId) {
    if (!this._frameTreeResolved || typeof callContextId !== 'number' || this.mainContextId !== callContextId) return;
    let response;
    try {
      response = await this.onPayload(rawPayload, { targetId: this.targetId });
    } catch (err) {
      response = { reqId: null, ok: false, error: err?.message || String(err) };
    }
    if (!this._frameTreeResolved || this.mainContextId !== callContextId) return;
    this.sendResponse(response);
  }

  evaluate(expression, { silent = true } = {}) {
    if (!this.isOpen()) return false;
    const params = { expression: String(expression), silent: Boolean(silent) };
    if (typeof this.mainContextId === 'number') params.contextId = this.mainContextId;
    return this._sendCdp('Runtime.evaluate', params);
  }

  sendResponse(response) {
    if (!this.isMainContextReady()) return false;
    const serialized = serializeInlineJson(response);
    const expression = `(() => { try { window.__agSagBridgeReceiver?.onResponse?.(${serialized}); } catch {} })()`;
    return this.evaluate(expression, { silent: true });
  }

  push(eventName, data = {}) {
    if (!this.isMainContextReady()) return false;
    const payload = { event: String(eventName || ''), ...data };
    const serialized = serializeInlineJson(payload);
    const expression = `(() => { try { window.__agSagBridgeReceiver?.onPush?.(${serialized}); } catch {} })()`;
    return this.evaluate(expression, { silent: true });
  }

  close(reason = 'Host bridge disconnected') {
    this._clearHandshakeTimer();
    if (this.closed && !this.ws) return;
    if (!this.closed && this.isMainContextReady()) {
      try {
        this.push('nov:disconnected', { error: String(reason || 'Host bridge disconnected') });
      } catch {}
    }
    const ws = this.ws;
    this.closed = true;
    this.ready = false;
    this.ws = null;
    this.mainContextId = null;
    this._boundContextId = null;
    this._frameTreeReqId = null;
    this._executionContexts.clear();
    if (ws) {
      try { ws.close?.(); } catch {}
    }
  }
}
