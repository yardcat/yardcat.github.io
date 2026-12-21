// 沙沙的小房子（3 级绘本风矢量外观）、全空间室内背景、9 件矢量家具、防御塔（4 种）与来袭猛兽（5 种）。
let svSeq = 0;

const path = (d, fill, w = 0, s = '#6c4d39', extra = '') =>
  `<path d="${d}" fill="${fill}"${w ? ` stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ''}${extra ? ' ' + extra : ''}/>`;
const oval = (cx, cy, rx, ry, fill, extra = '') =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const rect = (x, y, w, h, rx, fill, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const line = (d, s, w = 1.5, extra = '') =>
  `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra ? ' ' + extra : ''}/>`;
const grad = (id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">`
  + stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')
  + '</linearGradient>';
const rGrad = (id, stops, cx = .5, cy = .5, r = .6) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">`
  + stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')
  + '</radialGradient>';
const star = (x, y, s, c = '#fff5b0') =>
  `<g transform="translate(${x} ${y}) scale(${s})">${path('M0-8Q1.2-1.2 6.5 0Q1.2 1.2 0 8Q-1.2 1.2-6.5 0Q-1.2-1.2 0-8', c)}</g>`;
const svgEl = (viewBox, content, cls = '') => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('aria-hidden', 'true');
  if (cls) svg.setAttribute('class', cls);
  svg.innerHTML = content;
  return svg;
};

