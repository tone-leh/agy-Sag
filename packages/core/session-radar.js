// agy-Sag — Session Radar Module (Module B: Sidebar Attention Filter + Blurred OS Alert, UMD)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSgSessionRadar = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function (globalRoot) {
  'use strict';

  function resolveDep(globalKey, relPath) {
    if (globalRoot && globalRoot[globalKey]) return globalRoot[globalKey];
    if (typeof require === 'function') return require(relPath);
    return null;
  }

  const AWAITING_RE = /\b(?:awaiting|waiting\s+for\s+(?:input|approval)|needs?\s+(?:input|attention|approval)|action\s+required)\b|等待(?:确认|审批|输入)|需要(?:确认|操作|输入)/i;
  const RUNNING_RE = /\b(?:running|working|thinking|in\s+progress|generating|streaming)\b|运行中|正在(?:运行|思考|生成)/i;
  const AUDIO_MODES = Object.freeze(['off', 'chime', 'tts', 'both']);
  const QUIET_HOURS_RE = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/;

  function normalizeQuietHours(raw) {
    const s = String(raw || '').trim();
    const m = QUIET_HOURS_RE.exec(s);
    if (!m) return '';
    const startMin = Number(m[1]) * 60 + Number(m[2]);
    const endMin = Number(m[3]) * 60 + Number(m[4]);
    return startMin === endMin ? '' : s;
  }

  function isWithinQuietHours(quietHoursStr, nowInput = null) {
    const clean = normalizeQuietHours(quietHoursStr);
    if (!clean) return false;
    const m = clean.match(QUIET_HOURS_RE);
    if (!m) return false;
    const startMin = Number(m[1]) * 60 + Number(m[2]);
    const endMin = Number(m[3]) * 60 + Number(m[4]);
    if (startMin === endMin) return false;
    const d = nowInput instanceof Date ? nowInput : nowInput ? new Date(nowInput) : new Date();
    const curMin = d.getHours() * 60 + d.getMinutes();
    if (startMin < endMin) {
      return curMin >= startMin && curMin < endMin;
    }
    return curMin >= startMin || curMin < endMin;
  }

  function playSynthesizedChime(win, eventType = 'awaiting_decision') {
    const AudioCtor = win?.AudioContext || win?.webkitAudioContext;
    if (typeof AudioCtor !== 'function') return false;
    let ctx = null;
    try {
      ctx = new AudioCtor();
      const now = Number(ctx.currentTime) || 0;
      const notes =
        eventType === 'stalled'
          ? [392, 330]
          : eventType === 'compact_warn'
            ? [523.25, 440]
            : eventType === 'completed'
              ? [523.25, 659.25]
              : [587.33, 880]; // awaiting_decision bright two-tone chime

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.001, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.14 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.14 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.26);
      });
      const closeTimer = setTimeout(() => {
        try { ctx?.close?.(); } catch {}
      }, 700);
      closeTimer?.unref?.();
      return true;
    } catch {
      try { ctx?.close?.(); } catch {}
      return false;
    }
  }

  function speakLocalAlert(win, text, lang = 'en') {
    const synth = win?.speechSynthesis;
    const UtterCtor = win?.SpeechSynthesisUtterance;
    if (!synth || typeof synth.speak !== 'function' || typeof UtterCtor !== 'function') return false;
    const cleanText = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 140);
    if (!cleanText) return false;
    try {
      synth.cancel?.();
      const utter = new UtterCtor(cleanText);
      const reqLang = String(lang || 'en');
      utter.lang = reqLang;
      if (typeof synth.getVoices === 'function') {
        const voices = synth.getVoices() || [];
        const prefix = reqLang.toLowerCase().split(/[-_]/)[0];
        const localVoice =
          voices.find((v) => v?.localService === true && String(v.lang || '').toLowerCase().startsWith(prefix)) ||
          voices.find((v) => v?.localService === true) ||
          null;
        if (!localVoice) return false;
        utter.voice = localVoice;
      } else {
        return false;
      }
      utter.rate = 1.05;
      utter.volume = 0.85;
      synth.speak(utter);
      return true;
    } catch {
      return false;
    }
  }

  function hashRowFallbackKey(text) {
    const s = String(text || 'row');
    let h = 2166136261;
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `fallback-${(h >>> 0).toString(16)}`;
  }

  function extractStatusRegionText(node) {
    if (!node) return '';
    if (node.nodeType === 3) return String(node.nodeValue || '');
    if (node.nodeType !== 1) return '';
    if (isButtonLikeNode(node)) return '';
    if (node.getAttribute?.('data-ag-sg-owned') === '1' || node.getAttribute?.('data-ag-sag-owned') === '1') return '';
    if (node.getAttribute?.('data-testid') === 'conversation-title' || node.classList?.contains?.('truncate')) return '';
    if (node.childNodes && node.childNodes.length > 0) {
      const parts = [];
      for (let i = 0; i < node.childNodes.length; i += 1) {
        parts.push(extractStatusRegionText(node.childNodes[i]));
      }
      return parts.join(' ');
    }
    if (node.children && node.children.length > 0) {
      const parts = [];
      if (typeof node._text === 'string' && node._text) parts.push(node._text);
      for (let i = 0; i < node.children.length; i += 1) {
        parts.push(extractStatusRegionText(node.children[i]));
      }
      return parts.join(' ');
    }
    return String(node.textContent || '');
  }

  function extractRowTitleText(row) {
    if (!row) return '';
    let titleNode = null;
    try {
      const candidates = row.querySelectorAll?.('[data-testid="conversation-title"], .truncate, span') || [];
      for (let i = 0; i < candidates.length; i += 1) {
        const c = candidates[i];
        if (!c || isInsideButtonWithin(c, row)) continue;
        if (c.getAttribute?.('data-ag-sg-owned') === '1' || c.getAttribute?.('data-ag-sag-owned') === '1') continue;
        titleNode = c;
        break;
      }
    } catch {}
    const rawTitle = extractTextExcludingButtons(titleNode || row);
    return String(rawTitle || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  }

  function classifyRowStatus(row, rowTitle = '') {
    if (!row) return 'idle';
    const explicit = String(
      row.getAttribute?.('data-status') ||
      row.getAttribute?.('data-run-status') ||
      row.getAttribute?.('data-ag-status') ||
      ''
    ).toLowerCase();
    if (/await|wait|approv|decision|attention|blocked/.test(explicit)) return 'awaiting_decision';
    if (/run|work|stream|progress|active/.test(explicit)) return 'running';

    if (
      row.hasAttribute?.('data-ag-cs-row-awaiting') ||
      row.querySelector?.(
        '[data-testid*="await"], [data-testid*="approval"], [data-testid*="attention"], [data-testid*="needs-input"], [data-testid*="permission-request"], [data-status="awaiting_decision"]'
      )
    ) {
      return 'awaiting_decision';
    }
    if (
      row.hasAttribute?.('data-ag-cs-row-running') ||
      row.querySelector?.(
        '[data-testid="status-loading-spinner"], [data-testid="status-task-running"], [data-testid*="running"], [data-ag-sub-running="1"], [data-status="running"]'
      )
    ) {
      return 'running';
    }
    let ariaRaw = String(row.getAttribute?.('aria-label') || '');
    const titleStr = String(rowTitle || '').trim();
    if (ariaRaw && titleStr) {
      ariaRaw = ariaRaw.split(titleStr).join(' ');
    }
    const label = `${ariaRaw} ${extractStatusRegionText(row)}`.trim();
    if (AWAITING_RE.test(label)) return 'awaiting_decision';
    if (RUNNING_RE.test(label)) return 'running';
    return 'idle';
  }

  function isButtonLikeNode(node) {
    if (!node || node.nodeType !== 1) return false;
    const tag = String(node.tagName || '').toUpperCase();
    if (tag === 'BUTTON') return true;
    const role = String(node.getAttribute?.('role') || '').toLowerCase();
    return role === 'button';
  }

  function isInsideButtonWithin(node, boundary) {
    let cur = node;
    while (cur && cur !== boundary) {
      if (isButtonLikeNode(cur)) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  function extractTextExcludingButtons(node) {
    if (!node) return '';
    if (node.nodeType === 3) return String(node.nodeValue || '');
    if (node.nodeType !== 1) return '';
    if (isButtonLikeNode(node)) return '';
    if (node.getAttribute?.('data-ag-sg-owned') === '1' || node.getAttribute?.('data-ag-sag-owned') === '1') return '';
    if (node.childNodes && node.childNodes.length > 0) {
      const parts = [];
      for (let i = 0; i < node.childNodes.length; i += 1) {
        parts.push(extractTextExcludingButtons(node.childNodes[i]));
      }
      return parts.join('');
    }
    if (node.children && node.children.length > 0) {
      const parts = [];
      if (typeof node._text === 'string' && node._text) parts.push(node._text);
      for (let i = 0; i < node.children.length; i += 1) {
        parts.push(extractTextExcludingButtons(node.children[i]));
      }
      return parts.join('');
    }
    return String(node.textContent || '');
  }

  const anonRowIds = new WeakMap();
  let nextAnonRowId = 0;

  function extractRowMeta(row, _index) {
    const title = extractRowTitleText(row);
    let id =
      row.getAttribute?.('data-cascade-id') ||
      row.getAttribute?.('data-conversation-id') ||
      row.getAttribute?.('data-id') ||
      '';
    if (!id) {
      id = anonRowIds.get(row);
      if (!id) {
        nextAnonRowId += 1;
        id = `anon-${nextAnonRowId}`;
        try { anonRowIds.set(row, id); } catch {}
      }
    }
    return { id, title, status: classifyRowStatus(row, title), el: row };
  }

  function detectAttentionTransitions(prevById, nextSessions) {
    const events = [];
    const nextMap = new Map();
    for (const s of Array.isArray(nextSessions) ? nextSessions : []) {
      if (!s || !s.id) continue;
      const status = String(s.status || 'idle');
      nextMap.set(s.id, status);
      const prev = prevById?.get?.(s.id) || null;
      if (prev && prev !== status) {
        if (status === 'awaiting_decision') {
          events.push({ type: 'awaiting_decision', id: s.id, title: s.title || '', el: s.el || null });
        } else if (prev === 'running' && (status === 'idle' || status === 'completed')) {
          events.push({ type: 'completed', id: s.id, title: s.title || '', el: s.el || null });
        }
      }
    }
    return { events, nextMap };
  }

  function createSessionRadarController(options = {}) {
    const win = options.win || globalRoot;
    const doc = options.doc || win?.document || null;
    const coexist = options.coexist || resolveDep('__agSgCoexist', './coexist.js');
    const i18n = options.i18n || resolveDep('__agSgI18n', './i18n.js');

    let enabled = Boolean(options.enabled);
    let notifyMode = ['off', 'awaiting', 'all'].includes(options.notifyMode) ? options.notifyMode : 'off';
    let audioMode = AUDIO_MODES.includes(options.audioMode) ? options.audioMode : 'off';
    let quietHours = normalizeQuietHours(options.quietHours);
    let filterMode = 'all'; // 'all' | 'running' | 'awaiting_decision'
    let destroyed = false;
    let blurred = false;
    let prevStates = new Map();
    let counts = { all: 0, running: 0, awaiting: 0 };
    let barEl = null;
    let notificationsSent = 0;
    let audioPlayedCount = 0;
    let ttsSpokenCount = 0;
    let quietSuppressedCount = 0;
    const listeners = [];
    const hiddenRows = new Set();
    const activeNotifications = new Set();
    const autoObserve = options.autoObserve !== false;
    const backgroundPollMs = Math.max(30, Number(options.backgroundPollMs) || 3000);
    let bgPollTimer = null;
    let domBusUnsub = null;
    let domObserver = null;
    let observerTimer = null;
    const nowFn = typeof options.now === 'function' ? options.now : () => Date.now();
    const markOwned = (n) => (coexist?.markOwnedNoTranslate ? coexist.markOwnedNoTranslate(n) : (n?.setAttribute?.('data-ag-sag-owned', '1'), n));
    const safeInsert = (p, n, r) => (coexist?.safeInsertBefore ? coexist.safeInsertBefore(p, n, r) : Boolean(p && n && (p.insertBefore(n, r?.parentNode === p ? r : null), 1)));
    const safeRemove = (n) => (coexist?.safeRemoveNode ? coexist.safeRemoveNode(n) : Boolean(n && (n.remove ? n.remove() : n.parentNode?.removeChild?.(n), 1)));

    const getLang = () => (typeof options.getLang === 'function' ? (i18n?.normalizeLang ? i18n.normalizeLang(options.getLang()) : String(options.getLang() || 'en')) : (i18n?.detectLang ? i18n.detectLang(doc, win) : 'en'));
    const S = () => i18n?.getStrings?.(getLang()) || {};

    const clearFilterHiding = () => {
      for (const row of Array.from(hiddenRows)) {
        try {
          row.removeAttribute?.('data-ag-sg-radar-hidden');
        } catch {}
      }
      hiddenRows.clear();
      try {
        doc?.querySelectorAll?.('[data-ag-sg-radar-hidden="1"]')?.forEach?.((row) => {
          row.removeAttribute?.('data-ag-sg-radar-hidden');
        });
      } catch {}
    };

    const removeBar = () => {
      safeRemove(barEl);
      barEl = null;
      clearFilterHiding();
    };

    const ensureBar = () => {
      if (!doc || !enabled) return null;
      const sidebar = doc.querySelector?.('[data-testid="conversation-list-sidebar"]');
      if (!sidebar) return null;
      if (barEl && barEl.isConnected !== false) return barEl;

      const wrap = markOwned(doc.createElement('div'));
      wrap.className = 'ag-sg-radar-bar';
      wrap.setAttribute('data-testid', 'ag-sg-radar-bar');
      wrap.setAttribute('role', 'tablist');

      const defs = [
        ['all', 'all'],
        ['running', 'running'],
        ['awaiting_decision', 'awaiting'],
      ];
      for (const [key] of defs) {
        const b = doc.createElement('button');
        b.type = 'button';
        b.className = 'ag-sg-radar-pill';
        b.setAttribute('data-ag-sg-radar-filter', key);
        b.setAttribute('aria-pressed', String(filterMode === key));
        b.addEventListener('click', (ev) => {
          ev?.preventDefault?.();
          ev?.stopPropagation?.();
          filterMode = key;
          syncFromDom();
        });
        wrap.appendChild(b);
      }

      safeInsert(sidebar, wrap, sidebar.firstChild || null);
      barEl = wrap;
      return barEl;
    };

    const updateBarLabels = () => {
      if (!barEl) return;
      const strings = S();
      const map = {
        all: `${strings.radarAll} ${counts.all}`,
        running: `${strings.radarRunning} ${counts.running}`,
        awaiting_decision: `${strings.radarAwaiting} ${counts.awaiting}`,
      };
      const btns = barEl.querySelectorAll?.('[data-ag-sg-radar-filter]') || [];
      for (const b of btns) {
        const k = b.getAttribute?.('data-ag-sg-radar-filter');
        if (k && map[k]) {
          b.textContent = map[k];
          b.setAttribute('aria-pressed', String(filterMode === k));
          b.setAttribute('data-has-alert', k === 'awaiting_decision' && counts.awaiting > 0 ? '1' : '0');
        }
      }
    };

    const dispatchNonVisualAudio = (evType, spokenText) => {
      let played = false;
      let spoken = false;
      if (audioMode === 'chime' || audioMode === 'both') {
        played = typeof options.onPlayChime === 'function'
          ? Boolean(options.onPlayChime(evType))
          : playSynthesizedChime(win, evType);
        if (played) audioPlayedCount += 1;
      }
      if (audioMode === 'tts' || audioMode === 'both') {
        const lang = getLang();
        spoken = typeof options.onSpeakTts === 'function'
          ? Boolean(options.onSpeakTts(spokenText, lang, evType))
          : speakLocalAlert(win, spokenText, lang);
        if (spoken) ttsSpokenCount += 1;
      }
      return { played, spoken };
    };

    const maybeNotify = (ev) => {
      const eventAllowedByMode = notifyMode !== 'awaiting' || ev.type !== 'completed';
      const osAllowed = notifyMode !== 'off' && (notifyMode !== 'awaiting' || ev.type === 'awaiting_decision');
      const audioAllowed = audioMode !== 'off' && eventAllowedByMode;
      if (!osAllowed && !audioAllowed) return false;
      const windowHidden = typeof coexist?.isWindowHibernated === 'function'
        ? coexist.isWindowHibernated(doc, win, blurred)
        : Boolean(blurred || doc?.hidden || doc?.visibilityState === 'hidden');
      if (!windowHidden) return false;

      if (isWithinQuietHours(quietHours, nowFn())) {
        quietSuppressedCount += 1;
        return false;
      }

      const strings = S();
      const title =
        ev.type === 'awaiting_decision'
          ? strings.radarNotifyAwaitingTitle
          : ev.type === 'stalled'
            ? strings.radarNotifyStallTitle
            : ev.type === 'compact_warn'
              ? (strings.brand || 'agy-Sag')
              : strings.radarNotifyDoneTitle;
      const body = ev.title || ev.id;

      let fired = false;
      if (audioAllowed) {
        const audioRes = dispatchNonVisualAudio(ev.type, `${title}. ${body}`);
        if (audioRes.played || audioRes.spoken) fired = true;
      }

      if (osAllowed) {
        if (typeof options.onNotify === 'function') {
          options.onNotify({ ...ev, notifTitle: title, notifBody: body, audioMode });
          notificationsSent += 1;
          return true;
        }

        const NotifCtor = win?.Notification;
        if (typeof NotifCtor === 'function' && NotifCtor.permission === 'granted') {
          try {
            const n = new NotifCtor(title, { body, tag: `ag-sg-${ev.id}` });
            activeNotifications.add(n);
            n.onclose = () => {
              activeNotifications.delete(n);
            };
            n.onclick = () => {
              activeNotifications.delete(n);
              try { win.focus?.(); } catch {}
              try { ev.el?.click?.(); } catch {}
            };
            notificationsSent += 1;
            return true;
          } catch {}
        }
      }
      return fired;
    };

    function sync(sessions = []) {
      if (destroyed || !enabled) return [];
      const { events, nextMap } = detectAttentionTransitions(prevStates, sessions);
      prevStates = nextMap;
      counts = {
        all: sessions.length,
        running: sessions.filter((s) => s.status === 'running').length,
        awaiting: sessions.filter((s) => s.status === 'awaiting_decision').length,
      };
      if (events.length) {
        for (const ev of events) {
          maybeNotify(ev);
          if (typeof options.onTransition === 'function') options.onTransition(ev);
        }
      }
      updateBarLabels();
      return events;
    }

    function syncFromDom() {
      if (destroyed || !enabled) {
        removeBar();
        return [];
      }
      const sidebar = doc?.querySelector?.('[data-testid="conversation-list-sidebar"]');
      if (!sidebar) return [];
      ensureBar();
      const rows = Array.from(sidebar.querySelectorAll?.('[data-testid="conversation-row-sidebar"]') || []);
      const sessions = rows.map((row, i) => extractRowMeta(row, i));

      for (const s of sessions) {
        const match = filterMode === 'all' || s.status === filterMode;
        if (!match) {
          s.el.setAttribute('data-ag-sg-radar-hidden', '1');
          hiddenRows.add(s.el);
        } else if (s.el.getAttribute?.('data-ag-sg-radar-hidden') === '1' || hiddenRows.has(s.el)) {
          s.el.removeAttribute?.('data-ag-sg-radar-hidden');
          hiddenRows.delete(s.el);
        }
      }
      return sync(sessions);
    }

    const readDomSessions = () => {
      const sidebar = doc?.querySelector?.('[data-testid="conversation-list-sidebar"]');
      if (!sidebar) return null;
      const rows = Array.from(sidebar.querySelectorAll?.('[data-testid="conversation-row-sidebar"]') || []);
      return rows.map((row, i) => extractRowMeta(row, i));
    };

    const pollBackgroundAttention = () => {
      if (destroyed || !enabled) return [];
      if (!coexist?.isWindowHibernated?.(doc, win, blurred)) return [];
      if (notifyMode === 'off' && audioMode === 'off') return [];
      const sessions = readDomSessions();
      if (!sessions) return [];
      return sync(sessions);
    };

    const clearBgPollTimer = () => {
      if (bgPollTimer) {
        clearInterval(bgPollTimer);
        bgPollTimer = null;
      }
    };

    const syncBgPollTimer = () => {
      const needPoll = Boolean(!destroyed && enabled && autoObserve && (notifyMode !== 'off' || audioMode !== 'off') && coexist?.isWindowHibernated?.(doc, win, blurred));
      if (!needPoll) {
        clearBgPollTimer();
        return;
      }
      if (bgPollTimer) return;
      bgPollTimer = setInterval(() => {
        if (destroyed || !enabled) {
          clearBgPollTimer();
          return;
        }
        pollBackgroundAttention();
      }, backgroundPollMs);
      bgPollTimer?.unref?.();
    };

    const clearObserverTimer = () => {
      if (observerTimer) {
        clearTimeout(observerTimer);
        observerTimer = null;
      }
    };

    const scheduleDomSync = () => {
      if (destroyed || !enabled) return;
      clearObserverTimer();
      observerTimer = setTimeout(() => {
        observerTimer = null;
        if (!destroyed && enabled && !coexist?.isWindowHibernated?.(doc, win, blurred)) {
          syncFromDom();
        }
      }, 220);
      observerTimer?.unref?.();
    };

    const stopObserver = () => {
      clearObserverTimer();
      clearBgPollTimer();
      if (domBusUnsub) {
        try { domBusUnsub(); } catch {}
        domBusUnsub = null;
      }
      if (domObserver) {
        try { domObserver.disconnect(); } catch {}
        domObserver = null;
      }
    };

    const startObserver = () => {
      if (destroyed || !enabled || !autoObserve || !doc || domBusUnsub || domObserver) return;
      const bus = coexist?.getDomMutationBus?.(doc, win);
      if (bus && typeof bus.subscribe === 'function') {
        try {
          domBusUnsub = bus.subscribe(
            'session-radar',
            (_records, meta) => {
              if (destroyed || !enabled) return;
              if (meta?.woken) {
                if (!coexist?.isWindowHibernated?.(doc, win, blurred)) syncFromDom();
                return;
              }
              if (coexist?.isWindowHibernated?.(doc, win, blurred)) return;
              scheduleDomSync();
            },
            { wakeOnResume: true }
          );
          return;
        } catch {
          domBusUnsub = null;
        }
      }
      const MO = win?.MutationObserver || globalRoot?.MutationObserver;
      const rootNode = doc.body || doc.documentElement;
      if (typeof MO !== 'function' || !rootNode) return;
      try {
        domObserver = new MO((records) => {
          if (destroyed || !enabled) return;
          if (coexist?.isWindowHibernated?.(doc, win, blurred)) return;
          if (typeof coexist?.isMutationOwnedOnly === 'function' && coexist.isMutationOwnedOnly(records)) return;
          scheduleDomSync();
        });
        domObserver.observe(rootNode, { childList: true, subtree: true });
      } catch {
        domObserver = null;
      }
    };

    const addL = (target, ev, fn) => {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener(ev, fn);
      listeners.push(() => target.removeEventListener?.(ev, fn));
    };
    addL(win, 'blur', () => { blurred = true; syncBgPollTimer(); });
    addL(win, 'focus', () => { blurred = false; syncBgPollTimer(); });
    addL(doc, 'visibilitychange', () => { syncBgPollTimer(); });

    function setEnabled(v) {
      if (destroyed) return;
      enabled = Boolean(v);
      if (!enabled) {
        stopObserver();
        prevStates.clear();
        filterMode = 'all';
        removeBar();
      } else {
        syncFromDom();
        startObserver();
        syncBgPollTimer();
      }
    }

    function setNotifyMode(m) {
      if (destroyed) return;
      notifyMode = ['off', 'awaiting', 'all'].includes(m) ? m : 'off';
      syncBgPollTimer();
    }

    function setAudioMode(m) {
      if (destroyed) return;
      audioMode = AUDIO_MODES.includes(m) ? m : 'off';
      syncBgPollTimer();
    }

    function setQuietHours(raw) {
      if (destroyed) return;
      quietHours = normalizeQuietHours(raw);
    }

    function testAudioAlert() {
      if (destroyed) return { played: false, spoken: false };
      const prevMode = audioMode;
      if (audioMode === 'off') {
        const played = typeof options.onPlayChime === 'function'
          ? Boolean(options.onPlayChime('awaiting_decision'))
          : playSynthesizedChime(win, 'awaiting_decision');
        if (played) audioPlayedCount += 1;
        return { played, spoken: false };
      }
      const res = dispatchNonVisualAudio('awaiting_decision', S().radarNotifyAwaitingTitle || 'agy-Sag alert test');
      audioMode = prevMode;
      return res;
    }

    function notifyCompactThreshold({ pct = 80, used = '—', max = '—', cascadeId = '' } = {}) {
      if (destroyed || !enabled) return false;
      const tpl = S().pillReached || 'Context at {pct}%';
      const body = i18n?.formatTemplate
        ? i18n.formatTemplate(tpl, { pct, used, max })
        : tpl.replace('{pct}', String(pct)).replace('{used}', String(used)).replace('{max}', String(max));
      return maybeNotify({ type: 'compact_warn', id: cascadeId || 'active-session', title: body, el: null });
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      enabled = false;
      stopObserver();
      for (const n of Array.from(activeNotifications)) {
        try {
          n.onclick = null;
          n.onclose = null;
          n.close?.();
        } catch {}
      }
      activeNotifications.clear();
      while (listeners.length) {
        try { listeners.pop()(); } catch {}
      }
      prevStates.clear();
      removeBar();
    }

    if (enabled) {
      syncFromDom();
      startObserver();
      syncBgPollTimer();
    }

    function notifyStall({ cascadeId = '', stalledForSec = 0 } = {}) {
      if (destroyed || !enabled) return false;
      const min = Math.floor(Math.max(1, Number(stalledForSec) || 0) / 60);
      const sec = Math.max(0, Number(stalledForSec) || 0) % 60;
      const tpl = S().pillStallAlert || 'Stalled {min}m {sec}s';
      const body = i18n?.formatTemplate
        ? i18n.formatTemplate(tpl, { min, sec })
        : tpl.replace('{min}', String(min)).replace('{sec}', String(sec));
      return maybeNotify({ type: 'stalled', id: cascadeId || 'active-session', title: body, el: null });
    }

    return {
      sync,
      syncFromDom,
      pollBackgroundAttention,
      notifyStall,
      notifyCompactThreshold,
      testAudioAlert,
      setEnabled,
      setNotifyMode,
      setAudioMode,
      setQuietHours,
      setFilterMode: (m) => {
        if (['all', 'running', 'awaiting_decision'].includes(m)) {
          filterMode = m;
          syncFromDom();
        }
      },
      getDebugState: () => ({
        enabled,
        destroyed,
        notifyMode,
        audioMode,
        quietHours,
        filterMode,
        counts: { ...counts },
        trackedCount: prevStates.size,
        notificationsSent,
        audioPlayedCount,
        ttsSpokenCount,
        quietSuppressedCount,
        notifPermission: typeof win?.Notification === 'function' ? String(win.Notification.permission || 'default') : 'unsupported',
        activeNotifCount: activeNotifications.size,
      }),
      destroy,
    };
  }

  return {
    AUDIO_MODES,
    normalizeQuietHours,
    isWithinQuietHours,
    playSynthesizedChime,
    speakLocalAlert,
    classifyRowStatus,
    detectAttentionTransitions,
    createSessionRadarController,
  };
});
