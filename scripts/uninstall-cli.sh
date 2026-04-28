#!/usr/bin/env bash
# install-cli.sh 로 등록한 심볼릭 링크를 제거한다.
set -euo pipefail

BIN_NAME="planner"
TARGET_DIR="${PLANNER_INSTALL_DIR:-$HOME/.local/bin}"
TARGET="$TARGET_DIR/$BIN_NAME"

red()    { printf '\033[31m%s\033[0m\n' "$*"; }
green()  { printf '\033[32m%s\033[0m\n' "$*"; }
yellow() { printf '\033[33m%s\033[0m\n' "$*"; }

if [ -L "$TARGET" ]; then
  unlink "$TARGET"
  green "✓ 제거: $TARGET"
elif [ -e "$TARGET" ]; then
  red   "✗ '$TARGET' 가 심볼릭 링크가 아닙니다. 수동으로 확인하세요."
  exit 1
else
  yellow "ℹ 설치된 항목이 없습니다: $TARGET"
fi