// ---------- 1. 院内小房子（3 级，对齐 #yard-cabin 柔和绘本风两点透视） ----------
export function houseSvg(level = 1) {
  const lv = Math.max(1, Math.min(3, level));
  const p = `sh${++svSeq}_`;
  const lampGrad = rGrad(p + 'lamp', [[0, '#ffe8a8', .9], [.48, '#ffd47e', .34], [1, '#ffd47e', 0]]);
  const bush = (x, y, s = 1) =>
    `<g transform="translate(${x} ${y}) scale(${s})">`
    + path('M-13 4Q-10-6-2-3Q4-9 11-2Q16-3 14 5Z', '#678d63')
    + path('M-9 4Q-6-2-1-1Q3-4 8 4Z', '#88ad76')
    + oval(-4, -1, 1.4, 1.4, '#f7d5dc')
    + oval(5, 0, 1.3, 1.3, '#fff0b2')
    + '</g>';

  if (lv === 1) {
    const defs = grad(p + 'wl', [[0, '#f9f1e2'], [1, '#e2ceb2']])
      + grad(p + 'wr', [[0, '#d8c3aa'], [1, '#ba9f82']])
      + grad(p + 'rf', [[0, '#d28a70'], [1, '#a05a46']])
      + lampGrad;
    const inner = oval(70, 102, 54, 7.5, '#2b3d3038', 'class="scenery-shadow"')
      + path('M94 31c-4-7 4-10 2-16s-5-7 0-11', 'none', 3.4, '#f8f5ec', 'class="cabin-smoke" opacity=".62"')
      + bush(24, 96, 1) + bush(114, 92, .85)
      // 烟囱
      + path('M86 30 98 28V49L86 51Z', '#cbbfb1')
      + path('M92 29 98 28V49L92 50Z', '#a39586')
      + path('M84 27 100 25 101 30 84 32Z', '#825949')
      // 墙面与木梁
      + path('M26 62 56 38 86 62V97H26Z', `url(#${p}wl)`)
      + path('M86 62 114 54V89L86 97Z', `url(#${p}wr)`)
      + path('M26 62 86 62V67L26 67Z', '#78583e28')
      + line('M29 63V95M84 63V95M26 78H86M112 55V89', '#977255', 1.35, 'opacity=".52"')
      // 石基
      + path('M25 92H86L115 84V89L86 98H25Z', '#9d9c8e')
      // 圆拱木门与台阶
      + path('M35 97V77a9 9 0 0 1 18 0v20Z', '#7b553d')
      + path('M38 97V78a6 6 0 0 1 12 0v19Z', '#9e6d4b')
      + oval(47, 86, 1.4, 1.4, '#ffe188')
      + path('M32 75Q44 68 56 75L55 77.5Q44 72 33 77.5Z', '#ae6950')
      + path('M34 97H55L57 101H32Z', '#c9c2b2')
      // 门前暖灯与光晕
      + oval(57, 79, 13, 13, `url(#${p}lamp)`, 'class="house-glow"')
      + rect(55.5, 76, 3.2, 4.5, 1.2, '#ffe394', 'class="house-glow"')
      // 正面花箱窗
      + rect(61, 71, 18, 16, 1.8, '#77533b')
      + rect(63, 73, 14, 12, 1, '', 'class="cottage-window"')
      + line('M70 73V85M63 79H77', '#77533b', 1.2)
      + rect(60, 86, 20, 3.6, 1, '#8b6346')
      + path('M61 86q3.5-4.2 7 0 4-4.5 7-.4 2.5-2.8 4 0V86Z', '#6d945f')
      + oval(64, 84.5, 1.4, 1.4, '#f59aa8') + oval(71, 84, 1.4, 1.4, '#ffe17a') + oval(76, 84.8, 1.3, 1.3, '#f7b2c4')
      // 侧窗
      + oval(100, 72, 4.8, 6.2, '#77533b')
      + oval(100, 72, 3.4, 4.6, '', 'class="cottage-window"')
      + line('M100 67.5V76.5M96.8 72H103.2', '#77533b', 1)
      // 屋顶
      + path('M19 65 56 34 91 28 121 53 86 65 56 41 24 66Z', '#743e31')
      + path('M20 62 56 32 91 26 120 50 86 62 56 38 26 62Z', `url(#${p}rf)`)
      + path('M56 32 91 26 120 50 86 62Z', '#965444')
      + line('M62 36l28-5.5m-24 11 33-6.5m-27 12 35-7', '#f0d1b8', 1.2, 'opacity=".45"')
      // 冬季厚雪
      + '<g class="winter-snowcap">'
      + path('M18 63 56 31 91 25 121 50Q105 60 86 65Q72 54 56 43Q40 54 22 65Z', '#c8dceb')
      + path('M18 61Q36 42 56 29L91 23Q107 35 120 48Q103 57 86 61Q72 50 56 38Q40 49 23 62Z', '')
      + path('M82 26 101 23 102 27 82 30Z', '')
      + '</g>';
    return svgEl('0 0 140 112', `<defs>${defs}</defs>${inner}`, 'house-art');
  }

  if (lv === 2) {
    const defs = grad(p + 'wl', [[0, '#f7f1e3'], [1, '#e6d8c0']])
      + grad(p + 'st', [[0, '#dfd8c8'], [1, '#bfb5a1']])
      + grad(p + 'sr', [[0, '#c6bda9'], [1, '#a39986']])
      + grad(p + 'rf', [[0, '#789da6'], [1, '#4f717c']])
      + lampGrad;
    const inner = oval(70, 104, 58, 8, '#2b3d3038', 'class="scenery-shadow"')
      + path('M98 25c-4-7 4-10 2-16s-5-7 0-11', 'none', 3.4, '#f8f5ec', 'class="cabin-smoke" opacity=".6"')
      + bush(21, 97, 1.05) + bush(118, 91, .9)
      // 烟囱
      + path('M90 25 101 23V44L90 46Z', '#d0c6b8')
      + path('M96 24 101 23V44L96 45Z', '#a79c8e')
      + path('M88 22 103 20 104 25 88 27Z', '#786e63')
      // 一层石墙与二层半木墙
      + path('M22 69H88V98H22Z', `url(#${p}st)`)
      + path('M88 69 118 60V89L88 98Z', `url(#${p}sr)`)
      + path('M22 50 55 26 88 50V70H22Z', `url(#${p}wl)`)
      + path('M88 50 118 42V61L88 70Z', '#d3c5ae')
      // 木梁与石缝肌理
      + line('M22 70H88L118 61M25 51V69M85 51V69M55 29V49M35 42L45 50M75 42L65 50', '#8d6b50', 1.7, 'opacity=".7"')
      + line('M29 78h14m22 4h16m14-12h15m-76 18h12', '#8f8675', 1.1, 'opacity=".45"')
      // 攀墙藤蔓
      + path('M25 95Q23 79 34 72Q28 65 36 58', 'none', 1.6, '#5f8b55')
      + oval(28, 82, 2.5, 1.5, '#7eab6c') + oval(31, 72, 2.4, 1.5, '#f2a2b4')
      // 拱门
      + path('M46 98V79a9 9 0 0 1 18 0v19Z', '#72533c')
      + path('M49 98V80a6 6 0 0 1 12 0v18Z', '#9a6b49')
      + oval(58, 88, 1.3, 1.3, '#ffe188')
      + path('M45 98H65L67 102H43Z', '#cfc8b8')
      // 门前壁灯
      + oval(41, 80, 12, 12, `url(#${p}lamp)`, 'class="house-glow"')
      + rect(39.5, 77.5, 3, 4.5, 1.2, '#ffe394', 'class="house-glow"')
      // 一二层窗
      + rect(26, 75, 13, 12, 1.5, '#72533c')
      + rect(27.8, 76.6, 9.4, 8.8, .8, '', 'class="cottage-window"')
      + rect(69, 75, 14, 12, 1.5, '#72533c')
      + rect(70.8, 76.6, 10.4, 8.8, .8, '', 'class="cottage-window"')
      + rect(47, 52, 16, 12, 1.5, '#72533c')
      + rect(49, 54, 12, 8.2, .8, '', 'class="cottage-window"')
      + oval(103, 76, 5.2, 6.2, '#72533c')
      + oval(103, 76, 3.6, 4.6, '', 'class="cottage-window"')
      // 青灰瓦屋顶
      + path('M15 54 55 21 92 17 125 41 88 53 55 29 21 55Z', '#3b5862')
      + path('M16 51 55 19 92 15 124 38 88 50 55 26 22 52Z', `url(#${p}rf)`)
      + path('M55 19 92 15 124 38 88 50Z', '#4d6f7a')
      + line('M62 24l30-3.5m-25 9.5 34-4.5m-27 10.5 35-5', '#c8e0e6', 1.2, 'opacity=".4"')
      // 老虎窗
      + path('M72 32 82 23 91 31V41L72 44Z', '#f2e8d4')
      + path('M69 33 82 21 94 30 82 26Z', '#5a7f8a')
      + rect(77.5, 33, 7.5, 7, .8, '', 'class="cottage-window"')
      // 冬季厚雪
      + '<g class="winter-snowcap">'
      + path('M14 52 55 18 92 14 125 38Q108 48 88 52Q72 41 55 31Q39 42 19 54Z', '#c8dceb')
      + path('M14 50Q34 32 55 16L92 12Q109 23 124 36Q107 45 88 49Q72 38 55 27Q38 38 20 51Z', '')
      + '</g>';
    return svgEl('0 0 140 112', `<defs>${defs}</defs>${inner}`, 'house-art');
  }

  // Lv3 星光别院
  const defs = grad(p + 'wl', [[0, '#fbf4e8'], [1, '#e8dac4']])
    + grad(p + 'wr', [[0, '#dcd0c4'], [1, '#bdb0a4']])
    + grad(p + 'rf', [[0, '#727ca8'], [1, '#4c547b']])
    + grad(p + 'gold', [[0, '#fff2b2'], [1, '#dba13b']])
    + lampGrad;
  const inner = oval(70, 105, 62, 8.5, '#2b3d303c', 'class="scenery-shadow"')
    + bush(17, 98, 1.05) + bush(123, 93, .95)
    // 后侧小星塔
    + path('M98 28H116V60H98Z', '#ede2d2')
    + path('M93 29 107 7 121 29Z', '#5a6390')
    + star(107, 6, .95, '#ffe88a')
    // 两侧建筑主体
    + path('M18 52 50 28 82 52V99H18Z', `url(#${p}wl)`)
    + path('M82 52 122 44V91L82 99Z', `url(#${p}wr)`)
    + path('M17 94H82L123 86V92L82 100H17Z', '#a79e93')
    + line('M21 53V96M79 53V96M18 74H82M120 45V89', '#a58465', 1.4, 'opacity=".55"')
    // 彩绘拱门与小台阶
    + path('M39 99V77a11 11 0 0 1 22 0v22Z', '#74533c')
    + path('M42.5 99V78a7.5 7.5 0 0 1 15 0v21Z', '#a0704e')
    + path('M45 78a5 5 0 0 1 10 0v3H45Z', '#f7cf7d', 0, '', 'opacity=".9" class="house-glow"')
    + path('M37 99H63L65 103H35Z', '#d6cfc2')
    // 双盏暖黄壁灯
    + oval(33, 80, 12, 12, `url(#${p}lamp)`, 'class="house-glow"')
    + oval(67, 80, 12, 12, `url(#${p}lamp)`, 'class="house-glow"')
    + rect(31.5, 77.5, 3, 4.5, 1.2, '#ffe59c', 'class="house-glow"')
    + rect(65.5, 77.5, 3, 4.5, 1.2, '#ffe59c', 'class="house-glow"')
    // 拱形窗与二层阳台
    + rect(41, 51, 18, 13, 2, '#74533c')
    + rect(43, 53, 14, 9, 1, '', 'class="cottage-window"')
    + path('M37 64H63V69H37Z', '#8a6448')
    + line('M40 64v5m6-5v5m6-5v5m6-5v5', '#d9bf9f', 1.2)
    + rect(23, 76, 11, 12, 5.5, '#74533c')
    + rect(25, 78, 7, 8.5, 3.5, '', 'class="cottage-window"')
    + rect(66, 76, 11, 12, 5.5, '#74533c')
    + rect(68, 78, 7, 8.5, 3.5, '', 'class="cottage-window"')
    + oval(97, 72, 5.5, 7, '#74533c')
    + oval(97, 72, 3.8, 5.2, '', 'class="cottage-window"')
    + oval(112, 68, 4.5, 6, '#74533c')
    + oval(112, 68, 3, 4.4, '', 'class="cottage-window"')
    // 紫藤垂花
    + path('M22 57q4 11 1 17m6-16q3 9 1 14m46-13q4 10 1 15m32-16q3 9 1 14', 'none', 3.4, '#b59ae0', 'opacity=".85"')
    + path('M22 57q4 8 1 12m52-10q3 7 1 11', 'none', 2, '#d8c5f5', 'opacity=".9"')
    // 靛蓝金边屋顶
    + path('M11 56 50 23 86 19 128 42 82 55 50 31 17 57Z', '#373f61')
    + path('M12 53 50 21 86 17 127 39 82 52 50 28 18 54Z', `url(#${p}rf)`)
    + path('M50 21 86 17 127 39 82 52Z', '#4d5785')
    + line('M50 21 86 17', `url(#${p}gold)`, 2.8)
    + star(50, 17, .9, '#ffe896')
    + star(26, 32, .55, '#fff3b8') + star(118, 22, .6, '#fff3b8')
    // 冬季厚雪
    + '<g class="winter-snowcap">'
    + path('M10 54 50 20 86 16 128 39Q109 49 82 54Q66 43 50 32Q34 44 15 56Z', '#c8dceb')
    + path('M10 52Q30 34 50 18L86 14Q107 25 127 37Q108 46 82 50Q66 39 50 28Q34 39 16 53Z', '')
    + '</g>';
  return svgEl('0 0 140 112', `<defs>${defs}</defs>${inner}`, 'house-art');
}

