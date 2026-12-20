// 农村菜圃（左侧耕地）、牧场围栏（右侧草圈）、作物阶段与牛羊绘本风渐变插画。
let fmSeq = 0;

const path = (d, fill, w = 0, s = '#5a3a28', extra = '') =>
  `<path d="${d}" fill="${fill}"${w ? ` stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ''}${extra ? ' ' + extra : ''}/>`;
const oval = (cx, cy, rx, ry, fill, extra = '') =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const rect = (x, y, w, h, rx, fill, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const grad = (id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">`
  + stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')
  + '</linearGradient>';
const makeSvg = (w, h, defs, inner, cls = '') => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('aria-hidden', 'true');
  if (cls) svg.setAttribute('class', cls);
  svg.innerHTML = `${defs ? `<defs>${defs}</defs>` : ''}${inner}`;
  return svg;
};

// 左侧 3×2 木栅栏菜圃底座
export function farmBedSvg() {
  const p = `fm${++fmSeq}_`;
  const defs = grad(p + 'soil', [[0, '#8d6241'], [.55, '#724c30'], [1, '#583821']])
    + grad(p + 'wood', [[0, '#cf9a62'], [1, '#8d5d33']])
    + grad(p + 'rim', [[0, '#c0c988'], [1, '#7c9f58']]);
  let inner = oval(150, 128, 140, 22, '#293c2836')
    // 外围柔软草边
    + path('M18 118Q12 68 42 54H258Q288 68 282 118Q264 140 150 142Q36 140 18 118Z', `url(#${p}rim)`, 1.6, '#506f3c')
    // 后排原木栅栏
    + path('M34 44H266M30 56H270', 'none', 5.5, '#7e522e')
    + path('M34 43H266M30 55H270', 'none', 2.4, '#dca972')
    + [38, 92, 150, 208, 262].map(x =>
      rect(x - 5, 29, 10, 36, 3, `url(#${p}wood)`, 'stroke="#5c3a20" stroke-width="1.3"')
      + oval(x, 31, 4, 2, '#f0cc9c')
    ).join('')
    // 两侧低围栏
    + path('M36 60L22 108M264 60L278 108', 'none', 5, '#865831')
    + path('M36 59L22 107M264 59L278 107', 'none', 2, '#dba870')
    // 松软深褐耕地
    + path('M40 60H260L274 118Q150 130 26 118Z', `url(#${p}soil)`, 1.8, '#4a2e1a')
    // 6 格柔和土垄沟
    + [
      [56, 70, 58, 20], [122, 70, 58, 20], [188, 70, 58, 20],
      [48, 97, 62, 22], [119, 97, 62, 22], [190, 97, 62, 22],
    ].map(([x, y, w, h]) =>
      rect(x, y, w, h, 8, '#5f3c23', 'stroke="#9f724c" stroke-width="1.1"')
      + path(`M${x + 8} ${y + h * .45}H${x + w - 8}`, 'none', 1.4, '#472a16')
    ).join('')
    // 左前角小木水桶
    + path('M14 106L18 124H30L34 106Z', '#b88350', 1.4, '#5e3c22')
    + oval(24, 106, 10, 3.6, '#7ec4db', 'stroke="#5e3c22" stroke-width="1.2"')
    + path('M16 105Q24 94 32 105', 'none', 1.5, '#64452b');
  return makeSvg(300, 148, defs, inner, 'farm-bed-svg');
}

// 右侧木围栏青草牧场底座
export function ranchPenSvg() {
  const p = `rn${++fmSeq}_`;
  const defs = grad(p + 'grass', [[0, '#c8dfa0'], [.55, '#95bf6f'], [1, '#6f9d50']])
    + grad(p + 'wood', [[0, '#cf9a62'], [1, '#8c5a30']])
    + grad(p + 'hay', [[0, '#ffe38c'], [1, '#d39f39']]);
  let inner = oval(150, 128, 140, 22, '#283d2834')
    // 牧场阳光草坪
    + path('M22 114Q14 66 48 54H252Q286 66 278 114Q260 138 150 140Q40 138 22 114Z', `url(#${p}grass)`, 1.8, '#4e733b')
    + oval(112, 106, 46, 14, '#c7ab7c', 'opacity=".35"')
    + oval(226, 78, 36, 12, '#c7ab7c', 'opacity=".38"')
    // 草地小簇
    + [[62, 88], [160, 118], [94, 120], [198, 98]].map(([x, y]) =>
      path(`M${x} ${y}l-3-7m3 7 2-8m0 8 5-5`, 'none', 1.6, '#5c8a43')
    ).join('')
    // 后排原木围栏
    + path('M38 40H262M32 54H268', 'none', 5.8, '#7a4e2b')
    + path('M38 39H262M32 53H268', 'none', 2.4, '#dfb078')
    + [40, 95, 150, 205, 260].map(x =>
      rect(x - 5.5, 24, 11, 38, 3.5, `url(#${p}wood)`, 'stroke="#5a381e" stroke-width="1.3"')
      + oval(x, 26, 4.5, 2.1, '#f3d2a4')
    ).join('')
    // 干草饲槽
    + path('M206 60H256L250 82H212Z', '#9e683a', 1.5, '#59361e')
    + path('M208 61Q218 46 231 53Q246 45 254 61Z', `url(#${p}hay)`, 1.3, '#8f641c')
    + path('M216 58l6-6m8 6 4-7m6 8 5-5', 'none', 1.3, '#b88326')
    // 饮水木桶
    + path('M182 65L185 81H200L203 65Z', '#a97444', 1.4, '#59361e')
    + oval(192.5, 65, 10.5, 3.6, '#84cce0', 'stroke="#59361e" stroke-width="1.2"')
    // 两侧与前侧矮栏（敞开中段方便看到牛羊）
    + path('M34 58L20 110M266 58L280 110M22 112Q46 122 68 124M232 124Q254 122 278 112', 'none', 5.2, '#7d512d')
    + path('M34 57L20 109M266 57L280 109M22 111Q46 121 68 123M232 123Q254 121 278 111', 'none', 2.2, '#e2b37c');
  return makeSvg(300, 148, defs, inner, 'ranch-pen-svg');
}

