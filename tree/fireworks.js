// 商店里的烟花：在场景两侧的天空放几束，画在自己的 canvas 上，放完自动停掉动画循环。
const motion = matchMedia('(prefers-reduced-motion: reduce)');
// 白天天空是浅色的，主色要够深，浅色只用来做花心。
const PALETTES = [
  ['#ff3d71', '#ff7d9e', '#ffe3ec'],
  ['#f97316', '#ffb347', '#fff3c4'],
  ['#2563eb', '#6cb8ff', '#e6f4ff'],
  ['#9333ea', '#c58bff', '#f4e6ff'],
  ['#0f9f7a', '#5fd9b0', '#e6fff5'],
];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = list => list[Math.floor(Math.random() * list.length)];

export function createFireworks(canvas, scene) {
  const context = canvas.getContext('2d');
  let width = 1;
  let height = 1;
  let dpr = 1;
  let frameId = 0;
  let last = 0;
  let clock = 0;
  const rockets = [];
  const sparks = [];
  const flashes = [];
  const timers = new Set();
  const sprites = new Map();

  // 预渲染一张发光贴图，火花用它来画，比逐个画圆更像真的光点。
  function sprite(color) {
    let cached = sprites.get(color);
    if (cached) return cached;
    cached = document.createElement('canvas');
    cached.width = 48;
    cached.height = 48;
    const brush = cached.getContext('2d');
    const gradient = brush.createRadialGradient(24, 24, 0, 24, 24, 24);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(.16, color);
    gradient.addColorStop(.45, `${color}59`);
    gradient.addColorStop(1, `${color}00`);
    brush.fillStyle = gradient;
    brush.fillRect(0, 0, 48, 48);
    sprites.set(color, cached);
    return cached;
  }

  function resize() {
    canopy = null;
    const box = scene.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1);
    width = Math.max(1, box.width);
    height = Math.max(1, box.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  function later(fn, ms) {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
  }

  // 树画布比树冠大一圈，直接量画布会把整片天空都算成树，
  // 所以从像素里量一次树冠的真实范围，量完缓存起来。
  let canopy;
  function canopyBox() {
    if (canopy) return canopy;
    const art = document.querySelector('#ginkgo-tree');
    if (!art) return null;
    const sceneBox = scene.getBoundingClientRect();
    const box = art.getBoundingClientRect();
    const { width: w, height: h } = art;
    if (!w || !h) return null;
    let data;
    try {
      data = art.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    } catch {
      return null;
    }
    const step = Math.max(4, Math.round(w / 160));
    let minX = w;
    let maxX = 0;
    let minY = h;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        if (data[(y * w + x) * 4 + 3] > 60) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
        }
      }
    }
    if (maxX < minX || minY >= h) return null;
    const sx = box.width / w;
    const sy = box.height / h;
    canopy = {
      top: Math.max(0, box.top - sceneBox.top + minY * sy),
      left: Math.max(0, box.left - sceneBox.left + minX * sx),
      right: Math.min(width, box.left - sceneBox.left + maxX * sx),
    };
    return canopy;
  }

  // 找一块没被树挡住的天空：树上方优先，其次左右两侧，最后退到顶部两角。
  function skySpot() {
    const radius = Math.min(width, height) * rand(.12, .155);
    const box = canopyBox();
    const top = box ? box.top : height * .4;
    const left = box ? box.left : width * .3;
    const right = box ? box.right : width * .7;
    const zones = [];
    if (top > radius * 2.1) zones.push([width * .12, width * .88, radius * .7, top - radius * 1.05]);
    if (left > radius * 1.8) zones.push([radius * .5, Math.max(radius * .6, left - radius * .55), height * .1, height * .4]);
    if (width - right > radius * 1.8) zones.push([Math.min(width - radius * .6, right + radius * .55), width - radius * .5, height * .1, height * .4]);
    const [x0, x1, y0, y1] = zones.length ? pick(zones) : [width * .03, width * .2, height * .06, height * .3];
    return { x: rand(Math.min(x0, x1), Math.max(x0, x1)), y: rand(Math.min(y0, y1), Math.max(y0, y1)), radius };
  }

  function addRocket() {
    const spot = skySpot();
    const startX = width * rand(.35, .65);
    const distance = Math.hypot(spot.x - startX, spot.y - height * .68);
    const speed = rand(340, 420);
    rockets.push({
      x: startX,
      y: height * .68,
      tx: spot.x,
      ty: spot.y,
      radius: spot.radius,
      vx: (spot.x - startX) / (distance / speed),
      vy: (spot.y - height * .68) / (distance / speed),
      palette: pick(PALETTES),
      heart: Math.random() < .2,
      life: 0,
    });
  }

  function explode(rocket) {
    const { x, y, palette } = rocket;
    const scale = rocket.radius / 105;
    flashes.push({ x, y, radius: rocket.radius * 1.05, palette, life: 0, ttl: 1.1 });
    if (rocket.heart) {
      const count = 64;
      for (let i = 0; i < count; i += 1) {
        const t = (Math.PI * 2 * i) / count;
        const hx = 16 * Math.sin(t) ** 3;
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        const spread = rand(8, 10) * scale;
        sparks.push({
          x, y, vx: hx * spread, vy: hy * spread,
          color: i % 3 === 0 ? palette[1] : palette[0], life: 0, ttl: rand(1.8, 2.4),
          size: rand(2.4, 3.6) * Math.max(.85, scale), gravity: 26, friction: .978, twinkle: Math.random() < .35,
        });
      }
      return;
    }
    const count = 240 + Math.floor(Math.random() * 50);
    const doubleRing = Math.random() < .45;
    for (let i = 0; i < count; i += 1) {
      // 一部分按圈排，一部分随机填进中间，炸开才有体积感。
      const filled = i % 3 !== 0;
      const angle = filled ? rand(0, Math.PI * 2) : (Math.PI * 2 * i) / count + rand(-.06, .06);
      const base = doubleRing && i % 2 === 0 ? rand(84, 116) : rand(126, 168);
      const speed = (filled ? rand(30, 150) : base) * scale * rand(.9, 1.04);
      sparks.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: i % 4 === 0 ? palette[1] : palette[0], life: 0, ttl: rand(1.4, 2.1),
        size: rand(2.6, 4.2) * Math.max(.85, scale), gravity: 58, friction: .974, twinkle: Math.random() < .3,
      });
    }
  }

  function draw(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0);
    last = now;
    clock += dt;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    // 白天用正常叠加，夜里用 lighter，两种天空下都能看清。
    const night = Number.parseFloat(scene.style.getPropertyValue('--night')) || 0;
    context.globalCompositeOperation = night > .45 ? 'lighter' : 'source-over';

    // 炸开瞬间的白光
    for (let i = flashes.length - 1; i >= 0; i -= 1) {
      const flash = flashes[i];
      flash.life += dt;
      if (flash.life >= flash.ttl) { flashes.splice(i, 1); continue; }
      const fade = 1 - flash.life / flash.ttl;
      const gradient = context.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, flash.radius);
      gradient.addColorStop(0, `rgba(255,252,236,${(fade * .8).toFixed(3)})`);
      gradient.addColorStop(.2, `${flash.palette[1]}${Math.round(fade * 130).toString(16).padStart(2, '0')}`);
      gradient.addColorStop(.6, `${flash.palette[0]}${Math.round(fade * 60).toString(16).padStart(2, '0')}`);
      gradient.addColorStop(1, `${flash.palette[0]}00`);
      context.fillStyle = gradient;
      context.fillRect(flash.x - flash.radius, flash.y - flash.radius, flash.radius * 2, flash.radius * 2);
    }

    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      const rocket = rockets[i];
      rocket.life += dt;
      rocket.x += rocket.vx * dt;
      rocket.y += rocket.vy * dt;
      sparks.push({
        x: rocket.x + rand(-1, 1), y: rocket.y + rand(0, 3),
        vx: rand(-16, 16), vy: rand(20, 54), color: '#ffd98a',
        life: 0, ttl: rand(.35, .6), size: rand(1.1, 2), gravity: 0, friction: .93, twinkle: false,
      });
      context.fillStyle = '#fff6cf';
      context.beginPath();
      context.arc(rocket.x, rocket.y, 2.4, 0, 6.28);
      context.fill();
      if (rocket.y <= rocket.ty || rocket.life > 3.2) {
        explode(rocket);
        rockets.splice(i, 1);
      }
    }

    // 先用 lighter 叠一层柔光，再补一个实心小核，火花才像在发光。
    context.globalCompositeOperation = 'lighter';
    for (let i = 0; i < sparks.length; i += 1) {
      const spark = sparks[i];
      const fade = Math.max(0, Math.min(1, (1 - spark.life / spark.ttl) * 1.7));
      if (fade <= 0) continue;
      const glow = spark.size * 2.1;
      context.globalAlpha = fade * (spark.twinkle ? .32 + .3 * Math.sin(clock * 24 + i) : .62);
      context.drawImage(sprite(spark.color), spark.x - glow, spark.y - glow, glow * 2, glow * 2);
    }
    context.globalCompositeOperation = 'source-over';

    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const spark = sparks[i];
      spark.life += dt;
      if (spark.life >= spark.ttl) { sparks.splice(i, 1); continue; }
      spark.vy += spark.gravity * dt;
      spark.vx *= spark.friction;
      spark.vy *= spark.friction;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      const fade = 1 - spark.life / spark.ttl;
      const twinkle = spark.twinkle ? .5 + .5 * Math.sin(clock * 24 + i) : 1;
      const alpha = Math.max(0, Math.min(1, fade * 1.7)) * twinkle;
      context.globalAlpha = alpha;
      context.strokeStyle = spark.color;
      context.lineWidth = spark.size * .7;
      context.beginPath();
      context.moveTo(spark.x - spark.vx * .05, spark.y - spark.vy * .05);
      context.lineTo(spark.x, spark.y);
      context.stroke();
      context.fillStyle = spark.twinkle ? '#fffdf4' : spark.color;
      context.beginPath();
      context.arc(spark.x, spark.y, spark.size * .42, 0, 6.28);
      context.fill();
    }

    context.globalAlpha = 1;
    context.globalCompositeOperation = 'source-over';
    if (rockets.length || sparks.length || flashes.length) {
      frameId = requestAnimationFrame(draw);
    } else {
      frameId = 0;
      context.clearRect(0, 0, width, height);
    }
  }

  const isPaused = () => document.hidden
    || document.documentElement.dataset.scenePaused === '1'
    || document.documentElement.dataset.sceneOffscreen === '1';

  function start() {
    if (frameId || motion.matches || isPaused()) return;
    last = performance.now();
    frameId = requestAnimationFrame(draw);
  }

  function syncPause() {
    if (isPaused()) {
      cancelAnimationFrame(frameId);
      frameId = 0;
    } else if (rockets.length || sparks.length || flashes.length) {
      start();
    }
  }

  function launch(count = 5) {
    if (motion.matches) return 0;
    for (let i = 0; i < count; i += 1) {
      if (i === 0) addRocket();
      else later(addRocket, i * rand(340, 560));
    }
    start();
    return count;
  }

  const observer = new ResizeObserver(resize);
  observer.observe(scene);
  document.addEventListener('visibilitychange', syncPause);
  document.addEventListener('garden:pause', syncPause);
  resize();
  window.addEventListener('pagehide', () => {
    timers.forEach(clearTimeout);
    timers.clear();
    cancelAnimationFrame(frameId);
    frameId = 0;
  });

  return { launch, resize };
}
