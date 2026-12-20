// 手机端降低帧率并精简流线，显著降低 GPU 功耗与发热；桌面保持丝滑 30fps。
const COARSE_MOBILE = matchMedia('(max-width: 950px) and (pointer: coarse)');
const FRAME_MS = () => (COARSE_MOBILE.matches ? 1000 / 18 : 1000 / 30);
const WINTER_FRAME_MS = 1000 / 10;
// 场景滚出视口 / 弹窗打开 / 页面隐藏，任一成立就停帧。
const isPaused = () => document.hidden
  || document.documentElement.dataset.scenePaused === '1'
  || document.documentElement.dataset.sceneOffscreen === '1';
const TAU = Math.PI * 2;
const FISH_COLORS = ['#d58153', '#547d72', '#dcb076', '#487986', '#cf785e', '#668d8b', '#e1ac72'];
const WOODEN_BOATS = [[.17, .48, 1, 5.3], [.75, .36, .72, 4.2]];
const PAPER_BOATS = [[.19, .50, 1, 6.8], [.59, .34, .72, 4.8], [.82, .58, .88, 6.1]];

const streams = Array.from({ length: 70 }, (_, index) => ({
  phase: (index * .618034) % 1,
  depth: .18 + (index * 37 % 71) / 100,
  length: 9 + index * 17 % 41,
  bend: .6 + index * 11 % 16 / 8,
  gleam: index % 4 !== 0,
}));

function waterStroke(ctx, x, y, length, bend) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x + length * .26, y - bend, x + length * .7, y + bend * .42, x + length, y - bend * .3);
  ctx.stroke();
}

function drawCurrents(ctx, width, height, time, night, summer) {
  ctx.lineCap = 'round';
  for (const stream of streams) {
    const { phase, depth, length, bend, gleam } = stream;
    // 近岸纹理更宽、更慢。亮片只在波峰转向时闪一下。
    const span = length * (.55 + depth * .65) * (gleam ? 1 : 1.9);
    const speed = 9 + 13 * (1 - depth) + 5 * Math.sin(depth * 9);
    const x = (phase * (width + span) + time * speed) % (width + span) - span;
    const wave = time * (1.5 + depth) + phase * TAU;
    const y = height * depth + Math.sin(wave + x * .022) * (1.15 + depth);
    const glint = .42 + .58 * Math.sin(wave) ** 2;
    const crest = bend * Math.cos(wave + .4);
    if (gleam) {
      ctx.lineWidth = .45 + depth * .85;
      ctx.strokeStyle = `rgba(231,247,239,${glint * (summer ? .40 : .32) * (1 - night * .30)})`;
      waterStroke(ctx, x, y, span, crest);
    } else {
      const thickness = (1 + depth * 4.5) * glint;
      ctx.fillStyle = `rgba(34,71,93,${glint * (.14 + night * .06)})`;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + span * .48, y + crest, x + span, y - crest * .4);
      ctx.quadraticCurveTo(x + span * .57, y + crest + thickness, x, y);
      ctx.fill();
    }
  }
}

function drawFish(ctx, width, height, time, night) {
  for (const [index, color] of FISH_COLORS.entries()) {
    const phase = time * (.18 + index * .014) + index * 2.4;
    const x = width * (.5 + .445 * Math.sin(phase));
    const y = height * (.51 + (index % 3) * .069) + Math.sin(phase * 1.7) * height * .047;
    const stroke = Math.sin(time * (6 + index * .14) + index);
    const size = (.78 + index % 3 * .18) * Math.min(1.2, Math.max(.78, width / 545));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.cos(phase * 1.7) * .11);
    ctx.scale((Math.cos(phase) < 0 ? -1 : 1) * size, size);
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

function drawBoats(ctx, width, height, time, nighttime) {
  const boats = nighttime ? PAPER_BOATS : WOODEN_BOATS;
  for (const [start, depth, scale, speed] of boats) {
    const x = (start * width + 48 + time * speed) % (width + 96) - 48;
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

export function createRiver(canvas, scene, sky, bank) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const water = new Path2D(bank.getAttribute('d'));
  const riverSize = bank.ownerSVGElement.viewBox.baseVal;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let frameId = 0;
  let lastFrame = 0;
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
    // 冬天河面结冰时不再全量绘制 7 条鱼和 70 条急流，省下无效绘制开销。
    if (!winter) {
      drawFish(ctx, width, height, time, sky.night);
      drawCurrents(ctx, width, height, time, sky.night, scene.dataset.season === 'summer');
    }
    drawBoats(ctx, width, height, time, sky.period === 'night');
    ctx.restore();
  }

  function frame(now) {
    frameId = requestAnimationFrame(frame);
    const elapsed = now - lastFrame;
    const budget = scene.dataset.season === 'winter' ? WINTER_FRAME_MS : FRAME_MS();
    if (lastFrame && elapsed < budget - 1) return;
    time += lastFrame ? Math.min(elapsed, 100) / 1000 : 0;
    lastFrame = now;
    draw();
  }

  function refresh() {
    cancelAnimationFrame(frameId);
    frameId = 0;
    lastFrame = 0;
    if (!width || !height || isPaused()) return;
    draw();
    if (!motion.matches) frameId = requestAnimationFrame(frame);
  }

  function resize() {
    ({ width, height } = canvas.getBoundingClientRect());
    if (width && height) {
      // 河面是细线条和小船影，1.5x 足够；2x 在手机上等于每帧多填一倍像素。
      const ratio = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.ceil(width * ratio);
      canvas.height = Math.ceil(height * ratio);
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    }
    refresh();
  }

  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', refresh);
  document.addEventListener('garden:pause', refresh);
  motion.addEventListener('change', refresh);
  sky.onChange = () => {
    if (motion.matches && width && height && !isPaused()) draw();
  };
  resize();
}
