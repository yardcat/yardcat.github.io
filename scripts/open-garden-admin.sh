#!/usr/bin/env bash
# macOS / Linux 版管理入口启动器，与 open-garden-admin.ps1 行为一致：
# 用现有 OpenSSH 密钥建立临时隧道，确认连到生产数据目录后打开浏览器。
set -euo pipefail

SSH_TARGET='root@8.156.79.45'
REMOTE_SOCKET='/run/garden-admin/admin.sock'
EXPECTED_DATA_DIR='/opt/garden/data'
tunnel_pid=''

cleanup() {
  if [ -n "$tunnel_pid" ] && kill -0 "$tunnel_pid" 2>/dev/null; then
    kill "$tunnel_pid" 2>/dev/null || true
    wait "$tunnel_pid" 2>/dev/null || true
  fi
}

trap cleanup EXIT
trap 'exit 0' INT TERM

if ! command -v ssh >/dev/null 2>&1; then
  echo '需要系统自带的 ssh 客户端。' >&2
  exit 1
fi

find_free_port() {
  if command -v python3 >/dev/null 2>&1; then
    python3 - <<'PY'
import socket
s = socket.socket()
s.bind(('127.0.0.1', 0))
print(s.getsockname()[1])
s.close()
PY
  elif command -v perl >/dev/null 2>&1; then
    perl -MIO::Socket::INET -e 'my $s = IO::Socket::INET->new(LocalAddr=>"127.0.0.1", LocalPort=>0, Listen=>1, Proto=>"tcp") or die "port\n"; print $s->sockport;'
  else
    return 1
  fi
}

local_port="$(find_free_port)" || { echo '无法找到可用的本机端口。' >&2; exit 1; }
origin="http://127.0.0.1:${local_port}"

echo "Connecting to $SSH_TARGET ..."
ssh -NTax \
  -o BatchMode=yes -o StrictHostKeyChecking=yes \
  -o ExitOnForwardFailure=yes -o ConnectTimeout=8 \
  -o ServerAliveInterval=30 -o ServerAliveCountMax=2 \
  -L "127.0.0.1:${local_port}:${REMOTE_SOCKET}" "$SSH_TARGET" &
tunnel_pid=$!

status=''
deadline=$(( $(date +%s) + 15 ))
while kill -0 "$tunnel_pid" 2>/dev/null && [ "$(date +%s)" -lt "$deadline" ]; do
  if status="$(curl --noproxy '*' -fsS --max-time 1 "${origin}/admin/status" 2>/dev/null)"; then
    break
  fi
  status=''
  sleep 0.25
done

if ! kill -0 "$tunnel_pid" 2>/dev/null; then
  code=0
  wait "$tunnel_pid" || code=$?
  tunnel_pid=''
  echo "SSH exited before connecting (code $code). See the SSH output above." >&2
  exit 1
fi
if [ -z "$status" ]; then
  echo 'The production admin service did not respond. The private socket must be deployed on ECS first.' >&2
  exit 1
fi
if ! printf '%s' "$status" | grep -q '"service":"garden-admin"'; then
  echo 'The tunnel did not identify the garden-admin service. No browser page was opened.' >&2
  exit 1
fi
data_dir="$(printf '%s' "$status" | sed -n 's/.*"dataDir":"\([^"]*\)".*/\1/p')"
if [ "$data_dir" != "$EXPECTED_DATA_DIR" ]; then
  echo 'The tunnel did not identify the expected data directory. No browser page was opened.' >&2
  exit 1
fi

admin_url="${origin}/admin/"
echo "Garden admin for ${data_dir}: ${admin_url}"
echo 'Press Ctrl+C to disconnect.'
if command -v open >/dev/null 2>&1; then
  open "$admin_url"
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$admin_url" >/dev/null 2>&1 &
fi

code=0
wait "$tunnel_pid" || code=$?
tunnel_pid=''
if [ "$code" -ne 0 ]; then
  echo "SSH disconnected (code $code)." >&2
  exit 1
fi
