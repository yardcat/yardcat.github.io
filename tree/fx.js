// 氛围粒子：萤火虫、日间光尘、点击迸发的爱心/星星/水滴、流星
// 这一层是纯氛围：站在那不动的访客看 5 秒也未必分得出 20fps 与 30fps。
// 只有点击迸发时要满帧，其余时候按 20fps 跑，省下的都是电池。
const IDLE_FRAME_MS = 1000 / 20;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
// 场景滚出视口 / 弹窗打开 / 页面隐藏，任一成立就停帧。
const isPaused = () => document.hidden
  || document.documentElement.dataset.scenePaused === '1'
  || document.documentElement.dataset.sceneOffscreen === '1';

function makeGlowSprite(rgb) {
  const size = 64;
  const offscreen = document.createElement('canvas');
  offscreen.width = offscreen.height = size;
  const g = offscreen.getContext('2d');
  const half = size / 2;
  const gradient = g.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, `rgba(${rgb},1)`);
  gradient.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gradient;
  g.fillRect(0, 0, size, size);
  return offscreen;
}

function heart(context, x, y, s) {
  context.beginPath();
  context.moveTo(x, y + s * .35);
  context.bezierCurveTo(x - s, y - s * .3, x - s * .5, y - s, x, y - s * .45);
  context.bezierCurveTo(x + s * .5, y - s, x + s, y - s * .3, x, y + s * .35);
  context.fill();
}

function star(context, x, y, s, rotation) {
  context.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const radius = i % 2 ? s * .35 : s;
    const angle = rotation + i * Math.PI / 4;
    context.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  context.closePath();
  context.fill();
}

