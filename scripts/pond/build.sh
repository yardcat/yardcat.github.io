#!/bin/sh
# 仅重制模型或升级依赖时需要，发布直接使用仓库中的静态文件。
set -eu
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
npm install --prefix "$work" --ignore-scripts --no-fund --no-audit three@0.180.0 esbuild@0.25.12 gltfpack@0.23.0
cp scripts/pond/vendor.js "$work/entry.js"
"$work/node_modules/.bin/esbuild" "$work/entry.js" --bundle --minify --format=esm --target=es2020 \
  --outfile=pond/vendor/three-r180.js --banner:js='/*! Three.js r180 and addons + meshoptimizer | MIT license, see LICENSE-three.txt */'
"${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" -b --factory-startup --python-exit-code 1 \
  --python scripts/pond/garden.py -- "$work/garden.glb"
"$work/node_modules/.bin/gltfpack" -i "$work/garden.glb" -o pond/garden.glb -cc -kn -vpf
