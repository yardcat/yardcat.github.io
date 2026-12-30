/* 环视的正面各自按原画像素标注，天气和笔迹沿同一条窗沿裁切。 */
(function (global) {
  'use strict';

  var bedside = {
    image: 'cabin-bedside', src: 'assets/cabin-bedside-pan.webp?v=5.1.0',
    width: 1086, height: 1448, focus: [554, 707],
    glass: [457, 286, 372, 455],
    edge: [[480, 376], [817, 286], [821, 391], [829, 454], [829, 682],
      [806, 660], [788, 652], [798, 679], [779, 684], [782, 709], [755, 712],
      [780, 732], [790, 741], [477, 731], [466, 658], [459, 612], [457, 502], [469, 442]],
    hearth: [257, 623, 131, 177],
    spots: { bed: [616, 1136, 432], window: [575, 770, 165], fire: [466, 896, 158], rug: [380, 916, 148] },
    hits: {
      logs: [185, 801, 150, 128], fire: [220, 588, 204, 213], books: [245, 404, 177, 143],
      'books-table': [14, 264, 161, 470], bed: [316, 905, 770, 543],
      lamp: [930, 425, 156, 161], kettle: [693, 753, 127, 92]
    },
    bulbs: [[496, 337], [518, 342], [561, 339], [588, 327], [616, 312], [650, 313],
      [677, 304], [704, 286], [747, 281], [779, 265], [802, 248]],
    candles: [[371, 430], [397, 466], [419, 772]],
    cup: [757, 782],
    dust: [365, 684, 440, 198],
    moon: [693, 401],
    lights: [[704, 604]],
    reflection: [704, 628, 38, 90]
  };

  var wide = {
    image: 'cabin-wide', src: 'assets/cabin-wide.webp?v=5.0.0',
    width: 1672, height: 941, focus: [836, 470.5],
    glass: [432, 87, 907, 430],
    edge: [[496, 88], [720, 88], [787, 96], [840, 93], [897, 87], [1066, 94],
      [1136, 88], [1282, 87], [1292, 158], [1312, 232], [1339, 295], [1335, 515],
      [645, 517], [624, 464], [607, 426], [550, 433], [516, 424], [469, 436],
      [432, 433], [432, 298], [461, 237], [482, 157]],
    hearth: [58, 407, 205, 242],
    spots: { bed: [1217, 677, 304], window: [916, 552, 155], fire: [451, 742, 196], rug: [657, 813, 242] },
    hits: {
      logs: [0, 651, 166, 243], fire: [43, 406, 236, 244], books: [619, 511, 151, 68],
      bed: [813, 578, 859, 363], tv: [1474, 143, 192, 182],
      'books-table': [1414, 801, 249, 70], lamp: [1431, 343, 144, 164], kettle: [1366, 673, 142, 123]
    },
    bulbs: [[535, 49], [595, 50], [631, 66], [675, 78], [724, 89], [787, 93], [833, 91],
      [877, 85], [907, 76], [951, 55], [987, 75], [1034, 86], [1080, 90], [1123, 83], [1153, 73], [1196, 58]],
    candles: [[275, 212], [311, 229], [335, 567]],
    cup: [1431, 728],
    dust: [240, 527, 801, 250],
    moon: [1062, 156],
    lights: [[911, 377], [1090, 372], [1218, 370]],
    reflection: [1090, 397, 65, 91],
    tv: [1487, 153, 161, 159],
    tvEdge: [[1487, 198], [1648, 153], [1648, 294], [1488, 312]]
  };

  function choose(width, height, mode) {
    // 横向原画按高度铺满竖屏时，甚至放不下整扇窗。
    return width < height * 1.18 && mode !== 'wide' && mode !== 'tv' ? bedside : wide;
  }

  function place(el, box) {
    el.style.left = box[0] + 'px';
    el.style.top = box[1] + 'px';
    el.style.width = box[2] + 'px';
    el.style.height = box[3] + 'px';
  }

  function polygon(points, x, y) {
    return points.map(function (p) { return (p[0] - x) + 'px ' + (p[1] - y) + 'px'; }).join(', ');
  }

  function placeLights(container, points) {
    container.replaceChildren();
    points.forEach(function (p, i) {
      var glow = document.createElement('i');
      glow.style.left = p[0] + 'px';
      glow.style.top = p[1] + 'px';
      glow.style.animationDelay = -i * 1.37 + 's';
      container.appendChild(glow);
    });
  }

  function mount(world, room) {
    var shell = world.querySelector('.room-shell');
    world.dataset.room = room.image;
    world.style.width = room.width + 'px';
    world.style.height = room.height + 'px';
    // 切换机位会重排所有叠层。先等相应主景到位，避免慢网下看到悬空的火焰和猫。
    world.setAttribute('aria-busy', 'true');
    var pane = room.glass;
    function ready() {
      // 雪夜原画把远山和窗框画在了一起。只取玻璃内的像素做远景，
      // 画笔、窗帘和反光仍贴在原来的玻璃上，不随远景位移。
      var lake = world.querySelector('.lake-distance');
      lake.width = pane[2];
      lake.height = pane[3];
      lake.getContext('2d').drawImage(shell, pane[0], pane[1], pane[2], pane[3],
        0, 0, pane[2], pane[3]);
      world.removeAttribute('aria-busy');
    }
    shell.onload = ready;
    shell.onerror = function () {
      world.removeAttribute('aria-busy');
      shell.alt = '小屋插画未能载入，请稍后刷新页面。';
    };
    shell.src = room.src;
    if (shell.complete && shell.naturalWidth) ready();
    ['.window-opening', '.hs-window', '.glass-draw-zone'].forEach(function (selector) {
      var el = world.querySelector(selector);
      place(el, pane);
      el.style.clipPath = 'polygon(' + polygon(room.edge, pane[0], pane[1]) + ')';
    });
    // 窗景已画入主景，关灯只压暗窗内，避免又盖上一层灰雾。
    var outline = room.edge.concat([room.edge[0]]);
    world.querySelector('.room-darkness').style.clipPath =
      'polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ' + polygon(outline, 0, 0) + ')';
    place(world.querySelector('.fire-stage'), room.hearth);
    // 浮尘限制在炉膛和被沿之间，避免经过猫脸。转屏时沿用原来的运动相位。
    var dust = world.querySelector('.dust-motes');
    place(dust, room.dust);
    if (!dust.childElementCount) {
      for (var i = 0; i < 24; i++) {
        var mote = document.createElement('i');
        mote.style.left = (i * 37 % 98) + '%';
        mote.style.top = (23 + i * 59 % 76) + '%';
        mote.style.animationDelay = -(i * 3.19 % 13) + 's';
        mote.style.animationDuration = (7 + i * 13 % 8) + 's';
        dust.appendChild(mote);
      }
    }
    placeLights(world.querySelector('.string-lights-glow'), room.bulbs);
    placeLights(world.querySelector('.candle-halos'), room.candles);
    var cup = room.cup;
    place(world.querySelector('.kettle-steam-fx'), [cup[0] - 31, cup[1] - 108, 62, 108]);
    place(world.querySelector('.tea-ready-chip'), [cup[0] - 105, cup[1] - 88, 140, 45]);
    var tv = world.querySelector('.tv-screen');
    tv.hidden = !room.tv;
    if (room.tv) {
      place(tv, room.tv);
      tv.style.clipPath = 'polygon(' + polygon(room.tvEdge, room.tv[0], room.tv[1]) + ')';
    }
    world.querySelector('.hs-tv').hidden = !room.tv;
    Object.keys(room.hits).forEach(function (id) {
      place(world.querySelector('.hs-' + id), room.hits[id]);
    });
  }

  global.CozyRoom = { choose: choose, mount: mount };
})(window);
