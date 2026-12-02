# agy-Sag 开发与维护约定

本仓库（`agy-Sag`，原名 `agy-session-guard`）是面向 **Google Antigravity 2.0（Desktop / IDE）** 的**模块化、大而全、可自由按需开关的深度增强套件**（Zero-ASAR CDP 渲染层引擎 + Watch Sidecar + 离线存储体检 CLI）。

## 与 agy-NOV 的双星定位与零重叠边界

两个项目共同构成完整的 Antigravity 2.0 生态组合，目标为互相引荐、共同安装、功能零重叠：

- **`agy-NOV`（合规原生工作台）**：坚持零 ASAR 魔改、零 CDP 注入、100% 官方 MCP Apps (SEP-1865) 与 Lifecycle Hooks，升级不失效。负责 `review`（PR 级 Diff 审阅）、`guard`（PreToolUse 后端安全护盾与改前文件快照）、`xray`（跨会话只读 Token 透视）、`turbo`（批量搜索与日志压缩）、`radar`（多会话与 Swarm 状态看板）、`canvas`（视觉产物画布）、`mem`（代码锚定记忆图谱）、`ops`（模板库与工作区预算体检）、`remote`（手机 PWA / IM 远程审批与通知）、`verify`（Stop 校验门）、`worktree`（并行工作树编排）、`spec`（Spec-DAG 与草稿写锁）与 `studio`（只读本地库/文档工具）。
- **`agy-Sag`（界面与对话驾驶舱 / 激进深度增强套件）**：深入 Antigravity 渲染层 DOM、主对话流、输入区、外观与本地数据目录，承接纯原生 MCP 协议无法触及的交互与可视化能力。负责 `hostI18n`（10 国语言原生界面实时翻译）、`thoughtTranslate`（按需默认关闭的思考与标题多引擎实时翻译）、`compactGuard`（自定义 `/compact` 自动防爆与滚动盾）、`precompactExport`（压缩前脱敏导出）、`draftGuard`（未发送草稿保险箱）、`promptQueue`（运行中提示词排队发送）、`promptLibrary`（斜杠速填与变量提示词库）、`outlineBookmarks`（单轮书签与跨会话档案库）、`readingNav`（长代码块折叠与键盘轮次导轨）、`sessionWatchdog`（燃尽率与流式卡死监测）、`sessionRadar`（侧栏聚光与非视觉提醒）、`safeAutoAccept`（铁壁黑名单保护的前端规则自动审批）、`themeStudio`（零 `:has()` 光学主题与中文字体排版）、`quotaPulse`（只读双桶配额与限流监测）、统一状态胶囊 HUD 与 `storage-doctor`（本地存储只读体检、脱敏导出与原样独立备份）。详细架构与分层见 [docs/ROADMAP.md](./docs/ROADMAP.md) 与 [docs/PRODUCT-IA.md](./docs/PRODUCT-IA.md)。

## 架构基线与安全红线

1. **零运行时依赖（Zero Runtime Dependencies）**：全仓严格使用 Node.js >= 22 原生 API 与浏览器原生 UMD 模块，零 npm 依赖、零构建摩擦。
2. **默认 Zero-ASAR 与 100% 无损卸载**：不修改 `/Applications/Antigravity.app` 或 `app.asar`，保全 Apple 公证签名与官方自动更新；任意模块关闭或调用 `destroy()` 后 DOM 与宿主属性必须零残留。
3. **默认关闭高风险能力**：`safeAutoAccept`、`themeStudio`、`quotaPulse`、`outlineBookmarks`、`sessionRadar` 默认关闭；`safeAutoAccept` 的 `HARD_DENY_PATTERNS` 铁壁黑名单在任何策略下不可绕过，且缺失宿主请求校验通道时保持人工确认（仅开放高危检测与试运行记录）；`quotaPulse` 坚持 100% 只读、零账号凭证接触与零外网请求（仅允许向本机 `127.0.0.1` 语言服务端口发送随附防跨站头查询真实余量，绝不读取 Google OAuth、会话 Cookie 或 API 密钥，零封号风险）。
4. **物理级翻译与样式隔离**：`hostI18n` 必须跳过代码块、输入框、对话正文与斜杠命令名；全部 CSS 严格保持零 `:has()` 与零 `.ag-cs-*` 命名冲突；支持与 Obsidian Prism 冲突礼让/接管切换。
5. **Manifest 与隔离开发红线**：`plugin.json` 严格只保留官方支持字段；开发验收统一运行 `npm test`、`npm run workbench:smoke`、`npm run i18n:validate` 与 `npm run doctor`，严禁未经授权写入 `~/.gemini/config/plugins/` 或改动真实 `~/.gemini/antigravity/`。
6. **README、多语种同步与可翻译性规范**：每次版本更新、新增交互文案、变更快捷键或适配 Antigravity 新版界面时，必须同步更新全仓多语种内容——涵盖 `packages/core/host-i18n-packs.js` 全部 9 目标语种核心词条、`packages/core/i18n.js` 与各渲染模块内置多语种文案、多语种 DOM 文本识别正则（如 `prompt-queue.js` 全部 10 语种 `Send Now` 识别），以及双语 `README.md` 与 `README.zh-CN.md`（核对版本号、模块数、预设、双星能力、CLI 命令与验证状态），并确保 `npm run i18n:validate` 零错误；README 与多语言消费文档避免以图片形式插入文字内容（含 `img.shields.io` 徽章图片与含英文文案的静态 SVG 截图），改用可随页面语言切换自动翻译的纯文本与 Markdown 表格/列表。
