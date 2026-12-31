import { createFrameClock, isPaused } from './scene-motion.js?v=1.0.0';
import { shashaImage } from './shasha-art.js?v=1.2.0';
import { createTrails, TRAIL_LIFE } from './new-year-trails.js?v=1.0.0';

const TAU = Math.PI * 2;
const DURATION = 84;
const SKY_LIFT = .23;
const SHORE = .365 + SKY_LIFT;
const GOLD = ['#ff9b31', '#ffcf62', '#fff3bb'];
const ROSE = ['#ff2767', '#ff669e', '#ffd0c2'];
const JADE = ['#0bbba6', '#60fadd', '#d0fff2'];
const IRIS = ['#8360ff', '#cd88ff', '#ffdaff'];
const BLUE = ['#397dff', '#58cfff', '#d2faff'];
const SILVER = ['#74abff', '#bceaff', '#fffef6'];
const SUNSET = ['#ff405b', '#ff9840', '#fff1a0'];
const AURORA = ['#6350ff', '#55edda', '#fcceff'];
const COBALT = ['#295bff', '#69adff', '#fff1d0'];
const BLOSSOM = ['#ff3c92', '#be85ff', '#ffe2b0'];
const WISH = { at: 3.95, text: '沙沙,新年好', colors: GOLD };
const YEAR = { at: 4.68, text: '2027', colors: SUNSET };
const PORTRAIT_AT = 4.26;
const SCATTER_AT = 10.25;
const FANS = [
  [1.12, SUNSET], [15.92, BLUE], [25.4, ROSE], [31.05, JADE], [43.35, SILVER],
  [49.18, GOLD], [52.95, ROSE], [58.3, SUNSET], [68.9, AURORA], [74.6, GOLD],
];
const FOUNTAINS = [
  { at: 10.66, kind: 'harbor', colors: GOLD },
  { at: 21.84, kind: 'plumes', colors: SILVER },
  { at: 35.98, kind: 'dome', colors: SUNSET },
  { at: 44.96, kind: 'harbor', colors: SUNSET },
  { at: 59.52, kind: 'plumes', colors: SILVER },
  { at: 65.15, kind: 'harbor', colors: GOLD },
  { at: 70.32, kind: 'dome', colors: BLOSSOM },
  { at: 75.74, kind: 'harbor', colors: GOLD },
];
const rand = (min, max) => min + Math.random() * (max - min);
const clamp = value => Math.max(0, Math.min(1, value));
const ease = t => t * t * (3 - 2 * t);

