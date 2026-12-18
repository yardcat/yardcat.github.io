// 美术原图按 2 倍尺寸绘制。角色、点选与相机始终共用同一套场景坐标。
export const WORLD = 1710;
export const HEIGHT = 427.5;
export const WATER = 325.5;
const WIDTH = 1839;
const YARD = WORLD * 2 - WIDTH;
const BANK = WATER * 2;
const DEPTH = HEIGHT * 2 - BANK;
const tau = Math.PI * 2;
const lanterns = [1502, 1786];
const bell = new Path2D('M1296 73H1302V85C1334 90 1334 135 1302 141L1301 153H1295L1296 141C1263 136 1262 91 1296 85Z');
const ribbon = new Path2D('M1290 149L1307 147Q1295 184 1274 204L1268 199L1251 206Q1277 179 1290 149Z');

function layer(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

// 两幅画的石岸等高。拼接带只在载入时混合一次，滑动中只取各层的可见窗口。
function join(ctx, image, source, width, x) {
  const strip = layer(96, ctx.canvas.height);
  strip.drawImage(image, -source, 0);
  const fade = strip.createLinearGradient(0, 0, 96, 0);
  fade.addColorStop(0, 'transparent');
  fade.addColorStop(1, '#000');
  strip.globalCompositeOperation = 'destination-in';
  strip.fillStyle = fade;
  strip.fillRect(0, 0, 96, strip.canvas.height);
  ctx.drawImage(strip.canvas, x, 0);
  ctx.drawImage(image, source + 96, 0, width - 96, ctx.canvas.height, x + 96, 0, width - 96, ctx.canvas.height);
}

// 远景只保留一轮落日和一座钟楼。山脚与树冠之间用一小段暗林过渡。
const HORIZON = 1200;
function backdrop(school, yard, near) {
  const ctx = layer(3520, near ? 395 : 245);
  ctx.drawImage(school, -520, 0);
  const end = near ? 1230 : 924;
  join(ctx, yard, 0, end, HORIZON);
  join(ctx, school, 500, 1339, HORIZON + end - 96);
  if (near) {
    const fade = ctx.createLinearGradient(0, 202, 0, 226);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'transparent');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, ctx.canvas.width, 226);
  }
  return ctx.canvas;
}

// 枝叶间的细小空隙要露出移动的天空。仅在建层时对树冠区域按暖色生成遮罩。
function canopy(image, x, w, h) {
  const ctx = layer(w, h);
  ctx.drawImage(image, -x, 0);
  const pixels = ctx.getImageData(0, 0, w, h);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const warm = Math.min(data[i] - data[i + 2], data[i + 1] - data[i + 2] + 18);
    data[i + 3] = (warm - 12) * 13;
  }
  ctx.putImageData(pixels, 0, 0);
  return ctx.canvas;
}

function street(school, yard) {
  const ctx = layer(WORLD * 2, HEIGHT * 2);
  ctx.drawImage(school, 0, 0);
  join(ctx, yard, 0, WIDTH, YARD);
  // 贴着两侧屋檐留出远景窗口。门槛和灯笼与路面同步，避免滑动时院门离开终点。
  const opening = new Path2D('M0 0H3011V166L3039 183 3030 213 2996 214 2975 230 2896 239 2839 275 2848 290 2850 345 2796 367 2790 395H477L474 362 425 343 427 299 465 275 393 260 387 243 372 219 392 209 385 197 362 198 340 181 360 165 341 160 310 142 299 115 280 116 280 132 114 132 103 113 85 117 80 142 45 170 0 158Z');
  ctx.save();
  ctx.clip(opening);
  const edge = ctx.createLinearGradient(0, 370, 0, 394);
  edge.addColorStop(0, '#000');
  edge.addColorStop(1, 'transparent');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, WORLD * 2, 395);
  ctx.restore();
  ctx.drawImage(canopy(school, 0, 499, 136), 0, 0);
  ctx.save();
  ctx.translate(YARD, 0);
  ctx.clip(new Path2D('M910 0H1540V195H1391L1348 128 1235 147 1038 158 1060 97 910 90Z'));
  ctx.drawImage(canopy(yard, 910, 630, 195), 910, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(YARD, 0);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fill(bell);
  ctx.fill(ribbon);
  ctx.restore();
  return ctx.canvas;
}

// 铃身和纸签各自绕悬点摆动。纸签更轻，随风摆得更远，换向也稍晚。
function chime(ctx, yard, time) {
  const breeze = Math.sin(time * 1.73) + .42 * Math.sin(time * 2.7);
  ctx.save();
  ctx.translate(1299, 73);
  ctx.rotate(breeze * .063);
  ctx.translate(-1299, -73);
  ctx.save();
  ctx.clip(bell);
  ctx.drawImage(yard, 0, 0);
  ctx.restore();
  ctx.translate(1298, 150);
  ctx.rotate(.135 * Math.sin(time * 1.73 - .47) + .065 * Math.sin(time * 3.2));
  ctx.translate(-1298, -150);
  ctx.clip(ribbon);
  ctx.drawImage(yard, 0, 0);
  ctx.restore();
}

