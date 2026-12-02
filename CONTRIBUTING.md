# Contributing to `agy-Sag`

Thank you for contributing to **`agy-Sag`**! This guide explains the repository layout, module architecture, safety guardrails, and verification workflow so you can add features or fix bugs smoothly.

---

## 1. Core Architectural Rules

1. **Zero Runtime Dependencies**: All CLI, Sidecar, Workbench, and Renderer code uses Node.js >= 22 built-ins and vanilla browser UMD modules. Do not add runtime entries to `package.json`.
2. **Zero-ASAR & Lossless Teardown**: Never modify `Antigravity.app` or `app.asar`. Every DOM element, style tag, attribute, CSS helper class, observer, timer, and global created by a renderer module must be cleanly removed in `destroy()` and reflected in `cli/bundle/injector.mjs` `REMOVE_EXPRESSION`.
3. **Safe Defaults & Credential Isolation**:
   - External-network or high-impact features (`safeAutoAccept`, `thoughtTranslate`, `quotaPulse`, `sessionRadar`, `themeStudio`) stay OFF by default and perform zero background work when disabled.
   - `mountSag` enforces `requireVerifiedRequest: true`; destructive commands are unconditionally blocked by `HARD_DENY_PATTERNS`.
   - Optional translation API keys stay isolated in user-only (`0600`) files outside `~/.gemini/antigravity/` and are excluded from all exports and backups.
4. **CSS & DOM Hygiene**:
   - Strictly **zero `:has()` selectors** and **zero `.ag-cs-*` class collisions**.
   - Never assign untrusted text to `innerHTML`; build DOM nodes with `document.createElement` and `textContent`.
   - Mark owned DOM roots with `coexist.markOwnedNoTranslate(el)` so `hostI18n` never translates `agy-Sag`'s own UI.
5. **Single-Source Settings IA**:
   - User-facing Settings divide cleanly into five sections (**Common**, **Appearance and language**, **Chat**, **Alerts and approvals**, and **More**), rendered internally by 6 modular files under `packages/core/settings/` (`tab-nov.js` sits under **More → Companion plugin**).
   - Module master switches live exclusively in `packages/core/settings/tab-overview.js`; low-frequency controls fold cleanly inside `<details>`.
