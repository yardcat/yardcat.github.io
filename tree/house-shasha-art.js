import { CLOTH_COLORS, HAIR_COLORS } from './house-outfit.mjs?v=1.1.0';

// 坐标沿用小屋原画 (462, 354) 起的骨点。两侧依次为肩、肘、腕或髋、膝、踝。
const legs = [
  [[35, 97], [35.5, 120], [33.3, 139.2]],
  [[47, 97], [47.5, 119], [45.3, 137.6]],
];
const teaArms = [
  [[28.6, 61], [28.3, 76.4], [39.9, 70.7]],
  [[48, 57.3], [52.5, 76.4], [59.8, 68.2]],
];
const freeArms = [
  [[29, 58], [26, 74], [22, 90]],
  [[51, 58], [54, 74], [59, 90]],
];

function image(id, x, y, width, height) {
  const url = new URL(`./yard-art/shasha-room/layers/${id}.webp?v=1`, import.meta.url);
  return `<image href="${url.href}" x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="none"/>`;
}

// 染色只作用于底料。按原图中间调映射色卡，保留暗缝、高光与绣纹。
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
  return `<filter id="${id}" color-interpolation-filters="sRGB">
    <feColorMatrix type="saturate" values="0"/><feComponentTransfer>${curves}</feComponentTransfer>
  </filter>`;
}

// 同一纹章在发饰、胸针、裙边和靴扣上分别使用，不从整套预设读取颜色。
const motifs = {
  magic: Array.from({ length: 5 }, (_, i) => `<path transform="rotate(${i * 72})" d="M0 0C-5-4-3-9 0-6C3-9 5-4 0 0Z"/>`).join(''),
  moon: '<path d="M3-7A7.5 7.5 0 1 0 7 4A6.6 6.6 0 0 1 3-7Z"/>',
  lotus: '<path d="M0 5Q-8 4-8-3Q-2-2 0 5Q2-2 8-3Q8 4 0 5Z"/><path d="M0 5Q-6-2 0-9Q6-2 0 5Z"/>',
  fox: '<path d="M0 7C-8 4-6-1-4-4L-3 0Q1-3 0-9Q6-5 4 1L6-2Q8 4 0 7Z"/>',
  archer: '<path d="M0-9L2-2L7 0L2 2L0 9L-2 2L-7 0L-2-2Z"/>',
};
function emblem(kind, x, y, scale, color = '#ffe1a0') {
  return `<g transform="translate(${x} ${y}) scale(${scale})" fill="${color}" stroke="#8e542e" stroke-width=".65">
    ${motifs[kind]}<circle r="1.65" fill="#ffc66b"/><circle cx="-.5" cy="-.5" r=".7" stroke="none" fill="#fffbe6"/>
  </g>`;
}

function pin(style, color, tint) {
  if (style === 'none') return '';
  if (style === 'fox') return [0, 1].map(i => `<g transform="translate(${i ? 55 : 21} 15) scale(${i ? -1 : 1} 1)">
    <path d="M-5 5Q-9-5-8-15Q2-12 7-3L2 1Z" fill="${color}" stroke="#703041" stroke-width=".7"/>
    <path d="M-4 1L-6-11Q0-7 3-3L0-4L1-2L-3-3Z" fill="#ffeee1"/>${emblem('fox', -3, 2, .38)}
  </g>`).join('');
  if (style === 'crescent') return `<path d="M19 21Q36 27 45 24L57 18" stroke="${color}" stroke-width="1.3"/>
    ${emblem('moon', 44, 24, .63, color)}<path d="M44 25l1.2 2-1.2 2-1.2-2Z" fill="#9ae9ed"/>`;
  if (style === 'star') return `<path d="M22 17L18 6L27 11L34 1L39 10L49 5L46 14Z" fill="${color}" stroke="#c98a42" stroke-width=".9"/>
    <path d="M22 15L46 12" stroke="#fff1aa" stroke-width="1.2"/>${emblem('archer', 34, 11, .85)}`;
  if (style === 'lotus') return `<path d="M12 14L29 24M19 20L17 33M22 21L21 30" stroke="#edc377" stroke-width=".85"/>
    <circle cx="17" cy="33" r="1.5" fill="${color}"/>${emblem('lotus', 21, 19, 1, color)}`;
  const [natural, mid] = { bow: ['rose', .35], leaf: ['gold', .74], bloom: ['milk', .86] }[style];
  return tint('pin', natural, mid)(image('pin-' + style, 12, 15, 15, style === 'bow' ? 12 : 14));
}