// 谱子记录开花时刻和相对画幅的位置。只在临近开花时生成粒子，避免开场就备齐整分钟的火星。
function score() {
  const shells = [];
  function shell(at, x, y, size, shape, colors, flank = false) {
    shells.push({ at, x, y, size, shape, colors, flank, life: TRAIL_LIFE[shape] ?? 3.2 });
  }
  function pair(at, x, y, size, shape, left, right, flank = false) {
    shell(at, x, y, size, shape, left, flank);
    shell(at + .18, 1 - x, y, size, shape, right, flank);
  }
  function chase(at, reverse) {
    const colors = [ROSE, SUNSET, GOLD, JADE, BLUE, IRIS, SILVER];
    colors.forEach((palette, i) => {
      const x = .09 + .82 * i / (colors.length - 1);
      shell(at + .19 * i, reverse ? 1 - x : x, .358 - Math.sin(x * Math.PI) * .22,
        .096, 'comet', palette);
    });
  }

  // 开场礼花与金字，两侧的花枝只在这段避开祝福。
  shell(1.18, .5, .282, .266, 'chrysanthemum', GOLD);
  pair(1.98, .193, .323, .184, 'peony', ROSE, JADE);
  pair(2.83, .144, .268, .131, 'saturn', BLUE, IRIS);
  pair(5.24, .112, .3, .144, 'flower', ROSE, IRIS, true);
  pair(7.21, .11, .294, .14, 'glitter', JADE, BLUE, true);
  pair(9.08, .112, .27, .142, 'willow', GOLD, GOLD, true);

  // 三座水上扇花托起一排高低错落的金芯彩菊。
  pair(11.41, .236, .228, .189, 'chrysanthemum', BLOSSOM, SUNSET);
  shell(12.1, .5, .161, .136, 'peony', GOLD);
  pair(12.56, .104, .347, .097, 'crackle', GOLD, SILVER);
  shell(13.67, .5, .265, .25, 'crossette', JADE);
  chase(14.86, false);
  shell(16.48, .5, .284, .26, 'crystal', SILVER);

  // 蓝银瀑布从中间拉开，低空的花束接力点亮河岸。
  pair(19.22, .185, .41, .119, 'flower', BLUE, JADE);
  shell(21.12, .5, .26, .21, 'crackle', SILVER);
  pair(22.54, .191, .19, .146, 'willow', JADE, GOLD);

  // 花开引蝶，只在蝶翼散尽后留一次旋转的极光。
  shell(23.76, .5, .28, .265, 'flower', ROSE);
  pair(25.16, .18, .332, .157, 'flower', IRIS, SUNSET);
  shell(26.54, .5, .278, .284, 'butterfly', AURORA);
  pair(27.78, .126, .364, .107, 'glitter', ROSE, IRIS);
  shell(29.37, .5, .278, .239, 'spiral', AURORA);

  // 蓝银长枝交叉后，碎金在高处接力，水面撑起一整座红金穹顶。
  pair(31.94, .367, .356, .232, 'palm', COBALT, SILVER);
  shell(33.18, .5, .162, .134, 'chrysanthemum', BLOSSOM);
  pair(34.48, .175, .255, .159, 'crackle', GOLD, GOLD);
  pair(36.84, .152, .177, .135, 'peony', ROSE, IRIS);
  shell(38.46, .5, .215, .174, 'glitter', SILVER);
  shell(40.38, .5, .28, .263, 'heart', ROSE);
  pair(41.74, .175, .328, .149, 'peony', SUNSET, GOLD);
  pair(43.19, .255, .269, .213, 'bouquet', BLUE, ROSE);

  // 银杏叶的叶脉从同一个叶柄向外舒展，随后的金柳落进第二道瀑布。
  shell(45.74, .5, .28, .273, 'ginkgo', GOLD);
  pair(46.96, .127, .323, .128, 'glitter', JADE, GOLD);
  shell(48.21, .5, .238, .296, 'brocade', GOLD);
  pair(50.3, .146, .27, .126, 'crackle', SUNSET, GOLD);
  pair(52.67, .204, .205, .173, 'flower', BLUE, ROSE);
  shell(55.2, .5, .382, .123, 'saturn', AURORA);
  pair(57.32, .195, .382, .131, 'crossette', SILVER, GOLD);

  // 银羽之间一高一低两朵彩菊，随后两侧金冠同时垂到水面。
  shell(59.56, .5, .179, .165, 'chrysanthemum', BLOSSOM);
  shell(60.11, .5, .39, .142, 'chrysanthemum', BLUE);
  pair(61.91, .156, .314, .145, 'peony', BLUE, ROSE);
  pair(63.35, .243, .239, .223, 'brocade', GOLD, GOLD);
  shell(65.94, .5, .188, .156, 'bouquet', SUNSET);
  chase(68.02, true);

  // 压轴的多层齐放错开高度，最后七秒不再发射，让金雨自己落尽。
  shell(70.84, .5, .162, .136, 'crackle', GOLD);
  pair(71.83, .166, .231, .151, 'chrysanthemum', COBALT, BLOSSOM);
  shell(73.21, .5, .267, .261, 'crossette', SUNSET);
  pair(74.69, .182, .252, .17, 'chrysanthemum', GOLD, GOLD);
  pair(75.58, .306, .163, .135, 'crackle', GOLD, GOLD);
  shell(76.11, .5, .23, .31, 'brocade', GOLD);
  return shells;
}

const SPARK_COUNTS = {
  peony: 230, saturn: 174, heart: 210, flower: 198, willow: 120,
  comet: 64, glitter: 236, crystal: 288, butterfly: 300, ginkgo: 288, bouquet: 168,
};