6. **Zero Overlap with `agy-NOV`**: Keep backend MCP tools, PreToolUse/Stop hooks, worktrees, and remote gateways in [`agy-NOV`](https://github.com/tone-leh/agy-NOV). `agy-Sag` consumes `agy-NOV` snapshots strictly read-only or atomically updates `config.json`.

---

## 2. Repository Map

```text
agy-Sag/
├── cli/
│   ├── sag-cli.mjs            # Unified CLI entrypoint
│   ├── platform-utils.mjs     # Cross-platform path/symlink/atomic-rename helpers (macOS/Win/Linux)
│   ├── shared/                # Bounded I/O, cooperative .lock/.reclaim, paths, protocol & loopback transport
│   ├── bundle/                # Deterministic UMD bundler, _sagInf decoder, lexer, local minifier & REMOVE_EXPRESSION (facade: cli/bundle.mjs)
│   ├── cdp/                   # CDP discovery, filtering, eval client, config migration & doctor (facades: cli/cdp-attach.mjs, cli/doctor.mjs)
│   ├── installer/             # Plugin staging & release gates (facade: cli/install-plugin.mjs)
│   ├── launch/                # CDP launcher, keepalive & Prism migration (facade: cli/launcher.mjs)
│   ├── nov/                   # NOV config store, discovery, feed reader & dispatcher (facade: cli/nov-bridge.mjs)
│   ├── storage/               # Read-only storage audit, WAL guard & redacted export/backup (facade: cli/storage-doctor.mjs)
│   ├── translation/           # SSRF-guarded translation proxy providers & cache (facade: cli/translator-service.mjs)
│   └── watch/                 # Watch daemon, HostBridge session, Prism detector & quota summary (facade: cli/watch-daemon.mjs)
├── packages/core/
│   ├── index.js               # Main mountSag() orchestrator
│   ├── coexist.js             # Config schema, 4 presets, 14-module catalog & owner yield
│   ├── i18n.js                # 10-locale UI strings (`en`, `zh-CN`, `zh-TW`, `ja`, `ko`, `es`, `fr`, `de`, `ru`, `pt-BR`)
│   ├── styles.js              # Theme-adaptive zero-:has() stylesheet
│   ├── prism-bridge.js        # Settings shell, global Ctrl/Cmd+Alt+, drawer, search & shortcut sheet
│   ├── settings/              # Modular tab renderers (tab-overview, tab-ui, tab-conversation, tab-guard, tab-nov, tab-advanced)
│   ├── locales/ext/           # 9 target-locale extended UI dictionaries (~4,500 ext entries each)
│   └── *.js                   # 14 independent feature modules + shared UI/telemetry helpers (UMD)
├── workbench/
│   ├── server.mjs             # Offline UI simulator entrypoint (http://127.0.0.1:4179)
│   ├── http/static-cache.mjs  # Loopback-validated HTTP server & stat-keyed caches
│   ├── page/html-builder.mjs  # Interactive host simulator & settings stage
│   ├── scenarios/             # 5 end-to-end UX simulation scenarios
│   └── checks/smoke.mjs       # Automated HTTP + VM mount/destroy smoke verification
├── scripts/
│   ├── test-runner.mjs        # Isolated sandbox runner (temp HOME/XDG/APPDATA per run)
│   └── i18n/                  # Dictionary build & import helpers
└── test/*.test.mjs            # Native node:test suite (54 test files, 347 tests)
```

---

## 3. Adding or Modifying a Renderer Module

1. **Create a UMD module** under `packages/core/<module-name>.js` following the standard dual CommonJS / browser-global pattern (`root.__agSag<Name>`).
2. **Register in the bundler**: Add the relative path to `CORE_FILES` and its browser global key to `GLOBAL_KEYS` in `cli/bundle/injector.mjs` (re-exported by `cli/bundle.mjs`).
3. **Wire config & defaults**: Add sanitized config keys in `packages/core/coexist.js` (`DEFAULT_CONFIG` & `sanitizeConfig`) and wire lifecycle hooks in `packages/core/index.js`.
4. **Add Settings controls cleanly**: Place master switches only in `tab-overview.js` (keeping existing module boundaries cohesive) and parameters in the appropriate `packages/core/settings/tab-*.js`.
5. **Keep i18n 100% aligned**: Any new UI string key added to `packages/core/i18n.js` (`SAG_UI_PACKS` / `UX_COPY` / `PACKS`) must be added across all 10 supported locales (`en`, `zh-CN`, `zh-TW`, `ja`, `ko`, `es`, `fr`, `de`, `ru`, `pt-BR`).
6. **Check bundle budgets**: Keep Watch deferred `ru` expression strictly `< 960,000 B` (`ruDefer`) and single-locale sync injection well under the `1,677,721 B` hard limit; verify via `npm run gate:release`.

---

## 4. Local Development & Verification

Run the full verification suite cleanly inside an isolated workspace before opening a Pull Request:

```bash
# 1. Full isolated unit, security & UX test suite (Node.js >= 22; 347 tests across 54 files)
npm test

# 2. Validate all 10 built-in + 9 extended UI translation packs (0 errors)
npm run i18n:validate

# 3. Smoke-test the offline workbench simulator (30 markers + bundle VM mount/destroy)
npm run workbench:smoke

# 4. Run full release gates (version alignment, CLI isolation, minifier parity, bundle size, docs sync & staged install)
npm run gate:release

# 5. Read-only environment diagnostics
npm run doctor
```

You can also launch the interactive offline simulator at `http://127.0.0.1:4179` with `npm run workbench` to test UI changes without touching `~/.gemini/config/plugins/`, `~/.gemini/antigravity/`, or a live Antigravity installation.

---

## 5. Documentation & Attribution

- Update `CHANGELOG.md` and keep `README.md`, `README.zh-CN.md`, and `docs/*` synchronized without embedding text-bearing static images or badge images (preserving browser auto-translation).
- Credit upstream open-source projects and licenses accurately in `THIRD_PARTY_NOTICES.md` and the README acknowledgments section.
