import { CLOTH_COLORS } from './house-outfit.mjs?v=1.1.1';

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
  if (style === 'fox') return [0, 1].map(i => `<g transform="translate(${i ? 57 : 23} 16) scale(${i ? -1 : 1} 1)">
    <path d="M-5 5Q-9-5-8-15Q2-12 7-3L2 1Z" fill="${color}" stroke="#703041" stroke-width=".7"/>
    <path d="M-4 1L-6-11Q0-7 3-3L0-4L1-2L-3-3Z" fill="#ffeee1"/>${emblem('fox', -3, 2, .38)}
  </g>`).join('');
  if (style === 'crescent') return `<path d="M19 21Q36 27 45 24L57 18" stroke="${color}" stroke-width="1.3"/>
    ${emblem('moon', 44, 24, .63, color)}<path d="M44 25l1.2 2-1.2 2-1.2-2Z" fill="#9ae9ed"/>`;
  if (style === 'star') return `<g transform="translate(6 1) rotate(5 34 11)">
    <path d="M22 17L18 6L27 11L34 1L39 10L49 5L46 14Z" fill="${color}" stroke="#c98a42" stroke-width=".9"/>
    <path d="M22 15L46 12" stroke="#fff1aa" stroke-width="1.2"/>${emblem('archer', 34, 11, .85)}</g>`;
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

