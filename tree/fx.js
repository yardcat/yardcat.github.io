// 氛围粒子：萤火虫、日间光尘、点击迸发的爱心/星星/水滴、流星
import { createFrameClock, isPaused } from './scene-motion.js?v=1.0.0';
import { isRainyWeather } from './season-schedule.mjs?v=1.2.0';
import { cherryPalette, leafPalettes, paintCherryPetal, paintGinkgoLeaf } from './tree-art.js?v=3.4.1';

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

// 细梗始终垂在绒伞下面，随横风轻摆。
function dandelion(ctx, x, y, size, lean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.scale(size / 8, size / 8);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#fffde4';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-1, 3, 1, 8);
  for (let i = -3; i <= 3; i++) {
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(i * 2, -1, i * 2.3, -6 + i * i * .36);
  }
  ctx.stroke();
  ctx.fillStyle = '#95653c';
  ctx.beginPath();
  ctx.ellipse(1.5, 8.5, .9, 2.1, -.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createFx(canvas, scene, sky, view, verge = []) {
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
  const drift = [];
  let gustAt = -Infinity;
  let gustStrength = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const flies = verge.map(root => ({ ...root, phase: rand(0, 6.28), speed: rand(.56, 1.24) }));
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
    if (['meteor', 'fog', 'snow'].includes(scene.dataset.weather) || isRainyWeather(scene.dataset.weather)) return;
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

  function grassKind() {
    const { season, weather } = scene.dataset;
    if (isRainyWeather(weather)) return 'dew';
    if (scene.hasAttribute('data-snow') || weather === 'snow') return 'frost';
    if (sky.state.night > .45) return 'firefly';
    return season === 'spring' ? 'petal' : season === 'autumn' ? 'leaf' : 'seed';
  }

  function scatter(kind, x, y, count, delay = 0) {
    const wet = kind === 'dew';
    for (let i = 0; i < count; i++) {
      // 点击时左右散开，越过落点上方的「放置」按钮，阵风则从花丛顺势卷起。
      const reach = delay ? rand(-26, 26) : (i % 2 ? -1 : 1) * rand(32, 78);
      if (drift.length >= 36) drift.shift();
      drift.push({
        kind, x: x + rand(-9, 9), y, age: -delay - rand(0, .18),
        duration: wet ? rand(.55, 1.05) : rand(2.6, 4.7),
        reach, rise: rand(.6, 1.25) * (wet ? 32 : 83),
        angle: rand(0, 6.28), turn: rand(-2, 2), size: rand(5, 9),
        color: (kind === 'petal' ? cherryPalette : leafPalettes.fruiting)[2 + i % 3],
      });
    }
  }

  function stirGrass(x, y) {
    if (motion.matches || isPaused()) return;
    scatter(grassKind(), x, y, 8);
  }

  function gust(strength) {
    if (motion.matches || isPaused()) return;
    gustAt = clock;
    gustStrength = strength;
    const kind = grassKind();
    for (let i = Math.floor(Math.random() * 4); i < verge.length; i += 4) {
      const root = verge[i];
      const x = root.x * width;
      if (x < view.left - 60 || x > view.right + 60) continue;
      // 与花茎从左到右的延迟一致，靠近弯腰的顶点时才松开花瓣和露珠。
      scatter(kind, x, root.y * height - 18 * root.scale, 2, root.delay + .32);
    }
  }

  function firefly(x, y, alpha, fog) {
    drawGlow(x, y, fog ? 22 : 14, flyGlow, alpha * (fog ? .26 : .55));
    context.globalAlpha = alpha * (fog ? .5 : 1);
    context.fillStyle = '#ffffc8';
    context.beginPath();
    context.arc(x, y, 1.6, 0, 6.28);
    context.fill();
    context.globalAlpha = 1;
  }

  function drawGrass(dt, weather) {
    const kind = grassKind();
    const fog = weather === 'fog';
    const wind = (weather === 'breeze' ? 27 : 7) + 62 * gustStrength * Math.exp((gustAt - clock) * .92);
    // 萤火在花丛和水边缓缓盘旋。晨露和雨珠只在叶尖偶尔闪一下。
    if (kind === 'firefly' || kind === 'dew' || sky.state.period === 'morning') {
      for (const fly of flies) {
        const cx = fly.x * width;
        if (cx < offset - 80 || cx > offset + sliceWidth + 80) continue;
        const t = clock * fly.speed + fly.phase;
        if (kind === 'firefly') {
          const x = cx + 38 * Math.sin(t) + 16 * Math.sin(t * .47);
          const y = fly.y * height - 36 + 17 * Math.sin(t * 1.6) + 14 * Math.cos(t * .79);
          const blink = (.5 + .5 * Math.sin(t * 2.2)) ** 2;
          firefly(x, y, Math.min(1, (sky.state.night - .45) * 3) * (.08 + .92 * blink), fog);
        } else if (kind !== 'frost') {
          const shine = Math.max(0, Math.sin(t)) ** 32;
          drawGlint(cx + 5, fly.y * height - fly.scale * 12, 4.5 * shine, '#efffff', shine * .85);
        }
      }
    }

    for (let i = drift.length - 1; i >= 0; i--) {
      const p = drift[i];
      p.age += dt;
      if (p.age >= p.duration || p.kind !== kind) { drift.splice(i, 1); continue; }
      if (p.age < 0) continue;
      const t = p.age / p.duration;
      const arc = 4 * t * (1 - t);
      const sway = Math.sin(p.age * 2.6 + p.angle);
      const light = kind === 'firefly' || kind === 'seed';
      if (kind !== 'dew') p.x += wind * dt;
      const x = p.x + p.reach * (1 - (1 - t) ** 3) + (kind === 'dew' ? 0 : arc * sway * 11);
      if (x < offset - 24 || x > offset + sliceWidth + 24) continue;
      const y = p.y - p.rise * (light ? t + arc * .42 : arc);
      const alpha = Math.min(1, t * 12, (1 - t) * 4);
      if (kind === 'firefly') {
        firefly(x, y, alpha * (.72 + .28 * sway), fog);
      } else if (kind === 'frost') {
        drawGlint(x, y, p.size * (.62 + .27 * sway), '#d5f6ff', alpha);
      } else if (kind === 'dew') {
        drawGlow(x, y, p.size, sparkGlow, alpha * .28);
        drawGlint(x, y, p.size * .55, '#dffbff', alpha);
      } else {
        // 花瓣和种子用原色覆盖，避免叠加发光把粉色和金色都漂成白色。
        context.save();
        context.globalCompositeOperation = 'source-over';
        context.globalAlpha = alpha * (fog ? .56 : .94);
        if (kind === 'seed') dandelion(context, x, y, p.size, .28 + .53 * sway);
        else {
          context.translate(x, y);
          context.rotate(p.angle + p.age * p.turn);
          context.scale(1, .3 + .7 * Math.abs(sway));
          const paint = kind === 'petal' ? paintCherryPetal : paintGinkgoLeaf;
          paint(context, 0, 0, p.size, 0, p.color);
        }
        context.restore();
      }
    }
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
    drawGrass(dt, weather);
    const day = 1 - night;
    if (weather === 'snow') {
      // 复用光尘的位置作雪地晶光，雪天不再同时出现暖色光尘和萤火虫。
      for (const mote of motes) {
        const x = mote.x * width;
        if (x < offset - 8 || x > offset + sliceWidth + 8) continue;
        const pulse = Math.max(0, Math.sin(clock * 1.7 + mote.phase)) ** 8;
        drawGlint(x, height * (.48 + mote.y * .49), (2 + mote.size) * pulse, '#d5f6ff', pulse * .78);
      }
    } else if (day > .05 && !fog && !isRainyWeather(weather)) {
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
      drift.length = 0;
      gustAt = -Infinity;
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
  return { burst, gust, stirGrass };
}

