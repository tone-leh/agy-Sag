// agy-Sag — Theme-Adaptive Zero-:has() Stylesheet (UMD)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.__agSgStyles = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  const STYLE_ID = 'ag-sg-core-css';

  // Zero :has(), pure host CSS variables for automatic Native & Obsidian Prism 4-theme integration
  const CORE_CSS = `
.ag-sg-banner,.ag-sg-recovery-bar,.ag-sg-draft-bar{position:relative;box-sizing:border-box;width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:nowrap;margin:0 0 10px 0;padding:6px 10px;border-radius:10px;border:1px solid var(--border,rgba(148,163,184,.24));backdrop-filter:blur(12px);box-shadow:0 4px 16px -6px rgba(15,23,42,.12);z-index:30;transition:opacity 160ms ease,transform 160ms ease,border-color 160ms ease;}
.ag-sg-banner{container-type:inline-size;flex-wrap:wrap;gap:6px 10px;}
.ag-sg-banner .ag-sg-left{min-width:150px;flex:1 1 200px;}
.ag-sg-banner .ag-sg-actions{margin-left:auto;}
.ag-sg-banner[hidden],.ag-sg-recovery-bar[hidden],.ag-sg-draft-bar[hidden]{display:none!important;}
.ag-sg-banner[data-severity="overflow"]{border-color:color-mix(in srgb,var(--error,#ef4444) 42%,var(--border,rgba(148,163,184,.24)));}
.ag-sg-banner[data-severity="countdown"]{border-color:color-mix(in srgb,var(--primary,#2563eb) 36%,var(--border,rgba(148,163,184,.24)));}
.ag-sg-banner[data-severity="stall"]{border-color:color-mix(in srgb,var(--warning,#f59e0b) 44%,var(--border,rgba(148,163,184,.24)));}
.ag-sg-left{display:flex;align-items:center;gap:7px;min-width:0;flex:1 1 auto;}
.ag-sg-dot,.ag-sg-recovery-dot,.ag-sg-draft-dot{width:6px;height:6px;border-radius:999px;flex:0 0 auto;background:var(--warning,#f59e0b);}
.ag-sg-banner[data-severity="overflow"] .ag-sg-dot{background:var(--error,#ef4444);}
.ag-sg-banner[data-severity="countdown"] .ag-sg-dot{background:var(--primary,#2563eb);}
.ag-sg-banner[data-severity="stall"] .ag-sg-dot{background:var(--warning,#f59e0b);}
.ag-sg-msg{font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ag-sg-focus-tag{flex:0 0 auto;padding:2px 7px;border-radius:999px;border:1px solid color-mix(in srgb,var(--primary,#2563eb) 45%,transparent);background:color-mix(in srgb,var(--primary,#2563eb) 14%,transparent);color:var(--primary,#2563eb);font:600 11px/1.3 Inter,system-ui,-apple-system,sans-serif;white-space:nowrap;}
.ag-sg-focus-tag[hidden]{display:none!important;}
.ag-sg-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex:0 0 auto;}
.ag-sg-btn{appearance:none;min-height:28px;border:1px solid var(--border,rgba(148,163,184,.28));background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.14)) 75%,transparent);color:var(--foreground,#eef1f7);border-radius:8px;padding:4px 10px;font:500 12px/1.3 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;cursor:pointer;white-space:nowrap;transition:background 130ms ease,border-color 130ms ease,opacity 130ms ease;}
.ag-sg-btn:hover:not(:disabled){background:color-mix(in srgb,var(--foreground,#eef1f7) 10%,transparent);border-color:color-mix(in srgb,var(--foreground,#eef1f7) 26%,transparent);}
.ag-sg-btn:disabled{opacity:.48;cursor:not-allowed;}
.ag-sg-btn-primary{background:var(--primary,#2563eb);border-color:color-mix(in srgb,var(--primary,#2563eb) 85%,#fff);color:var(--primary-foreground,#ffffff);font-weight:600;}
.ag-sg-btn-primary:hover:not(:disabled){filter:brightness(1.08);background:var(--primary,#2563eb);}
.ag-sg-btn-icon{padding:4px 7px;min-width:28px;text-align:center;}
.ag-sg-toast{width:100%;font-size:11.5px;color:var(--muted-foreground,#94a3b8);padding-top:2px;}
.ag-sg-toast[hidden]{display:none!important;}
.ag-sg-toast[data-tone="warn"]{color:var(--warning,#f59e0b);}
.ag-sg-toast[data-tone="ok"]{color:var(--success,#34d399);}
.ag-sg-recovery-bar{z-index:29;}
.ag-sg-recovery-dot{background:var(--success,#10b981);}
.ag-sg-draft-bar{z-index:28;}
.ag-sg-draft-dot{background:var(--primary,#2563eb);}
.ag-sg-pill-wrap{position:relative;display:flex;align-items:center;flex:none;margin:0 4px;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei UI",sans-serif;}
.ag-sg-status-pill{appearance:none;display:inline-flex;align-items:center;height:26px;padding:0 9px;border-radius:8px;border:1px solid transparent;background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.14)) 72%,transparent);color:var(--foreground,#0f172a);font:500 12px/1 sans-serif;font-family:inherit;font-variant-numeric:tabular-nums;cursor:pointer;white-space:nowrap;transition:background 140ms ease,border-color 140ms ease;}
.ag-sg-status-pill:hover,.ag-sg-status-pill[aria-expanded="true"]{background:var(--secondary,rgba(148,163,184,.2));border-color:var(--border,rgba(148,163,184,.26));}
.ag-sg-status-card{position:absolute;right:0;bottom:calc(100% + 10px);width:min(360px,calc(100vw - 24px));max-height:min(74vh,520px);display:flex;flex-direction:column;overflow:hidden;outline:none;border-radius:14px;border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.28)) 80%,rgba(255,255,255,.16));background:color-mix(in srgb,var(--popover,var(--card,#ffffff)) 96%,transparent);backdrop-filter:blur(18px) saturate(1.35);-webkit-backdrop-filter:blur(18px) saturate(1.35);color:var(--foreground,#0f172a);box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 20px 46px -14px rgba(15,23,42,.34),0 4px 12px rgba(15,23,42,.12);font:12.5px/1.45 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei UI",sans-serif;z-index:9990;}
.ag-sg-status-card[data-portal="1"]{position:fixed;right:auto;bottom:auto;margin:0;z-index:9996;}
.ag-sg-status-card[hidden]{display:none!important;}
.ag-sg-card-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:nowrap;gap:8px;padding:10px 14px 9px;border-bottom:1px solid var(--border,rgba(148,163,184,.2));flex:0 0 auto;}
.ag-sg-card-head-right{display:inline-flex;align-items:center;gap:6px;flex:0 0 auto;}
.ag-sg-card-close{appearance:none;display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:7px;border:1px solid transparent;background:transparent;color:var(--sag-muted,var(--muted-foreground,#94a3b8));font:600 15px/1 sans-serif;cursor:pointer;}
.ag-sg-card-close:hover{background:color-mix(in srgb,var(--foreground,#eef1f7) 10%,transparent);color:var(--foreground,#eef1f7);}
.ag-sg-card-body{flex:1 1 auto;min-height:0;overflow:auto;}
.ag-sg-card-title{font-size:14px;font-weight:600;letter-spacing:-.01em;}
.ag-sg-card-meta,.ag-sag-qtime,.ag-sag-ctx-readout span{color:var(--sag-muted,var(--muted-foreground,#94a3b8));font-size:11.5px;}
.ag-sg-pill-wrap[data-overlay]{position:absolute;width:max-content;z-index:26;margin:0;}
.ag-sg-pill-host-rel{position:relative;}
.ag-sg-pill-wrap[data-row]{justify-content:flex-end;width:100%;max-width:100%;overflow:hidden;box-sizing:border-box;}
.ag-sg-pill-wrap[data-row] .ag-sg-status-pill{max-width:100%;overflow:hidden;text-overflow:ellipsis;}
.ag-sg-status-pill[data-compact="1"] .ag-sag-hud-seg:not([data-keep]),.ag-sg-status-pill[data-compact="2"] .ag-sag-hud-seg:not([data-keep]){display:none;}
.ag-sg-status-pill[data-compact="2"]{padding:0 7px;font-size:11.5px;}
.ag-sag-qsec,.ag-sag-ctx-row,.ag-sg-card-choice{padding:10px 14px;}
.ag-sag-qsec{display:grid;gap:10px;}
.ag-sag-qempty{padding:8px 10px;border-radius:9px;border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.22)) 75%,transparent);background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.12)) 55%,transparent);font-size:12px;line-height:1.45;color:var(--foreground,#eef1f7);}
.ag-sag-qlocal{font-size:11.5px;color:var(--sag-muted,var(--muted-foreground,#94a3b8));line-height:1.45;padding:0 2px;}
.ag-sag-qrow{display:grid;grid-template-columns:1fr auto;gap:2px 8px;align-items:baseline;}
.ag-sag-qval,.ag-sag-qtime{text-align:right;font-variant-numeric:tabular-nums;}
.ag-sag-qtime,.ag-sag-qrow .ag-sag-quota-bar{grid-column:1/-1;}
.ag-sag-qtabs{display:flex;flex-wrap:wrap;gap:3px;}
.ag-sag-qtab{appearance:none;border:1px solid transparent;background:transparent;color:inherit;border-radius:6px;padding:3px 5px;font:inherit;cursor:pointer;}
.ag-sag-qtab[aria-pressed="true"]{border-color:var(--border);background:var(--secondary);}
.ag-sag-ctx-row{display:flex;align-items:center;gap:12px;border-top:1px solid var(--border,rgba(148,163,184,.2));}
.ag-sag-ctx-readout{display:grid;gap:2px;}
.ag-sg-vt{position:relative;box-sizing:border-box;width:28px;height:64px;flex:none;overflow:hidden;border-radius:8px 8px 10px 10px;border:1px solid var(--border,#8995a7);background:var(--secondary,transparent);}
.ag-sg-vt::after{content:"";position:absolute;inset:5px auto 6px 3px;width:2px;background:linear-gradient(#fff8,transparent);pointer-events:none;}
.ag-sg-vf{position:absolute;inset:0;color:var(--primary,#2563eb);background:linear-gradient(currentColor,color-mix(in srgb,currentColor 60%,#10182b) var(--sag-liquid,100%));border-top:1px solid #fff9;}
.ag-sg-vf[data-tone="warn"]{color:var(--warning,#d97706);}
.ag-sg-vf[data-tone="danger"]{color:var(--error,#dc2626);}
.ag-sg-vf[data-motion]::before{content:"";position:absolute;inset:0 0 auto;height:2px;background:linear-gradient(90deg,transparent,#fff9,transparent);animation:ag-sg-water .8s ease-out both;}
@keyframes ag-sg-water{0%{transform:translate(-45%,1px)}45%{transform:translate(0,-1px)}100%{transform:translate(45%,0);opacity:0}}
.ag-sg-vth{position:absolute;inset:auto 2px 0;height:1px;background:var(--warning,#d97706);}
.ag-sg-card-choice{display:flex;flex-wrap:wrap;gap:6px;border-top:1px solid var(--border);}
.ag-sg-card-choice>div{flex:0 0 100%;}
.ag-sag-qtab:focus-visible,.ag-sag-card-details-sum:focus-visible,.ag-sg-card-close:focus-visible{outline:2px solid var(--primary,#2563eb);outline-offset:1px;}
.ag-sag-card-details{border-top:1px solid var(--border,rgba(148,163,184,.18));}
.ag-sag-card-details-sum{list-style:none;display:flex;align-items:center;justify-content:space-between;cursor:pointer;padding:8px 14px;font-size:11.5px;color:var(--sag-muted,var(--muted-foreground,#64748b));user-select:none;}
.ag-sag-card-details-sum::after{content:"▸";font-size:10px;opacity:.75;}
.ag-sag-card-details[open] .ag-sag-card-details-sum::after{content:"▾";}
.ag-sag-card-details-sum:hover{color:var(--foreground,#0f172a);}
.ag-sag-card-details-body{display:flex;flex-direction:column;gap:6px;padding:0 14px 10px;}
.ag-sag-card-details-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;}
.ag-sg-card-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-start;gap:6px;padding:9px 14px 11px;border-top:1px solid var(--border,rgba(148,163,184,.2));flex:0 0 auto;}
.ag-sg-card-foot .ag-sg-btn{flex:0 0 auto;min-height:30px;padding:5px 10px;font-size:12px;line-height:1.3;}
.ag-sg-card-foot [data-ag-sg-card-act="open-settings"]{margin-left:auto;}
.ag-sg-set-section{margin-top:12px;display:flex;flex-direction:column;gap:6px;}
.ag-sg-set-subhead{display:flex;align-items:center;justify-content:space-between;gap:8px;}
.ag-sg-set-row-inner{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 0;}
.ag-sg-set-text{display:flex;flex-direction:column;gap:2px;min-width:160px;}
.ag-sg-set-row-title{font-size:12.5px;font-weight:500;color:var(--foreground,#0f172a);}
.ag-sg-set-row-desc{font-size:11px;line-height:1.4;color:var(--muted-foreground,#64748b);}
.ag-sg-mod-guide{display:flex;flex-direction:column;gap:4px;margin-top:8px;padding:8px 10px;border-radius:8px;background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.12)) 58%,transparent);border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.2)) 65%,transparent);}
.ag-sg-mod-guide-item{display:flex;align-items:baseline;gap:6px;font-size:11px;line-height:1.45;color:var(--muted-foreground,#64748b);}
.ag-sg-mod-guide-dot{width:5px;height:5px;border-radius:999px;flex:0 0 auto;align-self:center;background:color-mix(in srgb,var(--muted-foreground,#94a3b8) 45%,transparent);}
.ag-sg-mod-guide-item[data-active="1"] .ag-sg-mod-guide-dot{background:var(--primary,#3186ff);}
.ag-sg-mod-guide-name{flex:0 0 auto;font-weight:600;color:var(--foreground,#0f172a);opacity:.72;}
.ag-sg-mod-guide-item[data-active="1"] .ag-sg-mod-guide-name{opacity:1;}
.ag-sg-mod-guide-desc{min-width:0;}
.ag-sg-set-input{margin:0 0 8px 0;box-sizing:border-box;}
.ag-sg-native-section{margin-top:18px;display:flex;flex-direction:column;gap:8px;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei UI",sans-serif;}
.ag-sg-native-heading{margin:0;font-size:13px;font-weight:600;color:var(--foreground,#0f172a);}
.ag-sg-native-card{border-radius:12px;border:1px solid var(--border,rgba(148,163,184,.24));background:var(--card,transparent);padding:0 14px;}
.ag-sg-native-card .ag-sg-set-row + .ag-sg-set-row{border-top:1px solid var(--border,rgba(148,163,184,.18));}
.ag-sg-bm-star{position:relative;appearance:none;flex:0 0 auto;align-self:center;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:4px;margin:0;border-radius:6px;border:0;background:transparent;color:var(--muted-foreground,#64748b);font-size:13px;line-height:1;cursor:pointer;pointer-events:auto;transition:color 120ms ease,background 120ms ease,opacity 120ms ease;}
.ag-sg-bm-star svg{display:block;width:16px;height:16px;flex:0 0 auto;}
.ag-sg-bm-star:hover{color:var(--secondary-foreground,var(--foreground,#0f172a));}
.ag-sg-bm-star[data-starred="1"]{color:var(--warning,#f59e0b);}
.ag-sg-bm-star[data-starred="1"]:hover{color:var(--warning,#d97706);background:color-mix(in srgb,var(--warning,#f59e0b) 10%,transparent);}
.ag-sg-bm-star[data-tip]:hover::after{content:attr(data-tip);position:absolute;right:0;top:calc(100% + 6px);padding:4px 8px;border-radius:6px;background:var(--popover,var(--foreground,#0f172a));color:var(--popover-foreground,var(--background,#f8fafc));border:1px solid var(--border,rgba(148,163,184,.22));box-shadow:0 6px 18px -4px rgba(15,23,42,.22);font:500 11px/1.3 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei UI",sans-serif;white-space:nowrap;pointer-events:none;z-index:55;}
.ag-sg-bm-dock{position:sticky;top:6px;height:0;overflow:visible;display:flex;justify-content:flex-end;margin-right:42px;max-width:100%;box-sizing:border-box;pointer-events:none;z-index:26;}
.ag-sg-bm-dock[hidden]{display:none!important;}
.ag-sg-bm-dock-inner{position:relative;pointer-events:auto;display:inline-flex;flex-direction:column;align-items:flex-end;max-width:100%;min-width:0;}
.ag-sg-bm-chip{appearance:none;display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;border:1px solid color-mix(in srgb,var(--warning,#f59e0b) 50%,var(--border,rgba(148,163,184,.28)));background:color-mix(in srgb,var(--card,#141720) 92%,var(--warning,#f59e0b) 8%);color:var(--warning,#f59e0b);font:600 11px/1.3 Inter,system-ui,-apple-system,sans-serif;font-variant-numeric:tabular-nums;cursor:pointer;box-shadow:0 6px 18px -6px rgba(0,0,0,.35);transition:transform 120ms ease,border-color 120ms ease,background 120ms ease;}
.ag-sg-bm-chip:hover{transform:translateY(-1px);border-color:color-mix(in srgb,var(--warning,#f59e0b) 72%,var(--border,rgba(148,163,184,.3)));}
.ag-sg-bm-drawer{position:fixed;top:40px;right:12px;width:min(304px,calc(100vw - 24px));max-width:calc(100vw - 24px);max-height:min(340px,calc(100vh - 60px));display:flex;flex-direction:column;gap:6px;padding:10px;z-index:65;box-sizing:border-box;}
.ag-sg-bm-drawer[hidden]{display:none!important;}
.ag-sg-bm-drawer-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:11.5px;font-weight:600;padding-bottom:4px;border-bottom:1px solid var(--border,rgba(148,163,184,.2));}
.ag-sg-bm-drawer-head span,.ag-sg-bm-foot button{white-space:nowrap;}
.ag-sg-bm-list{display:flex;flex-direction:column;gap:4px;overflow:auto;max-height:210px;scrollbar-width:thin;scrollbar-color:var(--sag-scroll-thumb,rgba(148,163,184,.36)) transparent;}
.ag-sg-bm-row{display:flex;align-items:center;gap:4px;padding:3px 5px;border-radius:8px;border:1px solid var(--border,rgba(148,163,184,.18));background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.12)) 65%,transparent);color:var(--foreground,#eef1f7);transition:border-color 120ms ease,background 120ms ease;}
.ag-sg-bm-row:hover{border-color:color-mix(in srgb,var(--warning,#f59e0b) 55%,transparent);background:color-mix(in srgb,var(--warning,#f59e0b) 10%,transparent);}
.ag-sg-bm-item{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:6px;appearance:none;border:0;background:transparent;color:inherit;text-align:left;padding:2px;cursor:pointer;font:11.5px/1.35 Inter,system-ui,-apple-system,sans-serif;}
.ag-sg-bm-num{flex:0 0 auto;font-weight:600;font-variant-numeric:tabular-nums;color:var(--warning,#f59e0b);}
.ag-sg-bm-snippet{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ag-sg-bm-unstar{appearance:none;border:0;background:transparent;color:var(--muted-foreground,#94a3b8);cursor:pointer;padding:2px 5px;font-size:12px;line-height:1;flex:0 0 auto;}
.ag-sg-bm-unstar:hover{color:var(--error,#ef4444);}
.ag-sg-bm-foot{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:6px;padding-top:6px;border-top:1px solid var(--border,rgba(148,163,184,.2));}
[data-ag-sg-pulse="1"]{outline:2px solid color-mix(in srgb,var(--warning,#f59e0b) 80%,transparent)!important;outline-offset:2px!important;transition:outline-color 220ms ease!important;}
.ag-sg-vault-overlay{position:fixed;inset:0;background:rgba(2,6,23,.58);display:flex;align-items:center;justify-content:center;padding:18px;z-index:90;}
.ag-sg-vault-overlay[hidden]{display:none!important;}
.ag-sg-vault-modal{width:min(640px,100%);max-height:min(78vh,620px);display:flex;flex-direction:column;gap:10px;padding:14px 16px;}
.ag-sg-vault-head{display:flex;align-items:center;justify-content:space-between;gap:8px;}
.ag-sg-vault-title{font-size:13.5px;font-weight:600;}
.ag-sg-vault-stats{font-size:11px;color:var(--muted-foreground,#94a3b8);}
.ag-sg-vault-search{width:100%;padding:7px 10px;border-radius:9px;border:1px solid var(--border,rgba(148,163,184,.28));background:var(--background,#0b0d13);color:var(--foreground,#eef1f7);font:12px/1.4 Inter,system-ui,-apple-system,sans-serif;outline:none;}
.ag-sg-vault-search:focus{border-color:color-mix(in srgb,var(--primary,#2563eb) 65%,transparent);}
.ag-sg-vault-body{flex:1 1 auto;overflow:auto;display:flex;flex-direction:column;gap:8px;min-height:120px;scrollbar-width:thin;scrollbar-color:var(--sag-scroll-thumb,rgba(148,163,184,.36)) transparent;}
.ag-sg-vault-body::-webkit-scrollbar,.ag-sg-bm-list::-webkit-scrollbar,.ag-sag-rnav-outline-list::-webkit-scrollbar,.ag-sag-mermaid-stage::-webkit-scrollbar{width:6px;height:6px;}
.ag-sg-vault-body::-webkit-scrollbar-thumb,.ag-sg-bm-list::-webkit-scrollbar-thumb,.ag-sag-rnav-outline-list::-webkit-scrollbar-thumb,.ag-sag-mermaid-stage::-webkit-scrollbar-thumb{background:var(--sag-scroll-thumb,rgba(148,163,184,.36));border-radius:999px;}
.ag-sg-vault-empty{padding:28px 12px;text-align:center;color:var(--muted-foreground,#94a3b8);font-size:12px;}
.ag-sg-vault-card{border:1px solid var(--border,rgba(148,163,184,.22));border-radius:10px;padding:9px 11px;background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.1)) 55%,transparent);display:flex;flex-direction:column;gap:6px;}
.ag-sg-vault-card-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;font-weight:600;}
.ag-sg-vault-cid{font-family:ui-monospace,SFMono-Regular,monospace;font-size:10.5px;color:var(--muted-foreground,#94a3b8);font-weight:400;}
.ag-sg-vault-turn{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;padding:5px 7px;border-radius:7px;background:var(--card,#141720);border:1px solid var(--border,rgba(148,163,184,.16));font-size:11.5px;}
.ag-sg-vault-turn-text{flex:1 1 auto;min-width:0;word-break:break-word;}
.ag-sg-vault-reply{margin-top:3px;font-size:11px;color:var(--muted-foreground,#94a3b8);}
.ag-sg-vault-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:8px;border-top:1px solid var(--border,rgba(148,163,184,.2));}
.ag-sg-vault-foot [hidden]{display:none!important;}
.ag-sg-outline-bm-filter{margin-left:auto;font-size:10.5px;padding:2px 6px;}
.ag-sg-outline-bm-filter[aria-pressed="true"]{border-color:color-mix(in srgb,var(--warning,#f59e0b) 55%,transparent);color:var(--warning,#f59e0b);}
.ag-sg-outline-star{margin-left:auto;padding:0 4px;color:var(--muted-foreground,#94a3b8);cursor:pointer;}
.ag-sg-outline-star[data-starred="1"]{color:var(--warning,#f59e0b);}
.ag-sg-radar-bar{display:flex;align-items:center;gap:4px;padding:6px 8px;margin:0 0 6px 0;border-bottom:1px solid var(--border,rgba(148,163,184,.2));}
.ag-sg-radar-pill{appearance:none;flex:1 1 auto;border:1px solid var(--border,rgba(148,163,184,.22));background:transparent;color:var(--muted-foreground,#94a3b8);border-radius:999px;padding:3px 7px;font:500 11px/1.25 Inter,system-ui,-apple-system,sans-serif;font-variant-numeric:tabular-nums;cursor:pointer;white-space:nowrap;transition:background 130ms ease,border-color 130ms ease,color 130ms ease;}
.ag-sg-radar-pill[aria-pressed="true"]{background:color-mix(in srgb,var(--primary,#2563eb) 16%,transparent);border-color:color-mix(in srgb,var(--primary,#2563eb) 52%,transparent);color:var(--foreground,#eef1f7);font-weight:600;}
.ag-sg-radar-pill[data-has-alert="1"]{border-color:color-mix(in srgb,var(--warning,#f59e0b) 58%,transparent);color:var(--warning,#f59e0b);}
[data-ag-sg-radar-hidden="1"],[data-ag-sg-outline-hidden="1"]{display:none!important;}
@keyframes ag-sag-pulse{0%,100%{opacity:1;transform:scale(1);}
50%{opacity:.55;transform:scale(.88);}}
.ag-sag-suite-panel,.ag-sag-drawer,.ag-sg-pill-wrap,.ag-sag-pl-modal,.ag-sg-vault-modal,.ag-sg-bm-drawer,.ag-sag-rnav-rail,.ag-sag-rnav-outline,.ag-sag-code-bar{--sag-accent:var(--sag-theme-accent,var(--primary,#2563eb));--sag-link:var(--link,var(--sag-theme-accent,var(--primary,#60a5fa)));--sag-scroll-thumb:rgba(148,163,184,.36);--sag-bg:var(--popover,var(--card,#111827));--sag-fg:var(--foreground,#eef1f7);--sag-muted:var(--muted-foreground,#a8b3c7);--sag-success:#34d399;--sag-warning:#fbbf24;--sag-danger:#f87171;--sag-radius-card:12px;--sag-radius-item:9px;--sag-radius-btn:8px;--sag-radius-tab:7px;--sag-radius-badge:6px;--sag-radius-pill:999px;}
html:is([data-theme="light"],[data-ag-sag-theme-scheme="light"],[data-ag-sag-theme-colors="active"][data-ag-sag-theme-resolved="warm-paper"],[data-ag-cs-theme="crystal"]) :is(.ag-sag-suite-panel,.ag-sag-drawer,.ag-sg-pill-wrap,.ag-sag-pl-modal,.ag-sg-vault-modal,.ag-sg-bm-drawer,.ag-sag-rnav-rail,.ag-sag-rnav-outline,.ag-sag-code-bar){--sag-accent:var(--sag-theme-accent,var(--primary,#1d4ed8));--sag-link:var(--link,var(--sag-theme-accent,var(--primary,#1d4ed8)));--sag-scroll-thumb:rgba(71,85,105,.38);--sag-bg:var(--popover,var(--card,#ffffff));--sag-fg:var(--foreground,#0f172a);--sag-muted:var(--muted-foreground,#475569);--sag-success:#059669;--sag-warning:#b45309;--sag-danger:#dc2626;}
.ag-sag-suite-panel{margin-top:12px;border-radius:var(--sag-radius-card,12px);border:1px solid var(--border,rgba(148,163,184,.24));background:color-mix(in srgb,var(--foreground,#eef1f7) 4%,var(--card,transparent));box-shadow:0 6px 22px -12px rgba(15,23,42,.22);overflow:hidden;display:flex;flex-direction:column;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei UI",sans-serif;}
.ag-sag-fold-head{display:flex;align-items:center;gap:8px;width:100%;padding:11px 14px;border:0;background:transparent;color:var(--foreground,#172235);font:inherit;font-weight:600;cursor:pointer;text-align:left;}
.ag-sag-brand-badge{display:inline-flex;align-items:center;gap:6px;font-size:13.5px;font-weight:700;letter-spacing:-.015em;color:var(--foreground,#eef1f7);}
.ag-sag-live-dot{width:7px;height:7px;border-radius:999px;background:var(--success,#10b981);box-shadow:0 0 0 3px color-mix(in srgb,var(--success,#10b981) 20%,transparent);animation:ag-sag-pulse 2.6s ease-in-out infinite;flex:0 0 auto;}
.ag-sag-meta-pill{display:inline-flex;align-items:center;padding:2px 8px;border-radius:6px;border:1px dashed color-mix(in srgb,var(--border,rgba(148,163,184,.34)) 85%,transparent);background:transparent;color:var(--sag-muted,#a8b3c7);font-size:11.5px;font-weight:500;font-variant-numeric:tabular-nums;line-height:1.35;white-space:nowrap;}
.ag-sag-dual-dot{width:6px;height:6px;border-radius:999px;background:var(--primary,#2563eb);box-shadow:0 0 0 2px color-mix(in srgb,var(--primary,#2563eb) 28%,transparent);animation:ag-sag-pulse 2.2s ease-in-out infinite;}
.ag-sag-fold-body{padding:11px 13px 14px;display:flex;flex-direction:column;gap:11px;}
.ag-sag-fold-body[hidden]{display:none!important;}
.ag-sag-suite-sticky{display:flex;flex-direction:column;gap:8px;background:transparent;}
.ag-sag-drawer-body .ag-sag-suite-sticky{position:sticky;top:0;z-index:8;background:var(--popover,var(--card,#111927));margin:-10px -12px 2px;padding:10px 12px 9px;border-bottom:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.22)) 78%,transparent);}
.ag-sag-topdeck{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:9px 11px;border-radius:10px;border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.22)) 78%,transparent);background:color-mix(in srgb,var(--foreground,#eef1f7) 3%,var(--card,transparent));}
.ag-sag-subtabs{display:flex;align-items:center;gap:4px;flex-wrap:wrap;padding:3px;border-radius:10px;border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.22)) 80%,transparent);background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.12)) 60%,var(--card,transparent));}
.ag-sag-subtab{appearance:none;flex:1 1 auto;min-height:30px;display:inline-flex;align-items:center;justify-content:center;gap:5px;border:1px solid transparent;background:transparent;color:var(--sag-muted,#a8b3c7);border-radius:7px;padding:5px 9px;font:500 12px/1.25 Inter,system-ui,-apple-system,sans-serif;cursor:pointer;white-space:nowrap;transition:background 140ms ease,color 140ms ease,border-color 140ms ease,box-shadow 140ms ease;}
.ag-sag-subtab:hover{color:var(--foreground,#0f172a);background:color-mix(in srgb,var(--foreground,#0f172a) 6%,transparent);}
.ag-sag-subtab[aria-pressed="true"]{background:color-mix(in srgb,var(--sag-accent,var(--primary,#2563eb)) 24%,var(--sag-bg,var(--card,#111827)));border-color:var(--sag-accent,var(--primary,#2563eb));color:var(--sag-fg,var(--foreground,#eef1f7));font-weight:600;box-shadow:0 2px 6px -2px rgba(15,23,42,.22);}
.ag-sag-search-wrap{display:flex;align-items:center;gap:6px;padding:2px 0 0;}
.ag-sag-search-input{flex:1 1 auto;min-width:0;min-height:32px;padding:6px 10px;border-radius:var(--sag-radius-btn,8px);border:1px solid var(--border,rgba(148,163,184,.3));background:color-mix(in srgb,var(--background,#0f172a) 72%,var(--sag-bg,transparent));color:var(--sag-fg,var(--foreground,#eef1f7));font:500 12px/1.35 Inter,system-ui,-apple-system,sans-serif;box-sizing:border-box;}
.ag-sag-search-input::placeholder{color:var(--sag-muted,#a8b3c7);opacity:1;}
.ag-sag-search-input:focus-visible{outline:2px solid var(--sag-accent,#2563eb);outline-offset:1px;}
.ag-sag-switch{appearance:none;position:relative;width:42px;height:24px;padding:0;border-radius:999px;border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.38)) 90%,transparent);background:color-mix(in srgb,var(--muted-foreground,#64748b) 32%,transparent);cursor:pointer;flex:0 0 auto;transition:background 150ms ease,border-color 150ms ease;}
.ag-sag-switch::after{content:'';position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:999px;background:#ffffff;box-shadow:0 1px 3px rgba(15,23,42,.32);transition:transform 150ms ease;}
.ag-sag-switch[aria-checked="true"]{background:var(--sag-accent,#2563eb);border-color:var(--sag-accent,#2563eb);}
.ag-sag-switch[aria-checked="true"]::after{transform:translateX(18px);}
.ag-sag-switch[data-risk="high"][aria-checked="true"]{background:var(--sag-warning,#fbbf24);border-color:var(--sag-warning,#fbbf24);}
.ag-sag-overview-group{display:flex;flex-direction:column;gap:7px;}
.ag-sag-group-title{font-size:11.5px;font-weight:700;letter-spacing:.02em;color:var(--sag-muted,#a8b3c7);padding:3px 2px 0;}
.ag-sag-mod-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(196px,1fr));gap:8px;}
.ag-sag-mod-card{display:flex;flex-direction:column;gap:6px;padding:10px 11px;border-radius:var(--sag-radius-item,9px);border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.24)) 82%,transparent);background:color-mix(in srgb,var(--foreground,#eef1f7) 2.5%,var(--card,transparent));}
.ag-sag-mod-card-head{display:flex;align-items:center;justify-content:space-between;gap:8px;}
.ag-sag-mod-card-title{font-size:12.5px;font-weight:600;color:var(--foreground,#eef1f7);}
.ag-sag-mod-card-desc{font-size:11.5px;line-height:1.45;color:var(--sag-muted,#a8b3c7);}
.ag-sag-mod-sub{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding-top:6px;margin-top:auto;border-top:1px dashed color-mix(in srgb,var(--border,rgba(148,163,184,.24)) 70%,transparent);font-size:11.5px;color:var(--sag-muted,#a8b3c7);}
.ag-sag-link-btn{appearance:none;border:0;background:transparent;color:var(--sag-link,#60a5fa);font:600 11.5px/1.3 Inter,system-ui,-apple-system,sans-serif;padding:3px 5px;border-radius:var(--sag-radius-badge,6px);cursor:pointer;}
.ag-sag-link-btn:hover{text-decoration:underline;}
.ag-sag-details{border-radius:var(--sag-radius-item,9px);border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.22)) 78%,transparent);background:color-mix(in srgb,var(--foreground,#eef1f7) 2%,var(--card,transparent));padding:8px 11px;}
.ag-sag-details summary{cursor:pointer;font-size:12px;font-weight:600;color:var(--sag-muted,#a8b3c7);user-select:none;}
.ag-sag-details[open] summary{margin-bottom:8px;color:var(--foreground,#eef1f7);}
.ag-sag-details-body{display:flex;flex-direction:column;gap:8px;}
.ag-sag-drawer-backdrop{position:fixed;inset:0;background:rgba(8,12,22,.48);backdrop-filter:blur(4px);z-index:9998;display:flex;justify-content:flex-end;}
.ag-sag-drawer-backdrop[hidden]{display:none!important;}
.ag-sag-drawer{width:min(440px,96vw);max-width:96vw;height:100%;display:flex;flex-direction:column;background:var(--popover,var(--card,#111927));color:var(--foreground,#eef3fa);border-left:1px solid var(--border,rgba(148,163,184,.26));box-shadow:-12px 0 36px rgba(2,6,23,.45);font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei UI",sans-serif;}
.ag-sag-drawer-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px;border-bottom:1px solid var(--border,rgba(148,163,184,.22));flex:0 0 auto;}
.ag-sag-drawer-head .ag-sg-btn{min-height:32px;padding:5px 12px;}
.ag-sag-drawer-body{flex:1 1 auto;overflow:auto;padding:10px 12px 18px;}
.ag-sag-drawer-body .ag-sag-suite-panel{margin:0;border:0;background:transparent;box-shadow:none;}
.ag-sag-drawer-body .ag-sag-fold-body{padding:0;}
.ag-sag-theme-summary{display:flex!important;flex-direction:row!important;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 12px;padding:10px 12px;border-radius:10px;border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.24)) 82%,transparent);background:color-mix(in srgb,var(--foreground,#eef1f7) 3%,var(--card,transparent));}
.ag-sag-theme-summary-text{display:flex;flex-direction:column;align-items:flex-start;gap:3px;min-width:0;flex:1 1 180px;}
.ag-sag-theme-preview{position:relative;display:grid;grid-template-columns:36px 1fr 34px;width:136px;height:52px;flex:none;overflow:hidden;border:1px solid var(--border,rgba(148,163,184,.36));border-bottom-width:4px;border-radius:8px;margin-inline-start:auto;box-shadow:0 4px 12px -6px rgba(2,6,23,.42);}
.ag-sag-theme-preview-col{display:flex;flex-direction:column;gap:4px;padding:6px 5px;min-width:0;box-sizing:border-box;}
.ag-sag-theme-preview-col + .ag-sag-theme-preview-col{border-inline-start:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.26)) 75%,transparent);}
.ag-sag-theme-preview-bar{display:block;height:4px;border-radius:999px;background:currentColor;opacity:.28;}
.ag-sag-theme-preview-pill{display:block;height:8px;width:62%;border-radius:999px;margin-top:auto;}
.ag-sag-theme-summary strong{font-size:13.5px;color:var(--foreground,#eef1f7);}
.ag-sag-theme-summary-text>span,.ag-sag-theme-summary>span{font-size:11.5px;color:var(--sag-muted,#a8b3c7);line-height:1.4;}
.ag-sag-field{display:grid;gap:5px;color:var(--foreground,#172235);}
.ag-sag-search-list{display:flex;flex-direction:column;gap:5px;width:100%;}
.ag-sag-search-row{appearance:none;width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:9px;border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.24)) 82%,transparent);background:color-mix(in srgb,var(--foreground,#eef1f7) 3%,var(--card,transparent));color:var(--foreground,#eef1f7);text-align:left;cursor:pointer;font-family:inherit;transition:border-color 120ms ease,background 120ms ease;}
.ag-sag-search-row:hover{border-color:color-mix(in srgb,var(--sag-accent,#2563eb) 58%,transparent);background:color-mix(in srgb,var(--sag-accent,#2563eb) 10%,var(--card,transparent));}
.ag-sag-search-row-main{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 auto;}
.ag-sag-search-row-title{font-size:12.5px;font-weight:600;color:var(--foreground,#eef1f7);}
.ag-sag-search-row-desc{font-size:11.5px;color:var(--sag-muted,#a8b3c7);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ag-sag-search-row-tab{flex:0 0 auto;padding:2px 8px;border-radius:999px;border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.28)) 85%,transparent);font-size:11px;font-weight:600;color:var(--sag-muted,#a8b3c7);white-space:nowrap;}
.ag-sag-search-empty{display:flex;flex-direction:column;gap:8px;padding:12px 10px;border-radius:9px;border:1px dashed color-mix(in srgb,var(--border,rgba(148,163,184,.28)) 82%,transparent);color:var(--sag-muted,#a8b3c7);font-size:12px;}
.ag-sag-search-hints{display:flex;flex-wrap:wrap;gap:6px;align-items:center;}
.ag-sag-hex-icon{width:15px;height:15px;flex:0 0 auto;display:inline-block;}
.ag-sag-pane{display:flex;flex-direction:column;gap:12px;}
.ag-sag-pane[hidden]{display:none!important;}
.ag-sag-group-card{display:flex;flex-direction:column;padding:4px 12px;border-radius:11px;border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.22)) 80%,transparent);background:color-mix(in srgb,var(--foreground,#eef1f7) 2%,var(--card,transparent));}
.ag-sag-group-card-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:9px 0 6px;border-bottom:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.18)) 75%,transparent);}
.ag-sag-group-card-head h4,.ag-sag-suite-title{margin:0;font-size:13px;font-weight:600;color:var(--foreground,#eef1f7);}
.ag-sag-suite-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding-top:4px;}
.ag-sag-suite-sub{font-size:11.5px;color:var(--sag-muted,#a8b3c7);line-height:1.45;}
.ag-sag-suite-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:11px 2px;border-bottom:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.18)) 72%,transparent);}
.ag-sag-group-card > .ag-sag-suite-row:last-child{border-bottom:0;}
.ag-sag-suite-row-stack{flex-direction:column;align-items:stretch;}
.ag-sag-suite-label{display:flex;flex-direction:column;gap:3px;min-width:150px;flex:1 1 auto;}
.ag-sag-suite-label strong{font-size:12.5px;font-weight:600;color:var(--foreground,#eef1f7);line-height:1.35;}
.ag-sag-suite-label span{font-size:11.5px;line-height:1.45;color:var(--sag-muted,#a8b3c7);}
.ag-sag-select{appearance:none;min-height:30px;border:1px solid var(--border,rgba(148,163,184,.3));background-color:var(--card,#ffffff);background-image:linear-gradient(45deg,transparent 50%,var(--sag-muted,#64748b) 50%),linear-gradient(135deg,var(--sag-muted,#64748b) 50%,transparent 50%);background-position:calc(100% - 14px) 50%,calc(100% - 9px) 50%;background-size:5px 5px,5px 5px;background-repeat:no-repeat;color:var(--foreground,#0f172a);border-radius:8px;padding:5px 26px 5px 10px;font:500 12px/1.3 Inter,system-ui,-apple-system,sans-serif;cursor:pointer;}
.ag-sag-ext-grid{display:flex;flex-wrap:wrap;gap:6px;align-items:center;}
.ag-sag-btn{appearance:none;min-height:30px;display:inline-flex;align-items:center;justify-content:center;gap:5px;border:1px solid var(--border,rgba(148,163,184,.3));background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.16)) 82%,transparent);color:var(--foreground,#eef1f7);border-radius:8px;padding:5px 11px;font:500 12px/1.3 Inter,system-ui,-apple-system,sans-serif;cursor:pointer;white-space:nowrap;transition:background 120ms ease,border-color 120ms ease,opacity 120ms ease;}
.ag-sag-btn:hover:not(:disabled){background:color-mix(in srgb,var(--foreground,#eef1f7) 11%,var(--secondary,rgba(148,163,184,.16)));border-color:color-mix(in srgb,var(--foreground,#eef1f7) 30%,transparent);}
.ag-sag-btn:disabled{opacity:.48;cursor:not-allowed;}
.ag-sag-btn-primary{background:var(--primary,#2563eb);border-color:color-mix(in srgb,var(--primary,#2563eb) 85%,#fff);color:var(--primary-foreground,#ffffff);font-weight:600;min-height:32px;}
.ag-sag-btn-primary:hover:not(:disabled){filter:brightness(1.08);background:var(--primary,#2563eb);}
.ag-sag-btn-danger{background:color-mix(in srgb,var(--error,#dc2626) 18%,var(--card,transparent));border-color:color-mix(in srgb,var(--error,#dc2626) 58%,transparent);color:var(--foreground,#eef1f7);font-weight:600;}
.ag-sag-seg-group{display:inline-flex;flex-wrap:wrap;align-items:center;gap:3px;padding:3px;border-radius:9px;border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.26)) 85%,transparent);background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.12)) 65%,var(--card,transparent));}
.ag-sag-seg-opt{appearance:none;min-height:28px;border:1px solid transparent;background:transparent;color:var(--sag-muted,#a8b3c7);border-radius:6px;padding:4px 10px;font:500 11.5px/1.25 Inter,system-ui,-apple-system,sans-serif;cursor:pointer;white-space:nowrap;transition:background 120ms ease,color 120ms ease,border-color 120ms ease;}
.ag-sag-seg-opt:hover{color:var(--foreground,#eef1f7);}
.ag-sag-seg-opt[aria-checked="true"]{background:color-mix(in srgb,var(--primary,#2563eb) 28%,var(--card,transparent));border-color:color-mix(in srgb,var(--primary,#2563eb) 78%,transparent);color:var(--foreground,#eef1f7);font-weight:600;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--primary,#2563eb) 26%,transparent);}
.ag-sag-seg-opt[data-risk="high"][aria-checked="true"]{background:color-mix(in srgb,var(--warning,#f59e0b) 24%,var(--card,transparent));border-color:color-mix(in srgb,var(--warning,#f59e0b) 78%,transparent);}
.ag-sag-num-wrap{display:inline-flex;align-items:center;gap:6px;min-height:30px;padding:0 9px;border-radius:8px;border:1px solid var(--border,rgba(148,163,184,.3));background:color-mix(in srgb,var(--background,#0f172a) 68%,var(--sag-bg,transparent));}
.ag-sag-num-input{appearance:textfield;width:54px;border:0;background:transparent;color:var(--foreground,#eef1f7);font:600 12px/1.3 Inter,system-ui,-apple-system,sans-serif;font-variant-numeric:tabular-nums;text-align:right;padding:4px 0;outline:none;}
.ag-sag-num-unit{font-size:11.5px;color:var(--sag-muted,#a8b3c7);white-space:nowrap;}
.ag-sag-confirm-box{display:flex;flex-direction:column;gap:8px;padding:10px 11px;border-radius:9px;border:1px solid color-mix(in srgb,var(--warning,#f59e0b) 56%,transparent);background:color-mix(in srgb,var(--warning,#f59e0b) 10%,var(--card,transparent));font-size:12px;line-height:1.45;color:var(--foreground,#eef1f7);}
.ag-sag-confirm-box[hidden],.ag-sag-field-err[hidden]{display:none!important;}
.ag-sag-field-err{font-size:11.5px;line-height:1.4;color:var(--sag-danger,#f87171);}
.ag-sag-chip{appearance:none;min-height:28px;border:1px solid var(--border,rgba(148,163,184,.28));background:color-mix(in srgb,var(--foreground,#0f172a) 3%,transparent);color:var(--sag-muted,#a8b3c7);border-radius:999px;padding:4px 10px;font:500 11.5px/1.3 Inter,system-ui,-apple-system,sans-serif;cursor:pointer;transition:background 120ms ease,border-color 120ms ease,color 120ms ease;}
.ag-sag-chip:hover{color:var(--foreground,inherit);border-color:color-mix(in srgb,var(--foreground,#0f172a) 30%,transparent);}
.ag-sag-chip[aria-pressed="true"]{background:color-mix(in srgb,var(--primary,#2563eb) 20%,var(--card,transparent));border-color:color-mix(in srgb,var(--primary,#2563eb) 60%,transparent);color:var(--foreground,inherit);font-weight:600;}
.ag-sag-chip[data-risk="high"][aria-pressed="true"]{background:color-mix(in srgb,var(--warning,#f59e0b) 20%,transparent);border-color:color-mix(in srgb,var(--warning,#f59e0b) 60%,transparent);color:var(--foreground,inherit);}
.ag-sag-badge-note{font-size:11.5px;color:var(--sag-muted,#a8b3c7);font-variant-numeric:tabular-nums;line-height:1.4;}
.ag-sag-flow-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(195px,1fr));gap:7px;}
.ag-sag-flow-card{display:flex;flex-direction:column;gap:4px;padding:8px 10px;border-radius:8px;border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.22)) 74%,transparent);background:color-mix(in srgb,var(--card,transparent) 75%,transparent);font-size:11.5px;line-height:1.4;color:var(--sag-muted,#a8b3c7);}
.ag-sag-flow-card strong{font-size:12px;color:var(--foreground,#eef1f7);}
.ag-sag-nov-banner{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:10px 12px;border-radius:10px;border:1px solid color-mix(in srgb,var(--primary,#2563eb) 36%,var(--border,rgba(148,163,184,.24)));background:linear-gradient(135deg,color-mix(in srgb,var(--primary,#2563eb) 11%,var(--card,transparent)),color-mix(in srgb,var(--success,#10b981) 6%,var(--card,transparent)));}
.ag-sag-nov-meta{font-size:11.5px;color:var(--sag-muted,#a8b3c7);font-variant-numeric:tabular-nums;}
.ag-sag-nov-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:7px;width:100%;}
.ag-sag-nov-card{appearance:none;display:flex;flex-direction:column;align-items:flex-start;gap:5px;padding:9px 10px;border-radius:9px;border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.24)) 82%,transparent);background:color-mix(in srgb,var(--foreground,#eef1f7) 2.5%,var(--card,transparent));color:var(--foreground,#eef1f7);text-align:left;cursor:pointer;transition:border-color 130ms ease,background 130ms ease,transform 120ms ease;}
.ag-sag-nov-card:hover{border-color:color-mix(in srgb,var(--primary,#2563eb) 48%,var(--border,rgba(148,163,184,.28)));transform:translateY(-1px);}
.ag-sag-nov-card[aria-pressed="true"]{border-color:color-mix(in srgb,var(--primary,#2563eb) 56%,transparent);background:color-mix(in srgb,var(--primary,#2563eb) 12%,var(--card,transparent));}
.ag-sag-nov-card[data-privacy="opt-in-network"][aria-pressed="true"]{border-color:color-mix(in srgb,var(--warning,#f59e0b) 58%,transparent);background:color-mix(in srgb,var(--warning,#f59e0b) 11%,var(--card,transparent));}
.ag-sag-nov-card-top{width:100%;display:flex;align-items:center;justify-content:space-between;gap:6px;}
.ag-sag-nov-card-name{font-size:12px;font-weight:600;color:var(--foreground,#eef1f7);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ag-sag-nov-led{width:7px;height:7px;border-radius:999px;flex:0 0 auto;background:color-mix(in srgb,var(--muted-foreground,#94a3b8) 38%,transparent);}
.ag-sag-nov-card[aria-pressed="true"] .ag-sag-nov-led{background:var(--success,#10b981);box-shadow:0 0 0 2px color-mix(in srgb,var(--success,#10b981) 24%,transparent);}
.ag-sag-nov-card[data-privacy="opt-in-network"][aria-pressed="true"] .ag-sag-nov-led{background:var(--warning,#f59e0b);box-shadow:0 0 0 2px color-mix(in srgb,var(--warning,#f59e0b) 24%,transparent);}
.ag-sag-nov-card-tags{display:flex;align-items:center;gap:4px;flex-wrap:wrap;}
.ag-sag-nov-tag{display:inline-flex;align-items:center;padding:2px 6px;border-radius:999px;font-size:10.5px;font-weight:600;line-height:1.3;border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.24)) 80%,transparent);color:var(--sag-muted,#a8b3c7);background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.12)) 55%,transparent);}
.ag-sag-nov-tag[data-kind="network"]{border-color:color-mix(in srgb,var(--warning,#f59e0b) 50%,transparent);color:var(--warning,#fbbf24);background:color-mix(in srgb,var(--warning,#f59e0b) 12%,transparent);}
.ag-sag-synergy-box{display:flex;flex-direction:column;gap:7px;padding:10px 11px;border-radius:10px;border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.22)) 78%,transparent);background:color-mix(in srgb,var(--foreground,#eef1f7) 2.5%,var(--card,transparent));}
.ag-sag-synergy-title{font-size:12.5px;font-weight:600;color:var(--foreground,#eef1f7);}
.ag-sag-synergy-list{display:flex;flex-direction:column;gap:6px;}
.ag-sag-synergy-item{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 10px;border-radius:8px;border:1px solid color-mix(in srgb,var(--border,rgba(148,163,184,.22)) 78%,transparent);border-left:3px solid var(--primary,#2563eb);background:color-mix(in srgb,var(--primary,#2563eb) 6%,var(--card,transparent));}
.ag-sag-synergy-item[data-status="active"]{border-left-color:var(--success,#10b981);background:color-mix(in srgb,var(--success,#10b981) 7%,var(--card,transparent));}
.ag-sag-synergy-item[data-status="recommend"],.ag-sag-synergy-item[data-status="warn"]{border-left-color:var(--warning,#f59e0b);background:color-mix(in srgb,var(--warning,#f59e0b) 8%,var(--card,transparent));}
.ag-sag-synergy-item[data-status="tip"]{border-left-color:var(--primary,#2563eb);background:color-mix(in srgb,var(--primary,#2563eb) 7%,var(--card,transparent));}
.ag-sag-synergy-item[data-status="connected"]{border-left-color:var(--primary,#2563eb);background:linear-gradient(90deg,color-mix(in srgb,var(--primary,#2563eb) 10%,var(--card,transparent)),color-mix(in srgb,var(--success,#10b981) 5%,var(--card,transparent)));}
.ag-sag-synergy-text{font-size:12px;line-height:1.45;color:var(--foreground,#eef1f7);flex:1 1 180px;}
.ag-sag-synergy-act{appearance:none;min-height:28px;border:1px solid color-mix(in srgb,var(--primary,#2563eb) 52%,transparent);background:color-mix(in srgb,var(--primary,#2563eb) 16%,var(--card,transparent));color:var(--foreground,#eef1f7);border-radius:8px;padding:4px 10px;font:600 11.5px/1.35 Inter,system-ui,-apple-system,sans-serif;cursor:pointer;white-space:nowrap;transition:filter 120ms ease,background 120ms ease;}
.ag-sag-synergy-act:hover{filter:brightness(1.08);background:color-mix(in srgb,var(--primary,#2563eb) 24%,var(--card,transparent));}
.ag-sag-nov-promo{display:flex;flex-direction:column;gap:8px;padding:12px 13px;border-radius:11px;border:1px dashed color-mix(in srgb,var(--primary,#2563eb) 42%,var(--border,rgba(148,163,184,.28)));background:linear-gradient(135deg,color-mix(in srgb,var(--primary,#2563eb) 8%,var(--card,transparent)),color-mix(in srgb,var(--foreground,#eef1f7) 3%,var(--card,transparent)));}
.ag-sag-nov-promo-title{font-size:12.5px;font-weight:700;color:var(--foreground,#eef1f7);}
.ag-sag-nov-promo-desc{font-size:11.5px;line-height:1.48;color:var(--sag-muted,#a8b3c7);}
.ag-sag-nov-cmd-code{font:11.5px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--foreground,#0f172a);word-break:break-all;}
.ag-sag-pack-ctrl{display:flex;flex-direction:column;gap:8px;width:100%;}
.ag-sag-pack-editor{display:flex;flex-direction:column;gap:7px;}
.ag-sag-pack-editor[hidden]{display:none!important;}
.ag-sag-pack-textarea{width:100%;min-height:88px;padding:8px 10px;border-radius:8px;border:1px solid var(--border,rgba(148,163,184,.3));background:color-mix(in srgb,var(--background,#f8fafc) 75%,var(--card,transparent));color:var(--foreground,#0f172a);font:11.5px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;resize:vertical;box-sizing:border-box;}
.ag-sag-pack-textarea:focus-visible{outline:2px solid var(--primary,#2563eb);outline-offset:1px;}
.ag-sag-pack-actions{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;}
.ag-sag-pack-status{font-size:11.5px;line-height:1.45;color:var(--sag-muted,#64748b);word-break:break-word;}
.ag-sag-pack-status[data-tone="ok"]{color:var(--success,#059669);}
.ag-sag-pack-status[data-tone="error"]{color:var(--error,#dc2626);}
.ag-sag-chip:disabled,.ag-sag-seg-opt:disabled{opacity:.46;cursor:not-allowed;}
.ag-sg-btn:focus-visible,.ag-sag-btn:focus-visible,.ag-sag-seg-opt:focus-visible,.ag-sag-num-input:focus-visible,.ag-sag-search-row:focus-visible,.ag-sg-status-pill:focus-visible,.ag-sg-radar-pill:focus-visible,.ag-sg-bm-star:focus-visible,.ag-sg-bm-chip:focus-visible,.ag-sag-fold-head:focus-visible,.ag-sag-dual-pill:focus-visible,.ag-sag-subtab:focus-visible,.ag-sag-select:focus-visible,.ag-sag-chip:focus-visible,.ag-sag-nov-card:focus-visible,.ag-sag-synergy-act:focus-visible,.ag-sag-swatch-card:focus-visible,.ag-sag-look-chip:focus-visible,.ag-sag-rnav-step:focus-visible,.ag-sag-rnav-dot:focus-visible,.ag-sag-code-btn:focus-visible,.ag-sag-pl-item-main:focus-visible,.ag-sag-switch:focus-visible,.ag-sag-ctx-item:focus-visible,.ag-sag-thought-btn:focus-visible,.ag-sag-turn-rewind:focus-visible{outline:2px solid var(--primary,#2563eb);outline-offset:2px;}
.ag-sag-hud-segs{display:inline-flex;align-items:center;gap:6px;}
.ag-sag-hud-seg{display:inline-flex;align-items:center;gap:4px;}
.ag-sag-hud-seg + .ag-sag-hud-seg{padding-left:6px;border-left:1px solid var(--border,rgba(148,163,184,.26));}
.ag-sag-hud-seg[data-tone="warn"]{--sag-meter:var(--warning,#b45309);}
.ag-sag-hud-seg[data-tone="danger"]{--sag-meter:var(--error,#dc2626);}
.ag-sag-hud-seg:is([data-tone="warn"],[data-tone="danger"]):not([data-ag-sag-hud-seg="ctx"])::before{content:"";width:5px;height:5px;border-radius:50%;background:var(--sag-meter);}
.ag-sag-hud-ring{width:12px;height:12px;border-radius:50%;flex:none;background:conic-gradient(var(--sag-meter,var(--primary,#2563eb)) calc(var(--ag-sag-hud-p,0) * 1%),rgba(148,163,184,.28) 0);-webkit-mask:radial-gradient(circle,transparent 3.5px,#000 4px);mask:radial-gradient(circle,transparent 3.5px,#000 4px);}
.ag-sag-ctx-lens{display:flex;flex-direction:column;gap:5px;padding:8px 10px;border-radius:var(--sag-radius-item,9px);background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.1)) 70%,transparent);border:1px solid var(--border,rgba(148,163,184,.2));}
.ag-sag-ctx-bar{display:flex;width:100%;height:6px;border-radius:999px;overflow:hidden;background:rgba(148,163,184,.2);}
.ag-sag-ctx-bar-seg{height:100%;display:block;}
.ag-sag-ctx-bar-seg[data-kind="user"]{background:var(--sag-accent,#2563eb);}
.ag-sag-ctx-bar-seg[data-kind="assistant"]{background:var(--sag-success,#34d399);}
.ag-sag-ctx-bar-seg[data-kind="code"]{background:var(--sag-warning,#fbbf24);}
.ag-sag-ctx-legend{font-size:11.5px;color:var(--sag-muted,#a8b3c7);font-variant-numeric:tabular-nums;}
.ag-sag-ctx-top-turns{display:flex;flex-wrap:wrap;gap:5px;}
.ag-sag-ctx-turn-chip{appearance:none;border:1px solid var(--border,rgba(148,163,184,.26));background:transparent;color:var(--foreground,#eef1f7);border-radius:6px;padding:3px 7px;font-size:11.5px;font-variant-numeric:tabular-nums;cursor:pointer;}
.ag-sag-ctx-turn-chip:hover{border-color:var(--sag-accent,#2563eb);color:var(--sag-accent,#60a5fa);}
.ag-sag-quota-bar{height:5px;border-radius:99px;background:var(--secondary,#e4eaf2);overflow:hidden;}
.ag-sag-quota-bar-fill{position:relative;display:block;height:100%;border-radius:inherit;background:var(--primary,#2563eb);overflow:hidden;}
.ag-sag-quota-bar-fill[data-tone="warn"]{background:var(--warning,#d97706);}
.ag-sag-quota-bar-fill[data-tone="danger"]{background:var(--error,#dc2626);}
.ag-sag-quota-bar-fill::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,#fff7,transparent);animation:ag-sg-sheen .7s ease-out both;}
@keyframes ag-sg-sheen{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
@media (prefers-reduced-motion:reduce){.ag-sg-vf::before,.ag-sag-quota-bar-fill::after{animation:none;display:none;}}
.ag-sag-pl-trigger{appearance:none;display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 8px;margin:0 4px;border-radius:8px;border:1px solid transparent;background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.14)) 72%,transparent);color:var(--muted-foreground,#94a3b8);font:500 11.5px/1 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei UI",sans-serif;cursor:pointer;white-space:nowrap;transition:background 140ms ease,color 140ms ease,border-color 140ms ease;}
.ag-sag-pl-trigger:hover{background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.22)) 100%,transparent);border-color:var(--border,rgba(148,163,184,.28));color:var(--foreground,#eef1f7);}
.ag-sag-pl-backdrop{position:fixed;inset:0;background:rgba(2,6,23,.56);backdrop-filter:blur(4px);display:flex;align-items:flex-start;justify-content:center;padding-top:min(10vh,76px);z-index:2147483000;}
.ag-sag-pl-backdrop[hidden]{display:none!important;}
.ag-sag-pl-modal{width:min(620px,calc(100vw - 28px));max-height:min(76vh,620px);display:flex;flex-direction:column;gap:10px;padding:14px 16px;box-sizing:border-box;overflow:hidden;}
.ag-sag-pl-head,.ag-sag-pl-form-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0;}
.ag-sag-pl-head-acts,.ag-sag-pl-tabs,.ag-sag-pl-form-foot{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
.ag-sag-pl-search .ag-sag-search-input,.ag-sag-pl-form .ag-sag-search-input{width:100%;box-sizing:border-box;}
.ag-sag-pl-form-foot{justify-content:flex-end;flex-shrink:0;padding-top:4px;border-top:1px solid var(--border,rgba(148,163,184,.16));}
.ag-sag-pl-list{display:flex;flex-direction:column;gap:6px;overflow-y:auto;flex:1 1 auto;min-height:0;max-height:360px;padding-right:2px;scrollbar-width:thin;scrollbar-color:var(--sag-scroll-thumb,rgba(148,163,184,.36)) transparent;}
.ag-sag-pl-item{display:flex;align-items:center;gap:8px;border-radius:var(--sag-radius-item,9px);border:1px solid var(--border,rgba(148,163,184,.2));background:color-mix(in srgb,var(--foreground,#eef1f7) 3%,transparent);padding:8px 10px;}
.ag-sag-pl-item[data-selected="1"]{border-color:var(--sag-accent,#38bdf8);background:color-mix(in srgb,var(--sag-accent,#38bdf8) 18%,var(--sag-bg,#111827));color:var(--sag-fg,#eef1f7);}
.ag-sag-pl-item-main{flex:1 1 auto;min-width:0;appearance:none;border:0;background:transparent;color:inherit;text-align:left;padding:0;cursor:pointer;}
.ag-sag-pl-item-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
.ag-sag-pl-item-title{font-weight:600;font-size:12.5px;}
.ag-sag-pl-item-desc{font-size:11.5px;color:var(--muted-foreground,#94a3b8);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ag-sag-pl-badge{display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:var(--sag-radius-badge,6px);background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.16)) 90%,transparent);color:var(--muted-foreground,#94a3b8);font-size:10.5px;font-weight:500;}
.ag-sag-pl-badge[data-source="nov"]{color:var(--sag-accent,#38bdf8);background:color-mix(in srgb,var(--sag-accent,#38bdf8) 14%,transparent);}
.ag-sag-pl-item-acts{display:flex;align-items:center;gap:4px;flex:0 0 auto;}
.ag-sag-pl-form{display:flex;flex-direction:column;gap:8px;flex:1 1 auto;min-height:0;overflow:hidden;}
.ag-sag-pl-form-body{display:flex;flex-direction:column;gap:8px;flex:1 1 auto;min-height:0;overflow-y:auto;padding-right:2px;scrollbar-width:thin;scrollbar-color:var(--sag-scroll-thumb,rgba(148,163,184,.36)) transparent;}
.ag-sag-pl-counter{font-size:10.5px;color:var(--muted-foreground,#94a3b8);text-align:right;font-variant-numeric:tabular-nums;}
.ag-sag-pl-confirm{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;padding:7px 10px;border-radius:var(--sag-radius-item,9px);border:1px solid var(--sag-warning,#fbbf24);background:color-mix(in srgb,var(--sag-warning,#fbbf24) 12%,var(--sag-bg,#111827));font-size:11.5px;}
.ag-sag-pl-radiogroup{display:inline-flex;align-items:center;gap:4px;padding:2px;border-radius:var(--sag-radius-btn,8px);border:1px solid var(--border,rgba(148,163,184,.24));background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.12)) 65%,transparent);}
.ag-sag-pl-list::-webkit-scrollbar,.ag-sag-pl-form-body::-webkit-scrollbar,.ag-sag-pl-preview::-webkit-scrollbar{width:6px;height:6px;}
.ag-sag-pl-list::-webkit-scrollbar-thumb,.ag-sag-pl-form-body::-webkit-scrollbar-thumb,.ag-sag-pl-preview::-webkit-scrollbar-thumb{background:var(--sag-scroll-thumb,rgba(148,163,184,.36));border-radius:999px;}
.ag-sag-pl-field{display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--muted-foreground,#94a3b8);}
.ag-sag-pl-preview{margin:0;padding:9px 10px;border-radius:8px;border:1px solid var(--border,rgba(148,163,184,.22));background:color-mix(in srgb,var(--background,#020617) 65%,transparent);color:var(--foreground,#eef1f7);font:11.5px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre-wrap;max-height:160px;overflow-y:auto;}
.ag-sag-pl-foot{padding-top:4px;border-top:1px solid var(--border,rgba(148,163,184,.16));}
.ag-sag-code-bar{position:sticky;top:0;z-index:12;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 8px;padding:5px 10px;margin-bottom:0;border-radius:8px 8px 0 0;border:1px solid var(--border,rgba(148,163,184,.24));border-bottom:0;background:color-mix(in srgb,var(--card,#0f172a) 96%,var(--background,#0b0d13));color:var(--muted-foreground,#94a3b8);font:500 11px/1.2 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei UI",sans-serif;}
.ag-sag-code-meta{font-variant-numeric:tabular-nums;white-space:nowrap;}
.ag-sag-code-acts{display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px 6px;}
.ag-sag-code-btn{appearance:none;min-height:22px;padding:2px 8px;white-space:nowrap;flex-shrink:0;border-radius:var(--sag-radius-badge,6px);border:1px solid var(--border,rgba(148,163,184,.26));background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.16)) 85%,transparent);color:var(--foreground,#eef1f7);font:500 11px/16px inherit;cursor:pointer;}
.ag-sag-code-btn:hover{border-color:var(--sag-accent,#38bdf8);color:var(--sag-accent,#38bdf8);}
pre[data-ag-sag-code-folded="1"]{max-height:220px!important;overflow:hidden!important;position:relative;mask-image:linear-gradient(to bottom,#000 72%,transparent 100%);-webkit-mask-image:linear-gradient(to bottom,#000 72%,transparent 100%);}
.ag-sag-rnav-rail{position:fixed;right:20px;top:40%;transform:translateY(-50%);z-index:48;display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 4px;border-radius:var(--sag-radius-pill,999px);border:1px solid var(--border,rgba(148,163,184,.24));background:color-mix(in srgb,var(--popover,var(--card,#0f172a)) 84%,transparent);backdrop-filter:blur(8px);box-shadow:0 8px 24px -8px rgba(2,6,23,.4);}
.ag-sag-rnav-rail[hidden],.ag-sag-rnav-outline[hidden]{display:none!important;}
.ag-sag-rnav-rail[data-compact="1"] .ag-sag-rnav-dots,.ag-sag-rnav-rail[data-compact="1"] [data-ag-sag-rnav-act="fold-all"],.ag-sag-rnav-rail[data-compact="1"] [data-ag-sag-rnav-step="bottom"]{display:none!important;}
.ag-sag-rnav-rail[data-compact="1"]{top:auto;bottom:112px;right:4px;transform:none;padding:4px 2px;gap:3px;opacity:.88;}
.ag-sag-rnav-pad{padding-right:42px!important;box-sizing:border-box;}
.ag-sag-rnav-pad-wide{padding-right:62px!important;box-sizing:border-box;}
.ag-sag-rnav-step{appearance:none;width:20px;height:20px;border:0;border-radius:999px;background:transparent;color:var(--muted-foreground,#94a3b8);font:600 11px/20px inherit;cursor:pointer;}
.ag-sag-rnav-step:hover{color:var(--sag-accent,#38bdf8);background:color-mix(in srgb,var(--sag-accent,#38bdf8) 14%,transparent);}
.ag-sag-rnav-dots{display:flex;flex-direction:column;align-items:center;gap:5px;padding:2px 0;max-height:220px;overflow-y:auto;}
@media (max-width:680px){.ag-sag-rnav-rail{top:auto;bottom:112px;right:8px;transform:none;padding:4px 3px;gap:3px;opacity:.88;}.ag-sag-rnav-dots{max-height:112px;}}
.ag-sag-rnav-dot{appearance:none;width:7px;height:7px;padding:0;border:0;border-radius:999px;background:color-mix(in srgb,var(--muted-foreground,#94a3b8) 48%,transparent);cursor:pointer;transition:transform 120ms ease,background 120ms ease;}
.ag-sag-rnav-dot:hover,.ag-sag-rnav-dot[data-active="1"]{background:var(--sag-accent,#38bdf8);transform:scale(1.35);}
.ag-sag-rnav-dot[data-starred="1"]{background:var(--sag-warning,#fbbf24);}
pre[data-ag-sag-code-wrap="1"],pre[data-ag-sag-code-wrap="1"] code{white-space:pre-wrap!important;word-break:break-word!important;}
.ag-sag-rnav-outline{position:fixed;box-sizing:border-box;right:min(46px,calc(100vw - 8px));top:50%;transform:translateY(-50%);width:min(290px,calc(100vw - 56px));max-width:calc(100vw - 16px);max-height:min(360px,calc(100vh - 32px));z-index:50;display:flex;flex-direction:column;gap:6px;padding:8px;backdrop-filter:blur(10px);}
.ag-sag-rnav-outline-head{flex-wrap:wrap;display:flex;align-items:center;justify-content:flex-end;gap:5px;min-width:0;max-width:100%;}
.ag-sag-rnav-outline-head .ag-sag-search-input{flex:1 1 100%;min-width:0;order:-1;}
.ag-sag-rnav-outline-head .ag-sag-code-btn{flex-shrink:0;max-width:100%;}
.ag-sag-rnav-outline-list{display:flex;flex-direction:column;gap:3px;overflow-y:auto;max-height:280px;}
.ag-sag-rnav-outline-item{appearance:none;text-align:left;border:1px solid transparent;background:transparent;color:var(--sag-fg,var(--foreground,#eef1f7));border-radius:7px;padding:5px 7px;font-size:11.5px;line-height:1.3;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ag-sag-rnav-outline-item:hover,.ag-sag-rnav-outline-item[data-active="1"]{border-color:color-mix(in srgb,var(--sag-accent,#38bdf8) 55%,transparent);background:color-mix(in srgb,var(--sag-accent,#38bdf8) 18%,var(--sag-bg,#111827));color:var(--sag-fg,var(--foreground,#eef1f7));font-weight:600;}
.ag-sag-mermaid-btn{margin-bottom:4px;}
.ag-sag-mermaid-modal{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;background:rgba(2,6,23,.72);backdrop-filter:blur(4px);}
.ag-sag-mermaid-box{width:min(90vw,960px);max-height:86vh;display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:var(--sag-radius-card,12px);border:1px solid var(--border,rgba(148,163,184,.32));background:var(--card,#0f172a);color:var(--foreground,#eef1f7);}
.ag-sag-mermaid-head{display:flex;align-items:center;justify-content:space-between;gap:8px;}
.ag-sag-mermaid-stage{flex:1;overflow:auto;padding:16px;border-radius:8px;background:color-mix(in srgb,var(--background,#020617) 72%,transparent);}
.ag-sag-mermaid-canvas{transform-origin:top left;transition:transform 120ms ease;}
.ag-sag-sel-pill{position:fixed;z-index:80;display:inline-flex;align-items:center;gap:4px;padding:4px 6px;border-radius:var(--sag-radius-pill,999px);border:1px solid var(--border,rgba(148,163,184,.3));background:color-mix(in srgb,var(--popover,var(--card,#0f172a)) 94%,transparent);box-shadow:0 8px 24px -8px rgba(2,6,23,.5);}
.ag-sag-ctx-menu{position:fixed;z-index:88;min-width:190px;display:flex;flex-direction:column;gap:2px;padding:5px;}
.ag-sag-ctx-item{appearance:none;text-align:left;border:0;background:transparent;color:var(--foreground,#eef1f7);border-radius:6px;padding:6px 9px;font-size:12px;cursor:pointer;}
.ag-sag-ctx-item:hover{background:color-mix(in srgb,var(--sag-accent,#38bdf8) 16%,transparent);color:var(--sag-accent,#38bdf8);}
.ag-sag-shortcuts-modal{position:fixed;inset:0;z-index:2147483020;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,23,.72);backdrop-filter:blur(4px);}
.ag-sag-shortcuts-card{width:min(92vw,440px);max-height:min(82vh,560px);display:flex;flex-direction:column;gap:10px;padding:14px 16px;border-radius:var(--sag-radius-card,12px);border:1px solid var(--border,rgba(148,163,184,.32));background:var(--card,#0f172a);color:var(--foreground,#eef1f7);}
.ag-sag-shortcuts-list{display:flex;flex-direction:column;gap:7px;overflow-y:auto;}
[data-ag-sag-flash="1"]{outline:2px solid var(--sag-accent,#38bdf8);outline-offset:2px;border-color:color-mix(in srgb,var(--sag-accent,#38bdf8) 65%,transparent);}
.ag-sag-shortcuts-row{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;}
.ag-sag-kbd{padding:2px 7px;border-radius:6px;border:1px solid var(--border,rgba(148,163,184,.3));background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.16)) 90%,transparent);font:600 11px/1.3 var(--sag-font-mono,ui-monospace,monospace);white-space:nowrap;}
.ag-sag-settings-nav-item{appearance:none;width:100%;text-align:left;margin-top:6px;padding:7px 10px;border-radius:8px;border:1px solid color-mix(in srgb,var(--sag-accent,#38bdf8) 32%,transparent);background:color-mix(in srgb,var(--sag-accent,#38bdf8) 10%,transparent);color:var(--sag-accent,#38bdf8);font:600 12px/1.2 var(--sag-font-sans,Inter,sans-serif);cursor:pointer;}
.ag-sag-settings-nav-item:hover{background:color-mix(in srgb,var(--sag-accent,#38bdf8) 20%,transparent);}
.ag-sag-turn-rewind{appearance:none;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--muted-foreground,#94a3b8);font:600 13px/1 inherit;cursor:pointer;}
.ag-sag-turn-rewind:hover{color:var(--sag-accent,#38bdf8);background:color-mix(in srgb,var(--sag-accent,#38bdf8) 12%,transparent);}
.ag-sag-theme-gallery{display:flex;flex-direction:column;gap:8px;width:100%;}
.ag-sag-theme-group-label{font:600 11px/1.25 var(--sag-font-sans,Inter,sans-serif);color:var(--muted-foreground,#94a3b8);margin:2px 0 0 2px;}
.ag-sag-swatch-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(142px,1fr));gap:6px;width:100%;}
.ag-sag-swatch-card{appearance:none;display:flex;align-items:center;gap:6px;padding:6px 9px;border-radius:var(--sag-radius-btn,8px);border:1px solid var(--border,rgba(148,163,184,.24));background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.12)) 78%,transparent);color:var(--foreground,#eef1f7);font:500 11.5px/1.2 var(--sag-font-sans,Inter,sans-serif);cursor:pointer;text-align:left;transition:border-color 130ms ease,background 130ms ease,transform 110ms ease;}
.ag-sag-swatch-card:hover{border-color:color-mix(in srgb,var(--sag-accent,#38bdf8) 55%,var(--border,rgba(148,163,184,.3)));background:color-mix(in srgb,var(--sag-accent,#38bdf8) 10%,var(--secondary,rgba(148,163,184,.14)));}
.ag-sag-swatch-card[aria-pressed="true"]{border-color:var(--sag-accent,#38bdf8);background:color-mix(in srgb,var(--sag-accent,#38bdf8) 20%,var(--card,transparent));color:var(--foreground,#eef1f7);font-weight:600;box-shadow:0 0 0 1px color-mix(in srgb,var(--sag-accent,#38bdf8) 48%,transparent);}
.ag-sag-swatch-dots{display:inline-flex;align-items:center;flex:0 0 auto;}
.ag-sag-swatch-dot{width:9px;height:9px;border-radius:999px;border:1px solid rgba(148,163,184,.45);display:inline-block;flex:0 0 auto;}
.ag-sag-swatch-dot + .ag-sag-swatch-dot{margin-left:-3px;}
.ag-sag-swatch-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.ag-sag-look-row{display:flex;flex-wrap:wrap;gap:6px;width:100%;}
.ag-sag-look-chip{appearance:none;display:inline-flex;align-items:center;gap:5px;padding:5px 9px;border-radius:999px;border:1px solid var(--border,rgba(148,163,184,.26));background:color-mix(in srgb,var(--secondary,rgba(148,163,184,.12)) 80%,transparent);color:var(--foreground,#eef1f7);font:500 11.5px/1.2 var(--sag-font-sans,Inter,sans-serif);cursor:pointer;transition:border-color 130ms ease,background 130ms ease;}
.ag-sag-look-chip:hover{border-color:var(--sag-accent,#38bdf8);background:color-mix(in srgb,var(--sag-accent,#38bdf8) 14%,transparent);}
.ag-sag-look-chip[aria-pressed="true"]{border-color:var(--sag-accent,#38bdf8);background:color-mix(in srgb,var(--sag-accent,#38bdf8) 22%,var(--card,transparent));box-shadow:0 0 0 1px color-mix(in srgb,var(--sag-accent,#38bdf8) 42%,transparent);font-weight:600;}
.ag-sag-accent-dot{width:8px;height:8px;border-radius:999px;display:inline-block;margin-right:4px;vertical-align:middle;border:1px solid rgba(255,255,255,.35);}
.ag-sag-gallery-bar{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:2px;}
.ag-sag-subrow{display:flex;align-items:flex-start;gap:8px;width:100%;}
.ag-sag-subrow-label{flex:0 0 64px;padding-top:5px;font:600 11px/1.2 var(--sag-font-sans,Inter,sans-serif);color:var(--muted-foreground,#94a3b8);}
.ag-sag-ctx-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:2147483050;max-width:calc(100vw - 24px);box-sizing:border-box;display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 13px;border-radius:999px;border:1px solid color-mix(in srgb,var(--warning,#f59e0b) 45%,var(--border,rgba(148,163,184,.28)));background:var(--sag-bg,var(--popover,#181a20));color:var(--sag-fg,var(--foreground,#eef1f7));font:500 12px/1.35 var(--sag-font-sans,Inter,sans-serif);box-shadow:0 10px 26px rgba(0,0,0,.38);pointer-events:none;}
.ag-sag-ctx-toast[data-has-action="1"]{pointer-events:auto;}
.ag-sag-thought-bar{margin-left:6px;padding:1px 6px;border-radius:999px;border:1px solid color-mix(in srgb,var(--sag-accent,#38bdf8) 40%,var(--border,rgba(148,163,184,.28)));background:color-mix(in srgb,var(--sag-accent,#38bdf8) 10%,transparent);color:var(--sag-accent,#38bdf8);font:600 11px/1.3 var(--sag-font-sans,Inter,sans-serif);cursor:pointer;}
.ag-sag-thought-box{margin:8px 0 4px;padding:9px 11px;}
.ag-sag-thought-box-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px;font-size:11px;color:var(--muted-foreground,#94a3b8);}
.ag-sag-thought-actions{display:flex;gap:5px;}
.ag-sag-thought-btn{padding:1px 7px;border-radius:6px;border:1px solid var(--border,rgba(148,163,184,.26));background:transparent;color:inherit;font-size:11px;cursor:pointer;}
.ag-sag-thought-body p{margin:0 0 6px;}
.ag-sag-thought-body p:last-child{margin-bottom:0;}
.ag-sag-thought-body[data-tone="error"]{color:var(--error,var(--destructive,#dc2626));}
[data-ag-sag-thought-hide-src="1"] > :not([data-ag-sag-owned="1"]){display:none!important;}
.ag-sag-pl-modal,.ag-sg-vault-modal,.ag-sg-bm-drawer,.ag-sag-rnav-outline,.ag-sag-ctx-menu,.ag-sag-thought-box{border:1px solid var(--border,#94a3b866);border-radius:14px;box-shadow:0 14px 36px -10px #02061755;}
.ag-sag-pl-modal,.ag-sg-vault-modal{border-radius:16px;}
.ag-sag-pl-modal,.ag-sg-vault-modal,.ag-sg-bm-drawer,.ag-sag-rnav-outline,.ag-sag-ctx-menu,.ag-sag-thought-box,.ag-sg-banner,.ag-sg-recovery-bar,.ag-sg-draft-bar,.ag-sag-code-bar{background:var(--popover,var(--card,Canvas));color:var(--foreground,CanvasText);font:12px/16px var(--sag-font-sans,system-ui,sans-serif);}
.ag-sg-btn,.ag-sg-bm-star,.ag-sag-ctx-item,.ag-sag-code-btn,.ag-sag-thought-btn,.ag-sg-radar-pill,.ag-sg-vault-search{border-radius:var(--sag-radius-btn,8px);font:500 12px/16px var(--sag-font-sans,system-ui,sans-serif);}
.ag-sg-radar-bar{background:var(--card,Canvas);border-radius:8px;color:var(--foreground,CanvasText);}
.ag-sag-thought-box-head .ag-sag-thought-tag{font-size:12px;}
.ag-sag-thought-body{font-size:14px;line-height:20px;}
.ag-sag-thought-actions{flex-wrap:wrap;}
.ag-sg-vault-scope{margin-bottom:8px;}
.ag-sag-rnav-hl{background:rgba(250,204,21,.28);color:inherit;border-radius:2px;padding:0 1px;}
@container (max-width:440px){.ag-sg-left{flex:1 1 100%;}.ag-sg-msg{white-space:normal;line-height:1.35;}.ag-sg-focus-tag{display:none;}.ag-sg-actions{width:100%;justify-content:flex-end;}}
@media (max-width:440px){.ag-sg-banner{flex-wrap:wrap;gap:6px 8px;padding:6px 8px;}.ag-sg-banner .ag-sg-left{flex:1 1 100%;}.ag-sg-banner .ag-sg-msg{white-space:normal;line-height:1.35;}.ag-sg-banner .ag-sg-focus-tag{display:none;}.ag-sg-banner .ag-sg-actions{width:100%;justify-content:flex-end;}.ag-sag-rnav-outline{right:38px;width:min(260px,calc(100vw - 46px));max-width:calc(100vw - 46px);}.ag-sag-swatch-grid,.ag-sag-mod-grid{grid-template-columns:1fr;}.ag-sag-nov-grid{grid-template-columns:repeat(auto-fill,minmax(130px,1fr));}.ag-sag-pl-modal,.ag-sg-vault-modal{width:calc(100vw - 16px);padding:10px 12px;}.ag-sag-pl-item{flex-wrap:wrap;}.ag-sag-pl-item-acts{width:100%;justify-content:flex-end;}.ag-sag-subrow{flex-direction:column;gap:4px;}.ag-sag-subrow-label{flex:none;padding-top:0;}.ag-sag-code-bar{padding:4px 8px;gap:4px;}.ag-sag-drawer{width:100vw;max-width:100vw;}}
`.trim();

  return { STYLE_ID, CORE_CSS };
});