// 作物各生长阶段绘本图标
export function cropStageSvg(cropId, stage) {
  if (stage === 'sprout') {
    return makeSvg(48, 48, '', oval(24, 39, 12, 3.8, '#3f271544')
      + path('M24 39V27', 'none', 3, '#69a24c')
      + path('M24 29Q14 26 14 19Q22 18 24 29ZM24 27Q34 24 34 17Q26 16 24 27Z', '#8fd168', 1.3, '#467432'));
  }
  if (stage === 'growing') {
    return makeSvg(48, 48, '', oval(24, 40, 14, 4, '#3f271544')
      + path('M24 40V19', 'none', 3.4, '#5a9440')
      + path('M24 31Q11 28 11 19Q21 18 24 31ZM24 29Q37 26 37 17Q27 16 24 29ZM24 21Q17 11 24 6Q31 11 24 21Z', '#78c259', 1.3, '#3c6b2a'));
  }
  const shadow = oval(24, 41, 14, 4, '#3a241440');
  if (cropId === 'wheat') {
    return makeSvg(48, 48, '', shadow
      + path('M17 40Q15 24 22 10M24 40V8M31 40Q33 24 26 10', 'none', 2.4, '#c78c28')
      + [[19, 15], [24, 12], [29, 15], [17, 22], [24, 19], [31, 22], [18, 29], [24, 26], [30, 29]]
        .map(([x, y]) => oval(x, y, 3.2, 4.8, '#f5c74f', 'stroke="#9f6c18" stroke-width=".9"')).join('')
      + path('M16 33H32', 'none', 2.5, '#a85a2c'));
  }
  if (cropId === 'carrot') {
    return makeSvg(48, 48, '', shadow
      + path('M24 19Q14 8 19 6Q24 12 24 19ZM24 19Q24 4 29 6Q27 13 24 19ZM24 19Q34 10 35 16Q28 18 24 19Z', '#62b34c', 1.1, '#3b732d')
      + path('M16 20Q24 16 32 20L24 42Z', '#f28232', 1.5, '#9d4816')
      + path('M20 26h5m-3 6h4', 'none', 1.4, '#ffd0a1'));
  }
  if (cropId === 'sunflower') {
    const petals = Array.from({ length: 10 }, (_, i) => {
      const a = i * 36 * Math.PI / 180;
      const x = 24 + Math.cos(a) * 11;
      const y = 20 + Math.sin(a) * 11;
      return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="5.5" ry="3.2" fill="#ffd23d" stroke="#b57d10" stroke-width=".8" transform="rotate(${i * 36} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }).join('');
    return makeSvg(48, 48, '', shadow
      + path('M24 42V25', 'none', 3.4, '#599441')
      + path('M24 34Q14 34 13 27Q21 26 24 34ZM24 33Q34 32 35 26Q27 25 24 33Z', '#72bc53', 1.1, '#3e6e2c')
      + petals + oval(24, 20, 7.2, 7.2, '#7d4b24', 'stroke="#4a2b14" stroke-width="1.2"')
      + oval(22, 18, 2, 1.3, '#ba7a42'));
  }
  if (cropId === 'pumpkin') {
    return makeSvg(48, 48, '', shadow
      + path('M24 15Q25 8 30 9', 'none', 3, '#58823c')
      + oval(16, 29, 9, 11, '#e67628', 'stroke="#8e3f12" stroke-width="1.3"')
      + oval(32, 29, 9, 11, '#e67628', 'stroke="#8e3f12" stroke-width="1.3"')
      + oval(24, 29, 10, 12, '#f79534', 'stroke="#8e3f12" stroke-width="1.4"')
      + path('M21 21Q20 29 21 37', 'none', 1.8, '#ffcf82', 'opacity=".65"'));
  }
  if (cropId === 'strawberry') {
    return makeSvg(48, 48, '', shadow
      + path('M14 21Q14 14 24 16Q34 14 34 21Q29 41 24 42Q19 41 14 21Z', '#e8485e', 1.5, '#8a1e2f')
      + path('M24 17L15 13L21 17L19 10L24 15L29 10L27 17L33 13Z', '#62b34c', 1.1, '#376c2a')
      + [[19, 24], [24, 22], [29, 24], [21, 30], [27, 30], [24, 35]]
        .map(([x, y]) => oval(x, y, 1.1, 1.6, '#ffe596')).join(''));
  }
  // sapling 银杏树苗
  return makeSvg(48, 48, '', shadow
    + path('M24 41V22', 'none', 4, '#8b5c34')
    + oval(24, 17, 13, 11, '#e6be46', 'stroke="#8a6518" stroke-width="1.3"')
    + oval(18, 19, 7, 6.5, '#f6d564') + oval(29, 14, 7.5, 6.5, '#fff09c'));
}

// 奶牛与绵羊绘本风角色插画
export function ranchAnimalSvg(kind) {
  const p = `ra${++fmSeq}_`;
  if (kind === 'cow') {
    const defs = grad(p + 'bd', [[0, '#ffffff'], [1, '#ece3d5']]);
    const inner = oval(36, 52, 22, 4.5, '#2b3d2438')
      // 尾巴
      + path('M14 30Q6 34 9 43', 'none', 2.4, '#6b5342') + oval(9, 44, 3, 2, '#5c4132')
      // 腿与蹄
      + rect(20, 38, 6.5, 13, 2.5, '#f5efe6', 'stroke="#5c4636" stroke-width="1.2"')
      + rect(38, 38, 6.5, 13, 2.5, '#f5efe6', 'stroke="#5c4636" stroke-width="1.2"')
      + rect(20, 48, 6.5, 4, 1.5, '#4b382d') + rect(38, 48, 6.5, 4, 1.5, '#4b382d')
      // 圆润身体 + 斑块
      + oval(31, 31, 18, 12.5, `url(#${p}bd)`, 'stroke="#5c4636" stroke-width="1.5"')
      + path('M22 21Q29 24 27 32Q21 31 19 25ZM35 28Q41 25 43 32Q39 38 33 34Z', '#694938')
      // 铃铛项圈
      + path('M43 27Q48 33 52 29', 'none', 2.2, '#d85f5f') + oval(47.5, 34, 2.6, 2.6, '#f6c94d', 'stroke="#8e6514" stroke-width=".9"')
      // 头部 + 粉鼻 + 小角 + 耳朵
      + path('M46 15L43 9L49 12ZM57 15L60 9L54 12Z', '#e8cda8', 1, '#6e523a')
      + oval(43, 18, 4.5, 2.8, '#694938', 'transform="rotate(-18 43 18)"')
      + oval(59, 18, 4.5, 2.8, '#f5efe6', 'stroke="#5c4636" stroke-width="1.1" transform="rotate(18 59 18)"')
      + oval(51, 21, 9.5, 8.8, `url(#${p}bd)`, 'stroke="#5c4636" stroke-width="1.4"')
      + oval(51, 25.5, 7.6, 4.8, '#ffb8ba', 'stroke="#a8686a" stroke-width="1"')
      + oval(48.5, 25.5, 1.1, 1.4, '#703d3f') + oval(53.5, 25.5, 1.1, 1.4, '#703d3f')
      + oval(47.5, 19.5, 1.5, 1.8, '#2b2019') + oval(54.5, 19.5, 1.5, 1.8, '#2b2019');
    return makeSvg(68, 58, defs, inner, 'ranch-animal-svg is-cow');
  }
  // 绵羊 sheep
  const defs = grad(p + 'wl', [[0, '#fffef9'], [1, '#e8dfd0']]);
  const inner = oval(34, 52, 20, 4.2, '#2b3d2438')
    // 细小深色腿
    + rect(22, 38, 5, 13, 2, '#6b5344') + rect(37, 38, 5, 13, 2, '#6b5344')
    // 云朵蓬松羊毛
    + [[20, 29, 9], [31, 22, 11], [44, 28, 10], [27, 35, 10], [39, 35, 10], [33, 29, 12]]
      .map(([x, y, r]) => oval(x, y, r, r * .88, `url(#${p}wl)`, 'stroke="#b2a491" stroke-width="1.1"')).join('')
    // 脸朝左
    + oval(14, 26, 4.5, 2.5, '#7a5a46', 'transform="rotate(-24 14 26)"')
    + oval(28, 25, 4.5, 2.5, '#7a5a46', 'transform="rotate(24 28 25)"')
    + oval(20, 27, 7.6, 8.2, '#876652', 'stroke="#523c2e" stroke-width="1.3"')
    + oval(20, 19.5, 6.2, 4.2, '#fffef8')
    + oval(17.5, 26, 1.4, 1.6, '#231812') + oval(22.5, 26, 1.4, 1.6, '#231812')
    + path('M18 30q2 1.8 4 0', 'none', 1.2, '#3d281f');
  return makeSvg(68, 58, defs, inner, 'ranch-animal-svg is-sheep');
}
