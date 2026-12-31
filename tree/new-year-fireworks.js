import { createFrameClock, isPaused } from './scene-motion.js?v=1.0.0';

const TAU = Math.PI * 2;
const DURATION = 21;
const GOLD = ['#ff9b31', '#ffcf62', '#fff3bb'];
const ROSE = ['#ff2767', '#ff669e', '#ffd0c2'];
const JADE = ['#0bbba6', '#60fadd', '#d0fff2'];
const IRIS = ['#8360ff', '#cd88ff', '#ffdaff'];
const BLUE = ['#397dff', '#58cfff', '#d2faff'];
const WISHES = [
  { at: 3.65, text: '沙沙,新年好', colors: GOLD },
  { at: 11.85, text: '沙沙我爱你', colors: ROSE },
];
const rand = (min, max) => min + Math.random() * (max - min);
const clamp = value => Math.max(0, Math.min(1, value));
const ease = t => t * t * (3 - 2 * t);

// 谱子记录开花时刻。两翼给文字留白，竖屏把两翼降到字的下方。
function score() {
  const shells = [];
  function shell(at, x, y, size, shape, colors, flank = false) {
    shells.push({ at, x, y, size, shape, colors, flank, sparks: makeSparks(shape, colors) });
  }
  function pair(at, x, y, size, shape, left, right, flank = false) {
    shell(at, x, y, size, shape, left, flank);
    shell(at + .18, 1 - x, y, size, shape, right, flank);
  }
  shell(1.2, .5, .204, .188, 'peony', GOLD);
  pair(1.72, .245, .274, .145, 'peony', ROSE, JADE);
  pair(2.56, .14, .16, .113, 'saturn', BLUE, IRIS);
  pair(4.5, .135, .237, .132, 'flower', ROSE, IRIS, true);
  pair(5.65, .24, .36, .073, 'peony', JADE, BLUE, true);
  pair(6.72, .117, .158, .114, 'willow', GOLD, GOLD, true);

  shell(8.55, .5, .18, .195, 'willow', GOLD);
  pair(8.98, .23, .254, .154, 'saturn', JADE, BLUE);
  pair(10.02, .365, .15, .11, 'flower', IRIS, ROSE);
  pair(10.66, .115, .312, .095, 'peony', GOLD, GOLD);
  pair(12.65, .137, .21, .136, 'heart', ROSE, ROSE, true);
  pair(14.12, .235, .35, .086, 'peony', GOLD, GOLD, true);
  pair(15.14, .112, .179, .117, 'flower', IRIS, BLUE, true);

  pair(16.85, .221, .169, .158, 'willow', GOLD, GOLD);
  shell(17.45, .5, .213, .208, 'heart', ROSE);
  pair(17.88, .113, .285, .138, 'peony', BLUE, IRIS);
  pair(18.48, .31, .36, .079, 'peony', ROSE, GOLD);
  return shells;
}

function makeSparks(shape, colors) {
  const sparks = [];
  const count = { peony: 170, saturn: 126, heart: 156, flower: 156, willow: 92 }[shape];
  for (let i = 0; i < count; i++) {
    const angle = TAU * i / count;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let x = cos;
    let y = sin;
    let color = colors[i % 5 === 0 ? 2 : i % 2];
    if (shape === 'heart') {
      x = sin ** 3;
      y = -(13 * cos - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle)) / 16 - .14;
      if (i % 3 === 0) {
        x *= .72;
        y *= .72;
        color = colors[1];
      }
    } else if (shape === 'saturn' && i % 2 === 0) {
      x = cos + sin * .08;
      y = sin * .23 - cos * .32;
      color = GOLD[i % 6 === 0 ? 2 : 1];
    } else if (shape === 'flower') {
      const petal = .67 + .32 * Math.cos(angle * 6);
      const reach = i % 3 === 0 ? rand(.12, .32) : petal;
      x *= reach;
      y *= reach;
      if (i % 3 === 0) color = GOLD[i % 2];
    } else if (shape === 'willow') {
      x *= rand(.42, 1.15);
      y = -rand(.24, 1.04) * (1 - x * x * .56);
    } else {
      // 将球面上的星体投影到画布，外缘密、花心疏。
      const reach = Math.sqrt(1 - rand(-1, 1) ** 2) * (shape === 'saturn' ? .56 : 1);
      x *= reach;
      y *= reach;
      if (reach < .48 && shape === 'peony') color = GOLD[2];
    }
    sparks.push({
      x, y, color, phase: rand(0, TAU), size: rand(.72, 1.38),
      gravity: shape === 'willow' ? rand(.27, .41) : rand(.058, .116),
      life: shape === 'willow' ? rand(1.7, 2.55) : rand(1.25, 1.95),
    });
  }
  return sparks;
}

