#!/usr/bin/env bash
# 로컬-전용 / 네트워크-차단 보안 요구사항 자동 검증.
# 실패 시 exit code != 0.
set -uo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

red() { printf '\033[31m%s\033[0m\n' "$*"; }
green() { printf '\033[32m%s\033[0m\n' "$*"; }
yellow() { printf '\033[33m%s\033[0m\n' "$*"; }

fails=0
checks=0

check() {
  local desc="$1"; shift
  checks=$((checks+1))
  if "$@" >/dev/null 2>&1; then
    green "  ✓ $desc"
  else
    red   "  ✗ $desc"
    fails=$((fails+1))
  fi
}

echo "== Tauri 설정 =="
check "allowlist.all 이 false 로 잠겨있다" \
  grep -q '"all": *false' src-tauri/tauri.conf.json
check "updater.active 가 false 로 비활성화돼있다" \
  grep -Pzq '"updater"\s*:\s*\{\s*"active"\s*:\s*false' src-tauri/tauri.conf.json
check "CSP 에 connect-src 'none' 이 있다" \
  grep -q "connect-src 'none'" src-tauri/tauri.conf.json
check "CSP 에 default-src 'self' 가 있다" \
  grep -q "default-src 'self'" src-tauri/tauri.conf.json
check "CSP 에 script-src 가 'self' 로 잠겨있다" \
  grep -q "script-src 'self'" src-tauri/tauri.conf.json
check "withGlobalTauri 가 false (글로벌 Tauri 객체 노출 차단)" \
  grep -q '"withGlobalTauri": *false' src-tauri/tauri.conf.json

echo
echo "== Rust 의존성 (네트워크 클라이언트 금지) =="
banlist=(reqwest hyper-tls ureq surf isahc curl native-tls)
for crate in "${banlist[@]}"; do
  if grep -E "^${crate}[[:space:]]*=" src-tauri/Cargo.toml >/dev/null 2>&1; then
    red   "  ✗ Cargo.toml 에 금지된 네트워크 크레이트 '$crate' 발견"
    fails=$((fails+1))
  else
    green "  ✓ '$crate' 없음"
  fi
  checks=$((checks+1))
done

echo
echo "== Rust 코드 안전성 =="
unsafe_hits=$(grep -rn --include='*.rs' -E '^\s*unsafe\s*\{' src-tauri/src 2>/dev/null || true)
if [ -z "$unsafe_hits" ]; then
  green "  ✓ src-tauri/src 에 'unsafe' 블록 없음"
else
  red   "  ✗ unsafe 블록 발견:"
  echo "$unsafe_hits"
  fails=$((fails+1))
fi
checks=$((checks+1))

shell_calls=$(grep -rn --include='*.rs' -E 'std::process::Command|std::os::unix::process|exec\(' src-tauri/src 2>/dev/null || true)
if [ -z "$shell_calls" ]; then
  green "  ✓ 외부 프로세스 실행(spawn/exec) 없음"
else
  yellow "  ! 외부 프로세스 호출 의심 (수동 검토 필요):"
  echo "$shell_calls"
fi
checks=$((checks+1))

echo
echo "== TS/JS 코드 (외부 fetch 차단) =="
fetch_hits=$(grep -rn --include='*.ts' --include='*.tsx' -E '\b(fetch|XMLHttpRequest|WebSocket|EventSource)\(' src 2>/dev/null || true)
if [ -z "$fetch_hits" ]; then
  green "  ✓ 외부 HTTP/WebSocket 호출 없음"
else
  red   "  ✗ 외부 통신 API 사용 발견:"
  echo "$fetch_hits"
  fails=$((fails+1))
fi
checks=$((checks+1))

echo
echo "== 런타임 검증 (실행 중인 planner 프로세스) =="
if pgrep -x planner >/dev/null 2>&1; then
  pid=$(pgrep -x planner | head -1)
  if command -v ss >/dev/null 2>&1; then
    listen=$(ss -tlnp 2>/dev/null | grep "pid=$pid," || true)
    if [ -z "$listen" ]; then
      green "  ✓ planner(pid $pid) 가 어떤 TCP 포트도 열고 있지 않다"
    else
      red   "  ✗ planner 가 외부 포트를 listen 중:"
      echo "$listen"
      fails=$((fails+1))
    fi
    checks=$((checks+1))
  else
    yellow "  ! 'ss' 미설치 — 포트 검사 건너뜀"
  fi
else
  yellow "  ! planner 가 실행 중이 아님 → 런타임 포트 검사 건너뜀"
fi

echo
echo "== DB 파일 권한 (Linux/macOS) =="
db_path="${XDG_DATA_HOME:-$HOME/.local/share}/planner/planner.db"
if [ -f "$db_path" ]; then
  mode=$(stat -c '%a' "$db_path" 2>/dev/null || stat -f '%A' "$db_path" 2>/dev/null || echo "?")
  if [ "$mode" = "600" ]; then
    green "  ✓ DB 파일 권한 0600"
  else
    red   "  ✗ DB 파일 권한 $mode (기대값: 600) — $db_path"
    fails=$((fails+1))
  fi
  checks=$((checks+1))
else
  yellow "  ! DB 파일이 아직 생성되지 않음 ($db_path) → 첫 실행 후 다시 검사"
fi

echo
echo "==============================="
if [ "$fails" -gt 0 ]; then
  red   "FAILED: $fails / $checks checks"
  exit 1
else
  green "PASSED: $checks / $checks checks"
fi
