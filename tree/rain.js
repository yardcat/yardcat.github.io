import { isPaused } from './scene-motion.js?v=1.0.0';

const TAU = Math.PI * 2;
const rand = (min, max) => min + Math.random() * (max - min);

// 水洼中心和半径以地面反光层为坐标系，树下几处积水能映出树冠。
const POOLS = [
  [.49, .17, .079, .033], [.42, .32, .076, .052], [.555, .414, .084, .06],
  [.35, .55, .047, .026], [.66, .29, .044, .023], [.21, .21, .058, .026],
  [.814, .18, .068, .031], [.12, .778, .083, .043], [.89, .708, .072, .046],
  [.385, .806, .081, .055], [.59, .738, .048, .031], [.72, .914, .098, .05],
];

function sizeCanvas(ctx, width, height, budget) {
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(budget / (width * height)));
  const canvas = ctx.canvas;
  const w = Math.ceil(width * ratio);
  const h = Math.ceil(height * ratio);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  ctx.setTransform(w / width, 0, 0, h / height, 0, 0);
}

function drawPools(ctx, ground, tree, treeBase) {
  const { width, height } = ground;
  const shape = new Path2D();
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  // 每滩水的边缘固定在草地上，换时间、缩放和横向拖动时都不重新随机。
  for (const [cx, cy, rx, ry] of POOLS) {
    const x = width * cx;
    const y = height * cy;
    const r = height * ry;
    const edge = new Path2D();
    for (let i = 0; i < 48; i++) {
      const a = i * TAU / 48;
      const k = 1 + .13 * Math.sin(3 * a + cx * 31) + .08 * Math.cos(7 * a + cy * 52);
      const px = x + Math.cos(a) * width * rx * k;
      const py = y + Math.sin(a) * r * k;
      if (i === 0) edge.moveTo(px, py);
      else edge.lineTo(px, py);
    }
    edge.closePath();
    shape.addPath(edge);
    const light = ctx.createLinearGradient(0, y - r, 0, y + r);
    light.addColorStop(0, '#425e685c');
    light.addColorStop(.18, '#afccda94');
    light.addColorStop(.55, '#dfedf8b0');
    light.addColorStop(1, '#8db1bf77');
    ctx.fillStyle = light;
    ctx.fill(edge);
    ctx.strokeStyle = '#effaff75';
    ctx.lineWidth = .85;
    ctx.stroke(edge);
  }
  ctx.clip(shape);
  // 从实际树根向下翻折，按地面透视压短。倒影留在独立画布上，落雨时无需逐帧复制树。
  const box = tree.getBoundingClientRect();
  ctx.save();
  ctx.translate(box.left - ground.left, box.top - ground.top + box.height * treeBase);
  ctx.scale(1, -.64);
  ctx.globalAlpha = .48;
  ctx.drawImage(tree, 0, -box.height * treeBase, box.width, box.height);
  ctx.restore();
  // 高光横向切开倒影，保留水洼间露出的草地和石阶。
  ctx.strokeStyle = '#effbff9c';
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  for (const [cx, cy, rx, ry] of POOLS) {
    const x = width * (cx + rx * .43 * Math.sin(cy * 42));
    const y = height * (cy + ry * .36);
    ctx.moveTo(x - width * rx * .38, y);
    ctx.lineTo(x, y);
    ctx.moveTo(x + 4, y + 2);
    ctx.lineTo(x + 4 + width * rx * .13, y + 2);
  }
  ctx.stroke();
  ctx.restore();
}

