#!/bin/zsh
cd -- "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  echo '需要 Node.js 18 或更新版本。也可在已配置 Node.js 的终端运行 node legend/start.mjs。'
  exit 1
fi
exec node start.mjs "$@"
