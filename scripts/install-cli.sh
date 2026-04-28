#!/usr/bin/env bash
# planner 바이너리를 사용자 PATH(~/.local/bin)에 심볼릭 링크로 등록한다.
# sudo 없이 동작. 시스템 전역 설치는 src-tauri/target/release/bundle/deb/*.deb 사용 권장.
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN_NAME="planner"
BIN_SOURCE="$PROJECT_ROOT/src-tauri/target/release/$BIN_NAME"
TARGET_DIR="${PLANNER_INSTALL_DIR:-$HOME/.local/bin}"
TARGET="$TARGET_DIR/$BIN_NAME"

red()    { printf '\033[31m%s\033[0m\n' "$*"; }
green()  { printf '\033[32m%s\033[0m\n' "$*"; }
yellow() { printf '\033[33m%s\033[0m\n' "$*"; }

if [ ! -x "$BIN_SOURCE" ]; then
  red   "✗ 빌드된 바이너리가 없습니다: $BIN_SOURCE"
  echo
  echo  "먼저 빌드해주세요:"
  echo  "    npm run tauri build -- --bundles deb"
  echo
  echo  "(또는 패키지 없이 바이너리만:)"
  echo  "    cd src-tauri && cargo build --release"
  exit 1
fi

mkdir -p "$TARGET_DIR"

# ln -sfn: 기존 링크를 안전하게 갱신, 디렉터리는 따라가지 않음
ln -sfn "$BIN_SOURCE" "$TARGET"
green "✓ 등록: $TARGET → $BIN_SOURCE"

# PATH 확인
case ":$PATH:" in
  *":$TARGET_DIR:"*)
    green "✓ '$TARGET_DIR' 가 \$PATH 에 이미 포함돼있습니다."
    ;;
  *)
    yellow "⚠ '$TARGET_DIR' 가 현재 셸의 \$PATH 에 없습니다."
    echo  "  셸 설정 파일(~/.bashrc, ~/.zshrc 등)에 다음을 추가하세요:"
    echo  "    export PATH=\"\$HOME/.local/bin:\$PATH\""
    echo  "  추가 후 새 터미널을 열거나 'source ~/.bashrc' 로 적용합니다."
    ;;
esac

echo
echo "이제 어디서든 다음 명령으로 GUI 를 열 수 있습니다:"
echo "    $BIN_NAME"
echo
echo "제거: npm run cli:uninstall   (또는 'unlink $TARGET')"
