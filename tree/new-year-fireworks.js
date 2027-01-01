import { createFrameClock, isPaused } from './scene-motion.js?v=1.0.0';
import { shashaImage } from './shasha-art.js?v=1.2.0';
import { createTrails, TRAIL_LIFE } from './new-year-trails.js?v=1.3.0';
import { flightTime, liftPoint, travel } from './new-year-flight.js?v=1.0.0';
import { createFireworkSound } from './new-year-sound.js?v=1.1.0';
import { createSmoke } from './new-year-smoke.js?v=1.1.0';

const TAU = Math.PI * 2;
const DURATION = 94;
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
const SCATTER_AT = 8.95;
const FANS = [
  [1.12, SUNSET], [15.92, BLUE], [25.4, ROSE], [31.05, JADE], [43.35, SILVER],
  [49.18, GOLD], [52.95, ROSE], [58.3, SUNSET], [68.15, IRIS], [78.9, AURORA], [84.6, GOLD],
];
const FOUNTAINS = [
  { at: 10.66, kind: 'harbor', colors: GOLD },
  { at: 21.84, kind: 'plumes', colors: SILVER },
  { at: 35.98, kind: 'dome', colors: SUNSET },
  { at: 44.96, kind: 'harbor', colors: SUNSET },
  { at: 59.52, kind: 'plumes', colors: SILVER },
  { at: 75.15, kind: 'harbor', colors: GOLD },
  { at: 80.32, kind: 'dome', colors: BLOSSOM },
  { at: 85.74, kind: 'harbor', colors: GOLD },
];
const rand = (min, max) => min + Math.random() * (max - min);
const pick = values => values[Math.floor(Math.random() * values.length)];
const clamp = value => Math.max(0, Math.min(1, value));
const ease = t => t * t * (3 - 2 * t);

