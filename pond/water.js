import { SIDE, clamp, createShoal, feedingPoint, projectY, tilt, rise } from './shoal.js?v=2.0.0';


const tau = Math.PI * 2;
const { sin, cos } = Math;
const waterline = x => 811 - Math.abs(627 - x) * tilt;

function ellipse(ctx, x, y, w, h, fill, stroke, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, angle, 0, tau);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function ring(ctx, x, y, width, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 2;
  ellipse(ctx, x, y + 2, width, width * tilt, null, '#1c6957a1');
  ellipse(ctx, x, y, width, width * tilt, null, '#fffbd3');
  ctx.restore();
}

function boatPose(time, launch) {
  const a = clamp((time - launch) / 14, 0, 1) * tau;
  const travel = (1 - cos(a)) / 2;
  return {
    x: 950 - 388 * travel + 10 * sin(time * .41),
    y: 628 + 16 * sin(a) + 14 * travel + 3 * sin(time * 1.53),
    yaw: -.56 + .86 * sin(a) + .055 * sin(time * .65),
    roll: .045 * sin(time * 1.67),
  };
}

function drawBoat(ctx, boat, time) {
  const { x, y, yaw, roll } = boat;
  const c = cos(yaw);
  const s = sin(yaw);
  // 水面、舷板和桨共用同一投影；小船转向时可同时看见船舱和外侧木板。
  function point(u, v, height) {
    return [x + c * u - s * v, y + (u * s + v * c) * tilt - height + roll * v];
  }
  function polygon(points, fill, line = '#915220', width = 1) {
    ctx.beginPath();
    points.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = line;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function line(a, b, color, width) {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  const beam = u => 58 - .0034 * u * u - .07 * u;
  function rail(u, side, h, inset = 0) {
    const lift = .00086 * u * u;
    return point(u * (.89 + .11 * h), side * (beam(u) * (.67 + h * .33) - inset), lift + h * 34 - 7);
  }
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  const angle = Math.atan2(s * tilt, c);
  ellipse(ctx, x - 4, y + 10, 118, 27, '#064f4c55', null, angle);
  for (let i = 0; i < 2; i++) {
    const t = (time * .27 + i / 2) % 1;
    ctx.globalAlpha = (1 - t) * .53;
    ctx.lineWidth = 1.6;
    ellipse(ctx, x, y + 4, 114 + t * 41, 23 + t * 16, null, '#f9ffdb', angle);
  }
  ctx.globalAlpha = 1;
  const stations = Array.from({ length: 21 }, (_, i) => -108 + i * 11.5);
  const sideAt = (sign, h, inset) => stations.map(u => rail(u, sign, h, inset));
  polygon([...sideAt(-1, 0), ...sideAt(1, 0).reverse()], '#a55d28');
  for (const sign of [-1, 1]) {
    ['#98511c', '#b6712f', '#d78a3b', '#efa84b'].forEach((color, j) => {
      polygon([...sideAt(sign, j / 4), ...sideAt(sign, (j + 1) / 4).reverse()], color, '#8d4a1d', 1.1);
    });
    for (const u of [-108, 122]) {
      if (sign === 1 && u * s < 0) continue;
      if (sign === -1 && u * s >= 0) continue;
      polygon([rail(u, -1, 0), rail(u, 1, 0), rail(u, 1, 1), rail(u, -1, 1)], '#c78032');
      line(rail(u, -1, 1), rail(u, 1, 1), '#ffe59a', 4);
    }
    polygon([...sideAt(sign, 1), ...sideAt(sign, 1, 7).reverse()], '#ffda83', '#a66526');
    for (let i = 1; i < stations.length; i++) {
      line(rail(stations[i - 1], sign, 1), rail(stations[i], sign, 1), '#fff1b2', 2.1);
    }
    if (sign === -1) {
      for (const u of [-71, -10, 58]) {
        polygon([rail(u, -1, .89), rail(u + 17, -1, .89), rail(u + 17, 1, .89), rail(u, 1, .89)], '#ffce77');
        line(rail(u, -1, .89), rail(u, 1, .89), '#fff0ac', 2);
      }
    }
  }
  for (const side of [-1, 1]) {
    const oar = (v, d = 0) => point(-17 - v * .74 + d, side * v, 38 - v * .28);
    line(oar(-16), oar(82), '#8c481d', 6);
    line(oar(-16), oar(82), '#ffdb8d', 3.7);
    polygon([oar(73, -3), oar(100, -9), oar(105, 6), oar(74, 4)], '#e8a14a');
    line(oar(74), oar(103), '#ffda87', 2);
  }
  ctx.restore();
}

function drawLight(ctx, time) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(21, 616);
  ctx.lineTo(630, 814);
  ctx.lineTo(1234, 615);
  ctx.lineTo(1230, 934);
  ctx.lineTo(628, 1184);
  ctx.lineTo(24, 935);
  ctx.closePath();
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const x = 180 * i + 46 * sin(time * .22 + i);
    const ray = ctx.createLinearGradient(x - 64, 697, x + 64, 752);
    ray.addColorStop(0, '#fffcc100');
    ray.addColorStop(.5, '#fffcc117');
    ray.addColorStop(1, '#fffcc100');
    ctx.fillStyle = ray;
    ctx.fillRect(x - 370, 600, 600, 590);
  }
  for (let i = 1; i <= 35; i++) {
    const cycle = (time * (.082 + i % 5 * .012) + i * .418) % 1;
    const x = 84 + i * 237 % 1070 + sin(i + cycle * 15) * 9;
    const y = waterline(x) + 322 * (1 - cycle);
    const size = 1.8 + i % 5;
    ctx.lineWidth = 1;
    ctx.globalAlpha = sin(cycle * Math.PI) * .78;
    ellipse(ctx, x, y, size, size, '#e4fff420', '#dcffedaa');
    ellipse(ctx, x - size * .34, y - size * .36, size * .28, size * .26, '#fffadb');
  }
  ctx.restore();

  // 仅让光斑落在水面上，避免闪光穿过栈桥、睡莲或水线。
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const x = 348 + (i * 107) % 739 + 13 * sin(time * .6 + i);
    const y = 575 + (waterline(x) - 609) * ((i * .237) % 1) + 3 * cos(time + i);
    const flare = Math.pow(.5 + .5 * sin(time * (1.1 + i % 4 * .25) + i * 4.2), 7);
    ctx.globalAlpha = .86 * flare;
    ellipse(ctx, x, y, 14 + 7 * sin(time + i), 1.6, '#fff9cf');
    ellipse(ctx, x, y, 1.6, 9 * flare, '#fffef4');
  }
  ctx.restore();
  for (const [x, y] of [[553, 645], [779, 594], [439, 704]]) {
    const phase = (time / 5 + x * .1) % 1;
    ring(ctx, x, y, 8 + 49 * phase, .37 * sin(Math.PI * phase));
  }
}

