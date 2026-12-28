#!/bin/zsh
cd -- "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  echo '请直接打开 index.html 游玩，或安装 Node.js 18 及以上版本后再启动本地服务。'
  exit 1
fi
exec node start.mjs "$@"