// ---------- 2. 房屋装扮小游戏：斜角等距微缩立体屋背景（1200×720，支持墙纸/地板切换） ----------
// 统一 2:1 斜角坐标系：F_left(210,488) -> F_back(708,356) -> F_right(1004,472) -> F_front(506,604)
const ISO = {
  lx: 210, ly: 488,
  ux: 498, uy: -132, // 左后主长墙方向向量（斜率 -0.265）
  vx: 296, vy: 116,  // 右侧短侧墙方向向量（斜率 +0.392）
};
const isoPt = (s, t, h = 0) => [
  ISO.lx + s * ISO.ux + t * ISO.vx,
  ISO.ly + s * ISO.uy + t * ISO.vy - h,
];
const ptStr = (s, t, h = 0) => {
  const [x, y] = isoPt(s, t, h);
  return `${x.toFixed(1)},${y.toFixed(1)}`;
};
const isoPoly = (pts, fill, extra = '') =>
  `<polygon points="${pts.map(([s, t, h]) => ptStr(s, t, h)).join(' ')}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;

// 小盆栽微缩矢量（点缀墙头、窗台与地面角落，还原治愈微缩屋质感）
const miniPot = (x, y, s = 1, leaf = '#6d9b58', flower = '') =>
  `<g transform="translate(${x} ${y}) scale(${s})">`
  + oval(0, 3, 13, 4.5, '#3b261628')
  + path('M-9 2 -11-11H11L9 2Z', '#c9825b', 1.1, '#8c5338')
  + rect(-12, -14, 24, 5, 2.2, '#da966e', 'stroke="#8c5338" stroke-width="1"')
  + path('M0-13Q-14-20-12-30Q-3-26 0-16Q4-30 13-28Q15-18 2-13Z', leaf)
  + path('M-1-13Q-8-24-2-32Q5-24 2-13Z', '#8ec06c')
  + (flower ? oval(-5, -24, 2.4, 2.4, flower) + oval(6, -22, 2.1, 2.1, flower) : '')
  + '</g>';

export function roomBackdropSvg(level = 1, night = false, decor = {}) {
  const lv = Math.max(1, Math.min(3, level));
  const p = `rm${++svSeq}_`;
  const palettes = {
    1: { wallA: '#edd2bd', wallB: '#dcb89e', dado: '#cbb0a0', trim: '#b8947d', floorA: '#dfbe9f', floorB: '#c59d7a', plank: '#a67f5e', beam: '#a6774d' },
    2: { wallA: '#e4ecdf', wallB: '#cbd9c2', dado: '#b4c5aa', trim: '#8aa07e', floorA: '#d9be9d', floorB: '#ba9972', plank: '#997a57', beam: '#8a684a' },
    3: { wallA: '#ebe4f3', wallB: '#d4c9e3', dado: '#bfb2d4', trim: '#9888b2', floorA: '#d5b99b', floorB: '#b29172', plank: '#8e6f56', beam: '#735c7c' },
  };
  const pal = { ...palettes[lv], ...(decor.wall ?? {}), ...(decor.floor ?? {}) };
  const floorStyle = decor.floor?.style ?? 'plank';

  const defs = grad(p + 'wl', [[0, night ? '#3c4566' : pal.wallA], [1, night ? '#2b324e' : pal.wallB]])
    + grad(p + 'wr', [[0, night ? '#2a304a' : pal.dado], [1, night ? '#1f243b' : '#9c92a4']])
    + grad(p + 'fl', [[0, night ? '#695248' : pal.floorA], [1, night ? '#4e3b35' : pal.floorB]])
    + grad(p + 'sky', [[0, night ? '#182447' : '#a8dcf8'], [1, night ? '#30477c' : '#e6f5ff']])
    + rGrad(p + 'sun', [[0, '#fff7cf', .55], [.55, '#ffe4a8', .22], [1, '#ffe4a8', 0]])
    + rGrad(p + 'glow', [[0, '#ffe89c', .9], [.5, '#ffca6b', .35], [1, '#ffca6b', 0]])
    + `<filter id="${p}blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="12"/></filter>`;

  // 左后墙斜率矩阵（贴左墙绘制门窗与梁架）
  const wallMat = (s, h = 0) => {
    const [x, y] = isoPt(s, 0, h);
    return `matrix(1 -0.265 0 1 ${x.toFixed(1)} ${y.toFixed(1)})`;
  };
  // 右侧墙斜率矩阵（贴右墙绘制花窗/壁炉背板）
  const sideMat = (t, h = 0) => {
    const [x, y] = isoPt(1, t, h);
    return `matrix(1 0.392 0 1 ${x.toFixed(1)} ${y.toFixed(1)})`;
  };

  // 地板材质纹样（沿平行四边形精确插值）
  let floorPattern = '';
  if (floorStyle === 'checker') {
    for (let i = 0; i < 8; i += 1) {
      for (let j = 0; j < 6; j += 1) {
        if ((i + j) % 2 !== 0) continue;
        floorPattern += isoPoly([
          [i / 8, j / 6], [(i + 1) / 8, j / 6], [(i + 1) / 8, (j + 1) / 6], [i / 8, (j + 1) / 6],
        ], night ? '#ffffff' : '#fff8ea', `opacity="${night ? .08 : .34}"`);
      }
    }
  } else if (floorStyle === 'stone') {
    for (let j = 0; j <= 6; j += 1) {
      floorPattern += `<line x1="${isoPt(0, j / 6)[0].toFixed(1)}" y1="${isoPt(0, j / 6)[1].toFixed(1)}" x2="${isoPt(1, j / 6)[0].toFixed(1)}" y2="${isoPt(1, j / 6)[1].toFixed(1)}" stroke="${night ? '#332d2b' : pal.plank}" stroke-width="1.6" opacity=".32"/>`;
    }
    for (let i = 1; i < 7; i += 1) {
      floorPattern += `<line x1="${isoPt(i / 7, 0)[0].toFixed(1)}" y1="${isoPt(i / 7, 0)[1].toFixed(1)}" x2="${isoPt(i / 7, 1)[0].toFixed(1)}" y2="${isoPt(i / 7, 1)[1].toFixed(1)}" stroke="${night ? '#332d2b' : pal.plank}" stroke-width="1.4" opacity=".26"/>`;
    }
  } else if (floorStyle === 'plank') {
    for (let j = 1; j < 10; j += 1) {
      const [x1, y1] = isoPt(0, j / 10);
      const [x2, y2] = isoPt(1, j / 10);
      floorPattern += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${night ? '#33241c' : pal.plank}" stroke-width="1.25" opacity=".26"/>`;
    }
  }

  // 左后墙的门窗建筑细节（拱形木门 + 成对白色格子窗 + 门口小地垫）
  const buildWin = (s, w = 68, h = 92) =>
    `<g transform="${wallMat(s, 62)}">`
    + rect(-4, -h - 4, w + 8, h + 10, 6, night ? '#5f524a' : '#fff7eb', 'stroke="#9c826e" stroke-width="1.3"')
    + rect(0, -h, w, h, 4, `url(#${p}sky)`)
    + (night
      ? oval(w * .68, -h * .68, 8, 8, '#fff2ad') + star(w * .3, -h * .72, .4) + star(w * .45, -h * .4, .35)
      : path(`M0 ${-h * .3}Q${w * .4} ${-h * .55} ${w} ${-h * .35}V0H0Z`, '#a9d08e', 0, '', 'opacity=".55"')
        + oval(w * .7, -h * .72, 9, 9, '#fff5b8', 'opacity=".85"'))
    // 格子窗框
    + line(`M${w / 2} ${-h}V0M0 ${-h * .5}H${w}`, night ? '#6b5e54' : '#f7ede0', 4)
    + line(`M${w / 2} ${-h}V0M0 ${-h * .5}H${w}`, '#b09680', 1.1, 'opacity=".55"')
    + rect(-6, 0, w + 12, 9, 3, night ? '#5f524a' : '#e6d0b8', 'stroke="#9c826e" stroke-width="1"')
    + '</g>';

  const doorGroup = `<g transform="${wallMat(0.56, 0)}">`
    + path('M-4 0V-114Q34 -144 72 -114V0Z', night ? '#594a42' : '#f8f0e4', 1.5, '#9d826c')
    + path('M3 -2V-108Q34 -132 65 -108V-2Z', night ? '#483a36' : '#fff8ec', 1.2, '#b0947d')
    // 门板格子窗
    + rect(12, -104, 44, 44, 4, `url(#${p}sky)`)
    + line('M34 -104V-60M12 -82H56', night ? '#5a4a42' : '#f8f0e4', 3.5)
    // 下门板与黄铜把手
    + rect(12, -48, 44, 36, 4, night ? '#3c312e' : '#eadbc8', 'stroke="#bca189" stroke-width="1.2"')
    + oval(50, -54, 3.6, 3.6, '#e8be66', 'stroke="#9a7229" stroke-width="1"')
    // 门前微光灯与光晕
    + oval(-14, -96, 22, 22, `url(#${p}glow)`, `opacity="${night ? .95 : .2}"`)
    + oval(-14, -96, 4.5, 5.5, '#ffe59c', `opacity="${night ? 1 : .5}"`)
    + '</g>';

  // 门前小地垫
  const doorMat = isoPoly([[0.555, 0.02], [0.69, 0.02], [0.69, 0.14], [0.555, 0.14]], night ? '#5d6b7d' : '#f5ece0', `stroke="${night ? '#3d4a5d' : '#c8b39e'}" stroke-width="1.6"`)
    + isoPoly([[0.57, 0.04], [0.675, 0.04], [0.675, 0.12], [0.57, 0.12]], night ? '#7f91a8' : '#b7ccd4', 'opacity=".65"');

  // 左后墙顶：标志性原木花架凉棚（Pergola）+ 垂落绿植与小黄花！
  let pergola = '';
  const rafters = [];
  for (let i = 0; i <= 10; i += 1) {
    const s = 0.28 + i * 0.066;
    const [x1, y1] = isoPt(s, 0, 178);
    const [x2, y2] = isoPt(s, 0.22, 166);
    rafters.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${night ? '#4d392d' : '#c28d59'}" stroke-width="6.5" stroke-linecap="round"/>`);
    rafters.push(`<line x1="${x1.toFixed(1)}" y1="${(y1 - 2).toFixed(1)}" x2="${x2.toFixed(1)}" y2="${(y2 - 2).toFixed(1)}" stroke="${night ? '#6e5240' : '#ebd0a2'}" stroke-width="2" stroke-linecap="round" opacity=".7"/>`);
  }
  const [px1, py1] = isoPt(0.27, 0.21, 166);
  const [px2, py2] = isoPt(0.95, 0.21, 166);
  pergola += rafters.join('')
    + `<line x1="${px1.toFixed(1)}" y1="${py1.toFixed(1)}" x2="${px2.toFixed(1)}" y2="${py2.toFixed(1)}" stroke="${night ? '#423026' : '#a87544'}" stroke-width="7.5" stroke-linecap="round"/>`;
  // 爬藤绿叶与奶油黄花点缀凉棚
  const foliagePts = [0.30, 0.37, 0.44, 0.52, 0.60, 0.68, 0.76, 0.84, 0.91];
  pergola += foliagePts.map((s, i) => {
    const [fx, fy] = isoPt(s, i % 2 ? 0.14 : 0.2, 171 + (i % 3) * 4);
    const leafCol = night ? (i % 2 ? '#2f4d3b' : '#3d634a') : (i % 2 ? '#7ea654' : '#a0be64');
    return oval(fx, fy, 18 + (i % 3) * 6, 9 + (i % 2) * 3, leafCol, 'opacity=".92"')
      + (i % 2 === 0 ? oval(fx - 4, fy + 10, 6, 13, leafCol, 'opacity=".82"') : '')
      + (i % 3 === 1 ? oval(fx + 5, fy - 2, 3.2, 3.2, '#ffe894') : '');
  }).join('');
  // Lv3 星光别院：凉棚前梁挂星辉彩灯串
  if (lv === 3) {
    pergola += [0.32, 0.42, 0.52, 0.62, 0.72, 0.82, 0.92].map(s => {
      const [lx, ly] = isoPt(s, 0.22, 160);
      return oval(lx, ly + 4, 12, 12, '#ffe899', `opacity="${night ? .45 : .22}"`) + oval(lx, ly + 4, 3.6, 3.6, '#fff6c4');
    }).join('');
  }

  // 右前角地板上的阳光斜斑（白天）
  const sunPatches = night ? '' :
    isoPoly([[0.32, 0.18], [0.46, 0.18], [0.64, 0.62], [0.48, 0.62]], `url(#${p}sun)`, 'opacity=".6"')
    + isoPoly([[0.72, 0.16], [0.85, 0.16], [0.96, 0.56], [0.82, 0.56]], `url(#${p}sun)`, 'opacity=".5"');

  // 墙角/墙顶常驻小绿植，形成精致的微缩造景
  const cornerGreens = ''
    + miniPot(...isoPt(0.06, 0, 164), .9, night ? '#3c5e42' : '#7ea858')
    + miniPot(...isoPt(0.18, 0, 164), 1.05, night ? '#34523b' : '#6f9c52', '#f7b2c4')
    + miniPot(...isoPt(1.0, 0.86, 164), .88, night ? '#3c5e42' : '#79a45c', '#ffe284')
    + miniPot(...isoPt(1.0, 0.66, 164), .74, night ? '#34523b' : '#6b9450')
    + miniPot(...isoPt(0.08, 0.84, 0), 1.15, night ? '#35543e' : '#6f9f56')
    + miniPot(...isoPt(0.15, 0.90, 0), .85, night ? '#44684c' : '#8cb564');

  // 左后墙轮廓（左侧矮阶梯切面 + 高主墙）
  const backWall = ''
    // 外厚度侧面
    + isoPoly([[0, 0, 0], [0, -0.05, 0], [0, -0.05, 158], [0, 0, 158]], night ? '#23283d' : '#c9a68e')
    + isoPoly([[0, 0, 158], [0.24, 0, 158], [0.24, -0.05, 158], [0, -0.05, 158]], night ? '#4b5678' : '#f4dfd0')
    + isoPoly([[0.24, 0, 158], [0.24, 0, 232], [0.24, -0.05, 232], [0.24, -0.05, 158]], night ? '#313854' : '#d2b098')
    + isoPoly([[0.24, 0, 232], [1, 0, 232], [1, -0.05, 232], [0.24, -0.05, 232]], night ? '#4b5678' : '#f4dfd0')
    // 左后墙内正面
    + `<path d="M${ptStr(0, 0, 0)} L${ptStr(0, 0, 158)} L${ptStr(0.24, 0, 158)} L${ptStr(0.24, 0, 232)} L${ptStr(1, 0, 232)} L${ptStr(1, 0, 0)} Z" fill="url(#${p}wl)"/>`
    // 墙脚踢脚线
    + isoPoly([[0, 0, 0], [1, 0, 0], [1, 0, 14], [0, 0, 14]], night ? '#262b42' : pal.trim, 'opacity=".55"');

  // 右侧短侧墙（稍矮，带厚度切面）
  const sideWall = ''
    + isoPoly([[1, 0, 0], [1, 0, 160], [1, 1, 160], [1, 1, 0]], `url(#${p}wr)`)
    + isoPoly([[1, 0, 160], [1.04, 0, 160], [1.04, 1, 160], [1, 1, 160]], night ? '#404a6b' : '#b7a9a8')
    + isoPoly([[1, 1, 0], [1.04, 1, 0], [1.04, 1, 160], [1, 1, 160]], night ? '#1b2033' : '#7b6c6a')
    + isoPoly([[1, 0, 0], [1, 1, 0], [1, 1, 14], [1, 0, 14]], night ? '#1e2238' : '#7d727e', 'opacity=".45"');

  // 地板平台投影 + 厚度基座 + 地板顶面
  const platform = ''
    + `<polygon points="184,522 508,668 1044,512 1004,474 506,612 210,492" fill="${night ? '#0a0e1d' : '#63422b'}" opacity="${night ? .52 : .24}" filter="url(#${p}blur)"/>`
    // 左前与右前厚度立面
    + `<path d="M${ptStr(0, 0, 0)} L${ptStr(0, 1, 0)} L${isoPt(0, 1, -30).join(',')} L${isoPt(0, 0, -30).join(',')} Z" fill="${night ? '#2c2530' : '#a88164'}"/>`
    + `<path d="M${ptStr(0, 1, 0)} L${ptStr(1, 1, 0)} L${isoPt(1, 1, -30).join(',')} L${isoPt(0, 1, -30).join(',')} Z" fill="${night ? '#1f1a24' : '#805d47'}"/>`
    // 地板顶面
    + isoPoly([[0, 0], [1, 0], [1, 1], [0, 1]], `url(#${p}fl)`)
    + floorPattern;

  // 背景桌面淡淡斜树影（高度还原参考图桌景氛围）
  const deskShadows = night ? '' :
    '<g opacity=".09" fill="#5b3b24">'
    + '<path d="M260 270 302 180 340 270 326 270 344 330 256 330 274 270Z"/>'
    + '<path d="M1110 210 1168 95 1210 210 1190 210 1220 390 1070 390 1126 210Z"/>'
    + '</g>';

  const inner = deskShadows + platform + backWall + sideWall + doorMat + buildWin(0.32) + buildWin(0.74) + doorGroup + pergola + sunPatches + cornerGreens;
  return svgEl('0 0 1200 720', `<defs>${defs}</defs>${inner}`, 'house-bg-svg');
}

