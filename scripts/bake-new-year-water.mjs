// Node >= 22.7。一次性安装 npm install --prefix /tmp/yard-water-bake @napi-rs/canvas@0.1.80 sharp@0.33.5
// NODE_PATH=/tmp/yard-water-bake/node_modules node scripts/bake-new-year-water.mjs
// 调整喷泉轨迹或喷雾后重新导出，并更新 new-year-water.js 内的素材版本。
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { makeLight } from '../tree/new-year-fireworks.js';
import { createSmoke } from '../tree/new-year-smoke.js';
import { createSpecials } from '../tree/new-year-specials.js';
import { makeWater, TILE, WATER } from '../tree/new-year-water.js';

const require = createRequire(import.meta.url);
const { createCanvas } = require('@napi-rs/canvas');
const sharp = require('sharp');
globalThis.document = { createElement: () => createCanvas(1, 1) };
const output = new URL('../tree/yard-art/fireworks/water/', import.meta.url);
await mkdir(output, { recursive: true });
const { width, height, line, sceneHeight, columns, fps } = TILE;
const canvas = createCanvas(width, sceneHeight);
const ctx = canvas.getContext('2d');
const sheet = createCanvas(width * columns, height * fps / columns);
const tiles = sheet.getContext('2d');
const shore = sceneHeight * .595;
const waterline = Math.round(sceneHeight * .617);
const wind = .014 * width;
const sprites = new Map();
function sprite(color, haze) {
  const key = haze ? color + 'h' : color;
  if (!sprites.has(key)) sprites.set(key, makeLight(color, haze));
  return sprites.get(key);
}
function light(x, y, r, color, alpha, haze = false, ry = r) {
  if (alpha < .012) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(sprite(color, haze), x - r, y - ry, 2 * r, 2 * ry);
}
// 固定烟团噪声。水面彩色反光依赖每个页面的河岸深度，留到播放时叠加。
let seed = 2027;
const random = Math.random;
Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const smoke = createSmoke(sprite);
Math.random = random;
smoke.resize(width, shore);
const effects = createSpecials({ width, height: sceneHeight, shore, waterline, waterDepth: waterline - shore,
  scale: width / 420, wind, light, detail: { level: 0 } });

// 同一秒的所有帧只裁掉共同的透明上边缘。底边始终不变，播放器可从图高还原原点。
async function packSheet() {
  const stride = sheet.width * 4;
  const rows = fps / columns;
  const { data } = tiles.getImageData(0, 0, sheet.width, sheet.height);
  let top = height;
  for (let row = 0; row < rows; row++) {
    const start = row * height * stride;
    for (let i = 3; i < top * stride; i += 4) {
      if (!data[start + i]) continue;
      top = Math.floor(i / stride);
      break;
    }
  }
  const crop = Math.max(0, Math.floor((top - 2) / 8) * 8);
  const bytes = (height - crop) * stride;
  if (crop) {
    for (let row = 0; row < rows; row++) {
      const src = (row * height + crop) * stride;
      data.copyWithin(row * bytes, src, src + bytes);
    }
  }
  return sharp(data.subarray(0, rows * bytes), {
    raw: { width: sheet.width, height: rows * (height - crop), channels: 4 },
  }).webp({ quality: 62, alphaQuality: 28, effort: 6 }).toBuffer();
}

for (const style of Object.keys(WATER)) {
  const event = makeWater(0, style, true);
  for (let i = 0; i < event.life; i++) {
    // lighter 也会累加透明度。两层画布都要清为透明，才能露出下方独立绘制的夜景。
    tiles.clearRect(0, 0, sheet.width, sheet.height);
    for (let frame = 0; frame < fps; frame++) {
      const age = i + (frame + .5) / fps;
      if (age >= event.life) break;
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, sceneHeight);
      ctx.globalCompositeOperation = 'lighter';
      effects.water(event, age, () => {});
      smoke.mist(ctx, event, age, wind, waterline);
      effects.splashes(ctx);
      tiles.drawImage(canvas, 0, waterline - line, width, height,
        frame % columns * width, Math.floor(frame / columns) * height, width, height);
    }
    // 保留透明边缘，压缩水雾中密集的半透明噪点。手机端直接解码，无需逐帧抠色。
    const data = await packSheet();
    await writeFile(new URL(style + '-' + i + '.webp', output), data);
    console.log(style, i, Math.round(data.length / 1024), 'KiB');
  }
}
