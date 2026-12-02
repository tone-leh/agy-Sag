# agy-Sag

[English](./README.md)

**面向 Google Antigravity 2.0 的模块化增强套件** *(原名 `agy-session-guard`)*

`agy-Sag` 在不修改 Antigravity 客户端安装包与系统签名的前提下，为桌面端补充 14 个可独立开关的界面与对话增强模块，以及离线本地存储工具。涵盖 10 国原生界面翻译、上下文自动压缩与草稿排队保护、代码块折叠与轮次大纲、整窗主题皮肤、规则审批与高危拦截、只读额度显示和本地存档检查，关闭或卸载后页面零残留。

> **当前版本：** `v1.10.0` · **开源协议：** [MIT](./LICENSE) · **运行环境：** Node.js >= 22 · **外部依赖：** 零 npm 运行依赖 · **挂载方式：** Zero-ASAR 调试挂载（不改客户端文件） · **双星搭档：** [`agy-NOV`](https://github.com/tone-leh/agy-NOV)

> **非官方社区项目与商标免责声明：** `agy-Sag` 为独立开源社区项目，与 Google LLC 无隶属、赞助或官方背书关系；文中提及的 “Antigravity” 与 “Google” 仅用于说明软件兼容性。

---

## 双星搭档：`agy-NOV` + `agy-Sag`

两款插件分别聚焦原生协议工作台与界面交互增强，同时安装互不冲突、功能零重叠：

| 对比维度 | [`agy-NOV`](https://github.com/tone-leh/agy-NOV) · 原生工程工作台 | **`agy-Sag`**（本项目）· 界面与对话驾驶舱 |
| :--- | :--- | :--- |
| **实现路线** | 官方原生 MCP Apps (SEP-1865) + Lifecycle Hooks，零 CDP、不改客户端文件 | 运行期渲染层界面增强 + 后台守护进程 + 离线存储命令行 |
| **升级兼容性** | 严格走官方插件协议，客户端升级后继续生效 | 不修改 `app.asar` 与应用签名，守护进程在窗口重载后自动重挂 |
| **核心分工** | 侧边栏与全局工程工作台、改前拦截与快照、校验门、工作树、Spec 写锁与远程通知 | 五栏设置中心、底栏状态胶囊、10 国界面翻译、对话流工具、提示词库、主题外观与本地存储整理 |
| **能力范围** | **13 个原生模块**（5 档预设，6–47 工具）：`review`、`guard`、`xray`、`turbo`、`radar`、`verify`、`worktree`、`spec`、`studio`、`canvas`、`mem`、`ops`、`remote` | **14 个可独立开关的界面模块**（4 档预设，分布于外观、对话与提醒栏），另配离线命令行工具 `storage-doctor` |

### 一步装齐与协同体验

```bash
# 1) 纯原生协议工程工作台（零 CDP）
agy plugin install https://github.com/tone-leh/agy-NOV

# 2) 五栏设置中心、状态胶囊、10 国界面翻译与对话增强套件
agy plugin install https://github.com/tone-leh/agy-Sag
```

同时安装两款插件后，打开设置里的 **更多 → 配套插件** 即可直接管理 `agy-NOV`：
- **在设置页内直接操控 `agy-NOV`（`v0.5–v1.3.3`）**：开关全部 13 个模块、切换 5 档预设（`minimal` 到 `full`）、支持多窗口并发更新防覆盖校验，并在切换界面语言时同步 8 种共有语言。
- **复用工程提示词模板**：从 `Ctrl/Cmd+Alt+P` 提示词库只读引用 `agy-NOV` `ops` 模板及 5 条常用指令模板（`/nov-spec`、`/nov-debug`、`/nov-review`、`/nov-handoff`、`/nov-workflow`）。
- **排队防抢占与快捷回滚**：`agy-NOV spec` 持有写锁时自动暂停 `promptQueue` 出队；状态胶囊同步显示待处理的 `NOV` 提醒；当 `agy-NOV guard` 开启时，每轮消息的 `↺` 菜单支持预填回滚请求。
- **防护与提醒互补**：前端高危黑名单与后端文件快照、结束校验门分层把关；双侧状态提醒同时开启时提供一键去重。

---

## 控制中心与状态胶囊

- **统一设置入口**：可从原生「设置 → 外观」、全局抽屉快捷键 `Ctrl/Cmd+Alt+,` 或底栏状态卡片的「设置」进入。面板分为 **常用**、**外观与语言**、**对话**、**提醒与自动确认**、**更多**（含配套插件、配置导入导出与诊断）五栏。
- **底栏状态胶囊**：紧靠输入框底部显示 5 小时剩余额度 %、每周剩余额度 %、重置倒计时与上下文占用。展开卡片可查看重置时间、自动压缩阈值、可折叠细节（含「带摘要开启新对话」）以及快捷动作「压缩 / 设置」。

---

## 14 个界面模块与离线存储工具

每个界面模块都可在 **常用** 页或命令行按需开关；关闭的模块停止所有页面监听与定时器，零后台消耗。

### 外观与语言（`ui`）

| 模块 | 默认状态 | 功能说明 |
| :--- | :---: | :--- |
| **原生界面翻译**（`hostI18n`） | **开启** | 实时翻译 Antigravity 2.36+ 桌面界面，内置 **10 国语言**（每语种约 5,472–5,588 词条，含 542 核心词、分层扩展词典与 444 条模式匹配）；严格跳过代码块、终端、编辑器、对话消息正文、数学公式与 `/斜杠` 命令名，支持自定义 JSON 词典导入并默认礼让 Obsidian Prism。 |
| **光学主题与排版**（`themeStudio`） | 关闭 | 全窗口外观与字体引擎：提供 **15 套深浅与风格皮肤**、**8 套一键外观方案**、明暗自动配对（手动选定皮肤后自动锁定不回退）、7 档强调色、4 档表面材质、4 档圆角、6 档代码字体栈、平滑光标、底缘流式状态光晕、净化自定义 CSS 及 `plugin://` 扩展面板变量同步。 |

### 对话工具（`conversation`）

| 模块 | 默认状态 | 功能说明 |
| :--- | :---: | :--- |
| **自动压缩保护**（`compactGuard`） | **开启** | 按设定阈值（`关闭` 或 `50%–98%`，默认 `80%`）在对话空闲时静默触发 `/compact`，压缩期间自动锁住视口避免翻看历史消息时跳屏；同时支持 `/clear` 轻量重开与压缩后锚点续接。 |
| **压缩前导出**（`precompactExport`） | **开启** | 归属于 `compactGuard` 下的子开关：压缩前一键复制或下载自动脱敏的 Markdown 总结（屏蔽 PEM 私钥、API Key、Bearer 与 JWT），支持精简去噪摘要。 |
| **草稿防丢**（`draftGuard`） | **开启** | 按会话防抖暂存未发送草稿（7 天有效期，16 KB 上限）支持单行恢复；记录附件数量并提示手动重粘；空输入框按 `Ctrl+↑/↓` 可召回最近 30 条脱敏已发记录。 |
| **提示词排队**（`promptQueue`） | **开启** | 模型流式回答期间预先排队 1–20 条指令（单条最多 4,000 字），支持行内修改与置顶插队（`⏫`）；流式进行中、草稿框占用、待审批卡片拦截、`agy-NOV` 写锁或原生 `Send Now` 生效时自动暂停等待。 |
| **提示词库**（`promptLibrary`） | 关闭 | 输入栏入口、`Ctrl/Cmd+Alt+P` 面板与空框 `//` 速唤：含斜杠指令、6 套双语 `{{变量=默认值}}` 模板、本地自定义片段导入导出、只读 `agy-NOV` 指令模板、划词浮动引用、直连 `+ 排队` 与对话/路径右键菜单（`/btw`、`/plan`、`/compact`、插入 `@路径`）；覆盖已有草稿前强制二次确认。 |
| **阅读导航**（`readingNav`） | 关闭 | 长代码块自动折叠（默认 `>= 40` 行，覆盖对话、产物预览、辅助分栏与终端），附带吸顶行数/展开/换行/复制操作条；支持 `Alt+↑/↓` 跳轮、响应式可滚动迷你右导轨（桌面与 `< 430px` 窄分屏自动留白避让，分屏变动与隐藏恢复无需外窗事件即可联动）、一键滚底 `⤓`、`Alt+F` 本会话大纲实时搜索（最小适配 `320px`）与 Mermaid 缩放导出弹窗。 |
| **轮次书签与档案库**（`outlineBookmarks`） | 关闭 | 消息星标收藏、每轮 `⤺` 三选一恢复菜单（填入 `agy-NOV` 回滚请求 / 聚焦 `/compact` / 复制截止交接稿）、悬浮 `★ N` 快速跳转抽屉，以及 `Ctrl/Cmd+Shift+B` 切换已收藏书签与脱敏跨会话全文检索。 |
| **思考与标题翻译**（`thoughtTranslate`） | 关闭 | 严格默认关闭；按需翻译 Agent 思考块与可选侧栏/面包屑标题，支持 5 类翻译引擎（双路线网页翻译免填凭证、自填 Key 的 OpenAI 兼容多配置 / Anthropic / Gemini、本机离线 Ollama），带本地缓存、流式增量输出、目标语言跳过及 Obsidian Prism 礼让。 |

### 提醒、审批与配额（`guard`）

| 模块 | 默认状态 | 功能说明 |
| :--- | :---: | :--- |
| **卡死与燃尽监测**（`sessionWatchdog`） | **开启** | 估算到达阈值的剩余轮数与单轮增长突增，并在回答流式静默超时（默认 3 分钟）时轻提醒并支持 `+5m` 延后。 |
| **侧栏聚光与提醒**（`sessionRadar`） | 关闭 | 侧边栏顶部增加 `全部 / 运行中 / 待确认` 状态筛选，支持窗口切后台后的桌面提示、零联网本地提示音与浏览器语音播报，以及 `HH:MM-HH:MM` 静音时段。 |
| **安全自动审批**（`safeAutoAccept`） | 关闭 | 依据 `readonly-safe`、`dev-flow` 或 `custom` 规则核查内联审批卡，受**任何策略下均不可绕过的高危拦截名单**保护（拦截危险 Shell / Git / SQL / 敏感目录及 Windows 对应命令），内置暂停与 50 条审计日志；未接通受信任的宿主请求校验通道时自动锁定为仅演练记录，保留人工点击确认。 |
| **配额脉冲**（`quotaPulse`） | 关闭 | 基于本地 5 小时/7 天估算账本与界面 429 / `Resets in ...` 倒计时提醒，全程零外网请求且不接触任何云端账号凭证；配置本机地址与进程防跨站头后，仅向本机 `127.0.0.1` Language Server 直连读取摘要余量。 |

### 离线存储整理命令行（`storage-doctor`）

在终端独立运行 `agy-sag storage <audit|search|export|backup>`：
- **`audit` / `search` / `export`**：严格只读检查 `~/.gemini/antigravity/` 空间占用、SQLite WAL 写锁，并按关键词检索或导出脱敏后的 Markdown / JSON 会话记录。
- **`backup`**：将核心数据目录原样复制至独立输出目录（包含根目录常规文件及 `conversations/`、`annotations/`、`brain/`；跳过软链接、`.lock` 锁文件、活跃锁定的 SQLite WAL/SHM 库、其他非核心子目录、超深递归路径、不可读或特殊节点，以及超出单文件 512 MiB 或总上限 2 GiB 的文件）。传入 `--json` 可完整查看 `skipped` 与 `warnings`；遇到不可读源目录时返回非零退出码并标为不完整备份。

### 4 档一键场景预设

在设置 **常用** 页或命令行通过 `--preset=<档位>` 切换：
- **`essential`（默认推荐）**：`hostI18n` + `compactGuard` + `precompactExport` + `draftGuard` + `promptQueue` + `sessionWatchdog`（6 模块）
- **`i18n-only`（仅界面翻译）**：仅启用 `hostI18n`（1 模块）
- **`power`（全能研发）**：在推荐设置基础上开启 `promptLibrary`、`outlineBookmarks`、`themeStudio`、`readingNav`、`quotaPulse`（11 模块）
- **`full-auto`（全功能组合）**：在 `power` 基础上启用 `sessionRadar` 与 `safeAutoAccept`（默认仅最保守的 `readonly-safe` 规则，共 13 模块；`thoughtTranslate` 需按需手动打开）

---

## 快速上手

### 1. 安装插件

```bash
agy plugin install https://github.com/tone-leh/agy-Sag
```

或从源码克隆本地安装：

```bash
git clone https://github.com/tone-leh/agy-Sag.git
cd agy-Sag
npm run install:plugin
```

> **调试端口前提**：运行期挂载仅连接本机已开启的 `DevToolsActivePort`。推荐使用跨平台启动器 `node cli/sag-cli.mjs launch --port=9222`（默认礼让 Obsidian Prism 且绝不强杀已有进程），或以 `--remote-debugging-port=9222` 参数启动客户端；安装包本身零修改。

### 2. 离线工作台预览（不碰日常客户端）

```bash
git clone https://github.com/tone-leh/agy-Sag.git
cd agy-Sag
npm run workbench
```

访问 `http://127.0.0.1:4179` 即可基于模拟数据交互预览五栏设置中心、额度浮卡、15 套皮肤、`320px`–`920px` 分屏响应式布局、5 套综合联调场景、提示词库、书签、代码折叠、思考翻译与排队防重抢机制。

### 3. 命令行（CLI）速查

```bash
# 只读预览跨平台调试启动计划，或带端口启动 / 保活守护
node cli/sag-cli.mjs launch --dry-run --json
node cli/sag-cli.mjs launch --port=9222
node cli/sag-cli.mjs keepalive --preset=power --lang=zh-CN
node cli/sag-cli.mjs launch --print-launchagent

# 单次挂载、自动重连守护、状态查看与无损卸载
node cli/sag-cli.mjs attach --preset=power --lang=zh-CN
node cli/sag-cli.mjs watch --preset=essential --lang=ja
node cli/sag-cli.mjs status
node cli/sag-cli.mjs remove

# 只读预览或迁移 Obsidian Prism 设置（默认只读预演，不改 Prism 原文件）
node cli/sag-cli.mjs migrate-from-prism --dry-run

# 预设列表、10 国语言包校验与只读环境诊断
node cli/sag-cli.mjs presets
node cli/sag-cli.mjs i18n list
node cli/sag-cli.mjs i18n validate
node cli/sag-cli.mjs doctor

# 本地存储诊断、脱敏检索导出与独立备份
node cli/sag-cli.mjs storage audit
node cli/sag-cli.mjs storage search --q="Auxiliary Pane" --limit=10
node cli/sag-cli.mjs storage export --session="<SESSION_ID>" --format=md
node cli/sag-cli.mjs storage backup --out=/tmp/agy-backup --dry-run --json

# 控制配套插件 agy-NOV
node cli/sag-cli.mjs nov status
node cli/sag-cli.mjs nov preset power
node cli/sag-cli.mjs nov enable verify
```

---

## 架构目录与安全红线

```text
Antigravity 2.0 宿主（Electron + 本机 language_server 渲染界面）
 ├── Sidecar 与 CLI 层（Node.js >= 22，零 npm 运行依赖）
 │    ├── cli/sag-cli.mjs            — 统一命令行入口
 │    ├── cli/platform-utils.mjs     — 跨平台入口软链、真实路径校验与原子文件替换辅助
 │    ├── cli/shared/                — 有界流式读写、协同文件锁 (.lock/.reclaim)、跨端路径与本机回环传输
 │    ├── cli/{bundle,cdp,installer,launch,nov,storage,translation,watch}/
 │    │                              — 按职责拆分的纯 ESM 领域包 + 顶层 cli/*.mjs 兼容入口
 │    └── workbench/{http,page,scenarios,checks}/
 │                                   — 模块化离线工作台（入口：workbench/server.mjs）
 └── 渲染层模块（packages/core/，原生 UMD，全部支持无损 destroy()）
      ├── index.js & coexist.js      — 生命周期总控、配置清洗、4 档预设、14 模块目录与宿主礼让
      ├── prism-bridge.js & settings/tab-*.js
      │                              — 设置中心外壳、全局 Ctrl/Cmd+Alt+, 抽屉与各栏目独立渲染器
      ├── status-pill.js & styles.js — 底栏分段状态胶囊 HUD 与零 :has() 样式表
      ├── host-i18n*.js & locales/ext/
      │                              — 10 国语言 DOM 翻译引擎（542 核心词 + 分层扩展词库）
      └── 功能模块 (*.js)            — thought-translator、theme-studio、reading-nav、compact-guard、
                                       precompact-export、recovery-handoff、clean-slate、draft-guard、
                                       prompt-queue、prompt-library、outline-bookmarks、bookmark-vault、
                                       session-watchdog、session-radar、safe-auto-accept、quota-pulse、
                                       nov-synergy、context-source
```

1. **零修改 `app.asar`**：完整保留原厂二进制、macOS 公证签名与官方自动更新。
2. **零外网配额请求与零账号凭证**：`quotaPulse` 不读取 Google/OpenAI 等任何账号凭证，仅在配置本机端口与防跨站头后通过 Node 原生通道直连 `127.0.0.1`（绕过代理环境变量）查询本地只读摘要。
3. **高危审批不可绕过且公开入口强制校验**：`safeAutoAccept` 黑名单在任意策略下始终拦截危险命令与路径；`mountSag` 固定启用请求校验并在缺失校验通道时保持试运行与人工确认。
4. **零 `:has()`、零 `innerHTML`、无损还原**：全样式严格零 `:has()` 且无 `.ag-cs-` 命名冲突，文本节点安全渲染，关闭模块或执行 `remove` 后界面零残留。
5. **双星与社区共存**：与 `agy-NOV` 功能互补零重叠；自动识别 Obsidian Prism 的界面翻译、光学皮肤、右键菜单与侧边栏导航并执行礼让策略。

---

## 本地开发与验证

```bash
npm test                 # 运行沙箱隔离全量测试（54 个测试文件共 347 个用例；隔离沙箱默认跳过 1 项外部 Prism 仓库探测）
npm run gate:release     # 校验版本同步、CLI 隔离、压缩等价性、CSS/eval/体积上限、文档同步与隔离安装
npm run i18n:validate    # 校验全部 10 个内置包 + 9 个扩展翻译包（0 错误）
npm run workbench:smoke  # 对离线工作台执行 HTTP + VM 冒烟检查（30 项结构检查标记）
npm run doctor           # 只读本机环境与插件共存诊断
```

更多工程文档：[产品信息架构 (PRODUCT-IA.md)](./docs/PRODUCT-IA.md) · [技术架构 (ARCHITECTURE.md)](./docs/ARCHITECTURE.md) · [交接基线 (HANDOFF.md)](./docs/HANDOFF.md) · [历史路线图 (ROADMAP.md)](./docs/ROADMAP.md) · [贡献指南 (CONTRIBUTING.md)](./CONTRIBUTING.md) · [更新日志 (CHANGELOG.md)](./CHANGELOG.md)

---

## 致谢、上游引用与开源协议

以下开源项目与社区先驱为 `agy-Sag` 提供了上游词典或关键设计参考（完整版权与协议文本保留于 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)）：

- **[`yiheng8023/antigravity-chinese`](https://github.com/yiheng8023/antigravity-chinese)**（`v3.3.65`，`MIT License`）：`packages/core/locales/ext/zh-CN.json` 适配其简体中文界面词典与模板，其余 8 语种扩展包据此去重词表独立翻译完成。
- **[Obsidian Prism（`RMvdesi/obsidian-prism`）](https://github.com/RMvdesi/obsidian-prism)**（`GPL-3.0`）：启发了设置页嵌入、零 `:has()` 光学主题、流式字体淡入、平滑光标、长代码折叠大纲、`/btw` 工作流与双插件共存机制（本项目全部对应代码均在 MIT 协议下独立重写）。
- **[AGY Beautify（`AreSet01/antigravity-theme`）](https://github.com/AreSet01/antigravity-theme)** & **[`0DNANCY/agy-claude-style`](https://github.com/0DNANCY/agy-claude-style)**（`MIT`）：启发了多风格皮肤画廊与轻量化视觉样式方案。
- **[`sirmalloc/ccstatusline`](https://github.com/sirmalloc/ccstatusline)**（`MIT`） & **[`Owloops/claude-powerline`](https://github.com/Owloops/claude-powerline)**（`MIT`）：启发了底栏模块自适应分段状态胶囊 HUD。
- **[`SuperClaude-Org/SuperClaude_Framework`](https://github.com/SuperClaude-Org/SuperClaude_Framework)**（`MIT`）：启发了结构化斜杠指令与提示词模板体验。
- **[`cline/cline`](https://github.com/cline/cline)**（`Apache-2.0`） & **[`winfunc/opcode`](https://github.com/winfunc/opcode)**（`AGPL-3.0`，原 *Claudia*）：启发了每轮 `⤺` 恢复菜单、上下文可见性与跨会话检索。
- **[`tone-leh/agy-NOV`](https://github.com/tone-leh/agy-NOV)**（`MIT`）：原生双星工程工作台，共享视觉 Token 与零重叠协同边界。

---

## 开源协议

MIT © [tone-leh](https://github.com/tone-leh)