// ---------- 3. 室内斜角槽位与微缩立体家具矢量 ----------
// 坐标百分比基于 1200×720 viewBox，贴合上述 2:1 斜角立体屋几何。
export const ROOM_SLOTS = [
  { id: 'furn-painting', x: 29.8, y: 46.8, w: 9.0,  z: 2, label: '左墙挂画' },
  { id: 'furn-window',   x: 80.5, y: 44.5, w: 10.5, z: 2, label: '右墙花窗' },
  { id: 'furn-shelf',    x: 71.2, y: 55.2, w: 10.8, z: 3, label: '右墙书架' },
  { id: 'furn-hearth',   x: 64.5, y: 63.0, w: 12.2, z: 4, label: '砖砌壁炉' },
  { id: 'furn-lamp',     x: 56.5, y: 52.8, w: 6.2,  z: 5, label: '暖光灯角' },
  { id: 'furn-rug',      x: 47.0, y: 70.0, w: 26.0, z: 4, label: '中央地毯' },
  { id: 'furn-bed',      x: 33.8, y: 59.5, w: 16.5, z: 5, label: '软木大床' },
  { id: 'furn-table',    x: 46.8, y: 68.5, w: 14.5, z: 7, label: '圆木餐桌' },
  { id: 'furn-sofa',     x: 59.5, y: 72.2, w: 15.0, z: 6, label: '云朵沙发' },
];