// 逐字采样，保留中文字的细笔画，逗号单独占窄格。每粒火星都能从爆点飞到自己的位置。
function makeLetter(char, colors) {
  const mask = document.createElement('canvas');
  mask.width = mask.height = 144;
  const brush = mask.getContext('2d', { willReadFrequently: true });
  brush.font = '700 112px "Kaiti SC", STKaiti, KaiTi, "Songti SC", "Noto Serif CJK SC", "PingFang SC", sans-serif';
  brush.textAlign = 'center';
  brush.textBaseline = 'middle';
  brush.fillStyle = colors[1];
  brush.fillText(char, 72, 74);
  const pixels = brush.getImageData(0, 0, 144, 144).data;
  const dots = [];
  for (let y = 1; y < 144; y += 3) {
    for (let x = 1; x < 144; x += 3) {
      if (pixels[(y * 144 + x) * 4 + 3] < 60) continue;
      dots.push({
        x: (x - 72 + rand(-.65, .65)) / 112, y: (y - 72 + rand(-.65, .65)) / 112,
        dx: rand(-.42, .42), dy: rand(.22, 1.38), phase: rand(0, TAU),
        delay: rand(0, .25), size: rand(.7, 1.34), color: colors[Math.floor(rand(0, 3))],
      });
    }
  }
  // 薄薄一层同色余辉，把小屏上间隔不足一像素的细笔画连起来。
  brush.shadowBlur = 9;
  brush.shadowColor = colors[0];
  brush.fillText(char, 72, 74);
  return { mask, dots };
}

function makeWish({ at, text, colors }) {
  let width = 0;
  const letters = Array.from(text, (char, i) => {
    const advance = char === ',' ? .35 : 1.09;
    const offset = width + advance / 2;
    width += advance;
    return { ...makeLetter(char, colors), offset, at: at + i * .095 };
  });
  return { at, text, colors, letters, width };
}

function makeLight(color, haze) {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = haze ? 128 : 32;
  const r = sprite.width / 2;
  const ctx = sprite.getContext('2d');
  const light = ctx.createRadialGradient(r, r, 0, r, r, r);
  light.addColorStop(0, haze ? color : '#fffdf3');
  light.addColorStop(.2, color);
  light.addColorStop(.48, color + (haze ? '80' : '4a'));
  light.addColorStop(1, color + '00');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, r * 2, r * 2);
  return sprite;
}

