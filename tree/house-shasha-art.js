import { shashaImage } from './shasha-art.js?v=1.1.1';
import { CLOTH_COLORS, HAIR_COLORS } from './house-outfit.mjs?v=1.0.1';

// 在小屋原画 (462, 354) 起的局部坐标里标骨点。汉服沿用原来 104 × 156 的第一帧。
// 每条骨头记录原画上的起点和终点，IK 只旋转裁出的部件，不拉伸五官或衣料。
const legs = [
  [[35, 97], [35.5, 120], [33.3, 139.2]],
  [[47, 97], [47.5, 119], [45.3, 137.6]],
];
const teaArms = [
  [[28.6, 61], [28.3, 76.4], [39.9, 70.7]],
  [[48, 57.3], [52.5, 76.4], [59.8, 68.2]],
];
const robeArms = [
  [[31.3, 56.7], [28.3, 73], [23.5, 90]],
  [[51.2, 56.3], [54.1, 73], [59.7, 89]],
];

// 亮度曲线把布料中间色映到选色，原画的高光、褶皱和边线按原来的明暗次序保留。
function colorFilter(id, hex, middle) {
  const curves = ['R', 'G', 'B'].map((channel, i) => {
    const value = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
    const table = Array.from({ length: 13 }, (_, j) => {
      const grey = j / 12;
      const c = grey < middle ? value * (grey / middle) ** 1.32
        : value + (1 - value) * (grey - middle) / (1 - middle);
      return c.toFixed(3);
    });
    return `<feFunc${channel} type="table" tableValues="${table.join(' ')}"/>`;
  }).join('');
  return `<filter id="${id}" filterUnits="userSpaceOnUse" x="-8" y="-5" width="90" height="164" color-interpolation-filters="sRGB">
    <feColorMatrix type="saturate" values="0"/><feComponentTransfer>${curves}</feComponentTransfer>
  </filter>`;
}

function pin(style, color) {
  if (style === 'none') return '';
  const jewel = '<circle r="1.35" fill="#f9d27e" stroke="#ab682e" stroke-width=".36"/><circle cx="-.36" cy="-.36" r=".52" fill="#fffbd6"/>';
  const shape = style === 'bow'
    ? '<path d="M0 0Q-7-6-6-1L-5 3Q-3 4 0 1Q5 6 6 1L6-3Q5-5 0 0M-1 1L-5 8L-2 7L0 3L2 7L5 8L1 1Z"/>'
    : style === 'leaf'
      ? '<path d="M0 1C-2-2-8-1-6-5L-4-6L-2-5L-2-7Q2-9 5-5L2-3ZM0 0Q4-3 7 0L7 3L4 3L4 5Q1 4 0 0"/><path d="M0 0Q-2-5-4-5M0 0L5 2" stroke="#fff5ae" fill="none"/>'
      : Array.from({ length: 5 }, (_, i) => `<ellipse cy="-2.5" rx="1.9" ry="3.1" transform="rotate(${72 * i})"/>`).join('');
  return `<g transform="translate(21 27) rotate(-21)" fill="${color}" stroke="#814629" stroke-width=".4">
    ${shape}${jewel}<path d="M0 1L-2 8" stroke="#d9a968"/><circle cx="-2" cy="8" r=".9" fill="#fff5d1"/>
  </g>`;
}

