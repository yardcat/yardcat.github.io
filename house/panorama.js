/* 檐下 · 六面环视。相机在房间内，窗、猫和电视仍是正面原来的可交互元素。 */
(function (global) {
  'use strict';

  var HALF_PI = Math.PI / 2;
  var TURN = Math.PI * 2;

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function wrap(angle) { return angle - TURN * Math.round(angle / TURN); }

  // 四面墙各用一张完整原画，顶面和床面共用方形原画。热区直接用原画像素。
  // 顶点的三个二进制位依次表示右、下、后，供视野裁切使用。
  var surfaces = [
    { name: 'front', rotation: '', corners: [0, 1, 2, 3] },
    { name: 'reading', rotation: 'rotateY(-90deg)', corners: [1, 3, 5, 7],
      actions: [
        ['read', '读一页书', [168, 373, 528, 450], [535, 143, 510, 423]],
        ['lamp', '开关阅读灯', [748, 468, 206, 181], [1133, 241, 208, 158]],
        ['blanket', '盖上或掀开毛毯', [786, 748, 262, 244], [1126, 516, 296, 234]]
      ] },
    { name: 'door', rotation: 'rotateY(180deg)', corners: [4, 5, 6, 7],
      actions: [
        ['lamp', '开关壁灯', [268, 303, 135, 177], [497, 72, 156, 204]],
        ['blanket', '盖上或掀开毛毯', [800, 634, 260, 146], [1086, 400, 291, 168]]
      ] },
    { name: 'music', rotation: 'rotateY(90deg)', corners: [0, 2, 4, 6],
      actions: [
        ['panel-audio', '调节声音', [76, 481, 208, 476], [330, 245, 210, 508]],
        ['lamp', '开关油灯', [295, 516, 112, 211], [555, 282, 151, 221]],
        ['music', '播放或暂停音乐', [665, 355, 283, 374], [999, 138, 289, 364]]
      ] },
    { name: 'ceiling', rotation: 'rotateX(-90deg)', corners: [0, 1, 4, 5], horizontal: true,
      actions: [['lamp', '开关星星灯', [380, 335, 494, 509]]] },
    { name: 'duvet', rotation: 'rotateX(90deg)', corners: [2, 3, 6, 7], horizontal: true,
      actions: [['journal', '翻开安心手账', [361, 293, 531, 579]]] }
  ];

  function createFace(camera, surface) {
    var el = document.createElement('div');
    el.className = 'room-face face-' + surface.name;
    el.hidden = true;
    var img = document.createElement('img');
    img.alt = '';
    img.draggable = false;
    img.decoding = 'async';
    img.onload = function () { el.classList.add('ready'); };
    el.appendChild(img);
    surface.actions.forEach(function (action) {
      var button = document.createElement('button');
      button.className = 'hotspot';
      button.dataset.act = action[0];
      button.setAttribute('aria-label', action[1]);
      var tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = action[1];
      button.appendChild(tag);
      el.appendChild(button);
    });
    camera.appendChild(el);
    return el;
  }

  // 每次原画载入时只生成一次小尺寸的散焦层。沿被沿、屋顶和墙角渐变，
  // 保留原画的清晰主体，拖动中不需要重新模糊整张大图。
  function addDepthLayer(el, img) {
    var layer = document.createElement('canvas');
    layer.className = 'depth-falloff';
    layer.setAttribute('aria-hidden', 'true');
    el.appendChild(layer);
    img.addEventListener('load', function () {
      layer.width = Math.round(img.naturalWidth / 5);
      layer.height = Math.round(img.naturalHeight / 5);
      var ctx = layer.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.filter = 'blur(1.15px)';
      ctx.drawImage(img, 0, 0, layer.width, layer.height);
    });
  }

  function createPanorama(camera, front, resetButton, hint) {
    var room;
    var width, height, radius, halfHeight;
    var target = { x: 0, y: 0, z: 0, focal: 1, yaw: 0, pitch: 0, zoom: 1 };
    var view = Object.assign({}, target);
    var dirty = true;
    var warmup;
    var faces = surfaces.map(function (surface, index) {
      var el = index ? createFace(camera, surface) : front;
      addDepthLayer(el, el.firstElementChild);
      return { spec: surface, el: el };
    });

    function load(face, background) {
      if (!face.src) return;
      var img = face.el.firstElementChild;
      if (img.getAttribute('src') !== face.src) {
        img.fetchPriority = background ? 'low' : 'auto';
        img.src = face.src;
      } else if (img.naturalWidth && img.complete && !face.el.classList.contains('ready')) {
        // 快速转回原方向时可能仍是同一张图，不会再次触发 load。
        face.el.classList.add('ready');
      }
    }

    function mount(nextRoom) {
      room = nextRoom;
      // 相邻面向内多覆盖一个像素，避免斜看屋角时露出背景细缝。
      radius = room.width / 2 - 0.8;
      halfHeight = room.height / 2 - 0.8;
      faces.forEach(function (face, i) {
        var el = face.el, spec = face.spec;
        var horizontal = spec.horizontal;
        var depth = horizontal ? halfHeight : radius;
        // 侧墙在相邻的原画上留一段重叠区域，横屏收窄它，避开窗边电视。
        var overlap = horizontal ? (spec.name === 'duvet' ? 1.22 : 1.09) : (i ? (room.tv ? 1.048 : 1.12) : 1);
        var lateral = spec.name === 'music' || spec.name === 'reading';
        face.rx = radius * (lateral ? 1 : overlap);
        face.rz = radius * (lateral || horizontal ? overlap : 1);
        face.placement = spec.rotation + ' translateZ(-' + depth + 'px) scale(' + overlap + ',' +
          (horizontal ? overlap : 1) + ') translate(-50%, -50%)';
        if (!i) return;
        el.style.width = room.width + 'px';
        el.style.height = (horizontal ? room.width : room.height) + 'px';
        var suffix = room.tv && !horizontal ? '-wide' : '';
        face.src = 'assets/cabin-' + spec.name + suffix + '.webp?v=5.1.0';
        if (face.src !== el.firstElementChild.getAttribute('src')) el.classList.remove('ready');
        spec.actions.forEach(function (action, j) {
          var rect = room.tv && action[3] ? action[3] : action[2];
          var w = horizontal ? 1254 : room.width;
          var h = horizontal ? 1254 : room.height;
          var style = el.children[j + 1].style;
          style.left = rect[0] / w * 100 + '%';
          style.top = rect[1] / h * 100 + '%';
          style.width = rect[2] / w * 100 + '%';
          style.height = rect[3] / h * 100 + '%';
        });
      });

      // 正面先下载。手指转向尚未预取的方向时，直接请求当前可见面。
      clearTimeout(warmup);
      var next = 0;
      var order = [1, 3, 2, 4, 5];
      function prepare() {
        if (!front.querySelector('.room-shell').complete) {
          warmup = setTimeout(prepare, 250);
          return;
        }
        load(faces[order[next++]], true);
        if (next < order.length) warmup = setTimeout(prepare, 300);
      }
      if (!navigator.connection || !navigator.connection.saveData) warmup = setTimeout(prepare, 450);
      dirty = true;
    }

    function reset() {
      target.yaw = target.pitch = 0;
      target.zoom = 1;
    }

    // 用窗沿和工具栏之间的可用高度取景。靠近窗户时移动观察点，
    // 不用强行放大整张图来填满屏幕，其余方向自然接上墙、屋顶和被子。
    function frame(vw, vh, mode, top, bottom) {
      width = vw;
      height = vh;
      var cx = room.focus[0], cy = room.focus[1];
      var normal = room.tv ? Math.min(vw / 1580, vh / 929) : Math.min(vw / 622, vh / 1290);
      var scale = normal;
      if (mode === 'window') {
        var glass = room.glass;
        scale = Math.min(vw * 0.91 / glass[2], Math.max(64, bottom - top) * 0.93 / glass[3]);
        cx = glass[0] + glass[2] / 2;
        cy = glass[1] + glass[3] / 2 + (vh - bottom - top) / (2 * scale);
      } else if (mode === 'tv') {
        scale = Math.min(vw / 255, vh / 332);
        cx = room.tv[0] + room.tv[2] / 2;
        cy = room.tv[1] + room.tv[3] / 2;
      } else if (mode === 'wide') {
        scale = Math.min(vw / room.width, vh / room.height);
      } else if (mode === 'bed') {
        scale *= room.tv ? 1.22 : 1.1;
        cx = room.width * (room.tv ? 0.59 : 0.53);
        cy = room.height * 0.55;
      }
      var baseFocal = Math.min(normal * 1.35, scale) * radius;
      target.x = clamp(cx - room.width / 2, -radius + 25, radius - 25);
      target.y = clamp(cy - room.height / 2, -halfHeight + 25, halfHeight - 25);
      target.z = baseFocal / scale - radius;
      target.focal = baseFocal;
      dirty = true;
    }

    // 斜看屋角时要把柔化段一起算进去，避免边缘还没出屏幕就被隐藏。
    function updateVisibility(f) {
      var sy = Math.sin(view.yaw), cy = Math.cos(view.yaw);
      var sp = Math.sin(view.pitch), cp = Math.cos(view.pitch);
      faces.forEach(function (face) {
        var outside = 31;
        for (var j = 0; j < 4 && outside; j++) {
          var i = face.spec.corners[j];
          var x = (i & 1 ? face.rx : -face.rx) - view.x;
          var y = (i & 2 ? halfHeight : -halfHeight) - view.y;
          var z = (i & 4 ? face.rz : -face.rz) - view.z;
          var rz = z * cy - x * sy;
          var sx = (x * cy + z * sy) * f;
          var screenY = (y * cp - rz * sp) * f;
          var d = -(rz * cp + y * sp);
          var w = d * width / 2, h = d * height / 2;
          outside &= (sx < -w ? 1 : 0) | (sx > w ? 2 : 0) |
            (screenY < -h ? 4 : 0) | (screenY > h ? 8 : 0) | (d <= 0 ? 16 : 0);
        }
        if (face.el.hidden !== !!outside) face.el.hidden = !!outside;
      });
    }

    function focal(pose) {
      // 横屏屋顶和床面离视点更近，仰视时拉开视野，保留星灯轮廓。
      var tilt = Math.sin(pose.pitch);
      var scale = 1 - (1 - Math.min(1, room.height / room.width)) * tilt * tilt;
      if (room.tv && tilt < 0) scale /= 1 + 0.22 * Math.pow(tilt, 4);
      return pose.focal * pose.zoom * scale;
    }

    function project() {
      var f = focal(view);
      updateVisibility(f);
      if (!front.hidden) view.focus = focusPlane();
      var transform = 'translate(' + width / 2 + 'px,' + height / 2 + 'px) perspective(' + f + 'px)' +
        ' translateZ(' + f + 'px) rotateX(' + view.pitch + 'rad) rotateY(' + view.yaw + 'rad)' +
        ' translate3d(' + (-view.x) + 'px,' + (-view.y) + 'px,' + (-view.z) + 'px) ';
      faces.forEach(function (face) {
        if (face.el.hidden) return;
        load(face);
        face.el.style.transform = transform + face.placement;
      });
      var changed = Math.abs(view.yaw) > 0.012 || Math.abs(view.pitch) > 0.012 || Math.abs(view.zoom - 1) > 0.01;
      if (changed && !hint.hidden) hint.hidden = true;
      if (resetButton.hidden === changed) resetButton.hidden = !changed;
      if (changed) {
        var direction = Math.abs(view.pitch) > 0.92 ? (view.pitch > 0 ? '星灯' : '床上') :
          ['窗边', '书架', '门厅', '唱片柜'][(Math.round(view.yaw / HALF_PI) + 4) % 4];
        var label = Math.abs(view.zoom - 1) > 0.05 ? view.zoom.toFixed(1) + '×' : direction;
        label += ' · 回正';
        if (resetButton.textContent !== label) resetButton.textContent = label;
      }
    }

    function render(dt, instant) {
      var k = instant ? 1 : 1 - Math.exp(-dt * 13);
      var moving = false;
      for (var key in target) {
        var delta = target[key] - view[key];
        if (key === 'yaw') delta = wrap(delta);
        if (Math.abs(delta) < 0.0001 || instant) {
          if (view[key] !== target[key]) dirty = true;
          view[key] = target[key];
        } else {
          view[key] += k * delta;
          if (key === 'yaw') view[key] = wrap(view[key]);
          moving = true;
        }
      }
      if (moving || dirty) project();
      dirty = false;
    }

    function start(x, y) {
      return { x: x, y: y, yaw: target.yaw, pitch: target.pitch, zoom: target.zoom, f: focal(target) };
    }

    function turn(yaw, pitch) {
      target.yaw = wrap(target.yaw + yaw);
      target.pitch = clamp(target.pitch + pitch, -HALF_PI, HALF_PI);
    }

    function drag(from, x, y) {
      target.yaw = wrap(from.yaw - (x - from.x) / from.f);
      target.pitch = clamp(from.pitch + (y - from.y) / from.f, -HALF_PI, HALF_PI);
      // 到达正上、正下后不积累越界距离，反向移动一像素就能离开极点。
      from.x = x;
      from.y = y;
      from.yaw = target.yaw;
      from.pitch = target.pitch;
      from.f = focal(target);
    }

    function zoomAt(from, zoom, x, y) {
      target.zoom = clamp(zoom, 0.65, 2.4);
      var f = from.f * target.zoom / from.zoom;
      // 让双指中心、滚轮落点指向原来的方向，手指并拢时也能继续移动。
      target.yaw = wrap(from.yaw + Math.atan((from.x - width / 2) / from.f) - Math.atan((x - width / 2) / f));
      target.pitch = clamp(from.pitch + Math.atan((y - height / 2) / f) -
        Math.atan((from.y - height / 2) / from.f), -HALF_PI, HALF_PI);
    }

    // 视线对焦和玻璃笔迹共用一条射线。斜看时玻璃是梯形，不能使用外接矩形。
    function frontPoint(x, y) {
      var f = focal(view);
      var dx = (x - width / 2) / f, dy = (y - height / 2) / f;
      var sy = Math.sin(view.yaw), cy = Math.cos(view.yaw);
      var sp = Math.sin(view.pitch), cp = Math.cos(view.pitch);
      var z = -dy * sp - cp;
      var depth = -(dx * sy + z * cy);
      if (depth <= 0) return null;
      var t = (radius + view.z) / depth;
      var u = room.width / 2 + view.x + (dx * cy - z * sy) * t;
      var v = room.height / 2 + view.y + (dy * cp - sp) * t;
      return [u, v];
    }

    function glassPoint(x, y) {
      var p = frontPoint(x, y);
      if (!p) return null;
      var box = room.glass;
      return [clamp((p[0] - box[0]) / box[2], 0, 1), clamp((p[1] - box[1]) / box[3], 0, 1)];
    }

    function focusPlane() {
      var p = frontPoint(width / 2, height / 2);
      if (!p || p[0] < 0 || p[0] > room.width || p[1] < 0 || p[1] > room.height) return 'room';
      var glass = room.glass;
      var u = (p[0] - glass[0]) / glass[2], v = (p[1] - glass[1]) / glass[3];
      if (u > 0.08 && u < 0.92 && v > 0.12 && v < 0.81) return 'far';
      return p[1] > room.hits.bed[1] && p[0] > room.hits.bed[0] ? 'near' : 'room';
    }

    function fireProximity() {
      var fireX = room.hearth[0] + room.hearth[2] / 2 - room.width / 2;
      var angle = Math.atan2(fireX - view.x, radius + view.z);
      return 0.62 + 0.32 * Math.cos(view.yaw - angle) * Math.cos(view.pitch);
    }

    return {
      mount: mount, frame: frame, render: render, reset: reset,
      start: start, drag: drag, turn: turn, zoomAt: zoomAt,
      glassPoint: glassPoint, fireProximity: fireProximity, view: view
    };
  }

  global.createPanorama = createPanorama;
})(window);