function lanternLight(ctx, time) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const x of lanterns) {
    const pulse = .5 + .5 * Math.sin(time * 2.7 + x);
    const gold = ctx.createRadialGradient(x, 295, 0, x, 295, 68 + pulse * 18);
    gold.addColorStop(0, '#ffab49');
    gold.addColorStop(1, '#ff680000');
    ctx.globalAlpha = .13 + .17 * pulse;
    ctx.fillStyle = gold;
    ctx.fillRect(x - 88, 207, 176, 176);
  }
  ctx.restore();
}

const leaf = new Path2D('M0 5Q-2 -1 -9 -3Q-6 -10 -1 -8L0 -5 2 -9Q8 -8 10 -3Q4 -2 0 5M0 4L1 9');
function autumn(ctx, left, width, time) {
  for (let i = 0; i < 28; i++) {
    const near = i % 3 === 0;
    const drift = time * (.16 + (i % 4) * .035) + i * 17;
    const progress = (time / (10 + i % 6) + i * .38197) % 1;
    const x = (i * 317 % WORLD) - left * (near ? 1.09 : .76) + 54 * Math.sin(drift) + 75 * progress;
    if (x < -10 || x > width + 10) continue;
    const size = near ? .77 : .43;
    ctx.save();
    ctx.translate(x, progress * (near ? 329 : 228) - 7);
    ctx.rotate(Math.sin(drift * 3) * 1.3 + drift);
    ctx.scale(size, size * (.72 + .28 * Math.cos(6 * drift)));
    ctx.globalAlpha = Math.min(.93, 9 * (1 - progress));
    ctx.fillStyle = i % 2 ? '#ffbd13' : '#ffe165';
    ctx.strokeStyle = '#d7781b';
    ctx.lineWidth = .75;
    ctx.fill(leaf);
    ctx.stroke(leaf);
    ctx.restore();
  }
}