export function shashaLayers(outfit, hanfu) {
  const robe = outfit.top === 'robe';
  const petals = outfit.skirt === 'petals';
  const silk = outfit.shoes === 'silk';
  let defs = '<svg id="ss-tea" width="72" height="156" viewBox="462 354 72 156" overflow="hidden"><use href="#hr-furniture"/></svg>';
  if (hanfu || robe || petals || silk) {
    defs += `<svg id="ss-silk" x="-13" y="2" width="104" height="156" viewBox="0 0 240 360" overflow="hidden">
      <image href="${shashaImage('walk', 'shasha-hanfu')}" width="1440" height="360"/>
    </svg>`;
  }

  function piece(id, path, source = 'tea') {
    defs += `<clipPath id="ss-cut-${id}"><path d="${path}"/></clipPath>`;
    return `<g clip-path="url(#ss-cut-${id})"><use href="#ss-${source}"/></g>`;
  }

  function dye(part, original, grey) {
    const color = outfit[part + 'Color'];
    if (color === original) return art => art;
    const palette = part === 'hair' ? HAIR_COLORS : CLOTH_COLORS;
    const id = 'ss-tint-' + part;
    defs += colorFilter(id, palette[color][1], grey);
    return art => `<g filter="url(#${id})">${art}</g>`;
  }
  const hair = dye('hair', 'ink', .2);
  const top = dye('top', robe ? 'milk' : 'gold', robe ? .87 : .64);
  const skirt = dye('skirt', petals ? 'rose' : 'cocoa', petals ? .64 : .29);
  const shoe = dye('shoe', silk ? 'rose' : 'cocoa', silk ? .69 : .21);

  // 脸、耳朵和脖子保持原色。染发只作用于发丝，闭眼遮片对齐原图的眼睛。
  const portrait = hanfu ? 'silk' : 'tea';
  const hairline = hanfu
    ? 'M12 35V5H64V41L59 46L48 53L40 51L30 57L22 51L13 52Z'
    : 'M14.3 36C13.9 26 12.7 18.2 22 11C30 4 42 5.7 50 11C59 16 59 28 59.6 36.8L56.7 33L58.6 41Q56 48 44 50L33.7 48.5L14 50Q9 46 14.3 36Z';
  const skin = hanfu
    ? 'M32 37Q33 29 34 27L35 30Q36 16 46 19Q56 18 57 34Q62 30 59 38L57 40Q57 46 46 49.5Q34 49 32 43Z'
    : 'M28.7 34Q29.5 32 35 28Q40.5 24 43 16C50 18 55 27 55 34Q57 45 43 49Q35 49 29 43L27 41Q26 46 21 41Q18 37.4 23 36L27 40Z';
  const back = hanfu
    ? 'M16 30H26L34 48L30 56L26 70L19 81L8 82V50ZM48 47L59 37L67 62V77L59 76L52 56Z'
    : 'M14.6 33L30 41L36 48L34 53L27 58L26 81L22 84L19 82L17 84L14 78L11 80Q5 78 9 72L11 69C1 62 9 60 13 51Q10 46 14.6 33ZM41 49L55 42L58 41Q55 47 61.2 56L62 62L65 63L63 68L60.7 82L56 83L53 58L42 52Z';
  const backHair = outfit.hair === 'buns' ? '' : hair(piece('waves', back, portrait));
  if (outfit.hair === 'bob') {
    defs += '<clipPath id="ss-bob"><path d="M4 21H66V56Q58 62 40 56Q22 63 4 58Z"/></clipPath>';
  }
  const buns = outfit.hair === 'buns' ? [16, 55].map((x, i) =>
    `<g transform="translate(${x} ${i ? 14 : 16}) rotate(${i ? 18 : -23})">
      <circle r="9.6" fill="${HAIR_COLORS[outfit.hairColor][1]}" stroke="#402c28"/>
      <path d="M-8 1Q-1-11 8-3M-6 5Q0-5 8-4" stroke="#fff0d9" opacity=".23" stroke-width="1.4"/>
    </g>`).join('') : '';
  const eyes = hanfu ? [[38, 35.6], [52.5, 34.5]] : [[36, 35.5], [50.6, 33.1]];
  const blink = eyes.map(([x, y]) => `<g transform="translate(${x} ${y}) rotate(-7)">
    <ellipse rx="5.7" ry="4.35" fill="${hanfu ? '#ffe1cf' : '#ffe5bf'}"/>
    <path d="M-3.4 0Q-.5 2.7 3.3-.25" stroke="#503125" stroke-width="1.05"/>
  </g>`).join('');
  const frontLock = hanfu && outfit.hair !== 'buns'
    ? piece('lock', 'M29 39Q35 49 37 60L33 66L34 61L28 52Z', portrait) : '';
  const head = `<g id="ss-head">${buns}${hair(piece('head', hairline, portrait) + frontLock)}
    ${outfit.hairColor === 'ink' ? '' : piece('face', skin, portrait)}
    <g id="ss-blink" display="none">${blink}</g>${pin(outfit.pin, CLOTH_COLORS[outfit.pinColor][1])}
  </g>`;

  // 衣服和手臂之间原先被茶杯挡住的地方只补里衬，肘腕活动时不会露出地板。
  const collar = piece('neck', 'M35 46.5L41 48L44 55L41 58L35 56L33 53Z');
  const jacket = robe
    ? `<path d="M32 55L39 50L47 51L52 58L51 70L32 70Z" fill="#fde7d8"/>
       ${piece('robe', 'M34 53L39 49H47L52 54L53 61L51 70.5H32L31 59Z', 'silk')}`
    : `<path d="M25 63L29 57L34 53L44 53L51 56L55 84Q44 90 28 85Z" fill="#c98947" stroke="#724621" stroke-width=".9"/>
       <path d="M28 70Q39 67 49 63L54 83L30 84Z" fill="#d8a15e"/>
       ${piece('coat', 'M29 57L34 53L43 53Q49 54 52 60L45 63L39 68L32 72ZM27 82Q37 81 46 74L54 77L55 85Q40 90 28 85Z')}
       <path d="M37 65L40 85" stroke="#845725" stroke-width=".6" opacity=".65"/>`;
  const sailor = outfit.top === 'sailor' ? `
    <path d="M28 58L33 53L41 60L45 53L51 56L41 66Z" fill="#35415c" stroke="#3e3036" stroke-width=".65"/>
    <path d="M31 58L41 64L48 56" stroke="#fff1cb" stroke-width=".9"/>
    <path d="M41 64L36 67L39 70L41 67L44 70L46 66Z" fill="#903841" stroke="#713135" stroke-width=".55"/>` : '';
  const waist = robe && !petals ? `
    <path d="M31 70H51L53 87H29Z" fill="#f3daca" stroke="#815140" stroke-width=".7"/>
    <path d="M31 70Q41 73 51 70V74Q41 77 31 74Z" fill="#bc7a6c"/>` : '';
  const shorts = outfit.skirt === 'shorts';
  const hem = petals
    ? `<path d="M34 71L51 71L59 112L22 112Z" fill="#c28282" stroke="#965e5c"/>
       <path d="M35 74L24 103L18 123L59 124L50 73Z" fill="#ecadab"/>
       ${piece('petals', 'M35.1 69.6Q42 71.3 51.2 69.5L55.5 96L57.4 98L61 98L66 133H12L18 98L25 99L31.3 94Z', 'silk')}`
    : shorts
      ? `<path d="M28 85H55L57 105Q50 108 42 106L41 99L39 106Q32 108 24 105Z" fill="#503832" stroke="#38241e"/>
         ${piece('shorts', 'M28 85Q41 89 55 85L57 104L42 105L41 98L39 105L25 104Z')}
         <path d="M25 103L39 104M42 104L57 103M41 89V99" stroke="#b9a18e" stroke-width=".65"/>`
      : piece('pleats', 'M28 84Q40 87.4 55 84L59.5 108Q56 114 39 113.8Q30 113.8 22.2 109Z');
  const body = `<g id="ss-body">
    <g id="ss-hem">${skirt(hem)}</g>
    ${collar}${top(jacket + waist)}${sailor}
  </g>`;

  function leg(i) {
    const x = i ? 46 : 34;
    const thigh = piece('thigh' + i, i
      ? 'M42 112L50.7 112L50 125H41.5Z' : 'M31 112L39.6 113L38 126H29Z');
    const calf = piece('calf' + i, i
      ? 'M41.8 121L49.9 121L48.7 139L42 140Z' : 'M29.6 122L38 122L37 140L30 142Z');
    const sock = `<path d="M${x - 4} 119h8l-1 20h-6Z" fill="#fff1d6"/>`;
    const slipper = silk
      ? `<g transform="translate(${i ? '-1.3 1.5' : '-2.4 2.5'})">${piece('silk' + i, i
        ? 'M41.5 134Q48 141 51 135L56 146H42Z' : 'M31 134.4Q36 141 41.5 136L42 146H29Z', 'silk')}</g>`
      : piece('shoe' + i, i
        ? 'M41.4 136.5L44 138L48 136.7Q55 136 57.7 144Q55 150 44.3 146L41 143Z'
        : 'M29.7 137.3L32.4 140.4L37 138L40.6 139.7L44.4 145.2Q45 152 34 148.5L28 145Q26.8 141 29.7 137.3Z');
    const boot = outfit.shoes === 'boots'
      ? `<path d="M${x - 5} 129q4 1.5 10 0l-1 13h-8Z" fill="#372620" stroke="#26191b"/>
         <path d="M${x - 5} 131h10" stroke="#cfab77" stroke-width="1.3"/>` : '';
    return `<g class="ss-leg">
      <g class="ss-upper"><path d="M${x - 4} 98h9v23h-9Z" fill="#f6c897"/>${thigh}</g>
      <g class="ss-lower">${sock}${calf}${boot ? shoe(boot) : ''}</g>
      <g class="ss-end">${shoe(slipper)}</g>
    </g>`;
  }

  function sleeve(i) {
    const source = robe ? 'silk' : 'tea';
    const upper = robe
      ? ['M26 71Q28 60 31 55L35.5 59L35 76L24 76Z', 'M49 54Q54 55 55 62L60 77L52 78L51 69Z']
      : ['M23 76Q23 62 27.6 58L31 61L33 72L31 77Z', 'M46 58Q50 55 53 60L47 62Z'];
    const lower = robe
      ? ['M26 70L35 71Q34.5 83 31 93.5L17.5 87L24 75Z', 'M52 70L58 70L65 85L56 92Z']
      : ['M23 75Q28 72 32 71L39 68L41 74Q31 84 25.5 80Q23 79 23 75Z', 'M58 72L62 70L63 72Q64 78 56 78Z'];
    const hand = robe
      ? ['M21 88L28 92Q26 100 21 97Q17 95 21 88Z', 'M56 92L63 87Q66 94 61 97Q57 98 56 92Z']
      : ['M38.6 69L43.5 65Q47 64 47 69Q47 73 40.4 74Z', 'M58 64Q63 65 62.4 72L59 73Z'];
    const [[ax, ay], [bx, by], [cx, cy]] = (robe ? robeArms : teaArms)[i];
    const cloth = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${robe ? '#f1d3c5' : '#bb7e44'}" stroke-width="7.5"/>`;
    return `<g class="ss-arm">
      <g class="ss-upper">${top(cloth(ax, ay, bx, by) + piece('upper' + i, upper[i], source))}</g>
      <g class="ss-lower">${top(cloth(bx, by, cx, cy) + piece('lower' + i, lower[i], source))}</g>
      <g class="ss-end">${piece('hand' + i, hand[i], source)}</g>
    </g>`;
  }
  const cup = robe ? '' : `<g id="ss-cup">
    <path d="M44 63Q47 60 56 61L57 74Q50 78 44 73Z" fill="#ffeac1"/>
    ${piece('mug', 'M43 64Q50 58 58.7 62L58 74Q54 78 46 75L46.8 69L44 67Z')}
    <path d="M53 59q-1.4-2 0-4t0-3" stroke="#fff7db" stroke-width=".85" opacity=".62"/>
  </g>`;
  const image = `<ellipse id="ss-shadow" cx="40" cy="148" rx="27" ry="6.3" fill="url(#hr-shadow)"/>
    <g id="ss-hair"${outfit.hair === 'bob' ? ' clip-path="url(#ss-bob)"' : ''}>${backHair}</g>
    ${leg(1)}${leg(0)}${body}${sleeve(1)}${cup}${sleeve(0)}${head}`;
  return { defs, image, legs, arms: robe ? robeArms : teaArms };
}
