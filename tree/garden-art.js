// 工坊插画、院里的实物与合影共用同一套矢量小景，只拼接固定图形。
const path = (d, color, width = 0, border = '#70432d') =>
  `<path d="${d}" fill="${color}" stroke="${border}" stroke-width="${width}"/>`;
const oval = (x, y, rx, ry, color) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}"/>`;
const line = (d, color = '#78472d', width = 2) => path(d, 'none', width, color);
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const group = (x, y, scale, content) => `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`;
const shine = (x, y, s) => group(x, y, s, path('M0-10Q1-1 7 0Q1 1 0 10Q-1 1-7 0Q-1-1 0-10', '#fffad0'));
const shadow = oval(60, 81, 50, 6, '#34543e49');
const cabin = path('M26 39H94V78H26Z', '#c08047', 2) + path('M26 40H94V51L26 45', '#9d5c34')
  + row(4, i => line('M28 ' + (52 + i * 7) + 'h64', '#a9693c'))
  + path('M12 40 43 11H83L108 40 99 44H19Z', '#87472d', 2)
  + path('M16 37 43 10H83L105 37Z', '#b7583d')
  + row(6, i => line('M' + (45 + i * 7) + ' 12l' + (i * 7 - 20) + ' 24', '#e79859', 2.7))
  + path('M38 78V58a10 10 0 0 1 20 0V78Z', '#604432', 2)
  + oval(53, 65, 1.7, 1.7, '#ffe286') + path('M67 53H84V69H67Z', '#ffde7a', 3)
  + line('M75 53v16m-8-8h17');
const branch = line('M10 71Q61 70 91 23M70 48L69 26', '#775239', 5)
  + path('M86 30Q77 2 111 6Q109 29 86 30M69 35Q42 33 49 12Q70 11 69 35M63 55Q95 39 101 55Q76 68 63 55', '#93bb59');
const bone = path('M35 36C15 19 3 47 21 49C6 70 32 79 36 59L84 58C90 76 113 62 99 48C118 37 94 15 83 36Z', '#fff1cc', 3, '#ad7346')
  + line('M29 57 32 52H87L92 55', '#e7ca98', 5);
const bloom = (x, y, color) => group(x, y, 1, row(5, i => `<g transform="rotate(${72 * i})">${oval(0, -5, 4.6, 5.6, color)}</g>`) + oval(0, 0, 3.5, 3.5, '#ffdf6c'));
const rabbit = oval(0, 0, 11, 12, '#ffefd1') + oval(-3, -13, 3, 10, '#fff3df') + oval(4, -13, 3, 10, '#ffdfc7')
  + oval(-3, -2, 1.4, 2, '#563b26') + oval(4, -2, 1.4, 2, '#563b26') + oval(0, 2, 1.4, 1.2, '#cf724d');
const squirrel = path('M7 6Q0-4 8-8C26-30 34 6 17 9Q10 13 5 6', '#b25529', 1)
  + oval(0, 2, 12, 12, '#d5773a') + path('M-10-3L-7-15 0-8 7-14 10-2', '#c06032') + oval(-5, -2, 2, 2, '#44322e')
  + oval(-4, 6, 6, 6, '#ffe6ba');