export function shashaLayers(outfit) {
  const { hair, pin: ornament, top, skirt, shoes } = outfit;
  const color = part => CLOTH_COLORS[outfit[part + 'Color']][1];
  let defs = `<filter id="ss-black-hair" color-interpolation-filters="sRGB">
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer>
      <feFuncR type="linear" slope=".76" intercept=".014"/>
      <feFuncG type="linear" slope=".76" intercept=".014"/>
      <feFuncB type="linear" slope=".76" intercept=".023"/>
    </feComponentTransfer>
  </filter>
  <radialGradient id="ss-lid" cx=".30" cy="1.15" r=".55">
    <stop stop-color="#f9ad94"/><stop offset=".48" stop-color="#fcc5a9"/><stop offset="1" stop-color="#fdd8bf"/>
  </radialGradient>
  <linearGradient id="ss-neck-skin" gradientUnits="userSpaceOnUse" x1="0" y1="49.5" x2="1" y2="58">
    <stop stop-color="#bb795e"/><stop offset=".44" stop-color="#f3bea0"/><stop offset="1" stop-color="#ffdabd"/>
  </linearGradient>`;
  const blackHair = art => `<g filter="url(#ss-black-hair)">${art}</g>`;
  function tint(part, natural, middle) {
    const choice = outfit[part + 'Color'];
    if (choice === natural) return art => art;
    const id = 'ss-tint-' + part;
    defs += colorFilter(id, CLOTH_COLORS[choice][1], middle);
    return art => `<g filter="url(#${id})">${art}</g>`;
  }
  function clip(id, path, art, rule = 'nonzero') {
    defs += `<clipPath id="ss-${id}"><path d="${path}" clip-rule="${rule}"/></clipPath>`;
    return `<g clip-path="url(#ss-${id})">${art}</g>`;
  }

  // 每款发型共用一张脸。坐标取自 1199 × 1312 的透明原画，颌线保留原画描边。
  const portrait = image('shasha-portrait', 0, 0, 1199, 1312);
  const jaw = '848 786C802 866 684 893 608 893C519 893 386 855 353 784';
  const tied = hair === 'buns' || hair === 'twintail';
  const cut = tied
    ? `M0 0H1199V414Q980 792 ${jaw}Q242 812 127 542Z`
    : hair === 'bob'
      ? `M0 0H1199V746Q989 993 904 1024L918 962Q903 1017 858 1037Q883 921 ${jaw}
        Q347 911 391 1005Q341 994 312 943Q267 1048 135 1010L0 807Z`
      : `M0 0H1199V630L965 686Q933 825 932 944Q891 898 ${jaw}
        Q339 874 369 992Q279 951 262 792L122 739L0 688Z`;
  const buns = hair === 'buns' ? blackHair(image('bun-left', 11, 3, 18, 18) + image('bun-right', 51, 3, 18, 18)) : '';
  const blink = [1, -1].map(side => `<g transform="translate(608 0) scale(${side} 1) translate(-608 0)">
    <path fill="url(#ss-lid)" d="M344 578Q424 503 543 555L538 698Q504 718 434 701Q337 687 344 578Z"/>
    <path d="M364 608Q441 673 520 615Q448 691 364 608" fill="#392523" stroke="#392523" stroke-width="6"/>
    <path d="M401 633Q389 637 376 629" stroke="#392523" stroke-width="7"/>
  </g>`).join('');
  const head = `<g id="ss-head">${buns}<g transform="translate(6.35 3) scale(.0565 .0525)">
    ${clip('portrait', cut, portrait)}<g id="ss-blink" display="none">${blink}
      <path d="M403 526C397 595 403 692 377 732C409 696 405 580 413 526Z" fill="#2d292c"/></g></g>
    ${pin(ornament, color('pin'), tint)}</g>`;
  // 头颈后面只取发丝，走路时后发可以独立摆动，不会露出第二层脸。
  let backHair = '';
  if (hair === 'long') {
    const strands = clip('long', 'M100 654H308L347 804Q580 1014 866 803L895 654H1100V1312H100Z', portrait);
    backHair = `<path fill="#1c1b1f" d="M24 36H57V63H24Z"/>
      <g transform="translate(6.35 -8) scale(.0565 .068)">${strands}</g>`;
  } else if (hair === 'twintail') {
    const tail = clip('tail', `M116 948C226 822 159 421 318 552C311 648 331 853 391 1001
      Q437 1148 368 1260Q379 1191 319 1156Q328 1255 373 1292H115Z`, portrait);
    backHair = [-1, 1].map(side => `<g transform="translate(40 0) scale(${side} 1)
      translate(-30 19) rotate(5 10 9) scale(.083 .085) translate(-142 -518)">${tail}</g>`).join('');
  }

  const tea = top === 'coat' || top === 'sailor';
  const arms = tea ? teaArms : freeArms;
  const wrap = ['robe', 'lotus', 'fox', 'magic'].includes(top);
  const sailor = top === 'sailor' || top === 'moon';
  const dyeTop = tint('top', wrap ? 'milk' : 'gold', wrap ? .85 : .65);
  const jacket = wrap ? image('robe-body', 25, 50, 31, 31)
    : image(sailor ? 'sailor-body' : 'coat-body', 25, 50, 31, 41);
  // 去掉原画领口内的底色，留下衣领前沿，遮住伸进衣服里的颈部。
  const opening = wrap ? 'M35.9 46H45.3V52.2Q46.2 55.6 43.2 60L35.9 51.9Z'
    : sailor ? 'M36.5 46H45.6V52.3Q46.1 55 44.4 57.6C41.3 56.4 37.6 54.2 36.5 52Z'
      : 'M35.5 46H43.9V52.6Q44.3 54.4 42.9 56.1C40.9 55.4 36.6 53.8 35.5 52.2Z';
  // 挥手时袖子会离开原画的空袖笼，取同一只袖子的布料补全腋下。
  const underarm = wrap
    ? clip('underarm', 'M27.6 57.7C30.4 57.6 31.6 67.5 29.1 70C26.3 69.4 25.6 59 27.6 57.7Z',
      image('robe-sleeve-left', 19, 53, 16, 33))
    : clip('underarm', 'M28.2 58.2C32.4 57 35.1 68.3 30.6 69.5C27.1 69.6 24.9 60.3 28.2 58.2Z',
      image('coat-sleeve-left', 24, 53, 12, 32));
  const collar = clip('collar', `M0 0H100V100H0Z${opening}`, dyeTop(jacket + underarm), 'evenodd');
  // 颈部向上伸进脸后，给歪头留出重叠区域，颌下阴影随肤色向领口过渡。
  const neckX = sailor ? 41.1 : wrap ? 40.6 : 39.9;
  const neck = `<path transform="translate(${neckX} 0)" fill="url(#ss-neck-skin)"
    d="M-4.5 43Q-3.5 50-4.8 52L-5.1 55L-4 61H4L5.1 55L4.3 52Q3.5 50 4.5 43Z"/>`;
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
  const body = `<g id="ss-body"><g id="ss-hem">${dyeSkirt(fabric)}${panels[skirt]?.() ?? ''}</g>
    ${neck}${collar}${belt}${trim[top]?.() ?? ''}</g>`;

  const silk = shoes === 'silk' || shoes === 'lotus';
  const boots = !silk && shoes !== 'strap';
  const dyeShoe = tint('shoe', silk ? 'rose' : 'cocoa', silk ? .68 : .26);
  function leg(i) {
    const side = i ? 'right' : 'left';
    const [hip, knee, ankle] = legs[i];
    const upper = segment(hip, knee, len => `<path d="M-4 0H4V${len}H-4Z" fill="#f5c39f"/>
      ${slice('leg-' + side, -5.5, len - 12, 10.8, 14, 0, 45)}`);
    // 抬腿时膝盖露在袜口上方，用肤色衔接两段，避免浮出白色圆片。
    const lower = segment(knee, ankle, len => `<circle r="3.8" fill="#f9cba7"/>
      ${slice('leg-' + side, -4.6, -2, 10.3, len + 4, 32, 68)}`);
    // 右靴左缘和绣花鞋切片带有邻鞋，沿两鞋之间的空白裁掉。
    const boot = image('boots-' + side, i ? -6.6 : -6, -6, 16, 16);
    const shoe = silk ? clip('silk-' + i, i ? 'M-6-5H11V10H-1L-6 1Z' : 'M-6-5H6.5V2L8 5V11H-6Z',
      image('shoe-silk-' + side, -7, -4, 18, 15))
      : boots ? (i ? clip('boot-right', 'M-5.8-6H10V10H-5.8Z', boot) : boot)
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
    // 两段袖子在肘心重叠，沿同一个圆弧收口，弯臂时不会翻出矩形切边。
    const sideSign = i ? 1 : -1;
    const x = -width / 2 + sideSign * (wrap ? 1.1 : -.8);
    const radius = wrap ? 5.2 : 4.1;
    // 广袖原画的肩头偏向内侧，沿骨段逐渐抵消偏移，肘心仍与前臂重合。
    const shoulderOffset = wrap ? sideSign * 2.8 : 0;
    const upper = segment(shoulder, elbow, len => clip('upper-' + side,
      `M-11 -5H11V${len - 2}L${radius} ${len}a${radius} ${radius} 0 0 1 ${-2 * radius} 0L-11 ${len - 2}Z`,
      dyeTop(`<g transform="matrix(1 0 ${-shoulderOffset / len} 1 ${shoulderOffset} 0)">
        ${slice(id, x, -4, width, len + 4 + radius, 0, 62)}</g>`)));
    const lower = segment(elbow, wrist, len => `${clip('lower-' + side,
      `M-11 4L${-radius} 0a${radius} ${radius} 0 0 1 ${2 * radius} 0L11 4V28H-11Z`,
      dyeTop(slice(id, x, -radius, width, len + radius + 1.5, 36, 64)))}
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
