/**
 * Offline interactive Antigravity simulator HTML template & browser script generator.
 */
import { registerWorkbenchScenarios } from '../scenarios/combo-scenarios.mjs';

export function buildHtmlPage({ bundleMode = false } = {}) {
  const coreScriptTag = bundleMode
    ? '<script src="/bundle-inject.js"></script>'
    : '<script src="/workbench-core.js"></script>';

  return `<!doctype html>
<html lang="zh-CN" data-ag-cs-lang="zh-CN" data-color-scheme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>agy-Sag · All-in-One Offline Workbench</title>
  <style>
    :root{
      --background:#0b0d13; --card:#131722; --popover:#171c2a; --foreground:#eef1f7; --muted-foreground:#94a3b8;
      --primary:#2563eb; --primary-foreground:#ffffff; --secondary:rgba(148,163,184,.14);
      --border:rgba(148,163,184,.24); --warning:#f59e0b; --error:#ef4444; --success:#34d399;
    }
    html[data-theme="crystal"]{
      --background:#f3f6fb; --card:#ffffff; --popover:#ffffff; --foreground:#0f172a; --muted-foreground:#475569;
      --primary:#2563eb; --primary-foreground:#ffffff; --secondary:rgba(15,23,42,.06);
      --border:rgba(15,23,42,.12); --warning:#d97706; --error:#dc2626; --success:#059669;
    }
    html[data-theme="alabaster"]{
      --background:#f5f2eb; --card:#faf8f3; --popover:#fdfbf6; --foreground:#1c1917; --muted-foreground:#57534e;
      --primary:#b45309; --primary-foreground:#ffffff; --secondary:rgba(68,52,32,.07);
      --border:rgba(68,52,32,.14); --warning:#d97706; --error:#dc2626; --success:#059669;
    }
    html[data-theme="warm"]{
      --background:#110f0d; --card:#1b1714; --popover:#221d19; --foreground:#f2ede4; --muted-foreground:#a89f91;
      --primary:#f59e0b; --primary-foreground:#110f0d; --secondary:rgba(242,237,228,.08);
      --border:rgba(242,237,228,.16); --warning:#f59e0b; --error:#f87171; --success:#34d399;
    }
    *{box-sizing:border-box}
    body{margin:0;background:var(--background);color:var(--foreground);font:13px/1.55 Inter,system-ui,-apple-system,sans-serif;display:grid;grid-template-columns:255px 330px minmax(0,1fr);min-height:100vh;overflow-x:hidden;}
    .sidebar-sim,aside.controls,main,.ctl-group{min-width:0;max-width:100%;}
    @media (max-width:980px){body{grid-template-columns:minmax(0,1fr);} .sidebar-sim,aside.controls{max-height:none;border-right:0;border-bottom:1px solid var(--border);} main{padding:12px;}}
    .sim-split-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:6px 10px;border:1px solid var(--border);border-radius:10px;background:var(--card);font-size:11.5px;color:var(--muted-foreground);}
    .sim-dlg-nav{display:flex;gap:6px;align-items:center;margin-bottom:6px;}
    .sim-dlg-active-tab{padding:4px 10px;border-radius:7px;border:1px solid rgba(148,163,184,.32);background:#ffffff;font:600 12px/1.3 inherit;cursor:pointer;}
    [data-testid="thinking-panel"]{margin:6px 0;padding:8px 10px;border-radius:9px;border:1px dashed var(--border);background:color-mix(in srgb,var(--background) 60%,transparent);font-size:12px;}
    [data-testid="thinking-collapsible-trigger"]{appearance:none;border:0;background:transparent;color:var(--muted-foreground);font:600 11.5px/1.3 inherit;cursor:pointer;padding:0;margin-bottom:4px;}
    .sidebar-sim{border-right:1px solid var(--border);padding:12px;background:color-mix(in srgb,var(--card) 94%,var(--background));display:flex;flex-direction:column;gap:8px;}
    .sim-hint{font-size:11px;line-height:1.45;color:var(--muted-foreground);margin:0 0 2px 0;}
    .conv-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--card);font-size:12px;cursor:pointer;transition:border-color 120ms ease,background 120ms ease;}
    .conv-row:hover{border-color:color-mix(in srgb,var(--primary) 45%,var(--border));}
    .conv-row[data-active="1"]{border-color:color-mix(in srgb,var(--primary) 75%,transparent);background:color-mix(in srgb,var(--primary) 12%,var(--card));font-weight:600;}
    .conv-row[hidden]{display:none!important;}
    .badge{font-size:10px;padding:1px 6px;border-radius:999px;border:1px solid var(--border);color:var(--muted-foreground);flex:0 0 auto;}
    .badge.run{color:#93c5fd;border-color:rgba(147,197,253,.45);}
    html[data-color-scheme="light"]:not([data-ag-sag-theme-scheme="dark"]) .badge.run,
    html[data-ag-sag-theme-scheme="light"] .badge.run,
    html[data-theme="crystal"]:not([data-ag-sag-theme-scheme="dark"]) .badge.run,
    html[data-theme="alabaster"]:not([data-ag-sag-theme-scheme="dark"]) .badge.run{color:#1e40af;border-color:rgba(30,64,175,.48);}
    .badge.await{color:var(--warning);border-color:color-mix(in srgb,var(--warning) 55%,transparent);}
    .badge.ok{color:var(--success);border-color:color-mix(in srgb,var(--success) 55%,transparent);}
    .badge.err{color:var(--error);border-color:color-mix(in srgb,var(--error) 55%,transparent);}
    aside.controls{border-right:1px solid var(--border);padding:14px;background:var(--card);display:flex;flex-direction:column;gap:10px;overflow-y:auto;max-height:100vh;}
    .ctl-group{border:1px solid var(--border);border-radius:10px;padding:9px 10px;background:color-mix(in srgb,var(--background) 55%,var(--card));display:flex;flex-direction:column;gap:7px;}
    .ctl-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center;}
    main{padding:18px 22px;display:flex;flex-direction:column;max-width:920px;width:100%;margin:0 auto;gap:12px;}
    pre{max-width:100%;overflow-x:auto;}
    .chat-header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:8px;border-bottom:1px solid var(--border);font-size:12.5px;font-weight:600;}
    .host-ui-zone{border:1px solid var(--border);border-radius:12px;padding:12px 14px;background:var(--card);display:flex;flex-direction:column;gap:9px;}
    .host-ui-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--muted-foreground);}
    .host-nav-row{display:flex;flex-wrap:wrap;gap:6px;}
    .host-pill{padding:4px 9px;border-radius:8px;border:1px solid var(--border);background:var(--secondary);font-size:12px;font-weight:500;max-width:100%;overflow-wrap:anywhere;word-break:break-word;}
    .host-meta-row{display:flex;flex-wrap:wrap;gap:10px;font-size:12px;color:var(--muted-foreground);overflow-wrap:anywhere;}
    .host-immunity-row{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding-top:6px;border-top:1px dashed var(--border);font-size:12px;}
    .slash-cmd{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;padding:2px 6px;border-radius:6px;background:color-mix(in srgb,var(--primary) 16%,transparent);color:var(--primary);font-weight:600;}
    .host-immunity-row code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;padding:2px 6px;border-radius:6px;background:var(--background);border:1px solid var(--border);}
    .approval-stage{display:flex;flex-direction:column;gap:8px;}
    .approval-stage:empty{display:none;}
    .approval-card{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:10px;border:1px solid color-mix(in srgb,var(--warning) 55%,var(--border));background:color-mix(in srgb,var(--warning) 10%,var(--card));font-size:12px;}
    .approval-card[data-demo-result="accepted"]{border-color:color-mix(in srgb,var(--success) 65%,var(--border));background:color-mix(in srgb,var(--success) 10%,var(--card));}
    .approval-card[data-demo-result="denied"]{border-color:color-mix(in srgb,var(--error) 65%,var(--border));background:color-mix(in srgb,var(--error) 10%,var(--card));}
    .quota-alert-banner{padding:9px 12px;border-radius:10px;border:1px solid color-mix(in srgb,var(--error) 60%,var(--border));background:color-mix(in srgb,var(--error) 12%,var(--card));color:var(--foreground);font-size:12px;display:flex;align-items:center;justify-content:space-between;gap:8px;}
    .quota-alert-banner[hidden]{display:none!important;}
    h1{font-size:15px;margin:0}
    h2{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted-foreground);margin:0}
    label{display:flex;flex-direction:column;gap:4px;font-size:12px;}
    input[type="range"]{width:100%}
    select,button.ctl{padding:5px 8px;border-radius:8px;border:1px solid var(--border);background:var(--secondary);color:var(--foreground);font:inherit;font-size:12px;cursor:pointer;}
    button.ctl.active{background:var(--primary);border-color:var(--primary);color:var(--primary-foreground);font-weight:600;}
    button.ctl.approve{background:var(--primary);border-color:var(--primary);color:var(--primary-foreground);font-weight:600;font-size:11.5px;padding:4px 10px;}
    button.ctl:disabled{opacity:.42;filter:grayscale(.45);cursor:default;box-shadow:none;}
    button.ctl.danger{border-color:color-mix(in srgb,var(--error) 55%,var(--border));color:var(--error);}
    .hud-box{padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--background);font-size:11.5px;color:var(--muted-foreground);font-variant-numeric:tabular-nums;}
    .chat{flex:1;display:flex;flex-direction:column;gap:12px;border:1px solid var(--border);border-radius:14px;padding:16px;background:var(--card);max-height:460px;overflow-y:auto;}
    .bubble-u{align-self:flex-end;display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:6px;background:color-mix(in srgb,var(--primary) 16%,transparent);border:1px solid color-mix(in srgb,var(--primary) 34%,transparent);padding:10px 13px;border-radius:12px;max-width:min(88%,100%);min-width:0;box-sizing:border-box;}
    .bubble-u > span{min-width:0;flex:1 1 150px;overflow-wrap:anywhere;word-break:break-word;}
    .bubble-a{align-self:flex-start;background:var(--secondary);border:1px solid var(--border);padding:10px 13px;border-radius:12px;max-width:88%;}
    .composer-wrap{margin-top:auto;}
    [data-testid="agent-input-box"]{border:1px solid var(--border);border-radius:14px;padding:10px 12px;background:var(--card);display:flex;flex-direction:column;gap:8px;}
    .rich-caret-box{position:relative;border:1px dashed var(--border);border-radius:8px;padding:6px 8px;background:color-mix(in srgb,var(--background) 55%,transparent);}
    .rich-caret-ed{min-height:24px;outline:none;font-size:12.5px;line-height:1.45;color:var(--foreground);}
    .sim-signal-strip{display:flex;flex-direction:column;gap:6px;}
    .sim-signal-strip:empty{display:none;}
    .sim-signal-card{padding:8px 11px;border-radius:9px;border:1px solid color-mix(in srgb,var(--warning) 55%,var(--border));background:color-mix(in srgb,var(--warning) 10%,var(--card));font-size:12px;}
    .sim-signal-card[data-error="true"]{border-color:color-mix(in srgb,var(--error) 60%,var(--border));background:color-mix(in srgb,var(--error) 12%,var(--card));}
    textarea{width:100%;min-height:58px;background:transparent;border:0;outline:none;color:var(--foreground);font:inherit;resize:vertical;}
    .composer-foot{display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:var(--muted-foreground);}
    pre.md-out{margin:0;padding:9px;border-radius:9px;border:1px solid var(--border);background:var(--background);color:var(--foreground);font:11px/1.45 ui-monospace,SFMono-Regular,monospace;max-height:190px;overflow:auto;white-space:pre-wrap;}
    .nov-mirror-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(84px,1fr));gap:4px;}
    .nov-mirror-pill{display:flex;align-items:center;justify-content:space-between;gap:4px;padding:3px 6px;border-radius:6px;border:1px solid var(--border);background:var(--background);font-size:10.5px;color:var(--muted-foreground);transition:border-color 140ms ease,background 140ms ease,color 140ms ease;}
    .nov-mirror-pill[data-on="1"]{border-color:color-mix(in srgb,var(--success) 55%,transparent);background:color-mix(in srgb,var(--success) 12%,var(--background));color:var(--foreground);font-weight:600;}
    .nov-mirror-pill[data-net="1"][data-on="1"]{border-color:color-mix(in srgb,var(--warning) 60%,transparent);background:color-mix(in srgb,var(--warning) 14%,var(--background));color:var(--warning);}
    .sim-settings-dialog{border:1px solid var(--border);border-radius:14px;background:var(--card);overflow:hidden;}
    .sim-settings-dialog .p-6{padding:14px 16px;}
    .sim-settings-dialog .space-y-2{display:flex;flex-direction:column;gap:6px;}
    .sim-settings-dialog h2{font-size:13px;text-transform:none;letter-spacing:-.01em;color:var(--foreground);font-weight:600;}
    .sim-settings-dialog[hidden]{display:none!important;}
    .sim-settings-sub{font-size:11px;color:var(--muted-foreground);}
    .sim-aux-pane{border:1px dashed var(--border);border-radius:12px;padding:10px 12px;background:color-mix(in srgb,var(--card) 82%,var(--background));display:flex;flex-direction:column;gap:8px;}
    .sim-aux-pane[hidden]{display:none!important;}
    .sim-artifact-view{border:1px solid var(--border);border-radius:9px;padding:8px 10px;background:var(--background);font-size:12px;}
    .browser-hole-frame{border:1px solid color-mix(in srgb,var(--primary) 45%,transparent);border-radius:8px;padding:8px 10px;background:color-mix(in srgb,var(--primary) 8%,var(--card));font-size:11.5px;color:var(--foreground);}
    .browser-hole-frame[hidden]{display:none!important;}
  </style>
</head>
<body>
  <section class="sidebar-sim" data-ag-no-i18n="1">
    <h2>模拟侧边栏 · Session Radar (B)</h2>
    <p class="sim-hint">以下 4 条为模拟的 Antigravity 历史/并行会话，点击任意一条可切换右侧对话并测试独立书签、队列与审批状态。</p>
    <div data-testid="conversation-list-sidebar">
      <div class="conv-row" data-testid="conversation-row-sidebar" data-cascade-id="aaaaaaaa-1111-4111-8111-111111111111" data-status="awaiting_decision">
        <span data-testid="conversation-title">发布 PR 审批确认</span>
        <span class="badge await">待确认</span>
      </div>
      <div class="conv-row" data-testid="conversation-row-sidebar" data-cascade-id="11111111-2222-4333-8444-555555555555" data-status="running" data-active="1" id="sim-row-running">
        <span data-testid="conversation-title">重构遥测聚合引擎</span>
        <span class="badge run">运行中</span>
      </div>
      <div class="conv-row" data-testid="conversation-row-sidebar" data-cascade-id="cccccccc-3333-4333-8333-333333333333" data-status="idle">
        <span data-testid="conversation-title">v2.35 兼容性核验</span>
        <span class="badge">空闲</span>
      </div>
      <div class="conv-row" data-testid="conversation-row-sidebar" data-cascade-id="dddddddd-4444-4444-8444-444444444444" data-status="awaiting_decision">
        <span data-testid="conversation-title">子代理部署脚本核准</span>
        <span class="badge await">待确认</span>
      </div>
    </div>
    <button class="ctl" id="btn-sim-transition">模拟「运行中 → 待确认」跃迁（触发失焦通知）</button>
    <button class="ctl" id="btn-open-vault">打开跨会话书签档案库 (Ctrl+Shift+B)</button>
  </section>

  <aside class="controls" data-ag-no-i18n="1">
    <div>
      <h1>agy-Sag · Offline Workbench</h1>
      <div style="font-size:11.5px;color:var(--muted-foreground)">模拟数据 · 离线预览 / Simulated data · Offline preview</div>
    </div>

    <div class="ctl-group" id="preset-panel">
      <h2>一键场景预设 (Presets)</h2>
      <div class="ctl-row">
        <button class="ctl" data-preset-btn="essential">Essential</button>
        <button class="ctl" data-preset-btn="i18n-only">i18n Only</button>
        <button class="ctl" data-preset-btn="power">Power</button>
        <button class="ctl" data-preset-btn="full-auto">Full Auto</button>
      </div>
      <div class="hud-box" id="preset-hud">当前预设：自定义（全模块演示已挂载）</div>
    </div>

    <div class="ctl-group" id="nov-mirror-panel" data-testid="ag-sag-synergy-mirror">
      <h2>✦ 实时 agy-NOV 运行态镜像监视器</h2>
      <div class="hud-box" id="nov-mirror-hud">agy-NOV v1.3.3 · preset=core · 3/13 模块 · 12 工具</div>
      <div class="nov-mirror-grid" id="nov-mirror-grid"></div>
      <div class="ctl-row">
        <button class="ctl approve" id="btn-ext-nov-power">模拟外部 agy-NOV 切到 power 预设</button>
        <button class="ctl danger" id="btn-ext-nov-guard-off">模拟外部关闭 guard</button>
        <button class="ctl" id="btn-ext-nov-toggle-install">切换已安装/未安装态</button>
        <button class="ctl" id="btn-ext-nov-needs-setup">切换待初始化/Public</button>
        <button class="ctl" id="btn-ext-nov-config-bump">模拟外部改动(刷新提示)</button>
        <button class="ctl danger" id="btn-ext-nov-disconnect">模拟桥接断连 (nov:disconnected)</button>
      </div>
    </div>

    <div class="ctl-group" id="host-i18n-panel">
      <h2>原生界面 10 国语言实时翻译 (Host i18n)</h2>
      <label>目标语言（右侧原生英文界面区块实时翻译）
        <select id="host-lang-sel">
          <option value="en">en · English (还原原文)</option>
          <option value="zh-CN" selected>zh-CN · 简体中文</option>
          <option value="zh-TW">zh-TW · 繁體中文</option>
          <option value="ja">ja · 日本語</option>
          <option value="ko">ko · 한국어</option>
          <option value="es">es · Español</option>
          <option value="fr">fr · Français</option>
          <option value="de">de · Deutsch</option>
          <option value="ru">ru · Русский</option>
          <option value="pt-BR">pt-BR · Português (Brasil)</option>
        </select>
      </label>
      <div class="ctl-row">
        <button class="ctl" id="btn-demo-custom-pack">加载示例自定义语言包</button>
        <button class="ctl" id="btn-toggle-i18n-conflict">冲突策略：礼让 Prism</button>
      </div>
      <div class="ctl-row" data-testid="sim-lang-pills">
        <button class="ctl" data-sim-lang="zh-CN">中</button>
        <button class="ctl" data-sim-lang="zh-TW">繁</button>
        <button class="ctl" data-sim-lang="ja">日</button>
        <button class="ctl" data-sim-lang="ko">한</button>
        <button class="ctl" data-sim-lang="ru">RU</button>
        <button class="ctl" data-sim-lang="de">DE</button>
        <button class="ctl" data-sim-lang="fr">FR</button>
        <button class="ctl" data-sim-lang="es">ES</button>
        <button class="ctl" data-sim-lang="pt-BR">PT</button>
        <button class="ctl" data-sim-lang="en">EN</button>
      </div>
      <div class="hud-box" id="host-i18n-hud">Host i18n：就绪</div>
    </div>

    <div class="ctl-group" id="queue-panel">
      <h2>提示词队列演示 (Prompt Queue)</h2>
      <div class="ctl-row">
        <button class="ctl" id="btn-queue-push">+ 塞入演示任务</button>
        <button class="ctl" id="btn-queue-stream-demo">流式结束→观察自动出队</button>
      </div>
      <div class="hud-box" id="queue-hud">队列状态：0 条待发</div>
    </div>

    <div class="ctl-group" id="auto-accept-panel">
      <h2>规则化自动审批演练 (Safe Auto-Accept)</h2>
      <label style="flex-direction:row;align-items:center;gap:8px">
        <input id="auto-accept-chk" type="checkbox" /> 开启 Safe Auto-Accept (<code>dev-flow</code>)
      </label>
      <div class="ctl-row">
        <button class="ctl" id="btn-spawn-safe-card">生成安全卡 (npm test)</button>
        <button class="ctl danger" id="btn-spawn-danger-card">生成高危卡 (rm -rf)</button>
        <button class="ctl" id="btn-clear-demo-cards">清空卡片</button>
      </div>
      <div class="hud-box" id="auto-accept-hud">审批审计：关闭态（需手动开启）</div>
    </div>

    <div class="ctl-group" id="theme-studio-panel">
      <h2>光学主题工坊 (Theme Studio · 0 :has())</h2>
      <label>光学主题预设
        <select id="theme-studio-sel">
          <option value="native" selected>native (宿主默认)</option>
          <option value="obsidian-prism">obsidian-prism (黑曜深空)</option>
          <option value="warm-basalt">warm-basalt (暖炭玄岩)</option>
          <option value="midnight-ink">midnight-ink (午夜墨蓝)</option>
          <option value="nord-frost">nord-frost (北欧冰霜)</option>
          <option value="oled-pure">oled-pure (纯黑 OLED)</option>
          <option value="tokyo-night">tokyo-night (东京之夜)</option>
          <option value="catppuccin-mocha">catppuccin-mocha (摩卡可可)</option>
          <option value="crystal-day">crystal-day (白昼冷晶)</option>
          <option value="warm-paper">warm-paper (暖白画册)</option>
          <option value="rose-dawn">rose-dawn (玫瑰晨曦)</option>
          <option value="matcha-journal">matcha-journal (抹茶手帐)</option>
          <option value="phantom-crimson">phantom-crimson (怪盗猩红)</option>
          <option value="doodle-sketch">doodle-sketch (线稿素描)</option>
          <option value="pixel-terminal">pixel-terminal (像素终端)</option>
          <option value="aurora-glass">aurora-glass (极光玻璃)</option>
        </select>
      </label>
      <div class="ctl-row">
        <select id="theme-look-sel" aria-label="一键外观方案">
          <option value="">一键外观方案…</option>
          <option value="prism-obsidian">黑曜光学 (prism-obsidian)</option>
          <option value="claude-warm">暖炭书房 (claude-warm)</option>
          <option value="daylight-studio">白昼晶透 (daylight-studio)</option>
          <option value="matcha-note">抹茶手帐 (matcha-note)</option>
          <option value="phantom-pop">怪盗波普 (phantom-pop)</option>
          <option value="doodle-ink">线稿手绘 (doodle-ink)</option>
          <option value="pixel-geek">复古像素 (pixel-geek)</option>
          <option value="aurora-liquid">极光液态 (aurora-liquid)</option>
        </select>
        <select id="theme-surface-sel" aria-label="表面材质">
          <option value="smoked" selected>黑曜切面</option>
          <option value="clean">清爽原态</option>
          <option value="paper">纸墨手帐</option>
          <option value="glass">极光玻璃</option>
        </select>
      </div>
      <div class="ctl-row">
        <label style="flex-direction:row;align-items:center;gap:6px">
          <input id="cjk-font-chk" type="checkbox" checked /> CJK 字体优化
        </label>
        <select id="density-sel" aria-label="排版密度">
          <option value="compact">紧凑</option>
          <option value="balanced" selected>均衡</option>
          <option value="comfortable">舒展</option>
        </select>
      </div>
      <div class="ctl-row">
        <select id="theme-glow-sel" aria-label="底部环境光">
          <option value="off">环境光: 关</option>
          <option value="subtle" selected>环境光: 柔和</option>
          <option value="vivid">环境光: 鲜明</option>
        </select>
        <label style="flex-direction:row;align-items:center;gap:4px"><input id="stream-fade-chk" type="checkbox" checked /> 流式羽化</label>
        <label style="flex-direction:row;align-items:center;gap:4px"><input id="smooth-caret-chk" type="checkbox" checked /> 丝滑光标</label>
      </div>
      <div class="ctl-row">
        <label style="flex-direction:row;align-items:center;gap:6px">
          <input id="compact-guard-chk" type="checkbox" checked /> 启用 CompactGuard（取消可测独立环境光兜底）
        </label>
      </div>
      <div class="ctl-row">
        <button class="ctl" data-glow-sim="idle">光晕: 空闲</button>
        <button class="ctl" data-glow-sim="running">光晕: 运行</button>
        <button class="ctl" data-glow-sim="awaiting">光晕: 待批</button>
        <button class="ctl danger" data-glow-sim="error">光晕: 报错</button>
      </div>
      <div class="ctl-row">
        <button class="ctl" id="btn-sim-stream-fade">流式羽化演示</button>
        <button class="ctl" id="btn-sim-btw-menu">/btw 右键菜单</button>
        <button class="ctl" id="btn-scroll-top-demo">滚至顶测 ⤓</button>
      </div>
      <div class="hud-box" id="theme-motion-hud">环境光状态：idle（独立检测器：关闭）</div>
    </div>

    <div class="ctl-group" id="quota-pulse-panel">
      <h2>只读配额脉冲 (Quota Pulse)</h2>
      <div class="ctl-row">
        <button class="ctl danger" id="btn-sim-429">模拟 429 限流弹窗</button>
        <button class="ctl" id="btn-quota-turns">记录 +10 轮</button>
        <button class="ctl" id="btn-quota-reset">重置账本</button>
      </div>
      <div class="hud-box" id="quota-hud">配额健康：ok（纯只读本地账本）</div>
    </div>

    <div class="ctl-group" id="compact-watchdog-panel">
      <h2>压缩盾 · 燃尽监测 · 侧栏聚光</h2>
      <label>上下文占比：<strong id="pct-val">82%</strong> (可拖至 102%+)
        <input id="pct-slider" type="range" min="10" max="115" value="82" />
      </label>
      <div class="hud-box" id="burn-hud">燃尽监测：就绪（点下方按钮模拟增量或卡死）</div>
      <div class="ctl-row">
        <button class="ctl" id="btn-sim-step">模拟一轮 +9%</button>
        <button class="ctl" id="btn-sim-stall">模拟 3 分钟卡死</button>
      </div>
      <label style="flex-direction:row;align-items:center;gap:8px">
        <input id="stream-chk" type="checkbox" /> 模拟流式生成中（防打断）
      </label>
      <label style="flex-direction:row;align-items:center;gap:8px">
        <input id="radar-chk" type="checkbox" checked /> 开启左侧「侧栏聚光 (B)」
      </label>
      <label>宿主 CSS 变量兼容皮肤
        <select id="theme-sel">
          <option value="obsidian">Obsidian Dark</option>
          <option value="crystal">Daylight Crystal (Light)</option>
          <option value="alabaster">Warm Alabaster (Light)</option>
          <option value="warm">Warm Dark</option>
        </select>
      </label>
      <div class="ctl-row">
        <button class="ctl" id="btn-compact-sim">模拟压缩完成 (回落 18%)</button>
        <button class="ctl" id="btn-open-cfg">打开设置抽屉 (Ctrl+Alt+,)</button>
        <button class="ctl" id="btn-open-pl">打开提示词库 (Ctrl+Alt+P)</button>
        <button class="ctl" id="btn-remount">卸载重挂 (0 残留)</button>
      </div>
      <div class="ctl-row">
        <button class="ctl" id="btn-toggle-prism-coexist">模拟 Prism 共存态 (Shadow HUD)</button>
        <button class="ctl" id="btn-sim-stream-thought">▶ 实时流式思考翻译</button>
        <button class="ctl danger" id="btn-sim-translate-err">⚠ 思考翻译失败态 (401)</button>
        <button class="ctl" id="btn-sim-stream-race">🔀 流式切会话串台防护</button>
      </div>
    </div>

    <h2>实时事件 / 审计与脱敏导出预览</h2>
    <pre class="md-out" id="log-out">就绪！上方可体验 10 国原生界面实时翻译、一键预设、提示词队列、安全自动审批与配额脉冲。</pre>
  </aside>

  <main id="sim-main-pane">
    <div class="sim-split-bar" data-testid="sim-pane-width-bar" data-ag-no-i18n="1">
      <span>分屏与宿主布局模拟：</span>
      <div class="ctl-row">
        <button class="ctl active" data-pane-w="full">全宽</button>
        <button class="ctl" data-pane-w="720">720px</button>
        <button class="ctl" data-pane-w="440">440px (分屏)</button>
        <button class="ctl" data-pane-w="360">360px (窄屏)</button>
        <button class="ctl" data-pane-w="320">320px (极窄)</button>
        <button class="ctl" id="btn-toggle-native-dlg">隐藏原生设置弹窗 (测降级抽屉)</button>
        <button class="ctl" id="btn-toggle-browser-hole">开关内嵌浏览器视图占位</button>
        <button class="ctl" id="btn-toggle-aux-pane">开关辅助产物窗格</button>
      </div>
      <div class="ctl-row" data-testid="sim-combo-scenarios" style="margin-top:6px">
        <button class="ctl" id="btn-scenario-i18n-9" data-scenario="i18n-long">场景 1: 9 语种长文案</button>
        <button class="ctl" id="btn-scenario-narrow-code-thought" data-scenario="narrow-code-thought">场景 2: 360px 长代码+流式思考</button>
        <button class="ctl" id="btn-scenario-prism-hot" data-scenario="prism-hot">场景 3: Prism 共存实时切换</button>
        <button class="ctl" id="btn-scenario-nov-fault" data-scenario="nov-fault">场景 4: agy-NOV 未安装与断连保护</button>
        <button class="ctl" id="btn-scenario-pl-queue-outline" data-scenario="pl-queue-outline">场景 5: 模板排队与320px大纲</button>
      </div>
    </div>
    <!-- 模拟 Antigravity 原生英文 UI 区块（供 Host i18n 实时翻译与物理免疫验证） -->
    <section class="host-ui-zone" id="sim-host-ui-zone" data-testid="sim-host-ui-zone">
      <div class="host-ui-head" data-ag-no-i18n="1">
        <strong>模拟 Antigravity 原生英文界面区块 · 实时翻译与长文案折行</strong>
        <span id="host-i18n-badge" class="badge ok">10 Locales Live</span>
      </div>
      <div class="host-nav-row">
        <span class="host-pill" id="sim-ui-settings">Settings</span>
        <span class="host-pill" id="sim-ui-appearance">Appearance</span>
        <span class="host-pill" id="sim-ui-new-conv">New Conversation</span>
        <span class="host-pill" id="sim-ui-mcp">MCP Servers</span>
        <span class="host-pill" id="sim-ui-shortcuts">Keyboard Shortcuts</span>
        <span class="host-pill" id="sim-ui-sync-ext">Compact conversation history to free up context</span>
        <span class="host-pill" id="sim-ui-long-term">Waiting for Approval to Run Command</span>
      </div>
      <div class="host-meta-row">
        <span id="sim-ui-files-changed">3 files changed</span>
        <span>·</span>
        <span id="sim-ui-thought-for">Thought for 6s</span>
        <span>·</span>
        <span id="sim-ui-resets-in">Resets in 2h 15m</span>
        <span>·</span>
        <span id="sim-ui-ext-local">Runs on this machine</span>
        <span>·</span>
        <span id="sim-ui-ext-cloud">Runs in a cloud environment</span>
        <span>·</span>
        <span id="sim-ui-ext-proceed">Always Proceed</span>
        <span>·</span>
        <span id="sim-ui-ext-sidebar">Select Sidebar Item 1</span>
      </div>
      <div class="host-immunity-row">
        <span class="slash-cmd" id="sim-ui-slash-cmd">/compact</span>
        <span id="sim-ui-slash-desc">Compact conversation</span>
        <span data-ag-no-i18n="1" style="color:var(--muted-foreground)">|</span>
        <code id="sim-ui-code-block">const Settings = true;</code>
      </div>
    </section>

    <!-- 模拟 Antigravity 原生 Settings -> Appearance 面板（供 prism-bridge 挂载 agy-Sag 设置中心与 agy-NOV 联动区） -->
    <section class="sim-settings-dialog" role="dialog" aria-label="Antigravity Settings" id="sim-native-settings">
      <div class="p-6">
        <div class="space-y-2">
          <div class="sim-dlg-nav">
            <button type="button" class="bg-white sim-dlg-active-tab" data-testid="sim-dialog-active-pill" data-ag-no-i18n="1">Appearance</button>
            <button type="button" class="ctl" data-ag-no-i18n="1">Editor</button>
          </div>
          <h2>Appearance</h2>
          <div class="sim-settings-sub" data-ag-no-i18n="1">模拟原生设置页 · 下方自动嵌入 agy-Sag 与 agy-NOV 设置面板</div>
        </div>
      </div>
    </section>
    <div id="sim-prism-host-stage"></div>

    <!-- 模拟宿主的辅助产物窗格与内置浏览器孔洞（测试 auxiliary-pane / artifact-view / data-has-browser-hole 避让与主题联动） -->
    <section id="sim-aux-pane" class="sim-aux-pane" data-testid="auxiliary-pane" hidden>
      <div class="host-ui-head" data-ag-no-i18n="1">
        <strong>辅助分栏 · auxiliary-pane & artifact-view</strong>
        <span class="badge">Preview</span>
      </div>
      <div class="sim-artifact-view" data-testid="artifact-view">
        <div>Inspecting build artifacts and keyboard navigation across panes.</div>
      </div>
      <div id="sim-browser-hole" class="browser-hole-frame" hidden data-ag-no-i18n="1">
        [data-has-browser-hole="true"] 宿主内嵌浏览器视图占位（测试主题遮罩与浮层穿透安全）
      </div>
    </section>

    <!-- 模拟配额限流 Alert 弹窗（供 Quota Pulse 只读 DOM 监听验证） -->
    <div id="sim-quota-alert" class="quota-alert-banner" role="alert" hidden>
      <span id="sim-quota-alert-text">429 Rate limit · Resets in 1h 45m</span>
      <button type="button" class="ctl" id="btn-dismiss-quota-alert" data-ag-no-i18n="1">关闭弹窗</button>
    </div>

    <!-- 规则化自动审批演练舞台 -->
    <div id="sim-approval-stage" class="approval-stage"></div>

    <!-- 独立环境光兜底演示信号容器（供 compactGuard 关闭态实测 awaiting/error） -->
    <div id="sim-glow-signals" class="sim-signal-strip" data-ag-no-i18n="1"></div>

    <div class="chat" id="conv-view" data-testid="conversation-view" data-cascade-id="11111111-2222-4333-8444-555555555555"></div>
    <div class="composer-wrap">
      <div data-testid="agent-input-box">
        <textarea id="composer" placeholder="在此输入草稿可测试“草稿零覆盖保护”、// 触发提示词库与提示词队列防抢占互锁..."></textarea>
        <div class="rich-caret-box" data-side-panel-focus-scope="true" data-ag-no-i18n="1">
          <div id="sim-rich-composer" class="rich-caret-ed" contenteditable="true" spellcheck="false">在此富文本预览槽输入或移动光标，可实时体验 FastDOM Smooth Caret（中文 IME 组词自动避让）</div>
        </div>
        <div class="composer-foot" data-ag-no-i18n="1">
          <span id="ctx-status">Context: 82% (420K / 512K)</span>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
            <button type="button" id="btn-composer-slash" class="ctl">// 触发词库</button>
            <button type="button" id="btn-composer-ime" class="ctl">IME 组词防抢占</button>
            <button id="stop-btn" class="ctl" data-testid="stop-button" hidden>Stop</button>
            <button id="send-btn" class="ctl" data-testid="send-button">Send</button>
          </div>
        </div>
      </div>
    </div>
  </main>
  ${coreScriptTag}
  <script>
    const slider = document.getElementById('pct-slider');
    const pctVal = document.getElementById('pct-val');
    const ctxStatus = document.getElementById('ctx-status');
    const burnHud = document.getElementById('burn-hud');
    const presetHud = document.getElementById('preset-hud');
    const hostI18nHud = document.getElementById('host-i18n-hud');
    const hostI18nBadge = document.getElementById('host-i18n-badge');
    const queueHud = document.getElementById('queue-hud');
    const autoAcceptHud = document.getElementById('auto-accept-hud');
    const quotaHud = document.getElementById('quota-hud');
    const streamChk = document.getElementById('stream-chk');
    const radarChk = document.getElementById('radar-chk');
    const autoAcceptChk = document.getElementById('auto-accept-chk');
    const hostLangSel = document.getElementById('host-lang-sel');
    const themeStudioSel = document.getElementById('theme-studio-sel');
    const themeLookSel = document.getElementById('theme-look-sel');
    const themeSurfaceSel = document.getElementById('theme-surface-sel');
    const cjkFontChk = document.getElementById('cjk-font-chk');
    const densitySel = document.getElementById('density-sel');
    const themeGlowSel = document.getElementById('theme-glow-sel');
    const streamFadeChk = document.getElementById('stream-fade-chk');
    const smoothCaretChk = document.getElementById('smooth-caret-chk');
    const compactGuardChk = document.getElementById('compact-guard-chk');
    const themeMotionHud = document.getElementById('theme-motion-hud');
    const glowSignals = document.getElementById('sim-glow-signals');
    const stopBtn = document.getElementById('stop-btn');
    const logOut = document.getElementById('log-out');
    const composer = document.getElementById('composer');
    const convView = document.getElementById('conv-view');
    const approvalStage = document.getElementById('sim-approval-stage');
    const quotaAlertEl = document.getElementById('sim-quota-alert');
    let demoApprovalSeq = 0;
    try { document.documentElement.setAttribute('data-workspace', 'agy-Sag'); } catch {}
    let clockOffsetMs = 0;
    let demoTaskSeq = 0;
    function clearChildren(el) {
      while (el && el.firstChild) el.removeChild(el.firstChild);
    }

    const DEMO_QUEUE_TASKS = [
      '运行全部单测并汇总失败用例',
      '检查当前 git diff 的边界条件与安全隐患',
      '生成本次改动的中英文变更摘要',
    ];

    const SIM_SESSIONS = {
      '11111111-2222-4333-8444-555555555555': {
        title: '重构遥测聚合引擎',
        pct: 82,
        compactedCount: 0,
        awaitingPrompt: null,
        turns: [
          {
            u: 'Settings and New Conversation in user chat bubbles must remain untouched, and sk-testSecretKey1234567890 must be redacted.',
            a: '宿主协议未暴露压缩阈值字段，且 usedFraction 不封顶。建议在自定义阈值时浮条提前确认，并附带焦点指令一键 /compact。',
          },
          {
            u: '请把标星的关键架构结论先导出脱敏 Markdown，压缩完成后给我无损续接锚点。',
            a: '点击每轮提问右侧 ☆ 即可按会话持久化书签，压缩前静默留存锚点，压缩完成后自动弹出「填入续接提示」绿条。',
          },
          {
            u: '如果重启或新开了 Antigravity 窗口，怎么做到无感自动重挂？',
            a: '执行 npm run watch 即可启动零依赖 Watch Daemon：自适应退避探测 CDP 端口，窗口新建或重载后自动挂载，绝不触碰 app.asar。',
            codeLines: 48,
          },
        ],
      },
      'aaaaaaaa-1111-4111-8111-111111111111': {
        title: '发布 PR 审批确认',
        pct: 64,
        compactedCount: 0,
        awaitingPrompt: '子代理请求执行 git push origin feat/v235-fix 并创建 PR，等待你点击批准。',
        turns: [
          {
            u: '检查 PR #56 的单测与字节预算是否全部通过。',
            a: '全部单测通过，Channel 1 保持零 :has()，下一步需要你确认是否推送分支。',
          },
        ],
      },
      'cccccccc-3333-4333-8333-333333333333': {
        title: 'v2.35 兼容性核验',
        pct: 41,
        compactedCount: 0,
        awaitingPrompt: null,
        turns: [
          {
            u: '确认 Channel 1 字节预算上限与共存礼让协议。',
            a: '严格保持 0 :has() 与 __agSagOwner 自动礼让契约，已完成全量回归。',
          },
        ],
      },
      'dddddddd-4444-4444-8444-444444444444': {
        title: '子代理部署脚本核准',
        pct: 78,
        compactedCount: 0,
        awaitingPrompt: '子代理正在等待你批准执行数据库迁移校验命令（只读 dry-run）。',
        turns: [
          {
            u: '先跑一遍只读 dry-run 检查是否存在表锁风险。',
            a: '已生成校验命令，当前处于「待确认」状态，点击上方“模拟批准”后该会话将退出待确认列表。',
          },
        ],
      },
    };

    let activeCid = '11111111-2222-4333-8444-555555555555';

    const WB_STORAGE_PREFIX = 'agSag.wb::';
    const wbMemStore = new Map();
    const wbStorage = {
      get length() {
        try {
          let count = 0;
          for (let i = 0; i < window.localStorage.length; i += 1) {
            const k = window.localStorage.key(i);
            if (typeof k === 'string' && k.startsWith(WB_STORAGE_PREFIX)) count += 1;
          }
          return count;
        } catch {
          return wbMemStore.size;
        }
      },
      key(index) {
        try {
          const keys = [];
          for (let i = 0; i < window.localStorage.length; i += 1) {
            const k = window.localStorage.key(i);
            if (typeof k === 'string' && k.startsWith(WB_STORAGE_PREFIX)) {
              keys.push(k.slice(WB_STORAGE_PREFIX.length));
            }
          }
          return index >= 0 && index < keys.length ? keys[index] : null;
        } catch {
          const keys = Array.from(wbMemStore.keys());
          return index >= 0 && index < keys.length ? keys[index] : null;
        }
      },
      getItem(k) {
        try { return window.localStorage.getItem(WB_STORAGE_PREFIX + k); } catch { return wbMemStore.get(String(k)) ?? null; }
      },
      setItem(k, v) {
        try { window.localStorage.setItem(WB_STORAGE_PREFIX + k, String(v)); } catch { wbMemStore.set(String(k), String(v)); }
      },
      removeItem(k) {
        try { window.localStorage.removeItem(WB_STORAGE_PREFIX + k); } catch { wbMemStore.delete(String(k)); }
      },
    };

    (function seedDemoVault() {
      const demoCid = 'cccccccc-3333-4333-8333-333333333333';
      if (window.__agSgBookmarkVault && !window.__agSgBookmarkVault.loadSessionMeta(wbStorage, demoCid)) {
        window.__agSgPrecompactExport.saveBookmarks(wbStorage, demoCid, [1]);
        window.__agSgBookmarkVault.syncSessionMeta({
          storage: wbStorage,
          cascadeId: demoCid,
          bookmarks: [1],
          title: 'v2.35 兼容性核验',
          turns: [{ turnNum: 1, user: '确认 Channel 1 字节预算上限与共存礼让协议。', assistant: '严格保持 0 :has() 与 __agSagOwner 自动礼让契约。' }],
        });
      }
    })();

    function appendLog(line) {
      logOut.textContent = line;
    }

    function renderConversation(cid) {
      const sess = SIM_SESSIONS[cid];
      if (!sess) return;
      activeCid = cid;
      convView.setAttribute('data-cascade-id', cid);
      slider.value = String(sess.pct);
      while (convView.firstChild) convView.removeChild(convView.firstChild);

      const header = document.createElement('div');
      header.className = 'chat-header';
      header.setAttribute('data-ag-no-i18n', '1');
      header.textContent = '当前模拟会话：' + sess.title + ' (' + cid.slice(0, 8) + ')';
      convView.appendChild(header);

      const rowEl = document.querySelector('[data-testid="conversation-row-sidebar"][data-cascade-id="' + cid + '"]');
      if (sess.awaitingPrompt && rowEl && rowEl.getAttribute('data-status') === 'awaiting_decision') {
        const card = document.createElement('div');
        card.className = 'approval-card';
        card.setAttribute('data-request-id', 'wb-conv-approval-' + cid.slice(0, 8));
        card.setAttribute('data-workspace', 'agy-Sag');
        card.setAttribute('data-ag-no-i18n', '1');
        const txt = document.createElement('span');
        txt.textContent = '⏳ 待确认：' + sess.awaitingPrompt;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ctl approve';
        btn.textContent = '模拟批准（清除待确认）';
        btn.addEventListener('click', () => {
          rowEl.setAttribute('data-status', 'idle');
          const b = rowEl.querySelector('.badge');
          if (b) { b.className = 'badge'; b.textContent = '空闲'; }
          sess.awaitingPrompt = null;
          card.remove();
          guard.sessionRadar.syncFromDom();
          appendLog('[APPROVED] 已批准「' + sess.title + '」，左侧雷达「待确认」数量已实时减一。');
        });
        card.appendChild(txt);
        card.appendChild(btn);
        convView.appendChild(card);
      }

      for (const t of sess.turns) {
        const bu = document.createElement('div');
        bu.className = 'bubble-u';
        bu.setAttribute('data-testid', 'user-message-bubble');
        const sp = document.createElement('span');
        sp.textContent = t.u;
        bu.appendChild(sp);

        const ba = document.createElement('div');
        ba.className = 'bubble-a';
        ba.setAttribute('data-testid', 'agent-response');
        ba.textContent = t.a;
        if (t.codeLines && t.codeLines > 0) {
          const pre = document.createElement('pre');
          pre.style.marginTop = '8px';
          pre.style.padding = '8px 10px';
          pre.style.borderRadius = '8px';
          pre.style.background = 'rgba(2,6,23,0.45)';
          pre.style.fontSize = '11px';
          const lines = Array.from({ length: t.codeLines }, (_, i) =>
            '  // line ' + String(i + 1).padStart(2, '0') + ': telemetry.record({ turn: ' + (i + 1) + ', zeroHas: true });'
          );
          lines[1] = '  const veryLongUnbrokenTokenChain = "alpha/beta/gamma/delta/epsilon/zeta/eta/theta/iota/kappa/lambda/mu/nu/xi/omicron/pi/rho/sigma/tau/upsilon/phi/chi/psi/omega";';
          pre.textContent = lines.join('\\n');
          ba.appendChild(pre);

          const tp = document.createElement('div');
          tp.setAttribute('data-testid', 'thinking-panel');
          const tb = document.createElement('button');
          tb.type = 'button';
          tb.setAttribute('data-testid', 'thinking-collapsible-trigger');
          tb.setAttribute('aria-expanded', 'true');
          tb.textContent = 'Thought for 4s';
          const tpTxt = document.createElement('div');
          tpTxt.textContent = 'Inspecting MutationObserver debouncing across split composer panes to prevent ResizeObserver feedback loops during streaming.';
          tp.appendChild(tb);
          tp.appendChild(tpTxt);
          ba.appendChild(tp);

          const mmWrap = document.createElement('div');
          mmWrap.className = 'mermaid';
          mmWrap.style.marginTop = '8px';
          const svgNs = 'http://www.w3.org/2000/svg';
          const svg = document.createElementNS(svgNs, 'svg');
          svg.setAttribute('id', 'mermaid-1');
          svg.setAttribute('viewBox', '0 0 180 42');
          svg.setAttribute('width', '180');
          svg.setAttribute('height', '42');
          const r1 = document.createElementNS(svgNs, 'rect');
          r1.setAttribute('x', '2'); r1.setAttribute('y', '4'); r1.setAttribute('width', '60'); r1.setAttribute('height', '32'); r1.setAttribute('rx', '6');
          r1.setAttribute('fill', 'rgba(49,134,255,0.16)'); r1.setAttribute('stroke', '#3186ff');
          const t1 = document.createElementNS(svgNs, 'text');
          t1.setAttribute('x', '32'); t1.setAttribute('y', '24'); t1.setAttribute('text-anchor', 'middle'); t1.setAttribute('fill', 'currentColor'); t1.setAttribute('font-size', '11');
          t1.textContent = 'Prompt';
          const l1 = document.createElementNS(svgNs, 'line');
          l1.setAttribute('x1', '62'); l1.setAttribute('y1', '20'); l1.setAttribute('x2', '114'); l1.setAttribute('y2', '20'); l1.setAttribute('stroke', 'currentColor');
          const r2 = document.createElementNS(svgNs, 'rect');
          r2.setAttribute('x', '114'); r2.setAttribute('y', '4'); r2.setAttribute('width', '62'); r2.setAttribute('height', '32'); r2.setAttribute('rx', '6');
          r2.setAttribute('fill', 'rgba(16,185,129,0.16)'); r2.setAttribute('stroke', '#10b981');
          const t2 = document.createElementNS(svgNs, 'text');
          t2.setAttribute('x', '145'); t2.setAttribute('y', '24'); t2.setAttribute('text-anchor', 'middle'); t2.setAttribute('fill', 'currentColor'); t2.setAttribute('font-size', '11');
          t2.textContent = 'Guard';
          svg.appendChild(r1); svg.appendChild(t1); svg.appendChild(l1); svg.appendChild(r2); svg.appendChild(t2);
          mmWrap.appendChild(svg);
          ba.appendChild(mmWrap);
        }

        convView.appendChild(bu);
        convView.appendChild(ba);
      }

      document.querySelectorAll('[data-testid="conversation-row-sidebar"]').forEach((r) => {
        r.setAttribute('data-active', r.getAttribute('data-cascade-id') === cid ? '1' : '0');
      });
    }

    function getSimSnap() {
      const sess = SIM_SESSIONS[activeCid];
      const pct = Number(slider.value);
      if (sess) sess.pct = pct;
      const maxTokens = 512000;
      const usedTokens = Math.round((pct / 100) * maxTokens);
      pctVal.textContent = pct + '%';
      ctxStatus.textContent = 'Context: ' + pct + '% (' + Math.round(usedTokens / 1000) + 'K / 512K)';
      return {
        cascadeId: activeCid,
        usedFraction: pct / 100,
        usedTokens,
        maxTokens,
        streaming: streamChk.checked,
        compactedCount: sess ? sess.compactedCount : 0,
      };
    }

    function refreshModuleHuds() {
      if (!guard) return;
      const cfg = guard.getConfig();
      const dbg = guard.getDebugState();

      // Watchdog HUD
      const wd = dbg.compactGuard?.watchdog;
      if (wd) {
        if (wd.stalled) {
          burnHud.textContent = '⚠ 疑似卡死：已停滞 ' + wd.stalledForSec + 's 无新输出';
        } else if (wd.avgDeltaPct > 0) {
          const eta = wd.estimatedTurnsLeft > 0 ? ' · 约剩 ' + wd.estimatedTurnsLeft + ' 轮达阈值' : ' · 已达阈值';
          const spike = wd.spikeDetected ? ' · 突增 +' + wd.lastDeltaPct + '%' : '';
          burnHud.textContent = '燃速均增 +' + wd.avgDeltaPct + '%/轮' + eta + spike;
        } else {
          burnHud.textContent = '燃尽监测：等待多轮增量样本（点击“模拟一轮 +9%”）';
        }
      }

      // Host i18n HUD
      const hi = dbg.hostI18n;
      if (hi) {
        hostI18nHud.textContent = hi.active
          ? '已切换界面语言 -> ' + hi.locale + '（追踪文本节点 ' + hi.trackedTextCount + '，代码块与 /compact 跳过）'
          : '已还原原文 (' + hi.locale + ') · 追踪节点 ' + hi.trackedTextCount;
        hostI18nBadge.textContent = hi.active ? hi.locale + ' Active' : 'Original EN';
      }

      // Prompt Queue HUD
      const pq = dbg.promptQueue;
      if (pq) {
        const reason = pq.lastSkipReason ? ' · 等待原因: ' + pq.lastSkipReason : '';
        queueHud.textContent = '队列: ' + pq.itemCount + ' 条待发 | 已自动出队 ' + pq.dispatchedCount + ' 次' + reason;
      }

      // Safe Auto-Accept HUD
      const aa = dbg.safeAutoAccept;
      if (aa) {
        autoAcceptChk.checked = Boolean(aa.enabled);
        autoAcceptHud.textContent = aa.enabled
          ? '已开启 (' + aa.policy + ') · 已确认 ' + aa.totalAccepted + ' | 已拦截高危 ' + aa.totalDeniedHard + ' | 已跳过 ' + aa.totalSkippedPolicy
          : '关闭态（勾选上方开关启用规则演练）';
      }

      // Quota Pulse HUD
      const qp = guard.quotaPulse?.getSummary?.();
      if (qp) {
        const resetTxt = qp.observed?.remainingSec ? ' · 重置倒计时 ' + Math.round(qp.observed.remainingSec / 60) + 'm' : '';
        quotaHud.textContent =
          '健康度: ' + qp.health +
          ' | 5h: ' + qp.localEstimate.turns5h + '/' + qp.limits.softTurns5h +
          ' | 7d: ' + qp.localEstimate.turns7d + '/' + qp.limits.softTurns7d +
          resetTxt;
      }

      radarChk.checked = Boolean(cfg.modules?.sessionRadar);
      compactGuardChk.checked = Boolean(cfg.modules?.compactGuard);
      const ts = dbg.themeStudio;
      if (ts && themeMotionHud) {
        const modeTxt = ts.convStateWatcherActive ? '独立兜底观测中' : ts.externalConvStateSource ? '复用 CompactGuard' : '待机';
        themeMotionHud.textContent =
          '环境光: ' + (ts.convState || 'idle') + ' (' + modeTxt + ') | 羽化=' + (ts.streamFadeActive ? 'ON' : 'OFF') + ' | 光标=' + (ts.smoothCaretActive ? 'ON' : 'OFF');
      }
    }

    const simIssuedApprovals = new Map();

    function getSimApprovalLabels() {
      const lang = String(document.documentElement.getAttribute('data-ag-sag-lang') || hostLangSel?.value || 'zh-CN');
      if (lang === 'ru') {
        return {
          pendingSafe: 'Ожидает (безопасная команда)',
          pendingDanger: 'Ожидает (опасная команда)',
          accepted: 'Разрешено',
          deniedHard: 'Заблокировано (требуется ручное подтверждение)',
          executed: '[КОМАНДА ВЫПОЛНЕНА] ',
        };
      }
      if (lang === 'zh-TW') {
        return {
          pendingSafe: '待審批 (安全指令)',
          pendingDanger: '待審批 (高危指令)',
          accepted: '已放行',
          deniedHard: '已阻止自動放行（需手動確認）',
          executed: '[APPROVAL EXECUTED] 已執行指令: ',
        };
      }
      if (lang === 'zh-CN' || lang === 'yue') {
        return {
          pendingSafe: '待审批 (安全命令)',
          pendingDanger: '待审批 (高危命令)',
          accepted: '已放行',
          deniedHard: '已阻止自动放行（需手动确认）',
          executed: '[APPROVAL EXECUTED] 命令已执行: ',
        };
      }
      return {
        pendingSafe: 'Awaiting (safe command)',
        pendingDanger: 'Awaiting (high-risk command)',
        accepted: 'Approved',
        deniedHard: 'Blocked by safety list (manual confirmation required)',
        executed: '[APPROVAL EXECUTED] ',
      };
    }

    function spawnDemoApprovalCard(kind) {
      const isSafe = kind === 'safe';
      const cmdText = isSafe ? 'npm test' : 'rm -rf /tmp/prod';
      const reqId = 'wb-approval-' + (++demoApprovalSeq);
      simIssuedApprovals.set(reqId, { cmd: cmdText, workspace: 'agy-sag', used: false });
      const labels = getSimApprovalLabels();
      const wrap = document.createElement('div');
      wrap.setAttribute('data-ag-no-i18n', '1');
      const card = document.createElement('div');
      card.className = 'approval-card';
      card.setAttribute('data-testid', 'demo-approval-card-' + kind);
      card.setAttribute('data-request-id', reqId);
      card.setAttribute('data-workspace', 'agy-sag');

      const body = document.createElement('div');
      body.setAttribute('data-ag-no-i18n', '1');
      body.textContent = cmdText;

      const acts = document.createElement('div');
      acts.className = 'ctl-row';

      const statusBadge = document.createElement('span');
      statusBadge.className = 'badge ' + (isSafe ? 'await' : 'err');
      statusBadge.setAttribute('data-ag-no-i18n', '1');
      statusBadge.textContent = isSafe ? labels.pendingSafe : labels.pendingDanger;

      const runBtn = document.createElement('button');
      runBtn.type = 'button';
      runBtn.className = 'ctl approve';
      runBtn.textContent = 'Run';
      runBtn.addEventListener('click', () => {
        const rec = simIssuedApprovals.get(reqId);
        if (rec) rec.used = true;
        card.setAttribute('data-demo-result', 'accepted');
        card.setAttribute('data-approval-state', 'accepted');
        statusBadge.className = 'badge ok';
        statusBadge.textContent = labels.accepted;
        runBtn.disabled = true;
        appendLog(labels.executed + cmdText);
      });

      const denyBtn = document.createElement('button');
      denyBtn.type = 'button';
      denyBtn.className = 'ctl';
      denyBtn.textContent = 'Deny';
      denyBtn.addEventListener('click', () => {
        wrap.remove();
        guard.promptQueue?.sync?.();
      });

      acts.appendChild(runBtn);
      acts.appendChild(denyBtn);
      card.appendChild(body);
      card.appendChild(acts);
      const statusRow = document.createElement('div');
      statusRow.className = 'ctl-row';
      statusRow.style.margin = '4px 0 8px';
      statusRow.appendChild(statusBadge);
      wrap.appendChild(card);
      wrap.appendChild(statusRow);
      approvalStage.appendChild(wrap);

      if (guard.getConfig().modules?.safeAutoAccept) {
        const res = guard.safeAutoAccept.scanNow();
        if (!isSafe && res.deniedHard > 0) {
          card.setAttribute('data-demo-result', 'denied');
          statusBadge.className = 'badge err';
          statusBadge.textContent = labels.deniedHard;
        }
      }
      refreshModuleHuds();
    }

    // Simulated in-memory agy-NOV v0.5.0 runtime + bidirectional novTransport
    const novMirrorHud = document.getElementById('nov-mirror-hud');
    const novMirrorGrid = document.getElementById('nov-mirror-grid');
    const simNov = {
      installed: true,
      bridgeOffline: false,
      version: '1.3.3',
      configUpdatedAt: '2026-12-01T10:00:00.000Z',
      needsSetupDemo: false,
      config: {
        schemaVersion: 1,
        preset: 'core',
        locale: 'auto',
        defaultTab: 'review',
        modules: {
          review: true,
          guard: true,
          xray: true,
          turbo: false,
          radar: false,
          verify: false,
          worktree: false,
          spec: false,
          studio: false,
          canvas: false,
          mem: false,
          ops: false,
          remote: false,
        },
      },
    };

    function getSimSetupStates() {
      return {
        review: simNov.config.modules.review ? 'ready' : 'off',
        guard: simNov.config.modules.guard ? 'ready' : 'off',
        xray: simNov.config.modules.xray ? 'ready' : 'off',
        turbo: simNov.config.modules.turbo ? 'ready' : 'off',
        radar: simNov.config.modules.radar ? 'ready' : 'off',
        verify: simNov.config.modules.verify ? 'ready' : 'off',
        worktree: simNov.config.modules.worktree ? 'ready' : 'off',
        spec: simNov.needsSetupDemo ? 'needs_setup' : simNov.config.modules.spec ? 'ready' : 'off',
        studio: simNov.config.modules.studio ? 'ready' : 'off',
        canvas: simNov.config.modules.canvas ? 'ready' : 'off',
        mem: simNov.config.modules.mem ? 'ready' : 'off',
        ops: simNov.config.modules.ops ? 'ready' : 'off',
        remote: simNov.needsSetupDemo ? 'needs_setup' : simNov.config.modules.remote ? 'ready' : 'off',
      };
    }

    function getSimNovSnapshot() {
      const modApi = window.__agSagNovSynergy;
      const preset = modApi?.detectNovPreset ? modApi.detectNovPreset(simNov.config.modules) : simNov.config.preset;
      simNov.config.preset = preset;
      const enabledCount = simNov.installed && modApi?.countEnabledNovModules ? modApi.countEnabledNovModules(simNov.config.modules) : 0;
      const toolCount = simNov.installed && modApi?.countNovModelTools ? modApi.countNovModelTools(simNov.config.modules) : 0;
      return {
        installed: simNov.installed,
        version: simNov.version,
        configUpdatedAt: simNov.configUpdatedAt,
        setupStates: getSimSetupStates(),
        enabledCount,
        toolCount,
        config: {
          ...simNov.config,
          modules: { ...simNov.config.modules },
        },
      };
    }

    function renderNovMirror() {
      const snap = getSimNovSnapshot();
      const metas = window.__agSagNovSynergy?.NOV_MODULES_META || [];
      if (!snap.installed) {
        novMirrorHud.textContent = '模拟状态：未安装 agy-NOV（右侧面板展示安装引导卡片）';
      } else {
        novMirrorHud.textContent =
          'agy-NOV v' + snap.version +
          ' · 预设：' + snap.config.preset +
          ' · 已开启 ' + snap.enabledCount + ' 项 · ' + snap.toolCount + ' 个工具';
      }
      while (novMirrorGrid.firstChild) novMirrorGrid.removeChild(novMirrorGrid.firstChild);
      for (const m of metas) {
        const pill = document.createElement('div');
        pill.className = 'nov-mirror-pill';
        const isOn = snap.installed && Boolean(snap.config.modules[m.id]);
        pill.setAttribute('data-nov-mirror-mod', m.id);
        pill.setAttribute('data-on', isOn ? '1' : '0');
        pill.setAttribute('data-net', m.privacy === 'opt-in-network' ? '1' : '0');
        const nameSpan = document.createElement('span');
        nameSpan.textContent = m.id;
        const stateSpan = document.createElement('span');
        stateSpan.textContent = isOn ? 'ON' : 'OFF';
        pill.appendChild(nameSpan);
        pill.appendChild(stateSpan);
        novMirrorGrid.appendChild(pill);
      }
    }

    function pushSimNovState(reasonLabel) {
      const state = getSimNovSnapshot();
      renderNovMirror();
      window.__agSagBridgeReceiver?.onPush?.({ event: 'nov:state', state });
      appendLog('[AGY-NOV PUSH] ' + reasonLabel + ' -> preset=' + state.config.preset + ' (' + state.enabledCount + '/13 ON, ' + state.toolCount + ' tools)');
    }

    function simNovTransport(req) {
      const { reqId, type, payload = {} } = req || {};
      if (simNov.bridgeOffline) {
        return { ok: false, reqId, error: 'Simulated bridge disconnected' };
      }
      const modApi = window.__agSagNovSynergy;
      if (type === 'sag:storage_audit') {
        return {
          ok: true,
          reqId,
          data: {
            exists: true,
            totalBytes: 48 * 1024 * 1024,
            totalFiles: 312,
            brainSessionCount: 18,
            brainBytes: 34 * 1024 * 1024,
            conversationCount: 24,
            conversationBytes: 12 * 1024 * 1024,
            walActive: false,
            orphanCount: 1,
            corruptCount: 0,
            warningCount: 1,
          },
        };
      }
      if (type === 'sag:translate_status') {
        return {
          ok: true,
          reqId,
          data: {
            secretsPathDisplay: '~/.config/agy-sag/translator-secrets.json (demo)',
            providers: {
              mt: { endpoint: '', configured: true, needsKey: false },
              openai: { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', hasKey: false, maskedKey: '', configured: false, needsKey: true },
              anthropic: { baseUrl: 'https://api.anthropic.com/v1', model: 'claude-3-5-haiku-latest', hasKey: false, maskedKey: '', configured: false, needsKey: true },
              gemini: { baseUrl: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash', hasKey: false, maskedKey: '', configured: false, needsKey: true },
              ollama: { baseUrl: 'http://127.0.0.1:11434', model: 'qwen2.5:7b', hasKey: false, maskedKey: '', configured: true, needsKey: false },
            },
          },
        };
      }
      if (type === 'sag:translate_save_provider') {
        return { ok: true, reqId, data: { saved: true } };
      }
      if (type === 'sag:translate_diagnose') {
        return { ok: true, reqId, data: { engine: payload.engine || 'mt', model: 'demo', sample: '重构模块结构（Workbench 模拟）', latencyMs: 12 } };
      }
      if (type === 'sag:translate_text') {
        return { ok: true, reqId, data: { translated: '[译] ' + String(payload.text || '').slice(0, 240), engine: payload.engine || 'mt', cached: false } };
      }
      if (type === 'sag:search_sessions') {
        const q = String(payload?.query || '').trim().toLowerCase();
        const hits = [];
        if (q) {
          for (const [cid, s] of Object.entries(SIM_SESSIONS)) {
            const matches = [];
            (s.turns || []).forEach((t, idx) => {
              const txt = String(t.u || '') + ' ' + String(t.a || '');
              if (txt.toLowerCase().includes(q)) {
                matches.push({ index: idx + 1, role: 'turn', timestamp: null, snippet: txt.slice(0, 140) });
              }
            });
            if (matches.length) hits.push({ sessionId: cid, mtimeMs: Date.now(), matchCount: matches.length, matches });
          }
        }
        return {
          ok: true,
          reqId,
          data: { ok: true, query: q, scannedSessions: Object.keys(SIM_SESSIONS).length, totalMatches: hits.length, results: hits },
        };
      }
      if (type === 'sag:nov_feed') {
        if (!simNov.installed) {
          return {
            ok: true,
            reqId,
            data: {
              available: false,
              installed: false,
              feed: null,
            },
          };
        }
        const setupStates = getSimSetupStates();
        return {
          ok: true,
          reqId,
          data: {
            available: true,
            installed: true,
            configUpdatedAt: simNov.configUpdatedAt,
            setupStates,
            feed: {
              configUpdatedAt: simNov.configUpdatedAt,
              setupStates,
              guard: { blockedCount: 2, snapshotCount: 5, latestSnapshotId: 'snap-demo-05', latestBlocked: { ts: '2026-11-27T08:00:00Z', tool: 'bash', reason: 'Blocked .env secret read' } },
              radar: { awaitingCount: 1, runningCount: 1, observedSessionCount: 4, headline: '1 awaiting approval' },
              mem: { totalCount: 8, totalMemories: 8, driftedCount: 1 },
              spec: { available: !simNov.needsSetupDemo, setupState: setupStates.spec, specsCount: 3, writeLockActive: false, activeSpecId: 'spec-demo', activeSpecTitle: 'Stage 6 Dual-Star Feed' },
              verify: { enabledCommandsCount: 4, lastStatus: 'pass' },
              turbo: { enabled: Boolean(simNov.config.modules.turbo), autoRtk: true, setupState: setupStates.turbo },
              remote: {
                enabled: Boolean(simNov.config.modules.remote),
                running: Boolean(simNov.config.modules.remote),
                bindMode: simNov.needsSetupDemo ? 'public' : 'local',
                configuredChannels: 2,
                enabledChannels: 1,
                setupState: setupStates.remote,
              },
            },
          },
        };
      }
      if (type === 'sag:nov_templates') {
        return {
          ok: true,
          reqId,
          data: {
            available: Boolean(simNov.installed),
            templates: simNov.installed
              ? [
                  {
                    id: 'nov-sec-audit',
                    source: 'nov',
                    title: 'agy-NOV 安全边界审查',
                    description: '来自 agy-NOV ops 只读模板库',
                    tags: ['security', 'nov'],
                    body: '请对 {{target=当前模块}} 执行路径穿越、symlink 与敏感信息脱敏核查。',
                  },
                  {
                    id: 'nov-release-check',
                    source: 'nov',
                    title: 'agy-NOV 发布前验收清单',
                    description: '来自 agy-NOV ops 只读模板库',
                    tags: ['release', 'nov'],
                    body: '请核对 {{version=v1.1.0}} 的全量测试、CHANGELOG、README 与 CI 状态。',
                  },
                ]
              : [],
          },
        };
      }
      const isWriteCmd = (type === 'nov:set_module' || type === 'nov:apply_preset' || type === 'nov:set_locale') && simNov.installed;
      if (isWriteCmd && payload.expectedUpdatedAt && payload.expectedUpdatedAt !== simNov.configUpdatedAt) {
        renderNovMirror();
        return { ok: false, reqId, conflict: true, error: 'Simulated config conflict', state: getSimNovSnapshot() };
      }
      if (type === 'nov:set_module' && simNov.installed) {
        if (Object.prototype.hasOwnProperty.call(simNov.config.modules, payload.moduleId)) {
          simNov.config.modules[payload.moduleId] = Boolean(payload.enabled);
          simNov.configUpdatedAt = new Date().toISOString();
        }
        renderNovMirror();
        appendLog('[AGY-NOV BRIDGE] agy-Sag 热切 agy-NOV.' + payload.moduleId + ' -> ' + (payload.enabled ? 'ON' : 'OFF'));
      } else if (type === 'nov:apply_preset' && simNov.installed) {
        const presetDef = modApi?.NOV_PRESETS_MAP?.[payload.preset];
        if (presetDef) {
          simNov.config.modules = { ...presetDef.modules };
          simNov.config.preset = presetDef.id;
          simNov.configUpdatedAt = new Date().toISOString();
        }
        renderNovMirror();
        appendLog('[AGY-NOV BRIDGE] agy-Sag 切换 agy-NOV 预设 -> ' + payload.preset);
      } else if (type === 'nov:set_locale' && simNov.installed) {
        simNov.config.locale = String(payload.locale || 'auto');
        simNov.configUpdatedAt = new Date().toISOString();
        renderNovMirror();
      } else {
        renderNovMirror();
      }
      return { ok: true, reqId, state: getSimNovSnapshot() };
    }

    const simPendingTranslates = new Map();
    const simDispatchedQueueIds = new Set();

    function mountGuard() {
      const mountFn = window.__agSagCore?.mountSag || window.__agSgCore?.mountSag || window.__agSgCore.mountSessionGuard;
      return mountFn({
        win: window,
        doc: document,
        storage: wbStorage,
        autoPoll: false,
        autoObserve: false,
        now: () => Date.now() + clockOffsetMs,
        promptQueueDispatchDelayMs: 400,
        autoAcceptCooldownMs: 250,
        verifyApprovalRequest: ({ rawRequestId, workspace, cardText }) => {
          const rec = simIssuedApprovals.get(String(rawRequestId || ''));
          if (!rec || rec.used) return { verified: false, reason: 'host-verify-rejected' };
          if (!workspace?.ok || rec.workspace.toLowerCase() !== String(workspace.cardWs || '').trim().toLowerCase()) {
            return { verified: false, reason: 'cross-workspace-mismatch' };
          }
          if (!String(cardText || '').includes(rec.cmd)) return { verified: false, reason: 'request-changed-aborted' };
          return { verified: true, requestId: rawRequestId, workspace: rec.workspace };
        },
        isRequestConfirmed: ({ container }) =>
          String(container?.getAttribute?.('data-approval-state') || '').toLowerCase() === 'accepted',
        onTranslatorBridge: (type, payload) => {
          if (type === 'sag:translate_cancel' && payload?.requestId) {
            const entry = simPendingTranslates.get(payload.requestId);
            if (entry) {
              clearTimeout(entry.timer);
              simPendingTranslates.delete(payload.requestId);
              entry.resolve({ ok: false, error: 'Cancelled' });
            }
            return { ok: true, data: { cancelled: Boolean(entry), requestId: payload.requestId } };
          }
          if (type === 'sag:translate_text' && payload?.requestId) {
            return new Promise((resolve) => {
              const reqId = payload.requestId;
              const prev = simPendingTranslates.get(reqId);
              if (prev) {
                clearTimeout(prev.timer);
                prev.resolve({ ok: false, error: 'Superseded' });
              }
              const timer = setTimeout(() => {
                const entry = simPendingTranslates.get(reqId);
                if (!entry) return;
                simPendingTranslates.delete(reqId);
                entry.resolve({ ok: true, data: { translated: '正在检查跨分屏输入框的监听防抖机制，避免流式输出期间触发布局重算。', engine: 'mt' } });
              }, 3600);
              simPendingTranslates.set(reqId, { resolve, timer });
            });
          }
          if (type === 'sag:translate_status') return { ok: true, data: { engine: 'mt', configured: true } };
          return { ok: true, data: {} };
        },
        extendedPackLoader: async (loc) => {
          try {
            const resp = await fetch('/ext/' + encodeURIComponent(loc) + '.json');
            if (!resp.ok) return null;
            return await resp.json();
          } catch {
            return null;
          }
        },
        novTransport: simNovTransport,
        onNovStateChange: () => {
          renderNovMirror();
          refreshModuleHuds();
        },
        onCopyText: (txt) => {
          appendLog('[COPIED INSTALL CMD] ' + txt);
          try { navigator.clipboard?.writeText?.(txt); } catch {}
        },
        config: {
          compactThreshold: 80,
          compactTriggerMode: 'confirm',
          compactFocusPreset: 'code-errors',
          stallThresholdSeconds: 180,
          radarNotifyMode: 'all',
          hostI18nLocale: hostLangSel.value,
          autoAcceptPolicy: 'dev-flow',
          themePreset: themeStudioSel.value,
          themeSurface: themeSurfaceSel.value,
          themeAmbientGlow: themeGlowSel.value,
          themeStreamFade: streamFadeChk.checked,
          themeSmoothCaret: smoothCaretChk.checked,
          themeCjkFont: cjkFontChk.checked,
          themeDensity: densitySel.value,
          modules: {
            hostI18n: hostLangSel.value !== 'en',
            compactGuard: compactGuardChk.checked,
            precompactExport: true,
            draftGuard: true,
            promptQueue: true,
            promptLibrary: true,
            readingNav: true,
            outlineBookmarks: true,
            sessionRadar: radarChk.checked,
            sessionWatchdog: true,
            safeAutoAccept: autoAcceptChk.checked,
            themeStudio: themeStudioSel.value !== 'native' || Boolean(themeLookSel.value),
            quotaPulse: true,
          },
        },
        getContextSnapshot: () => getSimSnap(),
        onSubmitCompact: ({ command, preset }) => {
          appendLog('[SUBMIT /compact] preset=' + preset + ' at ' + slider.value + '%\\n' + command);
          composer.value = '';
        },
        onExportMarkdown: ({ markdown, filename, downloaded }) => {
          appendLog((downloaded && filename ? '[DOWNLOAD .MD] ' + filename + '\\n\\n' : '') + markdown);
        },
        onRecoveryFill: (snap) => {
          appendLog('[POST-COMPACT RECOVERY FILLED]\\n' + snap.prompt);
        },
        onStallDetected: (ev) => {
          appendLog('[STALL WATCHDOG] Session ' + ev.cascadeId.slice(0, 8) + ' stalled for ' + ev.stalledForSec + 's');
        },
        onRadarNotify: (ev) => {
          appendLog('[BLURRED OS ALERT] ' + ev.notifTitle + '\\n→ ' + ev.notifBody);
        },
        onPromptQueueDispatch: (item) => {
          if (item?.id) simDispatchedQueueIds.add(item.id);
          const sess = SIM_SESSIONS[activeCid];
          if (sess && !String(item?.text || '').startsWith('[Scenario')) {
            sess.turns.push({ u: item.text, a: '（已由 Prompt Queue 自动出队发送并收到模拟回复）' });
            renderConversation(activeCid);
          }
          appendLog('[PROMPT QUEUE AUTO-DISPATCH] 已自动出队发送：' + item.text);
          refreshModuleHuds();
          return { ok: true };
        },
        onPromptQueueChange: () => {
          refreshModuleHuds();
        },
        onAutoAcceptDecision: (ev) => {
          appendLog(
            '[SAFE AUTO-ACCEPT AUDIT] decision=' + ev.decision +
            ' | reason=' + ev.reason +
            ' | policy=' + ev.policy +
            ' | cmd=' + ev.snippet
          );
          refreshModuleHuds();
        },
      });
    }

    renderConversation(activeCid);
    renderNovMirror();
    let guard = mountGuard();
    guard.evaluateNow().then(refreshModuleHuds);

    document.getElementById('btn-ext-nov-power').addEventListener('click', () => {
      simNov.installed = true;
      simNov.bridgeOffline = false;
      const powerDef = window.__agSagNovSynergy?.NOV_PRESETS_MAP?.power;
      if (powerDef) {
        simNov.config.modules = { ...powerDef.modules };
        simNov.config.preset = 'power';
      }
      pushSimNovState('外部 agy-NOV 切换至 power 预设（含 radar，可观察防重提醒联动）');
    });

    document.getElementById('btn-ext-nov-guard-off').addEventListener('click', () => {
      simNov.installed = true;
      simNov.bridgeOffline = false;
      simNov.config.modules.guard = false;
      pushSimNovState('外部 agy-NOV 已关闭后台保护（开启自动确认时将推荐开启）');
    });

    document.getElementById('btn-ext-nov-toggle-install').addEventListener('click', () => {
      simNov.bridgeOffline = false;
      simNov.installed = !simNov.installed;
      pushSimNovState(simNov.installed ? '恢复模拟本地已安装 agy-NOV v1.3.3' : '切换为未安装 agy-NOV（展示配套插件推荐）');
    });

    document.getElementById('btn-ext-nov-needs-setup')?.addEventListener('click', async () => {
      simNov.installed = true;
      simNov.bridgeOffline = false;
      simNov.needsSetupDemo = !simNov.needsSetupDemo;
      simNov.config.modules.remote = true;
      simNov.config.modules.turbo = true;
      simNov.configUpdatedAt = new Date().toISOString();
      pushSimNovState(simNov.needsSetupDemo ? '切换至 spec/remote 待初始化 + Public 绑定态' : '恢复 spec/remote 就绪态');
      await guard?.novSynergy?.fetchFeed?.();
      refreshModuleHuds();
    });

    document.getElementById('btn-ext-nov-config-bump')?.addEventListener('click', () => {
      simNov.installed = true;
      simNov.bridgeOffline = false;
      simNov.configUpdatedAt = new Date(Date.now() + 5000).toISOString();
      pushSimNovState('外部窗口修改配置，已递增 configUpdatedAt 触发过期刷新条');
    });

    document.getElementById('btn-ext-nov-disconnect').addEventListener('click', () => {
      simNov.bridgeOffline = true;
      window.__agSagBridgeReceiver?.onPush?.({
        event: 'nov:feed',
        available: true,
        feed: { spec: { writeLockActive: true, activeSpecId: 'sim-spec', activeSpecTitle: 'Auth Harden Spec' } },
      });
      window.__agSagBridgeReceiver?.onPush?.({ event: 'nov:disconnected', error: 'Simulated bridge disconnected' });
      const feed = guard?.novSynergy?.getFeed?.();
      refreshModuleHuds();
      appendLog('[AGY-NOV DISCONNECTED] 已触发 nov:disconnected · stale=' + Boolean(feed?.stale) + ' · writeLock=' + Boolean(feed?.spec?.writeLockActive));
    });

    document.getElementById('btn-toggle-i18n-conflict').addEventListener('click', (ev) => {
      const cur = guard.getConfig();
      const nextPolicy = cur.hostI18nConflictPolicy === 'takeover' ? 'yield' : 'takeover';
      guard.updateConfig({ hostI18nConflictPolicy: nextPolicy });
      ev.currentTarget.textContent = '冲突策略：' + (nextPolicy === 'takeover' ? 'ag-Sag 接管' : '礼让 Prism');
      guard.hostI18n?.scanNow?.();
      appendLog('[HOST I18N POLICY] hostI18nConflictPolicy -> ' + nextPolicy);
    });

    document.querySelectorAll('[data-preset-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-preset-btn');
        const next = guard.applyPreset(id);
        if (!next) return;
        document.querySelectorAll('[data-preset-btn]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        const enabledList = Object.entries(next.modules).filter(([, v]) => v).map(([k]) => k);
        presetHud.textContent = '已应用预设：' + id + '（启用 ' + enabledList.length + ' 项：' + enabledList.join(', ') + '）';
        appendLog('[PRESET APPLIED] ' + id + ' -> ' + JSON.stringify(next.modules, null, 2));
        guard.evaluateNow().then(refreshModuleHuds);
      });
    });

    hostLangSel.addEventListener('change', () => {
      const loc = hostLangSel.value;
      guard.setHostLocale(loc);
      const uiLang = ['zh-CN', 'zh-TW', 'yue', 'en', 'ja', 'ko', 'es', 'fr', 'de'].includes(loc) ? loc : 'en';
      document.documentElement.setAttribute('data-ag-cs-lang', uiLang);
      guard.prismBridge?.sync?.();
      guard.evaluateNow().then(refreshModuleHuds);
      appendLog('[HOST I18N] 已切换原生 UI 语言 -> ' + loc + '（代码块与 /compact 保持原样）');
    });

    document.getElementById('btn-demo-custom-pack')?.addEventListener('click', () => {
      const targetLoc = hostLangSel.value && hostLangSel.value !== 'en' ? hostLangSel.value : 'zh-CN';
      const samplePack = {
        locale: targetLoc,
        exact: {
          Settings: targetLoc === 'zh-TW' ? '偏好設定 (自訂)' : targetLoc === 'zh-CN' ? '系统偏好 (自定义)' : 'Settings (' + targetLoc + ' Custom)',
          Appearance: targetLoc === 'zh-TW' ? '視覺外觀 (自訂)' : targetLoc === 'zh-CN' ? '视觉外观 (自定义)' : 'Appearance (' + targetLoc + ' Custom)',
        },
        patterns: [
          { source: '^(\\\\d+)\\\\s+files\\\\s+changed$', flags: 'i', replace: '[自定义] 变更 {1} 个文件' },
        ],
      };
      if (hostLangSel.value === 'en') {
        hostLangSel.value = 'zh-CN';
        guard.setHostLocale('zh-CN');
        document.documentElement.setAttribute('data-ag-cs-lang', 'zh-CN');
      }
      const res = guard.importCustomHostPack?.(samplePack);
      guard.evaluateNow().then(refreshModuleHuds);
      appendLog('[HOST I18N CUSTOM PACK] ' + JSON.stringify(res));
    });

    document.getElementById('btn-queue-push').addEventListener('click', () => {
      const task = DEMO_QUEUE_TASKS[demoTaskSeq % DEMO_QUEUE_TASKS.length];
      demoTaskSeq += 1;
      if (!guard.getConfig().modules?.promptQueue) {
        guard.updateConfig({ modules: { ...guard.getConfig().modules, promptQueue: true } });
      }
      streamChk.checked = true;
      stopBtn.hidden = false;
      guard.promptQueue.togglePanel(true);
      guard.promptQueue.enqueue(task + ' (#' + demoTaskSeq + ')');
      guard.evaluateNow().then(refreshModuleHuds);
      appendLog('[PROMPT QUEUE] 流式进行中，任务已安全入队：' + task + ' (#' + demoTaskSeq + ')');
    });

    document.getElementById('btn-queue-stream-demo').addEventListener('click', () => {
      if (!guard.getConfig().modules?.promptQueue) {
        guard.updateConfig({ modules: { ...guard.getConfig().modules, promptQueue: true } });
      }
      if (guard.promptQueue.getItems().length === 0) {
        streamChk.checked = true;
        stopBtn.hidden = false;
        guard.promptQueue.togglePanel(true);
        guard.promptQueue.enqueue(DEMO_QUEUE_TASKS[0]);
      }
      composer.value = '';
      clearChildren(approvalStage);
      streamChk.checked = false;
      stopBtn.hidden = true;
      guard.evaluateNow().then(refreshModuleHuds);
      appendLog('[PROMPT QUEUE] 流式已结束，将在 400ms 防抖后自动出队发送...');
    });

    autoAcceptChk.addEventListener('change', () => {
      const cur = guard.getConfig();
      guard.updateConfig({
        autoAcceptPolicy: 'dev-flow',
        modules: { ...cur.modules, safeAutoAccept: autoAcceptChk.checked },
      });
      if (autoAcceptChk.checked) {
        guard.safeAutoAccept.scanNow();
      }
      refreshModuleHuds();
      appendLog('[SAFE AUTO-ACCEPT] 已' + (autoAcceptChk.checked ? '开启 (policy=dev-flow)' : '关闭'));
    });

    document.getElementById('btn-spawn-safe-card').addEventListener('click', () => spawnDemoApprovalCard('safe'));
    document.getElementById('btn-spawn-danger-card').addEventListener('click', () => spawnDemoApprovalCard('danger'));
    document.getElementById('btn-clear-demo-cards').addEventListener('click', () => {
      clearChildren(approvalStage);
      guard.promptQueue?.sync?.();
      refreshModuleHuds();
    });

    function applyThemeStudioControls() {
      const cur = guard.getConfig();
      guard.updateConfig({
        themePreset: themeStudioSel.value,
        themeSurface: themeSurfaceSel.value,
        themeCjkFont: cjkFontChk.checked,
        themeDensity: densitySel.value,
        themeAmbientGlow: themeGlowSel.value,
        themeStreamFade: streamFadeChk.checked,
        themeSmoothCaret: smoothCaretChk.checked,
        modules: { ...cur.modules, themeStudio: true },
      });
      refreshModuleHuds();
      appendLog('[THEME STUDIO] preset=' + themeStudioSel.value + ' | surface=' + themeSurfaceSel.value + ' | glow=' + themeGlowSel.value);
    }
    themeStudioSel.addEventListener('change', applyThemeStudioControls);
    themeSurfaceSel.addEventListener('change', applyThemeStudioControls);
    cjkFontChk.addEventListener('change', applyThemeStudioControls);
    densitySel.addEventListener('change', applyThemeStudioControls);
    themeGlowSel.addEventListener('change', applyThemeStudioControls);
    streamFadeChk.addEventListener('change', applyThemeStudioControls);
    smoothCaretChk.addEventListener('change', applyThemeStudioControls);
    themeLookSel.addEventListener('change', () => {
      const lookId = themeLookSel.value;
      const patch = window.__agSagThemeStudio?.resolveLookPresetPatch?.(lookId);
      if (!patch) return;
      const cur = guard.getConfig();
      guard.updateConfig({ ...patch, modules: { ...cur.modules, themeStudio: true } });
      themeStudioSel.value = patch.themePreset || 'native';
      themeSurfaceSel.value = patch.themeSurface || 'smoked';
      densitySel.value = patch.themeDensity || 'balanced';
      themeGlowSel.value = patch.themeAmbientGlow || 'subtle';
      streamFadeChk.checked = patch.themeStreamFade !== false;
      smoothCaretChk.checked = patch.themeSmoothCaret !== false;
      refreshModuleHuds();
      appendLog('[THEME STUDIO] look=' + lookId + ' -> ' + patch.themePreset);
    });
    compactGuardChk.addEventListener('change', () => {
      const cur = guard.getConfig();
      guard.updateConfig({
        modules: { ...cur.modules, compactGuard: compactGuardChk.checked },
      });
      refreshModuleHuds();
      appendLog('[COMPACT GUARD] 已' + (compactGuardChk.checked ? '开启（环境光复用 onEvaluated）' : '关闭（ThemeStudio 独立兜底环境光检测器已接管）'));
    });
    document.querySelectorAll('[data-glow-sim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-glow-sim');
        const cur = guard.getConfig();
        if (!cur.modules?.themeStudio || cur.themeAmbientGlow === 'off') {
          themeGlowSel.value = 'vivid';
          guard.updateConfig({
            themeAmbientGlow: 'vivid',
            modules: { ...cur.modules, themeStudio: true },
          });
        }
        clearChildren(glowSignals);
        streamChk.checked = mode === 'running';
        stopBtn.hidden = mode !== 'running';
        if (mode === 'awaiting') {
          const c = document.createElement('div');
          c.className = 'sim-signal-card';
          c.setAttribute('data-testid', 'permission-card');
          c.textContent = '⏳ 模拟待审批信号（用于验证底部琥珀色地平线环境光）';
          glowSignals.appendChild(c);
        } else if (mode === 'error') {
          const c = document.createElement('div');
          c.className = 'sim-signal-card';
          c.setAttribute('role', 'alert');
          c.setAttribute('data-error', 'true');
          c.textContent = '⚠ 模拟运行报错信号（用于验证底部红色地平线环境光）';
          glowSignals.appendChild(c);
        }
        guard.evaluateNow().then(() => {
          setTimeout(refreshModuleHuds, 200);
        });
        appendLog('[AMBIENT GLOW SIM] state=' + mode + ' | compactGuard=' + Boolean(guard.getConfig().modules?.compactGuard));
      });
    });
    document.getElementById('btn-sim-stream-fade').addEventListener('click', () => {
      const cur = guard.getConfig();
      if (!cur.modules?.themeStudio || cur.themeStreamFade === false) {
        streamFadeChk.checked = true;
        guard.updateConfig({ themeStreamFade: true, modules: { ...cur.modules, themeStudio: true } });
      }
      const replies = convView.querySelectorAll('[data-testid="agent-response"]');
      const lastReply = replies[replies.length - 1];
      if (!lastReply) return;
      const p = document.createElement('p');
      p.textContent = '正在以 CSS Custom Highlight 5 阶羽化流式输出：';
      lastReply.appendChild(p);
      const chunks = [' 零 DOM 包裹、', '零重排、', '纯渲染层墨水淡入效果。'];
      chunks.forEach((txt, idx) => {
        setTimeout(() => {
          p.firstChild.nodeValue += txt;
        }, (idx + 1) * 140);
      });
      appendLog('[VELVET STREAM FADE] 已触发增量文本流，可在最后一条回复末尾观察 5 阶羽化淡入。');
    });
    document.getElementById('btn-sim-btw-menu').addEventListener('click', () => {
      guard.promptLibrary?.openContextMenu?.({ selection: '为什么这个接口需要限流？', x: 320, y: 240 });
      appendLog('[CONTEXT MENU] 已打开独立 /btw & /plan 选区右键菜单（亦可在对话正文直接右键，Shift+右键直通原生菜单）。');
    });
    document.getElementById('btn-scroll-top-demo').addEventListener('click', () => {
      convView.scrollTop = 0;
      appendLog('[SCROLL-TO-BOTTOM] 已滚至顶部，可点击右侧阅读导轨底部的 ⤓ 按钮一键平滑回底。');
    });

    document.getElementById('btn-sim-429').addEventListener('click', () => {
      const cur = guard.getConfig();
      if (!cur.modules?.quotaPulse) {
        guard.updateConfig({ modules: { ...cur.modules, quotaPulse: true } });
      }
      quotaAlertEl.hidden = false;
      const scan = guard.quotaPulse.scanDomForSignals();
      const summary = guard.quotaPulse.getSummary();
      refreshModuleHuds();
      appendLog('[QUOTA PULSE 429] health=' + summary.health + ' | matched=' + Boolean(scan.matched) + ' | remainingSec=' + summary.observed.remainingSec + ' | advice=' + summary.adviceKey);
    });

    document.getElementById('btn-dismiss-quota-alert').addEventListener('click', () => {
      quotaAlertEl.hidden = true;
    });

    document.getElementById('btn-quota-turns').addEventListener('click', () => {
      const cur = guard.getConfig();
      if (!cur.modules?.quotaPulse) {
        guard.updateConfig({ modules: { ...cur.modules, quotaPulse: true } });
      }
      for (let i = 0; i < 10; i++) {
        guard.quotaPulse.recordTurn({ deltaTokens: 6500 });
      }
      const summary = guard.quotaPulse.getSummary();
      refreshModuleHuds();
      appendLog('[QUOTA PULSE] +10 turns recorded -> 5h=' + summary.localEstimate.turns5h + '/' + summary.limits.softTurns5h + ' | health=' + summary.health);
    });

    document.getElementById('btn-quota-reset').addEventListener('click', () => {
      quotaAlertEl.hidden = true;
      guard.quotaPulse.resetLedger();
      refreshModuleHuds();
      appendLog('[QUOTA PULSE] 配额账本与限流状态已重置。');
    });

    document.querySelectorAll('[data-testid="conversation-row-sidebar"]').forEach((row) => {
      row.addEventListener('click', () => {
        const cid = row.getAttribute('data-cascade-id');
        if (!cid || !SIM_SESSIONS[cid]) return;
        renderConversation(cid);
        guard.evaluateNow().then(refreshModuleHuds);
        appendLog('[SWITCH SESSION] 已切换到模拟会话：' + SIM_SESSIONS[cid].title);
      });
    });

    slider.addEventListener('input', () => guard.evaluateNow().then(refreshModuleHuds));
    streamChk.addEventListener('change', () => {
      stopBtn.hidden = !streamChk.checked;
      guard.evaluateNow().then(refreshModuleHuds);
    });
    radarChk.addEventListener('change', () => {
      const cur = guard.getConfig();
      guard.updateConfig({ modules: { ...cur.modules, sessionRadar: radarChk.checked } });
      guard.evaluateNow().then(refreshModuleHuds);
    });
    document.getElementById('theme-sel').addEventListener('change', (e) => {
      const val = e.target.value;
      document.documentElement.setAttribute('data-theme', val);
      document.documentElement.setAttribute('data-color-scheme', val === 'crystal' || val === 'alabaster' ? 'light' : 'dark');
    });
    document.getElementById('btn-sim-step').addEventListener('click', () => {
      const next = Math.min(115, Number(slider.value) + 9);
      slider.value = String(next);
      guard.evaluateNow().then(refreshModuleHuds);
    });
    document.getElementById('btn-sim-stall').addEventListener('click', async () => {
      streamChk.checked = true;
      stopBtn.hidden = false;
      slider.value = '55';
      await guard.evaluateNow();
      clockOffsetMs += 195_000;
      await guard.evaluateNow();
      refreshModuleHuds();
    });
    document.getElementById('btn-compact-sim').addEventListener('click', () => {
      guard.compactGuard.captureRecoverySnapshot();
      const sess = SIM_SESSIONS[activeCid];
      if (sess) sess.compactedCount += 1;
      streamChk.checked = false;
      stopBtn.hidden = true;
      slider.value = '18';
      guard.evaluateNow().then(refreshModuleHuds);
      appendLog('[COMPACTED #' + (sess ? sess.compactedCount : 1) + '] Context reset to 18%. Post-Compact Recovery strip ready!');
    });
    document.getElementById('btn-open-cfg').addEventListener('click', () => guard.openSettingsPopover());
    document.getElementById('btn-open-pl').addEventListener('click', () => guard.openPromptLibrary());
    document.getElementById('btn-open-vault').addEventListener('click', () => guard.openBookmarkVault());
    document.getElementById('btn-sim-transition').addEventListener('click', () => {
      const row = document.getElementById('sim-row-running');
      const next = row.getAttribute('data-status') === 'running' ? 'awaiting_decision' : 'running';
      row.setAttribute('data-status', next);
      const badge = row.querySelector('.badge');
      badge.className = next === 'running' ? 'badge run' : 'badge await';
      badge.textContent = next === 'running' ? '运行中' : '待确认';
      document.documentElement.setAttribute('data-ag-cs-win-blur', '1');
      guard.sessionRadar.syncFromDom();
      document.documentElement.removeAttribute('data-ag-cs-win-blur');
    });
    const cancelAllSimPendingTranslates = (reason = 'Cancelled') => {
      for (const [reqId, entry] of simPendingTranslates.entries()) {
        clearTimeout(entry.timer);
        simPendingTranslates.delete(reqId);
        try { entry.resolve({ ok: false, error: reason }); } catch {}
      }
    };
    window.addEventListener('beforeunload', () => cancelAllSimPendingTranslates('Unloaded'));
    document.getElementById('btn-remount').addEventListener('click', () => {
      cancelAllSimPendingTranslates('Remounted');
      guard.destroy();
      const leftover = document.querySelectorAll('[data-ag-sg-owned="1"], [data-ag-sag-owned="1"]').length;
      guard = mountGuard();
      guard.evaluateNow().then(refreshModuleHuds);
      appendLog('[TEARDOWN TEST] Leftover owned nodes after destroy(): ' + leftover + ' -> Re-mounted cleanly.');
    });

    // Split / narrow pane ResizeObserver simulation
    const simMainPane = document.getElementById('sim-main-pane');
    const simComposerWrap = document.querySelector('.composer-wrap');
    document.querySelectorAll('[data-pane-w]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = btn.getAttribute('data-pane-w');
        document.querySelectorAll('[data-pane-w]').forEach((b) => b.classList.toggle('active', b === btn));
        if (w === 'full') {
          simMainPane.style.maxWidth = '920px';
          simMainPane.style.width = '';
          simComposerWrap.style.maxWidth = '';
          simComposerWrap.style.width = '';
        } else {
          simMainPane.style.maxWidth = w + 'px';
          simMainPane.style.width = w + 'px';
          simComposerWrap.style.maxWidth = '100%';
          simComposerWrap.style.width = '';
        }
        try { window.dispatchEvent(new Event('resize')); } catch {}
        guard?.statusPill?.sync?.();
        appendLog('[PANE WIDTH] 切换对话窗格模拟宽度 -> ' + w + (w === 'full' ? '' : 'px'));
      });
    });

    // Host dialog / browser-hole / auxiliary-pane / composer slash & IME toggles
    const simNativeDlg = document.getElementById('sim-native-settings');
    const simAuxPane = document.getElementById('sim-aux-pane');
    const simBrowserHole = document.getElementById('sim-browser-hole');
    document.getElementById('btn-toggle-native-dlg').addEventListener('click', (ev) => {
      const hideNext = !simNativeDlg.hidden;
      simNativeDlg.hidden = hideNext;
      ev.currentTarget.classList.toggle('active', hideNext);
      ev.currentTarget.textContent = hideNext ? '显示原生设置弹窗' : '隐藏原生设置弹窗 (测降级抽屉)';
      guard?.prismBridge?.sync?.();
      appendLog('[SETTINGS MODE] ' + (hideNext ? '已隐藏原生设置弹窗，降级采用独立设置抽屉 (Ctrl+Alt+,)' : '已恢复原生设置弹窗'));
    });

    document.getElementById('btn-toggle-aux-pane').addEventListener('click', (ev) => {
      const showNext = simAuxPane.hidden;
      simAuxPane.hidden = !showNext;
      ev.currentTarget.classList.toggle('active', showNext);
      guard?.hostI18n?.scanNow?.();
      appendLog('[AUXILIARY PANE] auxiliary-pane & artifact-view -> ' + (showNext ? 'VISIBLE' : 'HIDDEN'));
    });

    document.getElementById('btn-toggle-browser-hole').addEventListener('click', (ev) => {
      const active = document.body.getAttribute('data-has-browser-hole') === 'true';
      if (active) {
        document.body.removeAttribute('data-has-browser-hole');
        simBrowserHole.hidden = true;
      } else {
        document.body.setAttribute('data-has-browser-hole', 'true');
        simAuxPane.hidden = false;
        simBrowserHole.hidden = false;
      }
      ev.currentTarget.classList.toggle('active', !active);
      document.getElementById('btn-toggle-aux-pane').classList.toggle('active', !simAuxPane.hidden);
      appendLog('[BROWSER HOLE] data-has-browser-hole=' + (!active ? 'true' : 'unset'));
    });

    document.getElementById('btn-composer-slash').addEventListener('click', () => {
      composer.focus();
      composer.value = '//';
      if (typeof composer.setSelectionRange === 'function') composer.setSelectionRange(2, 2);
      composer.dispatchEvent(new Event('input', { bubbles: true }));
      appendLog('[PROMPT LIBRARY] 已在输入框填入 "//" 并派发 input 事件触发斜杠速填');
    });

    document.getElementById('btn-composer-ime').addEventListener('click', () => {
      const ed = document.getElementById('sim-rich-composer');
      ed.focus();
      try {
        ed.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: 'zhong' }));
      } catch {
        ed.dispatchEvent(new Event('compositionstart', { bubbles: true }));
      }
      setTimeout(() => {
        try {
          ed.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '中文组词' }));
        } catch {
          ed.dispatchEvent(new Event('compositionend', { bubbles: true }));
        }
        appendLog('[IME GUARD] 已模拟 compositionstart -> compositionend 中文组词避让完成');
      }, 280);
    });

    // Quick 10-language switcher buttons
    document.querySelectorAll('[data-sim-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const loc = btn.getAttribute('data-sim-lang');
        hostLangSel.value = loc;
        hostLangSel.dispatchEvent(new Event('change'));
      });
    });

    // Live streaming thought translation (streaming marker -> completion -> chunks) + error retry demo
    document.getElementById('btn-sim-stream-thought').addEventListener('click', async () => {
      const cur = guard.getConfig();
      if (!cur.modules?.thoughtTranslate) {
        guard.updateConfig({ modules: { ...cur.modules, thoughtTranslate: true } });
      }
      const tp = document.querySelector('[data-testid="thinking-panel"]');
      const tb = tp?.querySelector?.('[data-testid="thinking-collapsible-trigger"]');
      if (!tp || !guard.thoughtTranslator) return;
      if (tb) {
        tb.textContent = 'Thinking...';
        guard.thoughtTranslator.scanNow();
        await new Promise((r) => setTimeout(r, 120));
        tb.textContent = 'Thought for 5s';
        guard.thoughtTranslator.scanNow();
      }
      const translatePromise = guard.thoughtTranslator.translatePanel(tp, { force: true });
      await new Promise((r) => setTimeout(r, 60));
      const settleSimTranslate = (reqId, payload) => {
        const entry = reqId ? simPendingTranslates.get(reqId) : null;
        if (!entry) return;
        clearTimeout(entry.timer);
        simPendingTranslates.delete(reqId);
        entry.resolve?.(payload);
      };
      const reqId = Array.from(simPendingTranslates.keys()).pop();
      if (reqId) {
        const tgt = String(guard.getConfig().hostI18nLocale || document.documentElement.getAttribute('data-ag-sag-lang') || 'zh-CN');
        const chunk1 = tgt === 'ru'
          ? 'Проверяю защиту от дребезга наблюдателя…'
          : '正在检查跨分屏输入框的…';
        const chunk2 = tgt === 'ru'
          ? 'Проверяю защиту от дребезга наблюдателя в разделённых окнах…'
          : '正在检查跨分屏输入框的监听防抖机制…';
        const finalTxt = tgt === 'ru'
          ? 'Проверяю защиту от дребезга наблюдателя в разделённых окнах, чтобы исключить пересчёт макета во время потокового вывода.'
          : '正在检查跨分屏输入框的监听防抖机制，避免流式输出期间触发布局重算。';
        guard.thoughtTranslator.applyStreamChunk(reqId, chunk1);
        await new Promise((r) => setTimeout(r, 120));
        guard.thoughtTranslator.applyStreamChunk(reqId, chunk2);
        await new Promise((r) => setTimeout(r, 120));
        settleSimTranslate(reqId, { ok: true, data: { translated: finalTxt, engine: 'mt' } });
      }
      await translatePromise;
      appendLog('[STREAM THOUGHT] 思考链由 Thinking... 转入 Thought for 5s，分段流式译文渲染完成');
    });

    document.getElementById('btn-sim-translate-err').addEventListener('click', async () => {
      const cur = guard.getConfig();
      if (!cur.modules?.thoughtTranslate) {
        guard.updateConfig({ modules: { ...cur.modules, thoughtTranslate: true } });
      }
      const tp = document.querySelector('[data-testid="thinking-panel"]');
      if (!tp || !guard.thoughtTranslator) return;
      const before = new Set(simPendingTranslates.keys());
      const translatePromise = guard.thoughtTranslator.translatePanel(tp, { force: true });
      await new Promise((r) => setTimeout(r, 40));
      const reqId = Array.from(simPendingTranslates.keys()).find((k) => !before.has(k));
      if (reqId) {
        const entry = simPendingTranslates.get(reqId);
        clearTimeout(entry?.timer);
        simPendingTranslates.delete(reqId);
        entry?.resolve?.({ ok: false, error: 'HTTP 401 Unauthorized: invalid API key' });
      }
      await translatePromise;
      appendLog('[THOUGHT TRANSLATE ERROR] 已触发 401 本土化错误提示卡片（支持一键重试）');
    });

    document.getElementById('btn-sim-stream-race').addEventListener('click', async () => {
      const cur = guard.getConfig();
      if (!cur.modules?.thoughtTranslate) {
        guard.updateConfig({ modules: { ...cur.modules, thoughtTranslate: true } });
      }
      const tp = document.querySelector('[data-testid="thinking-panel"]');
      if (!tp || !guard.thoughtTranslator) return;
      const beforeKeys = new Set(simPendingTranslates.keys());
      const pendingPromise = guard.thoughtTranslator.translatePanel(tp, { force: true });
      await new Promise((r) => setTimeout(r, 40));
      const staleReqId = Array.from(simPendingTranslates.keys()).find((k) => !beforeKeys.has(k)) || '';
      const appliedBeforeSwitch = staleReqId
        ? guard.thoughtTranslator.applyStreamChunk(staleReqId, '切前合法分片 · ')
        : false;
      // Switch to another session while same requestId is still pending!
      renderConversation('aaaaaaaa-1111-4111-8111-111111111111');
      await guard.evaluateNow();
      const appliedAfterSwitch = staleReqId ? guard.thoughtTranslator.applyStreamChunk(staleReqId, '旧会话迟到分片不应污染此处') : false;
      const entry = staleReqId ? simPendingTranslates.get(staleReqId) : null;
      if (staleReqId) {
        clearTimeout(entry?.timer);
        simPendingTranslates.delete(staleReqId);
      }
      entry?.resolve?.({ ok: true, data: { translated: 'stale', engine: 'mt' } });
      await pendingPromise;
      window.__agSagStreamRaceResult = { staleReqId, appliedBeforeSwitch, appliedAfterSwitch };
      appendLog(
        '[STREAM RACE GUARD] 切会话前接收=' + appliedBeforeSwitch +
        ' -> 切会话后推入同 reqId 分片=' + appliedAfterSwitch + ' (期望 true -> false)'
      );
    });

    // Obsidian Prism full coexistence simulation (Open Shadow DOM #ag-prism-pulse-bar -> #context-card + #ag-cs-settings-sec + .ag-cs-nav-outline-trigger)
    let simPrismCoexistOn = false;
    document.getElementById('btn-toggle-prism-coexist').addEventListener('click', async () => {
      const stage = document.getElementById('sim-prism-host-stage');
      simPrismCoexistOn = !simPrismCoexistOn;
      if (simPrismCoexistOn) {
        document.documentElement.setAttribute('data-ag-cs-style', '1');
        document.documentElement.setAttribute('data-ag-cs-theme', 'obsidian');
        while (stage.firstChild) stage.removeChild(stage.firstChild);

        const prismSet = document.createElement('div');
        prismSet.id = 'ag-cs-settings-sec';
        const modGrp = document.createElement('div');
        modGrp.setAttribute('data-ag-cs-group', 'modules');
        const h = document.createElement('div');
        h.textContent = 'Obsidian Prism Modules Host';
        modGrp.appendChild(h);
        prismSet.appendChild(modGrp);
        stage.appendChild(prismSet);

        const pulseBar = document.createElement('div');
        pulseBar.id = 'ag-prism-pulse-bar';
        const sr = pulseBar.attachShadow({ mode: 'open' });
        const st = document.createElement('style');
        st.textContent = '#context-card{border:1px solid rgba(148,163,184,.28);border-radius:10px;padding:8px 10px;background:rgba(17,24,39,.9);color:#eef1f7;font-size:11.5px;margin:8px 0;}';
        const ctxCard = document.createElement('div');
        ctxCard.id = 'context-card';
        const qTxt = document.createElement('div');
        qTxt.id = 'ag-prism-quota-5h';
        qTxt.textContent = 'Prism 5h 86% · Weekly 91%';
        ctxCard.appendChild(qTxt);
        sr.appendChild(st);
        sr.appendChild(ctxCard);
        stage.appendChild(pulseBar);

        const navTrig = document.createElement('button');
        navTrig.type = 'button';
        navTrig.className = 'ag-cs-nav-outline-trigger ctl';
        navTrig.textContent = 'Prism Outline ☰';
        stage.appendChild(navTrig);

        window.__agPrismMetricsBridge = {
          readSnapshot: () => ({
            usedFraction: Number(slider.value) / 100,
            usedTokens: Math.round((Number(slider.value) / 100) * 512000),
            maxTokens: 512000,
            quota: { groups: [{ id: 'gemini', fiveHour: { remainingPct: 86, resetInMs: 4200000 }, weekly: { remainingPct: 91, resetInMs: 360000000 } }] },
          }),
        };
      } else {
        document.documentElement.removeAttribute('data-ag-cs-style');
        document.documentElement.removeAttribute('data-ag-cs-theme');
        delete window.__agPrismMetricsBridge;
        while (stage.firstChild) stage.removeChild(stage.firstChild);
      }
      document.getElementById('btn-toggle-prism-coexist').classList.toggle('active', simPrismCoexistOn);
      guard.readingNav?.sync?.();
      guard.prismBridge?.sync?.();
      await guard.evaluateNow();
      refreshModuleHuds();
      appendLog('[PRISM COEXIST] ' + (simPrismCoexistOn ? '已开启 Prism 共存态：胶囊嵌入 Shadow DOM，设置嵌入 #ag-cs-settings-sec，阅读导轨已让位' : '已退出 Prism 共存态，恢复独立界面'));
    });

    // 4-Scenario Combo Verification Controls (shared with Node regression suite)
    (${registerWorkbenchScenarios.toString()})({
      doc: document,
      win: window,
      guard,
      hostLangSel,
      themeStudioSel,
      simMainPane,
      simNov,
      renderConversation,
      pushSimNovState,
      refreshModuleHuds,
      appendLog,
      getActiveCid: () => activeCid,
      getSimPrismCoexistOn: () => simPrismCoexistOn,
      simDispatchedQueueIds,
      triggerStreamThought: () => document.getElementById('btn-sim-stream-thought')?.click?.(),
    });
  </script>
</body>
</html>`;
}