const art = {
  path: row(7, i => group(i * 15 + 12, 69 - 8 * Math.sin(i), 1, oval(0, 4, 10, 5, '#747b6a') + oval(0, 1, 10, 5, i % 2 ? '#beb39e' : '#e1d8b7'))),
  toy: group(7, 12, .87, bone),
  chime: line('M60 6v20M31 38v19M56 36v34M83 38v15', '#987550') + path('M23 40Q60-8 95 40Q61 48 23 40', '#4d9c90', 2)
    + path('M23 38Q60 1 95 38Q62 29 23 38', '#b8e7c6') + oval(60, 17, 6, 5, '#ffd674')
    + [31, 56, 83].map((x, i) => group(x, [59, 69, 56][i], 1, path('M0-8Q22 2 1 16Q-18 2 0-8', i === 1 ? '#ffac6a' : '#a6e6ea', 1.5, '#6b9a91') + shine(0, 3, .55))).join(''),
  bookmark: path('M37 12H81V84L59 72 37 84Z', '#448377', 2) + line('M60 16V4L85 9', '#efbd57', 4)
    + path('M59 56Q58 46 42 37Q42 26 56 30L59 35 61 30Q74 25 76 37Q62 47 59 56', '#ffe384') + line('M60 48 57 62', '#f4c45c'),
  ice: shadow + path('M24 78 10 43 26 29 44 46 54 13 67 7 80 42 96 31 108 46 88 78', '#bfe9ff', 2, '#619dac')
    + path('M25 78 11 44 31 51 26 30 56 75 55 14 65 29 68 8 75 69 97 32 96 55 107 46 86 78', '#7bbbd5') + shine(51, 39, 1) + shine(86, 58, .8),
  nest: oval(60, 55, 45, 22, '#6e4233') + oval(53, 44, 19, 19, '#f3d071') + oval(42, 33, 15, 15, '#ffe795')
    + oval(37, 30, 2, 2.5, '#322827') + path('M27 32 16 37 30 39', '#dc7342') + oval(73, 51, 12, 15, '#d6efec')
    + path('M10 47Q53 62 108 46Q98 81 62 80Q25 82 10 47', '#a46536', 2) + line('M12 48Q69 67 109 48M23 61Q56 82 104 54M32 70 88 74', '#dda054', 4),
  den: shadow + path('M9 78C8 4 111 5 111 78Z', '#b5804b', 3) + row(6, i => oval(18 + i * 17, [49, 34, 25, 25, 34, 49][i], 13, 11, i % 2 ? '#988e70' : '#bcb39b'))
    + path('M32 78C34 28 87 28 88 78', '#5e4136') + line('M19 77Q49 66 98 79', '#ffcd6c', 5),
  dock: row(6, i => group(60, 16 + i * 10, .6 + i * .08, path('M-47 0H47L51 12H-51Z', '#d49655', 2)))
    + [14, 103, 29, 90].map((x, i) => group(x, i < 2 ? 54 : 8, 1, line('M0 0V29', '#754831', 9) + oval(0, 0, 5, 3, '#ffc77e'))).join(''),
  bench: shadow + line('M23 27V78M92 27V78M14 61V80M103 61V80', '#624536', 6)
    + path('M15 24H101V40H15ZM15 43H101V53H15ZM16 55H100L112 66H5Z', '#c87e42', 2)
    + line('M18 26H99M9 64H108', '#ffcb76', 3),
  lamp: shadow + line('M60 22V81M41 81H79M5 22Q31 37 60 19Q91 37 116 21', '#4d4b43', 4)
    + row(7, i => oval(8 + i * 17, 29 + 5 * Math.sin(i * 1.14), 3, 5, '#ffe785'))
    + path('M41 21 61 5 79 21 72 46H49Z', '#395d55', 2)
    + `<g class="yard-glow">${path('M46 23H74L68 40H52Z', '#fff8b2')}${shine(60, 31, 1.3)}</g>`,
  grill: shadow + line('M30 79 49 40M91 79 69 40M36 64H81', '#513d35', 6)
    + path('M14 38H105Q89 69 60 61Q28 62 14 38', '#744431', 2) + line('M12 39H109', '#464845', 5)
    + row(4, i => oval(29 + 20 * i, 32, 10, 8, i % 2 ? '#e2663e' : '#f3c75a')) + line('M49 21Q60 14 49 6M74 19Q83 16 76 7', '#fff4db', 4),
  burrow: shadow + group(25, 3, .88, cabin) + `<g class="yard-hop">${group(27, 65, 1.25, rabbit)}</g>${group(79, 68, 1, squirrel)}`,
  sky: path('M6 73H31V59H53V43H75V25H99V10H113V22H103V36H81V53H59V68H36V83H6Z', '#ffe1a3', 2, '#ad7633')
    + shine(89, 11, 1.3) + shine(34, 37, 1.2),
  house: cabin + line('M8 79H110M19 67H103M19 61V78M101 61V78M36 83V96M51 83V96M36 88H51', '#603f2d', 4) + bloom(87, 69, '#fab38c'),
  swing: line('M30 0V68M88 0V68', '#694530', 3) + path('M22 65H96V74H22Z', '#dc9950', 2) + bloom(29, 28, '#f98770'),
  twig: branch, wukong: branch + oval(88, 40, 12, 14, '#f9a178'), daiyu: path('M26 10 90 4 97 81 33 88Z', '#ffecbb', 1.5)
    + line('M44 29 45 65M56 25 59 70M67 22 69 48', '#705645', 3) + bloom(82, 67, '#f88b86'),
  guanyu: path('M14 23Q52 23 60 7Q74 23 106 23Q100 67 60 83Q20 63 14 23', '#32846e', 5, '#ffc254') + shine(60, 42, 2.5),
  'liu-suifeng': cabin + bloom(59, 28, '#f69584'),
  wrap: path('M9 18Q60 39 109 19L105 44 95 45 116 76 93 83 76 49Q48 58 7 40Z', '#c94e3a', 2)
    + line('M11 28Q60 47 105 29M91 68 107 61', '#ffba73', 4),
  light: row(6, i => shine([8, 28, 53, 96, 109, 81][i], [51, 24, 39, 26, 67, 54][i], .75)),
  snowman: shadow + oval(60, 64, 26, 21, '#d9f0fc') + oval(58, 61, 23, 19, '#fffefa')
    + oval(60, 33, 17, 17, '#fffefa') + oval(54, 31, 2, 2, '#494636') + oval(66, 31, 2, 2, '#494636')
    + path('M60 35 44 39 60 40Z', '#e88336') + path('M40 23 47 12 68 6 78 23Z', '#42687f')
    + line('M44 48Q60 53 78 47L87 66', '#d25341', 7) + oval(70, 6, 4, 4, '#fbd78a'),
  wreath: row(10, i => bloom(60 + 34 * Math.sin(i * .628), 48 + 34 * Math.cos(i * .628), ['#fa949e', '#ffefb8', '#e491c4'][i % 3])),
  firefly: line('M60 0V20M45 23H75M46 79H74', '#7a4c38', 6)
    + path('M44 25 34 37V64L45 77H75L86 64V37L76 25Z', '#ffe181', 3, '#9c603c')
    + shine(60, 51, 1.7) + shine(46, 42, .7) + shine(72, 60, .7),
  leaves: branch + path('M55 53Q45 38 11 36Q10 17 27 14L32 20 34 13Q46 12 49 22Q44 27 55 53', '#efae35')
    + path('M80 70Q65 48 43 66Q47 91 80 70', '#cf6331'),
};

export function artwork(id, plot = {}, years = 0) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 120 96');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  if (id === 'ring') {
    svg.innerHTML = oval(60, 47, 43, 39, '#efbe79') + row(years, i => {
      const scale = (i + 1) / years;
      return `<ellipse cx="60" cy="47" rx="${scale * 42}" ry="${scale * 37}" fill="none" stroke="#995b31" stroke-width="3"/>`;
    });
  } else if (id === 'plot') {
    svg.innerHTML = shadow + path('M5 60 25 43H95L115 60 109 79H10Z', '#814b34', 2)
      + row(5, i => group(20 + i * 20, 58, 1, plot.stage ? line('M0 0V-17', '#437143', 3)
        + path('M0-3Q-15-6-10-16Q-3-15 0-3Q2-15 11-13Q14-4 0-3', '#80ac46')
        + (plot.stage === 2 ? bloom(0, -23 - i % 2 * 8, plot.color === 'gold' ? '#f0a134' : '#f58e99') : '') : oval(0, -3, 4, 2, '#ffc674')))
      + row(9, i => path(`M${7 + 12 * i} 60h10v17h-10Z`, i % 2 ? '#cca464' : '#ecbb78'));
  } else svg.innerHTML = art[id] ?? '';
  return svg;
}
