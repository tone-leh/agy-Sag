# agy-Sag 产品信息架构与视觉规范（Product IA）

> 本文档是 `agy-Sag` 功能分层、设置面板组织、命名一致化与 `agy-NOV` 视觉统一的唯一权威参考，每次功能迭代须对照本文档执行简化检查，防止开关重复与入口膨胀。

---

## 一、五层产品功能层级（Target IA）

```text
L0 基础设施（常驻内核，不计入可选模块开关）
 ├── 统一设置中心（原生 Settings 页 / 右侧抽屉 Ctrl/Cmd+Alt+, / 状态卡直达）
 ├── 统一状态胶囊 HUD（分段式实时指标 + 快捷动作浮卡）
 └── 共存仲裁（coexist.js：配置迁移清洗、Prism 礼让切换、失焦低功耗休眠）

L1 界面（Tab: 外观与语言 | ui）
 ├── hostI18n        — 10 语种弱引用 DOM 原生界面翻译（默认 ON）
 └── themeStudio     — 零 :has() 15 套深浅与风格光学皮肤、8 套一键外观方案、材质圆角、代码字体、流式淡入与丝滑光标（默认 OFF）

L2 对话控制（Tab: 对话 | conversation）
 ├── compactGuard    — 自动静默 /compact、视口滚动盾与 /clear 轻重开（默认 ON，含 precompactExport 子开关）
 ├── draftGuard      — 按会话未发送草稿保险箱（默认 ON）
 ├── promptQueue     — 流式运行中提示词排队与五重安全熔断（默认 ON）
 ├── promptLibrary   — 斜杠速填、变量片段库与只读 NOV 模板面板（默认 OFF，power/full-auto 开启）
 ├── readingNav      — 长代码自动折叠、吸顶复制、ResizeObserver 响应式右导轨、Alt+F 搜索大纲与顺滑滚底（默认 OFF，power/full-auto 开启）
 ├── outlineBookmarks— 单轮星标书签与跨会话档案库 Ctrl/Cmd+Shift+B（默认 OFF）
 └── thoughtTranslate— 思考块与侧栏标题实时翻译（默认 OFF，5 类引擎独立侧载代理）

L3 提醒与自动确认（Tab: 提醒与自动确认 | guard）
 ├── sessionWatchdog — 燃尽率剩余轮数预测与流式卡死监测（默认 ON）
 ├── sessionRadar    — 侧栏运行/待确认聚光、失焦桌面与音频/本地语音提醒（默认 OFF）
 ├── safeAutoAccept  — 受铁壁黑名单保护的前端规则自动审批（默认 OFF；缺宿主校验通道或 mountSag 公开入口下锁定为试运行记录，实机保持人工确认）
 └── quotaPulse      — 零外网请求、零云端/OAuth/API 凭证 5h/7d 估算台账与倒计时，以及仅随附本地防跨站头的本机 127.0.0.1 回环只读余量摘要查询（默认 OFF）

L4 配套插件（更多 → 配套插件，内部由 tab-nov.js 渲染）
 └── agy-NOV 零端口桥 — 13 模块 / 5 预设即时热控 + 只读数据流呈现（guard/radar/mem/spec）
```

> **向后兼容与反膨胀约束**：`config.modules` 稳定维持 14 个模块开关（13 组常规独立开关 + `precompactExport` 嵌套子开关），后续演进坚持以能力内聚于既有模块与 `高级` / `更多` 页为主，避免开关泛滥。

---

## 二、设置中心结构与单一真源原则

### 1. 三处统一入口（共用同一视图渲染内核）
1. **原生 Settings → Appearance 页末尾**（当检测到 Obsidian Prism 设置卡片时嵌入其 `modules` 容器内，否则追加于外观设置页末尾）。
2. **全局设置抽屉**：按 `Ctrl/Cmd+Alt+,` 打开右侧 `420px` 抽屉（`Esc` 关闭，`destroy()` 零残留）。
3. **状态胶囊快捷卡**底部的「设置」。