function drawLeaves(ctx, time, shake) {
  for (let i = 0; i < 12; i++) {
    const t = i < 2 ? ((time / 12 + i * .5) % 1) * 1.7 : (time - shake - .087 * i) / 4;
    if (t < 0 || t > 1) continue;
    const x = 928 + sin(i * 31) * 119 - t * 148 + 47 * sin(i * 8 + t * 9);
    const y = 286 + 340 * t;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(4 * t + i * 2);
    ctx.scale(.8 + .3 * sin(i), .75 + .24 * cos(14 * t + i));
    ctx.globalAlpha = Math.min(1, 8 * t, 6 * (1 - t));
    ctx.fillStyle = i % 2 ? '#ffd338' : '#ffea7e';
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(-4, 2, -14, -6);
    ctx.quadraticCurveTo(-12, -14, -3, -13);
    ctx.lineTo(0, -7);
    ctx.lineTo(2, -13);
    ctx.quadraticCurveTo(13, -13, 14, -6);
    ctx.lineTo(0, 6);
    ctx.fill();
    ctx.fillRect(-.8, 4, 1.6, 11);
    ctx.restore();
  }
}

function drawFood(ctx, meal, time) {
  const t = time - meal.start;
  if (t > 6) return;
  for (let i = 0; i < 3; i++) {
    const wave = (t - i * .26) / 2.36;
    if (wave > 0 && wave < 1) ring(ctx, meal.sx, meal.sy, 10 + 96 * wave, .94 * (1 - wave));
  }
  if (!meal.food) return;
  for (let i = 0; i < 20; i++) {
    const fall = clamp((t - .016 * i) * 2.5, 0, 1);
    const x = meal.sx + cos(i * 8) * (i + 4) * 2.5 * fall;
    const y = meal.sy + sin(i * 8) * (i + 4) * fall - 110 * (1 - fall * fall);
    const bite = t - 2.44 - i * .14;
    if (bite > 0) {
      if (bite < .87) ring(ctx, x, y, bite * 39, .65 * (1 - bite));
      continue;
    }
    ellipse(ctx, x, y + 2, 5, 4, '#643417');
    ellipse(ctx, x, y, 4.5, 4, '#ef9f3d', '#fff0a1');
  }
}