function drawImpact(ctx, drop) {
  const { x, y, age, life, size, liquid } = drop;
  const progress = age / life;
  const radius = (1.4 + (liquid ? 19 : 7) * progress ** .72) * size;
  const fade = 1 - progress;
  // 暗波谷衬出亮波头。水面会再传出第二圈，草地只留下很短的湿痕。
  ctx.lineWidth = .74 + fade * .55;
  ctx.globalAlpha = fade * .42;
  ctx.strokeStyle = '#284e61';
  ctx.beginPath();
  ctx.ellipse(x, y + .85, radius, radius * .24, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#e8fbff';
  ctx.globalAlpha = fade * (liquid ? .85 : .68);
  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius * .24, 0, 0, TAU);
  ctx.stroke();
  if (liquid && progress > .18) {
    ctx.globalAlpha = fade * .52;
    ctx.beginPath();
    ctx.ellipse(x, y, radius * .59, radius * .14, 0, 0, TAU);
    ctx.stroke();
  }

  // 刚落下时先溅起两瓣水花，飞珠继续沿抛物线向两侧散开。
  const t = age / (.235 * size);
  if (t >= 1) return;
  const lift = 4 * t * (1 - t) * size;
  if (t < .48) {
    const spread = (2 + 9 * t) * size;
    ctx.globalAlpha = .9 * (1 - t / .48);
    ctx.lineWidth = 1.5 * size;
    ctx.beginPath();
    ctx.moveTo(x - spread, y - 5 * lift);
    ctx.quadraticCurveTo(x, y + 3 * lift, x + spread, y - 4 * lift);
    ctx.stroke();
  }
  ctx.fillStyle = '#f4fdff';
  ctx.globalAlpha = .96 * (1 - t * t);
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    const px = x + (i * 8 - 1.4) * t * size;
    const py = y - lift * (i === 0 ? (liquid ? 9 : 5) : 4 + i * drop.tilt);
    ctx.moveTo(px, py);
    ctx.ellipse(px, py, .96 * size, (1.35 + Math.abs(.5 - t)) * size, i * .58, 0, TAU);
  }
  ctx.fill();
}