### 2. 面板总体结构
| 栏目 | 内容 |
| --- | --- |
| 常用 | 场景预设与模块总开关 |
| 外观与语言 | 15 套整窗主题、8 套外观方案、明暗配对与界面语言 |
| 对话 | 压缩、排队、书签、草稿、代码折叠、提示词与翻译 |
| 提醒与自动确认 | 停滞、桌面与声音提醒、自动确认、用量阈值 |
| 更多 | 配套插件 agy-NOV、配置导入导出、诊断与数据检查 |

### 3. 单一真源强制规则（每个迭代后必检）
1. **总开关**统一放在「常用」。各栏目展示对应的细项。
2. **参数零重复**：`compactThreshold`（自动压缩阈值）等核心参数只在专属 Tab 出现，状态胶囊快捷卡只保留只读指标展示与高频动作（压缩、带摘要开启新对话、设置）。
3. **高阶必折叠**：`themeCompactSidebar`、`themeWideReadable`、`themeCustomCss`、自定义语言包 JSON 编辑器、`collectMissing`、`autoAcceptCustomPatterns`、`quotaSoftTurns5h/7d` 等高级项统一收纳在所属 Tab 的 `<details>` 折叠区内，保持日常视图清爽。
4. **设置搜索**按标题与别名列出结果。选择结果会跳到对应栏目并聚焦该设置。
5. **交互安全性**：恢复默认与高危配置重置全部采用内联互斥二次确认按钮，绝不调用 `window.confirm` / `window.alert`。

### 4. 底栏胶囊与对话工具

- 胶囊显示 5 小时与每周剩余额度和上下文占用。用量卡提供重置时间、自动压缩阈值与常用操作。
- 底栏和 `Ctrl/Cmd+Alt+P` 打开同一个提示词库，默认追加到当前草稿。书签夹由 `Ctrl/Cmd+Shift+B` 打开。
- 排队项与草稿在当前对话出现匹配的发送消息后确认。思考译文在会话或原文变化时丢弃迟到结果。「填入回滚请求」仅将请求填入对应对话。

### 5. 状态胶囊分段规则
- 状态胶囊与快捷卡只负责只读状态指标展示与快捷直达动作，`compactThreshold` 自动压缩阈值统一在设置中心「对话 (`conversation`)」Tab 调整，不在胶囊快捷卡或内嵌卡片中重复提供阈值切换按钮。
- 胶囊分段严格按模块开关动态增删（零额外配置键）：

| 分段 ID | 显示条件 | 展示文本 | 状态色（`tone`） |
| :--- | :--- | :--- | :--- |
| `ctx` | `modules.compactGuard` 开启且上下文 `%` 有效 | 12px 圆环 + `{pct}%` | 由 `computeTone(snap, cfg, watchdog)` 决定 |
| `eta` | `modules.sessionWatchdog` 开启；卡死且未忽略时显示停滞 `m:ss`，否则剩余轮数 `> 0` 时显示 `≈{n} 轮` | `停滞 {time}` / `≈{n} 轮` | 卡死 `warn`；单轮突增 `warm`；其余 `idle` |
| `quota` | `modules.quotaPulse` 开启且存在台账摘要 | `5h {pct}%`（优先实时观测，其次本地 5h 估算比例） | `ok`→`ok`、`warm`→`warm`、`warn`→`warn`、`limited`→`danger` |
| `queue` | `modules.promptQueue` 开启且 `itemCount > 0` | `队列 {n}`（暂停时追加 ` ⏸`） | 暂停 `warn`；其余 `idle` |
| `bookmarks` | `modules.outlineBookmarks` 开启且书签数 `> 0` | `★{n}` | `idle` |
| `autoAccept` | `modules.safeAutoAccept` 开启且运行未暂停 | `审批演练`（dryRun）或 `自动审批` | 演练 `idle`；运行中 `warm` |
| `nov` | `agy-NOV` 双星连接激活 | `NOV` | `accent` |
| `brand` | 以上分段全为空时兜底 | `agy-Sag` | `idle` |

---

## 三、统一术语命名表（UI 与文档一致化）