export function createNewYearShow({ scene, sceneScroll, river, reducedMotion, canvas, greeting, skip, menu }) {
  const frame = canvas.parentElement;
  const ctx = canvas.getContext('2d');
  const frames = createFrameClock(60);
  const sprites = new Map();
  const wishes = WISHES.map(makeWish);
  const stars = Array.from({ length: 170 }, () => ({
    x: Math.random(), y: rand(.01, .46), phase: rand(0, TAU), size: rand(.45, 1.45),
  }));
  let width, height, scale, stacked, shells;
  let elapsed = 0;
  let frameId = 0;
  let playing = false;
  let still = false;

  function light(x, y, r, color, alpha, haze = false) {
    if (alpha < .012) return;
    const key = haze ? color + 'h' : color;
    if (!sprites.has(key)) sprites.set(key, makeLight(color, haze));
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(sprites.get(key), x - r, y - r, 2 * r, 2 * r);
  }

  function glint(x, y, size, color, alpha) {
    if (alpha < .012) return;
    light(x, y, size * 1.4, color, alpha);
    ctx.fillStyle = '#fff9ed';
    ctx.globalAlpha = alpha;
    ctx.fillRect(x - .4, y - size, .8, size * 2);
    ctx.fillRect(x - size * .75, y - .4, size * 1.5, .8);
  }

  function rocket(age, from, x, y, color) {
    const t = 1 + age / .88;
    if (t < 0 || t > 1.45) return;
    for (let i = 0; i < 32; i++) {
      const p = t - i * .014;
      if (p < 0 || p > 1) continue;
      const tail = 1 - i / 32;
      const px = from + (x - from) * p + Math.sin(i * 8 + x) * (1 - tail) * 3;
      const py = y + (height * .518 - y) * (1 - p) * (1 - .64 * p);
      light(px, py, scale * (1.3 + tail * 1.9), GOLD[i % 3], tail * tail);
      if (i === 0) glint(px, py, scale * 6, color, .98);
    }
  }

  // 河岸的扇形彗星由内向外依次升起，尾焰在抛物线上渐次熄灭。
  function fan(age, colors) {
    if (age < 0 || age > 1.6) return;
    for (let i = -4; i <= 4; i++) {
      const t = age - Math.abs(i) * .075;
      if (t < 0 || t > 1.3) continue;
      const distance = Math.min(width * .22, height * .31) * i / 4;
      const rise = height * (.17 - Math.abs(i) * .016);
      for (let j = 0; j < 34; j++) {
        const p = t - .016 * j;
        if (p <= 0) break;
        const y = height * .516 - rise * (1 - (1 - p * 1.38) ** 2);
        const dx = distance * p + Math.sin(j * 37 + i) * j * .06;
        const alpha = clamp((1.3 - t) * 1.9) * (1 - j / 34);
        for (const origin of [.234, .766]) {
          const x = width * origin + dx;
          light(x, y, scale * (j ? 1.85 : 4), colors[j % 3], alpha * .85);
        }
      }
    }
  }

  function burst(shell, age, x, y, radius) {
    const { colors, shape, sparks } = shell;
    const willow = shape === 'willow';
    const flash = Math.exp(-age * 6);
    const drag = willow ? 1.85 : 3.35;
    const reach = 1 - Math.exp(-age * drag);
    light(x, y, radius * (1 + reach * .9), colors[0], .37 * Math.exp(-age * 1.45), true);
    light(x, y, radius * .74, colors[2], flash * .68, true);
    light(x, height * .44, radius * 1.45, colors[0], .21 * Math.exp(-age * 1.9), true);
    glint(x, y, radius * .37, colors[1], flash);
    const tail = { willow: .87, peony: .33 }[shape] ?? .135;
    const oldAge = Math.max(0, age - tail);
    const oldReach = 1 - Math.exp(-oldAge * drag);
    const midAge = (oldAge + age) / 2;
    const midReach = 1 - Math.exp(-midAge * drag);
    for (const spark of sparks) {
      const remaining = spark.life - age + (shape === 'heart' ? .38 : 0);
      if (remaining <= 0) continue;
      const fade = clamp(remaining * 1.58);
      const flicker = .76 + .24 * Math.sin(age * 23 + spark.phase);
      const vx = spark.x * radius;
      const vy = spark.y * radius;
      const gravity = spark.gravity * radius;
      const px = x + vx * reach;
      const py = y + vy * reach + gravity * age * age;
      const startX = x + vx * oldReach;
      const startY = y + vy * oldReach + gravity * oldAge * oldAge;
      const bendX = x + vx * midReach;
      const bendY = y + vy * midReach + gravity * midAge * midAge;
      const size = scale * spark.size;
      ctx.strokeStyle = spark.color;
      ctx.lineWidth = size * .78;
      ctx.globalAlpha = fade * flicker * (willow ? .31 : .42);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(2 * bendX - (startX + px) / 2, 2 * bendY - (startY + py) / 2, px, py);
      ctx.stroke();
      if (willow) {
        for (let j = 1; j < 8; j++) {
          const t = age - (j + spark.phase / TAU) * tail / 8;
          if (t < 0) break;
          const r = 1 - Math.exp(-t * drag);
          const shimmer = .64 + .36 * Math.sin(age * 14 + spark.phase * j);
          light(x + vx * r, y + vy * r + gravity * t * t, size * 2, spark.color, fade * shimmer * (1 - j / 9));
        }
      } else if (age < .68) {
        light(bendX, bendY, size * 2.05, spark.color, .6 * fade * flicker);
        light(startX, startY, size * 1.42, GOLD[1], .32 * fade * (1 - flicker));
      }
      light(px, py, size * 3.15, spark.color, fade * flicker);
      if (flicker > .994 && spark.size > 1.15) glint(px, py, size * 4, spark.color, fade * .82);
    }
  }

  function drawWish(wish, time, y) {
    const em = Math.min(height * (stacked ? .124 : .145), width * (stacked ? .88 : .548) / wish.width);
    for (const letter of wish.letters) {
      const age = time - letter.at;
      if (age < -.88 || age > 5) continue;
      const x = width / 2 + (letter.offset - wish.width / 2) * em;
      rocket(age, width * .5 + (x - width / 2) * .35, x, y, wish.colors[1]);
      if (age < 0) continue;
      const hold = ease(clamp((age - .28) * 2.3)) * clamp((3.85 - age) * 2.5);
      const pulse = Math.exp(-age * 6);
      light(x, y, em * .98, wish.colors[0], .15 * hold + .25 * pulse, true);
      light(x, y, em * .56, wish.colors[2], pulse);
      if (hold > 0) {
        const span = em * letter.mask.width / 112;
        ctx.globalAlpha = hold * .4;
        ctx.drawImage(letter.mask, x - span / 2, y - span / 2, span, span);
      }
      for (const dot of letter.dots) {
        const t = age - dot.delay;
        if (t < 0) continue;
        const spread = 1 - (1 - clamp(t * 1.9)) ** 3;
        const fall = clamp((t - 3.45) / 1.15);
        const px = x + (dot.x * spread + dot.dx * fall) * em;
        const py = y + (dot.y * spread + dot.dy * fall * fall) * em;
        const twinkle = .73 + .27 * Math.sin(t * 11 + dot.phase);
        const alpha = clamp(t * 6) * (1 - fall) * twinkle;
        light(px, py, em * .032 * dot.size, dot.color, alpha);
        if (dot.size > 1.25 && twinkle > .998) glint(px, py, em * .092, dot.color, alpha);
        if (dot.size > 1.26 && hold > 0) {
          const drift = (t * .84 + dot.phase / TAU) % 1;
          light(px + dot.dx * drift * em, py + drift * drift * em * .48,
            em * .025, dot.color, (1 - drift) * hold * .82);
        }
      }
    }
  }

  function draw(time) {
    ctx.clearRect(0, 0, width, height);
    const lights = [];
    const left = sceneScroll.scrollLeft;
    const fullWidth = scene.clientWidth;
    for (const star of stars) {
      const alpha = .42 + .28 * Math.cos(time * 1.7 + star.phase);
      light(star.x * width, star.y * height, star.size * 1.6 * scale, '#b8d7ff', alpha);
    }
    if (!still) {
      fan(time - 5.98, GOLD);
      fan(time - 13.76, ROSE);
      fan(time - 17.7, GOLD);
    }
    for (const shell of shells) {
      const age = time - shell.at;
      if (age < -.9 || age > 2.55) continue;
      if (still && shell.shape !== 'heart') continue;
      const lower = shell.flank && stacked;
      const spacing = shell.flank && !stacked ? .63 : 1.2;
      const size = still && stacked ? .075 : shell.size;
      const radius = size * Math.min(height, width * spacing);
      const margin = radius + 6;
      const target = width * (lower ? .5 + (shell.x - .5) * .8 : shell.x);
      const x = Math.max(margin, Math.min(width - margin, target));
      let y = shell.y;
      if (lower) y = still ? .419 : .36 + (shell.y - .24) * .4;
      else if (stacked && shell.shape === 'willow') y = .155;
      else if (stacked) y = Math.min(.41, y * 1.23);
      y *= height;
      rocket(age, width * (.5 + (shell.x - .5) * .72), x, y, shell.colors[1]);
      if (age < 0) continue;
      burst(shell, age, x, y, radius);
      lights.push({ x: (left + x) / fullWidth, color: shell.colors[1], strength: 1.55 * clamp(1 - age / 1.85) });
    }
    if (still) {
      drawWish(wishes[0], wishes[0].at + 2, height * .15);
      drawWish(wishes[1], wishes[1].at + 2, height * .29);
    } else {
      river?.setFireworkLights(lights);
      for (const wish of wishes) {
        drawWish(wish, time, height * (stacked ? .17 : .2));
        if (time >= wish.at && time < wish.at + 1 && greeting.textContent !== wish.text) {
          greeting.textContent = wish.text;
        }
      }
    }
  }

  function resize() {
    if (!playing) return;
    width = frame.clientWidth;
    height = frame.clientHeight;
    if (!width || !height) return;
    stacked = width < height * 1.28;
    scale = Math.max(.8, Math.min(1.6, height / 465, width / 420));
    const dpr = Math.min(2.5, Math.max(1.5, devicePixelRatio), Math.sqrt(2200000 / (width * height)));
    canvas.width = Math.ceil(width * dpr);
    canvas.height = Math.ceil(height * dpr);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    draw(still ? 13.55 : elapsed);
  }

  const sizes = new ResizeObserver(resize);
  function stop() {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(frameId);
    frameId = 0;
    sizes.disconnect();
    river?.setFireworkLights([]);
    frame.classList.remove('new-year-show');
    scene.style.translate = '';
    canvas.hidden = true;
    canvas.width = canvas.height = 1;
    greeting.textContent = '';
    if (document.activeElement === skip) menu.focus({ preventScroll: true });
    skip.hidden = true;
    shells = null;
  }

  function tick(now) {
    frameId = requestAnimationFrame(tick);
    const dt = frames.tick(now, still ? 4 : 60);
    if (dt === null) return;
    elapsed += Math.min(.25, dt);
    if (elapsed >= (still ? 8 : DURATION)) return stop();
    if (still) return;
    if (elapsed < 1.25 || elapsed > DURATION - 1) {
      // 先暗下天空再抬高视角，白天也看不到原画顶边。
      const amount = Math.min(elapsed, DURATION - elapsed);
      canvas.style.opacity = ease(clamp(amount * 2));
      scene.style.translate = '0 ' + 18 * ease(clamp((amount - .43) / .57)) + '%';
    }
    draw(elapsed);
  }

  function syncPause() {
    if (!playing) return;
    cancelAnimationFrame(frameId);
    frames.reset();
    if (isPaused()) return;
    if (canvas.hidden) {
      frame.classList.add('new-year-show');
      canvas.style.opacity = still ? 1 : 0;
      if (still) {
        scene.style.translate = '0 18%';
        greeting.textContent = WISHES.map(wish => wish.text).join('。');
      }
      canvas.hidden = skip.hidden = false;
      sizes.observe(frame);
      resize();
    }
    frameId = requestAnimationFrame(tick);
  }

  function play(replay) {
    if (playing || !ctx) return;
    playing = true;
    still = reducedMotion.matches;
    shells = score();
    elapsed = 0;
    syncPause();
    if (replay) skip.focus({ preventScroll: true });
  }

  skip.addEventListener('click', stop);
  document.addEventListener('keydown', event => {
    if (playing && event.key === 'Escape' && !isPaused()) stop();
  });
  document.addEventListener('garden:pause', syncPause);
  reducedMotion.addEventListener('change', stop);
  window.addEventListener('pagehide', stop);
  return { play, stop };
}