function makeSparks(shape, colors) {
  const sparks = [];
  const count = SPARK_COUNTS[shape];
  const longLived = ['butterfly', 'ginkgo', 'crystal', 'glitter', 'willow'].includes(shape);
  for (let i = 0; i < count; i++) {
    const angle = TAU * i / count;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    let x = cos;
    let y = sin;
    let color = colors[i % 5 === 0 ? 2 : i % 2];
    if (shape === 'ginkgo') {
      // 扇叶有中缝和波状叶缘，最里面的一圈沿放射状叶脉排列。
      const u = i / count * 2 - 1;
      const theta = u * 1.32;
      const rim = 1 - .21 * Math.exp(-Math.abs(u) * 18) + .042 * Math.sin(theta * 31);
      const vein = Math.round(theta * 11) / 11;
      const length = i % 2 ? rim : rand(.05, rim);
      const bearing = i % 2 ? theta : vein;
      x = Math.sin(bearing) * length;
      y = .55 - Math.cos(bearing) * length * 1.32;
      color = i % 2 ? GOLD[2] : GOLD[0];
      if (i % 15 === 0) {
        x = -.12 * u * u;
        y = .54 + u * u * .35;
        color = JADE[1];
      }
    } else if (shape === 'butterfly') {
      // 同一个参数描出左右两翼，翅内的第二圈随外缘一起展开。
      const side = i % 2 ? 1 : -1;
      const wing = i % 4 < 2 ? 1 : .68;
      const t = (Math.floor(i / 4) - 10) / 65 * TAU;
      const lobe = Math.sin(t);
      const breadth = Math.abs(lobe) * (lobe > 0 ? .96 : .71);
      x = side * (.035 + wing * breadth);
      y = -wing * lobe * (.54 + .54 * Math.cos(t));
      color = i % 4 < 2 ? colors[1] : ROSE[1];
      if (i < 40) {
        x = side * .028;
        y = .38 - i * .021;
        if (i > 28) x += side * .002 * (i - 28) ** 2;
        color = GOLD[1];
      }
    } else if (shape === 'crystal') {
      // 雪晶的六条主枝分岔，末梢用银白色勾亮。
      const axis = Math.floor(i / 48) * TAU / 6;
      const j = i % 48;
      const tip = j < 24 ? (j + 1) / 24 : .46 + .25 * Math.floor((j - 24) / 12);
      const branch = j < 24 ? 0 : (j % 6 + 1) * .042;
      const fork = axis + (j % 12 < 6 ? -.88 : .88);
      x = Math.sin(axis) * tip + Math.sin(fork) * branch;
      y = -Math.cos(axis) * tip - Math.cos(fork) * branch;
      if (branch || tip > .9) color = colors[2];
    } else if (shape === 'heart') {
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
    } else if (shape === 'comet') {
      // 追逐的彗星在顶点裂成八束长短交错的光芒。
      const ray = angle * 8 + (i % 8 - 3.5) * .023;
      const reach = .34 + Math.floor(i / 8) * .096;
      x = Math.cos(ray) * reach;
      y = Math.sin(ray) * reach;
    } else if (shape === 'bouquet') {
      const reach = i % 3 ? .63 : rand(.1, .38);
      x *= reach;
      y *= reach;
      if (i % 3 === 0) color = GOLD[1];
    } else {
      // 将球面上的星体投影到画布，外缘密、花心疏。
      const reach = Math.sqrt(1 - rand(-1, 1) ** 2) * (shape === 'saturn' ? .56 : 1);
      x *= reach;
      y *= reach;
      if (reach < .48 && shape === 'peony') color = GOLD[2];
    }
    const gravity = shape === 'willow' ? rand(.22, .32) : rand(.042, .075);
    sparks.push({
      x, y, color, phase: rand(0, TAU), size: rand(.72, 1.38),
      gravity: longLived && shape !== 'willow' ? gravity * .48 : gravity,
      life: longLived ? rand(2.04, 2.86) : rand(1.38, 2.04),
    });
  }
  return sparks;
}

// 逐字采样，保留中文字的细笔画，逗号单独占窄格。每粒火星都能从爆点飞到自己的位置。
function makeLetter(char, colors, digit) {
  const mask = document.createElement('canvas');
  mask.width = mask.height = 144;
  const brush = mask.getContext('2d', { willReadFrequently: true });
  brush.font = digit
    ? '700 112px Georgia, "Times New Roman", serif'
    : '700 112px "Kaiti SC", STKaiti, KaiTi, "Songti SC", "Noto Serif CJK SC", "PingFang SC", sans-serif';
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
        delay: rand(0, .25), size: rand(.7, 1.34),
        color: digit ? colors[Math.round(clamp((116 - y) / 82) * 2)] : colors[Math.floor(rand(0, 3))],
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
    const digit = /[0-9]/.test(char);
    const advance = digit ? .63 : char === ',' ? .35 : 1.09;
    const offset = width + advance / 2;
    width += advance;
    return { ...makeLetter(char, colors, digit), offset, at: at + i * .095 };
  });
  return { at, text, colors, letters, width };
}