export function furnitureSvg(id, cls = '') {
  const p = `fn${++svSeq}_`;
  let vb = '0 0 120 120';
  let defs = '';
  let body = '';

  if (id === 'furn-painting') {
    vb = '0 0 120 96';
    defs = grad(p + 'sk', [[0, '#222f5d'], [.65, '#47568e'], [1, '#847ca8']]);
    body = `<g transform="skewY(-14.8) translate(0 18)">`
      + rect(10, 12, 100, 74, 5, '#3d281a24')
      + rect(6, 6, 104, 76, 5, '#b88454', 'stroke="#785130" stroke-width="2.4"')
      + rect(14, 14, 88, 60, 3, `url(#${p}sk)`)
      + oval(78, 31, 9, 9, '#fff2b0')
      + path('M14 60Q38 40 62 55T102 52V74H14Z', '#2d3f61')
      + path('M14 66Q46 53 74 64T102 62V74H14Z', '#4d658a')
      + star(36, 28, .8) + star(52, 40, .5) + star(64, 24, .45)
      + '</g>';
  } else if (id === 'furn-window') {
    vb = '0 0 120 128';
    defs = grad(p + 'sky', [[0, '#9bd4f7'], [1, '#e1f4ff']]);
    body = `<g transform="skewY(21.4) translate(0 -20)">`
      + rect(16, 14, 88, 96, 42, '#f5ece0', 'stroke="#9c826e" stroke-width="2.4"')
      + rect(24, 22, 72, 80, 34, `url(#${p}sky)`)
      + path('M24 62A34 34 0 0 1 96 62Z', '#f4b5c5', 0, '', 'opacity=".58"')
      + path('M60 22V102M24 62H96', 'none', 4, '#f5ece0')
      + rect(12, 102, 96, 11, 4, '#d9b594', 'stroke="#8c6748" stroke-width="1.5"')
      + path('M34 102 38 90H50L54 102Z', '#c9724f')
      + oval(44, 80, 9, 7, '#6fa55d') + oval(44, 76, 3.2, 3.2, '#f598aa')
      + '</g>';
  } else if (id === 'furn-shelf') {
    vb = '0 0 130 156';
    body = oval(65, 144, 52, 10, '#3f281432')
      + `<g transform="skewY(18) translate(0 -18)">`
      + path('M18 14H98V136H18Z', '#f6efe4', 1.8, '#b09a86')
      + path('M98 14L114 8V130L98 136Z', '#dfd2c0', 1.4, '#b09a86')
      + rect(26, 24, 64, 28, 3, '#cfc0ad')
      + rect(26, 60, 64, 28, 3, '#cfc0ad')
      + rect(26, 96, 64, 28, 3, '#cfc0ad')
      + rect(32, 30, 8, 22, 1.4, '#e8786e') + rect(42, 28, 9, 24, 1.4, '#f2c155')
      + rect(53, 32, 8, 20, 1.4, '#7eb890') + rect(64, 29, 10, 23, 1.4, '#739cd4')
      + rect(32, 66, 9, 22, 1.4, '#c48fd1') + rect(44, 68, 8, 20, 1.4, '#f0945d')
      + rect(56, 65, 11, 23, 1.4, '#86bed9')
      + rect(30, 102, 26, 20, 3, '#d9b584') + rect(62, 102, 24, 20, 3, '#d9b584')
      + '</g>';
  } else if (id === 'furn-hearth') {
    vb = '0 0 140 150';
    defs = grad(p + 'br', [[0, '#c87c64'], [1, '#985442']])
      + rGrad(p + 'fr', [[0, '#fff7bd'], [.45, '#ffaa44'], [1, '#d94d26', 0]]);
    body = oval(68, 136, 56, 12, '#3a221238')
      + `<g transform="skewY(18) translate(0 -20)">`
      + path('M18 30H102V132H18Z', `url(#${p}br)`, 1.8, '#783f30')
      + path('M102 30L122 22V124L102 132Z', '#7f4435', 1.4, '#633326')
      + path('M10 22H108L128 14H30Z', '#e9d8c4', 1.6, '#9c7d64')
      + rect(10, 22, 98, 10, 3, '#b88b68', 'stroke="#78543a" stroke-width="1.4"')
      + path('M34 130V84a26 26 0 0 1 52 0v46Z', '#3a2622')
      + oval(60, 110, 22, 18, `url(#${p}fr)`, 'class="hearth-flame"')
      + path('M46 126Q50 100 60 112Q64 90 73 110Q78 118 72 126Z', '#ff9933', 0, '', 'class="hearth-flame"')
      + path('M52 126Q56 110 60 116Q65 106 68 126Z', '#ffe87c', 0, '', 'class="hearth-flame"')
      + rect(28, 6, 8, 16, 2, '#fff7dc') + oval(32, 3, 2.2, 3.6, '#ffcc55')
      + '</g>';
  } else if (id === 'furn-rug') {
    vb = '0 0 280 120';
    body = `<g transform="rotate(-14 140 60)">`
      + oval(140, 62, 124, 42, '#b2c8d8', 'stroke="#8da7ba" stroke-width="3"')
      + oval(140, 62, 98, 32, '#f5eee4', 'stroke="#9fb7c9" stroke-width="2" stroke-dasharray="9 6"')
      + oval(140, 62, 64, 20, '#d2e0ea')
      + oval(140, 62, 28, 9, '#fff9f2')
      + '</g>';
  } else if (id === 'furn-bed') {
    vb = '0 0 190 132';
    defs = grad(p + 'qt', [[0, '#f7beb2'], [1, '#e0897c']]);
    body = oval(95, 112, 82, 18, '#3d241232')
      + `<g transform="skewY(-14) translate(0 18)">`
      + rect(18, 22, 146, 48, 10, '#a6744c', 'stroke="#704a2e" stroke-width="1.8"')
      + rect(28, 32, 52, 24, 10, '#fffaf0', 'stroke="#e0d3be" stroke-width="1.4"')
      + rect(96, 32, 52, 24, 10, '#fffaf0', 'stroke="#e0d3be" stroke-width="1.4"')
      + rect(20, 48, 142, 48, 10, `url(#${p}qt)`, 'stroke="#b86358" stroke-width="1.6"')
      + path('M20 62Q56 54 92 62T162 62', 'none', 3, '#fff0e6', 'opacity=".82"')
      + rect(18, 86, 146, 14, 5, '#966540', 'stroke="#664227" stroke-width="1.6"')
      + '</g>';
  } else if (id === 'furn-sofa') {
    vb = '0 0 182 118';
    defs = grad(p + 'sf', [[0, '#fffbf4'], [1, '#efe2cc']]);
    body = oval(90, 102, 76, 14, '#3d241230')
      + `<g transform="skewY(-10) translate(0 12)">`
      + path('M22 66Q16 26 48 26Q64 10 88 20Q112 10 128 26Q160 26 154 66Z', `url(#${p}sf)`, 1.8, '#c9b498')
      + rect(14, 52, 24, 40, 11, '#f5ead6', 'stroke="#c9b498" stroke-width="1.6"')
      + rect(138, 52, 24, 40, 11, '#f5ead6', 'stroke="#c9b498" stroke-width="1.6"')
      + rect(30, 54, 116, 34, 11, '#fff7ea', 'stroke="#c9b498" stroke-width="1.6"')
      + rect(40, 40, 26, 22, 8, '#f5b5a8', 'transform="rotate(-8 53 51)" stroke="#d48c7e" stroke-width="1.2"')
      + rect(110, 40, 26, 22, 8, '#a8c8b6', 'transform="rotate(8 123 51)" stroke="#7b9e8b" stroke-width="1.2"')
      + '</g>';
  } else if (id === 'furn-lamp') {
    vb = '0 0 88 156';
    defs = rGrad(p + 'gl', [[0, '#fff7c4', .95], [.55, '#ffd773', .4], [1, '#ffd773', 0]]);
    body = oval(44, 148, 22, 6, '#3b241232')
      + oval(44, 48, 42, 42, `url(#${p}gl)`, 'class="lamp-glow"')
      + rect(41, 56, 6, 88, 3, '#b88c4a')
      + oval(44, 144, 20, 6.5, '#9c7238')
      + path('M16 56 26 24H62L72 56Z', '#ffe7a6', 1.8, '#c79c52')
      + line('M34 24 30 56M44 24V56M54 24 58 56', '#e0b86c', 1.3);
  } else {
    // furn-table 斜角微缩白木小圆桌 + 双椅 + 茶具（高度还原参考图中心视觉焦点！）
    vb = '0 0 176 128';
    body = oval(88, 108, 72, 16, '#3a221232')
      // 后侧小椅
      + rect(60, 26, 30, 24, 5, '#fffaf2', 'stroke="#c9b8a4" stroke-width="1.6"')
      + rect(58, 48, 34, 8, 3, '#f2e8da', 'stroke="#c9b8a4" stroke-width="1.4"')
      // 左侧小椅
      + rect(20, 48, 24, 34, 5, '#fffaf2', 'stroke="#c9b8a4" stroke-width="1.6"')
      + rect(24, 72, 28, 10, 4, '#f2e8da', 'stroke="#c9b8a4" stroke-width="1.4"')
      + rect(24, 82, 6, 22, 2, '#d8c9b5') + rect(44, 82, 6, 22, 2, '#d8c9b5')
      // 右侧小椅
      + rect(130, 52, 24, 34, 5, '#fffaf2', 'stroke="#c9b8a4" stroke-width="1.6"')
      + rect(122, 74, 28, 10, 4, '#f2e8da', 'stroke="#c9b8a4" stroke-width="1.4"')
      + rect(126, 84, 6, 22, 2, '#d8c9b5') + rect(144, 84, 6, 22, 2, '#d8c9b5')
      // 中心圆木桌（暖白桌面 + 立体桌柱）
      + rect(78, 66, 20, 38, 4, '#e5d6c2', 'stroke="#bfa98e" stroke-width="1.4"')
      + oval(88, 104, 28, 8, '#d4c1aa')
      + path('M46 60Q88 38 130 60Q88 84 46 60Z', '#fffcf7', 2, '#cbb8a1')
      + path('M46 60Q88 84 130 60V68Q88 92 46 68Z', '#e9dccc', 1.4, '#cbb8a1')
      // 桌面小点心与花茶
      + oval(82, 54, 9, 7, '#f7d89a', 'stroke="#c99c52" stroke-width="1.1"')
      + oval(98, 58, 6, 5, '#fff6eb', 'stroke="#c9b498" stroke-width="1"')
      + oval(70, 62, 5, 4, '#b8d4be', 'stroke="#7fa389" stroke-width="1"');
  }

  return svgEl(vb, `<defs>${defs}</defs>${body}`, cls);
}

