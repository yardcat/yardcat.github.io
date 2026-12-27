// 鱼缸和河湾共用水下折射、聚光纹和水面反光。只在打开垂钓弹窗时加载。
const TAU = Math.PI * 2;
const scatter = i => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const LIGHT = {
  morning: { x: .27, y: 41, sky: ['#87cfe8', '#fff3ce'], sun: '#ffedac', water: ['#e4ffeb', '#75e6d9', '#158da1', '#64c8bd'] },
  noon: { x: .73, y: 29, sky: ['#63c9f3', '#e5fcff'], sun: '#fffaaf', water: ['#cdfff3', '#51e0d7', '#087fa0', '#40c4bb'] },
  dusk: { x: .78, y: 52, sky: ['#8b83bc', '#ffc39b'], sun: '#ffb56b', water: ['#ffdda6', '#85c7c8', '#35688d', '#597e98'] },
  night: { x: .72, y: 30, sky: ['#121f48', '#526da2'], sun: '#b2e3ff', water: ['#79c5dd', '#2679a0', '#10335f', '#16627b'] },
};

function gradient(ctx, x, y, endX, endY, colors) {
  const g = ctx.createLinearGradient(x, y, endX, endY);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function oval(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function glow(ctx, x, y, rx, ry, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.globalAlpha *= alpha;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

// 两个波峰交界处聚光，弯曲网格打散直线。只生成一次透明纹理，动画时随水底一同折射。
let caustics;
function makeCaustics() {
  const tile = document.createElement('canvas');
  tile.width = 512;
  tile.height = 256;
  const ctx = tile.getContext('2d');
  const pixels = ctx.createImageData(tile.width, tile.height);
  const points = Array.from({ length: 16 * 12 }, (_, i) => [
    i % 16 + .1 + .8 * scatter(i), Math.floor(i / 16) + .1 + .8 * scatter(i + 200),
  ]);
  for (let y = 0; y < tile.height; y++) {
    for (let x = 0; x < tile.width; x++) {
      const u = 2 + x / 48 + .22 * Math.sin(y / 19 + x / 52) + .065 * Math.sin((x - y) / 9);
      const v = 2 + y / 38 + .19 * Math.cos(x / 16 - y / 48) + .09 * Math.sin((x + y) / 11);
      const cell = Math.floor(v) * 16 + Math.floor(u);
      let nearest = Infinity;
      let second = Infinity;
      for (let row = cell - 16; row <= cell + 16; row += 16) {
        for (let i = row - 1; i <= row + 1; i++) {
          const point = points[i];
          const d = (point[0] - u) ** 2 + (point[1] - v) ** 2;
          if (d < nearest) {
            second = nearest;
            nearest = d;
          } else if (d < second) second = d;
        }
      }
      const edge = (Math.sqrt(second) - Math.sqrt(nearest)) ** 2;
      const index = (y * tile.width + x) * 4;
      pixels.data[index] = 218;
      pixels.data[index + 1] = 255;
      pixels.data[index + 2] = 236;
      pixels.data[index + 3] = (155 / (1 + 1800 * edge) + 100 / (1 + 80 * edge))
        * Math.min(1, y / 90) * (.74 + .26 * Math.sin(u * 3 + v * 4));
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return tile;
}

function drawBank(ctx, w, top, light) {
  const { sky, sun, x, y, night, winter, strength, season } = light;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, top);
  ctx.clip();
  ctx.fillStyle = gradient(ctx, 0, 0, 0, top, sky);
  ctx.fillRect(0, 0, w, top);
  if (night) {
    for (let i = 0; i < 44; i++) oval(ctx, scatter(i) * w, scatter(i + 76) * 62, .7, .7, '#e2fdffb8');
  } else {
    for (let i = 0; i < 12; i++) {
      glow(ctx, w * scatter(i), 8 + scatter(i + 50) * 53, 25 + scatter(i + 20) * 65, 5, '#ffffff', .42);
    }
  }
  glow(ctx, x, y, 105, 88, sun, strength * .75);
  glow(ctx, x, y, 38, 38, '#ffffec', strength);
  ctx.globalAlpha = Math.min(1, strength * 1.8);
  oval(ctx, x, y, 12, 12, night ? '#e6f8ff' : '#fffef1');
  ctx.globalAlpha = 1;

  // 远山留出透光的河谷，近岸的树影会映在两侧水面。
  const hills = night ? ['#405683', '#2e466d', '#193653'] : winter ? ['#e2f4fd', '#aed5e2', '#6d99ad']
    : light.period === 'dusk' ? ['#cba5a4', '#9988a2', '#595f81'] : ['#a5dad5', '#80c2c2', '#468d8a'];
  for (let band = 0; band < 3; band++) {
    ctx.fillStyle = hills[band];
    ctx.beginPath();
    ctx.moveTo(0, top);
    for (let px = 0; px <= w; px += 4) {
      const slope = 13 + Math.sin(px / 39 + band * 2) * 7 + Math.cos(px / 14 + band) * 2.4;
      const distance = .35 + Math.abs(px - x) / w;
      ctx.lineTo(px, top - (slope + 22 - band * 10) * distance);
    }
    ctx.lineTo(w, top);
    ctx.fill();
  }
  const leaves = night ? ['#132d4a', '#214b5b'] : winter ? ['#61939f', '#e5faff']
    : season === 'autumn' ? ['#96654a', '#f3b64e'] : ['#267c70', '#91c860'];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 36; i++) {
      const d = scatter(i + side * 12);
      const tx = side < 0 ? d * 146 : w - d * 83;
      const size = 3 + (1 - d) * (6 + 10 * scatter(i + 52));
      oval(ctx, tx, top - size * .75, size, size * 1.28, leaves[0]);
      oval(ctx, tx + side * -1.4, top - size * 1.53, size * .73, size * .57, leaves[1]);
    }
  }
  glow(ctx, x, top - 4, 177, 48, sun, .52 * strength);
  ctx.fillStyle = night ? '#84c9df88' : '#e6fff1ce';
  ctx.fillRect(0, top - 1, w, 1);
  ctx.restore();
}

function drawBed(ctx, w, h, tank, light) {
  const { x, night, sun, strength, winter } = light;
  if (tank) {
    ctx.fillStyle = gradient(ctx, 0, h - 48, 0, h, night ? ['#447785', '#18394f'] : ['#fff1be', '#80c7af']);
    ctx.fill(new Path2D('M0 223 Q80 244 180 232 T360 231 Q430 241 480 211 V270 H0Z'));
  }
  // 石头上沿吃光、下沿留投影，透过水面仍然能看清浅滩的深浅。
  for (let i = 0; i < (tank ? 118 : 60); i++) {
    const px = scatter(i + 30) * w;
    const edge = Math.abs(2 * px / w - 1);
    const py = h + 4 - scatter(i + 340) * (tank ? 32 : 12 + edge * 54);
    const size = 1.4 + scatter(i + 140) ** 3 * (4 + edge * 12);
    ctx.globalAlpha = tank ? .88 : .33;
    oval(ctx, px + 2, py + 2, size * 1.26, size * .55, '#154d62a6');
    const color = night ? '#67889b' : ['#a5d2bb', '#e0cea0', '#73a9a1', '#afdcd7'][i % 4];
    oval(ctx, px, py, size, size * .62, gradient(ctx, px, py - size * .7, px, py + size * .6, [color, '#286275']));
    oval(ctx, px - 1, py - size * .35, size * .46, size * .09, '#faffda8c');
  }
  ctx.globalAlpha = 1;
  glow(ctx, x + (w / 2 - x) * .66, h - 15, 180, tank ? 70 : 120, sun, strength * .31);
  if (winter && !tank) {
    ctx.fillStyle = gradient(ctx, 0, h - 96, 0, h, ['#d1eeff00', '#d1eeff74']);
    ctx.fillRect(0, h - 96, w, 96);
  }
}

function drawPlants(ctx, t, night) {
  for (const [x, y, size] of [[22, 243, 96], [68, 250, 48], [368, 245, 42], [445, 240, 119], [475, 256, 68]]) {
    const leaf = gradient(ctx, x, y, x, y - size, night
      ? ['#0d394b', '#23746f', '#63bca5'] : ['#076067', '#1aad86', '#c8f697']);
    for (let i = -3; i <= 3; i++) {
      const dx = size * i * .13;
      const height = size * (.63 + .35 * Math.cos(i * 1.8 + x));
      const wave = 7 * Math.sin(t * 1.25 + x + i * .6);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + dx - 15, y - height * .36, x + dx + 4, y - height * .7, x + dx + wave, y - height);
      ctx.bezierCurveTo(x + dx + 17, y - height * .59, x + dx - 2, y - height * .32, x + 3, y);
      ctx.fillStyle = leaf;
      ctx.fill();
      ctx.strokeStyle = '#8be4bd5c';
      ctx.lineWidth = .8;
      ctx.stroke();
    }
  }
}

function drawCaustics(ctx, w, h, top, t, tank, strength) {
  caustics ??= makeCaustics();
  const depth = h - top;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = (.39 + .055 * Math.sin(t * .9)) * strength;
  const reach = depth * (tank ? .46 : .88);
  ctx.drawImage(caustics, -30 + 19 * Math.sin(t * .42), h - reach, w + 60, reach + 10 + 6 * Math.sin(t * .72));
  ctx.globalAlpha = .21 * strength;
  ctx.translate(0, tank ? top + 88 : h);
  ctx.scale(1, -1);
  ctx.drawImage(caustics, -56 + 31 * Math.cos(t * .36), 0, w + 106, tank ? 94 : depth);
  ctx.restore();
}

// 光柱横向由亮到暗，离入射点越远越分散。水面折出的亮纹比光柱移动得快。
function drawRays(ctx, w, h, top, light, t) {
  const { x, sun, strength } = light;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  glow(ctx, x, top + 4, w * .47, (h - top) * .87, sun, strength * .48);
  for (let i = 0; i < 9; i++) {
    const offset = (i - 4) * 22 + 6 * Math.sin(t * .6 + i);
    const angle = (w / 2 - x) / w * 1.9 + offset * .002;
    const width = 5 + scatter(i + 2) * 31;
    ctx.save();
    ctx.transform(1, 0, angle, 1, x + offset, top);
    ctx.globalAlpha = strength * (.1 + .14 * scatter(50 + i) + .05 * Math.sin(t + i));
    ctx.fillStyle = gradient(ctx, -width, 0, width, 0, [sun + '00', sun, sun + '00']);
    ctx.fillRect(-width, 0, width * 2, h - top);
    ctx.restore();
  }
  ctx.restore();
}

// 波峰向光的一侧有细亮边，背光的一侧压暗，近处波纹更宽。
function drawWaves(ctx, w, top, depth, light, t) {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const z = (i + .5) / 18;
    const phase = i * 2.3 + t * .83;
    const span = 31 + 78 * z;
    const x = scatter(i + 101) * (w + span) - span + 14 * Math.sin(phase);
    const y = top + depth * z + 2.4 * Math.cos(phase);
    const rise = (3 + 8 * z) * Math.sin(phase * .84);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + span * .3, y - rise, x + span * .67, y + rise, x + span, y);
    ctx.strokeStyle = gradient(ctx, x, y, x + span, y, ['#004e7700', '#004e774a', '#004e7700']);
    ctx.lineWidth = 2 + z * 5;
    ctx.stroke();
    ctx.strokeStyle = gradient(ctx, x, y, x + span, y, ['#deffff00', '#e3fffa', '#bffff800']);
    ctx.globalAlpha = (.45 + .25 * Math.cos(phase)) * light.strength;
    ctx.lineWidth = .9 + z * 1.7;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawGlints(ctx, w, top, depth, light, t) {
  const { sun, x, strength } = light;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const count = depth < 30 ? 32 : 82;
  for (let i = 0; i < count; i++) {
    const phase = scatter(i + 208) * TAU;
    const z = scatter(i + 501);
    const nearSun = i < count * .6;
    const px = (nearSun ? x + (scatter(i) - .5) * (33 + z * 112) : w * scatter(i)) + Math.sin(phase + t) * 5;
    const py = top + depth * (.035 + z * .92) + Math.sin(t * 1.3 + i) * 1.3;
    const flash = (.5 + .5 * Math.cos(phase + t * (1.3 + z))) ** 3;
    const length = (2 + 10 * scatter(i + 131)) * (.5 + flash);
    ctx.globalAlpha = strength * (.24 + flash * .76) * (nearSun ? 1 : .64);
    oval(ctx, px, py, length, .35 + flash * .86, nearSun ? sun : '#c6fffd');
    if (flash > .68 && nearSun) {
      glow(ctx, px, py, 11, 8, sun, .62);
      oval(ctx, px, py, .72, 1 + 16 * (flash - .68), '#ffffed');
    }
  }
  ctx.restore();
}

function drawGlass(ctx, w, h, light, t) {
  ctx.save();
  const side = gradient(ctx, 0, 0, 16, 0, ['#145575a1', '#d6fffaba', '#79fbff47', '#00426236', '#20778500']);
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = side;
    ctx.fillRect(0, 0, 16, h);
    ctx.fillStyle = gradient(ctx, 0, 0, 0, h, ['#ffffff00', '#ffffffba', '#ffffff00', '#ffffff85', '#ffffff00']);
    ctx.fillRect(5, 0, 1.4, h);
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.fillStyle = gradient(ctx, 0, h - 10, 0, h, ['#06476600', '#06476677', '#cefffaab', '#155073bb']);
  ctx.fillRect(0, h - 10, w, 10);
  ctx.fillStyle = gradient(ctx, 0, 0, 0, h * .67, ['#ffffff40', '#ffffff00']);
  ctx.fill(new Path2D('M76 0H117L30 185H0V161ZM128 0H139L52 185H41Z'));
  ctx.strokeStyle = '#e8ffff99';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(3, 3, w - 6, h - 6, 14);
  ctx.stroke();
  glow(ctx, light.x + 7 * Math.sin(t), 20, 85, 21, light.sun, light.strength * .48);
  ctx.restore();
}

function drawTankSurface(ctx, source, w, top, light, t, splash) {
  const wave = new Path2D();
  const age = splash ? t - splash.start : Infinity;
  wave.moveTo(0, 0);
  for (let x = 0; x <= w; x += 4) {
    let y = top + 2.6 * Math.sin(x / 35 + t * 1.28) + 1.2 * Math.cos(x / 17 - t * 1.6);
    if (age >= 0 && age < 1) {
      const distance = Math.abs(x - splash.x) - age * 135;
      y += 4.4 * (1 - age) * Math.cos(distance / 6) * Math.exp(-((distance / 32) ** 2));
    }
    wave.lineTo(x, y);
  }
  wave.lineTo(w, 0);
  ctx.save();
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#00668a33';
  ctx.stroke(wave);
  ctx.clip(wave);
  ctx.fillStyle = gradient(ctx, 0, 0, 0, top + 4, [light.water[2], light.water[0], light.water[1]]);
  ctx.fillRect(0, 0, w, top + 9);
  // 贴着水面的狭长镜像来自本帧缸内的鱼、水草和气泡。
  ctx.save();
  ctx.translate(0, top + 4);
  ctx.scale(1, -1);
  ctx.globalAlpha = .39;
  ctx.drawImage(source, 0, 0, w, top + 7);
  ctx.restore();
  drawGlints(ctx, w, 2, top - 3, light, t);
  ctx.restore();
  ctx.strokeStyle = '#98fff99c';
  ctx.lineWidth = 4.5;
  ctx.stroke(wave);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#f4ffffef';
  ctx.stroke(wave);
}

function drawReflection(ctx, source, w, top, scale, t) {
  ctx.save();
  ctx.translate(0, top * 2);
  ctx.scale(1, -1);
  for (let y = 0; y < top; y += 2) {
    const z = y / top;
    const bend = Math.sin(t * 1.6 + y * .31) * .65 + Math.sin(t * 2.4 - y * 1.51) * .35;
    const margin = 13 * Math.sqrt(z);
    const sy = Math.max(0, top - y - 2 + z * bend * 9);
    ctx.globalAlpha = .64 * (1 - z);
    ctx.drawImage(source, margin * (1 + bend) * scale, sy * scale, (w - margin * 2) * scale, 2 * scale,
      0, top - y - 2, w, 2);
  }
  ctx.restore();
}

function drawWeather(ctx, w, h, top, weather, t) {
  if (weather !== 'snow' && weather !== 'rain' && weather !== 'storm') return;
  const snow = weather === 'snow';
  ctx.save();
  ctx.strokeStyle = '#edfaffab';
  ctx.lineWidth = 1;
  for (let i = 0; i < (weather === 'storm' ? 52 : 27); i++) {
    const x = scatter(i + 51) * w;
    const cycle = (t * (snow ? .18 : 1.5) + scatter(i)) % 1;
    const y = cycle * h;
    if (snow) {
      oval(ctx, x + Math.sin(t + i) * 7, y, 1.4, 1.4, '#ffffffe0');
    } else {
      ctx.beginPath();
      ctx.moveTo(x + (1 - cycle) * 48, y);
      ctx.lineTo(x + (1 - cycle) * 48 - 3, y + 12);
      ctx.stroke();
      ctx.globalAlpha = 1 - cycle;
      ctx.beginPath();
      ctx.ellipse(x, top + scatter(i + 82) * (h - top), 2 + cycle * 13, 1 + cycle * 3, 0, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

export function createFishingWater(canvas, pane, sky, seasons) {
  const tank = pane === 'tank';
  const w = tank ? 480 : 460;
  const h = tank ? 270 : 240;
  const top = tank ? 20 : 84;
  const scale = Math.min(2, Math.ceil(window.devicePixelRatio || 1));
  function context(node) {
    node.width = w * scale;
    node.height = h * scale;
    const ctx = node.getContext('2d');
    ctx.scale(scale, scale);
    return ctx;
  }
  const ctx = context(canvas);
  const base = context(document.createElement('canvas'));
  const under = context(document.createElement('canvas'));
  let light;
  let splash;

  // 缓存不动的景物和底色，时段、季节或天气切换时才重新绘制。
  function updateLight() {
    const { period } = sky.state;
    const season = seasons.current();
    const weather = seasons.weather();
    if (light?.period === period && light.season === season && light.weather === weather) return;
    const palette = LIGHT[period];
    const night = period === 'night';
    const winter = season === 'winter';
    const strength = ({ storm: .21, rain: .38, fog: .42, snow: .64 }[weather] ?? 1) * (night ? .65 : 1);
    light = { ...palette, period, season, weather, night, winter, strength, x: w * palette.x };
    base.fillStyle = gradient(base, 0, top, 0, h, light.water);
    base.fillRect(0, 0, w, h);
    if (!tank) drawBank(base, w, top, light);
    const shade = gradient(base, 0, 0, w, 0, ['#093e5b75', '#00798100', '#0d557326', '#00798100', '#093e5b82']);
    base.fillStyle = shade;
    base.fillRect(0, tank ? 0 : top, w, h);
    drawBed(base, w, h, tank, light);
    if (weather === 'fog' || weather === 'storm' || weather === 'rain') {
      base.fillStyle = weather === 'fog' ? '#dff6ff47' : '#24476b55';
      base.fillRect(0, 0, w, h);
    }
  }

  function begin(t) {
    updateLight();
    under.drawImage(base.canvas, 0, 0, w, h);
    if (tank) drawPlants(under, t, light.night);
    drawCaustics(under, w, h, top, t, tank, light.strength);
    return under;
  }

  function ripple(x) {
    splash = { x: x * w, start: performance.now() / 1000 };
  }

  function finish(t) {
    // 缸内的光要延伸到波峰上方，投喂使水线下凹或抬高时才不会露出直线接缝。
    const start = tank ? top - 9 : top;
    drawRays(under, w, h, start, light, t);
    ctx.drawImage(base.canvas, 0, 0, w * scale, start * scale, 0, 0, w, start);
    // 折射只扭动水下画面。浮标、鱼竿和收线条最后绘制，位置始终与操作一致。
    for (let y = start; y < h; y += 4) {
      const bend = Math.sin(y * .11 + t * 1.6) + .55 * Math.cos(y * .27 - t * 1.9);
      const height = Math.min(4, h - y);
      ctx.drawImage(under.canvas, (2 + bend) * scale, y * scale, (w - 4) * scale, height * scale, 0, y, w, height);
    }
    if (tank) {
      drawTankSurface(ctx, under.canvas, w, top, light, t, splash);
      drawGlass(ctx, w, h, light, t);
    } else {
      drawReflection(ctx, base.canvas, w, top, scale, t);
      drawWaves(ctx, w, top, h - top, light, t);
      drawGlints(ctx, w, top, h - top, light, t);
      drawWeather(ctx, w, h, top, light.weather, t);
    }
    return ctx;
  }

  return { w, h, begin, finish, ripple };
}
