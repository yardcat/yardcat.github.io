import { createFrameClock, isPaused } from './scene-motion.js?v=1.0.0';

const TAU = Math.PI * 2;
const FISH_COLORS = ['#d58153', '#547d72', '#dcb076', '#487986', '#cf785e', '#668d8b', '#e1ac72'];
const WOODEN_BOATS = [[.17, .52, 1, 5.3], [.75, .43, .72, 4.2]];
const PAPER_BOATS = [[.19, .54, 1, 6.8], [.59, .46, .72, 4.8], [.82, .62, .88, 6.1]];
const fract = value => value - Math.floor(value);
const scatter = index => fract(Math.sin(index * 127.1 + 311.7) * 43758.5453);
const BED_COLORS = ['#668c83', '#94b5a1', '#cec8a5', '#7ba6a3'];
const CLOUD_LIGHT = { storm: .18, rain: .38, fog: .3, snow: .52 };

const riverbed = Array.from({ length: 68 }, (_, i) => ({
  x: scatter(i + 100),
  depth: i % 4 === 0 ? .2 + scatter(i + 200) * .08 : .69 + scatter(i + 200) * .18,
  size: 1.6 + scatter(i + 300) * 4.6,
  color: BED_COLORS[i % BED_COLORS.length],
  phase: scatter(i + 400) * TAU,
}));

const currents = Array.from({ length: 19 }, (_, i) => ({
  start: scatter(i + 810),
  depth: .23 + scatter(i + 840) * .62,
  span: .034 + scatter(i + 870) * .065,
  speed: 3 + scatter(i + 900) * 7,
  phase: scatter(i + 930) * TAU,
}));

const reflections = Array.from({ length: 20 }, (_, i) => ({
  offset: scatter(i + 1100) + scatter(i + 1200) - 1,
  depth: .18 + scatter(i + 1300) * .64,
  length: .45 + scatter(i + 1400) * .55,
  phase: scatter(i + 1500) * TAU,
}));

function softPatch(ctx, x, y, radiusX, radiusY, color, opacity) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radiusX, radiusY);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  glow.addColorStop(0, color);
  glow.addColorStop(.42, color + 'a0');
  glow.addColorStop(1, color + '00');
  ctx.fillStyle = glow;
  ctx.globalAlpha = opacity;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function waterStroke(ctx, x, y, length, bend) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x + length * .26, y - bend, x + length * .7, y + bend * .42, x + length, y - bend * .3);
  ctx.stroke();
}

