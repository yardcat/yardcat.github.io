#!/usr/bin/env bash
# 生成 EdgeOne Makers 的部署产物：静态站 + edge-functions，输出到 dist/。
# 只收静态站需要的目录，tests/、server/ 等不进产物。
#
# 边缘函数运行时只有 Web 标准 API，不能靠 node_modules 解析依赖，
# 所以用 esbuild 把每个入口打成自包含单文件（@edgeone/pages-blob 会被内联）。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$ROOT/dist"
FN="$ROOT/edge-functions"

rm -rf "$OUT"
mkdir -p "$OUT"

for item in index.html assets tree feed fireworks; do
  cp -R "$ROOT/$item" "$OUT/"
done
cp "$ROOT/edgeone.json" "$OUT/"

cd "$FN"
[ -d node_modules ] || npm install --silent

mkdir -p "$OUT/edge-functions"
npx esbuild \
  api/garden.js \
  api/garden/barrage.js \
  api/garden/treasure.js \
  api/garden/mahjong.js \
  api/comments.js \
  --bundle --format=esm --platform=neutral --target=es2022 \
  --outbase=. --outdir="$OUT/edge-functions" --log-level=warning

cp "$FN/package.json" "$OUT/edge-functions/package.json"

echo "dist 已生成：$(du -sh "$OUT" | cut -f1)，$(find "$OUT" -type f | wc -l | tr -d ' ') 个文件"
