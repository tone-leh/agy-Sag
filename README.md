# agy-Sag

[简体中文](./README.zh-CN.md)

**Modular Zero-ASAR CDP deep-enhancement suite for Google Antigravity 2.0** *(formerly `agy-session-guard`)*

Live **10-language native UI translation** (~5,400 entries per locale), unified **five-section Control Hub & Global Drawer (`Ctrl/Cmd+Alt+,`)**, **segmented status capsule HUD**, **Prompt Library & Command Palette (`Ctrl/Cmd+Alt+P`)**, configurable auto `/compact` guard with viewport scroll shield, streaming **Prompt Queue**, crash-proof **Draft Vault**, turn bookmarks & cross-session archive, **policy-gated Auto-Accept** with a non-bypassable hard deny blacklist, zero-`:has()` **Optical Theme Studio**, read-only **Quota Pulse**, and offline **Storage Doctor** — **pick only the modules you want**.

> **Version:** `v1.10.0` · **License:** [MIT](./LICENSE) · **Runtime:** Node.js >= 22 · **Dependencies:** Zero runtime npm deps · **Architecture:** Zero-ASAR CDP (Lossless) · **Companion:** [`agy-NOV`](https://github.com/tone-leh/agy-NOV)

> **Non-Affiliation Disclaimer:** `agy-Sag` is an independent open-source community project and is not affiliated with, sponsored by, or endorsed by Google LLC. References to "Antigravity" and "Google" are used solely to describe software compatibility.

---

## Best Together: `agy-NOV` + `agy-Sag` (Dual-Star Synergy)

We maintain **two complementary, zero-overlap plugins** built specifically for Google Antigravity 2.0 so you can install both without duplication or conflict:

| Dimension | [`agy-NOV`](https://github.com/tone-leh/agy-NOV) — Native Protocol Workbench | **`agy-Sag`** (This Repo) — UI & Conversation Cockpit |
| :--- | :--- | :--- |
| **Architecture** | 100% official MCP Apps (SEP-1865) + Lifecycle Hooks; **zero ASAR, zero CDP** | Zero-ASAR Electron CDP renderer layer + Watch Sidecar + offline Storage CLI |
| **Upgrade Resilience** | Survives every Antigravity update natively via official plugin protocols | Leaves `app.asar` & Apple notarization untouched; auto re-attaches via Watch Daemon |
| **Core Scope** | Side-pane / global engineering workbench, pre-tool hooks, verify gates, worktrees, spec lock, artifacts & remote IM | Native five-section Settings Hub & global drawer, segmented HUD, 10-language UI translation, main chat DOM, composer palette/queue & local storage hygiene |
| **Included Modules** | **13 native zero-CDP modules** across 5 categories (5 presets, 6–47 tools): `review`, `guard`, `xray`, `turbo`, `radar`, `verify`, `worktree`, `spec`, `studio`, `canvas`, `mem`, `ops`, `remote` | **14 renderer modules + Storage CLI** (4 presets): `hostI18n`, `thoughtTranslate` (off by default), `themeStudio`, `readingNav`, `compactGuard`, `precompactExport`, `draftGuard`, `promptQueue`, `promptLibrary`, `outlineBookmarks`, `sessionWatchdog`, `sessionRadar`, `safeAutoAccept`, `quotaPulse`, `storage-doctor` |

### Built-In Dual-Star Synergy (Zero Extra Ports)

When both plugins are installed, open **More → Companion plugin** to manage agy-NOV.

- **Control `agy-NOV` (`v0.5–v1.3.3`) directly inside Antigravity Settings**: Toggle all **13 `agy-NOV` modules** organized by 5 categories, switch its **5 presets** (`minimal` 6 / `core` 12 / `power` 32 / `local-all` 43 / `full` 47 tools), enforce `expectedUpdatedAt` optimistic concurrency checks across multi-window edits, and auto-sync `hostI18nLocale` across the 8 shared locales in real time. Communication runs over CDP `Runtime.addBinding` (zero extra HTTP ports) to `agy-Sag`'s Watch Sidecar, which atomically updates `agy-NOV`'s `config.json` (`0600`) while `agy-NOV`'s native hot-sync updates `tools/list` live without adding any CDP code to `agy-NOV`.
- **Read-Only `agy-NOV` Template Sharing (`promptLibrary` × `agy-NOV ops`)**: Reads `agy-NOV`'s `ops/prompts.json` over the zero-port `sag:nov_templates` channel (strictly read-only, symlink-guarded, `<= 256 KB`) and surfaces 5 native NOV playbooks (`/nov-spec`, `/nov-debug`, `/nov-review`, `/nov-handoff`, `/nov-workflow`) right inside the `Ctrl/Cmd+Alt+P` palette.
- **Read-Only Live Feed & Per-Turn Rollback (`sag:nov_feed` × `guard` / `verify` / `spec` / `mem` / `radar` / `xray`)**: Aggregates read-only snapshots (`feed-snapshot.json` nested `summary` + `health-sweep.json`, `<= 64 KiB` each; module snapshots `<= 256 KB`, symlink-guarded, zero writes) to pause `promptQueue` automatically while `spec` write-lock is active, detect `configUpdatedAt` sync drift & per-module `setupStates`, display `remote` channel counts/bind mode, `turbo.autoRtk`, `verify` command counts, `radar` observed sessions & `mem`/`spec` totals in **More → Companion plugin** and HUD (`NOV 🔒` / `NOV ⛔` / `NOV · ΔN`), and add an optional per-turn `↺` button that pre-fills an `agy-NOV` rollback request in the composer (visible only when `agy-NOV guard` is active; appends safely without overwriting drafts).
- **Safety Shield Synergy (`safeAutoAccept` × `agy-NOV guard` / `verify`)**: Pairs frontend hard-deny auto-accept with `agy-NOV`'s PreToolUse secret shield, pre-edit file snapshots, and Stop verify gate.
- **Compaction × Memory & X-Ray (`compactGuard` × `agy-NOV mem` / `xray`)**: Coordinates auto-compaction with code-anchored architectural memory and token breakdown.
- **Zero-Duplicate Alert Arbitration (`sessionRadar` × `agy-NOV radar`)**: Detects when both alert engines are active and offers a 1-click deduplication toggle.

> **Recommended Setup — Install Both:**
> ```bash
> # 1) 13-module native MCP Apps engineering workbench (100% zero CDP, zero ASAR)
> agy plugin install https://github.com/tone-leh/agy-NOV
>
> # 2) Unified Settings Hub, HUD, 10-language UI & deep conversation suite (Zero-ASAR CDP)
> agy plugin install https://github.com/tone-leh/agy-Sag
> ```

---

## Unified Control Hub & Segmented Status HUD

- **Settings** opens from **Settings → Appearance**, `Ctrl/Cmd+Alt+,`, or the status card. The five sections are **Common**, **Appearance and language**, **Chat**, **Alerts and approvals**, and **More**. Common holds the module switches. Appearance offers 15 window themes, eight looks, and a live color preview. More contains the companion plugin, import/export, and local storage checks.
- **Composer status** shows the 5-hour and weekly quota remaining alongside context used. Open the capsule for reset times, context usage and its compaction threshold, folded details (including **New chat with summary**), and quick actions **Compact** and **Settings**.

---

## 14 Modular Capabilities + Storage Doctor CLI (Pick Only What You Need)

Every module in **`agy-Sag`** is independently toggleable from the **Common** tab or CLI. Disabled modules run zero DOM observers, zero listeners, and zero timers.

| Layer | Module | Default | Risk / Isolation | What It Does |
| :---: | :--- | :---: | :--- | :--- |
| **L1** | **Native UI Translation** (`hostI18n`) | **ON** | 100% Offline · Lossless | Real-time multi-language localization for Antigravity 2.36+ UI across **10 languages** (`zh-CN`, `zh-TW`, `ja`, `ko`, `es`, `fr`, `de`, `ru`, `pt-BR`, `en`). ~5,472–5,588 entries per target locale (542 core + layered extended packs + 444 regex patterns covering composite steps & Swarm labels), 6 whitelisted attributes, shortcut/punctuation assembly, 5ms + 600-node dual slicing, per-node React write-conflict fuse, physical skip isolation (code / CLI cmds / chat bubbles / KaTeX & MathJax / slash commands), Shadow DOM recursion, and custom JSON pack import. |
| **L1** | **Thought & Title Translation** (`thoughtTranslate`) | OFF | **Off by default** · Sidecar Proxy | Real-time translation for agent thinking blocks and optional sidebar/breadcrumb titles. Supports **5 engines**: keyless dual-route MT (Google GTX + Bing failover with backtick/path protection), BYO API Key **OpenAI-compatible multi-profile** (OpenAI / Gemini / DeepSeek / OpenRouter / Groq / LM Studio), **Anthropic**, **Gemini**, and offline local **Ollama**. Features `0600` disk-persisted cache (600 entries), macOS/env system proxy HTTP CONNECT tunneling, 9-language technical note prompts (`technical`/`concise`), reasoning-model no-thinking guard, 48k chunking, zero-port SSE streaming, 20-title batch translation, target-language skip, and Prism auto-yield. |
| **L1** | **Theme & Aesthetics** (`themeStudio`) | OFF | 100% Offline | Zero-`:has()` full-surface optical theme & motion engine: **15 dark/light/stylized skins** with unified light/dark semantic tokens across all drawers/capsules, **8 one-click visual looks**, responsive non-truncated skin cards, automatic dark/light pairing (auto-locked when you pick a specific skin) with self-healing style/attribute re-sync, dark-mode dialog contrast fixes, right-side **Auxiliary Pane** (Subagents / Background Tasks / Files Changed / Terminals) surface styling, 7 accent overrides, 4 surface materials (Clean / Smoked Facets / Paper & Ink / Aurora Glass), 4 corner styles, 6 monospace stacks (incl. Sarasa SC) + ligatures, CJK tuning, `CSS.highlights` 5-step velvet stream fade, FastDOM smooth typing caret, 0fps semantic horizon glow (Browser-Hole safe), sanitized custom CSS, and `plugin://` extension iframe sync. |
| **L1** | **Reading Navigation** (`readingNav`) | OFF | 100% Offline | Streaming-safe auto-folding for long code blocks (`>= 40` lines default, configurable `20/40/60/80`, covering chat, `artifact-view`, `auxiliary-pane` & `terminal-panel`) with `scrollTop` fold compensation, sticky line-count/expand/wrap/copy bar, `Alt+↑/↓` turn navigation, uncapped rail with smooth scroll-to-bottom (`⤓`), responsive `Alt+F` searchable outline (wraps cleanly down to `320px` panes with empty-state reset & focus restore), 1-click fold-all code/steps, and zero-`innerHTML` Mermaid zoom modal (`+` / `-` / `0` keyboard zoom, focus trap & SVG export; auto-yields to Prism outline nav). |
| **L2** | **Auto-Compact Guard** (`compactGuard`) | **ON** | 100% Offline | Configurable compaction threshold (`off` or `50%–98%`, default `80%`), silent auto-compact with viewport scroll shield, Lexical two-step slash menu support, `/clear` clean-slate restart, and post-compact anchor recovery. |
| **L2** | **Pre-Compact Export** (`precompactExport`) | **ON** | 100% Offline | Nested under `compactGuard`: secret-redacted Markdown copy and `.md` file download before compaction (masks PEM private keys, API keys, Bearer tokens & JWTs) plus condensed denoised summary mode. |
| **L2** | **Draft Guard** (`draftGuard`) | **ON** | 100% Offline | Debounced per-session auto-save for unsent composer prompts (7-day TTL, 16 KB cap) with one-line restore, composer image/file attachment count reminder (`re-attach manually`), plus a 30-item redacted sent prompt history recalled via `Ctrl+↑/↓` in empty composers. |
| **L2** | **Prompt Queue** (`promptQueue`) | **ON** | 100% Offline | Queue 1–20 follow-up prompts (`<= 4,000` chars per item) while the Agent is streaming with direct handoff from `promptLibrary` (`+ Queue`), inline editing, 1-click jump-to-top priority (`⏫`), and **5 safety circuit-breakers** (streaming active, composer draft occupied, blocking approval card, `agy-NOV spec` write-lock active, or native `Send Now` queue active). |
| **L2** | **Prompt Library** (`promptLibrary`) | OFF | 100% Offline · Read-Only NOV | Composer button, `Ctrl/Cmd+Alt+P` palette & empty-composer `//` trigger featuring slash shortcuts, 6 bilingual `{{var=default}}` templates, local snippets (CRUD + 128 KB import/export), read-only `agy-NOV` `ops` templates & 5 native playbooks (`/nov-spec`, `/nov-debug`, `/nov-review`, `/nov-handoff`, `/nov-workflow` when NOV is connected), selection quote/template pill, two-click overwrite confirmation when replacing drafts, session-switch rebind prompt, direct `+ Queue` enqueue, and a Prism-yielding standalone conversation/path context menu (with `/btw` side question, `/plan`, `/compact`, template fill & cross-platform POSIX/Windows `@path` insertion). Never overwrites drafts silently or auto-submits. |
| **L2** | **Turn Bookmarks & Vault** (`outlineBookmarks`) | OFF | 100% Offline · Read-Only Search | Inline star button, per-turn `⤺` 3-way recovery menu (pre-fill `agy-NOV` rollback request / `/compact` focus / up-to-turn handoff copy), floating `★ N` quick-jump drawer, and `Ctrl/Cmd+Shift+B` archive switching between `★ Bookmarks` and zero-port read-only `🔍 All Sessions` sanitized transcript search. |
| **L3** | **Stall & Burn Watchdog** (`sessionWatchdog`) | **ON** | 100% Offline | Rolling burn-rate estimator (`≈N turns` in HUD), single-turn spike indicator, and streaming stall detector (default 3 min) with `+5m` snooze. |
| **L3** | **Sidebar Radar & Alerts** (`sessionRadar`) | OFF | 100% Offline | Sidebar `All / Running / Awaiting` filter bar with blurred-window OS notifications, off-by-default zero-network WebAudio synthesized chimes, local browser `speechSynthesis` voice alerts, and `HH:MM-HH:MM` quiet hours. |
| **L3** | **Safe Auto-Accept** (`safeAutoAccept`) | OFF | **Off by default** · Local | Policy-gated inline approval checker (`readonly-safe`, `dev-flow`, `custom`) protected by a **non-bypassable hard deny blacklist** (`rm -rf`, `git push --force`, `git reset --hard`, `DROP TABLE`, `curl\|sh`, `sudo`, `.env`, `~/.ssh`, plus Windows PowerShell/CMD destructive commands), dry-run trial mode, pause toggle, and 50-entry audit log. Live clicking stays disabled until a trusted host request verification callback is supplied. |
| **L3** | **Quota Pulse** (`quotaPulse`) | OFF | Local · Read-Only | Zero external outbound network requests & zero cloud/OAuth credentials: tracks local 5h/7d turn estimates and UI rate-limit / `Resets in ...` countdowns, and optionally sends loopback (`127.0.0.1`) read-only quota queries to the local Antigravity Language Server using only the local process anti-CSRF header. |
| **CLI** | **Storage Doctor** (`storage-doctor`) | CLI | Read-Only Audit & Raw Backup | Offline CLI (`agy-sag storage audit\|backup\|export\|search`) that inspects `~/.gemini/antigravity/` disk usage, orphan folders, and SQLite `.db-wal` lock status, runs read-only sanitized search/Markdown/JSON exports (`audit`/`search`/`export`), and creates isolated raw local backups of covered files via `storage backup` (copies root-level regular files plus `conversations/`, `annotations/`, and `brain/`; skips symlinks, plain `.lock` files, active locked SQLite WAL/SHM databases, other subdirectories, deep subtrees past traversal limits, unreadable/special entries, and files exceeding 512 MiB per-file or 2 GiB total caps — run with `--json` to inspect full `skipped` and `warnings` details; use `storage export` before sharing). |

### One-Click Scene Presets

Switch presets anytime in Settings or via CLI (`--preset=<name>`):

- **`essential` (default)**: `hostI18n` + `compactGuard` + `precompactExport` + `draftGuard` + `promptQueue` + `sessionWatchdog`
- **`i18n-only`**: Only `hostI18n` enabled for pure native multi-language UI translation
- **`power`**: `essential` + `readingNav` + `promptLibrary` + `outlineBookmarks` + `themeStudio` + `quotaPulse`
- **`full-auto`**: 13 modules enabled (`thoughtTranslate` stays off until manually enabled; `safeAutoAccept` defaults to `readonly-safe` trial mode)

---

## Native Multi-Language UI Translation (`hostI18n`)

Antigravity 2.x bundles its web UI inside the notarized Go `language_server` binary without a built-in locale switcher. **`agy-Sag`** delivers lossless multi-language localization at runtime via Zero-ASAR CDP:

- **10 Built-in Languages**: `en` (Original restore), `zh-CN` (简体中文), `zh-TW` (繁體中文), `ja` (日本語), `ko` (한국어), `es` (Español), `fr` (Français), `de` (Deutsch), `ru` (Русский), `pt-BR` (Português)
- **Strict Content Isolation**: Physically skips `<code>`, `<pre>`, Monaco editors, `.xterm` terminals, Lexical inputs, user/assistant message bubbles, git branch pills, workspace names, and `/slash` command names (translating only the description beside commands).
- **Zero Memory Leaks & Lossless Hot-Switch**: Stores original node text and whitelisted attributes (`placeholder`, `title`, `aria-label`) in `WeakMap` snapshots with a bounded 8,000-entry FIFO cache. Switching back to `en` or calling `destroy()` restores 100% of the DOM immediately.
- **Coexistence Arbitration**: Detects Obsidian Prism's host translator (`html[data-ag-prism-host-i18n="active"]`) and yields cleanly by default, or lets you switch to `takeover` in Settings.
- **Layered Extended Dictionaries (~5,500 entries/locale)**: Uses a 3-tier merge hierarchy (`Custom Imported Pack > Built-in 542 Core > Extended Pack`). Built-in extended packs (`packages/core/locales/ext/*.json`, derived from MIT [`yiheng8023/antigravity-chinese`](https://github.com/yiheng8023/antigravity-chinese) plus multi-language translations) load via three paths: single-locale CDP preload (`<= 1.6 MB` cap), on-demand zero-port `sag:ext_pack` Watch Bridge requests, and read-only Workbench `/ext/<locale>.json` routes. Validate anytime with `npm run i18n:validate`. See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

---

## Quick Start

### 1. Install as an Antigravity Plugin (Recommended)

```bash
agy plugin install https://github.com/tone-leh/agy-Sag
```

Or install locally from a cloned checkout:

```bash
git clone https://github.com/tone-leh/agy-Sag.git
cd agy-Sag
npm run install:plugin
```

> **CDP Prerequisite**: Zero-ASAR CDP attachment connects only to an already-open localhost debugging port (`DevToolsActivePort`). Start Antigravity with `node cli/sag-cli.mjs launch --port=9222` (macOS/Windows/Linux, yields automatically to Obsidian Prism and never force-kills existing processes), or launch directly via `open -a Antigravity --args --remote-debugging-port=9222`. `agy-Sag` never modifies `app.asar`.

### 2. Preview All Modules Safely Offline (Zero-Touch Workbench)

```bash
git clone https://github.com/tone-leh/agy-Sag.git
cd agy-Sag
npm run workbench
```

Open `http://127.0.0.1:4179` for an offline preview with simulated data. Try the five-section Settings drawer, quota and context card, 15 themes, responsive `320px`–`920px` pane presets, 5 interactive scenario runners, prompt library, bookmarks, code folding, translation, and queued sends.

### 3. Unified CLI Reference

```bash
# Preview safe cross-platform CDP launch plan (read-only; yields to Obsidian Prism)
node cli/sag-cli.mjs launch --dry-run --json

# Launch Antigravity with CDP port or keepalive watch loop (keepalive auto-propagates launched port; supports ANTIGRAVITY_BIN & --auto-relaunch-cold-start within 5s)
node cli/sag-cli.mjs launch --port=9222
node cli/sag-cli.mjs keepalive --preset=power --lang=zh-CN

# Preview or apply smooth migration from Obsidian Prism (read-only redacted preview by default; Prism files untouched)
node cli/sag-cli.mjs migrate-from-prism --dry-run

# Print macOS LaunchAgent plist template for zero-touch CDP keepalive
node cli/sag-cli.mjs launch --print-launchagent

# Attach once with optional preset & display language (pass --port=9222 if launched with a fixed port)
node cli/sag-cli.mjs attach --preset=power --lang=zh-CN

# Run adaptive-backoff Watch Daemon (auto-reattaches across reloads/new windows)
node cli/sag-cli.mjs watch --preset=essential --lang=ja

# Environment, CDP, Obsidian Prism & agy-NOV coexistence diagnostics (read-only)
node cli/sag-cli.mjs doctor

# Validate & list all 10 built-in UI translation packs + 9 extended packs
node cli/sag-cli.mjs i18n validate
node cli/sag-cli.mjs i18n list

# Audit local Antigravity storage, WAL lock status, redacted search/export, or raw local backup
node cli/sag-cli.mjs storage audit
node cli/sag-cli.mjs storage search --q="Auxiliary Pane" --limit=10
node cli/sag-cli.mjs storage backup --out=/tmp/agy-backup --dry-run
node cli/sag-cli.mjs storage export --session="<SESSION_ID>" --format=md

# Control companion agy-NOV modules & presets directly from agy-Sag CLI (zero CDP added to NOV)
node cli/sag-cli.mjs nov status
node cli/sag-cli.mjs nov preset power
node cli/sag-cli.mjs nov enable verify

# Cleanly remove every DOM node, style & global from active windows
node cli/sag-cli.mjs remove
```

---

## Architecture & Safety Guarantees

```text
Antigravity 2.0 Host (Electron 44 + language_server localhost UI)
 ├── Sidecar / CLI Layer (Node.js >= 22, 0 npm dependencies)
 │    ├── cli/sag-cli.mjs        — Unified CLI (launch, keepalive, attach, watch, doctor, i18n, storage, nov, workbench)
 │    ├── cli/platform-utils.mjs — Cross-platform CLI entry/symlink guard, Win/POSIX path containment & atomic rename retry
 │    ├── cli/shared/            — Domain errors, cross-platform XDG/AppData paths, bounded streaming/file I/O, cooperative .lock/.reclaim, protocol & transport
 │    ├── cli/{cdp,launch,watch,nov,storage,translation,bundle,installer}/ — Modular ESM domain packs (`cli/bundle/` includes sync RFC-1951 `_sagInf` & conservative local minifier) with top-level `cli/*.mjs` compatibility facades
 │    ├── cli/watch-daemon.mjs   — Adaptive-backoff (3s -> 30s) CDP watcher, coalesced quota summary, live nov:feed push & zero-port bridge
 │    ├── cli/nov-bridge.mjs     — NOV DUAL-STAR-CONTRACT paths (XDG/AppData/owned PLUGIN_DATA), cooperative `.lock+.reclaim` & read-only redacted feed loader
 │    └── workbench/{http,page,scenarios,checks}/ — Modular offline interactive sandbox (`workbench/server.mjs` facade, 5 scenarios & `320px`–`920px` pane presets)
 └── Renderer UMD Modules (packages/core/, 100% lossless destroy())
      ├── coexist.js             — Config schema, 4 presets, 14-module catalog, owner yield & hibernation
      ├── host-i18n*.js          — 10-language WeakMap DOM translator + 542 core + layered ~4.5k/locale ext packs (locales/ext/)
      ├── thought-translator.js  — Off-by-default thought & sidebar title translator (bilingual / translated-only, Prism yield)
      ├── compact-guard.js       — Auto-silent /compact, scroll shield, clean-slate /clear & recovery
      ├── draft-guard.js         — Per-session unsent draft vault
      ├── prompt-queue.js        — Streaming follow-up queue with 5 safety circuit-breakers (incl. NOV spec lock & Send Now)
      ├── prompt-library.js      — Ctrl/Cmd+Alt+P command palette, {{var}} snippets & read-only agy-NOV templates
      ├── reading-nav.js         — Long code block auto-folding, sticky copy bar & Alt+↑/↓ mini turn rail
      ├── safe-auto-accept.js    — Policy-gated auto-accept + non-bypassable POSIX/Windows hard deny blacklist
      ├── theme-studio.js        — Zero-:has() 15 optical skins, 8 looks, surfaces, stream fade & smooth caret
      ├── quota-pulse.js         — Read-only 5h/7d quota tracker & rate-limit signal parser
      ├── status-pill.js         — Unified segmented composer HUD capsule & Prism context card embed
      ├── settings/tab-*.js      — Modular five-section Settings renderers (overview, ui, conversation, guard, nov, advanced)
      └── prism-bridge.js        — Settings Hub shell, global search, shortcut sheet & Ctrl/Cmd+Alt+, drawer
```

**Hard Safety Boundaries**:
1. **Zero `app.asar` modification**: Preserves Google Developer ID signatures, macOS notarization, and automatic updates.
2. **Zero external network requests & zero account credentials**: `quotaPulse` never reads Google/OpenAI OAuth tokens, cookies, API keys, or rotates accounts; local quota queries connect directly to `127.0.0.1` via Node core HTTP/HTTPS bypassing environment proxies and sending only the local process anti-CSRF header.
3. **Non-bypassable `safeAutoAccept` blacklist**: Destructive shell/Git/SQL/secret patterns are rejected even when `policy: "custom"` allows `.*`.
4. **Zero `:has()`, zero `innerHTML`, zero residue**: Full CSS stays free of `:has()` and `.ag-cs-` collisions; every module renders safely via `textContent` and tears down cleanly via `destroy()` / `remove`.
5. **Peaceful coexistence**: Detects and honors `agy-NOV` (zero functional overlap) and Obsidian Prism (shared settings panel, context-card embed, right-click menu yield & translator/theme yield policy).

---

## Development & Verification

```bash
npm test                 # Run isolated native node:test suite (347 tests across 54 test files; 346 run + 1 external-checkout skip in sandbox)
npm run gate:release     # Verify version alignment, CLI workbench isolation, minifier parity, CSS/eval/bundle budgets, docs sync & staged install
npm run i18n:validate    # Validate all 10 built-in + 9 extended UI translation packs (0 errors)
npm run workbench:smoke  # Run automated HTTP smoke check against the offline workbench (30 markers)
npm run doctor           # Read-only local environment diagnostics
```

See [CONTRIBUTING.md](./CONTRIBUTING.md), [docs/ROADMAP.md](./docs/ROADMAP.md), and [docs/PRODUCT-IA.md](./docs/PRODUCT-IA.md) for contribution guidelines, multi-phase architecture, and upcoming modules.

---

## Acknowledgments, Upstream Credits & Inspiration

Open-source ecosystems move forward by standing on the shoulders of generous builders. We sincerely thank the authors and communities behind the projects below.

### 1. Upstream Open-Source Resources Adapted

Full upstream copyright headers and license texts are preserved verbatim in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md):

- **[`yiheng8023/antigravity-chinese`](https://github.com/yiheng8023/antigravity-chinese)** (`v3.3.65`, `MIT License`) — `packages/core/locales/ext/zh-CN.json` adapts its Simplified Chinese UI dictionary and dynamic pattern templates (converted to `{N}` capture syntax and deduplicated against `agy-Sag`'s 542-entry core pack), and the remaining 8 extended language packs were independently translated from the deduplicated English source table. In `agy-Sag`, UI localization runs through a Zero-ASAR DOM engine with `WeakMap` lossless restore.

### 2. Design Inspiration & Ecosystem References

The following projects inspired our UX workflows, theme aesthetics, status HUD ergonomics, and coexistence architecture. All corresponding features in `agy-Sag` are clean-room independent implementations under the MIT License:

- **[Obsidian Prism (`RMvdesi/obsidian-prism`)](https://github.com/RMvdesi/obsidian-prism)** (`GPL-3.0`) — A trailblazing native optical UI suite for Google Antigravity. Inspired our **Settings → Appearance** embedded control hub, zero-`:has()` optical theme philosophy, `CSS.highlights` velvet stream feathering, FastDOM smooth typing caret, `0fps` semantic horizon glow, long code-block folding & outline navigation, `plugin://` extension iframe theme synchronization, `/btw` context-menu ergonomics, and peaceful CDP/daemon coexistence protocol.
- **[AGY Beautify (`AreSet01/antigravity-theme`)](https://github.com/AreSet01/antigravity-theme)** — Antigravity Client Themes & Beautification Pack. Its creative stylized themes (Matcha, Persona 5 Phantom, Doodle, Pixel) and rapid CDP skin switching directly inspired `themeStudio`'s stylized skin gallery and 8 one-click visual looks.
- **[`0DNANCY/agy-claude-style`](https://github.com/0DNANCY/agy-claude-style)** (`MIT`) — Early pioneer in Antigravity dark-mode styling, visual polish, and lightweight injection patterns.
- **[`sirmalloc/ccstatusline`](https://github.com/sirmalloc/ccstatusline)** (`MIT`) & **[`Owloops/claude-powerline`](https://github.com/Owloops/claude-powerline)** (`MIT`) — Inspired the compact, modular, toggle-driven layout of our composer segmented status capsule HUD.
- **[`SuperClaude-Org/SuperClaude_Framework`](https://github.com/SuperClaude-Org/SuperClaude_Framework)** (`MIT`) — Inspired structured slash-command and engineering prompt template workflows in `promptLibrary`.
- **[`cline/cline`](https://github.com/cline/cline)** (`Apache-2.0`) & **[`winfunc/opcode`](https://github.com/winfunc/opcode)** (`AGPL-3.0`, formerly *Claudia*) — Inspired per-turn checkpoint recovery (`⤺` 3-way rewind menu paired with `agy-NOV guard`), context visibility, and cross-session archive management.
- **[`tone-leh/agy-NOV`](https://github.com/tone-leh/agy-NOV)** (`MIT`) — Our companion zero-CDP native MCP Apps & Lifecycle Hooks workbench sharing the `--nov-*` / `--sag-*` visual token system and zero-overlap dual-star design.

> If you notice any missing attribution or inaccurate credit, please open an Issue or Pull Request and we will update it promptly.

---

## License

MIT © [tone-leh](https://github.com/tone-leh)