// 用小院正在穿的衣服和笑脸取色。轮廓与五官的明暗交界留亮点，避免细节被满脸的光斑盖住。
function samplePortrait(image) {
  const mask = document.createElement('canvas');
  mask.width = mask.height = 256;
  const brush = mask.getContext('2d', { willReadFrequently: true });
  const side = Math.min(image.naturalWidth * .94, image.naturalHeight);
  brush.beginPath();
  brush.arc(128, 128, 128, 0, TAU);
  brush.clip();
  brush.drawImage(image, (image.naturalWidth - side) / 2, 0, side, side, 0, 0, 256, 256);
  const data = brush.getImageData(0, 0, 256, 256).data;
  const dots = [];
  const offsetX = 3 * 4;
  const offsetY = offsetX * mask.width;
  for (let y = 3; y < 253; y += 5) {
    for (let x = 3; x < 253; x += 5) {
      const i = (y * 256 + x) * 4;
      if (data[i + 3] < 80) continue;
      const edge = Math.abs(data[i - offsetX] - data[i + offsetX]) > 60
        || Math.abs(data[i - offsetY] - data[i + offsetY]) > 60;
      const color = data[i] < 100 ? IRIS[1] : data[i + 1] < 184 ? ROSE[1] : GOLD[2];
      dots.push({ x: (x - 128) / 128, y: (y - 128) / 128, edge, color, phase: rand(0, TAU) });
    }
  }
  return { mask, dots };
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

export function createNewYearShow({ scene, sceneScroll, river, reducedMotion, canvas, greeting, skip, menu, getShashaOutfit }) {
  const frame = canvas.parentElement;
  const ctx = canvas.getContext('2d');
  const frames = createFrameClock(60);
  const sprites = new Map();
  const wish = makeWish(WISH);
  const year = makeWish(YEAR);
  let portrait;
  const watchers = scene.querySelector('.new-year-watchers');
  const field = scene.querySelector('#new-year-field');
  const lawn = field.getContext('2d');
  const mirror = document.createElement('canvas');
  const reflection = mirror.getContext('2d');
  let outfit;
  const stars = Array.from({ length: 170 }, () => ({
    x: Math.random(), y: rand(.01, .5), phase: rand(0, TAU), size: rand(.45, 1.45),
  }));
  const streams = Array.from({ length: 128 }, () => ({
    phase: Math.random(), flight: rand(1.23, 1.66), reach: rand(.68, 1), size: rand(.74, 1.32),
  }));
  let width, height, scale, stacked, shells, trails;
  let elapsed = 0;
  let frameId = 0;
  let playing = false;
  let still = false;

  function dress() {
    if (!playing) return;
    const selected = getShashaOutfit() ?? '';
    if (selected === outfit) return;
    outfit = selected;
    // 共享装扮可能晚于开场到达。旧请求不能覆盖刚换好的衣服。
    function load(action, fallback, ready) {
      const image = new Image();
      image.onload = () => {
        if (selected !== outfit) return;
        ready(image);
        if (playing && still) resize();
      };
      if (fallback) image.onerror = () => {
        image.onerror = null;
        if (selected === outfit) image.src = shashaImage(fallback);
      };
      image.src = shashaImage(action, selected);
    }
    load('happy', 'idle', image => { portrait = samplePortrait(image); });
    load('fireworks', selected && 'fireworks', image => {
      image.alt = '';
      watchers.replaceChildren(image);
      if (playing) frame.classList.add('has-watchers');
    });
  }

  function sprite(color, haze) {
    const key = haze ? color + 'h' : color;
    if (!sprites.has(key)) sprites.set(key, makeLight(color, haze));
    return sprites.get(key);
  }

  function light(x, y, r, color, alpha, haze = false, ry = r) {
    if (alpha < .012) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(sprite(color, haze), x - r, y - ry, 2 * r, 2 * ry);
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
      const py = y + (height * SHORE - y) * (1 - p) * (1 - .64 * p);
      light(px, py, scale * (1.3 + tail * 1.9), GOLD[i % 3], tail * tail);
      if (i === 0) glint(px, py, scale * 6, color, .98);
    }
  }

  // 河岸的扇形彗星由内向外依次升起，尾焰在抛物线上渐次熄灭。
  function fan(age, colors, reflect) {
    if (age < 0 || age > 1.6) return;
    for (const origin of [.234, .766]) reflect(width * origin, colors[1], .8 * Math.sin(age / 1.6 * Math.PI));
    for (let i = -4; i <= 4; i++) {
      const t = age - Math.abs(i) * .075;
      if (t < 0 || t > 1.3) continue;
      const distance = Math.min(width * .22, height * .31) * i / 4;
      const rise = height * (.226 - Math.abs(i) * .022);
      for (let j = 0; j < 34; j++) {
        const p = t - .016 * j;
        if (p <= 0) break;
        const y = height * SHORE - rise * (1 - (1 - p * 1.38) ** 2);
        const dx = distance * p + Math.sin(j * 37 + i) * j * .06;
        const alpha = clamp((1.3 - t) * 1.9) * (1 - j / 34);
        for (const origin of [.234, .766]) {
          const x = width * origin + dx;
          light(x, y, scale * (j ? 1.85 : 4), colors[j % 3], alpha * .85);
        }
      }
    }
  }

  // 旋转的喷口连续向外抛出三股星粒。每一粒离开后沿当时的方向飞行，旧粒子自然排成螺旋。
  function spiral(age, x, y, radius, colors) {
    const spin = x > width / 2 ? -1 : 1;
    const glow = clamp((2.4 - age) * 1.8);
    light(x, y, radius * 1.26, colors[0], glow * .28, true);
    glint(x, y, scale * 10, colors[2], glow);
    const last = Math.min(132, Math.floor(age * 72));
    const first = Math.max(0, Math.ceil((age - 1.32) * 72));
    for (let arm = 0; arm < 3; arm++) {
      const color = colors[arm];
      for (let i = first; i <= last; i++) {
        const born = i / 72;
        const t = (age - born) / 1.32;
        const angle = arm * TAU / 3 + spin * born * 5.4;
        const reach = radius * t * (1.27 - .27 * t);
        const px = x + Math.cos(angle) * reach;
        const py = y + Math.sin(angle) * reach + radius * .091 * t * t;
        const fade = clamp((1 - t) * 4.4);
        const size = scale * (3.7 - t * 1.3);
        light(px, py, size * 1.9, color, fade * .28);
        light(px, py, size, color, fade);
        const drift = radius * t * .094;
        light(px + drift * Math.sin(i * 77), py + drift * Math.cos(i * 33), size * .64, color, fade * .8);
        if (i % 16 === 0) glint(px, py, size * 1.63, colors[2], fade * .82);
      }
    }
  }

  // 母弹先张成一圈，子弹到达圆周后才向各自的四周开花。
  function satellites(age, x, y, radius, colors) {
    for (let i = 0; i < 10; i++) {
      const t = age - .78 - (i % 2) * .21;
      if (t < 0 || t > 1.53) continue;
      const angle = TAU * i / 10;
      const cx = x + radius * .6 * Math.sin(angle);
      const cy = y + radius * (.6 * Math.cos(angle) + .038 + t * t * .069);
      const color = i % 2 ? colors[1] : GOLD[2];
      const reach = radius * .36 * (1 - Math.exp(-t * 3.25));
      const fade = clamp((1.53 - t) * 1.48);
      light(cx, cy, radius * .43, color, .56 * Math.exp(-t * 4), true);
      for (let k = 0; k < 32; k++) {
        const a = angle + TAU * k / 32;
        const r = reach * (k % 2 ? 1 : .62);
        const px = cx + r * Math.cos(a);
        const py = cy + r * Math.sin(a);
        light(px, py, scale * 2.85, color, fade);
        if (k % 8 === 0) glint(px, py, scale * 3.2, color, fade);
      }
    }
  }

  // 瀑布沿弧线逐段点燃。每缕有独立的落差和下落周期，越靠近河面，尾光拉得越长。
  function waterfall(age, colors, inward, reflect) {
    if (age < 0 || age > 6.65) return;
    const strength = clamp(age * .7) * clamp((6.65 - age) * .72);
    for (const x of [.154, .39, .61, .846]) reflect(width * x, colors[1], strength);
    const count = Math.min(streams.length, Math.ceil(width / 5));
    for (let i = 0; i < count; i++) {
      const stream = streams[i];
      const u = (i + .5) / count * 2 - 1;
      const sweep = inward ? 1 - Math.abs(u) : Math.abs(u);
      const t = age - sweep * 1.06;
      if (t < 0) continue;
      const x = width * (.5 + u * .46);
      const curve = inward ? Math.cos(u * Math.PI * 2) : -Math.cos(u * Math.PI);
      const top = height * (.151 + .043 * curve + u * u * .046);
      const drop = (height * (SHORE - .01) - top) * stream.reach;
      const color = colors[i % 3];
      const ignition = clamp((3.92 - t) * 2);
      light(x, top, scale * 4.2, color, ignition * .82);
      if (i % 5 === 0) {
        light(x, top, height * .096, colors[0], ignition * .13, true);
        glint(x, top, scale * 7, colors[2], ignition * clamp(1 - t * 2));
      }
      for (let j = 0; j < 10; j++) {
        const p = (t / stream.flight + stream.phase + j / 10) % 1;
        const born = t - p * stream.flight;
        if (born < 0 || born > 3.92) continue;
        const sway = Math.sin(age * 2.1 + u * 4 + j) * .022 + u * .032;
        const px = x + drop * p * sway;
        const py = top + drop * p * (.12 + .88 * p);
        const size = scale * stream.size;
        const alpha = clamp((1 - p) * 3) * (.66 + .28 * Math.sin(t * 9 + j * 7 + i));
        const tail = 1.5 + p * drop * .058;
        light(px, py - tail, size * 1.31, color, alpha * .69, false, tail * 1.6);
        light(px, py, size * 2.15, color, alpha);
        if ((i + j) % 23 === 0) glint(px, py, size * 4.4, colors[2], alpha);
      }
    }
  }

  function burst(shell, age, x, y, radius) {
    const { colors, shape } = shell;
    const willow = shape === 'willow';
    const flash = Math.exp(-age * 6);
    const drag = willow ? 1.85 : 3.35;
    const reach = 1 - Math.exp(-age * drag);
    light(x, y, radius * (1 + reach * .9), colors[0], .37 * Math.exp(-age * 1.45), true);
    light(x, y, radius * .74, colors[2], flash * .68, true);
    light(x, height * .49, radius * 1.45, colors[0], .21 * Math.exp(-age * 1.9), true);
    glint(x, y, radius * .37, colors[1], flash);
    if (TRAIL_LIFE[shape]) return trails.burst(shell, age, x, y, radius);
    if (shape === 'spiral') return spiral(age, x, y, radius, colors);
    if (shape === 'bouquet') satellites(age, x, y, radius, colors);
    shell.sparks ??= makeSparks(shape, colors);
    const tail = { willow: .87, peony: .33 }[shape] ?? .135;
    const oldAge = Math.max(0, age - tail);
    const oldReach = 1 - Math.exp(-oldAge * drag);
    const midAge = (oldAge + age) / 2;
    const midReach = 1 - Math.exp(-midAge * drag);
    for (const spark of shell.sparks) {
      const remaining = spark.life - age + (shape === 'heart' ? .38 : 0);
      if (remaining <= 0) continue;
      const vx = spark.x * radius;
      const vy = spark.y * radius;
      const gravity = spark.gravity * radius;
      const px = x + vx * reach;
      const py = y + vy * reach + gravity * age * age;
      const fade = clamp(remaining * 1.58) * clamp((height * SHORE - py) / (radius * .23));
      const size = scale * spark.size;
      // 每颗星用不同的相位和频率闪烁，亮点在星团里游走。
      if (shape === 'glitter' && age > .36) {
        const blink = (.5 + .5 * Math.cos(age * (4 + spark.phase) + 17 * spark.phase)) ** 6;
        light(px, py, size * 3.4, spark.color, (.24 + .76 * blink) * fade);
        if (blink > .18) glint(px, py, size * (3 + blink * 4), colors[2], blink * fade);
        continue;
      }
      const flicker = .76 + .24 * Math.sin(age * 23 + spark.phase);
      const startX = x + vx * oldReach;
      const startY = y + vy * oldReach + gravity * oldAge * oldAge;
      const bendX = x + vx * midReach;
      const bendY = y + vy * midReach + gravity * midAge * midAge;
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

  function drawWord(word, time, cx, y, em) {
    for (const letter of word.letters) {
      const age = time - letter.at;
      if (age < -.88) continue;
      const x = cx + (letter.offset - word.width / 2) * em;
      rocket(age, width * .5 + (x - width / 2) * .35, x, y, word.colors[1]);
      if (age < 0) continue;
      const hold = ease(clamp((age - .28) * 2.3)) * clamp((SCATTER_AT + .3 - time) * 3);
      const pulse = Math.exp(-age * 6);
      light(x, y, em * .98, word.colors[0], .15 * hold + .25 * pulse, true);
      light(x, y, em * .56, word.colors[2], pulse);
      if (hold > 0) {
        const span = em * letter.mask.width / 112;
        ctx.globalAlpha = hold * .4;
        ctx.drawImage(letter.mask, x - span / 2, y - span / 2, span, span);
      }
      for (const dot of letter.dots) {
        const t = age - dot.delay;
        if (t < 0) continue;
        const spread = 1 - (1 - clamp(t * 1.9)) ** 3;
        const fall = clamp((time - SCATTER_AT - dot.delay) / .93);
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

  function drawPortrait(time, x, y, radius) {
    const age = time - PORTRAIT_AT;
    rocket(age, width * .5, x, y, GOLD[1]);
    if (!portrait || age < 0) return;
    const reveal = ease(clamp((age - .38) / .65));
    const release = clamp((time - SCATTER_AT) / 1.1);
    const glow = ease(clamp(age * 2.4)) * (1 - release);
    light(x, y, radius * 1.72, IRIS[0], glow * .49, true);
    light(x, y, radius * .89, GOLD[1], Math.exp(-age * 5.5));
    // 保留黑发和眼睛的深色层次，外面再叠加粒子与绕行的星环。
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = reveal * clamp(1 - release * 3.4);
    ctx.drawImage(portrait.mask, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
    for (const dot of portrait.dots) {
      const progress = 1 - (1 - clamp(age * 1.4 - dot.phase * .029)) ** 3;
      const fade = progress * (1 - release);
      const fly = release * Math.cos(dot.phase);
      const px = x + radius * (dot.x * progress + fly * .64);
      const py = y + radius * (dot.y * progress + release ** 2 * (1.2 + Math.sin(dot.phase)));
      const twinkle = .7 + .3 * Math.sin(age * 8.6 + dot.phase);
      const sparkle = Math.max(1 - reveal, release * 1.84, dot.edge ? .4 : .095);
      light(px, py, radius * .047, dot.color, fade * twinkle * sparkle);
    }
    const ring = radius * (1.07 * ease(clamp(age * 1.56)) + release * .6);
    for (let i = 0; i < 96; i++) {
      const a = TAU * i / 96;
      const px = x + ring * Math.cos(a);
      const py = y + ring * Math.sin(a);
      const twinkle = .57 + .43 * Math.cos(3 * a - age * 3);
      light(px, py, scale * 2.84, GOLD[i % 3], glow * (.42 + .58 * twinkle));
      if (i % 12 === 0) glint(px, py, scale * (3 + 5 * twinkle), GOLD[2], glow * twinkle);
    }
  }

  function drawGreeting(time) {
    if (time < WISH.at - .9 || time > SCATTER_AT + 1.2) return;
    const center = width / 2;
    const unit = Math.min(height, width * .62);
    const titleSize = Math.min(height * (stacked ? .12 : .144), width * (stacked ? .88 : .58) / wish.width);
    drawWord(wish, time, center, height * .146, titleSize);
    if (stacked) {
      const radius = Math.min(width * .206, height * .088);
      drawPortrait(time, center, height * .314, radius);
      drawWord(year, time, center, height * .49, Math.min(height * .135, width * .285));
    } else {
      const y = height * .371;
      drawPortrait(time, center - unit * .303, y, unit * .129);
      drawWord(year, time, center + unit * .147, y, unit * .222);
    }
    if (time >= YEAR.at && !greeting.textContent) {
      greeting.textContent = wish.text + '。' + year.text + ' 和沙沙的笑脸在夜空中亮起。'
        + '柳随风和沙沙背对镜头坐在草坪上，他抬手指向烟花，沙沙靠在他肩上。';
    }
  }

  // 只取刚画好的天空，倒置后按水深分条折射。水纹越靠近岸边越宽，
  // 人物和地面不参与采样，冰封季节也能看到夜空的反光。
  function drawMirror(time) {
    const fade = ease(clamp((Math.min(time, DURATION - time) - .97) * 3));
    if (!fade) return;
    reflection.drawImage(canvas, 0, 0, canvas.width, canvas.height * SHORE,
      0, 0, mirror.width, mirror.height);
    const top = height * SHORE;
    const depth = height * .075;
    const rows = mirror.height;
    const stripe = depth / rows;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, width, depth);
    ctx.clip();
    for (let i = 0; i < rows; i++) {
      const p = (i + .5) / rows;
      const wave = Math.sin(i * 1.72 + time * 2.28) + .55 * Math.sin(i * .47 - time * 3.1);
      const ripple = Math.sin(i * 4.37 - time * 2.65);
      const dx = (1.5 + 5.8 * p) * wave * scale;
      const source = (rows - 1) * (1 - p) + ripple * (1 + p * 2.2);
      const band = Math.max(0, Math.min(rows - 1, source));
      ctx.globalAlpha = fade * (.52 + ripple * .2) * clamp((1 - p) * 7);
      ctx.drawImage(mirror, 0, band, mirror.width, 1, dx, top + i * stripe, width, stripe + .24);
    }
    ctx.restore();
  }

  function lightLandscape(lights, left, fullWidth) {
    lawn.clearRect(0, 0, field.width, field.height);
    // 各处的爆点独立照亮水岸。齐放时限制叠加曝光，保留不同花色和草地纹理。
    const power = lights.reduce((total, item) => total + item.strength, 0);
    const exposure = 3.6 / Math.max(3.6, power);
    const radius = field.width * width / fullWidth;
    for (const { x, color, strength } of lights) {
      const glow = sprite(color, true);
      const cx = x * field.width;
      const intensity = strength * exposure;
      const r = radius * (.39 + .13 * intensity);
      lawn.globalAlpha = .42 * intensity;
      lawn.drawImage(glow, cx - r, -.69 * field.height, r * 2, 1.91 * field.height);
      lawn.globalAlpha = .21 * intensity;
      lawn.drawImage(glow, cx - r * .58, -.34 * field.height, r * 1.16, .81 * field.height);
      light(x * fullWidth - left, height * (SHORE + .037), width * .19, color,
        .18 * intensity, true, height * .061);
    }
    if (!still) {
      // 连发时最亮的几列光负责水面细波，较弱的余辉已画进整幅倒影。
      if (lights.length > 5) {
        lights.sort((a, b) => b.strength - a.strength);
        lights.length = 5;
      }
      river?.setFireworkLights(lights);
    }
  }

  function draw(time) {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    const lights = [];
    const left = sceneScroll.scrollLeft;
    const fullWidth = Math.max(1, scene.clientWidth);
    function reflect(x, color, strength) {
      if (strength <= .025) return;
      lights.push({ x: (left + x) / fullWidth, color, strength });
    }
    for (const star of stars) {
      const alpha = .42 + .28 * Math.cos(time * 1.7 + star.phase);
      light(star.x * width, star.y * height, star.size * 1.6 * scale, '#b8d7ff', alpha);
    }
    for (const [at, colors] of FANS) fan(time - at, colors, reflect);
    for (const event of FOUNTAINS) {
      const age = time - event.at;
      if (age >= 0 && age < 5) trails.fountain(event, age, reflect);
    }
    waterfall(time - 17.47, SILVER, false, reflect);
    waterfall(time - 53.38, GOLD, true, reflect);
    for (const shell of shells) {
      const age = time - shell.at;
      if (age < -.9) continue;
      if (age > shell.life) {
        shell.sparks = null;
        continue;
      }
      // 单朵大花可铺满九成屏宽，双发错开。祝福出现时，两侧各留一条独立花道。
      const centered = shell.x === .5;
      const limit = shell.flank ? .096 : centered ? .456 : .222;
      const radius = Math.min(shell.size * height, shell.size * width * 1.66, width * limit);
      const margin = radius * 1.05 + 3;
      const target = width * shell.x;
      const x = Math.max(margin, Math.min(width - margin, target));
      const y = height * (stacked && shell.flank ? .315 : shell.y);
      const launchX = shell.flank ? x : width * (.5 + (shell.x - .5) * .65);
      rocket(age, launchX, x, y, shell.colors[1]);
      if (age < 0) continue;
      burst(shell, age, x, y, radius);
      const burn = clamp(1 - age / (TRAIL_LIFE[shell.shape] ?? 2.24));
      const intensity = shell.shape === 'brocade' ? 1.24 * burn ** .72 : .93 * burn;
      reflect(x, shell.colors[1], intensity + .62 * Math.exp(-age * 3));
    }
    drawGreeting(time);
    const greetingLight = clamp((time - WISH.at) * 2) * clamp(SCATTER_AT + 1 - time);
    reflect(width * .5, GOLD[1], greetingLight * .84);
    drawMirror(time);
    lightLandscape(lights, left, fullWidth);
  }

  function resize() {
    if (!playing) return;
    width = frame.clientWidth;
    height = frame.clientHeight;
    if (!width || !height) return;
    stacked = width < height * .92;
    scale = Math.max(.8, Math.min(1.6, height / 465, width / 420));
    const dpr = Math.min(2.5, Math.max(1.5, devicePixelRatio), Math.sqrt(2200000 / (width * height)));
    canvas.width = Math.ceil(width * dpr);
    canvas.height = Math.ceil(height * dpr);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    // 水纹需要横向细节，草地只需低分辨率的柔光。
    mirror.width = Math.min(960, Math.ceil(width * 1.25));
    mirror.height = Math.min(84, Math.max(24, Math.ceil(height * .088)));
    reflection.globalCompositeOperation = 'copy';
    field.width = Math.min(640, Math.ceil(scene.clientWidth * .5));
    field.height = Math.min(160, Math.ceil(height * .18));
    lawn.globalCompositeOperation = 'lighter';
    trails = createTrails({ ctx, width, shore: height * SHORE, scale, light, glint });
    draw(still ? 6.04 : elapsed);
  }

  const sizes = new ResizeObserver(resize);
  function stop() {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(frameId);
    frameId = 0;
    sizes.disconnect();
    river?.setFireworkLights([]);
    frame.classList.remove('new-year-show', 'has-watchers');
    scene.style.translate = '';
    canvas.hidden = true;
    canvas.width = canvas.height = 1;
    mirror.width = mirror.height = field.width = field.height = 1;
    greeting.textContent = '';
    if (document.activeElement === skip) menu.focus({ preventScroll: true });
    skip.hidden = true;
    shells = null;
    if (!watchers.firstChild || !portrait) outfit = undefined;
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
      scene.style.translate = '0 ' + SKY_LIFT * 100 * ease(clamp((amount - .43) / .57)) + '%';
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
      frame.classList.toggle('has-watchers', Boolean(watchers.firstChild));
      canvas.style.opacity = still ? 1 : 0;
      if (still) scene.style.translate = '0 ' + SKY_LIFT * 100 + '%';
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
    // 首次入院默认在中央草坪。重播时在当前视野落座，此后随草坪一起平移。
    const center = (sceneScroll.scrollLeft + frame.clientWidth / 2) / Math.max(1, scene.clientWidth);
    watchers.style.left = replay ? clamp(center) * 100 + '%' : '';
    dress();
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
  return { play, stop, dress };
}
