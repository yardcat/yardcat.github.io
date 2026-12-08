#!/usr/bin/env bash
# 在服务器上执行，把当前目录部署成 systemd 服务。
#
#   1) 本地推送代码：
#        rsync -avz --delete \
#          --exclude .git --exclude node_modules --exclude dist \
#          --exclude .workbuddy --exclude .vscode \
#          ./ root@<IP>:/opt/garden/
#   2) 服务器上执行：
#        bash /opt/garden/scripts/install-server.sh
#
# 重复执行是安全的：只重启服务，不会碰 data/ 里的数据。
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVICE_NAME=garden
NODE_MAJOR_MIN=18

say() { printf '\033[36m%s\033[0m\n' "$*"; }
die() { printf '\033[31m%s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "请用 root 执行（或 sudo bash $0）"

# ---------- Node ----------
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
else
  NODE_MAJOR=0
fi

if [ "$NODE_MAJOR" -lt "$NODE_MAJOR_MIN" ]; then
  say "未检测到 Node ${NODE_MAJOR_MIN}+（当前 ${NODE_MAJOR}），开始安装…"
  if command -v apt-get >/dev/null 2>&1; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
    apt-get install -y nodejs
  elif command -v dnf >/dev/null 2>&1; then
    curl -fsSL https://rpm.nodesource.com/setup_22.x | bash -
    dnf install -y nodejs
  else
    die "无法自动安装 Node，请手动装 Node 18+ 后重跑本脚本"
  fi
fi
say "Node 版本：$(node -v)"

# ---------- 目录 ----------
mkdir -p "$APP_DIR/data"
say "应用目录：$APP_DIR"

# ---------- systemd ----------
install -m 644 "$APP_DIR/server/garden.service" "/etc/systemd/system/${SERVICE_NAME}.service"
systemctl daemon-reload
systemctl enable "$SERVICE_NAME" >/dev/null
systemctl restart "$SERVICE_NAME"

sleep 1
if ! systemctl is-active --quiet "$SERVICE_NAME"; then
  journalctl -u "$SERVICE_NAME" -n 30 --no-pager || true
  die "服务启动失败，日志见上"
fi

# ---------- 防火墙 ----------
SERVICE_ENV="$(systemctl show -p Environment --value "$SERVICE_NAME")"
PORT="$(tr ' ' '\n' <<< "$SERVICE_ENV" | sed -n 's/^PORT=\([0-9]*\)$/\1/p')"
MAHJONG_PORT="$(tr ' ' '\n' <<< "$SERVICE_ENV" | sed -n 's/^MAHJONG_PORT=\([0-9][0-9]*\)$/\1/p')"
if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  HTTP_PORTS=("${PORT:-8080}")
  if [ -n "$MAHJONG_PORT" ] && [ "$MAHJONG_PORT" != 0 ]; then
    HTTP_PORTS+=("$MAHJONG_PORT")
  fi
  for HTTP_PORT in "${HTTP_PORTS[@]}"; do
    ufw allow "${HTTP_PORT}/tcp" >/dev/null && say "已在 ufw 放行 ${HTTP_PORT}"
  done
fi

IP="$(curl -fsS --max-time 3 https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')"
say ""
say "部署完成"
say "  访问： http://${IP}:${PORT:-8080}/tree/"
if [ -n "$MAHJONG_PORT" ] && [ "$MAHJONG_PORT" != 0 ]; then
  say "  麻将： http://${IP}:${MAHJONG_PORT}/mj"
fi
say "  日志： journalctl -u ${SERVICE_NAME} -f"
say "  重启： systemctl restart ${SERVICE_NAME}"
say "  数据： ${APP_DIR}/data/"
