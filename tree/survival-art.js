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

// ---------- 2. 房屋装扮小游戏：全空间横剖面房间背景（800×450，支持墙纸/地板切换） ----------
export function roomBackdropSvg(level = 1, night = false, decor = {}) {
  const lv = Math.max(1, Math.min(3, level));
  const p = `rm${++svSeq}_`;
  const palettes = {
    1: { wallA: '#fbf3e4', wallB: '#efdfc5', dado: '#dfc4a1', trim: '#c7a47b', floorA: '#d9b184', floorB: '#b98b5b', plank: '#a87c4f', beam: '#9e6f49' },
    2: { wallA: '#f2f5eb', wallB: '#dce6d4', dado: '#c9d6be', trim: '#94aa8b', floorA: '#cfa97e', floorB: '#ae8356', plank: '#9c7146', beam: '#7a5c44' },
    3: { wallA: '#f7f1fa', wallB: '#e6dcf0', dado: '#d8cae6', trim: '#a997c2', floorA: '#c9a684', floorB: '#a47d5b', plank: '#926d4d', beam: '#6e587e' },
  };
  const pal = { ...palettes[lv], ...(decor.wall ?? {}), ...(decor.floor ?? {}) };
  const floorStyle = decor.floor?.style ?? 'plank';
  const skyA = night ? '#1b284d' : '#96cdf2';
  const skyB = night ? '#32487d' : '#d8f0ff';

  const defs = grad(p + 'wall', [[0, night ? '#2e385c' : pal.wallA], [1, night ? '#242c49' : pal.wallB]])
    + grad(p + 'side', [[0, night ? '#232c4a' : pal.dado], [1, night ? '#1c233c' : pal.wallB]], 0, 0, 1, 0)
    + grad(p + 'fl', [[0, night ? '#664a38' : pal.floorA], [1, night ? '#483428' : pal.floorB]])
    + grad(p + 'sky', [[0, skyA], [1, skyB]])
    + grad(p + 'ceil', [[0, night ? '#1d2440' : '#f4e6cf'], [1, night ? '#2b3556' : pal.wallA]])
    + rGrad(p + 'moon', [[0, '#fff9d6'], [.5, '#ffe79e', .45], [1, '#ffe79e', 0]]);

  // 透视地板纹样（木地板 / 蜂蜜棋盘 / 暖灰石板 / 柔绒）
  const planks = [];
  if (floorStyle !== 'soft') {
    for (let i = 0; i <= 10; i += 1) {
      const xTop = 100 + i * 60;
      const xBot = -60 + i * 92;
      planks.push(`<line x1="${xTop}" y1="286" x2="${xBot}" y2="450" stroke="${night ? '#35261e' : pal.plank}" stroke-width="${floorStyle === 'stone' ? 1.8 : 1.4}" opacity="${floorStyle === 'checker' ? .26 : .32}"/>`);
    }
  }
  const hLines = floorStyle === 'soft'
    ? ''
    : [312, 342, 376, 414].map(y =>
      `<line x1="0" y1="${y}" x2="800" y2="${y}" stroke="${night ? '#35261e' : pal.plank}" stroke-width="${floorStyle === 'stone' ? 1.6 : 1.1}" opacity="${floorStyle === 'checker' ? .25 : .2}"/>`
    ).join('');
  let checkerTiles = '';
  if (floorStyle === 'checker' && !night) {
    const rows = [286, 312, 342, 376, 414, 450];
    for (let r = 0; r < rows.length - 1; r += 1) {
      for (let c = 0; c < 10; c += 1) {
        if ((r + c) % 2 !== 0) continue;
        const t1 = (rows[r] - 286) / 164;
        const t2 = (rows[r + 1] - 286) / 164;
        const lerp = (a, b, t) => a + (b - a) * t;
        const xl1 = lerp(100 + c * 60, -60 + c * 92, t1);
        const xr1 = lerp(100 + (c + 1) * 60, -60 + (c + 1) * 92, t1);
        const xl2 = lerp(100 + c * 60, -60 + c * 92, t2);
        const xr2 = lerp(100 + (c + 1) * 60, -60 + (c + 1) * 92, t2);
        checkerTiles += `<polygon points="${xl1.toFixed(1)},${rows[r]} ${xr1.toFixed(1)},${rows[r]} ${xr2.toFixed(1)},${rows[r + 1]} ${xl2.toFixed(1)},${rows[r + 1]}" fill="#fff7e6" opacity=".32"/>`;
      }
    }
  }

  // 后墙中央大窗（实时反映昼夜）
  const skyContent = night
    ? oval(424, 128, 22, 22, `url(#${p}moon)`)
      + path('M421 116a11 11 0 1 0 10 18 9 9 0 1 1-10-18Z', '#fff4bd')
      + star(364, 118, .65) + star(384, 146, .45) + star(446, 152, .5) + star(402, 112, .4)
    : oval(432, 122, 16, 16, '#ffe588')
      + oval(370, 148, 26, 10, '#fff', 'opacity=".85"') + oval(392, 146, 18, 9, '#fff', 'opacity=".9"')
      + oval(436, 162, 18, 7, '#fff', 'opacity=".7"');
  const hillColor = night ? '#274452' : '#96c57a';
  const mainWin = `<g class="rm-center-win">`
    + rect(336, 92, 128, 106, 10, night ? '#594132' : '#9c6e49')
    + `<clipPath id="${p}wc">${rect(344, 100, 112, 90, 5, '#000')}</clipPath>`
    + `<g clip-path="url(#${p}wc)">`
    + rect(344, 100, 112, 90, 0, `url(#${p}sky)`)
    + skyContent
    + path(`M340 188Q378 156 410 174T462 172V194H340Z`, hillColor)
    + '</g>'
    // 窗格与窗帘
    + line('M400 100V190M344 146H456', night ? '#594132' : '#9c6e49', 4)
    + path('M332 90Q356 122 346 196H328V90Z', night ? '#5c6e8f' : '#fff6e7', 1.2, night ? '#3f4f6d' : '#decbb0', 'opacity=".92"')
    + path('M468 90Q444 122 454 196H472V90Z', night ? '#5c6e8f' : '#fff6e7', 1.2, night ? '#3f4f6d' : '#decbb0', 'opacity=".92"')
    + rect(326, 86, 148, 8, 4, night ? '#594132' : '#8d613e')
    + rect(332, 192, 136, 9, 3, night ? '#664a38' : '#b2825a')
    + '</g>';

  // 墙面细节点缀：Lv3 加顶梁星辉彩灯串
  const fairyLights = lv === 3
    ? path('M80 48Q400 92 720 48', 'none', 1.8, '#8a7a68', 'opacity=".55"')
      + [150, 220, 290, 360, 440, 510, 580, 650].map((x, i) => {
        const y = 55 + Math.sin((i + 1) / 9 * Math.PI) * 20;
        return oval(x, y, 10, 10, '#ffe899', 'opacity=".22"') + oval(x, y, 3.8, 3.8, '#fff2ad');
      }).join('')
    : '';

  const inner = ''
    // 顶部天花板与斜梁
    + path('M0 0H800V48L700 84H100L0 48Z', `url(#${p}ceil)`)
    + path('M0 44L100 78H700L800 44V54L700 88H100L0 54Z', night ? '#3a2d28' : pal.beam, 0, '', 'opacity=".9"')
    // 左右侧墙（轻微内收形成娃娃屋全空间立体感）
    + path('M0 48 100 84V286L0 356Z', `url(#${p}side)`)
    + path('M800 48 700 84V286L800 356Z', `url(#${p}side)`)
    // 后墙
    + rect(100, 84, 600, 202, 0, `url(#${p}wall)`)
    // 护墙板与腰线
    + rect(100, 226, 600, 60, 0, night ? '#202741' : pal.dado, 'opacity=".78"')
    + path('M0 248 100 226H700L800 248V254L700 232H100L0 254Z', night ? '#3b4363' : pal.trim)
    // 地板与踢脚线
    + path('M0 356 100 286H700L800 356V450H0Z', `url(#${p}fl)`)
    + checkerTiles
    + planks.join('') + hLines
    + path('M0 356 100 286H700L800 356V364L700 294H100L0 364Z', night ? '#3b2e28' : '#b28860', 0, '', 'opacity=".55"')
    // 墙角微阴影增强纵深
    + path('M100 84H116V286H100Z', '#000', 0, '', 'opacity=".05"')
    + path('M684 84H700V286H684Z', '#000', 0, '', 'opacity=".05"')
    + mainWin
    + fairyLights;

  return svgEl('0 0 800 450', `<defs>${defs}</defs>${inner}`, 'house-bg-svg');
}

