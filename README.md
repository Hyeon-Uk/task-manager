> 🌐 [English version / 영어 버전](./README.en.md)

# Planner

로컬 전용 GUI Task Planner — 마감일·우선순위·세부 스텝까지 관리할 수 있는 데스크탑 앱.

> ⚠️ 이 README는 프로젝트 초기 스캐폴드 단계입니다. 빌드 명령과 사용법은 구현이 진행되면서 채워집니다.

## 주요 기능

- ✅ 할 일 추가 — 제목, 설명, 마감일(선택), 우선순위(1~99, 낮을수록 높음), 세부 스텝(선택)
- ✏️ 할 일 수정 — 모든 필드 + 스텝 편집
- 🔀 정렬 — 이름순 / 등록순 / 우선순위 / 마감일
- 💾 영속성 — SQLite 로컬 DB에 자동 저장 (재실행해도 유지)
- 🔒 **로컬 전용** — HTTP 서버를 띄우지 않고 Tauri IPC만 사용. 외부에서 접근 불가능

## 보안 모델

- 네트워크 포트 노출 **0개** (Tauri 네이티브 IPC만 사용)
- DB 파일: `~/.local/share/planner/planner.db`, 권한 `0600`
- Tauri allowlist 최소화, CSP `default-src 'self'; connect-src 'none'`
- 인증: OS 사용자 로그인에 의존 (앱 자체 비밀번호 없음)

## 환경 요구사항

| 항목 | 버전 |
|------|------|
| OS | Linux (Ubuntu 20.04 LTS 검증), macOS, Windows |
| Node.js | ≥ 18 (개발 환경에서 25.9 검증) |
| Rust | ≥ 1.70 (개발 환경에서 1.95 검증) |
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

## 설치 및 실행

> 구현 진행 중. 다음 단계가 추가되면 이 섹션이 업데이트됩니다.

```bash
# 의존성 설치
npm install

# 개발 모드 (Tauri dev — 윈도우 자동 실행)
npm run tauri dev

# 릴리즈 빌드 (단일 바이너리 생성)
npm run tauri build
```

빌드 결과물 위치:
- Linux: `src-tauri/target/release/bundle/`
- macOS: `src-tauri/target/release/bundle/macos/`
- Windows: `src-tauri\target\release\bundle\`

## 데이터 저장 위치

| OS | 경로 |
|----|------|
| Linux | `~/.local/share/planner/planner.db` |
| macOS | `~/Library/Application Support/planner/planner.db` |
| Windows | `%APPDATA%\planner\planner.db` |

## 개발 원칙

- **TDD** — 테스트 코드를 먼저 작성한 뒤 구현 코드를 작성합니다.
- **한국어 커밋** — 작업 단위마다 한국어로 커밋합니다.
- **UI 검증** — 프론트엔드 변경은 Playwright로 회귀를 확인합니다.

## 라이선스

TBD
