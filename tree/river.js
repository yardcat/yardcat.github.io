import { createFrameClock, isPaused } from './scene-motion.js?v=1.0.0';

const TAU = Math.PI * 2;
const FISH_COLORS = ['#d58153', '#547d72', '#dcb076', '#487986', '#cf785e', '#668d8b', '#e1ac72'];
const WOODEN_BOATS = [[.17, .48, 1, 5.3], [.75, .36, .72, 4.2]];
const PAPER_BOATS = [[.19, .50, 1, 6.8], [.59, .34, .72, 4.8], [.82, .58, .88, 6.1]];
const fract = value => value - Math.floor(value);
const scatter = index => fract(Math.sin(index * 127.1 + 311.7) * 43758.5453);
const BED_COLORS = ['#668c83', '#94b5a1', '#cec8a5', '#7ba6a3'];

const riverbed = Array.from({ length: 68 }, (_, i) => ({
  x: scatter(i + 100),
  depth: i % 4 === 0 ? .19 + scatter(i + 200) * .12 : .57 + scatter(i + 200) * .27,
  size: 1.6 + scatter(i + 300) * 4.6,
  color: BED_COLORS[i % BED_COLORS.length],
  phase: scatter(i + 400) * TAU,
}));

const streams = Array.from({ length: 70 }, (_, index) => {
  const depth = .18 + (index * 37 % 71) / 100;
  const length = 9 + index * 17 % 41;
  const gleam = index % 4 !== 0;
  return {
    phase: (index * .618034) % 1,
    depth,
    gleam,
    bend: .6 + index * 11 % 16 / 8,
    span: length * (.55 + depth * .65) * (gleam ? 1 : 1.9),
    speed: 9 + 13 * (1 - depth) + 5 * Math.sin(depth * 9),
  };
});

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

// 光经过起伏水面聚焦到河床，形成随水流缓慢弯折的焦散纹。
function drawCaustics(ctx, width, height, time, sky, view) {
  const step = Math.max(30, Math.min(66, height * .58));
  const rows = [.24, .40, .58, .77, .89];
  const first = Math.max(-1, Math.floor(view.left / step) - 1);
  const last = Math.min(Math.ceil(width / step) + 1, Math.ceil(view.right / step) + 1);
  const energy = (1 - sky.night) * (.42 + (sky.sunlight?.strength ?? 0) * .58);
  if (energy < .02) return;
  const node = (column, row) => {
    const phase = column * 1.83 + row * 2.72;
    const depth = rows[row];
    return [column * step + (row % 2) * step * .38 + Math.sin(phase + time * .92) * step * .23,
      height * depth + Math.cos(phase * 1.28 - time * 1.16) * height * .044];
  };
  ctx.save();
  ctx.beginPath();
  for (let row = 0; row < rows.length - 1; row += 1) {
    for (let column = first; column <= last; column += 1) {
      const [x, y] = node(column, row);
      const [nextX, nextY] = node(column + 1, row);
      const [downX, downY] = node(column + (row % 2), row + 1);
      const bend = Math.sin(column + row * 2 + time * 1.23) * height * .028;
      if (scatter(column * 13 + row * 53) > .23) {
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo((x + nextX) * .5, (y + nextY) * .5 + bend, nextX, nextY);
      }
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo((x + downX) * .5 + bend * 2, (y + downY) * .5, downX, downY);
    }
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = `rgba(166,255,221,${energy * .12})`;
  ctx.stroke();
  ctx.lineWidth = .75;
  ctx.strokeStyle = `rgba(226,255,224,${energy * .32})`;
  ctx.stroke();
  ctx.restore();
}

// 镜面光斑集中在光源投影附近，远处窄、近处宽，亮线被波峰打散而非整块发白。
function drawLightPath(ctx, width, height, time, light, view) {
  if (!light || light.strength < .025) return;
  const center = Math.max(0, Math.min(width, light.x * width));
  const reach = Math.max(32, height * .58 + width * .022);
  if (center + reach * 1.8 < view.left || center - reach * 1.8 > view.right) return;
  ctx.save();
  ctx.translate(center, height * .52);
  ctx.scale(reach * 1.38, height * .48);
  const sheen = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  sheen.addColorStop(0, light.color);
  sheen.addColorStop(1, `${light.color}00`);
  ctx.globalAlpha = light.strength * .18;
  ctx.fillStyle = sheen;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();

  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 30; i += 1) {
    const depth = .15 + (i + scatter(i + 20)) / 30 * .71;
    const spread = reach * (.18 + depth * .96);
    const y = height * depth;
    for (let j = 0; j < 3; j += 1) {
      const seed = i * 3 + j + 700;
      const phase = scatter(seed) * TAU;
      const offset = (scatter(seed + 100) * 2 - 1) * spread;
      const flicker = (.5 + .5 * Math.sin(time * (1.9 + depth * 1.9) + phase)) ** 2;
      const x = center + offset + Math.sin(time * .94 + phase) * spread * .16;
      const length = (2.5 + depth * 14) * (.35 + .65 * scatter(seed + 200)) * (.6 + flicker * .6);
      if (x + length < view.left || x - length > view.right) continue;
      const focus = 1 - Math.min(1, Math.abs(offset) / spread) * .65;
      ctx.globalAlpha = light.strength * focus * (.16 + flicker * .78);
      ctx.strokeStyle = j === 0 ? '#fffef4' : light.color;
      ctx.lineWidth = .65 + depth * (1.1 + flicker * .65);
      waterStroke(ctx, x - length / 2, y + Math.sin(phase + time) * 1.25, length, .4 + depth * .85);
    }
  }
  ctx.restore();
}

