/* 横竖屏共用一张双倍尺寸原画，坐标按 1672 × 941 标注。 */
(function (global) {
  'use strict';

  var room = {
    width: 1672, height: 941, focusX: 943,
    glass: [433, 87, 902, 427],
    // 沿串灯、窗帘和两只靠枕的边缘收口，避免雨雪落到室内。
    edge: [[497, 88], [717, 88], [789, 97], [839, 94], [896, 88], [1066, 94],
      [1136, 88], [1280, 88], [1291, 156], [1311, 231], [1334, 295], [1334, 514],
      [645, 514], [627, 466], [607, 426], [551, 434], [515, 424], [469, 436],
      [433, 433], [433, 297], [461, 236], [481, 158]],
    hearth: [58, 407, 205, 242],
    spots: { bed: [1030, 743, 252], window: [870, 555, 152], fire: [451, 742, 196], rug: [657, 813, 224] },
    hits: {
      logs: [0, 651, 166, 243], fire: [43, 406, 236, 244], books: [619, 511, 151, 68],
      bed: [813, 578, 859, 363], tv: [1474, 143, 192, 182],
      'books-table': [1414, 801, 249, 70], lamp: [1431, 343, 144, 164], kettle: [1366, 673, 142, 123]
    },
    bulbs: [[535, 49], [595, 50], [631, 66], [675, 78], [724, 89], [787, 93], [833, 91],
      [877, 85], [907, 76], [951, 55], [987, 75], [1034, 86], [1080, 90], [1123, 83], [1153, 73], [1196, 58], [1255, 42]],
    candles: [[275, 212], [311, 229], [335, 567]],
    cup: [1431, 728],
    dust: [240, 527, 801, 250],
    moon: [1062, 156],
    // 灯窗中心、倒影起点高度、宽度与长度。
    lights: [[910, 380, 396, 35, 80], [1088, 375, 410, 60, 85], [1213, 373, 417, 37, 46]],
    seasonLights: [[887, 386, 398, 29, 80], [1055, 377, 398, 49, 94], [1174, 378, 402, 32, 74]],
    water: [[665, 450], [742, 422], [845, 398], [955, 403], [1104, 414], [1242, 421],
      [1224, 446], [1132, 482], [1082, 511], [875, 511], [795, 479], [708, 471]],
    tv: [1487, 153, 161, 159],
    tvEdge: [[1487, 198], [1648, 153], [1648, 294], [1488, 312]]
  };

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
    points.forEach(function (p, i) {
      var glow = document.createElement('i');
      glow.style.left = p[0] + 'px';
      glow.style.top = p[1] + 'px';
      glow.style.animationDelay = -i * 1.37 + 's';
      container.appendChild(glow);
    });
  }

  function mount(world) {
    var shell = world.querySelector('.room-shell');
    var loading = world.parentElement.querySelector('.room-load');
    world.style.width = room.width + 'px';
    world.style.height = room.height + 'px';
    function ready() {
      // 失败提示留在视口中间，避免随横图左上角一起被竖屏裁掉。
      if (shell.naturalWidth) {
        loading.hidden = true;
      } else {
        world.hidden = true;
        loading.querySelector('span').hidden = true;
        loading.querySelector('a').hidden = false;
      }
      world.removeAttribute('aria-busy');
    }
    if (shell.complete) ready();
    else shell.onload = shell.onerror = ready;

    var pane = room.glass;
    ['.window-opening', '.hs-window', '.glass-draw-zone'].forEach(function (selector) {
      var el = world.querySelector(selector);
      place(el, pane);
      el.style.clipPath = 'polygon(' + polygon(room.edge, pane[0], pane[1]) + ')';
    });
    // 关灯只压暗室内，保持窗外通透。
    var outline = room.edge.concat([room.edge[0]]);
    world.querySelector('.room-darkness').style.clipPath =
      'polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ' + polygon(outline, 0, 0) + ')';
    place(world.querySelector('.fire-stage'), room.hearth);
    var dust = world.querySelector('.dust-motes');
    place(dust, room.dust);
    for (var i = 0; i < 24; i++) {
      var mote = document.createElement('i');
      mote.style.left = (i * 37 % 98) + '%';
      mote.style.top = (23 + i * 59 % 76) + '%';
      mote.style.animationDelay = -(i * 3.19 % 13) + 's';
      mote.style.animationDuration = (7 + i * 13 % 8) + 's';
      dust.appendChild(mote);
    }
    placeLights(world.querySelector('.string-lights-glow'), room.bulbs);
    placeLights(world.querySelector('.candle-halos'), room.candles);
    var cup = room.cup;
    place(world.querySelector('.kettle-steam-fx'), [cup[0] - 31, cup[1] - 108, 62, 108]);
    place(world.querySelector('.tea-ready-chip'), [cup[0] - 105, cup[1] - 88, 140, 45]);
    var tv = world.querySelector('.tv-screen');
    place(tv, room.tv);
    tv.style.clipPath = 'polygon(' + polygon(room.tvEdge, room.tv[0], room.tv[1]) + ')';
    Object.keys(room.hits).forEach(function (id) {
      place(world.querySelector('.hs-' + id), room.hits[id]);
    });
  }

  global.CozyRoom = { layout: room, mount: mount };
})(window);
