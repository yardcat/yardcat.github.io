// 工坊插画、院里的实物与合影共用同一套矢量小景，只拼接固定图形。
// 每次调用使用唯一渐变前缀，避免同页多个 SVG 实例之间出现 defs ID 冲突。
let uidSeq = 0;

const path = (d, fill, width = 0, border = '#69432f') =>
  `<path d="${d}" fill="${fill}"${width ? ` stroke="${border}" stroke-width="${width}"` : ''}/>`;
const oval = (x, y, rx, ry, fill, extra = '') =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const rect = (x, y, w, h, rx, fill, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
const line = (d, color = '#6e452e', width = 2) => path(d, 'none', width, color);
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const group = (x, y, scale, content) => `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`;
const shine = (x, y, s, color = '#fffbe0') =>
  group(x, y, s, path('M0-10Q1.4-1.6 7.5 0Q1.4 1.6 0 10Q-1.4 1.6-7.5 0Q-1.4-1.6 0-10', color));
const groundShadow = (cx = 60, cy = 82, rx = 47, ry = 6.5) =>
  oval(cx, cy, rx, ry, '#28403838');

const grad = (id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">`
  + stops.map(([offset, color, opacity]) =>
    `<stop offset="${offset}" stop-color="${color}"${opacity != null ? ` stop-opacity="${opacity}"` : ''}/>`).join('')
  + '</linearGradient>';

const rGrad = (id, stops, cx = .38, cy = .3, r = .72) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">`
  + stops.map(([offset, color, opacity]) =>
    `<stop offset="${offset}" stop-color="${color}"${opacity != null ? ` stop-opacity="${opacity}"` : ''}/>`).join('')
  + '</radialGradient>';

const bloom = (x, y, color, center = '#ffe070') =>
  group(x, y, 1,
    row(5, i => `<g transform="rotate(${72 * i})">${oval(0, -4.8, 4.2, 5.1, color)}</g>`)
    + oval(0, 0, 3.2, 3.2, center)
    + oval(-1, -1, 1.1, .9, '#fff9de'));

const leafCluster = (x, y, s = 1, c1 = '#6fa468', c2 = '#99c97b') =>
  group(x, y, s,
    path('M0 6C-10 4-13-6-5-11C-1-14 7-12 10-5C13 2 7 7 0 6Z', c1)
    + path('M-3 2C-9 0-9-7-3-10C1-11 6-8 6-3C6 1 1 3-3 2Z', c2));

const ginkgoFan = (x, y, s = 1, rot = 0, color = '#f4c752', vein = '#c58d26') =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">`
  + path('M0 8Q0 0-12-7Q-11-18-1-15L0-10L1-15Q11-18 12-7Q0 0 0 8Z', color, 1, '#b87f24')
  + line('M0 8v5M0 4L-6-8M0 4L0-9M0 4L6-8', vein, .9)
  + '</g>';

const rabbit = () =>
  oval(0, 12, 10, 2.4, '#29403628')
  + oval(-3.4, -14, 3.1, 9.6, '#fff4ea') + oval(-3.4, -14, 1.5, 6.8, '#f5c2ba')
  + oval(4.1, -13.5, 3, 9.2, '#ffecdf') + oval(4.1, -13.5, 1.4, 6.4, '#f2b7af')
  + oval(0, 3, 10.2, 9.4, '#fff8f0') + oval(0, -4, 8.6, 7.6, '#fffaf5')
  + oval(9.5, 6.5, 3.3, 3.1, '#fff')
  + oval(-3.2, -4.5, 1.35, 1.85, '#3b2e29') + oval(3.5, -4.5, 1.35, 1.85, '#3b2e29')
  + oval(-3.6, -5.2, .45, .55, '#fff') + oval(3.1, -5.2, .45, .55, '#fff')
  + oval(-5.3, -2, 1.7, 1.1, '#f4b5b0') + oval(5.6, -2, 1.7, 1.1, '#f4b5b0')
  + oval(.15, -2.1, 1.35, 1, '#d67c6a');

const squirrel = () =>
  oval(0, 12, 10.5, 2.5, '#29403628')
  + path('M6 7C19 10 31-3 25-16C20-26 9-17 11-5C12 1 8 4 5 5Z', '#c46233')
  + path('M10 4C18 4 24-4 21-13C19-18 13-14 14-6Z', '#e49257')
  + oval(-1, 3, 9.6, 9.8, '#d97a41') + oval(-2.2, 5.5, 5.8, 6.4, '#ffecd0')
  + path('M-8-5L-6.5-15L-1-9.5L4.5-14.5L7-4.5Z', '#c96836')
  + oval(-4.2, -4.6, 1.5, 1.7, '#352620') + oval(-4.6, -5.2, .5, .55, '#fff')
  + oval(-6.6, -1.5, 1.6, 1, '#e89d86')
  + oval(-5.6, 5.5, 3.1, 3.8, '#935f34') + oval(-5.6, 3.3, 3.4, 2, '#693d20');

// 精致木石小屋组件（树屋、林间小屋、两个人的小木屋共用）
function buildCabin(p, opts = {}) {
  const roofTop = opts.roofTop ?? '#d47455';
  const roofBot = opts.roofBot ?? '#a24e38';
  const wallTop = opts.wallTop ?? '#fdf3df';
  const wallBot = opts.wallBot ?? '#e4caa3';
  const trim = opts.trim ?? '#7d5237';
  const glow = opts.glow ?? true;
  const chimney = opts.chimney !== false;
  const floral = opts.floral !== false;
  const defs = grad(p + 'rf', [[0, roofTop], [1, roofBot]])
    + grad(p + 'wl', [[0, wallTop], [1, wallBot]])
    + grad(p + 'dr', [[0, '#8d5b3b'], [1, '#583724']])
    + grad(p + 'wn', [[0, '#fff7cb'], [1, '#f4ba5b']]);

  const body =
    // 烟囱与轻烟
    (chimney ? path('M72 13H84V33H72Z', '#c9baa5', 1.4, '#7d6e5d')
      + path('M70 11H86V16H70Z', '#8a7b6b', 1.2, '#5a4e42')
      + path('M78 8C75 4 81 1 78-3', 'none', 2.4, '#ffffffaa') : '')
    // 墙体 + 圆石地基 + 屋檐投影
    + path('M25 40H95V79H25Z', `url(#${p}wl)`, 1.6, trim)
    + path('M25 40H95V47Q60 51 25 47Z', '#7c4c2f33')
    + path('M23 73H97V80H23Z', '#b5b8aa', 1.2, '#73796c')
    + row(6, i => oval(29 + i * 12, 76.5, 4.6, 2.5, i % 2 ? '#cdd0c2' : '#9ca193'))
    // 暖棕木骨梁装饰
    + line('M27 40V73M93 40V73M25 56H42M62 56H95', '#a97b5266', 1.4)
    // 圆拱木门与台阶
    + path('M38 79V57a11 11 0 0 1 22 0V79Z', `url(#${p}dr)`, 1.6, '#4b2f1f')
    + path('M40 77V58a9 9 0 0 1 18 0V77Z', 'none', 1.1, '#a97b5755')
    + oval(54.5, 65, 1.8, 1.8, '#ffe085')
    + path('M34 79H64L66 82.5H32Z', '#d6cfc0', 1, '#7a7367')
    // 拱顶格子暖窗 + 窗台花箱
    + rect(67, 50, 20, 17, 3.5, '#71482f')
    + rect(69, 52, 16, 13, 2, glow ? `url(#${p}wn)` : '#99bbd0')
    + line('M77 52V65M69 58.5H85', '#71482f', 1.3)
    + (glow ? oval(77, 58.5, 11, 9, '#ffd97728') : '')
    + (floral ? rect(65, 66, 24, 4.5, 1.6, '#96613d')
      + oval(70, 65.5, 3, 2.5, '#74a862') + oval(77, 65, 3.5, 2.7, '#649852') + oval(83, 65.5, 3, 2.4, '#7aa866')
      + oval(71, 64.5, 1.6, 1.6, '#f69896') + oval(77, 64, 1.8, 1.8, '#ffe47f') + oval(82.5, 64.5, 1.6, 1.6, '#f7b2a1') : '')
    // 屋顶主体 + 瓦片弧线 + 屋脊
    + path('M11 43L39 13H81L109 43Q60 47 11 43Z', '#783625', 1.4, '#56291c')
    + path('M14 40L40 11H80L106 40Q60 43.5 14 40Z', `url(#${p}rf)`, 1.5, '#723424')
    + path('M38 11H82L84 14.5H36Z', '#e79e79')
    // 屋面瓦片排纹
    + row(3, r => {
      const y = 21 + r * 7.5;
      const xStart = 32 - r * 7;
      const count = 6 + r * 2;
      return row(count, i =>
        `<path d="M${xStart + i * 9} ${y}q4.5 3.6 9 0" fill="none" stroke="#fff2dd3d" stroke-width="1.4"/>`);
    })
    // 山墙小圆窗
    + oval(60, 26, 4.6, 4.6, '#71482f')
    + oval(60, 26, 3.3, 3.3, glow ? '#fff2b0' : '#a8c8dc')
    + line('M60 22.7V29.3M56.7 26H63.3', '#71482f', .9);
  return { defs, body };
}

function makeSvg(id, plot = {}, years = 0) {
  const p = `ga${++uidSeq}_`;
  const defsList = [];
  const addDefs = s => { defsList.push(s); return ''; };
  let inner = '';

  switch (id) {
    case 'path': {
      addDefs(grad(p + 'st1', [[0, '#f3efe4'], [1, '#cfc8b6']]) + grad(p + 'st2', [[0, '#e3e8df'], [1, '#b6beb0']]));
      inner = path('M6 74Q34 55 62 67T114 54Q118 68 94 76T30 82Q8 83 6 74Z', '#8fb47466')
        + [[14, 71, 10, 5.2, 1], [31, 63, 11, 5.6, 2], [49, 60, 12, 6, 1], [67, 67, 11.5, 5.8, 2],
           [85, 62, 10.5, 5.4, 1], [103, 55, 10, 5, 2], [40, 74, 6.2, 3.2, 2], [79, 75, 6.8, 3.4, 1]]
          .map(([x, y, rx, ry, t]) =>
            oval(x, y + 2.8, rx, ry, '#45594738')
            + oval(x, y, rx, ry, `url(#${p}st${t})`, 'stroke="#7e8577" stroke-width="1"')
            + oval(x - rx * .25, y - ry * .32, rx * .45, ry * .3, '#ffffff88')).join('')
        + bloom(22, 56, '#ffd2dc', '#ffe378')
        + bloom(93, 73, '#fff6dc', '#f6c85d')
        + shine(58, 43, .72, '#fff5a6') + shine(82, 36, .52, '#fff5a6');
      break;
    }
    case 'toy': {
      addDefs(grad(p + 'bn', [[0, '#fffdf5'], [1, '#ead7b2']]));
      inner = groundShadow(60, 76, 36, 5.5)
        + `<g transform="translate(60 48) rotate(-14)">`
        + path('M-30-9C-42-18-50 0-37 4C-49 16-33 27-26 12H26C33 27 49 16 37 4C50 0 42-18 30-9Z', `url(#${p}bn)`, 1.8, '#b49263')
        + path('M-24-4H24', 'none', 2.4, '#ffffffaa')
        + path('M-20 8H20', 'none', 1.8, '#d4b48388')
        // 中间暖红小蝴蝶结
        + path('M0 0L-11-7Q-15 0-11 7ZM0 0L11-7Q15 0 11 7Z', '#e46c5c', 1.2, '#9e3e33')
        + oval(0, 0, 3.6, 3.6, '#f2937e', 'stroke="#9e3e33" stroke-width="1"')
        + '</g>'
        + shine(92, 26, .65);
      break;
    }
    case 'chime': {
      addDefs(rGrad(p + 'dome', [[0, '#ffffff', .92], [.45, '#b6edf0', .76], [1, '#4aa1a5', .88]], .34, .28)
        + grad(p + 'tag', [[0, '#e8f7fb'], [1, '#b8e1ea']]));
      inner = line('M60 4V17', '#a68251', 2.4)
        + oval(60, 17, 4.5, 4.5, '#f4cf72', 'stroke="#a67a30" stroke-width="1.2"')
        // 玻璃钟罩
        + path('M27 43C27 14 93 14 93 43C77 50 43 50 27 43Z', `url(#${p}dome)`, 1.6, '#43898f')
        + path('M36 39C38 24 49 20 58 20', 'none', 3.2, '#ffffffcc')
        + oval(76, 30, 3.5, 6.2, '#ffffff99', 'transform="rotate(-22 76 30)"')
        + path('M28 42Q60 49 92 42', 'none', 2, '#d8f9f8')
        // 悬垂海玻璃与贝壳
        + line('M39 46V63M60 48V69M81 46V61', '#7ea8ad', 1.5)
        + oval(39, 55, 2.4, 2.4, '#fff7dc') + oval(81, 53, 2.4, 2.4, '#fff7dc')
        + path('M39 62Q46 69 39 77Q32 69 39 62Z', '#9be2e8', 1.2, '#4f919b')
        + path('M81 60Q88 67 81 75Q74 67 81 60Z', '#f9c29f', 1.2, '#b97856')
        + path('M52 67H68L70 84Q60 88 50 84Z', `url(#${p}tag)`, 1.2, '#629ca8')
        + line('M56 73H64M55 78H65', '#478491', 1.3)
        + oval(60, 62, 3.8, 3.2, '#ffe18b', 'stroke="#b4802a" stroke-width="1"')
        + shine(31, 25, .62, '#e8fbff');
      break;
    }
    case 'bookmark': {
      addDefs(grad(p + 'bm', [[0, '#2a6f69'], [1, '#184744']]) + grad(p + 'au', [[0, '#fff0ad'], [1, '#d9a137']]));
      inner = groundShadow(60, 86, 26, 4.5)
        + path('M60 14C66 2 84 4 86 15', 'none', 3.4, '#f0be59')
        + path('M86 15L82 28M86 15L89 29M86 15L86 30', 'none', 2, '#f0be59')
        + path('M36 12H84V84L60 71L36 84Z', `url(#${p}bm)`, 1.8, '#173836')
        + path('M41 17H79V77L60 66.5L41 77Z', 'none', 1.2, `url(#${p}au)`)
        + oval(60, 18, 3.2, 3.2, '#f6d179', 'stroke="#805b1b" stroke-width="1"')
        + ginkgoFan(60, 46, 1.35, -6, `url(#${p}au)`, '#a8741c')
        + shine(72, 29, .55);
      break;
    }
    case 'ice': {
      addDefs(grad(p + 'ic1', [[0, '#f8feff'], [.55, '#bce9ff'], [1, '#68b0d6']])
        + grad(p + 'ic2', [[0, '#d8f5ff'], [1, '#4b92bd']])
        + grad(p + 'ic3', [[0, '#ffffff'], [1, '#9cd8f5']]));
      inner = groundShadow(60, 81, 39, 6)
        + path('M17 77L12 43L27 28L39 48L44 77Z', `url(#${p}ic2)`, 1.3, '#5293b8')
        + path('M76 77L82 40L97 26L107 45L94 77Z', `url(#${p}ic2)`, 1.3, '#5293b8')
        + path('M36 78L43 22L60 7L77 22L84 78Z', `url(#${p}ic1)`, 1.5, '#4c8fb5')
        + path('M60 7L77 22L84 78H60Z', `url(#${p}ic2)`)
        + path('M60 7L43 22L53 49L60 78Z', `url(#${p}ic3)`, 0)
        + path('M27 28L39 48L28 77L17 77Z', '#ffffff55')
        + oval(60, 77, 42, 6, '#e8f8ff', 'stroke="#78b1cf" stroke-width="1"')
        + shine(52, 28, 1.05, '#ffffff') + shine(89, 44, .75, '#eefbff') + shine(28, 49, .6, '#ffffff');
      break;
    }
    case 'nest': {
      addDefs(grad(p + 'ns', [[0, '#b57b45'], [1, '#6f4526']]) + rGrad(p + 'egg', [[0, '#f4fffa'], [1, '#9fd5d1']]));
      inner = line('M6 68Q58 76 114 48', '#6f4d35', 7)
        + line('M8 65Q58 72 112 46', '#98704f', 2.4)
        + leafCluster(98, 46, .95, '#689e52', '#97c768')
        + leafCluster(21, 61, .8, '#5f914b', '#8ebc64')
        // 窝内阴影与小雏鸟
        + oval(60, 48, 39, 13, '#4f3222')
        + oval(75, 45, 10, 12.5, `url(#${p}egg)`, 'stroke="#639894" stroke-width="1.2" transform="rotate(14 75 45)"')
        + oval(73, 41, 2.2, 3.6, '#ffffffaa', 'transform="rotate(14 73 41)"')
        + oval(49, 41, 14.5, 13.5, '#f6d268') + oval(44, 31, 12.5, 11.5, '#ffe896')
        + oval(44, 21, 3.6, 2.2, '#f4cf66', 'transform="rotate(-18 44 21)"')
        + oval(40, 29, 1.9, 2.2, '#2d2625') + oval(39.4, 28.2, .65, .75, '#fff')
        + oval(47, 33, 2.8, 1.7, '#f29e8c')
        + path('M32 30L21 34L33 37Z', '#ea8238', 1, '#a95119')
        // 编织鸟窝外壳
        + path('M14 46Q60 60 106 46C104 75 84 82 60 82C36 82 16 75 14 46Z', `url(#${p}ns)`, 1.6, '#5c3821')
        + line('M18 52Q60 66 102 52M22 61Q60 76 98 61M29 70Q60 82 91 70', '#d8a164aa', 2.4)
        + line('M24 55L44 73M51 58L74 75M86 55L66 76', '#5d392188', 2);
      break;
    }
    case 'den': {
      addDefs(grad(p + 'rk', [[0, '#c8cec3'], [1, '#7a877d']]) + grad(p + 'ms', [[0, '#9ac677'], [1, '#5d8b4e']])
        + rGrad(p + 'in', [[0, '#5a3a2c'], [1, '#2d1c16']]));
      inner = groundShadow(60, 81, 50, 6.5)
        + path('M13 79C12 18 108 18 107 79Z', `url(#${p}rk)`, 1.6, '#5d685f')
        // 层叠圆溪石
        + [[22, 65, 11, 7], [25, 48, 10, 7.5], [38, 34, 12, 8], [58, 29, 13, 8.5],
           [79, 34, 12, 8], [94, 48, 10.5, 7.5], [96, 65, 11, 7]]
          .map(([x, y, rx, ry], i) =>
            oval(x, y, rx, ry, i % 2 ? '#b4bbb0' : '#d8dcd0', 'stroke="#6e776f" stroke-width="1"')
            + oval(x - rx * .2, y - ry * .25, rx * .45, ry * .3, '#ffffff55')).join('')
        // 顶部青苔盖顶与小花
        + path('M24 39Q41 18 60 22Q80 17 97 38Q82 31 66 36Q46 28 24 39Z', `url(#${p}ms)`)
        + bloom(46, 26, '#ffd2d9') + bloom(74, 28, '#fff4cf')
        // 拱形窝门与温暖干草垫
        + path('M35 79C35 37 85 37 85 79Z', `url(#${p}in)`, 2, '#4d3a2c')
        + oval(60, 77, 25, 5.5, '#f2ca70', 'stroke="#b48332" stroke-width="1"')
        + line('M41 77H79M48 74L71 79', '#ffe8a8', 1.6)
        // 门边小贝壳与水波光点
        + path('M92 78Q97 70 103 78Z', '#f9cfad', 1, '#a97455')
        + oval(20, 77, 5, 3, '#a4dbe5', 'stroke="#588f9e" stroke-width=".9"');
      break;
    }
    case 'dock': {
      addDefs(
        grad(p + 'dw', [[0, '#ecc38c'], [.55, '#d9a86d'], [1, '#c18a52']])
        + grad(p + 'dw2', [[0, '#e2b075'], [1, '#bd834c']])
        + grad(p + 'dp', [[0, '#bd8b59'], [1, '#7d5031']])
        + grad(p + 'sh', [[0, '#1a5268', 0], [.16, '#1d5c72', .22], [1, '#123f54', .32]])
        + grad(p + 'foam', [[0, '#e5ffff', 0], [.28, '#f2ffff', .58], [.5, '#d8fbfb', .18], [.72, '#f2ffff', .5], [1, '#e5ffff', 0]], 0, 0, 1, 0)
      );
      const beams = path('M44 7L13 86H24L54 7ZM76 7L107 86H96L66 7Z', `url(#${p}dp)`, 1, '#6a4428aa');
      const posts = [[44.5, 4, 3.8, 21], [75.5, 4, 3.8, 21], [14.5, 54, 5.4, 33], [105.5, 54, 5.4, 33]]
        .map(([x, y, w, h]) => path(`M${x - w / 2} ${y}H${x + w / 2}L${x + w / 2 + .6} ${y + h}H${x - w / 2 - .6}Z`, `url(#${p}dp)`, 1, '#58361fcc')
          + oval(x, y + 1.5, w / 2 - .3, 1.7, '#d9aa76')
          + oval(x, y + h - 1.4, w / 2 + .4, 1.2, '#6d4528')).join('');
      const rails = path('M44.5 6Q34 27 14.5 55M75.5 6Q86 27 105.5 55', 'none', 1.6, '#f3dfb6')
        + path('M44.5 9Q34 30 14.5 58M75.5 9Q86 30 105.5 58', 'none', 1.2, '#9b744b99');
      // 桥面由远到近逐块放宽，两端接入对岸与近岸草线，边缘用浅色水光羽化。
      const planks = row(10, i => {
        const t = i / 9;
        const y = 7 + t * 67;
        const hw = 16 + t * 31;
        const h = 4.2 + t * 4.6;
        const dx = 1 + t * 2;
        return path(`M${60 - hw} ${y}Q60 ${y - 1.1} ${60 + hw} ${y}L${60 + hw + dx} ${y + h}Q60 ${y + h + 1.1} ${60 - hw - dx} ${y + h}Z`,
          i % 2 ? `url(#${p}dw2)` : `url(#${p}dw)`, 1, '#805734aa')
          + line(`M${60 - hw + 3} ${y + 1.5}Q60 ${y + .6} ${60 + hw - 3} ${y + 1.5}`, '#ffe6b980', 1.15)
          + oval(60 - hw + 4.5, y + h * .55, .9 + t * .35, .9 + t * .35, '#6b4528')
          + oval(60 + hw - 4.5, y + h * .55, .9 + t * .35, .9 + t * .35, '#6b4528');
      });
      inner = path('M42 8L11 90H109L78 8Z', `url(#${p}sh)`)
        + path('M43 9Q33 32 13 67M77 9Q87 32 107 67', 'none', 2.4, '#bceef2')
        + beams + posts + rails + planks
        + path('M45 7Q60 5.4 75 7M48 11Q60 9.8 72 11', 'none', 2.2, `url(#${p}foam)`)
        + path('M18 86Q60 80 102 86', 'none', 2.4, `url(#${p}foam)`)
        + path('M7 24h9M104 32h8M10 64h7M103 69h9', 'none', 1.2, '#ffffff99')
        + path('M88 20l1.6 3.2M54 78l1.3 2.6', 'none', 1.2, '#fff6cdbb');
      break;
    }
    case 'bench': {
      addDefs(grad(p + 'bk', [[0, '#e59d5a'], [1, '#b86c34']]) + grad(p + 'st', [[0, '#f0b26d'], [1, '#c3763b']]));
      inner = groundShadow(60, 81, 49, 6)
        // 弧形深青铸铁椅腿与扶手
        + path('M22 25L18 80M98 25L102 80', 'none', 5.2, '#3c4c48')
        + path('M14 50C12 45 20 43 24 46L10 62V80M106 50C108 45 100 43 96 46L110 62V80', 'none', 4, '#4c5f5a')
        // 椅背三道木条
        + rect(15, 24, 90, 10, 3, `url(#${p}bk)`, 'stroke="#6f4124" stroke-width="1.3"')
        + rect(15, 37.5, 90, 9.5, 3, `url(#${p}bk)`, 'stroke="#6f4124" stroke-width="1.3"')
        + line('M20 26.8H100M20 40.3H100', '#ffe4ab88', 1.6)
        // 立体座板
        + path('M14 53H106L114 66H6Z', `url(#${p}st)`, 1.5, '#6f4124')
        + line('M18 57H102M13 62H107', '#ffe2a677', 1.5)
        // 金色铆钉与银杏落叶
        + [22, 98].map(x => oval(x, 29, 1.5, 1.5, '#ffe089') + oval(x, 42, 1.5, 1.5, '#ffe089')).join('')
        + ginkgoFan(84, 59, .55, 24)
        + ginkgoFan(34, 79, .45, -35);
      break;
    }
    case 'lamp': {
      addDefs(grad(p + 'cap', [[0, '#5a8b7f'], [1, '#2a4d47']]) + rGrad(p + 'gl', [[0, '#fffef0'], [.45, '#ffe384'], [1, '#e89d3c', .15]]));
      inner = groundShadow(60, 84, 24, 4.5)
        // 灯串弧线与灯泡
        + path('M3 25Q32 41 60 22Q88 41 117 24', 'none', 1.8, '#46544e')
        + row(7, i => {
          const x = 9 + i * 17;
          const y = 30 + Math.sin(i * 1.05) * 4.5;
          return oval(x, y, 4.5, 4.5, '#ffe28455') + oval(x, y, 2.7, 3.6, '#fff8c8', 'stroke="#cf9942" stroke-width=".8"');
        })
        // 雕花铸铁灯柱与底座
        + path('M60 44V83', 'none', 5, '#3b4e4a')
        + path('M46 83Q60 72 74 83Z', '#405650', 1.4, '#243531')
        + oval(60, 50, 6.5, 3, '#58786e')
        // 六角提灯罩与水晶内光
        + `<g class="yard-glow">${oval(60, 31, 24, 22, `url(#${p}gl)`)}${path('M48 22H72L68 41H52Z', '#fff7bd')}${shine(60, 31, 1.15, '#ffffff')}</g>`
        + path('M47 22H73L69 43H51Z', '#d8f4f722', 1.8, '#2d4b46')
        + line('M54 22L56 43M66 22L64 43', '#2d4b46', 1.4)
        + path('M41 22L60 6L79 22Z', `url(#${p}cap)`, 1.6, '#233b36')
        + oval(60, 6, 3.5, 3.5, '#f2d072', 'stroke="#634818" stroke-width="1"')
        + path('M49 43H71L68 47H52Z', '#35564f');
      break;
    }
    case 'grill': {
      addDefs(grad(p + 'bowl', [[0, '#5a6368'], [1, '#2f3538']]) + rGrad(p + 'fire', [[0, '#fff09e'], [.6, '#f28238'], [1, '#b23b26']]));
      inner = groundShadow(60, 82, 38, 5.5)
        // 三脚架与下层置物盘
        + line('M31 80L48 44M89 80L72 44M60 58V80', '#484f52', 4.6)
        + path('M38 66H82', 'none', 3.4, '#8d9396')
        // 半球炭炉与木把手
        + path('M17 40H103C99 67 80 71 60 71C40 71 21 67 17 40Z', `url(#${p}bowl)`, 1.6, '#262b2d')
        + oval(60, 40, 43, 9.5, `url(#${p}fire)`, 'stroke="#434b4e" stroke-width="2.2"')
        // 烤网
        + line('M25 38H95M28 43H92M40 32V48M60 31V49M80 32V48', '#2a3033aa', 1.3)
        // 烤串食材
        + rect(10, 36, 9, 5, 2, '#b87643') + rect(101, 36, 9, 5, 2, '#b87643')
        + oval(40, 36, 8, 5.5, '#e89643', 'stroke="#8e4a1f" stroke-width="1"')
        + oval(58, 35, 9, 6, '#dc5d45', 'stroke="#7e2c21" stroke-width="1"')
        + oval(76, 36.5, 7.5, 5.2, '#f5d263', 'stroke="#a67921" stroke-width="1"')
        // 温柔白烟
        + path('M43 26Q49 18 42 10', 'none', 2.6, '#fff8ece0')
        + path('M61 23Q67 14 60 5', 'none', 2.6, '#fff8ecbe')
        + path('M77 27Q82 20 76 13', 'none', 2.2, '#fff8ecaa');
      break;
    }
    case 'burrow': {
      const c = buildCabin(p + 'b', { roofTop: '#6ea88c', roofBot: '#40755f', wallTop: '#fff3df', wallBot: '#e5caa4' });
      addDefs(c.defs);
      inner = groundShadow(60, 82, 50, 6.5)
        + group(16, 6, .74, c.body)
        + leafCluster(21, 61, .8, '#5f9452', '#95c46c')
        + `<g class="yard-hop">${group(26, 68, 1.05, rabbit())}</g>`
        + group(88, 69, .95, squirrel());
      break;
    }
    case 'sky': {
      addDefs(grad(p + 'st', [[0, '#fff9e6'], [1, '#e8c28a']]) + grad(p + 'cl', [[0, '#ffffff'], [1, '#d8e8f8']]));
      inner = // 浮空阶梯与金色护栏
        row(5, i => {
          const x = 14 + i * 17;
          const y = 66 - i * 11;
          return path(`M${x} ${y}H${x + 24}V${y + 9}H${x}Z`, `url(#${p}st)`, 1.2, '#b98f5c')
            + path(`M${x} ${y}L${x + 5} ${y - 4}H${x + 29}L${x + 24} ${y}Z`, '#fffdf4');
        })
        + path('M14 55L86 11', 'none', 2, '#e6b858')
        + path('M94 9C94 2 108 2 108 9V22H94Z', '#fff4d8', 1.4, '#b88c52')
        + path('M97 22V11Q101 7 105 11V22Z', '#9cc8e8')
        // 环绕柔软云朵
        + path('M6 76Q6 64 20 65Q26 57 38 64Q48 64 46 76Z', `url(#${p}cl)`)
        + path('M64 81Q64 70 77 71Q84 63 97 69Q109 69 108 81Z', `url(#${p}cl)`)
        + shine(28, 28, .85, '#ffe896') + shine(76, 12, 1, '#fff3b8') + shine(108, 40, .65, '#fff3b8');
      break;
    }
    case 'house': {
      const c = buildCabin(p + 'h', { roofTop: '#d78152', roofBot: '#994e32', wallTop: '#fff5e2', wallBot: '#e8cfa6' });
      addDefs(c.defs);
      inner = // 承托木屋的粗壮树干与枝叶
        path('M44 95C46 80 42 74 32 70H88C78 74 74 80 76 95Z', '#7c5338', 1.5, '#543522')
        + path('M18 74H102L106 81H14Z', '#c98e54', 1.6, '#6e4526')
        + line('M18 65H102M22 65V74M40 65V74M78 65V74M98 65V74', '#8d5b34', 2.4)
        // 小绳梯
        + line('M27 74V95M38 74V95M27 81H38M27 88H38', '#e5be82', 2.2)
        // 树屋本体
        + group(12, 2, .8, c.body)
        // 阳台挂花与树冠点缀
        + leafCluster(15, 42, .95, '#689c52', '#a1ce6e')
        + leafCluster(104, 48, .9, '#d6a437', '#f6cf66')
        + ginkgoFan(95, 22, .8, 20)
        + bloom(88, 69, '#ffadb0')
        + oval(18, 80, 3.2, 4, '#ffe995');
      break;
    }
    case 'swing': {
      addDefs(grad(p + 'sw', [[0, '#f2bb77'], [1, '#c37d3d']]));
      inner = line('M29 2V67M91 2V67', '#8b5e3c', 3.4)
        + line('M30 2V67M90 2V67', '#f8dfa2', 1.4)
        + rect(19, 64, 82, 10, 4, `url(#${p}sw)`, 'stroke="#78492b" stroke-width="1.5"')
        + line('M24 67H96', '#ffe8b8aa', 1.5)
        + bloom(29, 25, '#ffa79a') + bloom(91, 36, '#ffd2a0')
        + ginkgoFan(29, 10, .48, -16) + ginkgoFan(91, 14, .45, 22);
      break;
    }
    case 'twig': {
      inner = line('M8 72Q55 68 96 22M68 48L68 23', '#7a5238', 5.5)
        + line('M10 70Q55 66 94 21', '#a67652', 1.8)
        + leafCluster(94, 20, 1.05, '#72a852', '#a7d674')
        + leafCluster(66, 20, .88, '#6a9e4e', '#9ecf6f')
        + leafCluster(43, 55, .75, '#76ab56', '#aede7a');
      break;
    }
    case 'wukong': {
      addDefs(rGrad(p + 'ph', [[0, '#fff2e8'], [.55, '#ffb19e'], [1, '#e8685c']], .38, .3));
      inner = makeSvgInner('twig')
        + path('M88 26C99 26 105 39 97 49C91 56 82 54 78 46C73 36 80 26 88 26Z', `url(#${p}ph)`, 1.2, '#b94d42')
        + shine(82, 34, .45, '#fff5e0');
      break;
    }
    case 'daiyu': {
      addDefs(grad(p + 'pp', [[0, '#fff9ea'], [1, '#f3dfb6']]));
      inner = groundShadow(60, 84, 34, 5)
        + `<g transform="rotate(-4 60 48)">`
        + rect(28, 10, 64, 72, 4, `url(#${p}pp)`, 'stroke="#c9ab78" stroke-width="1.5"')
        + line('M46 25V65M59 22V68M72 26V52', '#7a6050aa', 2.4)
        + bloom(76, 65, '#f68d9b') + ginkgoFan(43, 72, .45, -24)
        + '</g>';
      break;
    }
    case 'guanyu': {
      addDefs(grad(p + 'jd', [[0, '#56b595'], [1, '#1f6452']]) + grad(p + 'gd', [[0, '#ffe896'], [1, '#d2952c']]));
      inner = groundShadow(60, 84, 30, 5)
        + path('M17 22Q52 20 60 7Q68 20 103 22Q98 66 60 83Q22 66 17 22Z', `url(#${p}jd)`, 4, `url(#${p}gd)`)
        + path('M25 27Q53 25 60 16Q67 25 95 27Q91 61 60 75Q29 61 25 27Z', 'none', 1.2, '#ffe9a666')
        + shine(60, 42, 2.2, '#fff0ad');
      break;
    }
    case 'liu-suifeng': {
      const c = buildCabin(p + 'l', { roofTop: '#e08270', roofBot: '#aa4f46', wallTop: '#fff7ea', wallBot: '#ecd5b5' });
      addDefs(c.defs);
      inner = groundShadow(60, 81, 48, 6) + c.body
        + path('M60 29C54 20 44 26 51 35L60 42L69 35C76 26 66 20 60 29Z', '#f26d82', 1.2, '#b83c54')
        + bloom(24, 71, '#ffb1bd') + bloom(96, 71, '#ffd9a8');
      break;
    }
    case 'wrap': {
      addDefs(grad(p + 'sc', [[0, '#e35c47'], [1, '#a93126']]));
      inner = path('M10 19Q60 41 110 19L105 44L93 45L114 78L91 84L75 49Q48 59 7 41Z', `url(#${p}sc)`, 1.6, '#7a241c')
        + line('M12 29Q60 48 106 29M89 67L105 60M92 75L109 68', '#ffd08a', 3.4);
      break;
    }
    case 'light': {
      inner = [[12, 50, .85], [31, 22, 1], [54, 38, .7], [94, 24, 1.05], [108, 64, .75], [79, 53, .8]]
        .map(([x, y, s]) => oval(x, y, 8 * s, 8 * s, '#ffe99438') + shine(x, y, s)).join('');
      break;
    }
    case 'snowman': {
      addDefs(rGrad(p + 'sn', [[0, '#ffffff'], [.7, '#e8f5fc'], [1, '#b6d5ea']], .34, .26));
      inner = groundShadow(60, 82, 30, 5.5)
        + oval(60, 62, 24, 20, `url(#${p}sn)`, 'stroke="#94b8d0" stroke-width="1.2"')
        + oval(60, 34, 16.5, 15.5, `url(#${p}sn)`, 'stroke="#94b8d0" stroke-width="1.2"')
        + oval(54, 32, 2, 2.2, '#344656') + oval(66, 32, 2, 2.2, '#344656')
        + oval(50, 36, 2.6, 1.4, '#f8b7b0') + oval(70, 36, 2.6, 1.4, '#f8b7b0')
        + path('M60 35L45 38.5L60 40.5Z', '#ee8938', 1, '#b55618')
        + path('M43 22L48 10L68 6L77 22Z', '#3b6782', 1.2, '#244559')
        + rect(41, 20, 38, 6, 3, '#e25e50')
        + oval(70, 6, 4.5, 4.5, '#ffe59c')
        + path('M43 47Q60 53 77 47L88 68L78 72L69 51Q58 55 43 47Z', '#d65242', 1, '#922e22')
        + oval(60, 58, 2.2, 2.2, '#364a5b') + oval(60, 68, 2.2, 2.2, '#364a5b');
      break;
    }
    case 'wreath': {
      inner = oval(60, 48, 34, 34, 'none', 'stroke="#639652" stroke-width="8"')
        + row(10, i => bloom(60 + 34 * Math.sin(i * .628), 48 + 34 * Math.cos(i * .628), ['#ff9fb0', '#fff0bb', '#e3a5dc'][i % 3]));
      break;
    }
    case 'firefly': {
      addDefs(rGrad(p + 'ff', [[0, '#fffef2'], [.55, '#ffe582'], [1, '#e89d2f', .25]]));
      inner = line('M60 2V22', '#7a5236', 3.4)
        + oval(60, 51, 31, 29, `url(#${p}ff)`)
        + rect(45, 21, 30, 6, 2.5, '#594233') + rect(44, 73, 32, 6, 2.5, '#594233')
        + path('M45 26L35 39V63L45 74H75L85 63V39L75 26Z', '#fff7cb88', 2.2, '#9b6a38')
        + shine(60, 50, 1.5, '#ffffff') + shine(47, 42, .65, '#ffffff') + shine(72, 59, .65, '#ffffff');
      break;
    }
    case 'leaves': {
      inner = makeSvgInner('twig')
        + ginkgoFan(42, 46, 1.2, -32)
        + path('M77 72C66 56 46 60 53 45C68 38 78 52 90 50C88 64 85 70 77 72Z', '#d86636', 1.2, '#8f3a18')
        + line('M77 72L62 49', '#f8c39b', 1.3);
      break;
    }
    case 'ring': {
      addDefs(rGrad(p + 'rg', [[0, '#fae0ad'], [.7, '#e2ad6c'], [1, '#b97b42']]));
      const count = Math.max(1, years);
      inner = groundShadow(60, 86, 42, 5.5)
        + oval(60, 47, 43, 39, `url(#${p}rg)`, 'stroke="#7a4c28" stroke-width="2.4"')
        + row(count, i => {
          const s = (i + 1) / count;
          return `<ellipse cx="60" cy="47" rx="${s * 38}" ry="${s * 34}" fill="none" stroke="#8e582c88" stroke-width="${i === count - 1 ? 2.4 : 1.7}"/>`;
        });
      break;
    }
    case 'plot': {
      addDefs(grad(p + 'wd', [[0, '#e3ad6d'], [1, '#b5743c']]) + grad(p + 'sl', [[0, '#85583c'], [1, '#5a3925']]));
      inner = groundShadow(60, 81, 52, 6.5)
        + path('M9 58L24 42H96L111 58Z', `url(#${p}sl)`, 1.4, '#4e3120')
        + row(5, i => {
          const x = 22 + i * 19;
          const y = 55;
          if (!plot.stage) return oval(x, y - 1, 3.8, 2.2, '#f5c268');
          const stem = line(`M${x} ${y}Q${x + (i % 2 ? 2 : -2)} ${y - 10} ${x} ${y - 20}`, '#4b824a', 2.6)
            + leafCluster(x - 6, y - 9, .45, '#5f9a52', '#8cc468')
            + leafCluster(x + 6, y - 11, .42, '#5f9a52', '#8cc468');
          const head = plot.stage === 2
            ? bloom(x, y - 22 - (i % 2) * 7, plot.color === 'gold' ? '#f5b041' : '#f795aa')
            : '';
          return stem + head;
        })
        // 圆角原木花槽边框
        + path('M8 58H112L108 79H12Z', `url(#${p}wd)`, 1.5, '#6e4326')
        + rect(5, 55, 110, 7, 3, '#ecc083', 'stroke="#6e4326" stroke-width="1.3"')
        + row(7, i => line(`M${22 + i * 13} 62L${21 + i * 13} 79`, '#88532f66', 1.4));
      break;
    }
    default:
      inner = '';
  }

  return { defs: defsList.join(''), inner };
}

function makeSvgInner(id) {
  return makeSvg(id).inner;
}

export function artwork(id, plot = {}, years = 0) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 120 96');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const { defs, inner } = makeSvg(id, plot, years);
  svg.innerHTML = (defs ? `<defs>${defs}</defs>` : '') + inner;
  return svg;
}