function drawCurrents(ctx, width, height, time, night, summer, view) {
  ctx.lineCap = 'round';
  for (const stream of streams) {
    const { phase, depth, span, speed, bend, gleam } = stream;
    const x = (phase * (width + span) + time * speed) % (width + span) - span;
    if (x + span < view.left || x > view.right) continue;
    const wave = time * (1.5 + depth) + phase * TAU;
    const y = height * depth + Math.sin(wave + x * .022) * (1.15 + depth);
    const glint = .42 + .58 * Math.sin(wave) ** 2;
    const crest = bend * Math.cos(wave + .4);
    if (gleam) {
      ctx.lineWidth = .45 + depth * .85;
      ctx.strokeStyle = `rgba(231,255,247,${glint * (summer ? .51 : .44) * (1 - night * .42)})`;
      waterStroke(ctx, x, y, span, crest);
    } else {
      const thickness = (.75 + depth * 2.2) * glint;
      ctx.fillStyle = `rgba(34,85,98,${glint * (.11 + night * .09)})`;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + span * .48, y + crest, x + span, y - crest * .4);
      ctx.quadraticCurveTo(x + span * .57, y + crest + thickness, x, y);
      ctx.fill();
    }
  }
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
    const size = scale * Math.min(1.2, Math.max(.81, width / 480));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.strokeStyle = nighttime ? '#efb96a70' : '#e1f2e075';
    ctx.lineWidth = 1.1;
    waterStroke(ctx, -29, 4.5, 40, Math.sin(phase + .8) * 1.5);
    for (let i = 0; i < 4; i += 1) {
      const flicker = .58 + Math.sin(phase * 1.3 + i) * .32;
      const spread = 19 - i * 3.1;
      ctx.strokeStyle = nighttime ? `rgba(255,188,92,${flicker * (.65 - i * .12)})` : `rgba(93,72,49,${.20 - i * .035})`;
      waterStroke(ctx, Math.sin(phase + i) * 2.6 - spread / 2, 6 + i * 2.9, spread, 1);
    }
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

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    // 与底色使用同一个岸线，船影和鱼游到两端时自然被水道遮住。
    const xScale = width / riverSize.width;
    const yScale = height / riverSize.height;
    ctx.scale(xScale, yScale);
    ctx.clip(water);
    ctx.scale(1 / xScale, 1 / yScale);
    const winter = scene.dataset.season === 'winter';
    // 减弱动态时只画静帧，左右滑动仍要能看到整条河。
    const view = motion.matches ? { left: 0, right: width } : sceneView;
    // 先画水下折射，再画水面波纹和镜面反光，最后才是浮在水面的小船。
    if (!winter) {
      drawRiverbed(ctx, width, height, time, sky.night, view);
      drawCaustics(ctx, width, height, time, sky, view);
      drawFish(ctx, width, height, time, sky.night, view);
      drawCurrents(ctx, width, height, time, sky.night, scene.dataset.season === 'summer', view);
      drawLightPath(ctx, width, height, time, sky.sunlight, view);
      drawLightPath(ctx, width, height, time, sky.moonlight, view);
    }
    drawBoats(ctx, width, height, time, sky.period === 'night', view);
    ctx.restore();
  }

  function frame(now) {
    frameId = requestAnimationFrame(frame);
    const elapsed = frames.tick(now);
    if (elapsed === null) return;
    time += Math.min(elapsed, .1);
    draw();
  }

  function refresh() {
    cancelAnimationFrame(frameId);
    frameId = 0;
    frames.reset();
    if (!width || !height || isPaused()) return;
    draw();
    if (!motion.matches) frameId = requestAnimationFrame(frame);
  }

  function resize() {
    ({ width, height } = canvas.getBoundingClientRect());
    if (width && height) {
      // 提高细小闪光的清晰度，同时限制总画布像素，避免宽屏的填充压力过大。
      const ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(850000 / (width * height)));
      canvas.width = Math.ceil(width * ratio);
      canvas.height = Math.ceil(height * ratio);
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    }
    refresh();
  }

  new ResizeObserver(resize).observe(canvas);
  new MutationObserver(refresh).observe(scene, { attributes: true, attributeFilter: ['data-season'] });
  document.addEventListener('visibilitychange', refresh);
  document.addEventListener('garden:pause', refresh);
  motion.addEventListener('change', refresh);
  sky.onChange = () => {
    if (motion.matches && width && height && !isPaused()) draw();
  };
  resize();
}