// 谱子记录开花时刻和相对画幅的位置。只在临近开花时生成粒子，避免开场就备齐整分钟的火星。
function score(standalone) {
  // 两个入口按北京时间共用当天的花型、节拍、配色和风向。单颗火星的细节仍逐场随机。
  let seed = Math.floor((Date.now() + 8 * 3600000) / 86400000);
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const rand = (min, max) => min + random() * (max - min);
  const pick = values => values[Math.floor(random() * values.length)];
  const shells = [];
  function shell(at, x, y, size, shape, colors, flank = false) {
    // 变化只在开演时抽一次，开场祝福和压轴保持原来的构图与节拍。
    if (at > 11 && at < 80 && shape !== 'comet') {
      at += rand(-.07, .07);
      if (x !== .5) x += rand(-.016, .016);
      y += rand(-.012, .012);
      size *= rand(.95, 1.035);
    }
    const flight = Math.min(at - .035, flightTime(SHORE - y));
    shells.push({ at, x, y, size, shape, colors, flank, flight, life: TRAIL_LIFE[shape],
      tilt: rand(-.62, .62), launch: rand(-.046, .046) });
  }
  function pair(at, x, y, size, shape, left, right, flank = false) {
    if (at > 11 && random() < .5) [left, right] = [right, left];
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

  // 左右两组低空弹错时开花，金雨来自每一朵真实升起的花，随风叠成帘幕。
  function cascade(at, colors, inward) {
    for (let i = 0; i < 7; i++) {
      const offset = Math.abs(i - 3);
      shell(at + (inward ? 3 - offset : offset) * .38 + rand(0, .16),
        .095 + .135 * i, .182 + .036 * offset, .132, 'curtain', colors);
    }
  }

  // 开场礼花与金字，两侧的花枝只在这段避开祝福。
  shell(1.57, .5, .282, .266, 'chrysanthemum', GOLD);
  pair(1.98, .193, .323, .184, 'peony', ROSE, JADE);
  pair(2.83, .144, .268, .131, 'saturn', BLUE, IRIS);
  pair(5.24, .112, .3, .144, 'pistil', ROSE, IRIS, true);
  pair(7.21, .11, .294, .14, 'glitter', JADE, BLUE, true);
  pair(9.08, .112, .27, .142, 'willow', GOLD, GOLD, true);

  // 三座水上扇花托起一排高低错落的金芯彩菊。
  pair(11.41, .236, .228, .189, 'chrysanthemum', BLOSSOM, SUNSET);
  shell(12.1, .5, .161, .136, 'peony', GOLD);
  pair(12.56, .104, .347, .097, 'crackle', GOLD, SILVER);
  shell(13.67, .5, .265, .25, 'crossette', pick([JADE, SUNSET, BLOSSOM]));
  const reverse = random() < .5;
  chase(14.86, reverse);
  shell(16.48, .5, .284, .26, 'chrysanthemum', SILVER);

  // 蓝银瀑布从中间拉开，低空的花束接力点亮河岸。
  cascade(17.47, SILVER, false);
  pair(19.22, .185, .41, .119, pick(['comet', 'peony']), BLUE, JADE);
  shell(21.12, .5, .26, .21, 'crackle', SILVER);
  pair(22.54, .191, .19, .146, 'willow', JADE, GOLD);

  // 双层花芯、交错的彩带与带旋转火尾的落星。
  shell(23.76, .5, .28, .265, 'pistil', ROSE);
  pair(25.16, .18, .332, .157, 'peony', IRIS, SUNSET);
  shell(26.54, .5, .278, .284, 'bouquet', AURORA);
  pair(27.78, .126, .364, .107, 'glitter', ROSE, IRIS);
  shell(29.37, .5, .278, .239, 'spinners', AURORA);

  // 蓝银长枝交叉后，碎金在高处接力，水面撑起一整座红金穹顶。
  pair(31.94, .367, .356, .232, 'palm', COBALT, SILVER);
  shell(33.18, .5, .162, .134, 'chrysanthemum', BLOSSOM);
  pair(34.48, .175, .255, .159, 'crackle', GOLD, GOLD);
  pair(36.84, .152, .177, .135, pick(['peony', 'saturn', 'chrysanthemum']), ROSE, IRIS);
  shell(38.46, .5, .215, .174, 'glitter', SILVER);
  shell(40.38, .5, .28, .263, 'pistil', ROSE);
  pair(41.74, .175, .328, .149, 'peony', SUNSET, GOLD);
  pair(43.19, .255, .269, .213, 'bouquet', BLUE, ROSE);

  // 金色棕榈向上舒展，垂柳过后第二道瀑布由两翼合拢。
  shell(45.74, .5, .35, .235, 'palm', GOLD);
  pair(46.96, .127, .323, .128, 'glitter', JADE, GOLD);
  shell(48.21, .5, .238, .296, 'brocade', GOLD);
  pair(50.3, .146, .27, .126, 'crackle', SUNSET, GOLD);
  pair(52.67, .204, .205, .173, pick(['peony', 'pistil', 'glitter']), BLUE, ROSE);
  cascade(53.38, GOLD, true);
  shell(55.2, .5, .382, .123, 'saturn', AURORA);
  pair(57.32, .195, .382, .131, 'crossette', SILVER, GOLD);

  // 银羽之间一高一低两朵彩菊，随后是冰蓝垂柳、双星与变色花芯。
  shell(59.56, .5, .179, .165, 'chrysanthemum', BLOSSOM);
  shell(60.11, .5, .39, .142, 'chrysanthemum', BLUE);
  pair(61.91, .156, .314, .145, 'peony', BLUE, ROSE);
  shell(62.98, .5, .235, .243, 'willow', pick([BLUE, AURORA, IRIS]));
  pair(64.19, .17, .234, .146, 'pistil', GOLD, ROSE);
  shell(66.51, .5, .281, .264, 'ghost', pick([BLOSSOM, AURORA, SUNSET]));
  pair(68.56, .234, .245, .194, 'saturn', IRIS, JADE);
  shell(70.59, .5, .257, .237, 'crossette', pick([GOLD, JADE, BLOSSOM]));
  pair(73.35, .243, .239, .223, 'brocade', GOLD, GOLD);
  shell(75.94, .5, .188, .156, 'bouquet', SUNSET);
  chase(78.02, !reverse);

  // 压轴的多层齐放错开高度，最后七秒不再发射，让金雨自己落尽。
  shell(80.84, .5, .162, .136, 'crackle', GOLD);
  pair(81.83, .166, .231, .151, 'chrysanthemum', COBALT, BLOSSOM);
  shell(83.21, .5, .267, .261, 'crossette', SUNSET);
  pair(84.69, .182, .252, .17, 'chrysanthemum', GOLD, GOLD);
  pair(85.58, .306, .163, .135, 'crackle', GOLD, GOLD);
  shell(86.11, .5, .23, .31, 'brocade', GOLD);
  return {
    shells, fountains: [
      ...FOUNTAINS.map(event => ({ ...event })),
      ...FANS.map(([at, colors]) => ({ at, colors, kind: 'fan' })),
    ],
    wind: pick([-1, 1]) * rand(.013, .026),
    greeting: standalone
      ? [[WISH.at, .5, flightTime(SHORE - .187)], [YEAR.at, .5, flightTime(SHORE - .387)]]
      : [[WISH.at, .35, flightTime(SHORE - .146)], [PORTRAIT_AT, .47, flightTime(SHORE - .32)],
        [YEAR.at, .64, flightTime(SHORE - .371)]],
  };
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

// 笑脸只作取样底稿。发梢和五官密采，面颊留出夜空，避免发光粒子挤成色块。
function samplePortrait(image) {
  const mask = document.createElement('canvas');
  mask.width = mask.height = 256;
  const brush = mask.getContext('2d', { willReadFrequently: true });
  const side = Math.min(image.naturalWidth * .94, image.naturalHeight);
  brush.drawImage(image, (image.naturalWidth - side) / 2, 0, side, side, 0, 0, 256, 256);
  const data = brush.getImageData(0, 0, 256, 256).data;
  const dots = [];
  const row = 256 * 4;
  for (let y = 4; y < 250; y += 2) {
    for (let x = 4; x < 253; x += 2) {
      const i = y * row + x * 4;
      if (data[i + 3] < 100 || Math.hypot(x - 128, y - 128) > 127) continue;
      const dark = data[i] < 155;
      const outline = data[i - 8 + 3] < 80 || data[i + 8 + 3] < 80
        || data[i - 2 * row + 3] < 80 || data[i + 2 * row + 3] < 80;
      // 眉眼、嘴角与发丝都是深色，只有上下都衬着肤色的细线用亮金勾出。
      const feature = dark && y > 72 && y < 168
        && data[i - 6 * row] > 175 && data[i + 6 * row] > 175;
      const edge = outline || feature || (dark && Math.max(
        data[i - 8], data[i + 8], data[i - 2 * row], data[i + 2 * row]) > 177);
      if (!edge && (x % 6 || y % 6)) continue;
      const blush = data[i] - data[i + 1] > 58;
      const color = feature ? GOLD[2] : outline ? GOLD[1] : dark ? IRIS[1] : blush ? ROSE[1] : '#ffba80';
      const jitter = edge ? .33 : 1.85;
      const phase = rand(0, TAU);
      dots.push({
        x: (x - 128 + rand(-jitter, jitter)) / 128,
        y: (y - 128 + rand(-jitter, jitter)) / 128,
        color, phase, edge, delay: rand(0, .24), drift: Math.cos(phase),
        power: feature ? 1 : edge ? .84 : dark ? .145 : blush ? .5 : .32,
        size: feature ? .037 : edge ? rand(.022, .034) : rand(.019, .032),
      });
    }
  }
  const rays = Array.from({ length: 68 }, (_, i) => ({
    a: TAU * (i + rand(-.32, .32)) / 68, length: rand(1.03, 1.37), delay: rand(0, .12),
    color: pick([GOLD[1], GOLD[2], ROSE[1], IRIS[1]]),
  }));
  return { dots, rays };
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

export function createNewYearShow({
  scene, sceneScroll, river, reducedMotion, canvas, greeting, skip, menu, getShashaOutfit, getAudioContext, sound,
  standalone = false, wishText = WISH.text, shoreMask,
}) {
  const frame = canvas.parentElement;
  const audio = createFireworkSound(getAudioContext, sound);
  const ctx = canvas.getContext('2d');
  const frames = createFrameClock(60);
  const sprites = new Map();
  const smoke = createSmoke(sprite);
  const wish = makeWish({ ...WISH, text: wishText });
  const year = makeWish(YEAR);
  let portrait;
  const watchers = scene.querySelector('.new-year-watchers');
  const field = scene.querySelector('#new-year-field');
  const lawn = field.getContext('2d');
  const mirror = document.createElement('canvas');
  const reflection = mirror.getContext('2d');
  if (!ctx || !lawn || !reflection) throw new Error('无法创建烟花画布');
  let outfit;
  const stars = Array.from({ length: 170 }, () => ({
    x: Math.random(), y: rand(.01, .5), phase: rand(0, TAU), size: rand(.45, 1.45),
  }));
  const head = {};
  const lights = [];
  function emit(x, y, r, color, strength) {
    if (strength > .017) lights.push({ x, y, r, color, strength });
  }
  let width, height, scale, stacked, program, trails;
  let elapsed = 0;
  let frameId = 0;
  let playing = false;
  let still = false;

  function dress() {
    if (standalone || !playing) return;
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
    // 少量镜头泛光，避免每个亮点都呈十字形。
    light(x, y, size * 2.45, color, alpha * .19, true);
    light(x, y, size * 1.17, color, alpha);
    light(x, y, size * .47, '#fff6dc', alpha);
  }

  function rocket(age, flight, from, x, y) {
    if (age < -flight || age > .41) return;
    const wind = program.breeze;
    for (let i = 0; i < 26; i++) {
      const lag = i * .016;
      const t = age - lag;
      if (t < -flight) break;
      if (t > 0) continue;
      liftPoint(head, t, flight, from, x, y, height * SHORE, wind);
      const fade = 1 - lag / .42;
      const drift = lag - travel(lag, 4.8);
      const px = head.x + wind * drift + Math.sin(i * 7.71 + x) * lag * 8 * scale;
      const py = head.y + height * .03 * drift;
      if (i === 0) {
        glint(px, py, scale * 4.8, GOLD[2], .97);
        emit(px, py, 26 * scale, GOLD[1], .33);
      } else {
        light(px, py, scale * (.97 + fade * 1.94), GOLD[i % 3], fade * fade * (.73 + .27 * Math.cos(i * 17 + age * 23)));
      }
    }
  }

  function drawWord(word, time, cx, y, em) {
    const flight = flightTime(SHORE - y / height);
    const lineAge = Math.max(0, time - word.at);
    const drift = lineAge - travel(lineAge, 2.6);
    const baseY = y;
    // 祝福是特制的造型烟花，字形在可读的几秒里也随风下沉，外层余烬先脱落。
    y += height * .008 * drift;
    for (const letter of word.letters) {
      const age = time - letter.at;
      if (age < -flight) continue;
      const origin = cx + (letter.offset - word.width / 2) * em;
      rocket(age, flight, origin + (width * .5 - origin) * .12, origin, baseY);
      if (age < 0) continue;
      const x = origin + program.breeze * drift * .48;
      const hold = ease(clamp((age - .28) * 2.3)) * clamp((SCATTER_AT + .3 - time) * 3);
      const pulse = Math.exp(-age * 6);
      light(x, y, em * .98, word.colors[0], .15 * hold + .25 * pulse, true);
      light(x, y, em * .56, word.colors[2], pulse);
      emit(x, y, em * 1.2, word.colors[1], .31 * hold + .58 * pulse);
      if (hold > 0) {
        const span = em * letter.mask.width / 112;
        ctx.globalAlpha = hold * .28;
        ctx.drawImage(letter.mask, x - span / 2, y - span / 2, span, span);
      }
      for (const dot of letter.dots) {
        const t = age - dot.delay;
        if (t < 0) continue;
        const spread = 1 - (1 - clamp(t * 1.9)) ** 3;
        const fall = clamp((time - SCATTER_AT - dot.delay + .21 * Math.sin(dot.phase)) / 1.15);
        const px = x + (dot.x * spread + dot.dx * (fall * .53 + .014 * t)) * em;
        const py = y + (dot.y * spread + dot.dy * (.004 * t + fall * fall)) * em;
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
    rocket(age, flightTime(SHORE - y / height), width * .5, x, y);
    if (!portrait || age < 0) return;
    const drift = age - travel(age, 2.6);
    x += program.breeze * drift * .48;
    y += height * .008 * drift;
    const release = clamp((time - SCATTER_AT) / 1.1);
    const glow = ease(clamp(age * 2.4)) * (1 - release);
    emit(x, y, radius * 1.4, GOLD[1], glow * .54);
    light(x, y, radius * 1.46, IRIS[0], glow * .19, true);
    light(x, y, radius * .95, GOLD[1], Math.exp(-age * 6));
    // 同一个爆心先抽出放射状金线，随后内层火星定在笑脸上，最外层碎星继续下坠。
    for (const ray of portrait.rays) {
      const t = age - ray.delay;
      if (t <= 0 || t > 2.12) continue;
      const opacity = clamp((2.12 - t) * .85);
      for (let j = 0; j < 10; j++) {
        const p = t - j * .041;
        if (p < 0) break;
        const reach = (1 - Math.exp(-p * 3.7)) * radius * ray.length;
        const px = x + Math.cos(ray.a) * reach;
        const py = y + Math.sin(ray.a) * reach + radius * p * p * .083;
        light(px, py, radius * (j ? .027 : .051), ray.color, opacity * (1 - j / 10));
      }
    }
    for (const dot of portrait.dots) {
      const t = age - dot.delay;
      if (t < 0) continue;
      const progress = 1 - (1 - clamp(t * 1.28)) ** 3;
      const fall = clamp((time - SCATTER_AT - dot.delay) / .95);
      const px = x + radius * (dot.x * progress + fall * dot.drift * .58);
      const py = y + radius * (dot.y * progress + fall * fall * (1.02 + .68 * Math.sin(dot.phase)));
      const twinkle = .7 + .3 * Math.sin(t * (6 + dot.phase) + dot.phase);
      const alpha = progress * (1 - fall) * twinkle;
      light(px, py, Math.max(1.16, radius * dot.size), dot.color, alpha * (dot.power + .3 * fall));
      if (dot.edge && twinkle > .995 && dot.phase < 1.5) {
        glint(px, py, radius * .055, dot.color, alpha * .77);
      }
      if (dot.edge && dot.phase > 5.65) {
        const drift = (age * .94 + dot.phase) % 1;
        light(px + radius * dot.x * drift * .06, py + radius * drift * drift * .17,
          radius * .024, GOLD[1], alpha * (1 - drift) * .73);
      }
    }
  }

  function drawGreeting(time) {
    if (time < WISH.at - 2.1 || time > SCATTER_AT + 1.65) return;
    const center = width / 2;
    const unit = Math.min(height, width * .62);
    const titleSize = Math.min(height * (stacked ? .12 : .144), width * (stacked ? .88 : .58) / wish.width);
    drawWord(wish, time, center, height * (standalone ? .187 : .146), titleSize);
    if (standalone) {
      drawWord(year, time, center, height * .387, Math.min(height * .208, width * .218));
    } else if (stacked) {
      const radius = Math.min(width * .206, height * .088);
      drawPortrait(time, center, height * .314, radius);
      drawWord(year, time, center, height * .49, Math.min(height * .135, width * .285));
    } else {
      const y = height * .371;
      drawPortrait(time, center - unit * .303, y, unit * .129);
      drawWord(year, time, center + unit * .147, y, unit * .222);
    }
    if (time >= YEAR.at && !greeting.textContent) {
      greeting.textContent = standalone ? wish.text + '！' + year.text + ' 在夜空中亮起。'
        : wish.text + '。' + year.text + ' 和沙沙的笑脸在夜空中亮起。'
          + '柳随风和沙沙背对镜头坐在草坪上，他抬手指向烟花，沙沙靠在他肩上。';
    }
  }

  // 倒影先取水面以上的实景，再按局部波面的倾斜量取样。近处波峰更宽，反光也更散。
  function drawMirror(time) {
    if (!standalone && time < .94) return;
    reflection.drawImage(canvas, 0, 0, canvas.width, canvas.height * SHORE,
      0, 0, mirror.width, mirror.height);
    const top = height * SHORE;
    const depth = standalone ? height - top : height * .075;
    const rows = mirror.height;
    const stripe = depth / rows;
    const pieces = standalone ? Math.min(8, Math.ceil(width / 176) + 2) : 2;
    const ratio = mirror.width / width;
    const fade = standalone ? 1 : ease(clamp((Math.min(time, DURATION - time) - .94) * 3));
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, width, depth);
    ctx.clip();
    for (let i = 0; i < rows; i++) {
      const p = (i + .5) / rows;
      const v = i * (2 - .66 * p);
      const y = top + i * stripe;
      const horizon = (rows - 1) * (1 - p * (standalone ? depth / top : 1));
      const strength = fade * (standalone ? .49 - .22 * p : .57 * clamp((1 - p) * 7));
      let start = 0;
      for (let j = 0; j < pieces; j++) {
        const end = j === pieces - 1 ? width
          : width * (j + 1 + .31 * Math.sin(i * 7.23 + j * 11.31)) / pieces;
        const q = (start + end) / (2 * width);
        const a = Math.sin(1.17 * v + q * 17 - time * 2.23);
        const b = Math.sin(.37 * v - q * 9 + time * 1.67);
        const c = Math.sin(4.91 * v + q * 36 + time * 3.14);
        const dy = (a + .68 * b + .38 * c) * (1.3 + p * rows * .042);
        const dx = (b + c * .46) * scale * (1.6 + 11 * p);
        const source = Math.max(0, Math.min(rows - 1, horizon + dy));
        ctx.globalAlpha = strength * (.82 + .31 * c + .26 * a);
        ctx.drawImage(mirror, (start + dx) * ratio, source, (end - start) * ratio, 1,
          start, y, end - start + .15, stripe + .2);
        start = end;
      }
    }
    ctx.restore();
  }

  // 斜对着爆点的细小波面反出狭长的光斑，波峰移动时各自明灭。
  function highlights(time, lamp, intensity) {
    const top = height * SHORE;
    const depth = height - top;
    const center = (top - lamp.y) / depth;
    const span = Math.max(.12, lamp.r / depth);
    for (let i = 0; i < 74; i++) {
      const p = (i + .5 + .38 * Math.sin(i * 6.26 + time * 1.8)) / 74;
      const tilt = Math.sin(i * 22.36 + time * 2.18) + Math.sin(i * 8.6 - time * 1.46) * .34;
      const distance = (p - center) / (span + .32);
      const brightness = (.52 + .48 * Math.sin(i * 5.13 + time * 3.46)) ** 3;
      const alpha = intensity * brightness * .42 / (1 + distance * distance * 4);
      if (alpha < .022) continue;
      const drift = tilt * (lamp.r * .22 + p * scale * 18);
      light(lamp.x + drift, top + depth * p, scale * (4 + p * (13 + 9 * brightness)),
        lamp.color, alpha, false, scale * (.69 + p * 1.24));
    }
  }

  function lightLandscape(time) {
    const left = sceneScroll.scrollLeft;
    const fullWidth = Math.max(1, scene.clientWidth);
    lawn.clearRect(0, 0, field.width, field.height);
    const power = lights.reduce((sum, lamp) => sum + lamp.strength, 0);
    const exposure = 3.2 / Math.max(3.2, power);
    const radius = field.width * width / fullWidth;
    const riverLights = [];
    for (const lamp of lights) {
      const { x, y, color, strength } = lamp;
      const glow = sprite(color, true);
      const center = (left + x) / fullWidth;
      const cx = center * field.width;
      const altitude = (height * SHORE - y) / height;
      const intensity = strength * exposure / (1 + altitude * altitude * 3.2);
      const r = radius * (standalone ? .059 + .37 * lamp.r / width : .22 + altitude * .52);
      lawn.globalAlpha = Math.min(.52, .44 * intensity);
      lawn.drawImage(glow, cx - r, -.69 * field.height, r * 2, 1.91 * field.height);
      lawn.globalAlpha = .19 * intensity;
      lawn.drawImage(glow, cx - r * .58, -.34 * field.height, r * 1.16, .81 * field.height);
      if (standalone) {
        if (intensity > .055) highlights(time, lamp, intensity);
      } else {
        light(x, height * (SHORE + .037), width * .19, color, .18 * intensity, true, height * .061);
        riverLights.push({ x: center, color, strength: intensity });
      }
    }
    if (!still && river) {
      riverLights.sort((a, b) => b.strength - a.strength);
      river.setFireworkLights(riverLights.slice(0, 5));
    }
  }

  function draw(time) {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    lights.length = 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height * SHORE);
    ctx.clip();
    for (const star of stars) {
      const alpha = .42 + .28 * Math.cos(time * 1.7 + star.phase);
      light(star.x * width, star.y * height, star.size * 1.6 * scale, '#b8d7ff', alpha);
    }
    for (const event of program.fountains) {
      const age = time - event.at;
      if (age >= 0 && age < 5.4) trails.fountain(event, age, emit);
    }
    for (const shell of program.shells) {
      const age = time - shell.at;
      if (age < -shell.flight) continue;
      if (age > shell.life) {
        shell.sparks = null;
        continue;
      }
      const { x, y, launchX } = shell.position;
      rocket(age, shell.flight, launchX, x, y);
      if (age >= 0) trails.burst(shell, age, emit);
    }
    drawGreeting(time);
    const greetingLight = clamp((time - WISH.at) * 2) * clamp(SCATTER_AT + 1 - time);
    smoke.draw(ctx, time, program, lights, .91 - .45 * greetingLight);

    // 对岸山体在烟花前方，先遮去被山脊挡住的光，再把可见的夜空映进水里。
    if (shoreMask?.width) {
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(shoreMask, 0, height * (SHORE - .16), width, height * .16);
    }
    ctx.restore();
    drawMirror(time);
    lightLandscape(time);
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
    mirror.height = standalone ? Math.min(188, Math.ceil(height * .235)) : Math.min(84, Math.max(24, Math.ceil(height * .088)));
    reflection.globalCompositeOperation = 'copy';
    field.width = Math.min(640, Math.ceil(scene.clientWidth * .5));
    field.height = Math.min(160, Math.ceil(height * .18));
    lawn.globalCompositeOperation = 'lighter';
    smoke.resize(width, height * SHORE);
    program.breeze = program.wind * Math.min(width, height);
    // 爆点与烟雾共用屏幕坐标。祝福出现时两侧各留一条独立花道。
    for (const shell of program.shells) {
      const limit = shell.flank ? .096 : shell.x === .5 ? .456 : .222;
      const radius = Math.min(shell.size * height, shell.size * width * 1.66, width * limit);
      const margin = radius * 1.05 + 3;
      const x = Math.max(margin, Math.min(width - margin, width * shell.x));
      const y = height * (stacked && shell.flank ? .315 : shell.y);
      const launchX = x + (width * .5 - x) * .075 + shell.launch * Math.min(width, height);
      shell.position = { x, y, radius, launchX };
    }
    trails = createTrails({ width, height, shore: height * SHORE, scale, wind: program.breeze, light, glint });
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
    if (!standalone) scene.style.translate = '';
    canvas.hidden = true;
    canvas.width = canvas.height = 1;
    mirror.width = mirror.height = field.width = field.height = 1;
    greeting.textContent = '';
    if (document.activeElement === skip || document.activeElement === sound) menu.focus({ preventScroll: true });
    audio.stop();
    skip.hidden = true;
    program = null;
    if (!watchers?.firstChild || !portrait) outfit = undefined;
  }

  function tick(now) {
    frameId = requestAnimationFrame(tick);
    const dt = frames.tick(now, still ? 4 : 60);
    if (dt === null) return;
    elapsed += Math.min(.25, dt);
    if (elapsed >= (still ? 8 : DURATION)) return stop();
    if (still) return;
    audio.tick(elapsed);
    if (elapsed < 1.25 || elapsed > DURATION - 1) {
      // 先暗下天空再抬高视角，白天也看不到原画顶边。
      const amount = Math.min(elapsed, DURATION - elapsed);
      canvas.style.opacity = ease(clamp(amount * 2));
      if (!standalone) scene.style.translate = '0 ' + SKY_LIFT * 100 * ease(clamp((amount - .43) / .57)) + '%';
    }
    draw(elapsed);
  }

  function syncPause() {
    if (!playing) return;
    cancelAnimationFrame(frameId);
    frames.reset();
    if (isPaused()) return audio.pause();
    if (canvas.hidden) {
      frame.classList.add('new-year-show');
      frame.classList.toggle('has-watchers', Boolean(watchers?.firstChild));
      canvas.style.opacity = still ? 1 : 0;
      if (still && !standalone) scene.style.translate = '0 ' + SKY_LIFT * 100 + '%';
      canvas.hidden = skip.hidden = false;
      sizes.observe(frame);
      resize();
    }
    frameId = requestAnimationFrame(tick);
  }

  function play(replay = false) {
    if (playing) return;
    playing = true;
    // 减弱动态效果时自动开场只展示静态祝福，主动点燃才播放整场。
    still = reducedMotion.matches && !replay;
    program = score(standalone);
    if (!still) audio.start(program, replay);
    elapsed = 0;
    // 小院在当前视野落座，横向逛到右岸时人物也能留在画面里。
    if (!standalone) {
      const center = (sceneScroll.scrollLeft + frame.clientWidth / 2) / Math.max(1, scene.clientWidth);
      watchers.style.left = clamp(center) * 100 + '%';
    }
    dress();
    syncPause();
    if (replay) skip.focus({ preventScroll: true });
  }

  skip.addEventListener('click', stop);
  document.addEventListener('keydown', event => {
    if (playing && event.key === 'Escape' && !isPaused()) stop();
  });
  document.addEventListener(standalone ? 'visibilitychange' : 'garden:pause', syncPause);
  reducedMotion.addEventListener('change', stop);
  window.addEventListener('pagehide', stop);
  return { play, stop, dress, get playing() { return playing; } };
}
