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
    // 相对窗框的最大横向位移。远处的物体抵消更多镜头位移。
    lakeShift: { sky: 21, valley: 9 },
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

  // 室内调色和补光共用窗沿轮廓，避免给窗景盖一层颜色。
  function indoorClip(x, y) {
    var outline = room.edge.concat([room.edge[0]]);
    return 'polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ' + polygon(outline, x, y) + ')';
  }

  // 遮挡轮廓按玻璃局部坐标标注。羽化只作用于交界的几像素，不模糊画面。
  function lakeMask(points) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + room.glass[2] +
      ' ' + room.glass[3] + '"><defs><filter id="edge">' +
      '<feGaussianBlur stdDeviation="4"/></filter></defs>' +
      '<polygon points="' + points + '" fill="white" filter="url(#edge)"/></svg>';
    return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
  }

  function mountLake(world, shell) {
    var banks = world.querySelector('.lake-layers');
    var trees = world.querySelector('.lake-treeline');
    if (!banks || !trees) return;
    var pane = room.glass;
    // 两个景深层复用同一资源和原画比例，回正时直接露出原画。
    banks.style.setProperty('--snow-scene', 'url("' + shell.getAttribute('src') + '") ' +
      -pane[0] + 'px ' + -pane[1] + 'px / ' + room.width + 'px ' + room.height + 'px no-repeat');
    // 前景沿松枝、雪堆和右下角的浆果收口，给移动后的取景范围留出余量。
    banks.style.setProperty('--winter-mask', lakeMask(
      '268,17 773,17 769,72 724,101 712,125 731,154 767,180 823,222 840,305 809,338 789,363 ' +
      '741,381 696,402 646,420 458,420 416,396 342,383 296,360 285,315 ' +
      '254,270 233,208 198,151 224,134 273,118 287,94 306,59'));
    banks.style.setProperty('--summer-mask', lakeMask(
      '270,-20 747,-20 734,64 717,104 753,154 807,215 803,291 762,352 718,448 ' +
      '205,448 176,388 155,318 125,250 149,172 196,121 264,58'));
    // 第二道遮挡跟着林带平移，屋顶、灯窗及倒影始终在同一层。
    trees.style.setProperty('--winter-mask', lakeMask(
      '216,-20 742,-20 702,111 672,149 663,167 606,181 544,205 498,224 ' +
      '454,223 407,208 361,187 310,177 265,162 199,157'));
    trees.style.setProperty('--summer-mask', lakeMask(
      '164,-20 815,-20 818,155 736,178 674,191 600,208 530,217 465,239 ' +
      '383,217 345,195 290,181 224,162 152,152'));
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

  // 漫射光、最亮的反光、室内补光强度、光源在原画上的横坐标。
  // 海边小雨有落日，云海小雨仍是白昼，不能只按天气决定颜色。
  function light(sky, glint, strength, x) {
    return { sky: sky, glint: glint, strength: strength, x: x };
  }

  var curtained = light([83, 73, 85], [104, 95, 107], 0, 900);
  var starlight = light([72, 92, 139], [155, 146, 154], 0.045, 1038);
  var cloudDay = light([152, 197, 233], [226, 242, 255], 0.53, 1010);
  var windowLights = {
    forest: {
      // 小雪和晴夜沿用底图本身的月光。
      rain: light([56, 126, 157], [105, 183, 211], 0.13, 1000),
      heavy_rain: light([49, 92, 122], [91, 146, 175], 0.08, 1000),
      thunder: light([42, 78, 111], [83, 131, 169], 0.06, 1000),
      blizzard: light([99, 133, 181], [162, 194, 225], 0.12, 1062),
      morning: light([160, 212, 191], [255, 215, 145], 0.74, 1190)
    },
    ocean: {
      rain: light([86, 122, 155], [233, 163, 110], 0.22, 938),
      heavy_rain: light([46, 72, 90], [97, 134, 158], 0.07, 938),
      thunder: light([36, 57, 77], [83, 118, 146], 0.05, 938),
      snow: light([81, 117, 153], [175, 203, 228], 0.17, 938),
      blizzard: light([86, 115, 145], [155, 180, 202], 0.14, 938),
      clear_night: light([57, 91, 130], [150, 181, 216], 0.1, 938),
      morning: light([131, 176, 202], [255, 218, 153], 0.69, 938)
    },
    clouds: {
      rain: cloudDay, snow: cloudDay,
      blizzard: light([137, 174, 210], [210, 226, 244], 0.46, 1010),
      heavy_rain: light([72, 95, 121], [139, 161, 184], 0.16, 1010),
      thunder: light([53, 75, 103], [114, 138, 165], 0.1, 1010),
      clear_night: light([70, 94, 150], [155, 183, 223], 0.15, 1082),
      morning: light([190, 184, 206], [255, 232, 196], 0.72, 1010)
    }
  };

  // 原画里的蓝光沿着木纹和被面褶皱分布。只提取一次这些像素的强度，
  // 后续用 source-in 复用透明度，保留底下双倍分辨率的纹理和炉火暖色。
  function reflectionMask(canvas, shell) {
    var x = 384, y = 410;
    canvas.width = room.width - x;
    canvas.height = room.height - y;
    canvas.style.left = x + 'px';
    canvas.style.top = y + 'px';
    canvas.style.clipPath = indoorClip(x, y);
    var ctx = canvas.getContext('2d');
    ctx.drawImage(shell, -x, -y, room.width, room.height);
    var mask = ctx.getImageData(0, 0, canvas.width, canvas.height);
    var pixels = mask.data;
    for (var i = 0; i < pixels.length; i += 4) {
      var blue = pixels[i + 2];
      // 被褥上乳白的高光只有一部分来自窗外，按蓝色分量分离，不能整条褶皱一起压暗。
      var cool = Math.min(1, (blue - pixels[i]) / 140, (blue - pixels[i + 1]) / 82);
      pixels[i + 3] = 255 * Math.max(0, cool) * Math.min(1, blue / 200);
    }
    ctx.putImageData(mask, 0, 0);
    ctx.translate(-x, -y);
    ctx.globalCompositeOperation = 'source-in';
    return ctx;
  }

  // hard-light 在 50% 灰时保留原色。以窗台的蓝色高光为基准，
  // 暗通道用正片叠底，亮通道用滤色，分别算出每个通道的校色量。
  var moonRGB = [104, 154, 240];
  function correction(rgb) {
    return 'rgb(' + rgb.map(function (target, i) {
      var base = moonRGB[i];
      var gain = target < base ? target / base : 1 + (target - base) / (255 - base);
      return Math.round(127.5 * gain);
    }).join(',') + ')';
  }

  function createWindowLight(world) {
    var shell = world.querySelector('.room-shell');
    var canvas = world.querySelector('.window-reflection');
    var spill = world.querySelector('.window-spill');
    var current = null, ctx = null;
    var enabled = window.CSS && CSS.supports && CSS.supports('mix-blend-mode', 'hard-light');

    function paint() {
      canvas.hidden = true;
      // 慢网下图头先给出尺寸，等整图加载完再提取，避免缓存到空蒙版。
      if (!current || !enabled || !shell.complete || !shell.naturalWidth) return;
      try {
        if (!ctx) ctx = reflectionMask(canvas, shell);
        // 窗台上的高光向左下方散开，远侧木地板和床褥更多地接收天光。
        var tint = ctx.createRadialGradient(current.x, 552, 66, current.x - 165, 686, 495);
        tint.addColorStop(0, correction(current.glint));
        tint.addColorStop(1, correction(current.sky));
        ctx.fillStyle = tint;
        ctx.fillRect(0, 0, room.width, room.height);
        canvas.hidden = false;
      } catch (err) {
        // 部分内置浏览器禁用像素读取，仍保留原画和柔光，不能阻塞小屋启动。
        enabled = false;
      }
    }

    shell.addEventListener('load', paint);
    return function (scenery, weather, open) {
      var next = scenery === 'cosmos' ? starlight : windowLights[scenery][weather] || null;
      if (!open) next = curtained;
      if (current === next) return;
      current = next;
      world.style.setProperty('--daylight', next ? next.strength : 0);
      if (next && next.strength) {
        spill.style.setProperty('--sky-rgb', next.sky.join(','));
        spill.style.setProperty('--glint-rgb', next.glint.join(','));
        spill.style.setProperty('--glint-x', next.x + 'px');
      }
      paint();
    };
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
    mountLake(world, shell);
    ['.window-opening', '.hs-window', '.glass-draw-zone'].forEach(function (selector) {
      var el = world.querySelector(selector);
      place(el, pane);
      el.style.clipPath = 'polygon(' + polygon(room.edge, pane[0], pane[1]) + ')';
    });
    var inside = indoorClip(0, 0);
    world.querySelector('.room-darkness').style.clipPath = inside;
    world.querySelector('.window-spill').style.clipPath = inside;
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

  global.CozyRoom = { layout: room, mount: mount, createWindowLight: createWindowLight };
})(window);