export function createFx(canvas, scene, sky) {
  const context = canvas.getContext('2d');
  const flyGlow = makeGlowSprite('190,255,120');
  const sparkGlow = makeGlowSprite('255,240,170');
  let width = 1;
  let height = 1;
  let dpr = 1;
  let last = performance.now();
  let lastDraw = 0;
  let frameId = 0;
  let clock = 0;
  const particles = [];

  const rand = (a, b) => a + Math.random() * (b - a);
  const flies = Array.from({ length: 18 }, () => ({
    x: Math.random(), y: rand(.48, .92), vx: 0, vy: 0, phase: Math.random() * 6.28, speed: rand(.6, 1.4),
  }));
  const motes = Array.from({ length: 14 }, () => ({
    x: Math.random(), y: Math.random(), size: rand(1, 2.6), speed: rand(.004, .012), phase: Math.random() * 6.28,
  }));

  function resize() {
    const box = scene.getBoundingClientRect();
    // 这一层只有柔和光点和几像素的小火花，1.5x 已看不出差别；
    // 按 2x 铺满整屏等于每帧多填 4 倍像素，实测占手机端总耗电的三成以上。
    dpr = Math.min(1.5, devicePixelRatio || 1);
    width = box.width;
    height = box.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  // kind: heart | star | drop | note | spark | zzz
  function burst(x, y, kind = 'spark', count = 10, color) {
    if (motion.matches) return;
    const palette = {
      heart: ['#ff7a9a', '#ff9fb5', '#ffb8c8'],
      star: ['#fff2a8', '#ffe27a', '#ffffff', '#ffd1f0'],
      drop: ['#d9f6ff', '#9fe2f5', '#ffffff'],
      note: ['#ffe27a', '#ffd1f0', '#bfe9ff'],
      spark: ['#fff6c8', '#ffe27a', '#ffffff'],
      zzz: ['#ffffff'],
    }[kind];
    for (let i = 0; i < count; i += 1) {
      const angle = kind === 'drop' ? -Math.PI / 2 + rand(-1, 1) : rand(0, Math.PI * 2);
      const speed = kind === 'heart' || kind === 'note' || kind === 'zzz' ? rand(18, 50) : rand(40, 130);
      particles.push({
        kind, x: x + rand(-8, 8), y: y + rand(-6, 6),
        vx: Math.cos(angle) * speed * (kind === 'heart' ? .5 : 1),
        vy: kind === 'heart' || kind === 'note' || kind === 'zzz' ? -rand(30, 70) : Math.sin(angle) * speed,
        gravity: kind === 'drop' ? 220 : kind === 'spark' || kind === 'star' ? 40 : -4,
        life: 0, ttl: rand(.9, 1.7), size: kind === 'zzz' ? rand(10, 14) : rand(5, 10),
        spin: rand(-3, 3), rotation: rand(0, 6), color: color ?? palette[Math.floor(Math.random() * palette.length)],
        text: kind === 'note' ? ['♪', '♫'][i % 2] : kind === 'zzz' ? 'Z' : '',
      });
    }
  }

  function meteor() {
    if (sky.state.night < .8 || isPaused() || motion.matches) return;
    const el = document.createElement('i');
    el.className = 'meteor';
    el.style.left = `${rand(10, 70)}%`;
    el.style.top = `${rand(4, 24)}%`;
    scene.append(el);
    el.addEventListener('animationend', () => el.remove());
  }
  setInterval(() => { if (Math.random() < .5) meteor(); }, 7000);

  function drawGlow(x, y, radius, sprite, alpha) {
    if (alpha <= .01) return;
    const prev = context.globalAlpha;
    context.globalAlpha = prev * alpha;
    context.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    context.globalAlpha = prev;
  }

  function frame(now) {
    frameId = requestAnimationFrame(frame);
    // 只有环境萤火虫/光尘时降到 20fps 省电；有交互粒子迸发时恢复满帧。
    const budget = particles.length ? 0 : IDLE_FRAME_MS;
    if (lastDraw && now - lastDraw < budget - 1) return;
    lastDraw = now;
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    clock += dt;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = 'lighter';

    const night = sky.state.night;
    if (night > .25) {
      for (const fly of flies) {
        fly.vx += (Math.random() - .5) * .5 * dt * fly.speed;
        fly.vy += (Math.random() - .5) * .35 * dt * fly.speed;
        fly.vx *= .985; fly.vy *= .985;
        fly.x += fly.vx * dt * 3;
        fly.y += fly.vy * dt * 3;
        if (fly.x < -.02) fly.x = 1.02; if (fly.x > 1.02) fly.x = -.02;
        if (fly.y < .4) fly.vy += dt * .3; if (fly.y > .95) fly.vy -= dt * .3;
        const blink = Math.max(0, Math.sin(clock * fly.speed * 2 + fly.phase));
        const alpha = Math.min(1, (night - .2) * 1.4) * (.15 + blink * .85);
        drawGlow(fly.x * width, fly.y * height, 14, flyGlow, alpha * .55);
        context.fillStyle = `rgba(255,255,200,${alpha})`;
        context.beginPath();
        context.arc(fly.x * width, fly.y * height, 1.6, 0, 6.28);
        context.fill();
      }
    }
    const day = 1 - night;
    if (day > .05) {
      for (const mote of motes) {
        mote.y -= mote.speed * dt;
        mote.x += Math.sin(clock * .5 + mote.phase) * .006 * dt + .004 * dt;
        if (mote.y < .2) { mote.y = 1; mote.x = Math.random(); }
        if (mote.x > 1) mote.x = 0;
        const twinkle = .35 + .65 * Math.abs(Math.sin(clock * .9 + mote.phase));
        context.fillStyle = `rgba(255,243,200,${day * twinkle * .55})`;
        context.beginPath();
        context.arc(mote.x * width, mote.y * height, mote.size, 0, 6.28);
        context.fill();
      }
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.ttl) { particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.spin * dt;
      const fade = 1 - p.life / p.ttl;
      context.globalAlpha = Math.min(1, fade * 1.6);
      context.fillStyle = p.color;
      if (p.kind === 'heart') heart(context, p.x, p.y, p.size);
      else if (p.kind === 'star' || p.kind === 'spark') {
        drawGlow(p.x, p.y, p.size * 2.4, sparkGlow, fade * .5);
        star(context, p.x, p.y, p.size * (.6 + fade * .6), p.rotation);
      } else if (p.kind === 'drop') {
        context.beginPath();
        context.ellipse(p.x, p.y, p.size * .3, p.size * .45, 0, 0, 6.28);
        context.fill();
      } else {
        context.font = `700 ${p.size * 1.6}px serif`;
        context.fillText(p.text, p.x, p.y);
      }
    }
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'source-over';
  }

  function refresh() {
    cancelAnimationFrame(frameId);
    frameId = 0;
    lastDraw = 0;
    if (motion.matches) {
      particles.length = 0;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, width, height);
      return;
    }
    if (isPaused() || !width || !height) return;
    last = performance.now();
    frameId = requestAnimationFrame(frame);
  }

  new ResizeObserver(() => { resize(); refresh(); }).observe(scene);
  document.addEventListener('visibilitychange', refresh);
  document.addEventListener('garden:pause', refresh);
  motion.addEventListener('change', refresh);
  resize();
  refresh();
  return { burst };
}