export function createRain({ scene, river, tree, treeBase, field, pools, lens }) {
  const ctx = field.getContext('2d');
  const mirror = pools.getContext('2d');
  if (!ctx || !mirror) return;
  let weather;
  let width, height, shore, ground;
  let span, offset;
  let drops = [];

  function reflect() {
    if (!weather || !ground || isPaused()) return;
    drawPools(mirror, pools.getBoundingClientRect(), tree, treeBase);
  }

  function reset(drop, initial = false) {
    const storm = weather === 'storm';
    const slope = (storm ? .30 : .19) + rand(-.025, .025);
    const water = shore.height > 0 && drop.surface === 'river';
    const pool = drop.surface === 'pool' && POOLS[Math.floor(Math.random() * POOLS.length)];
    let x = rand(-height * slope, width);
    let y = rand(ground.top, height);
    if (water) {
      // 避开两条弯曲的岸线，给扩散的波纹留出半径。冬季水面画布隐藏，落点转到地面。
      y = shore.top + shore.height * rand(.29, .72);
    } else if (pool) {
      x = (pool[0] + rand(-.64, .64) * pool[2]) * width;
      y = ground.top + (pool[1] + rand(-.36, .36) * pool[3]) * ground.height;
    }
    const size = (.53 + y / height * .62) * rand(.84, 1.18) * (storm ? 1.16 : 1);
    const speed = height * size * (storm ? 1.94 : 1.38);
    const liquid = Boolean(water || pool);
    const life = liquid ? rand(.61, .86) : .235 * size + rand(.05, .16);
    const flight = y / speed;
    Object.assign(drop, {
      x, y, size, slope, speed, liquid, life, tilt: rand(-1.6, 1.6),
      age: initial ? rand(-flight, life) : -flight,
    });
  }

  function prepareField(view) {
    // 与光尘层共用可见区和两侧余量。只移动画布和画笔，落点仍是全景坐标。
    const visible = Math.min(width, view.right - view.left);
    const left = Math.min(view.left, width - visible);
    if (span !== visible) {
      span = visible;
      sizeCanvas(ctx, span, height, 1250000);
      field.style.width = span < width ? `${span}px` : '';
      offset = null;
    }
    if (offset !== left) {
      offset = left;
      field.style.transform = left ? `translate3d(${left}px, 0, 0)` : '';
      const scale = field.width / span;
      ctx.setTransform(scale, 0, 0, field.height / height, -left * scale, 0);
    }
    ctx.clearRect(left, 0, span, height);
  }

  // 借用河面已有的帧时钟，两张画布在同一帧交接雨丝和水花。
  function draw(dt, view, water) {
    if (!ground) return;
    prepareField(view);
    ctx.lineCap = 'round';
    if (water) {
      water.save();
      water.translate(0, -shore.top);
    }
    for (const drop of drops) {
      drop.age += dt;
      if (drop.age >= drop.life) reset(drop);
      // 以触地时刻为零。雨丝尖端、水花和涟漪始终使用同一组坐标。
      const distance = Math.max(0, -drop.age * drop.speed);
      const x = drop.x + distance * drop.slope;
      if (x < view.left - 32 || x > view.right + 32) continue;
      // 触地当帧让雨丝尾部收在落点上，低帧率下也不会穿进地面。
      const length = Math.min(40, drop.speed * .028) - Math.max(0, drop.age * drop.speed);
      if (length > 0) {
        const y = drop.y - distance;
        ctx.lineWidth = drop.size * 1.25;
        ctx.strokeStyle = '#e8f8ff';
        ctx.globalAlpha = drop.size * .52;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + length * drop.slope, y - length);
        ctx.stroke();
      }
      if (drop.age >= 0) drawImpact(water && drop.surface === 'river' ? water : ctx, drop);
    }
    water?.restore();
  }

  function resize() {
    const yard = scene.getBoundingClientRect();
    const bank = river.getBoundingClientRect();
    const floor = pools.getBoundingClientRect();
    if (!yard.width || !yard.height || !floor.height) {
      ground = null;
      return;
    }
    span = 0;
    sizeCanvas(mirror, floor.width, floor.height, 640000);
    if (!ground || width !== yard.width || height !== yard.height || shore.height !== bank.height) {
      width = yard.width;
      height = yard.height;
      shore = { top: bank.top - yard.top, height: bank.height };
      ground = { top: floor.top - yard.top, height: floor.height };
      const count = Math.min(240, Math.ceil(width / (weather === 'storm' ? 6 : 11)));
      drops = Array.from({ length: count }, (_, i) => {
        const drop = { surface: i % 4 === 0 ? 'river' : i % 7 === 0 ? 'pool' : 'grass' };
        reset(drop, true);
        return drop;
      });
    }
    reflect();
  }

  function setWeather(next) {
    weather = next;
    ground = null;
    lens.replaceChildren();
    if (weather) {
      lens.classList.toggle('is-paused', isPaused());
      lens.append(...makeLensDrops(weather === 'storm'));
    } else {
      drops = [];
      field.style.width = field.style.transform = '';
      field.width = field.height = pools.width = pools.height = 1;
    }
  }

  tree.parentElement.addEventListener('transitionend', reflect);
  document.addEventListener('garden:pause', () => {
    if (weather) lens.classList.toggle('is-paused', isPaused());
  });
  return { setWeather, resize, draw, reflect };
}

function makeLensDrops(storm) {
  const count = storm ? 17 : 10;
  return Array.from({ length: count }, (_, i) => {
    const bead = document.createElement('i');
    // 大水珠偏向画幅边缘，避开中央的树和风铃。小水珠停驻更久。
    const small = i % 3 === 1;
    const duration = (small ? 12 : 8) + rand(0, 6) - (storm ? 2 : 0);
    function place() {
      const inset = small ? rand(12, 45) : rand(3, 23);
      bead.style.left = `${i % 2 ? 100 - inset : inset}%`;
      bead.style.width = `${small ? rand(4, 7) : rand(9, 17)}px`;
      bead.style.setProperty('--slide', `${small ? rand(3, 12) : rand(32, storm ? 104 : 68)}px`);
    }
    place();
    bead.style.top = `${9 + (i * 31 % 74)}%`;
    bead.style.animationDuration = `${duration}s`;
    bead.style.animationDelay = `${-duration * (i + .5) / count}s`;
    bead.addEventListener('animationiteration', event => {
      if (event.animationName === 'rain-slide') place();
    });
    return bead;
  });
}