export function createRiverside(invalidate) {
  let land, town, mountains;
  const school = new Image();
  const yard = new Image();
  function ready() {
    if (school.complete && yard.complete && school.naturalWidth && yard.naturalWidth && !land) {
      mountains = backdrop(school, yard, false);
      town = backdrop(school, yard, true);
      land = street(school, yard);
    }
    invalidate();
  }
  school.onload = yard.onload = ready;
  yard.src = './riverside-yard.webp?v=1.0.0';
  school.src = './riverside-school.webp?v=1.0.0';

  function paint(ctx, left, width, time) {
    ctx.save();
    ctx.scale(.5, .5);
    const x = left * 2, w = width * 2;
    if (!land) {
      ctx.fillStyle = '#edaa73';
      ctx.fillRect(0, 0, w, BANK);
      if (school.naturalWidth) ctx.drawImage(school, -x, 0);
      if (yard.naturalWidth) ctx.drawImage(yard, YARD - x, 0);
    } else {
      // 以小院侧原画为对齐点，镜头向左时，近岸、林带和山脊逐层拉开。
      const slide = x - YARD;
      ctx.drawImage(mountains, HORIZON + slide * .24, 0, w, 245, 0, 0, w, 245);
      ctx.drawImage(town, HORIZON + slide * .63, 0, w, 395, 0, 0, w, 395);
      ctx.drawImage(land, x, 0, w, BANK, 0, 0, w, BANK);
      if (x + w > YARD + 1220) {
        ctx.translate(YARD - x, 0);
        chime(ctx, yard, time);
        lanternLight(ctx, time);
      }
    }
    ctx.restore();
    autumn(ctx, left, width, time);
  }

  // 实体层已包含本帧的动作、受击残影、护盾和法术。在绘制血条与提示前
  // 将它沿岸线翻转压短，水纹的折射随深度增强。所有采样都在画布间完成。
  function water(ctx, actors, left, width, time, calm) {
    const w = ctx.canvas.width, h = ctx.canvas.height;
    const unit = w / width;
    const shore = actors.height;
    const depth = Math.min(h - shore, Math.round(DEPTH * .79 * unit));
    ctx.save();
    ctx.resetTransform();
    ctx.fillStyle = '#096e72';
    ctx.fillRect(0, shore, w, h - shore);
    const strip = Math.max(1, Math.ceil(depth / 100));
    const sample = shore * .8 / depth;
    for (let y = 0; y < depth; y += strip) {
      const n = Math.min(strip, depth - y);
      const z = y / depth;
      const phase = z * DEPTH;
      const ripple = calm ? 0 : Math.sin(phase * .41 + time * 3.1) + .62 * Math.sin(phase * .16 - time * 2.4)
        + .45 * Math.cos(phase * 1.87 + time * 4.5);
      const bend = ripple * (.6 + z * 1.65);
      if (land) {
        const sx = Math.max(0, Math.min(WORLD * 2 - width * 2, left * 2 + bend));
        ctx.drawImage(land, sx, BANK + phase, width * 2, n * DEPTH / depth, 0, shore + y, w, n);
      }
      const sy = Math.min(shore - n * sample, shore - (y + n) * sample + bend * unit * .42);
      ctx.save();
      ctx.translate(bend * unit * 1.7, shore + y + n);
      ctx.scale(1, -1);
      ctx.globalAlpha = (.76 - .38 * z) * (1 - .18 * Math.abs(ripple));
      ctx.drawImage(actors, 0, sy, w, n * sample, 0, 0, w, n);
      ctx.restore();
    }
    for (const light of lanterns) {
      const x = ((YARD + light) / 2 - left) * unit;
      if (x < -30 || x > w + 30) continue;
      const pulse = .5 + .5 * Math.sin(time * 2.7 + light);
      ctx.fillStyle = '#fff1ae';
      for (let i = 0; i < 17; i++) {
        const a = time * 2.3 + i * 3.4;
        const length = unit * (7 + 4 * Math.cos(a) + 4 * pulse);
        ctx.globalAlpha = (.32 + pulse * .24) * (1 - i / 17);
        ctx.fillRect(x - length / 2 + Math.sin(a) * 6 * unit, shore + depth * (i + 1) / 19, length, unit);
      }
      ctx.globalAlpha = 1;
    }
    if (h > shore + depth) {
      // 竖屏的近水用原画底部的无人物水纹延展，反射仍只投射一次。
      const start = shore + depth;
      if (land) {
        const stride = Math.ceil(4 * unit);
        for (let y = start; y < h; y += stride) {
          const d = (y - start) / unit;
          const phase = Math.abs(48 - (d % 96));
          const dx = calm ? 0 : 5 * Math.sin(d * .26 - time * 1.8);
          ctx.drawImage(land, 370 + left * .26 + dx, 753 + phase * 1.95, width * 2, 8, 0, y, w, stride);
        }
      }
      const shade = ctx.createLinearGradient(0, start - 58 * unit, 0, h);
      shade.addColorStop(0, '#07545a00');
      shade.addColorStop(.36, '#06424981');
      shade.addColorStop(1, '#03282fbf');
      ctx.fillStyle = shade;
      ctx.fillRect(0, start - 58 * unit, w, h);
    }
    ctx.restore();
    // 把破碎的高光压在倒影之上，远近水纹与岸边不同速。
    ctx.save();
    const waterHeight = (h - shore) / unit;
    for (let i = 0; i < 152; i++) {
      const z = (i * 193 % 151) / 151;
      const a = time * (1.25 + i % 3) + i * 1.97;
      const x = (i * 293.7 % (WORLD + 140)) - left * (1 + z * .1) + Math.sin(a) * 3;
      if (x < -14 || x > width + 14) continue;
      const y = WATER + 3 + z * (waterHeight - 5);
      ctx.globalAlpha = .14 + .36 * (.5 + .5 * Math.sin(a));
      ctx.fillStyle = i % 4 ? '#b0ffed' : '#ffdf79';
      ctx.fillRect(x, y, (2.5 + i % 8) * (1 + z), .6 + z * .57);
      if (i % 13 === 0) {
        ctx.beginPath();
        ctx.ellipse(x, y, 13 + 4 * Math.sin(a), 2.5, 0, 0, tau);
        ctx.strokeStyle = '#ffe29d';
        ctx.lineWidth = .8;
        ctx.stroke();
      }
    }
    if (h > shore + depth) {
      for (let i = 0; i < 12; i++) {
        const x = (220 + i * 433) % (WORLD + 300) - left * 1.18 + 12 * Math.cos(i + time * .31);
        if (x < -35 || x > width + 35) continue;
        const y = WATER + depth / unit + (i * 47 % 111) + Math.sin(i + time * .74) * 2;
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = .33;
        ctx.lineWidth = .95;
        ctx.strokeStyle = '#f6dd92';
        ctx.beginPath();
        ctx.ellipse(0, 0, 22 + 4 * Math.cos(i + time * 1.9), 5, 0, 0, tau);
        ctx.stroke();
        ctx.rotate(.3 * Math.cos(i + time * .4));
        ctx.scale(1.18, .74);
        ctx.globalAlpha = .93;
        ctx.fillStyle = '#ffcc43';
        ctx.fill(leaf);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  return { paint, water };
}
