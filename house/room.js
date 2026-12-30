/* 两个机位分别按原画像素标注。玻璃不是矩形，天气、笔迹和明信片必须沿同一条窗沿裁切。 */
(function (global) {
  'use strict';

  var bedside = {
    image: 'cabin-bedside', width: 880, height: 1787,
    glass: [320, 190, 560, 710],
    edge: [[362, 328], [880, 190], [880, 900], [350, 888], [340, 813], [329, 757],
      [320, 714], [320, 493], [347, 401]],
    hearth: [4, 725, 198, 269],
    spots: { bed: [542, 1417, 622], window: [563, 941, 233], fire: [336, 1110, 238], rug: [473, 1080, 208] },
    hits: {
      logs: [0, 1014, 164, 196], fire: [0, 702, 244, 307], books: [66, 415, 172, 164],
      bed: [0, 1185, 880, 602], lamp: [364, 161, 516, 152], kettle: [690, 900, 178, 154]
    },
    bulbs: [[385, 261], [416, 273], [453, 281], [489, 289], [529, 286], [568, 271],
      [605, 251], [639, 231], [671, 220], [711, 224], [753, 218], [791, 191], [837, 160], [873, 124]],
    candles: [[186, 407], [230, 465], [259, 945]],
    cup: [786, 958],
    dust: [183, 856, 547, 254],
    moon: [693, 371],
    lights: [[707, 688]],
    reflection: [710, 726, 46, 116]
  };

  var wide = {
    image: 'cabin-wide', width: 1672, height: 941,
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
      lamp: [1431, 343, 144, 164], kettle: [1366, 673, 142, 123]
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
    return width / height < 0.81 && mode !== 'wide' && mode !== 'tv' ? bedside : wide;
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
    shell.onload = function () { world.removeAttribute('aria-busy'); };
    shell.onerror = function () {
      world.removeAttribute('aria-busy');
      shell.alt = '小屋插画未能载入，请稍后刷新页面。';
    };
    shell.src = 'assets/' + room.image + '.webp?v=5.0.0';
    if (shell.complete && shell.naturalWidth) world.removeAttribute('aria-busy');
    var pane = room.glass;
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

  function clip(ctx, points, inverse) {
    ctx.beginPath();
    if (inverse) ctx.rect(0, 0, ctx.canvas.width, ctx.canvas.height);
    points.forEach(function (pt, i) {
      if (i) ctx.lineTo(pt[0], pt[1]);
      else ctx.moveTo(pt[0], pt[1]);
    });
    ctx.closePath();
    ctx.clip('evenodd');
  }

  function postcard(world, room, state, cat) {
    var c = document.createElement('canvas');
    c.width = room.width;
    c.height = room.height;
    var ctx = c.getContext('2d');
    var shell = world.querySelector('.room-shell');
    if (!shell.complete || !shell.naturalWidth) return null;
    ctx.drawImage(shell, 0, 0);
    ctx.save();
    clip(ctx, room.edge);
    ctx.drawImage(world.querySelector('#weatherCanvas'), ...room.glass);
    ctx.drawImage(world.querySelector('#fogCanvas'), ...room.glass);
    if (!state.curtainOpen) {
      var fabric = ctx.createLinearGradient(room.glass[0], 0, room.glass[0] + room.glass[2], 0);
      for (var i = 0; i <= 32; i++) fabric.addColorStop(i / 32, i % 2 ? '#564833' : '#222324');
      ctx.fillStyle = fabric;
      ctx.fillRect(...room.glass);
    }
    ctx.restore();
    if (!state.lampOn) {
      ctx.save();
      clip(ctx, room.edge, true);
      ctx.fillStyle = state.weather === 'morning' && state.scenery !== 'cosmos' ? 'rgba(18,15,24,.16)' : 'rgba(8,9,24,.54)';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.restore();
    }
    ctx.drawImage(world.querySelector('#fireCanvas'), ...room.hearth);
    if (room.tv && state.tvOn) {
      ctx.save();
      clip(ctx, room.tvEdge);
      ctx.drawImage(world.querySelector('#tvCanvas'), ...room.tv);
      ctx.restore();
    }
    cat.draw(ctx);
    return c;
  }

  global.CozyRoom = { choose: choose, mount: mount, postcard: postcard };
})(window);
