> 🌐 [English version / 영어 버전](./README.en.md)

# Planner

로컬 전용 GUI Task Planner — 마감일·우선순위·세부 스텝까지 관리할 수 있는 데스크탑 앱.
**HTTP 서버를 띄우지 않으며, 외부에서 접근할 수 없습니다.**

![status](https://img.shields.io/badge/status-active-brightgreen)
![tauri](https://img.shields.io/badge/Tauri-1.x-blue)
![license](https://img.shields.io/badge/license-TBD-lightgrey)

---

## 목차
- [주요 기능](#주요-기능)
- [보안 모델](#보안-모델)
- [환경 요구사항](#환경-요구사항)
- [설치](#설치)
- [실행](#실행)
- [개발](#개발)
- [테스트](#테스트)
- [빌드 / 배포](#빌드--배포)
- [데이터 저장 위치](#데이터-저장-위치)
- [개발 원칙](#개발-원칙)
- [디렉터리 구조](#디렉터리-구조)
- [라이선스](#라이선스)

## 주요 기능
- ✅ **할 일 추가** — 제목, 설명, 마감일(선택), 우선순위(1~99, 낮을수록 높음), 세부 스텝(선택)
- ✏️ **할 일 수정** — 모든 필드 + 스텝 편집
- 🔀 **정렬** — 우선순위 / 마감일 / 이름(A→Z, Z→A) / 등록순(최신, 오래된)
- ☑ **완료 토글** — 작업과 스텝 각각 완료 여부 관리, 진행률(`완료/전체`) 표시
- 💾 **영속성** — SQLite 로컬 DB에 자동 저장 (재실행/새로고침해도 유지)
- 🔒 **로컬 전용** — Tauri IPC만 사용, HTTP 서버 없음, 외부 네트워크 호출 0개

## 보안 모델
| 항목 | 보장 |
|------|------|
| 네트워크 노출 | TCP/UDP 포트 **0개** (Tauri 네이티브 IPC만 사용) |
| Tauri allowlist | `all=false` — 모든 시스템 API 기본 차단 |
| CSP | `default-src 'self'; script-src 'self'; connect-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:` |
| 자동 업데이트 | `updater.active=false` — 외부 업데이트 채널 미사용 |
| `withGlobalTauri` | `false` — 글로벌 `window.__TAURI__` 미노출 |
| DB 파일 | `~/.local/share/planner/planner.db`, 권한 **0600** |
| Rust 의존성 | `reqwest`/`hyper-tls`/`ureq`/`surf`/`curl` 등 네트워크 클라이언트 **금지** |
| `unsafe` 블록 | 0 |

자동 검증:
```bash
bash scripts/verify-security.sh
# PASSED: 16 / 16 checks  (앱 실행 중이면 18/18로 늘어남)
```

## 환경 요구사항
| 항목 | 버전 |
|------|------|
| OS | Linux (Ubuntu 20.04 LTS 검증) / macOS 11+ / Windows 10+ |
| Node.js | ≥ 18 (개발 환경 25.9 검증) |
| Rust | ≥ 1.70 (개발 환경 1.95 검증) |
| Tauri | 1.x |

### Linux (Ubuntu/Debian) 시스템 패키지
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

### Rust 툴체인
```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

## 설치
```bash
git clone <repo-url> planner
cd planner
npm install
```

## 실행
```bash
# 개발 모드 (Tauri 윈도우 자동 실행, 코드 변경 시 핫리로드)
npm run tauri dev
```

> 처음 실행 시 `~/.local/share/planner/` 디렉터리와 `planner.db` 파일이 권한 0600으로 생성됩니다.

## CLI에서 열기
한 번 빌드해두면 어디서든 `planner` 한 줄로 GUI 를 열 수 있습니다.

### 1) 사용자 설치 (sudo 불필요, 권장)
```bash
# 1. 빌드 (최초 1회 또는 코드 변경 후)
npm run tauri build -- --bundles deb

# 2. ~/.local/bin/planner 에 심볼릭 링크 등록
npm run cli:install

# 3. 어디서든 실행
planner
```
- `~/.local/bin` 이 `$PATH` 에 없으면 안내가 출력됩니다 (`export PATH="$HOME/.local/bin:$PATH"`).
- 다른 위치에 설치하려면 `PLANNER_INSTALL_DIR=/path npm run cli:install`.
- 제거: `npm run cli:uninstall`.

### 2) 시스템 전역 설치 (.deb, sudo 필요)
데스크탑 메뉴에 등록하려면 .deb 패키지를 설치하세요.
```bash
npm run tauri build -- --bundles deb
sudo dpkg -i src-tauri/target/release/bundle/deb/planner_0.1.0_amd64.deb
planner          # 또는 GUI 메뉴에서 검색
```
제거: `sudo apt-get remove planner` 또는 `sudo dpkg -r planner`.

### 3) 빌드된 바이너리 직접 실행
설치 없이 한 번만 띄우려면:
```bash
npm start                              # = ./src-tauri/target/release/planner
# 또는
./src-tauri/target/release/planner
```

## 개발
- **브라우저 모드(빠른 UI 작업용)** — Tauri 없이 vite dev 서버만 띄우면 자동으로 `mockShim`(localStorage 기반 in-memory)이 활성화돼 UI를 그대로 사용할 수 있습니다.
  ```bash
  npm run dev
  # → http://127.0.0.1:1420 — 새로고침해도 데이터가 유지됩니다 (localStorage)
  ```
- 프로덕션 Tauri 빌드에서는 `mockShim`이 dynamic import 분기에 의해 **로드되지 않습니다**. 실제 데이터는 SQLite로만 저장됩니다.

## 테스트
```bash
# Rust 백엔드 단위 테스트 (28 tests: DB / repo / 정렬 / 권한)
cd src-tauri && cargo test --no-default-features

# TypeScript 단위 테스트 (18 tests: API 매핑 / Zustand store)
npm test

# E2E (Playwright) — vite dev 서버를 자동으로 띄움
npm run test:e2e
# 최초 실행 전 한 번:
# npx playwright install chromium

# 보안 검증 스크립트
bash scripts/verify-security.sh
```

## 빌드 / 배포
```bash
# Linux (.deb)
npm run tauri build -- --bundles deb
# → src-tauri/target/release/bundle/deb/planner_0.1.0_amd64.deb

# 모든 번들 형식 (deb / rpm / AppImage 등)
npm run tauri build
```
| OS | 산출물 |
|----|------|
| Linux | `src-tauri/target/release/bundle/{deb,rpm,appimage}/` |
| macOS | `src-tauri/target/release/bundle/macos/Planner.app`, `dmg/` |
| Windows | `src-tauri\target\release\bundle\msi\`, `nsis\` |

## 데이터 저장 위치
| OS | 경로 |
|----|------|
| Linux | `${XDG_DATA_HOME:-$HOME/.local/share}/planner/planner.db` |
| macOS | `~/Library/Application Support/planner/planner.db` |
| Windows | `%APPDATA%\planner\planner.db` |

## 개발 원칙
- **TDD** — 테스트 코드를 먼저 작성한 뒤 구현 코드를 작성합니다. 매 기능 단위마다 RED(테스트 실패) 커밋 → GREEN(구현 통과) 커밋 분리.
- **한국어 커밋** — 작업 단위마다 한국어로 커밋합니다 (제목 80자, 마침표 없음).
- **UI 검증** — 프론트엔드 변경은 Playwright(또는 `/playwright` MCP)로 실제 동작을 확인합니다.

## 디렉터리 구조
```
planner/
├─ src/                  # React + TS 프론트엔드
│  ├─ components/        # SortBar / TaskList / TaskItem / TaskForm
│  ├─ api.ts             # Tauri invoke 래퍼
│  ├─ store.ts           # Zustand 상태 관리
│  ├─ mockShim.ts        # 브라우저 모드 IPC polyfill (dev 전용)
│  └─ ...
├─ src-tauri/            # Rust 백엔드 (Tauri 1.x)
│  ├─ src/
│  │  ├─ db.rs           # SQLite open + 마이그레이션 + 0600 권한
│  │  ├─ models.rs       # Task / Step / SortBy 등
│  │  ├─ repo.rs         # CRUD 비즈니스 로직 + 단위 테스트
│  │  ├─ commands.rs     # #[tauri::command] 래퍼
│  │  └─ main.rs
│  ├─ Cargo.toml
│  └─ tauri.conf.json    # allowlist / CSP / bundle 설정
├─ tests/                # vitest 단위 테스트
├─ e2e/                  # Playwright E2E 시나리오
├─ scripts/
│  └─ verify-security.sh # 정적+런타임 보안 검증
├─ playwright.config.ts
├─ vite.config.ts
└─ package.json
```

## 라이선스
TBD