| 配置键 / 模块 ID | 中文唯一标准命名 | 英文唯一标准命名 | 废弃旧称（禁止新增使用） |
| :--- | :--- | :--- | :--- |
| `agy-Sag` | **agy-Sag** | **agy-Sag** | 领航哨 / Session Guard（仅保留内部代码别名） |
| `hostI18n` | 原生界面翻译 | Native UI Translation | 宿主汉化 |
| `compactGuard` | 自动压缩保护 | Auto-Compact Guard | 防爆盾 / 预警触发器 |
| `compactThreshold` | 自动压缩阈值 | Auto-Compact Threshold | 触发预警阈值 |
| `precompactExport` | 压缩前导出 | Pre-Compact Export | 导出兜底 |
| `draftGuard` | 草稿防丢 | Draft Guard | 草稿保险箱 |
| `promptQueue` | 提示词排队 | Prompt Queue | 指令队列 |
| `promptLibrary` | 提示词库 | Prompt Library | 快捷宏面板 |
| `outlineBookmarks` | 轮次书签与档案库 | Turn Bookmarks & Vault | 提问大纲 |
| `readingNav` | 阅读导航 | Reading Navigation | 代码折叠插件 |
| `sessionWatchdog` | 卡死与燃尽监测 | Stall & Burn Watchdog | 监控狗 |
| `sessionRadar` | 侧栏聚光与提醒 | Sidebar Radar & Alerts | 侧栏过滤 |
| `safeAutoAccept` | 安全自动审批 | Safe Auto-Accept | 自动审批策略 / 全自动 |
| `themeStudio` | 光学主题与排版 | Theme & Typography | 主题工坊 |
| `quotaPulse` | 配额脉冲 | Quota Pulse | 只读用量监测 |

---

## 四、与 `agy-NOV` 对齐的视觉设计 Token

新增 UI 样式统一在 `packages/core/styles.js` 中定义 `--sag-*` 变量，优先继承 Antigravity 宿主上下文变量并保持与 `agy-NOV`（`ui/src/styles/shell.css`）同一视觉体系，严禁使用 `:has()` 选择器，新增类名统一采用 `.ag-sag-*` 前缀。

| 设计维度 | Token 变量名 | 深色默认值 (`dark`) | 浅色默认值 (`light`) | 对齐 `agy-NOV` 规范 |
| :--- | :--- | :--- | :--- | :--- |
| **强调色** | `--sag-accent` | `#38bdf8` | `#0284c7` | 100% 对齐 `--nov-accent` |
| **成功态** | `--sag-success` | `#34d399` | `#059669` | 100% 对齐 `--nov-success` |
| **警告态** | `--sag-warning` | `#fbbf24` | `#d97706` | 100% 对齐 `--nov-warn` |
| **危险态** | `--sag-danger` | `#f87171` | `#dc2626` | 100% 对齐 `--nov-danger` |
| **卡片/条目圆角** | `--sag-radius-card` / `item` | `12px` / `9px` | `12px` / `9px` | 对齐 NOV `.nov-card` / 条目 |
| **按钮/Tab/徽章圆角** | `--sag-radius-btn` / `tab` / `badge` | `8px` / `7px` / `6px` | `8px` / `7px` / `6px` | 对齐 NOV `.nov-p-btn` / `.nov-tab` |
| **胶囊/Switch 圆角** | `--sag-radius-pill` | `999px` | `999px` | 对齐 NOV `.nov-switch` (40×22px) |
| **品牌渐变色带** | SVG Linear Gradient | `#38bdf8 → #818cf8 → #34d399` | 同左 | Sag 六边形 `S` 徽章 & NOV 迷你 `N` 徽章 |
| **无衬线字体栈** | `--sag-font-sans` | `Inter, -apple-system, ..., "PingFang SC", "Microsoft YaHei UI", sans-serif` | 同左 | 继承宿主 `--font-sans` 并强化 CJK 回退 |
| **等宽字体栈** | `--sag-font-mono` | `ui-monospace, SFMono-Regular, Menlo, monospace` | 同左 | 100% 对齐 `--nov-font-mono` |
