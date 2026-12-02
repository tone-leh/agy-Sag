# agy-Sag Architecture

## Design Principles

1. **Zero-ASAR & Zero Runtime Dependencies**: Built strictly on Node.js >= 22 built-ins and plain UMD browser modules (`packages/core/`). Never touches `app.asar`, Apple Developer ID notarization, or `language_server` binaries.
2. **Modular & Pick-What-You-Need (14 Modules + 4 Presets + Offline CLI)**:
   - **Appearance & Language (`ui`)**: `hostI18n` (ON by default), `themeStudio` (OFF by default).
   - **Conversation (`conversation`)**: `compactGuard` (ON by default), `precompactExport` (ON by default, nested under `compactGuard`), `draftGuard` (ON by default), `promptQueue` (ON by default), `promptLibrary` (OFF by default), `readingNav` (OFF by default), `outlineBookmarks` (OFF by default), `thoughtTranslate` (OFF by default).
   - **Alerts, Approvals & Quota (`guard`)**: `sessionWatchdog` (ON by default), `sessionRadar` (OFF by default), `safeAutoAccept` (OFF by default), `quotaPulse` (OFF by default).
   - **Presets**: `essential` (default, 6 modules), `i18n-only` (1 module), `power` (11 modules), `full-auto` (13 modules; `thoughtTranslate` stays off until manually enabled).
   - Disabled modules stop all DOM observers, listeners, and timers.
3. **Hardened Safety Defaults**:
   - `safeAutoAccept` enforces a non-bypassable `HARD_DENY_PATTERNS` blacklist across every policy mode; `mountSag` hard-enforces `requireVerifiedRequest: true`, locking live clicks to `effectiveDryRun` simulation mode when no trusted host verifier is attached.
   - `quotaPulse` runs with zero external outbound network requests and zero cloud/OAuth/API credentials, supporting optional direct loopback HTTP/HTTPS queries to local `127.0.0.1` Language Server endpoints bypassing env proxies with only the local anti-CSRF header.
   - `thoughtTranslate` stays off by default; optional user API keys stay isolated in user-only (`0600`) files excluded from exports and backups, and requests go strictly through SSRF-hardened Node proxies.
4. **Zero-Overlap Companion Pairing with `agy-NOV`**: `agy-NOV` owns native MCP Apps (SEP-1865) + Lifecycle Hooks (`review`, `guard`, `xray`, `turbo`, `radar`, `verify`, `worktree`, `spec`, `studio`, `canvas`, `mem`, `ops`, `remote`), while `agy-Sag` owns renderer DOM ergonomics, 10-language UI translation, composer workflows, optical themes, and offline storage diagnostics.
5. **100% Lossless Teardown**: Calling `destroy()` or running `REMOVE_EXPRESSION` restores translated DOM nodes/attributes via `WeakMap` snapshots, removes injected `<style>` tags, removes `data-ag-sag-*` / `data-ag-sg-owned` nodes and `.ag-sag-rnav-pad*` / `.ag-sg-pill-host-rel` helper classes, and deletes module globals.

## Module Topology (`v1.10.0`)