// 袖子和腿各取同一张原画的相邻两段。裁口稍有重叠，屈肘时用圆形关节覆盖内角。
function segment(a, b, content) {
  const angle = Math.atan2(a[0] - b[0], b[1] - a[1]) * 180 / Math.PI;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return `<g transform="translate(${a.join(' ')}) rotate(${angle})">${content(length)}</g>`;
}
function slice(id, x, y, w, h, start, range) {
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 ${start} 100 ${range}" preserveAspectRatio="none" overflow="hidden">
    ${image(id, 0, 0, 100, 100)}
  </svg>`;
}

export function shashaLayers(outfit, hanfu) {
  const { hair, pin: ornament, top, skirt, shoes } = outfit;
  const color = part => CLOTH_COLORS[outfit[part + 'Color']][1];
  let defs = '';
  function tint(part, natural, middle) {
    const choice = outfit[part + 'Color'];
    if (choice === natural) return art => art;
    const id = 'ss-tint-' + part;
    const palette = part === 'hair' ? HAIR_COLORS : CLOTH_COLORS;
    defs += colorFilter(id, palette[choice][1], middle);
    return art => `<g filter="url(#${id})">${art}</g>`;
  }
  function clip(id, path, art) {
    defs += `<clipPath id="ss-${id}"><path d="${path}"/></clipPath>`;
    return `<g clip-path="url(#ss-${id})">${art}</g>`;
  }

  // 脸型跟随原来的院服，不随染色切换。按两张高清原图的像素坐标保护皮肤和五官。
  const dyeHair = tint('hair', 'ink', hanfu ? .19 : .22);
  const portrait = image(hanfu ? 'head-ink' : 'head-brown', 0, 0, 595, 602);
  const skin = hanfu
    ? 'M236 316Q225 257 248 207Q290 113 372 139Q452 114 501 259L510 314Q548 282 546 343Q542 382 510 397L501 422Q484 480 382 510Q246 512 202 441Q178 320 222 222L220 321L224 347Z'
    : 'M232 340Q368 247 384 125Q491 145 524 301L530 399Q533 479 392 513Q294 515 232 461ZM209 450Q203 354 145 379Q99 407 151 454Q185 474 209 450Z';
  const face = outfit.hairColor === 'ink' ? portrait : dyeHair(portrait) + clip('skin', skin, portrait);
  const cut = hair === 'buns' || hair === 'twintail'
    ? 'M0 0H595V375Q565 497 385 520Q93 526 0 369Z'
    : 'M0 0H595V456Q577 565 515 590L525 454Q380 581 216 473L258 591Q44 578 0 437Z';
  const buns = hair === 'buns' ? dyeHair(image('bun-left', 9, 3, 18, 18) + image('bun-right', 46, 2, 18, 18)) : '';
  const eyes = hanfu ? [[268, 343], [457, 331]] : [[300, 360], [483, 333]];
  const blink = eyes.map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(-7)">
    <ellipse rx="${i ? 45 : 58}" ry="46" fill="#ffdbc4"/><path d="M-34-1Q0 24 32-4" stroke="#503125" stroke-width="10"/>
  </g>`).join('');
  const head = `<g id="ss-head">${buns}<g transform="translate(11.5 6) scale(.085)">
    ${clip('portrait', cut, face)}<g id="ss-blink" display="none">${blink}</g></g>
    ${pin(ornament, color('pin'), tint)}</g>`;
  const tails = hair === 'twintail';
  const backHair = hair === 'long' || tails ? [-1, 1].map(side => `<g transform="translate(37 0) scale(${side} 1)">
    <path fill="${HAIR_COLORS[outfit.hairColor][1]}" stroke="#422c31" stroke-width=".6" d="${tails
      ? 'M18 23C40 17 33 52 40 66Q44 82 31 88Q36 82 33 75Q28 84 23 82C32 71 11 44 18 23Z'
      : 'M4 27L22 29C25 60 37 62 29 82Q24 89 19 84L21 81Q10 88-2 78Z'}"/>
    <path d="${tails ? 'M24 30C33 42 25 49 36 70M22 36Q22 49 27 59' : 'M18 41C19 65 32 68 25 80M14 48Q16 71 21 76'}" stroke="#fff1ce" opacity=".2" stroke-width="1.3"/>
  </g>`).join('') : '';

  const tea = top === 'coat' || top === 'sailor';
  const arms = tea ? teaArms : freeArms;
  const wrap = ['robe', 'lotus', 'fox', 'magic'].includes(top);
  const sailor = top === 'sailor' || top === 'moon';
  const dyeTop = tint('top', wrap ? 'milk' : 'gold', wrap ? .85 : .65);
  const jacket = wrap ? image('robe-body', 25, 50, 31, 31)
    : image(sailor ? 'sailor-body' : 'coat-body', 25, 50, 31, 41);
  const trim = {
    magic: () => `<path d="M28 57Q34 55 41 65Q48 55 54 57L50 65Q47 69 41 66Q36 69 31 65Z" fill="#fff9ec" stroke="#cf8695" stroke-width=".6"/>
      ${image('pin-bow', 33, 62, 17, 14)}${emblem(top, 41.5, 67, .55, '#ffd4df')}`,
    moon: () => `<path d="M28 58L46 66L54 58L52 64L46 70L30 64Z" fill="#304979" stroke="#ffedc1" stroke-width=".8"/>
      ${image('pin-bow', 38, 64, 16, 13)}${emblem(top, 46, 69, .5)}`,
    lotus: () => `<path d="M33 55L41 66M50 54L33 80" stroke="#226460" stroke-width="3"/>
      <path d="M33 54L41 65M51 54L34 80" stroke="#f7d784" stroke-width=".8"/>${emblem(top, 46, 71, .57)}`,
    fox: () => `<path d="M28 54L41 64L54 54L49 65L41 72L33 65Z" fill="#702a4b" stroke="#ffdcaa" stroke-width=".8"/>
      <path d="M32 60L41 68L50 60" stroke="#fff3de"/>${emblem(top, 41, 67, .64)}`,
    archer: () => `<path d="M29 55L54 77M51 55L30 80" stroke="#3c2940" stroke-width="3.6"/>
      <path d="M29 55L54 77M51 55L30 80" stroke="#f3ce75" stroke-width=".8"/>${emblem(top, 41, 66, .77, '#a6f3ff')}`,
  };
  const belt = wrap ? `<path d="M27 76Q41 80 54 76L55 86Q41 90 26 86Z" fill="${color('top')}" stroke="#76443b" stroke-width=".6"/>
    <path d="M28 79Q41 83 53 79M27 84Q41 88 54 84" stroke="#ffda97" stroke-width=".7"/>` : '';
  const petals = ['petals', 'lotus', 'magic'].includes(skirt);
  const dyeSkirt = tint('skirt', petals ? 'rose' : 'cocoa', petals ? .67 : .29);
  const long = skirt === 'lotus' || skirt === 'petals';
  const fabric = petals
    ? clip('petals', long ? 'M27 79H55L71 134H9Z' : 'M27 79H55L71 115H9Z', image('skirt-petals', 10, 78, 61, long ? 57 : 37))
    : skirt === 'shorts' ? image('shorts', 22, 82, 37, 31)
      : image('skirt-pleats', 17, 81, 47, skirt === 'archer' ? 31 : 36);
  const panels = {
    magic: () => `<path d="M26 85Q40 90 55 85L66 103Q61 110 55 105Q48 114 41 107Q34 114 27 105Q21 110 15 103Z" fill="#ffb3cd" fill-opacity=".46" stroke="#fff6da" stroke-width="1.2"/>
      ${[25, 36, 47, 58].map((x, i) => emblem(skirt, x, i === 0 || i === 3 ? 101 : 105, .35, '#fff6ee')).join('')}`,
    moon: () => `<path d="M21 106Q41 116 60 106M22 103Q41 113 59 103" stroke="#fff2ca" stroke-width=".95"/>${emblem(skirt, 42, 99, .67)}`,
    lotus: () => `<path d="M28 86Q32 112 16 127Q34 123 41 92Q46 118 65 127Q51 108 54 86Z" fill="#58bcae" fill-opacity=".55" stroke="#e5b857" stroke-width=".75"/>
      ${emblem(skirt, 41, 119, .9, '#8ad0bc')}<path d="M36 92L30 115M45 92L52 115" stroke="#fff1c6"/>`,
    fox: () => `<path d="M27 85L54 85L64 112L53 106L48 119L41 104L34 119L28 106L17 112Z" fill="#641e42" fill-opacity=".6" stroke="#ffd79e" stroke-width=".85"/>
      ${emblem(skirt, 41, 97, .72, '#ffbe93')}`,
    archer: () => `<path d="M27 86L55 86L63 117L53 110L47 96L21 106Z" fill="#254067" fill-opacity=".67" stroke="#f7d880" stroke-width=".9"/>
      <path d="M26 101L54 90L58 109" stroke="#9edce5"/>${emblem(skirt, 52, 94, .54)}`,
  };
  // 颈部盖住上衣原图的领口底色，领饰仍在颈部前面，头部则盖住颈部上端。
  const body = `<g id="ss-body"><g id="ss-hem">${dyeSkirt(fabric)}${panels[skirt]?.() ?? ''}</g>
    ${dyeTop(jacket)}<path d="M35 45H45V56L41 60L35 55Z" fill="#f1bb99"/>${belt}${trim[top]?.() ?? ''}</g>`;

  const silk = shoes === 'silk' || shoes === 'lotus';
  const boots = !silk && shoes !== 'strap';
  const dyeShoe = tint('shoe', silk ? 'rose' : 'cocoa', silk ? .68 : .26);
  function leg(i) {
    const side = i ? 'right' : 'left';
    const [hip, knee, ankle] = legs[i];
    const upper = segment(hip, knee, len => `<path d="M-4 0H4V${len}H-4Z" fill="#f5c39f"/>
      ${slice('leg-' + side, -5.5, len - 12, 10.8, 14, 0, 45)}`);
    const lower = segment(knee, ankle, len => `<circle r="3.8" fill="#fff0d7"/>
      ${slice('leg-' + side, -4.6, -2, 10.3, len + 4, 32, 68)}`);
    // 绣花鞋的切片边缘带有邻鞋，沿两鞋之间的空白裁掉；靴子只绑定踝骨，不再叠一双搭扣鞋。
    const shoe = silk ? clip('silk-' + i, i ? 'M-6-5H11V10H-1L-6 1Z' : 'M-6-5H6.5V2L8 5V11H-6Z',
      image('shoe-silk-' + side, -7, -4, 18, 15))
      : boots ? image('boots-' + side, i ? -6.6 : -6, -6, 16, 16)
        : image('shoe-' + side, -6, -2.5, 16, 12.5);
    const cuff = shoes === 'moon' ? '<path d="M-4.5-14L0-11L4.5-14V-3H-4.5Z"/>'
      : shoes === 'fox' ? '<path d="M-5-7L0-12L5-7L4-3H-4Z"/>'
        : shoes === 'archer' ? '<path d="M-4-10L5-13L4-4H-4Z"/>' : '';
    const shoeArt = `<g fill="${color('shoe')}" stroke="#f1cc8c" stroke-width=".75">${cuff}</g>${dyeShoe(shoe)}
      ${motifs[shoes] ? emblem(shoes, 1.5, silk ? 4 : -1, .36) : ''}`;
    const ankleLayer = (name, art) => `<g id="ss-${name}-${side}"><g transform="translate(${ankle.join(' ')})">${art}</g></g>`;
    // 长裙可以盖住鞋帮、靴筒，但不能盖住朝前的鞋尖；两层共用同一个踝关节。
    return {
      bones: `<g class="ss-leg"><g class="ss-upper">${upper}</g><g class="ss-lower">${lower}</g></g>`,
      shaft: long ? ankleLayer('shaft', clip('shoe-upper-' + i, 'M-20-20H20V0H-20Z', shoeArt)) : '',
      foot: ankleLayer('foot', long ? clip('shoe-toe-' + i, 'M-20 0H20V20H-20Z', shoeArt) : shoeArt),
    };
  }

  function sleeve(i) {
    const side = i ? 'right' : 'left';
    const [shoulder, elbow, wrist] = arms[i];
    const id = (wrap ? 'robe' : 'coat') + '-sleeve-' + side;
    const width = wrap ? 18 : 12;
    const x = -width / 2 + (i ? 1 : -1);
    const upper = segment(shoulder, elbow, len => dyeTop(slice(id, x, -4, width, len + 6, 0, 56)));
    const lower = segment(elbow, wrist, len => `<circle r="3.7" fill="${color('top')}"/>
      ${dyeTop(slice(id, x + (i ? -2 : 2), -2.5, width, len + 4, 43, 57))}
      ${motifs[top] ? emblem(top, 0, len - 3.4, .32) : ''}`);
    const hand = tea ? slice('hand-fist-' + side, i ? -6 : -3, -6, 10, 10, i ? 20 : 0, i ? 80 : 100)
      : image('hand-robe-' + side, -4.3, -2, 8.6, 10.5);
    const palm = i ? hand : `<g class="ss-rest">${hand}</g><g class="ss-wave">${image('hand-open', -3, -9, 11, 11)}</g>`;
    // 远肩藏在躯干后方，捧杯或抬手时只把前臂、手腕移到前景，避免整条袖子盖住领口。
    return {
      shoulder: i ? `<g id="ss-far-shoulder">${upper}</g>` : '',
      arm: `<g class="ss-arm">${i ? '' : `<g class="ss-upper">${upper}</g>`}<g class="ss-lower">${lower}</g>
        <g class="ss-end"><g transform="translate(${wrist.join(' ')})">${palm}</g></g></g>`,
    };
  }
  const cup = tea ? `<g id="ss-cup" stroke="#814c35" stroke-width=".65">
    <path d="M45 65Q37 61 40 70L46 72" stroke-width="1.6"/>
    <path d="M44 63Q50 59 57 63L56 74Q50 78 45 74Z" fill="#ffeac1"/>
    <ellipse cx="50.5" cy="63" rx="6.5" ry="1.8" fill="#994f2a" stroke="#fff1d8"/>
    <path d="M53 59q-1.4-2 0-4t0-3" stroke="#fff7db" stroke-width=".85" opacity=".62"/>
  </g>` : '';
  const farLeg = leg(1);
  const nearLeg = leg(0);
  const farArm = sleeve(1);
  const nearArm = sleeve(0);
  // SVG 依文档顺序绘制。骨骼绑定独立于遮挡层次，同一关节可以驱动多个绘制层。
  const actor = `<ellipse id="ss-shadow" cx="40" cy="148" rx="27" ry="6.3" fill="url(#hr-shadow)"/>
    <g id="ss-hair">${backHair}</g>${farArm.shoulder}${farLeg.bones}${nearLeg.bones}${farLeg.shaft}${nearLeg.shaft}
    ${tea ? '' : farArm.arm}${body}${farLeg.foot}${nearLeg.foot}${tea ? farArm.arm : ''}${cup}${nearArm.arm}${head}`;
  return { defs, image: actor, legs, arms };
}