// ---------- 3. 室内家具槽位与高清矢量绘制（房间大图 + 底部托盘共用） ----------
// x, y 是槽位中心百分比，w 是宽度百分比，z 是前后层叠顺序
export const ROOM_SLOTS = [
  { id: 'furn-painting', x: 24.5, y: 29.5, w: 12.5, z: 2, label: '挂画墙' },
  { id: 'furn-window',   x: 75.5, y: 31.0, w: 13.5, z: 2, label: '花窗墙' },
  { id: 'furn-shelf',    x: 13.5, y: 54.0, w: 14.5, z: 3, label: '左墙角' },
  { id: 'furn-hearth',   x: 84.5, y: 56.5, w: 16.0, z: 3, label: '右墙角' },
  { id: 'furn-rug',      x: 50.0, y: 78.5, w: 36.0, z: 4, label: '中央地面' },
  { id: 'furn-bed',      x: 24.5, y: 73.5, w: 23.0, z: 5, label: '休息区' },
  { id: 'furn-sofa',     x: 71.0, y: 71.5, w: 20.5, z: 5, label: '沙发区' },
  { id: 'furn-lamp',     x: 89.0, y: 69.0, w: 10.5, z: 6, label: '灯角' },
  { id: 'furn-table',    x: 49.0, y: 80.5, w: 17.5, z: 7, label: '餐桌区' },
];

