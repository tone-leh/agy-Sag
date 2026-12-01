// agy-Sag — Dual-Star Synergy Controller & Zero-Port CDP Bridge Client for agy-NOV (UMD, zero runtime deps)
// Independent MIT-licensed implementation:
//   - Bridges renderer UI to Watch Sidecar via CDP Runtime.addBinding (window.__agSagHostBridge) or injected novTransport
//   - Receives live reverse state pushes via window.__agSagBridgeReceiver.onPush({ event: 'nov:state', state })
//   - Computes the 4 real-time Dual-Star Synergy Effects (dual-shield, context-memory, radar-dedup, dual-star-hub)
//   - 100% lossless destroy() with strict receiver ownership checks and pending timer teardown
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.__agSagNovSynergy = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function (globalRoot) {
  'use strict';

  const HOST_BRIDGE_GLOBAL = '__agSagHostBridge';
  const RECEIVER_GLOBAL = '__agSagBridgeReceiver';
  const NOV_INSTALL_CMD = 'agy plugin install https://github.com/tone-leh/agy-NOV';
  const NOV_BASE_TOOL_COUNT = 2; // nov_open + nov_status
  const DEFAULT_TIMEOUT_MS = 4000;

  const NOV_MODULE_IDS = Object.freeze([
    'review',
    'guard',
    'xray',
    'turbo',
    'radar',
    'verify',
    'worktree',
    'spec',
    'studio',
    'canvas',
    'mem',
    'ops',
    'remote',
  ]);

  const NOV_MODULE_CATEGORY_IDS = Object.freeze([
    'core-dev',
    'safety',
    'observability',
    'workspace',
    'connectivity',
  ]);

  const NOV_MODULE_CATEGORIES = Object.freeze({
    'core-dev': Object.freeze({
      id: 'core-dev',
      nameZh: '代码与极速',
      nameEn: 'Code & Speed',
      descZh: '代码修改审阅、并行工作树与极速检索压缩',
      descEn: 'PR-grade diff review, worktrees, and token-saving batch tools',
    }),
    safety: Object.freeze({
      id: 'safety',
      nameZh: '安全护盾与门禁',
      nameEn: 'Safety Shield & Gate',
      descZh: '密钥防泄漏、改前快照与完成前校验门',
      descEn: 'Secret firewall, pre-edit snapshots, and stop verify gate',
    }),
    observability: Object.freeze({
      id: 'observability',
      nameZh: '透视与雷达',
      nameEn: 'Context & Radar',
      descZh: '用量与缓存透视、跨会话检索与多会话雷达',
      descEn: 'Token/cache X-Ray, cross-session search, and completion radar',
    }),
    workspace: Object.freeze({
      id: 'workspace',
      nameZh: '工作区、规划与记忆',
      nameEn: 'Spec, Studio & Workspace',
      descZh: '任务规则写锁、离线数据读取、视觉画布与长期记忆',
      descEn: 'Spec DAG, local data studio, visual canvas, memory graph & ops',
    }),
    connectivity: Object.freeze({
      id: 'connectivity',
      nameZh: '按需远程协作',
      nameEn: 'Remote Access',
      descZh: '默认关闭；按需开启手机端与聊天软件远程审批',
      descEn: 'Off by default: enable mobile & IM approvals on demand',
    }),
  });

  const NOV_MODULES_META = Object.freeze([
    Object.freeze({
      id: 'review',
      category: 'core-dev',
      nameZh: 'Diff 审阅',
      nameEn: 'Diff Review',
      shortZh: '审阅',
      shortEn: 'Review',
      descZh: 'PR 级行内 Diff 批注与精准返修',
      descEn: 'PR-grade inline diff review & line annotations',
      toolCount: 2,
      privacy: 'offline',
      defaultEnabled: true,
    }),
    Object.freeze({
      id: 'guard',
      category: 'safety',
      nameZh: '安全护盾与快照',
      nameEn: 'Guard & Snapshots',
      shortZh: '护盾',
      shortEn: 'Guard',
      descZh: '密钥防泄漏、命令防火墙与零 Git 改前快照',
      descEn: 'Secret firewall, command guard & pre-edit snapshots',
      toolCount: 4,
      privacy: 'offline',
      defaultEnabled: true,
    }),
    Object.freeze({
      id: 'xray',
      category: 'observability',
      nameZh: '上下文透视',
      nameEn: 'Context X-Ray',
      shortZh: '透视',
      shortEn: 'X-Ray',
      descZh: 'Token 缓存拆解、改动文件树与跨会话检索',
      descEn: 'Token/cache breakdown & cross-session BM25 search',
      toolCount: 4,
      privacy: 'offline',
      defaultEnabled: true,
    }),
    Object.freeze({
      id: 'turbo',
      category: 'core-dev',
      nameZh: '极速检索与压缩',
      nameEn: 'Turbo & Output Guard',
      shortZh: '极速',
      shortEn: 'Turbo',
      descZh: '批量代码检索、符号大纲切片与超长日志压缩',
      descEn: 'Batch search, outline slices & large-output compaction',
      toolCount: 3,
      privacy: 'offline',
      defaultEnabled: false,
    }),
    Object.freeze({
      id: 'radar',
      category: 'observability',
      nameZh: '多会话雷达',
      nameEn: 'Session Radar & Chime',
      shortZh: '雷达',
      shortEn: 'Radar',
      descZh: '多会话状态看板与完成提示音',
      descEn: 'Hook-based multi-session board & completion chimes',
      toolCount: 2,
      privacy: 'offline',
      defaultEnabled: false,
    }),
    Object.freeze({
      id: 'verify',
      category: 'safety',
      nameZh: '校验门禁',
      nameEn: 'Verify Gate',
      shortZh: '校验',
      shortEn: 'Verify',
      descZh: '完成前实测校验门禁与证据链，拦截未验证声明',
      descEn: 'Stop-hook verification gate blocking unverified "done" claims',
      toolCount: 4,
      privacy: 'offline',
      defaultEnabled: false,
    }),
    Object.freeze({
      id: 'worktree',
      category: 'core-dev',
      nameZh: '工作树编排',
      nameEn: 'Worktree Orchestrator',
      shortZh: '工作树',
      shortEn: 'Worktree',
      descZh: '安全并行 Git 工作树、分支对比预览与残留清理',
      descEn: 'Safe parallel Git worktrees, branch diff previews & stale cleanup',
      toolCount: 4,
      privacy: 'offline',
      defaultEnabled: false,
    }),
    Object.freeze({
      id: 'spec',
      category: 'workspace',
      nameZh: '任务规划与拆解',
      nameEn: 'Spec Flow & Task DAG',
      shortZh: '规划',
      shortEn: 'Spec',
      descZh: '结构化需求、计划与任务拆解，未确认前自动保护文件不被改写',
      descEn: 'Spec-driven development, dependency task DAG & pre-approval write lock',
      toolCount: 4,
      privacy: 'offline',
      defaultEnabled: false,
    }),
    Object.freeze({
      id: 'studio',
      category: 'workspace',
      nameZh: '本地文档与数据',
      nameEn: 'Local Docs & Data',
      shortZh: '数据',
      shortEn: 'Studio',
      descZh: '离线读取 SQLite/CSV/DOCX/XLSX/PDF 与本地接口探测',
      descEn: 'Offline SQLite/CSV/DOCX/XLSX/PDF slicer & loopback HTTP probe',
      toolCount: 4,
      privacy: 'offline',
      defaultEnabled: false,
    }),
    Object.freeze({
      id: 'canvas',
      category: 'workspace',
      nameZh: '视觉画布',
      nameEn: 'Visual Canvas',
      shortZh: '画布',
      shortEn: 'Canvas',
      descZh: 'HTML/SVG/幻灯片隔离沙盒预览与图钉批注',
      descEn: 'Sandboxed HTML/SVG/Slide preview & pin feedback',
      toolCount: 4,
      privacy: 'offline',
      defaultEnabled: false,
    }),
    Object.freeze({
      id: 'mem',
      category: 'workspace',
      nameZh: '记忆图谱',
      nameEn: 'Memory Graph',
      shortZh: '记忆',
      shortEn: 'Memory',
      descZh: '代码哈希锚定的跨会话长期记忆与变动提醒',
      descEn: 'Code-anchored long-term memory with drift detection',
      toolCount: 3,
      privacy: 'offline',
      defaultEnabled: false,
    }),
    Object.freeze({
      id: 'ops',
      category: 'workspace',
      nameZh: '提示词库与体检',
      nameEn: 'Prompt Vault & Budget Doctor',
      shortZh: '运维',
      shortEn: 'Ops',
      descZh: '参数化提示词模板库、工作区资产与存储审计',
      descEn: 'Parameterized prompt vault & workspace rule/tool budget audit',
      toolCount: 3,
      privacy: 'offline',
      defaultEnabled: false,
    }),
    Object.freeze({
      id: 'remote',
      category: 'connectivity',
      nameZh: '手机与 IM 远程',
      nameEn: 'Mobile & IM Remote',
      shortZh: '远程',
      shortEn: 'Remote',
      descZh: '默认彻底关闭；按需开启手机网页端或聊天软件通知与审批',
      descEn: 'Off by default: optional mobile & IM alerts / approvals',
      toolCount: 4,
      privacy: 'opt-in-network',
      defaultEnabled: false,
    }),
  ]);

  const NOV_MODULES_MAP = Object.freeze(
    NOV_MODULES_META.reduce((acc, item) => {
      acc[item.id] = item;
      return acc;
    }, Object.create(null))
  );

  function buildPresetModulesMap(enabledList) {
    const enabledSet = new Set(enabledList);
    const out = {};
    for (const id of NOV_MODULE_IDS) {
      out[id] = enabledSet.has(id);
    }
    return Object.freeze(out);
  }

  const NOV_PRESETS_META = Object.freeze([
    Object.freeze({
      id: 'minimal',
      nameZh: '极简护盾',
      nameEn: 'Minimal',
      descZh: '仅开启安全护盾，保持最轻资源占用',
      descEn: 'Guard only, lightest footprint',
      enabledModules: Object.freeze(['guard']),
      modules: buildPresetModulesMap(['guard']),
      toolCount: 6,
      privacy: 'offline',
    }),
    Object.freeze({
      id: 'core',
      nameZh: '核心默认',
      nameEn: 'Core',
      descZh: '代码审阅、安全护盾与用量透视，纯本地离线',
      descEn: 'Code review, safety shield & X-Ray, 100% offline',
      enabledModules: Object.freeze(['review', 'guard', 'xray']),
      modules: buildPresetModulesMap(['review', 'guard', 'xray']),
      toolCount: 12,
      privacy: 'offline',
    }),
    Object.freeze({
      id: 'power',
      nameZh: '进阶常用',
      nameEn: 'Power',
      descZh: '核心功能加极速检索、多会话提醒、校验门、工作树与流程管理，纯本地运行',
      descEn: 'Core tools plus fast search, radar, verify gate, worktrees & spec flow (offline)',
      enabledModules: Object.freeze([
        'review',
        'guard',
        'xray',
        'turbo',
        'radar',
        'verify',
        'worktree',
        'spec',
        'ops',
      ]),
      modules: buildPresetModulesMap([
        'review',
        'guard',
        'xray',
        'turbo',
        'radar',
        'verify',
        'worktree',
        'spec',
        'ops',
      ]),
      toolCount: 32,
      privacy: 'offline',
    }),
    Object.freeze({
      id: 'local-all',
      nameZh: '全本地能力',
      nameEn: 'Local All',
      descZh: '全部本地离线能力（含文档数据、画布与长期记忆），远程保持关闭',
      descEn: 'All local offline features incl. Studio, Canvas & Memory (remote off)',
      enabledModules: Object.freeze([
        'review',
        'guard',
        'xray',
        'turbo',
        'radar',
        'verify',
        'worktree',
        'spec',
        'studio',
        'canvas',
        'mem',
        'ops',
      ]),
      modules: buildPresetModulesMap([
        'review',
        'guard',
        'xray',
        'turbo',
        'radar',
        'verify',
        'worktree',
        'spec',
        'studio',
        'canvas',
        'mem',
        'ops',
      ]),
      toolCount: 43,
      privacy: 'offline',
    }),
    Object.freeze({
      id: 'full',
      nameZh: '全套启用',
      nameEn: 'Full',
      descZh: '开启全部能力（含按需联网的手机与聊天软件远程审批）',
      descEn: 'All features including on-demand mobile & IM remote access',
      enabledModules: NOV_MODULE_IDS,
      modules: buildPresetModulesMap(NOV_MODULE_IDS),
      toolCount: 47,
      privacy: 'opt-in-network',
    }),
  ]);

  const NOV_PRESETS_MAP = Object.freeze(
    NOV_PRESETS_META.reduce((acc, item) => {
      acc[item.id] = item;
      return acc;
    }, Object.create(null))
  );

  function createDefaultNovModules() {
    const out = {};
    for (const m of NOV_MODULES_META) {
      out[m.id] = Boolean(m.defaultEnabled);
    }
    return out;
  }

  function detectNovPreset(modules) {
    const mods = modules && typeof modules === 'object' ? modules : {};
    for (const preset of NOV_PRESETS_META) {
      if (NOV_MODULE_IDS.every((id) => Boolean(mods[id]) === Boolean(preset.modules[id]))) {
        return preset.id;
      }
    }
    return 'custom';
  }

  function countEnabledNovModules(modules) {
    const mods = modules && typeof modules === 'object' ? modules : {};
    let count = 0;
    for (const id of NOV_MODULE_IDS) {
      if (mods[id]) count += 1;
    }
    return count;
  }

  function countNovModelTools(modules) {
    const mods = modules && typeof modules === 'object' ? modules : {};
    let total = NOV_BASE_TOOL_COUNT;
    for (const m of NOV_MODULES_META) {
      if (mods[m.id]) total += m.toolCount;
    }
    return total;
  }

  function normalizeNovState(raw, fallbackConnected = false) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const installed = Boolean(src.installed);
    const rawCfg = src.config && typeof src.config === 'object' ? src.config : {};
    const rawMods =
      rawCfg.modules && typeof rawCfg.modules === 'object'
        ? rawCfg.modules
        : src.modules && typeof src.modules === 'object'
          ? src.modules
          : {};
    const baseMods = createDefaultNovModules();
    const modules = {};
    for (const id of NOV_MODULE_IDS) {
      modules[id] = typeof rawMods[id] === 'boolean' ? rawMods[id] : baseMods[id];
    }
    const preset =
      typeof rawCfg.preset === 'string' && (NOV_PRESETS_MAP[rawCfg.preset] || rawCfg.preset === 'custom')
        ? rawCfg.preset
        : typeof src.preset === 'string' && (NOV_PRESETS_MAP[src.preset] || src.preset === 'custom')
          ? src.preset
          : detectNovPreset(modules);
    const locale = typeof rawCfg.locale === 'string' && rawCfg.locale ? rawCfg.locale : 'auto';
    const enabledCount = installed ? countEnabledNovModules(modules) : 0;
    const rawToolCount =
      src.toolCount !== undefined && src.toolCount !== null ? src.toolCount : src.enabledToolsCount;
    const toolCount =
      installed
        ? Number.isFinite(Number(rawToolCount)) && Number(rawToolCount) >= NOV_BASE_TOOL_COUNT
          ? Math.round(Number(rawToolCount))
          : countNovModelTools(modules)
        : 0;
    const bridgeConnected =
      typeof src.bridgeConnected === 'boolean' ? src.bridgeConnected : Boolean(fallbackConnected);

    return {
      installed,
      version: typeof src.version === 'string' ? src.version : '',
      dataDir: typeof src.dataDir === 'string' ? src.dataDir : '',
      bridgeConnected,
      enabledCount,
      toolCount,
      updatedAt: typeof rawCfg.updatedAt === 'string' ? rawCfg.updatedAt : typeof src.updatedAt === 'string' ? src.updatedAt : '',
      config: {
        schemaVersion: 1,
        preset,
        modules,
        locale,
        defaultTab: typeof rawCfg.defaultTab === 'string' ? rawCfg.defaultTab : 'review',
      },
    };
  }

  function computeSynergyEffects(sagConfig, novState, options = {}) {
    const sagMods = sagConfig && typeof sagConfig === 'object' && sagConfig.modules && typeof sagConfig.modules === 'object'
      ? sagConfig.modules
      : {};
    const nov = normalizeNovState(novState, Boolean(options.bridgeConnected));
    const novMods = nov.config.modules;
    const bridgeConnected =
      typeof options.bridgeConnected === 'boolean' ? options.bridgeConnected : Boolean(nov.bridgeConnected);

    const effects = [];

    if (!nov.installed) {
      return effects;
    }

    // 1) dual-shield: safeAutoAccept x agy-NOV guard (+ optional verify gate awareness)
    if (Boolean(sagMods.safeAutoAccept)) {
      if (Boolean(novMods.guard)) {
        const verifyActive = Boolean(novMods.verify);
        effects.push({
          id: 'dual-shield',
          status: 'active',
          tone: 'ok',
          verifyActive,
          titleZh: verifyActive ? '三层安全校验护盾已激活' : '双层安全护盾已激活',
          titleEn: verifyActive ? 'Triple-Layer Safety & Verify Shield Active' : 'Dual-Layer Safety Shield Active',
          descZh: verifyActive
            ? '🛡 安全护盾已激活：自动审批拦截规则 + agy-NOV 改前备份 + 校验门'
            : '🛡 双层安全护盾已激活：自动审批拦截规则 + agy-NOV 改前备份',
          descEn: verifyActive
            ? '🛡 Safety shield active: frontend hard-deny + agy-NOV pre-edit snapshots + Verify Gate'
            : '🛡 Dual-layer shield active: frontend hard-deny blacklist + agy-NOV backend pre-edit snapshots',
          quickAction: null,
        });
      } else {
        effects.push({
          id: 'dual-shield',
          status: 'recommend',
          tone: 'warn',
          verifyActive: Boolean(novMods.verify),
          titleZh: '建议开启 agy-NOV 后端快照护盾',
          titleEn: 'Recommend Enabling agy-NOV Guard',
          descZh: '🛡 已开启自动审批，建议一键开启 agy-NOV 安全护盾补齐密钥拦截与改前快照防线',
          descEn: '🛡 Auto-Accept is active. Enable agy-NOV guard for backend secret firewall & pre-edit snapshots',
          quickAction: {
            type: 'enable-nov-module',
            moduleId: 'guard',
            labelZh: '开启安全护盾',
            labelEn: 'Enable agy-NOV guard',
          },
        });
      }
    }

    // 2) context-memory: compactGuard x agy-NOV mem & xray
    if (Boolean(sagMods.compactGuard)) {
      if (Boolean(novMods.mem) && Boolean(novMods.xray)) {
        effects.push({
          id: 'context-memory',
          status: 'active',
          tone: 'ok',
          titleZh: '防爆 × 记忆 × 透视全链路协同',
          titleEn: 'Compact × Memory × X-Ray Full Synergy',
          descZh: '🧠 自动压缩 + 长期记忆 + 用量透视已全链路协同',
          descEn: '🧠 Auto-compact + code-anchored memory + Context X-Ray synced end to end',
          quickAction: null,
        });
      } else if (!novMods.mem) {
        effects.push({
          id: 'context-memory',
          status: 'tip',
          tone: 'info',
          titleZh: '压缩前自动沉淀跨会话记忆',
          titleEn: 'Anchor Decisions Before Compaction',
          descZh: '🧠 建议开启 agy-NOV 长期记忆，压缩前自动沉淀关键决策并锚定代码状态',
          descEn: '🧠 Enable agy-NOV mem to preserve architectural decisions anchored to code hashes before compacting',
          quickAction: {
            type: 'enable-nov-module',
            moduleId: 'mem',
            labelZh: '开启长期记忆',
            labelEn: 'Enable agy-NOV mem',
          },
        });
      } else if (!novMods.xray) {
        effects.push({
          id: 'context-memory',
          status: 'tip',
          tone: 'info',
          titleZh: '补齐用量与缓存透视',
          titleEn: 'Add X-Ray Token & Cache Analytics',
          descZh: '🧠 建议开启 agy-NOV 用量透视，配合自动压缩查看缓存命中与高耗工具',
          descEn: '🧠 Enable agy-NOV xray alongside Compact Guard to inspect cache hits and token-heavy tools',
          quickAction: {
            type: 'enable-nov-module',
            moduleId: 'xray',
            labelZh: '开启用量透视',
            labelEn: 'Enable agy-NOV xray',
          },
        });
      }
    }

    // 3) radar-dedup: sessionRadar x agy-NOV radar
    if (Boolean(sagMods.sessionRadar) && Boolean(novMods.radar)) {
      effects.push({
        id: 'radar-dedup',
        status: 'warn',
        tone: 'warn',
        titleZh: '检测到双侧提醒同时开启',
        titleEn: 'Duplicate Session Alerts Detected',
        descZh: '🔔 检测到 agy-Sag 侧栏聚光与 agy-NOV 多会话雷达同时开启，建议一键关闭重复的侧栏通知保持清爽',
        descEn: '🔔 Both agy-Sag Session Radar and agy-NOV Radar are ON. Disable the duplicate sidebar alert to stay uncluttered',
        quickAction: {
          type: 'disable-sag-module',
          moduleId: 'sessionRadar',
          labelZh: '关闭重复提醒',
          labelEn: 'Disable Duplicate Radar',
        },
      });
    }

    // 4) verify-watchdog: sessionWatchdog x agy-NOV verify (only when both enabled)
    if (Boolean(sagMods.sessionWatchdog) && Boolean(novMods.verify)) {
      effects.push({
        id: 'verify-watchdog',
        status: 'active',
        tone: 'ok',
        titleZh: '卡顿监测 × 完成校验闭环',
        titleEn: 'Watchdog × Verify Gate Closed-Loop',
        descZh: '✅ 会话卡顿监测 + agy-NOV 完成校验门已形成交付闭环',
        descEn: '✅ Session Watchdog + agy-NOV Stop Verify Gate active for end-to-end delivery checks',
        quickAction: null,
      });
    }

    // 5) spec-queue: promptQueue x agy-NOV spec (only when both enabled)
    if (Boolean(sagMods.promptQueue) && Boolean(novMods.spec)) {
      effects.push({
        id: 'spec-queue',
        status: 'active',
        tone: 'ok',
        titleZh: '提示词排队 × 任务规划协同',
        titleEn: 'Prompt Queue × Spec Flow Synced',
        descZh: '📐 运行中提示词排队与 agy-NOV 规划写锁门禁已协同',
        descEn: '📐 Prompt Queue + agy-NOV Spec Flow write-lock DAG active together',
        quickAction: null,
      });
    }

    // 6) dual-star-hub: unified companion hub
    if (bridgeConnected) {
      const enabledModules = NOV_MODULE_IDS.filter((id) => Boolean(novMods[id]));
      const enabledCount = enabledModules.length;
      const totalModules = NOV_MODULE_IDS.length;
      const toolCount = countNovModelTools(novMods);
      const verLabel = nov.version ? ` v${nov.version}` : '';
      effects.push({
        id: 'dual-star-hub',
        status: 'connected',
        tone: 'accent',
        enabledCount,
        totalModules,
        enabledModules,
        toolCount,
        titleZh: 'agy-NOV 已连接',
        titleEn: 'agy-NOV Connected',
        descZh: `✦ agy-NOV${verLabel} 已就绪，可直接在当前面板联动管理`,
        descEn: `✦ agy-NOV${verLabel} connected and ready for synced management`,
        quickAction: null,
      });
    }

    return effects;
  }

  function parseIncomingMessage(raw) {
    if (!raw) return null;
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
    return typeof raw === 'object' ? raw : null;
  }

  function extractStateFromPayload(msg) {
    if (!msg || typeof msg !== 'object') return null;
    if (msg.state && typeof msg.state === 'object') return msg.state;
    if (msg.result && typeof msg.result === 'object') {
      if (msg.result.state && typeof msg.result.state === 'object') return msg.result.state;
      if (typeof msg.result.installed === 'boolean' || msg.result.config) return msg.result;
    }
    if (msg.data && typeof msg.data === 'object') {
      if (msg.data.state && typeof msg.data.state === 'object') return msg.data.state;
      if (typeof msg.data.installed === 'boolean' || msg.data.config) return msg.data;
    }
    if (msg.payload && typeof msg.payload === 'object') {
      if (msg.payload.state && typeof msg.payload.state === 'object') return msg.payload.state;
      if (typeof msg.payload.installed === 'boolean' || msg.payload.config) return msg.payload;
    }
    if (typeof msg.installed === 'boolean' || msg.config) return msg;
    return null;
  }

  function createNovSynergyController(options = {}) {
    const win = options.win || globalRoot;
    const timeoutMs = Math.max(10, Number(options.requestTimeoutMs) || DEFAULT_TIMEOUT_MS);
    const setTimer = typeof options.setTimer === 'function' ? options.setTimer : (fn, ms) => setTimeout(fn, ms);
    const clearTimer = typeof options.clearTimer === 'function' ? options.clearTimer : (t) => clearTimeout(t);
    const novTransport = options.novTransport || null;

    let destroyed = false;
    let reqSeq = 0;
    let latestStateSeq = 0;
    let bridgeConnected = false;
    let lastError = null;
    let lastConflict = null;
    let lastUpdatedAt = 0;
    let currentState = normalizeNovState(options.initialState || null, false);
    const normSetupState = (v) => (v === 'off' || v === 'needs_setup' || v === 'ready' ? v : null);
    const chCount = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : Array.isArray(v) ? v.length : 0);
    const posInt = (v) => Math.max(0, Number(v) || 0);
    const optInt = (v) => (v !== null && v !== undefined && Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : null);
    const optStr = (v) => (typeof v === 'string' ? v : null);
    const normalizeNovFeed = (raw) => {
      const f = raw && typeof raw === 'object' ? raw : {};
      const setupStates = {};
      if (f.setupStates && typeof f.setupStates === 'object') {
        for (const id of NOV_MODULE_IDS) {
          const st = normSetupState(f.setupStates[id]);
          if (st) setupStates[id] = st;
        }
      }
      const totalMem = posInt(f.mem?.totalMemories ?? f.mem?.totalCount);
      for (const [k, src] of [['spec', f.spec], ['remote', f.remote], ['turbo', f.turbo]]) {
        const st = normSetupState(src?.setupState);
        if (st && !setupStates[k]) setupStates[k] = st;
      }
      const lb = f.guard?.latestBlocked;
      return {
        configUpdatedAt: optStr(f.configUpdatedAt),
        setupStates,
        guard: {
          blockedCount: posInt(f.guard?.blockedCount),
          askCount: posInt(f.guard?.askCount),
          forceAskCount: posInt(f.guard?.forceAskCount),
          permissionMode: optStr(f.guard?.permissionMode),
          snapshotCount: posInt(f.guard?.snapshotCount),
          latestSnapshotId: optStr(f.guard?.latestSnapshotId),
          latestBlocked: lb && typeof lb === 'object'
            ? { ts: String(lb.ts || ''), tool: String(lb.tool || ''), decision: String(lb.decision || 'deny'), reason: String(lb.reason || '') }
            : null,
        },
        radar: {
          awaitingCount: posInt(f.radar?.awaitingCount),
          runningCount: posInt(f.radar?.runningCount),
          observedSessionCount: optInt(f.radar?.observedSessionCount),
          headline: String(f.radar?.headline || ''),
        },
        mem: { totalCount: totalMem, totalMemories: totalMem, driftedCount: posInt(f.mem?.driftedCount) },
        spec: {
          available: typeof f.spec?.available === 'boolean' ? f.spec.available : undefined,
          setupState: normSetupState(f.spec?.setupState),
          specsCount: posInt(f.spec?.specsCount),
          writeLockActive: Boolean(f.spec?.writeLockActive),
          activeSpecId: optStr(f.spec?.activeSpecId),
          activeSpecTitle: String(f.spec?.activeSpecTitle || ''),
        },
        verify: {
          enforceOnStop: Boolean(f.verify?.enforceOnStop),
          enabledCommandsCount: optInt(f.verify?.enabledCommandsCount),
          lastStatus: optStr(f.verify?.lastStatus),
          dirtyFilesCount: posInt(f.verify?.dirtyFilesCount),
        },
        turbo: { enabled: Boolean(f.turbo?.enabled), autoRtk: Boolean(f.turbo?.autoRtk), setupState: normSetupState(f.turbo?.setupState) },
        remote: {
          enabled: Boolean(f.remote?.enabled),
          running: Boolean(f.remote?.running),
          bindMode: optStr(f.remote?.bindMode),
          configuredChannels: chCount(f.remote?.configuredChannels),
          enabledChannels: chCount(f.remote?.enabledChannels),
          setupState: normSetupState(f.remote?.setupState),
        },
        xray: f.xray && typeof f.xray === 'object' ? { ...f.xray } : null,
        healthSweep: f.healthSweep && typeof f.healthSweep === 'object' ? { ...f.healthSweep } : null,
        alerts: Array.isArray(f.alerts) ? f.alerts.filter((a) => typeof a === 'string' && a.trim()).slice(0, 4) : [],
      };
    };
    let currentFeed = normalizeNovFeed(options.initialFeed || null);
    const mergeIncomingFeed = (feedObj) => {
      const normalized = normalizeNovFeed(feedObj);
      const specUnavailable = feedObj?.spec?.available === false;
      if (specUnavailable && currentFeed?.spec?.writeLockActive) {
        return {
          ...normalized,
          spec: { ...currentFeed.spec, available: false },
          stale: true,
        };
      }
      return { ...normalized, stale: false };
    };
    let statePushGen = 0;
    let feedPushGen = 0;
    let feedSeq = 0;
    let latestStateRev = -1;
    let latestFeedRev = -1;
    let localeRpcInFlight = false;
    let queuedLocaleReq = null;
    const pending = new Map(); // reqId -> { resolve, timer, type }
    const subscribers = new Set();
    let unsubscribeTransport = null;

    if (typeof options.onStateChange === 'function') {
      subscribers.add(options.onStateChange);
    }

    function hasHostBridge() {
      return Boolean(win && typeof win[HOST_BRIDGE_GLOBAL] === 'function');
    }

    function hasTransport() {
      return Boolean(
        novTransport &&
          (typeof novTransport === 'function' ||
            typeof novTransport.request === 'function' ||
            typeof novTransport.send === 'function')
      );
    }

    function isBridgeAvailable() {
      return !destroyed && (hasTransport() || hasHostBridge());
    }

    function notifyStateChange(meta = null) {
      const snapshot = getState();
      for (const cb of subscribers) {
        try {
          cb(snapshot, meta);
        } catch {}
      }
    }

    function readVersionNum(obj) {
      if (!obj || typeof obj !== 'object') return -1;
      const v = Number(obj.version ?? obj.rev ?? obj.seq ?? obj.epoch);
      return Number.isFinite(v) && v >= 0 ? v : -1;
    }

    function clearQueuedLocale(reason = 'Cancelled') {
      if (!queuedLocaleReq) return false;
      const leftover = queuedLocaleReq;
      queuedLocaleReq = null;
      for (const r of leftover.resolvers) {
        try {
          r.resolve({ ok: false, cancelled: true, error: reason, state: getState() });
        } catch {}
      }
      return true;
    }

    function markBridgeDisconnected(errMsg = null) {
      const wasConnected = bridgeConnected;
      statePushGen += 1;
      feedPushGen += 1;
      feedSeq += 1;
      bridgeConnected = false;
      clearQueuedLocale('Bridge disconnected');
      currentState = { ...currentState, bridgeConnected: false };
      if (currentFeed && !currentFeed.stale) {
        // Keep last-confirmed spec writeLockActive intact across disconnects so queued prompts never leak during blips
        currentFeed = { ...currentFeed, stale: true };
      }
      if (errMsg) lastError = String(errMsg);
      if (wasConnected) notifyStateChange();
    }

    function applyIncomingState(rawState, markConnected = true, seq = reqSeq, ver = -1, meta = null) {
      if (destroyed || !rawState || typeof rawState !== 'object') return currentState;
      if (seq < latestStateSeq) return currentState;
      if (ver >= 0 && ver < latestStateRev) return currentState;
      latestStateSeq = Math.max(latestStateSeq, seq);
      if (ver >= 0) latestStateRev = Math.max(latestStateRev, ver);
      if (markConnected) bridgeConnected = true;
      currentState = normalizeNovState(rawState, bridgeConnected);
      lastError = null;
      lastConflict = null;
      lastUpdatedAt = typeof options.now === 'function' ? options.now() : Date.now();
      notifyStateChange(meta);
      return currentState;
    }

    function handleResponse(rawMsg) {
      if (destroyed) return false;
      const msg = parseIncomingMessage(rawMsg);
      if (!msg || !msg.reqId) return false;
      const entry = pending.get(String(msg.reqId));
      if (!entry) return false;
      pending.delete(String(msg.reqId));
      try {
        clearTimer(entry.timer);
      } catch {}

      const ok = msg.ok !== false && !msg.error;
      const isConflict = Boolean(msg.conflict || /changed concurrently|conflict/i.test(String(msg.error || '')));
      const isLockBusy = Boolean(msg.lockBusy || /in progress|lock/i.test(String(msg.error || '')));
      const isSupersededByPush = entry.sentStateGen !== undefined && entry.sentStateGen !== statePushGen;
      const isStaleSeq = (entry.reqSeq || 0) < latestStateSeq;
      if (!entry.skipStateApply) {
        const stateObj = extractStateFromPayload(msg);
        const msgVer = Math.max(readVersionNum(msg), readVersionNum(stateObj));
        if (ok && stateObj) {
          if (!isSupersededByPush && !isStaleSeq && (msgVer < 0 || msgVer >= latestStateRev)) {
            applyIncomingState(stateObj, true, entry.reqSeq || 0, msgVer);
          }
        } else if (ok && !isSupersededByPush && !isStaleSeq) {
          latestStateSeq = Math.max(latestStateSeq, entry.reqSeq || 0);
          bridgeConnected = true;
          lastConflict = null;
          currentState = { ...currentState, bridgeConnected: true };
        } else if (!ok && !isSupersededByPush && !isStaleSeq) {
          lastError = String(msg.error || 'Bridge request failed');
          if (isConflict || isLockBusy) {
            lastConflict = {
              message: lastError,
              lockBusy: isLockBusy,
              ts: typeof options.now === 'function' ? options.now() : Date.now(),
            };
            notifyStateChange({ conflict: true, lockBusy: isLockBusy });
          }
          if (/unavailable|offline|not\s+connected|closed/i.test(lastError)) markBridgeDisconnected(lastError);
        }
      }

      entry.resolve({
        ok,
        reqId: String(msg.reqId),
        conflict: !ok && (isConflict || isLockBusy),
        lockBusy: !ok && isLockBusy,
        error: ok ? null : String(msg.error || 'Bridge request failed'),
        state: getState(),
        raw: msg,
      });
      return true;
    }

    function handlePush(rawMsg) {
      if (destroyed) return false;
      const msg = parseIncomingMessage(rawMsg);
      if (!msg) return false;
      const ev = String(msg.event || msg.type || '');
      if (ev === 'nov:feed') {
        const feedUnavailable = msg.available === false || msg.data?.available === false;
        const feedObj = !feedUnavailable ? (msg.feed || msg.data?.feed || null) : null;
        if (feedUnavailable) {
          feedPushGen += 1;
          feedSeq += 1;
          if (currentFeed && !currentFeed.stale) {
            currentFeed = { ...currentFeed, stale: true };
            notifyStateChange();
          }
          return true;
        }
        if (feedObj && typeof feedObj === 'object') {
          const ver = Math.max(readVersionNum(msg), readVersionNum(feedObj));
          if (ver >= 0 && ver < latestFeedRev) return true;
          if (ver >= 0) latestFeedRev = ver;
          feedPushGen += 1;
          feedSeq += 1;
          currentFeed = mergeIncomingFeed(feedObj);
          notifyStateChange();
          return true;
        }
      }
      if (ev === 'nov:state' || ev === 'nov:state_changed') {
        const stateObj = extractStateFromPayload(msg);
        if (stateObj) {
          const ver = Math.max(readVersionNum(msg), readVersionNum(stateObj));
          if (ver >= 0 && ver < latestStateRev) return true;
          statePushGen += 1;
          const isInitialPush = Boolean(msg.initial || msg.data?.initial);
          if (isInitialPush) {
            feedPushGen += 1;
            feedSeq += 1;
          }
          applyIncomingState(stateObj, true, Math.max(latestStateSeq, reqSeq), ver, {
            initial: isInitialPush,
          });
          return true;
        }
      }
      if (ev === 'nov:disconnected' || ev === 'bridge:disconnected') {
        markBridgeDisconnected(msg.error || 'Bridge disconnected');
        return true;
      }
      if (typeof options.onPushEvent === 'function') {
        try {
          if (options.onPushEvent(ev, msg)) return true;
        } catch {}
      }
      return false;
    }

    const receiver = {
      onResponse: handleResponse,
      onPush: handlePush,
    };

    if (win) {
      try {
        win[RECEIVER_GLOBAL] = receiver;
      } catch {}
    }

    if (novTransport && typeof novTransport.subscribe === 'function') {
      try {
        unsubscribeTransport = novTransport.subscribe((pushMsg) => handlePush(pushMsg));
      } catch {}
    }

    function sendRequest(type, payload = {}, opts = {}) {
      if (destroyed) {
        return Promise.resolve({ ok: false, error: 'Controller destroyed', state: getState() });
      }
      if (!isBridgeAvailable()) {
        markBridgeDisconnected('Bridge unavailable');
        return Promise.resolve({ ok: false, error: 'Bridge unavailable', unavailable: true, state: getState() });
      }

      const seq = ++reqSeq;
      const sentStateGen = statePushGen;
      const reqId = `sag-nov-${seq}-${Math.random().toString(36).slice(2, 7)}`;
      const envelope = { reqId, type, payload };
      const skipStateApply = Boolean(opts && opts.rawOnly);
      const reqTimeoutMs = Math.max(10, Number(opts && opts.timeoutMs) || timeoutMs);

      // Mode A: Injected novTransport (offline workbench & unit tests)
      if (hasTransport()) {
        return new Promise((resolve) => {
          let settled = false;
          const finish = (res) => {
            if (settled) return;
            settled = true;
            pending.delete(reqId);
            try {
              clearTimer(timer);
            } catch {}
            resolve(res);
          };
          const timer = setTimer(() => {
            lastError = 'Bridge request timed out';
            finish({ ok: false, reqId, timedOut: true, error: 'Bridge request timed out', state: getState() });
          }, reqTimeoutMs);
          pending.set(reqId, { resolve, timer, type, skipStateApply, reqSeq: seq, sentStateGen });

          try {
            const callPromise =
              typeof novTransport === 'function'
                ? Promise.resolve(novTransport(envelope))
                : typeof novTransport.request === 'function'
                  ? Promise.resolve(novTransport.request(envelope))
                  : Promise.resolve(novTransport.send(envelope));

            callPromise.then(
              (resp) => {
                if (settled || destroyed) return;
                if (resp !== undefined && resp !== null) {
                  const msg = parseIncomingMessage(resp);
                  if (msg && !msg.reqId) msg.reqId = reqId;
                  if (msg) {
                    handleResponse(msg);
                    return;
                  }
                }
              },
              (err) => {
                if (settled || destroyed) return;
                lastError = err?.message || String(err);
                finish({ ok: false, reqId, error: lastError, state: getState() });
              }
            );
          } catch (err) {
            lastError = err?.message || String(err);
            finish({ ok: false, reqId, error: lastError, state: getState() });
          }
        });
      }

      // Mode B: Zero-Port CDP Runtime.addBinding (window.__agSagHostBridge)
      return new Promise((resolve) => {
        const timer = setTimer(() => {
          if (!pending.has(reqId)) return;
          pending.delete(reqId);
          lastError = 'Bridge request timed out';
          resolve({ ok: false, reqId, timedOut: true, error: 'Bridge request timed out', state: getState() });
        }, reqTimeoutMs);
        pending.set(reqId, { resolve, timer, type, skipStateApply, reqSeq: seq, sentStateGen });

        try {
          win[HOST_BRIDGE_GLOBAL](JSON.stringify(envelope));
        } catch (err) {
          if (pending.has(reqId)) {
            pending.delete(reqId);
            try {
              clearTimer(timer);
            } catch {}
          }
          lastError = err?.message || String(err);
          resolve({ ok: false, reqId, error: lastError, state: getState() });
        }
      });
    }

    function requestRaw(type, payload = {}, opts = {}) {
      return sendRequest(type, payload, { ...opts, rawOnly: true });
    }

    function refresh() {
      return sendRequest('nov:get_state', {});
    }

    function setModule(moduleId, enabled, opts = null) {
      const id = String(moduleId || '').trim();
      if (!NOV_MODULES_MAP[id]) {
        return Promise.resolve({ ok: false, error: `Unknown agy-NOV module: ${id}`, state: getState() });
      }
      const payload = { moduleId: id, enabled: Boolean(enabled) };
      if (typeof opts?.expectedUpdatedAt === 'string' && opts.expectedUpdatedAt.trim()) {
        payload.expectedUpdatedAt = opts.expectedUpdatedAt.trim();
      }
      return sendRequest('nov:set_module', payload);
    }

    function applyPreset(preset, opts = null) {
      const id = String(preset || '').trim().toLowerCase();
      if (!NOV_PRESETS_MAP[id]) {
        return Promise.resolve({ ok: false, error: `Unknown agy-NOV preset: ${id}`, state: getState() });
      }
      const payload = { preset: id };
      if (typeof opts?.expectedUpdatedAt === 'string' && opts.expectedUpdatedAt.trim()) {
        payload.expectedUpdatedAt = opts.expectedUpdatedAt.trim();
      }
      return sendRequest('nov:apply_preset', payload);
    }

    function dispatchSetLocale(loc) {
      localeRpcInFlight = true;
      return sendRequest('nov:set_locale', { locale: loc }).then((res) => {
        localeRpcInFlight = false;
        if (!destroyed && queuedLocaleReq) {
          const nextReq = queuedLocaleReq;
          queuedLocaleReq = null;
          dispatchSetLocale(nextReq.loc).then(
            (nextRes) => nextReq.resolvers.forEach((r) => r.resolve(nextRes)),
            (err) => nextReq.resolvers.forEach((r) => r.reject(err))
          );
        }
        return res;
      });
    }

    function setLocale(locale, opts = null) {
      const loc = String(locale || 'auto').trim();
      if (destroyed) {
        return Promise.resolve({ ok: false, error: 'Controller destroyed', state: getState() });
      }
      if (typeof opts?.expectedUpdatedAt === 'string' && opts.expectedUpdatedAt.trim()) {
        return sendRequest('nov:set_locale', { locale: loc, expectedUpdatedAt: opts.expectedUpdatedAt.trim() });
      }
      if (!localeRpcInFlight) {
        return dispatchSetLocale(loc);
      }
      if (!queuedLocaleReq) {
        queuedLocaleReq = { loc, resolvers: [] };
      } else {
        queuedLocaleReq.loc = loc;
      }
      return new Promise((resolve, reject) => {
        queuedLocaleReq.resolvers.push({ resolve, reject });
      });
    }

    function getState() {
      return {
        ...currentState,
        bridgeConnected,
        config: {
          ...currentState.config,
          modules: { ...currentState.config.modules },
        },
      };
    }

    function getSynergyEffects(sagConfigOverride) {
      const sagCfg =
        sagConfigOverride ||
        (typeof options.getSagConfig === 'function' ? options.getSagConfig() : null) ||
        {};
      return computeSynergyEffects(sagCfg, currentState, { bridgeConnected });
    }

    function onStateChange(fn) {
      if (typeof fn !== 'function') return () => {};
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    }

    function getDebugState() {
      return {
        destroyed,
        bridgeAvailable: isBridgeAvailable(),
        bridgeConnected,
        transportMode: hasTransport() ? 'injected' : hasHostBridge() ? 'cdp-binding' : 'none',
        installed: currentState.installed,
        version: currentState.version,
        preset: currentState.config.preset,
        enabledCount: currentState.enabledCount,
        toolCount: currentState.toolCount,
        pendingCount: pending.size,
        lastError,
        lastUpdatedAt,
      };
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      localeRpcInFlight = false;
      clearQueuedLocale('Controller destroyed');
      for (const [reqId, entry] of pending.entries()) {
        try {
          clearTimer(entry.timer);
        } catch {}
        try {
          entry.resolve({ ok: false, reqId, error: 'Controller destroyed', state: getState() });
        } catch {}
      }
      pending.clear();
      subscribers.clear();
      if (typeof unsubscribeTransport === 'function') {
        try {
          unsubscribeTransport();
        } catch {}
        unsubscribeTransport = null;
      }
      if (win && win[RECEIVER_GLOBAL] === receiver) {
        try {
          delete win[RECEIVER_GLOBAL];
        } catch {}
      }
    }

    if (options.autoRefresh !== false && isBridgeAvailable()) {
      void refresh();
    }

    async function fetchFeed() {
      if (destroyed || !isBridgeAvailable()) {
        if (currentFeed && !currentFeed.stale) {
          currentFeed = { ...currentFeed, stale: true };
          notifyStateChange();
        }
        return { ok: false, feed: getFeed(), error: 'Bridge unavailable' };
      }
      const startPushGen = feedPushGen;
      const myFeedSeq = ++feedSeq;
      const isStaleAttempt = (ver = -1) =>
        feedPushGen !== startPushGen || myFeedSeq < feedSeq || (ver >= 0 && ver < latestFeedRev);
      const markStaleOnFailure = (ver = -1) => {
        if (!isStaleAttempt(ver) && currentFeed && !currentFeed.stale) {
          currentFeed = { ...currentFeed, stale: true };
          notifyStateChange();
        }
      };
      try {
        const res = await requestRaw('sag:nov_feed', {});
        const resData = res?.raw?.data || res?.data || res?.raw || null;
        const explicitUnavailable = Boolean(resData && resData.available === false);
        const feedObj = !explicitUnavailable
          ? (res?.raw?.data?.feed || res?.data?.feed || res?.raw?.feed || null)
          : null;
        const ver = Math.max(readVersionNum(res?.raw), readVersionNum(resData), readVersionNum(feedObj));
        if (res?.ok && !explicitUnavailable && feedObj && typeof feedObj === 'object') {
          if (!isStaleAttempt(ver)) {
            if (ver >= 0) latestFeedRev = ver;
            currentFeed = mergeIncomingFeed(feedObj);
            notifyStateChange();
          }
          return { ok: true, feed: getFeed(), error: null };
        }
        markStaleOnFailure(ver);
        return {
          ok: false,
          feed: getFeed(),
          error: explicitUnavailable ? 'agy-NOV feed unavailable' : (res?.error || 'Invalid agy-NOV feed response'),
        };
      } catch (err) {
        markStaleOnFailure(-1);
        return { ok: false, feed: getFeed(), error: err?.message || String(err) };
      }
    }

    function getFeed() {
      return {
        configUpdatedAt: currentFeed.configUpdatedAt || null,
        setupStates: { ...(currentFeed.setupStates || {}) },
        guard: {
          ...currentFeed.guard,
          latestBlocked: currentFeed.guard.latestBlocked ? { ...currentFeed.guard.latestBlocked } : null,
        },
        radar: { ...currentFeed.radar },
        mem: { ...currentFeed.mem },
        spec: { ...currentFeed.spec },
        verify: { ...currentFeed.verify },
        turbo: { ...(currentFeed.turbo || { enabled: false, autoRtk: false, setupState: null }) },
        remote: {
          ...(currentFeed.remote || { enabled: false, running: false, bindMode: null, setupState: null }),
          configuredChannels: chCount(currentFeed.remote?.configuredChannels),
          enabledChannels: chCount(currentFeed.remote?.enabledChannels),
        },
        xray: currentFeed.xray ? { ...currentFeed.xray } : null,
        healthSweep: currentFeed.healthSweep ? { ...currentFeed.healthSweep } : null,
        alerts: [...(currentFeed.alerts || [])],
        stale: Boolean(currentFeed.stale),
      };
    }

    function getConfigSyncStatus() {
      const stateTs = Date.parse(String(currentState?.updatedAt || ''));
      const feedTs = Date.parse(String(currentFeed?.configUpdatedAt || ''));
      const stale = Boolean(
        !destroyed &&
          bridgeConnected &&
          currentState?.installed &&
          Number.isFinite(stateTs) &&
          Number.isFinite(feedTs) &&
          feedTs - stateTs > 1500
      );
      return {
        stale,
        stateUpdatedAt: currentState?.updatedAt || null,
        feedUpdatedAt: currentFeed?.configUpdatedAt || null,
        conflict: lastConflict ? { ...lastConflict } : null,
      };
    }

    return {
      refresh,
      fetchFeed,
      setModule,
      applyPreset,
      setLocale,
      clearQueuedLocale,
      requestRaw,
      getState,
      getFeed,
      getConfigSyncStatus,
      getSynergyEffects,
      isBridgeAvailable,
      isConnected: () => Boolean(!destroyed && bridgeConnected && currentState.installed),
      onStateChange,
      getDebugState,
      destroy,
    };
  }

  return {
    HOST_BRIDGE_GLOBAL,
    RECEIVER_GLOBAL,
    NOV_INSTALL_CMD,
    NOV_BASE_TOOL_COUNT,
    NOV_MODULE_IDS,
    NOV_MODULE_CATEGORY_IDS,
    NOV_MODULE_CATEGORIES,
    NOV_MODULES_META,
    NOV_MODULES_MAP,
    NOV_PRESETS_META,
    NOV_PRESETS_MAP,
    detectNovPreset,
    countEnabledNovModules,
    countNovModelTools,
    normalizeNovState,
    computeSynergyEffects,
    createNovSynergyController,
  };
});
