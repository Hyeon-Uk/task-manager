> 🌐 [한국어 버전 / Korean version](./README.md)

# Planner

A local-only GUI task planner — manage TODOs with deadlines, priorities, and sub-steps as a native desktop app.

> ⚠️ This README is in early scaffolding stage. Build commands and usage are filled in as implementation progresses.

## Features

- ✅ Add tasks — title, description, optional due date, priority (1–99, lower = higher), optional sub-steps
- ✏️ Edit tasks — all fields and steps
- 🔀 Sorting — by name, creation order, priority, or due date
- 💾 Persistence — autosaved to a local SQLite DB; survives restarts
- 🔒 **Local-only** — no HTTP server, only Tauri IPC. Unreachable from the network

## Security Model

- **Zero** network ports exposed (Tauri native IPC only)
- DB file: `~/.local/share/planner/planner.db`, permission `0600`
- Minimal Tauri allowlist, CSP `default-src 'self'; connect-src 'none'`
- Authentication: relies on OS user login (no in-app password)

## Requirements

| Item | Version |
|------|---------|
| OS | Linux (verified on Ubuntu 20.04 LTS), macOS, Windows |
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

## Install & Run

> Work in progress. This section is updated as steps land.

```bash
# Install dependencies
npm install

# Dev mode (Tauri dev — opens a window automatically)
npm run tauri dev

# Release build (produces a single binary)
npm run tauri build
```

Build outputs:
- Linux: `src-tauri/target/release/bundle/`
- macOS: `src-tauri/target/release/bundle/macos/`
- Windows: `src-tauri\target\release\bundle\`

## Data Location

| OS | Path |
|----|------|
| Linux | `~/.local/share/planner/planner.db` |
| macOS | `~/Library/Application Support/planner/planner.db` |
| Windows | `%APPDATA%\planner\planner.db` |

## Development Principles

- **TDD** — failing test first, then production code.
- **Korean commit messages** — one commit per work unit, in Korean.
- **UI verification** — frontend changes are exercised through Playwright.

## License

TBD