```text
cli/ (Node.js >= 22, zero runtime npm deps)
 ├── sag-cli.mjs            — Unified CLI entrypoint (`launch`, `keepalive`, `attach`, `watch`, `status`, `remove`, `doctor`, `presets`, `i18n`, `storage`, `nov`, `migrate-from-prism`, `install`, `workbench`)
 ├── platform-utils.mjs     — Cross-platform CLI entry/symlink verification, path containment & atomic rename retry
 ├── shared/                — Domain errors, cross-platform paths, bounded streaming/file I/O, cooperative `.lock/.reclaim`, protocol & loopback HTTP/HTTPS transport
 ├── bundle/                — Deterministic UMD bundler, `js-lexer`, sync RFC-1951 `_sagInf`, conservative `minifyFactoryLocals`, SHA-256 packing & lossless `REMOVE_EXPRESSION` (facade: `cli/bundle.mjs`)
 ├── cdp/                   — Loopback `DevToolsActivePort` discovery, target filter, eval client, config migration & doctor probes (facade: `cli/cdp-attach.mjs`)
 ├── installer/             — Native plugin staging, release gates (`gate:release`) & CLI/workbench isolation checks (facade: `cli/install-plugin.mjs`)
 ├── launch/                — Launch args/spec, process probing, circuit breakers, keepalive & Prism migration (facade: `cli/launcher.mjs`)
 ├── nov/                   — Dual-star path discovery, cooperative `.lock+.reclaim` config store, redacted feed reader & bridge dispatcher (facade: `cli/nov-bridge.mjs`)
 ├── storage/               — Single-pass storage audit, SQLite WAL checks, secret redaction, `--dry-run`/`partial` safe backup & search/export (facade: `cli/storage-doctor.mjs`)
 ├── translation/           — SSRF-hardened translation providers, user-only credential store & translation cache/service (facade: `cli/translator-service.mjs`)
 └── watch/                 — Adaptive-backoff CDP watcher (`daemon-core`), top-frame HostBridge session, Prism detector & quota summary normalization (facade: `cli/watch-daemon.mjs`)

workbench/ (Offline interactive simulator, http://127.0.0.1:4179, facade: `workbench/server.mjs`)
 ├── http/static-cache.mjs  — Loopback-validated HTTP server & stat-keyed bundle/core script caches
 ├── page/html-builder.mjs  — Responsive host DOM + Settings Hub + Prism coexistence simulator UI
 ├── scenarios/             — 5 interactive end-to-end verification scenario runners
 └── checks/smoke.mjs       — Automated HTTP + VM mount/destroy smoke verification (30 markers)

packages/core/ (Vanilla UMD, zero runtime deps, zero `:has()` CSS)
 ├── index.js & coexist.js  — `mountSag` orchestrator, config schema sanitization, 4 presets, 14-module catalog, owner yield & hibernation
 ├── prism-bridge.js        — Five-section Settings shell, global search, shortcut sheet & `Ctrl/Cmd+Alt+,` global drawer
 ├── settings/tab-*.js      — Modular tab renderers (`overview`, `ui`, `conversation`, `guard`, `nov` under More, `advanced`)
 ├── status-pill.js         — Composer segmented HUD capsule, quota drawer & Prism Shadow DOM card integration
 ├── styles.js              — Theme-adaptive zero-`:has()` stylesheet (`--sag-*` tokens aligned with `--nov-*`)
 ├── i18n.js                — 10-language UI copy (`en`, `zh-CN`, `zh-TW`, `ja`, `ko`, `es`, `fr`, `de`, `ru`, `pt-BR`)
 ├── host-i18n*.js & locales/ext/
 │                          — WeakMap DOM translator + 542 core phrases + 444 patterns + 9 layered extended dictionaries
 ├── nov-synergy.js         — Zero-port Watch bridge client (`sag:nov_feed`, `sag:nov_templates`, `sag:storage_audit`)
 └── feature modules        — `thought-translator.js`, `theme-studio.js`, `reading-nav.js`, `compact-guard.js`,
                              `precompact-export.js`, `recovery-handoff.js`, `clean-slate.js`, `draft-guard.js`,
                              `prompt-queue.js`, `prompt-library.js`, `outline-bookmarks.js`, `bookmark-vault.js`,
                              `session-watchdog.js`, `session-radar.js`, `safe-auto-accept.js`, `quota-pulse.js`,
                              `context-source.js`

scripts/
 ├── test-runner.mjs        — Zero-dependency isolated sandbox test runner (`347` tests across `54` test files)
 └── i18n/                  — Upstream import, extended pack builder & batch helpers
```

## Naming & Legacy Aliases

The project is unified under **`agy-Sag`** (storage prefix `agSag.*`, globals `window.__agSag`, `window.__agSagCore`, `window.__agSagOwner`). To guarantee zero-breakage upgrades and seamless coexistence with existing host integrations (such as Obsidian Prism), the following internal identifiers and legacy aliases are intentionally preserved:

- **Internal DOM/CSS prefixes (`ag-sg-*`, `data-ag-sg-*`)**: Retained alongside `ag-sag-*` to preserve style isolation and Obsidian Prism's `.ag-sg-*` / `.ag-cs-*` non-collision contract.
- **UMD module globals (`__agSgCore`, `__agSgCoexist`, `__agSg*`)**: Retained alongside `__agSag*` aliases for backwards compatibility with existing loaders.
- **Legacy compatibility aliases (`mountSessionGuard`, `SessionGuardWatchDaemon`, `__agSessionGuard`, `__agSessionGuardOwner`)**: Kept as aliases / fallback checks; `mountSag` automatically migrates `agSessionGuard.*` storage keys to `agSag.*` on startup when not yielded.
