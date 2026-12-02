# agy-Sag

[简体中文](./README.zh-CN.md)

**Modular enhancement suite for Google Antigravity 2.0** *(formerly `agy-session-guard`)*

`agy-Sag` adds 14 independently toggleable interface and conversation enhancements plus offline storage diagnostics on top of Google Antigravity without altering `app.asar` or breaking app signatures. You get real-time 10-language UI translation, idle auto-compaction with draft protection, prompt queuing and reusable templates, long code folding and turn bookmarks, optical window themes, policy-gated approval checks, read-only quota readouts, and clean one-click removal with zero leftover DOM nodes or styles.

> **Version:** `v1.10.0` · **License:** [MIT](./LICENSE) · **Runtime:** Node.js >= 22 · **Dependencies:** Zero runtime npm deps · **Attachment:** Zero-ASAR CDP (Lossless) · **Companion:** [`agy-NOV`](https://github.com/tone-leh/agy-NOV)

> **Non-Affiliation Disclaimer:** `agy-Sag` is an independent open-source community project and is not affiliated with, sponsored by, or endorsed by Google LLC. References to "Antigravity" and "Google" describe software compatibility only.

---

## Companion Pairing: `agy-NOV` + `agy-Sag`

Both plugins target complementary surfaces of Google Antigravity 2.0 so installing them together introduces zero duplicate switches or overlapping behavior:

| Dimension | [`agy-NOV`](https://github.com/tone-leh/agy-NOV) · Native Protocol Workbench | **`agy-Sag`** (This Repo) · UI & Conversation Cockpit |
| :--- | :--- | :--- |
| **Mechanism** | Official MCP Apps (SEP-1865) + Lifecycle Hooks; zero CDP and zero client edits | Runtime renderer enhancement over CDP + background watcher + offline CLI |
| **Upgrade Resilience** | Survives Antigravity client updates via official plugin APIs | Leaves `app.asar` and notarized binaries untouched; Watch daemon re-attaches automatically |
| **Core Surface** | Side-pane and global engineering workbench, tool hooks, verification gates, git worktrees, spec locks, and remote gateways | Five-section Settings Hub, composer status capsule, 10-language UI translation, chat DOM helpers, prompt tools, themes, and local data tools |
| **Capabilities** | **13 native modules** (5 presets, 6–47 tools): `review`, `guard`, `xray`, `turbo`, `radar`, `verify`, `worktree`, `spec`, `studio`, `canvas`, `mem`, `ops`, `remote` | **14 toggleable UI modules** (4 presets) across Appearance, Conversation, and Alerts/Approvals, plus the offline `storage-doctor` CLI |

### Installing & Using Both Together

```bash
# 1) Native MCP Apps & Hooks workbench (no CDP required)
agy plugin install https://github.com/tone-leh/agy-NOV

# 2) Settings Hub, status capsule, 10-language UI & conversation cockpit
agy plugin install https://github.com/tone-leh/agy-Sag
```

When both plugins are installed, open **More → Companion plugin** inside `agy-Sag` Settings to manage `agy-NOV`:
- **Manage `agy-NOV` (`v0.5–v1.3.3`) in place**: Toggle all 13 `agy-NOV` modules, switch its 5 presets (`minimal` to `full`), prevent concurrent multi-window overwrites, and sync display languages across the 8 shared locales.
- **Reuse engineering templates**: Surface `agy-NOV` `ops` templates and native playbooks (`/nov-spec`, `/nov-debug`, `/nov-review`, `/nov-handoff`, `/nov-workflow`) inside the `Ctrl/Cmd+Alt+P` prompt library (read-only).
- **Prevent queue preemption & fill rollback prompts**: Pause `promptQueue` automatically whenever `agy-NOV` holds an active `spec` write-lock, surface pending `NOV` alerts in the status capsule, and add an optional per-turn `↺` menu to pre-fill a rollback request when `agy-NOV guard` is active.
- **Coordinated alerts & safety**: Combine `safeAutoAccept`'s frontend deny list with `agy-NOV`'s backend file snapshots and verification gate, and suppress duplicate alerts when both radar engines run together.

---

## Settings Hub & Status Capsule

- **Unified Settings**: Open via **Settings → Appearance**, `Ctrl/Cmd+Alt+,` (global drawer), or the **Settings** button in the composer status card. Everything is grouped into five clear sections: **Common**, **Appearance and language**, **Chat**, **Alerts and approvals**, and **More** (companion plugin, import/export, diagnostics).
- **Status Capsule HUD**: Sits discreetly beside the composer and highlights 5-hour remaining quota %, weekly remaining quota %, reset countdown, and context usage. Click to open the card for reset times, compaction threshold, collapsible details (including **New chat with summary**), and direct **Compact** / **Settings** actions.

---

## 14 Modular Features + Offline Storage CLI

Turn any module on or off in **Common** or via CLI flags. Disabled modules attach zero observers, timers, or listeners.

### Appearance & Language (`ui`)

| Module | Default | What It Does |
| :--- | :---: | :--- |
| **Native UI Translation** (`hostI18n`) | **ON** | Translates Antigravity 2.36+ desktop UI live across **10 languages** (~5,472–5,588 entries per target locale: 542 core phrases + layered extended packs + 444 pattern rules) while physically skipping code blocks, terminals, chat bubbles, math formulas, and `/slash` command names. Supports custom JSON packs and automatic yielding to Obsidian Prism. |
| **Optical Theme Studio** (`themeStudio`) | OFF | Full-window styling engine with **15 dark/light/stylized skins**, **8 one-click visual looks**, automatic light/dark pairing (locked once you select a specific skin), 7 accent choices, 4 surfaces, 4 corner radii, 6 code font stacks, smooth typing caret, horizon status glow, sanitized custom CSS, and variable sync to `plugin://` panes. |

### Conversation Tools (`conversation`)

| Module | Default | What It Does |
| :--- | :---: | :--- |
| **Auto-Compact Guard** (`compactGuard`) | **ON** | Monitors context usage against your chosen threshold (`off` or `50%–98%`, default `80%`) and runs silent `/compact` when idle while locking scroll position so reading older turns stays steady; also supports `/clear` fresh-chat restarts and post-compact resume anchors. |
| **Pre-Compact Export** (`precompactExport`) | **ON** | Paired under `compactGuard`: copies or downloads a secret-redacted Markdown recap (masking PEM keys, API keys, Bearer tokens, and JWTs) with optional condensed summary output before compaction. |
| **Draft Guard** (`draftGuard`) | **ON** | Auto-saves unsent composer drafts per session (7-day retention, 16 KB cap) for 1-click restore, reminds you when attachments need manual re-attaching, and keeps 30 redacted sent prompts recallable via `Ctrl+↑/↓` in an empty box. |
| **Prompt Queue** (`promptQueue`) | **ON** | Queues 1–20 follow-up prompts (up to 4,000 chars each) while the Agent streams, with inline edit and jump-to-top (`⏫`), pausing automatically if streaming is active, a draft exists, an approval card blocks input, an `agy-NOV` spec lock is held, or native `Send Now` is active. |
| **Prompt Library** (`promptLibrary`) | OFF | Composer button, `Ctrl/Cmd+Alt+P` palette, and empty-composer `//` menu with slash shortcuts, 6 bilingual `{{var=default}}` templates, local custom snippets, read-only `agy-NOV` playbooks, selection quotes, direct `+ Queue` enqueue, and a conversation/path right-click menu (`/btw`, `/plan`, `/compact`, `@path` insert). |
| **Reading Navigation** (`readingNav`) | OFF | Auto-folds long code blocks (`>= 40` lines default across chat, artifacts, auxiliary panes, and terminals) with a sticky line-count/expand/wrap/copy bar, adds `Alt+↑/↓` turn jumps, a pane-aware floating mini rail with smooth scroll-to-bottom (`⤓`), a responsive `Alt+F` outline search (down to `320px` split panes), and a keyboard-accessible Mermaid zoom/SVG export modal. |
| **Turn Bookmarks & Vault** (`outlineBookmarks`) | OFF | Adds per-turn bookmark stars, a 3-way `⤺` recovery menu (`agy-NOV` rollback prompt, focused `/compact`, or handoff copy), a floating `★ N` quick-jump drawer, and `Ctrl/Cmd+Shift+B` to search saved bookmarks or redacted local session transcripts. |
| **Thought & Title Translation** (`thoughtTranslate`) | OFF | Strictly off by default; translates Agent thinking blocks and optional sidebar/breadcrumb titles on demand via 5 engines (keyless dual-route web MT, OpenAI-compatible multi-profile keys, Anthropic, Gemini, or local Ollama) with local response caching, streaming updates, target-language skip, and Obsidian Prism yield. |

### Alerts, Approvals & Quota (`guard`)

| Module | Default | What It Does |
| :--- | :---: | :--- |
| **Stall & Burn Watchdog** (`sessionWatchdog`) | **ON** | Tracks turn burn rate (`≈N turns` in details), highlights usage spikes, and shows a quiet reminder when streaming pauses too long (3 min default, with `+5m` snooze). |
| **Sidebar Radar & Alerts** (`sessionRadar`) | OFF | Adds `All / Running / Awaiting` filters above the conversation sidebar with optional blurred-window desktop notifications, local WebAudio chimes, browser `speechSynthesis` voice alerts, and `HH:MM-HH:MM` quiet hours. |
| **Safe Auto-Accept** (`safeAutoAccept`) | OFF | Checks inline approval cards against `readonly-safe`, `dev-flow`, or `custom` rules behind a **non-bypassable hard deny list** (blocking destructive shell/Git/SQL/credential patterns and Windows PowerShell/CMD equivalents), with pause and a 50-entry audit log. Live clicking remains locked to simulation mode unless a trusted host request verifier is attached. |
| **Quota Pulse** (`quotaPulse`) | OFF | Tracks local 5h/7d turn budgets and parses page rate-limit / `Resets in ...` banners without reading any account credentials or making external network requests; optionally queries the local `127.0.0.1` Antigravity Language Server over direct loopback with the local process anti-CSRF header. |

### Offline Storage CLI (`storage-doctor`)

Run `agy-sag storage <audit|search|export|backup>` independently from any terminal:
- **`audit` / `search` / `export`**: Strictly read-only disk inspection for `~/.gemini/antigravity/`, SQLite WAL lock checks, sanitized cross-session keyword search, and secret-redacted Markdown/JSON exports safe to share.
- **`backup`**: Copies raw workspace files into a separate backup directory (`conversations/`, `annotations/`, `brain/`, and root-level files) while skipping symlinks, `.lock` files, active WAL-locked SQLite databases, non-core subdirectories, over-depth trees, unreadable/special filesystem entries, and files exceeding `512 MiB` (`2 GiB` total). Pass `--json` to review full `skipped` and `warnings` arrays; unreadable source directories exit non-zero as partial backups.

### 4 One-Click Scene Presets

Switch presets in **Common** or via CLI (`--preset=<id>`):
- **`essential` (default)**: `hostI18n` + `compactGuard` + `precompactExport` + `draftGuard` + `promptQueue` + `sessionWatchdog` (6 modules)
- **`i18n-only`**: Only `hostI18n` active (1 module)
- **`power`**: `essential` + `promptLibrary` + `outlineBookmarks` + `themeStudio` + `readingNav` + `quotaPulse` (11 modules)
- **`full-auto`**: Adds `sessionRadar` and `safeAutoAccept` (`readonly-safe` policy) on top of `power` (13 modules; `thoughtTranslate` stays off until manually enabled)

---

## Quick Start

### 1. Install as a Plugin

```bash
agy plugin install https://github.com/tone-leh/agy-Sag
```

Or install locally from source:

```bash
git clone https://github.com/tone-leh/agy-Sag.git
cd agy-Sag
npm run install:plugin
```

> **Debugging Port Prerequisite**: Runtime mounting connects strictly to a local `DevToolsActivePort`. Start Antigravity with `node cli/sag-cli.mjs launch --port=9222` (yields to Obsidian Prism and never force-kills existing processes) or launch the client with `--remote-debugging-port=9222`. `app.asar` is never modified.

### 2. Try Everything Safely Offline (Workbench)

```bash
git clone https://github.com/tone-leh/agy-Sag.git
cd agy-Sag
npm run workbench
```

Open `http://127.0.0.1:4179` to preview the five-section Settings drawer, quota card, 15 skins, `320px`–`920px` pane presets, 5 combined scenarios, prompt library, bookmarks, code folding, translation, and queued sends with simulated data.

### 3. CLI Reference

```bash
# Preview cross-platform CDP launch plan (read-only; yields to Obsidian Prism)
node cli/sag-cli.mjs launch --dry-run --json
node cli/sag-cli.mjs launch --port=9222
node cli/sag-cli.mjs keepalive --preset=power --lang=zh-CN
node cli/sag-cli.mjs launch --print-launchagent

# Attach once or run adaptive-backoff Watch Daemon across reloads/new windows
node cli/sag-cli.mjs attach --preset=power --lang=zh-CN
node cli/sag-cli.mjs watch --preset=essential --lang=ja
node cli/sag-cli.mjs status
node cli/sag-cli.mjs remove

# Preview or apply Obsidian Prism migration (read-only dry-run by default)
node cli/sag-cli.mjs migrate-from-prism --dry-run

# Inspect presets, 10-language packs, environment & coexistence health
node cli/sag-cli.mjs presets
node cli/sag-cli.mjs i18n list
node cli/sag-cli.mjs i18n validate
node cli/sag-cli.mjs doctor

# Offline storage audit, sanitized search/export, and raw isolated backup
node cli/sag-cli.mjs storage audit
node cli/sag-cli.mjs storage search --q="Auxiliary Pane" --limit=10
node cli/sag-cli.mjs storage export --session="<SESSION_ID>" --format=md
node cli/sag-cli.mjs storage backup --out=/tmp/agy-backup --dry-run --json

# Manage companion agy-NOV modules & presets directly
node cli/sag-cli.mjs nov status
node cli/sag-cli.mjs nov preset power
node cli/sag-cli.mjs nov enable verify
```

---

## Architecture & Safety Boundaries

```text
Antigravity 2.0 Host (Electron + localhost language_server UI)
 ├── Sidecar & CLI Layer (Node.js >= 22, zero runtime npm deps)
 │    ├── cli/sag-cli.mjs            — Unified CLI entrypoint
 │    ├── cli/platform-utils.mjs     — Symlink/realpath checks & cross-platform atomic rename helpers
 │    ├── cli/shared/                — Bounded I/O, cooperative .lock/.reclaim, paths, protocol & loopback HTTP/HTTPS transport
 │    ├── cli/{bundle,cdp,installer,launch,nov,storage,translation,watch}/
 │    │                              — Modular ESM domain packages + top-level cli/*.mjs compatibility facades
 │    └── workbench/{http,page,scenarios,checks}/
 │                                   — Modular offline workbench simulator (entry: workbench/server.mjs)
 └── Renderer Modules (packages/core/, vanilla UMD, 100% lossless destroy())
      ├── index.js & coexist.js      — Mount orchestrator, config schema, 4 presets, 14-module catalog & owner yield
      ├── prism-bridge.js & settings/tab-*.js
      │                              — Settings shell, global Ctrl/Cmd+Alt+, drawer & modular tab views
      ├── status-pill.js & styles.js — Segmented composer HUD & zero-:has() adaptive stylesheet
      ├── host-i18n*.js & locales/ext/
      │                              — 10-language DOM translator (542 core + layered ext packs)
      └── feature modules (*.js)     — thought-translator, theme-studio, reading-nav, compact-guard, precompact-export,
                                       recovery-handoff, clean-slate, draft-guard, prompt-queue, prompt-library,
                                       outline-bookmarks, bookmark-vault, session-watchdog, session-radar,
                                       safe-auto-accept, quota-pulse, nov-synergy, context-source
```

1. **Zero `app.asar` Modification**: Keeps Google binaries, macOS notarization, and automatic client updates intact.
2. **Zero External Quota Network Requests & Zero Credentials**: `quotaPulse` never accesses OAuth tokens, cookies, or API keys; optional local quota reads connect directly to `127.0.0.1` via Node core HTTP/HTTPS bypassing env proxies with only the local anti-CSRF header.
3. **Non-Bypassable Approval Blacklist & Verifier Gate**: Destructive patterns are rejected under every `safeAutoAccept` policy, and `mountSag` hard-enforces request verification (locking live clicks to simulation mode when no trusted verifier exists).
4. **Zero `:has()`, Zero `innerHTML`, Clean Removal**: Styles avoid `:has()` and `.ag-cs-*` collisions; UI nodes render with `textContent` and tear down cleanly via `destroy()` or `remove`.
5. **Dual-Star & Prism Coexistence**: Respects `agy-NOV` boundaries and yields gracefully to Obsidian Prism translators, themes, menus, and outlines unless explicitly switched to takeover mode.

---

## Development & Verification

```bash
npm test                 # Run isolated sandbox test suite (347 tests across 54 test files; 346 pass + 1 skipped external Prism checkout check)
npm run gate:release     # Verify version sync, CLI isolation, minifier parity, CSS/eval/bundle budgets, docs sync & staged install
npm run i18n:validate    # Validate all 10 built-in + 9 extended translation packs (0 errors)
npm run workbench:smoke  # Run automated HTTP + VM smoke verification against the offline workbench (30 markers)
npm run doctor           # Read-only local environment & coexistence diagnostics
```

Further documentation: [PRODUCT-IA.md](./docs/PRODUCT-IA.md) · [ARCHITECTURE.md](./docs/ARCHITECTURE.md) · [HANDOFF.md](./docs/HANDOFF.md) · [ROADMAP.md](./docs/ROADMAP.md) · [CONTRIBUTING.md](./CONTRIBUTING.md) · [CHANGELOG.md](./CHANGELOG.md)

---

## Acknowledgments, Upstream Credits & Inspiration

Open-source ecosystems move forward by standing on the shoulders of generous builders. We sincerely thank the authors and communities behind the projects below.

### 1. Upstream Open-Source Resources Adapted

Full upstream copyright headers and license texts are preserved verbatim in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md):

- **[`yiheng8023/antigravity-chinese`](https://github.com/yiheng8023/antigravity-chinese)** (`v3.3.65`, `MIT License`) — `packages/core/locales/ext/zh-CN.json` adapts its Simplified Chinese UI dictionary and dynamic pattern templates (converted to `{N}` capture syntax and deduplicated against `agy-Sag`'s 542-entry core pack), and the remaining 8 extended language packs were independently translated from the deduplicated English source table. In `agy-Sag`, UI localization runs through a Zero-ASAR DOM engine with lossless restore.

### 2. Design Inspiration & Ecosystem References

The following projects inspired our UX workflows, theme aesthetics, status HUD ergonomics, and coexistence architecture. All corresponding features in `agy-Sag` are clean-room independent implementations under the MIT License:

- **[Obsidian Prism (`RMvdesi/obsidian-prism`)](https://github.com/RMvdesi/obsidian-prism)** (`GPL-3.0`) — Trailblazing native optical UI suite for Google Antigravity. Inspired our **Settings → Appearance** embedded control hub, zero-`:has()` optical theme philosophy, stream feathering, smooth typing caret, horizon glow, long code-block folding & outline navigation, `plugin://` extension iframe theme synchronization, `/btw` context-menu ergonomics, and peaceful CDP/daemon coexistence protocol.
- **[AGY Beautify (`AreSet01/antigravity-theme`)](https://github.com/AreSet01/antigravity-theme)** — Antigravity Client Themes & Beautification Pack. Inspired `themeStudio`'s stylized skin gallery and 8 one-click visual looks.
- **[`0DNANCY/agy-claude-style`](https://github.com/0DNANCY/agy-claude-style)** (`MIT`) — Early Antigravity dark-mode styling and lightweight injection patterns.
- **[`sirmalloc/ccstatusline`](https://github.com/sirmalloc/ccstatusline)** (`MIT`) & **[`Owloops/claude-powerline`](https://github.com/Owloops/claude-powerline)** (`MIT`) — Inspired the compact segmented layout of our composer status capsule HUD.
- **[`SuperClaude-Org/SuperClaude_Framework`](https://github.com/SuperClaude-Org/SuperClaude_Framework)** (`MIT`) — Inspired structured slash-command and engineering template workflows in `promptLibrary`.
- **[`cline/cline`](https://github.com/cline/cline)** (`Apache-2.0`) & **[`winfunc/opcode`](https://github.com/winfunc/opcode)** (`AGPL-3.0`, formerly *Claudia*) — Inspired per-turn checkpoint recovery (`⤺` 3-way rewind menu paired with `agy-NOV guard`), context visibility, and cross-session archive management.
- **[`tone-leh/agy-NOV`](https://github.com/tone-leh/agy-NOV)** (`MIT`) — Our companion zero-CDP native MCP Apps & Lifecycle Hooks workbench sharing the `--nov-*` / `--sag-*` visual token system and zero-overlap pairing design.

> If you notice any missing attribution or inaccurate credit, please open an Issue or Pull Request and we will update it promptly.

---

## License

MIT © [tone-leh](https://github.com/tone-leh)