// 近岸可以见底。细微的横向偏移和压缩来自波面的折射，不是把石头整体模糊。
function drawRiverbed(ctx, width, height, time, night, view) {
  const scale = Math.min(1.25, Math.max(.65, height / 86));
  ctx.save();
  for (const stone of riverbed) {
    const x = stone.x * width;
    if (x + 12 < view.left || x - 12 > view.right) continue;
    const wave = Math.sin(time * 1.7 + x * .035 + stone.phase);
    const y = stone.depth * height;
    const radius = stone.size * scale * (.5 + stone.depth * .65);
    const near = stone.depth > .5;
    ctx.globalAlpha = (near ? .42 : .18) * (1 - night * .65);
    ctx.fillStyle = '#386f76';
    ctx.beginPath();
    ctx.ellipse(x + wave * 1.8, y + .7, radius * 1.08, radius * .56, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = stone.color;
    ctx.beginPath();
    ctx.ellipse(x + wave * 1.8 - .4, y - .4 + wave * .5, radius * (1 + wave * .08), radius * .45, wave * .12, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// 光斑沿日月投影聚散，近岸散得更开，保留其余水面的颜色和倒影。
function drawLightPath(ctx, width, height, time, light, view, weather) {
  if (!light || light.strength < .025) return;
  const center = Math.max(0, Math.min(width, light.x * width));
  const reach = Math.max(32, height * .58 + width * .022);
  if (center + reach * 1.8 < view.left || center - reach * 1.8 > view.right) return;
  softPatch(ctx, center, height * .51, reach * 1.6, height * .46, light.color, light.strength * .24);
  const clear = weather === 'sunny' || weather === 'rainbow';
  for (const { offset, depth, length, phase } of reflections) {
    const spread = reach * (.18 + depth * .96);
    const x = center + (offset + Math.sin(time * .85 + phase) * .15) * spread;
    const radius = (5 + depth * 10) * length;
    if (x + radius < view.left || x - radius > view.right) continue;
    const shimmer = (.5 + .5 * Math.sin(time * (1.45 + depth) + phase)) ** 3;
    const y = depth * height + Math.sin(time + phase) * height * .022;
    const opacity = light.strength * shimmer * (.52 - Math.abs(offset) * .22);
    softPatch(ctx, x, y, radius, .8 + depth * 2.3, light.color, opacity);
    // 只在最亮的几个波峰上出现短促的星芒，位置随日月投影一起移动。
    if (clear && shimmer > .72) {
      const intensity = (shimmer - .72) / .28;
      ctx.save();
      ctx.fillStyle = light.color;
      ctx.globalAlpha = intensity * light.strength * .94;
      ctx.fillRect(x - radius * .46, y - .6, radius * .92, 1.2);
      ctx.fillRect(x - .55, y - intensity * 3, 1.1, intensity * 6);
      ctx.restore();
    }
  }
}

// 阵风掠过水面中段时树冠开始摆动，随后细波向右岸散去。
function drawGust(ctx, width, height, age, night, view) {
  if (age < 0 || age >= 3.6) return;
  const front = width * (.24 + age * .25);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = '#eefefe';
  for (let i = 0; i < 19; i++) {
    const x = front + width * (scatter(i + 710) - .5) * .36;
    if (x < view.left - 54 || x > view.right) continue;
    const y = height * (.26 + .5 * scatter(i + 745));
    const crest = .5 + .5 * Math.sin(i * 2.3 + age * 5);
    ctx.globalAlpha = crest * Math.sin(Math.PI * age / 3.6) * (.76 - night * .4);
    waterStroke(ctx, x, y, 12 + 36 * crest, 2);
    waterStroke(ctx, x - 6, y + 2.8, 10 * crest, -.8);
  }
  ctx.restore();
}

// 用缓慢移动的明暗面表现水流的起伏，暗部也让浅滩有深度。
function drawCurrents(ctx, width, height, time, night, view) {
  for (const [index, { start, depth, span, speed, phase }] of currents.entries()) {
    const radiusX = Math.max(20, width * span) * (.6 + depth * .58);
    const radiusY = height * (.029 + depth * .072);
    const range = width + radiusX * 2;
    const x = (start * range + time * speed) % range - radiusX;
    if (x + radiusX < view.left || x - radiusX > view.right) continue;
    const wave = Math.sin(time * .52 + phase);
    const y = height * depth + wave * radiusY * .65;
    const bright = index % 3 !== 0;
    const opacity = (.58 + wave * .2) * (bright ? .22 - night * .1 : .23);
    softPatch(ctx, x, y, radiusX, radiusY, bright ? '#d7f7ea' : '#21576b', opacity);
  }
}

// 浅滩的折射光带宽而柔，表面镜光窄而亮。两者错相移动，给水面留出透明的暗部。
function drawShimmer(ctx, width, height, time, night, view, sunlight) {
  ctx.save();
  ctx.lineCap = 'round';
  const light = (1 - night * .68) * sunlight;
  const unit = Math.max(32, height * .86);
  const first = Math.floor(view.left / unit) - 2;
  const last = Math.ceil(Math.min(view.right, width) / unit) + 1;
  ctx.globalCompositeOperation = 'screen';
  for (let i = first; i <= last; i += 1) {
    const phase = scatter(i + 3800) * TAU + time * .64;
    const x = i * unit + Math.sin(phase) * unit * .12;
    const y = height * (.73 + .052 * Math.cos(phase + i));
    const span = unit * (.62 + scatter(i + 4200) * .74);
    const bend = height * (.1 + .055 * Math.sin(phase));
    // 浅滩上聚起的弧光随波伸缩，亮边下方保留水底纹理。
    softPatch(ctx, x + span * .38, y - height * .07, span * .64, height * .2, '#94fff2', light * (.22 + .11 * Math.sin(phase)));
    ctx.strokeStyle = '#c3ffee';
    ctx.globalAlpha = light * (.16 + .06 * Math.sin(phase));
    ctx.lineWidth = height * .062;
    waterStroke(ctx, x, y, span, bend);
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = light * .4;
    waterStroke(ctx, x, y - 1, span, bend);
    const glint = (.5 + .5 * Math.sin(phase * 2.3 + i)) ** 2;
    const hy = height * (.29 + scatter(i + 4400) * .31) + Math.cos(phase) * 1.4;
    const hx = i * unit + 12 + Math.sin(phase * .9) * unit * .22;
    softPatch(ctx, hx, hy, unit * .48, height * .07, '#b3fffc', glint * light * .44);
    ctx.strokeStyle = '#edfffa';
    ctx.globalAlpha = light * (.18 + glint * .78);
    ctx.lineWidth = .8 + glint * 1.15;
    waterStroke(ctx, hx - span * .14, hy, span * .3, 1.8);
    waterStroke(ctx, hx + span * .2, hy + 1.4, 3.6, .7);
  }
  ctx.restore();
}

function drawFish(ctx, width, height, time, night, view) {
  for (const [index, color] of FISH_COLORS.entries()) {
    const phase = time * (.18 + index * .014) + index * 2.4;
    const x = width * (.5 + .445 * Math.sin(phase));
    if (x + 18 < view.left || x - 18 > view.right) continue;
    const y = height * (.51 + (index % 3) * .069) + Math.sin(phase * 1.7) * height * .047;
    const stroke = Math.sin(time * (6 + index * .14) + index);
    const size = (.78 + index % 3 * .18) * Math.min(1.2, Math.max(.78, width / 545));
    ctx.save();
    const refraction = Math.sin(x * .047 + y * .19 - time * 2.1);
    ctx.translate(x + refraction * 1.7, y + Math.cos(refraction * 2) * .7);
    ctx.rotate(Math.cos(phase * 1.7) * .11);
    ctx.scale((Math.cos(phase) < 0 ? -1 : 1) * size * (1 + refraction * .07), size);
    ctx.globalAlpha = (.69 - night * .16) * (.58 + .42 * Math.abs(Math.cos(phase)));
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.quadraticCurveTo(-.2, -5.2, 5.8, -2.8);
    ctx.quadraticCurveTo(11, -.6, 6.5, 2);
    ctx.quadraticCurveTo(.5, 5, -6, 0);
    ctx.lineTo(-11, -3.1 + stroke * 1.8);
    ctx.quadraticCurveTo(-10, .15, -11.5, 3.2 + stroke * 1.7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f5ead1aa';
    ctx.lineWidth = .75;
    waterStroke(ctx, -3, -.6, 8, 1);
    ctx.fillStyle = '#294d54';
    ctx.fillRect(5.1, -1.3, 1.1, 1.1);
    ctx.restore();
  }
}

function drawSkiff(ctx) {
  ctx.fillStyle = '#76543d';
  ctx.strokeStyle = '#463b36';
  ctx.lineWidth = .85;
  ctx.beginPath();
  ctx.moveTo(-22, -3);
  ctx.quadraticCurveTo(-3, 1, 22, -6);
  ctx.quadraticCurveTo(16, 5, 3, 5.5);
  ctx.quadraticCurveTo(-15, 6, -22, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#ddad70';
  ctx.lineWidth = 1.65;
  waterStroke(ctx, -18, -.9, 36, -1.8);
  ctx.fillStyle = '#544234';
  ctx.fillRect(-5, -3.5, 12, 2.4);
  ctx.strokeStyle = '#5f4a39';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-11, -9);
  ctx.lineTo(11, 8.5);
  ctx.stroke();
}

function drawPaperBoat(ctx, time) {
  const pulse = .89 + Math.sin(time * 2.7) * .11;
  const light = ctx.createRadialGradient(0, -4, 1, 0, -4, 18);
  light.addColorStop(0, `rgba(255,194,95,${.52 * pulse})`);
  light.addColorStop(1, 'rgba(255,156,59,0)');
  ctx.fillStyle = light;
  ctx.fillRect(-19, -23, 38, 38);
  ctx.fillStyle = '#fff3ba';
  ctx.beginPath();
  ctx.moveTo(-7, -.5);
  ctx.lineTo(-.5, -13);
  ctx.lineTo(10, -.9);
  ctx.fill();
  ctx.fillStyle = '#f9bd69';
  ctx.beginPath();
  ctx.moveTo(-15, -4.7);
  ctx.lineTo(1, -.4);
  ctx.lineTo(15, -6);
  ctx.lineTo(8, 3.3);
  ctx.lineTo(-5, 3.7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#fff0b9';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-15, -4.7);
  ctx.lineTo(1, -.4);
  ctx.lineTo(15, -6);
  ctx.stroke();
}

function drawBoats(ctx, width, height, time, nighttime, view) {
  const boats = nighttime ? PAPER_BOATS : WOODEN_BOATS;
  for (const [start, depth, scale, speed] of boats) {
    const x = (start * width + 48 + time * speed) % (width + 96) - 48;
    if (x + 36 < view.left || x - 36 > view.right) continue;
    const phase = time * 1.45 + start * 17;
    const y = height * depth + Math.sin(phase) * 1.15;
    const size = scale * Math.min(1.12, height / 55, Math.max(.76, width / 520));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    softPatch(ctx, -15, 5, 24, 3.3, '#e3f8eb', .3);
    softPatch(ctx, 0, 9, 13, 7, nighttime ? '#ffc069' : '#49696b',
      nighttime ? .26 + Math.sin(phase * 1.3) * .09 : .18);
    ctx.rotate(Math.sin(phase) * .047);
    if (nighttime) drawPaperBoat(ctx, time + start * 9);
    else drawSkiff(ctx);
    ctx.restore();
  }
}

export function createRiver(canvas, scene, sky, bank, sceneView) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const water = new Path2D(bank.getAttribute('d'));
  const riverSize = bank.ownerSVGElement.viewBox.baseVal;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let frameId = 0;
  const frames = createFrameClock(30);
  let time = 0;
  let gustAt = -Infinity;
  let rain;
  let fireworkLights = [];

  const hasWater = () => width && height && scene.dataset.season !== 'winter';

  function draw(dt = 0) {
    // 减弱动态时只画静帧，左右滑动仍要能看到整条河和草地。
    const view = motion.matches ? { left: 0, right: Infinity } : sceneView;
    if (!hasWater()) {
      // 冬季调试也能预览雨景，冰面不产生水波。
      rain?.draw(dt, view);
      return;
    }
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    // 与底色使用同一个岸线，船影和鱼游到两端时自然被水道遮住。
    const xScale = width / riverSize.width;
    const yScale = height / riverSize.height;
    ctx.scale(xScale, yScale);
    ctx.clip(water);
    ctx.scale(1 / xScale, 1 / yScale);
    const weather = scene.dataset.weather;
    const sunlight = CLOUD_LIGHT[weather] ?? 1;
    drawRiverbed(ctx, width, height, time, sky.night, view);
    drawFish(ctx, width, height, time, sky.night, view);
    drawCurrents(ctx, width, height, time, sky.night, view);
    // 云雾遮挡日月时只留漫反光。波纹沿用岸线裁切，船和睡莲仍在水花前面。
    drawShimmer(ctx, width, height, time, sky.night, view, sunlight);
    if (sunlight === 1) {
      drawLightPath(ctx, width, height, time, sky.sunlight, view, weather);
      drawLightPath(ctx, width, height, time, sky.moonlight, view, weather);
    }
    for (const light of fireworkLights) drawLightPath(ctx, width, height, time, light, view, weather);
    if (weather === 'breeze') drawGust(ctx, width, height, time - gustAt, sky.night, view);
    rain?.draw(dt, view, ctx);
    drawBoats(ctx, width, height, time, sky.period === 'night', view);
    ctx.restore();
  }

  function frame(now) {
    frameId = requestAnimationFrame(frame);
    const elapsed = frames.tick(now);
    if (elapsed === null) return;
    const dt = Math.min(elapsed, .1);
    time += dt;
    draw(dt);
  }

  function refresh() {
    cancelAnimationFrame(frameId);
    frameId = 0;
    frames.reset();
    if (!hasWater() || scene.dataset.weather !== 'breeze' || motion.matches) gustAt = -Infinity;
    if (isPaused() || (!rain && !hasWater())) return;
    rain?.resize();
    draw();
    if (!motion.matches) frameId = requestAnimationFrame(frame);
  }

  function resize() {
    ({ width, height } = canvas.getBoundingClientRect());
    if (width && height) {
      // 提高细小闪光的清晰度，同时限制总画布像素，避免宽屏的填充压力过大。
      const ratio = Math.min(3, window.devicePixelRatio || 1, Math.sqrt(1000000 / (width * height)));
      const pixelWidth = Math.ceil(width * ratio);
      const pixelHeight = Math.ceil(height * ratio);
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    }
    refresh();
  }

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  sizes.observe(scene);
  new MutationObserver(refresh).observe(scene, { attributes: true, attributeFilter: ['data-season', 'data-weather'] });
  document.addEventListener('visibilitychange', refresh);
  document.addEventListener('garden:pause', refresh);
  motion.addEventListener('change', refresh);
  sky.onChange = () => {
    if (motion.matches && width && height && !isPaused()) draw();
  };
  resize();
  return {
    resize,
    gust() { if (hasWater()) gustAt = time; },
    setFireworkLights(lights) { fireworkLights = lights; },
    setRain(effect) {
      rain = effect;
      refresh();
    },
  };
}
