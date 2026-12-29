// 氛围粒子：萤火虫、日间光尘、点击迸发的爱心/星星/水滴、流星
import { createFrameClock, isPaused } from './scene-motion.js?v=1.0.0';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const PRISM = ['#ff9ec7', '#ffdd81', '#8cf3de', '#91ceff', '#c4abff'];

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

export function createFx(canvas, scene, sky, view) {
  const context = canvas.getContext('2d');
  const frames = createFrameClock(30);
  const flyGlow = makeGlowSprite('190,255,120');
  const sparkGlow = makeGlowSprite('255,240,170');
  let width = 1;
  let height = 1;
  let dpr = 1;
  let sliceWidth = 0;
  let offset = 0;
  let frameId = 0;
  let clock = 0;
  const particles = [];

  const rand = (a, b) => a + Math.random() * (b - a);
  const flies = Array.from({ length: 18 }, () => ({
    x: Math.random(), y: rand(.48, .92), vx: 0, vy: 0, phase: Math.random() * 6.28, speed: rand(.6, 1.4),
  }));
  const motes = Array.from({ length: 14 }, (_, i) => ({
    x: Math.random(), y: Math.random(), size: rand(1, 2.6), speed: rand(.004, .012), phase: Math.random() * 6.28,
    color: PRISM[i % PRISM.length],
  }));

  function resize() {
    const box = scene.getBoundingClientRect();
    dpr = Math.min(1.5, devicePixelRatio || 1);
    width = box.width;
    height = box.height;
    sliceWidth = 0;
    canvas.height = Math.round(height * dpr);
  }

  function prepareCanvas() {
    // 粒子始终在全景坐标里运动。平移画布并反向平移画笔，滑动时光点仍跟着原来的景物。
    const span = Math.min(width, view.right - view.left);
    const left = Math.min(view.left, width - span);
    if (sliceWidth !== span) {
      sliceWidth = span;
      canvas.width = Math.round(span * dpr);
      canvas.style.width = span < width ? `${span}px` : '';
    }
    if (offset !== left) {
      offset = left;
      canvas.style.transform = left ? `translate3d(${left}px, 0, 0)` : '';
    }
    context.setTransform(dpr, 0, 0, dpr, -offset * dpr, 0);
    context.clearRect(offset, 0, sliceWidth, height);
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
    // 流星雨有自己的星轨和倒影，雾和落雪也会遮住远天的偶发流星。
    if (['meteor', 'fog', 'snow'].includes(scene.dataset.weather)) return;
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

  function drawGlint(x, y, radius, color, alpha) {
    if (alpha < .05) return;
    context.fillStyle = color;
    context.globalAlpha = alpha;
    context.beginPath();
    context.moveTo(x - radius, y);
    context.quadraticCurveTo(x, y, x, y - radius);
    context.quadraticCurveTo(x, y, x + radius, y);
    context.quadraticCurveTo(x, y, x, y + radius);
    context.quadraticCurveTo(x, y, x - radius, y);
    context.fill();
    context.globalAlpha = 1;
  }

  function frame(now) {
    frameId = requestAnimationFrame(frame);
    const elapsed = frames.tick(now, particles.length ? 60 : 30);
    if (elapsed === null) return;
    const dt = Math.min(.05, elapsed);
    clock += dt;
    prepareCanvas();
    context.globalCompositeOperation = 'lighter';

    const night = sky.state.night;
    const weather = scene.dataset.weather;
    const fog = weather === 'fog';
    if (night > .25 && weather !== 'snow') {
      // 随机游走和阻尼按经过的时间换算，切换帧率时保持萤火虫原来的活动范围。
      const noise = Math.sqrt(dt / 20);
      const drag = Math.pow(.985, dt * 20);
      for (const fly of flies) {
        fly.vx += (Math.random() - .5) * .5 * noise * fly.speed;
        fly.vy += (Math.random() - .5) * .35 * noise * fly.speed;
        fly.vx *= drag; fly.vy *= drag;
        fly.x += fly.vx * dt * 3;
        fly.y += fly.vy * dt * 3;
        if (fly.x < -.02) fly.x = 1.02; if (fly.x > 1.02) fly.x = -.02;
        if (fly.y < .4) fly.vy += dt * .3; if (fly.y > .95) fly.vy -= dt * .3;
        if (fly.x * width < offset - 14 || fly.x * width > offset + sliceWidth + 14) continue;
        const blink = Math.max(0, Math.sin(clock * fly.speed * 2 + fly.phase));
        const alpha = Math.min(1, (night - .2) * 1.4) * (.15 + blink * .85);
        drawGlow(fly.x * width, fly.y * height, fog ? 22 : 14, flyGlow, alpha * (fog ? .26 : .55));
        context.fillStyle = `rgba(255,255,200,${alpha * (fog ? .5 : 1)})`;
        context.beginPath();
        context.arc(fly.x * width, fly.y * height, 1.6, 0, 6.28);
        context.fill();
      }
    }
    const day = 1 - night;
    if (weather === 'snow') {
      // 复用光尘的位置作雪地晶光，雪天不再同时出现暖色光尘和萤火虫。
      for (const mote of motes) {
        const x = mote.x * width;
        if (x < offset - 8 || x > offset + sliceWidth + 8) continue;
        const pulse = Math.max(0, Math.sin(clock * 1.7 + mote.phase)) ** 8;
        drawGlint(x, height * (.48 + mote.y * .49), (2 + mote.size) * pulse, '#d5f6ff', pulse * .78);
      }
    } else if (day > .05 && !fog) {
      const rainbow = weather === 'rainbow';
      const drift = weather === 'breeze' ? .045 : .004;
      if (rainbow) context.globalCompositeOperation = 'source-over';
      for (const mote of motes) {
        mote.y -= mote.speed * dt;
        mote.x += (Math.sin(clock * .5 + mote.phase) * .006 + drift) * dt;
        if (mote.y < .2) { mote.y = 1; mote.x = Math.random(); }
        if (mote.x > 1) mote.x = 0;
        if (mote.x * width < offset - 3 || mote.x * width > offset + sliceWidth + 3) continue;
        const twinkle = .35 + .65 * Math.abs(Math.sin(clock * .9 + mote.phase));
        if (rainbow) {
          drawGlint(mote.x * width, mote.y * height, mote.size * 2.4 * twinkle, mote.color, day * twinkle);
          continue;
        }
        if (weather === 'sunny') drawGlow(mote.x * width, mote.y * height, 7, sparkGlow, day * twinkle * .24);
        context.fillStyle = `rgba(255,243,200,${day * twinkle * .55})`;
        context.beginPath();
        context.arc(mote.x * width, mote.y * height, mote.size, 0, 6.28);
        context.fill();
      }
      context.globalCompositeOperation = 'lighter';
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.ttl) { particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.spin * dt;
      if (p.x < offset - 26 || p.x > offset + sliceWidth + 26) continue;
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
    frames.reset();
    if (motion.matches) {
      particles.length = 0;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    if (isPaused() || !width || !height) return;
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

