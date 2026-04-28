> 🌐 [한국어 버전 / Korean version](./README.md)

# Planner

A local-only GUI task planner — manage TODOs with deadlines, priorities, and sub-steps as a native desktop app.
**It does not run an HTTP server and is unreachable from the network.**

![status](https://img.shields.io/badge/status-active-brightgreen)
![tauri](https://img.shields.io/badge/Tauri-1.x-blue)
![license](https://img.shields.io/badge/license-TBD-lightgrey)

---

## Table of contents
- [Features](#features)
- [Security model](#security-model)
- [Requirements](#requirements)
- [Install](#install)
- [Run](#run)
- [Development](#development)
- [Testing](#testing)
- [Build / distribute](#build--distribute)
- [Data location](#data-location)
- [Development principles](#development-principles)
- [Directory layout](#directory-layout)
- [License](#license)

## Features
- ✅ **Add tasks** — title, description, optional due date, priority (1–99, lower = higher), optional sub-steps
- ✏️ **Edit tasks** — all fields and steps
- 🔀 **Sorting** — priority / due date / name (A→Z, Z→A) / creation order (newest, oldest)
- ☑ **Toggle complete** — both tasks and individual steps; progress shown as `done/total`
- 💾 **Persistence** — autosaved to a local SQLite DB; survives restarts and reloads
- 🔒 **Local-only** — Tauri IPC only, no HTTP server, zero outbound network calls

## Security model
| Item | Guarantee |
|------|-----------|
| Network exposure | **Zero** TCP/UDP ports (native Tauri IPC only) |
| Tauri allowlist | `all=false` — every system API blocked by default |
| CSP | `default-src 'self'; script-src 'self'; connect-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:` |
| Auto updater | `updater.active=false` — no external update channel |
| `withGlobalTauri` | `false` — no global `window.__TAURI__` exposure |
| DB file | `~/.local/share/planner/planner.db`, mode **0600** |
| Rust deps | `reqwest`/`hyper-tls`/`ureq`/`surf`/`curl` and other HTTP clients are **forbidden** |
| `unsafe` blocks | 0 |

Automated check:
```bash
bash scripts/verify-security.sh
# PASSED: 16 / 16 checks  (rises to 18/18 when the app is running)
```

## Requirements
| Item | Version |
|------|---------|
| OS | Linux (verified on Ubuntu 20.04 LTS) / macOS 11+ / Windows 10+ |
| Node.js | ≥ 18 (verified with 25.9) |
| Rust | ≥ 1.70 (verified with 1.95) |
| Tauri | 1.x |

### Linux (Ubuntu/Debian) system packages
```bash
sudo apt-get update
sudo apt-get install -y \
  libwebkit2gtk-4.0-dev \
  libgtk-3-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev \
  libxdo-dev \
  build-essential \
  libssl-dev
```

### Rust toolchain
```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

## Install
```bash
git clone <repo-url> planner
cd planner
npm install
```

## Run
```bash
# Dev mode (opens a Tauri window, hot-reload on source changes)
npm run tauri dev
```

> First run creates `~/.local/share/planner/` and `planner.db` with mode 0600.

## Open from the CLI
Once built, you can launch the GUI from anywhere with a single `planner` command.

### 1) Per-user install (no sudo, recommended)
```bash
# 1. Build the binary (once, or after code changes)
npm run tauri build -- --bundles deb

# 2. Symlink into ~/.local/bin
npm run cli:install

# 3. Launch from anywhere
planner
```
- If `~/.local/bin` isn't on `$PATH`, the script prints what to add (`export PATH="$HOME/.local/bin:$PATH"`).
- Custom location: `PLANNER_INSTALL_DIR=/path npm run cli:install`.
- Remove: `npm run cli:uninstall`.

### 2) System-wide install (.deb, requires sudo)
For desktop-menu integration:
```bash
npm run tauri build -- --bundles deb
sudo dpkg -i src-tauri/target/release/bundle/deb/planner_0.1.0_amd64.deb
planner          # or search from your desktop menu
```
Remove: `sudo apt-get remove planner` or `sudo dpkg -r planner`.

### 3) Run the built binary directly
For a one-off launch without installing:
```bash
npm start                              # = ./src-tauri/target/release/planner
# or
./src-tauri/target/release/planner
```

## Development
- **Browser mode (fast UI iteration)** — without Tauri, the vite dev server alone activates `mockShim` (in-memory store backed by `localStorage`) so the UI works end-to-end:
  ```bash
  npm run dev
  # → http://127.0.0.1:1420 — data persists across reloads (localStorage)
  ```
- In production Tauri builds, `mockShim` is **never loaded** thanks to a dynamic-import branch. Real data lives only in SQLite.

## Testing
```bash
# Rust backend unit tests (28 tests: DB / repo / sorting / permissions)
cd src-tauri && cargo test --no-default-features

# TypeScript unit tests (18 tests: API mapping / Zustand store)
npm test

# E2E (Playwright) — auto-starts the vite dev server
npm run test:e2e
# One-time setup:
# npx playwright install chromium

# Security verification
bash scripts/verify-security.sh
```

## Build / distribute
```bash
# Linux (.deb)
npm run tauri build -- --bundles deb
# → src-tauri/target/release/bundle/deb/planner_0.1.0_amd64.deb

# All bundle formats (deb / rpm / AppImage / etc.)
npm run tauri build
```
| OS | Output |
|----|--------|
| Linux | `src-tauri/target/release/bundle/{deb,rpm,appimage}/` |
| macOS | `src-tauri/target/release/bundle/macos/Planner.app`, `dmg/` |
| Windows | `src-tauri\target\release\bundle\msi\`, `nsis\` |

## Data location
| OS | Path |
|----|------|
| Linux | `${XDG_DATA_HOME:-$HOME/.local/share}/planner/planner.db` |
| macOS | `~/Library/Application Support/planner/planner.db` |
| Windows | `%APPDATA%\planner\planner.db` |

## Development principles
- **TDD** — failing test first, then production code. Every feature ships as a RED commit (failing test) followed by a GREEN commit (implementation).
- **Korean commit messages** — one commit per work unit, in Korean (subject ≤ 80 chars, no trailing period).
- **UI verification** — frontend changes are exercised through Playwright (or the `/playwright` MCP toolkit).

## Directory layout
```
planner/
├─ src/                  # React + TS frontend
│  ├─ components/        # SortBar / TaskList / TaskItem / TaskForm
│  ├─ api.ts             # Tauri invoke wrappers
│  ├─ store.ts           # Zustand state
│  ├─ mockShim.ts        # Browser-mode IPC polyfill (dev only)
│  └─ ...
├─ src-tauri/            # Rust backend (Tauri 1.x)
│  ├─ src/
│  │  ├─ db.rs           # SQLite open + migrations + 0600 perms
│  │  ├─ models.rs       # Task / Step / SortBy / inputs
│  │  ├─ repo.rs         # CRUD business logic + unit tests
│  │  ├─ commands.rs     # #[tauri::command] wrappers
│  │  └─ main.rs
│  ├─ Cargo.toml
│  └─ tauri.conf.json    # allowlist / CSP / bundle config
├─ tests/                # vitest unit tests
├─ e2e/                  # Playwright E2E scenarios
├─ scripts/
│  └─ verify-security.sh # static + runtime security checks
├─ playwright.config.ts
├─ vite.config.ts
└─ package.json
```

## License
TBD