function drawHearts(ctx, pet, time) {
  for (let i = 0; i < 4; i++) {
    const t = (time - pet.start - .18 * i) / 1.7;
    if (t < 0 || t > 1) continue;
    const size = .7 + .5 * sin(Math.PI * t);
    ctx.save();
    ctx.globalAlpha = sin(Math.PI * t);
    ctx.translate(pet.x + 25 * sin(3 * t + i * 2), pet.y - t * 96);
    ctx.scale(size, size);
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.bezierCurveTo(-28, -7, -8, -20, 0, -7);
    ctx.bezierCurveTo(8, -20, 28, -7, 0, 12);
    ctx.fillStyle = '#e97960';
    ctx.fill();
    ctx.strokeStyle = '#ffebd8';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

// 内置浏览器禁用 WebGL 或显卡上下文丢失时，仍沿用同一组轨迹、花色和点击位置。
function drawProfile(ctx, f) {
  const dx = Math.cos(f.heading);
  const dy = Math.sin(f.heading) * tilt + f.pitch * rise;
  const scale = f.length / 100;
  const wag = Math.sin(f.beat) * 7;
  const gold = f.id === 2 || f.id === 7;
  ctx.save();
  ctx.translate(f.sx, f.sy);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.scale(scale * Math.max(.5, Math.hypot(dx, dy)), dx < 0 ? -scale : scale);
  ctx.fillStyle = gold ? '#ffd075bd' : '#ffe8c6ca';
  ctx.strokeStyle = '#fffde1bc';
  ctx.lineWidth = .6;
  ctx.beginPath();
  ctx.moveTo(-27, 0);
  ctx.bezierCurveTo(-38, -3, -39, wag - 19, -60, wag - 16);
  ctx.quadraticCurveTo(-46, wag, -58, wag + 13);
  ctx.bezierCurveTo(-40, wag + 12, -41, 4, -27, 0);
  ctx.moveTo(-12, -7);
  ctx.quadraticCurveTo(-3, -20, 13, -9);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-34, -2);
  ctx.bezierCurveTo(-14, -4, -5, -13, 14, -11);
  ctx.bezierCurveTo(29, -10, 40, -5, 40, 2);
  ctx.bezierCurveTo(39, 12, 9, 15, -8, 9);
  ctx.quadraticCurveTo(-18, 4, -34, 2);
  ctx.fillStyle = gold ? f.type.color : '#fff8eb';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = f.type.color;
  for (const x of [-19, 1, 24]) {
    ctx.beginPath();
    ctx.ellipse(x, -6, 8 + 2 * Math.sin(x + f.id), 10, .6 * Math.cos(x + f.id), 0, 2 * Math.PI);
    ctx.fill();
  }
  const light = ctx.createLinearGradient(0, -12, 0, 12);
  light.addColorStop(0, '#ffcd8777');
  light.addColorStop(.25, '#fffde63b');
  light.addColorStop(.53, '#e3ba7e00');
  light.addColorStop(1, '#296d627f');
  ctx.fillStyle = light;
  ctx.fillRect(-35, -13, 80, 28);
  ctx.restore();
  ctx.fillStyle = '#ffedc6d9';
  ctx.beginPath();
  ctx.moveTo(22, 3);
  ctx.quadraticCurveTo(19, 13, 4, 17 + wag * .4);
  ctx.quadraticCurveTo(6, 5, 22, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#402f21';
  ctx.beginPath();
  ctx.arc(31, -1, 2.2, 0, 2 * Math.PI);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function createWater(scene, canvas, boatButton) {
  const ctx = canvas.getContext('2d');
  const shoal = createShoal();

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let time = 0;
  let launch = -20;
  let shake = -10;
  let meal;
  let pet;
  let settle;
  let lastFrame = 0;
  let frame = 0;
  let paused = false;
  let growth = '';

  function paint(dt) {
    time += dt;
    shoal.swim(time, dt);
    ctx.clearRect(0, 0, SIDE, SIDE);
    // 影子投到池底，随深度改变大小，鱼身由单独的深度缓冲绘制。
    for (const f of shoal.fish) {
      const y = projectY(370, f.z);
      const size = f.length * .42;
      const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      shadow.addColorStop(0, '#22573862');
      shadow.addColorStop(1, '#22573800');
      ctx.save();
      ctx.translate(f.sx + 18, y);
      ctx.rotate(Math.atan2(sin(f.heading) * tilt, cos(f.heading)));
      ctx.scale(size, size * .3);
      ctx.fillStyle = shadow;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    for (const f of shoal.fish) drawProfile(ctx, f);
    drawLight(ctx, time);
    drawLeaves(ctx, time, shake);
    if (pet && time - pet.start < 2.3) drawHearts(ctx, pet, time);
    const boat = boatPose(time, launch);
    drawBoat(ctx, boat, time);
    boatButton.style.left = (boat.x / SIDE * 100) + '%';
    boatButton.style.top = ((boat.y - 16) / SIDE * 100) + '%';
    if (meal) drawFood(ctx, meal, time);
  }

  function loop(now) {
    frame = 0;
    if (document.hidden || paused || reduced.matches) return;
    const elapsed = now - lastFrame;
    if (elapsed >= 32) {
      lastFrame = now;
      paint(Math.min(.08, elapsed / 1000));
    }
    frame = requestAnimationFrame(loop);
  }

  function resume() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (document.hidden) return;
    lastFrame = performance.now();
    paint(0);
    if (!reduced.matches && !paused) frame = requestAnimationFrame(loop);
  }

  // 减少动态效果时保留一次操作后的静帧，并在短暂停留后回到平静的池面。
  function stillFrame(delay) {
    if (!reduced.matches) return;
    clearTimeout(settle);
    paint(delay);
    settle = setTimeout(() => {
      if (reduced.matches) paint(14);
    }, 2200);
  }

  function resize() {
    const scale = Math.min(1.4, scene.clientWidth * (window.devicePixelRatio || 1) / SIDE);
    canvas.width = Math.round(SIDE * scale);
    canvas.height = canvas.width;

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    resume();
  }

  new ResizeObserver(resize).observe(scene);
  document.addEventListener('visibilitychange', resume);
  if (reduced.addEventListener) reduced.addEventListener('change', resume);
  else reduced.addListener(resume);
  return {
    grow(points, feeds) {
      const key = points + '/' + feeds;
      if (key === growth) return;
      growth = key;
      shoal.grow(points, feeds);
      resume();
    },
    pause(value) {
      paused = value;
      resume();
    },
    feed(sx = 635, sy = 688, food = true) {
      const point = feedingPoint(sx, sy);
      meal = { ...point, start: time, food };
      shoal.gather(point, time);
      stillFrame(3);
    },
    pet(who) {
      pet = who === 'cat' ? { x: 210, y: 522, start: time } : { x: 900, y: 431, start: time };
      stillFrame(1);
    },
    launch() {
      if (time - launch >= 14) launch = time;
      stillFrame(7);
    },
    shake() {
      shake = time;
      stillFrame(2.5);
    },
    targetAt(x, y) {
      const hit = shoal.fish.find(f => {
        const w = Math.max(57, f.length * .35);
        return ((x - f.sx) / w) ** 2 + ((y - f.sy) / 45) ** 2 < 1;
      });
      if (hit) return hit.id;
      if (x < 24 || x > 1230 || y > waterline(x) + 316) return null;
      if (y < 510 + Math.abs(x - 627) * .17 || (x < 375 && y < 645)) return null;
      return 'feed';
    },
  };
}
