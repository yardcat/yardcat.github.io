#!/usr/bin/env bash
# 起一个「和线上同构」的调试后端：静态站 + /api/*，一个 Node 进程，零依赖。
#
#   ./scripts/dev-backend.sh                  # http://127.0.0.1:8090/tree/，数据在 data-dev/
#   ./scripts/dev-backend.sh --port 8095      # 换端口
#   ./scripts/dev-backend.sh --reset          # 丢掉 data-dev/，从 data/ 重新复制一份
#   ./scripts/dev-backend.sh --data data      # 直接用仓库里的 data/（改动会真的落盘）
#   ./scripts/dev-backend.sh --host 0.0.0.0   # 允许局域网/手机访问
#
# 为什么要隔离数据：调试会真的写文件（挖宝、买道具、访客排期都落盘）。
# 默认复制一份到 data-dev/，怎么折腾都不影响 data/，也不影响 ECS 上的线上数据。
#
# 不需要 npm install：server/ 只用 Node 内置模块，Node 18+ 即可。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PORT="${PORT:-8090}"
HOST="${HOST:-127.0.0.1}"
DATA_DIR="$ROOT/data-dev"
SEED_DIR="$ROOT/data"
RESET=0

usage() {
  sed -n '2,13p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
}

die() { printf '\033[31m%s\033[0m\n' "$*" >&2; exit 1; }
say() { printf '\033[36m%s\033[0m\n' "$*"; }

while [ $# -gt 0 ]; do
  case "$1" in
    --port)  PORT="${2:?--port 需要一个端口号}"; shift 2 ;;
    --host)  HOST="${2:?--host 需要一个地址}"; shift 2 ;;
    --data)  DATA_DIR="${2:?--data 需要一个目录}"; shift 2 ;;
    --seed)  SEED_DIR="${2:?--seed 需要一个目录}"; shift 2 ;;
    --reset) RESET=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "未知参数：$1（--help 看用法）" ;;
  esac
done

# 相对路径一律相对仓库根，避免在别的目录执行时把数据丢到奇怪的地方。
case "$DATA_DIR" in /*) ;; *) DATA_DIR="$ROOT/$DATA_DIR" ;; esac
case "$SEED_DIR" in /*) ;; *) SEED_DIR="$ROOT/$SEED_DIR" ;; esac

# ---------- 环境 ----------
command -v node >/dev/null 2>&1 || die "没找到 node，先装 Node 18+"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAJOR" -ge 18 ] || die "Node 版本太低（$(node -v)），server/ 需要 18+"

# ---------- 数据 ----------
# 保险：--reset 绝不能把仓库里的 data/ 或线上数据目录删掉。
REAL_DATA="$(cd "$ROOT" && pwd)/data"
if [ "$RESET" = "1" ]; then
  TARGET="$(cd "$(dirname "$DATA_DIR")" 2>/dev/null && pwd)/$(basename "$DATA_DIR")" || TARGET="$DATA_DIR"
  case "$TARGET" in
    "$REAL_DATA"|"$REAL_DATA"/*) die "--reset 不能指向 ${REAL_DATA}（那是仓库里的正式数据）" ;;
  esac
  rm -rf "$DATA_DIR"
  say "已清空 $DATA_DIR"
fi

if [ ! -e "$DATA_DIR/treasure.json" ]; then
  if [ -f "$SEED_DIR/treasure.json" ]; then
    mkdir -p "$DATA_DIR"
    cp -R "$SEED_DIR"/. "$DATA_DIR"/
    say "种子数据：$SEED_DIR → $DATA_DIR"
  else
    die "找不到种子数据（$SEED_DIR/treasure.json）。先跑 node scripts/export-live.mjs 拉一份线上数据，或指定 --seed"
  fi
fi

# ---------- 端口 ----------
if command -v lsof >/dev/null 2>&1 && lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  die "端口 $PORT 已被占用，换一个：./scripts/dev-backend.sh --port $((PORT + 1))"
fi

# ---------- 启动 ----------
say "调试后端   http://$HOST:$PORT/tree/"
say "根站       http://$HOST:$PORT/"
say "数据目录   $DATA_DIR"
say "自检       curl -s 'http://$HOST:$PORT/api/garden?with=barrage' | head -c 200"
echo

# exec 让 Ctrl+C 直接结束 node；日志也直接打在终端里。
exec env PORT="$PORT" HOST="$HOST" DATA_DIR="$DATA_DIR" node "$ROOT/server/server.mjs"