export function towerSvg(id) {
  const p = `sv${++svSeq}_`;
  let defs = '';
  let inner = oval(45, 90, 31, 6, '#23362f3b');
  if (id === 'arrow-tower') {
    defs = grad(p + 'wd', [[0, '#e3ad6e'], [1, '#a96b34']]);
    inner += path('M24 90L31 32H59L66 90Z', `url(#${p}wd)`, 1.6, '#643d22')
      + path('M20 34H70L65 44H25Z', '#c98849', 1.5, '#643d22')
      + path('M16 34L45 10L74 34Z', '#c96846', 1.5, '#643022')
      + rect(37, 46, 16, 18, 3, '#4c3222')
      + path('M45 55L76 48', 'none', 2.4, '#ffebaa')
      + path('M72 44L79 48L72 52Z', '#fff6dc');
  } else if (id === 'cannon-tower') {
    defs = grad(p + 'st', [[0, '#d8dfd9'], [1, '#828e88']]);
    inner += path('M20 90L26 30H64L70 90Z', `url(#${p}st)`, 1.6, '#4f5954')
      + rect(18, 22, 12, 14, 2, '#b8c2bc', 'stroke="#4f5954" stroke-width="1.3"')
      + rect(39, 22, 12, 14, 2, '#b8c2bc', 'stroke="#4f5954" stroke-width="1.3"')
      + rect(60, 22, 12, 14, 2, '#b8c2bc', 'stroke="#4f5954" stroke-width="1.3"')
      + rect(34, 48, 22, 22, 11, '#3e4743')
      + `<g transform="translate(46 38) rotate(-14)">${rect(-6, -7, 36, 14, 5, '#3b4248', 'stroke="#1f2529" stroke-width="1.4"')}${oval(30, 0, 3.5, 7, '#646e75')}</g>`
      + oval(76, 31, 4.5, 4.5, '#ffe384');
  } else if (id === 'frost-tower') {
    defs = grad(p + 'fr', [[0, '#eefbff'], [.5, '#8ad5f2'], [1, '#3f8bb8']])
      + rGrad(p + 'gl', [[0, '#ffffff'], [.5, '#a8ecff', .8], [1, '#58c4f2', 0]]);
    inner += path('M22 90L31 36H59L68 90Z', `url(#${p}fr)`, 1.5, '#326b91')
      + oval(45, 22, 20, 20, `url(#${p}gl)`)
      + path('M45 6L57 22L45 38L33 22Z', '#f4fdff', 1.5, '#326b91')
      + star(45, 22, 1.15, '#fff');
  } else {
    defs = grad(p + 'au', [[0, '#fff4b8'], [.5, '#f0be4a'], [1, '#b67a21']])
      + rGrad(p + 'gl', [[0, '#fffef0'], [.45, '#ffe478', .85], [1, '#f4ae2b', 0]]);
    inner += path('M21 90L29 34H61L69 90Z', `url(#${p}au)`, 1.6, '#7a5216')
      + rect(38, 52, 14, 24, 7, '#634315')
      + oval(45, 22, 24, 24, `url(#${p}gl)`)
      + path('M27 34L45 6L63 34Z', '#ffe382', 1.5, '#8a5d17')
      + star(45, 20, 1.35, '#fff');
  }
  return svgEl('0 0 90 100', `<defs>${defs}</defs>${inner}`);
}

const BEAST_IDS = new Set(['cheetah', 'tiger', 'bear', 'lion', 'shark']);

export function beastSvg(id) {
  const safeId = BEAST_IDS.has(id) ? id : 'cheetah';
  const node = document.createElement('span');
  node.className = 'beast-sprite';
  node.dataset.beast = safeId;
  node.setAttribute('aria-hidden', 'true');
  node.style.backgroundImage = `url('${new URL(`./beast-sprites/${safeId}.webp?v=1`, import.meta.url).href}')`;
  return node;
}

export const beastSprite = beastSvg;