export function furnitureSvg(id, cls = '') {
  const p = `fn${++svSeq}_`;
  let vb = '0 0 120 120';
  let defs = '';
  let body = '';

  if (id === 'furn-painting') {
    vb = '0 0 120 96';
    defs = grad(p + 'sk', [[0, '#222f5d'], [.65, '#47568e'], [1, '#847ca8']]);
    body = rect(8, 10, 104, 78, 6, '#3d281a24')
      + rect(6, 6, 108, 80, 6, '#b07e4e', 'stroke="#785130" stroke-width="2.5"')
      + rect(14, 14, 92, 64, 3, `url(#${p}sk)`)
      + oval(82, 32, 10, 10, '#fff2b0')
      + path('M14 64Q38 42 64 58T106 54V78H14Z', '#2d3f61')
      + path('M14 70Q46 56 76 68T106 66V78H14Z', '#4d658a')
      + star(36, 30, .85) + star(54, 42, .55) + star(66, 24, .5);
  } else if (id === 'furn-window') {
    vb = '0 0 120 128';
    defs = grad(p + 'sky', [[0, '#9bd4f7'], [1, '#e1f4ff']]);
    body = rect(16, 14, 88, 98, 42, '#7d5638')
      + rect(24, 22, 72, 82, 34, `url(#${p}sky)`)
      + path('M24 62A34 34 0 0 1 96 62Z', '#f4b5c5', 0, '', 'opacity=".55"')
      + path('M60 22V104M24 62H96', 'none', 4, '#7d5638')
      + rect(14, 104, 92, 11, 4, '#9c6c46', 'stroke="#6c492e" stroke-width="1.5"')
      // 窗台盆栽
      + path('M34 104 38 92H50L54 104Z', '#c9724f')
      + path('M44 92Q32 82 36 74Q44 80 44 92ZM44 92Q56 80 54 72Q44 78 44 92Z', '#6fa55d')
      + oval(44, 78, 3.2, 3.2, '#f598aa');
  } else if (id === 'furn-shelf') {
    vb = '0 0 120 150';
    body = oval(60, 142, 48, 7, '#3f281430')
      + rect(14, 10, 92, 132, 6, '#9d6c45', 'stroke="#6b462a" stroke-width="2"')
      + rect(22, 20, 76, 30, 3, '#6e492e')
      + rect(22, 58, 76, 30, 3, '#6e492e')
      + rect(22, 96, 76, 30, 3, '#6e492e')
      // 上排彩色绘本
      + rect(28, 26, 9, 24, 1.5, '#e8786e') + rect(39, 24, 10, 26, 1.5, '#f2c155')
      + rect(51, 28, 8, 22, 1.5, '#7eb890') + rect(61, 25, 11, 25, 1.5, '#739cd4')
      // 小绿植
      + path('M80 50 82 42H91L93 50Z', '#d48560')
      + oval(86.5, 38, 7, 5.5, '#72ab62')
      // 中排书籍
      + rect(28, 63, 10, 25, 1.5, '#c48fd1') + rect(40, 66, 9, 22, 1.5, '#f0945d')
      + rect(51, 62, 12, 26, 1.5, '#86bed9') + rect(70, 74, 24, 14, 2, '#f4e4c1')
      // 下排收纳筐
      + rect(28, 102, 28, 24, 4, '#d9b584', 'stroke="#a17c4c" stroke-width="1.2"')
      + rect(64, 102, 28, 24, 4, '#d9b584', 'stroke="#a17c4c" stroke-width="1.2"');
  } else if (id === 'furn-hearth') {
    vb = '0 0 130 144';
    defs = grad(p + 'br', [[0, '#c8735b'], [1, '#9e5140']])
      + rGrad(p + 'fr', [[0, '#fff7bd'], [.45, '#ffaa44'], [1, '#d94d26', 0]]);
    body = oval(65, 136, 54, 8, '#3a221238')
      + rect(18, 26, 94, 110, 4, `url(#${p}br)`, 'stroke="#783b2d" stroke-width="2"')
      + rect(10, 18, 110, 13, 4, '#9a6842', 'stroke="#664228" stroke-width="1.8"')
      // 砖块肌理
      + line('M24 44h18m18 0h20m14 0h12M24 66h12m64 0h12M24 94h12m64 0h12', '#823f30', 2, 'opacity=".45"')
      // 拱形炉膛与跳动火焰
      + path('M36 134V84a29 29 0 0 1 58 0v50Z', '#3a2622')
      + oval(65, 114, 24, 20, `url(#${p}fr)`, 'class="hearth-flame"')
      + path('M50 130Q54 104 64 114Q68 92 78 112Q84 120 78 130Z', '#ff9933', 0, '', 'class="hearth-flame"')
      + path('M56 130Q60 112 65 118Q70 108 74 130Z', '#ffe87c', 0, '', 'class="hearth-flame"')
      + rect(12, 130, 106, 9, 3, '#a69d91', 'stroke="#756d63" stroke-width="1.5"')
      // 壁炉架上的小花瓶与蜡烛
      + rect(28, 6, 8, 12, 2, '#fff7dc') + oval(32, 3, 2.2, 3.6, '#ffcc55')
      + oval(94, 12, 7, 7, '#8ab09d') + oval(94, 5, 4, 4, '#f7b2c4');
  } else if (id === 'furn-rug') {
    vb = '0 0 260 90';
    body = oval(130, 46, 118, 34, '#e6b8a2', 'stroke="#c98b74" stroke-width="3"')
      + oval(130, 46, 96, 26, '#f9e6d2', 'stroke="#dda38b" stroke-width="2" stroke-dasharray="8 5"')
      + oval(130, 46, 62, 16, '#eec9b6')
      + oval(130, 46, 28, 8, '#fff4e6');
  } else if (id === 'furn-bed') {
    vb = '0 0 180 126';
    defs = grad(p + 'qt', [[0, '#f7b2a6'], [1, '#df8073']]);
    body = oval(90, 116, 78, 9, '#3d241236')
      // 床头板
      + rect(14, 16, 152, 54, 14, '#a6744c', 'stroke="#704a2e" stroke-width="2"')
      + rect(24, 24, 132, 34, 8, '#bc8a60')
      // 白色大枕头
      + rect(26, 36, 56, 28, 12, '#fffaf0', 'stroke="#e0d3be" stroke-width="1.5"')
      + rect(98, 36, 56, 28, 12, '#fffaf0', 'stroke="#e0d3be" stroke-width="1.5"')
      // 蓬松拼布被子与床尾板
      + rect(18, 54, 144, 54, 12, `url(#${p}qt)`, 'stroke="#b86358" stroke-width="1.8"')
      + path('M18 68Q54 58 90 68T162 68', 'none', 3, '#fff0e6', 'opacity=".8"')
      + rect(14, 96, 152, 14, 6, '#966540', 'stroke="#664227" stroke-width="1.8"')
      + rect(22, 108, 12, 10, 3, '#704a2e') + rect(146, 108, 12, 10, 3, '#704a2e');
  } else if (id === 'furn-sofa') {
    vb = '0 0 176 112';
    defs = grad(p + 'sf', [[0, '#fffbf4'], [1, '#efe2cc']]);
    body = oval(88, 103, 74, 8, '#3d241230')
      // 云朵靠背
      + path('M22 68Q14 26 48 26Q64 10 88 20Q112 10 128 26Q162 26 154 68Z', `url(#${p}sf)`, 2, '#cbb89c')
      // 坐垫与扶手
      + rect(14, 54, 24, 42, 12, '#f5ead6', 'stroke="#cbb89c" stroke-width="1.8"')
      + rect(138, 54, 24, 42, 12, '#f5ead6', 'stroke="#cbb89c" stroke-width="1.8"')
      + rect(30, 56, 116, 36, 12, '#fff7ea', 'stroke="#cbb89c" stroke-width="1.8"')
      // 抱枕
      + rect(40, 42, 26, 22, 8, '#f5b5a8', 'transform="rotate(-10 53 53)" stroke="#d48c7e" stroke-width="1.2"')
      + rect(110, 42, 26, 22, 8, '#a8c8b6', 'transform="rotate(10 123 53)" stroke="#7b9e8b" stroke-width="1.2"')
      + rect(30, 92, 10, 10, 3, '#8a6140') + rect(136, 92, 10, 10, 3, '#8a6140');
  } else if (id === 'furn-lamp') {
    vb = '0 0 88 156';
    defs = rGrad(p + 'gl', [[0, '#fff7c4', .95], [.55, '#ffd773', .4], [1, '#ffd773', 0]]);
    body = oval(44, 148, 22, 5.5, '#3b241232')
      + oval(44, 48, 42, 42, `url(#${p}gl)`, 'class="lamp-glow"')
      + rect(41, 56, 6, 88, 3, '#b88c4a')
      + oval(44, 144, 20, 6, '#9c7238')
      + path('M16 56 26 24H62L72 56Z', '#ffe7a6', 1.8, '#c79c52')
      + line('M34 24 30 56M44 24V56M54 24 58 56', '#e0b86c', 1.3);
  } else {
    // furn-table 圆木餐桌
    vb = '0 0 156 108';
    defs = grad(p + 'tb', [[0, '#d8a773'], [1, '#b57f4b']]);
    body = oval(78, 98, 64, 8.5, '#3a221230')
      // 两张小圆凳
      + rect(12, 62, 26, 10, 5, '#c9935f', 'stroke="#7d5230" stroke-width="1.4"')
      + rect(18, 72, 5, 22, 2, '#8c5e38') + rect(28, 72, 5, 22, 2, '#8c5e38')
      + rect(118, 62, 26, 10, 5, '#c9935f', 'stroke="#7d5230" stroke-width="1.4"')
      + rect(124, 72, 5, 22, 2, '#8c5e38') + rect(134, 72, 5, 22, 2, '#8c5e38')
      // 桌腿与桌面
      + rect(48, 56, 8, 40, 3, '#8c5e38') + rect(100, 56, 8, 40, 3, '#8c5e38')
      + oval(78, 50, 52, 16, `url(#${p}tb)`, 'stroke="#7d5230" stroke-width="1.8"')
      // 茶壶与小杯
      + oval(72, 42, 10, 8, '#fff7e8', 'stroke="#c9b498" stroke-width="1.2"')
      + oval(72, 34, 3, 2, '#d48560')
      + rect(88, 41, 9, 8, 2.5, '#f5c2b6', 'stroke="#cc8d7f" stroke-width="1"')
      + rect(52, 43, 8, 7, 2.5, '#b6d4be', 'stroke="#7fa389" stroke-width="1"');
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
