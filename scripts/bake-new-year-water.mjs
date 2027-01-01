// Node >= 22.7。一次性安装 npm install --prefix /tmp/yard-water-bake @napi-rs/canvas@0.1.80
// NODE_PATH=/tmp/yard-water-bake/node_modules node scripts/bake-new-year-water.mjs
// 调整喷泉轨迹或喷雾后重新导出，并更新 new-year-water.js 内的素材版本。
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { makeLight } from '../tree/new-year-fireworks.js';
import { createSmoke } from '../tree/new-year-smoke.js';
import { createSpecials } from '../tree/new-year-specials.js';
import { makeWater, TILE, WATER } from '../tree/new-year-water.js';

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas');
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

for (const style of Object.keys(WATER)) {
  const event = makeWater(0, style, true);
  for (let i = 0; i < event.life; i++) {
    // 黑色在主画布的 lighter 模式下完全透出背景，避免单独存储透明通道。
    tiles.fillStyle = '#000';
    tiles.fillRect(0, 0, sheet.width, sheet.height);
    for (let frame = 0; frame < fps; frame++) {
      const age = i + (frame + .5) / fps;
      if (age >= event.life) break;
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, width, sceneHeight);
      ctx.globalCompositeOperation = 'lighter';
      effects.water(event, age, () => {});
      smoke.mist(ctx, event, age, wind, waterline);
      effects.splashes(ctx);
      tiles.drawImage(canvas, 0, waterline - line, width, height,
        frame % columns * width, Math.floor(frame / columns) * height, width, height);
    }
    const data = await sheet.encode('webp', 77);
    await writeFile(new URL(style + '-' + i + '.webp', output), data);
    console.log(style, i, Math.round(data.length / 1024), 'KiB');
  }
}
