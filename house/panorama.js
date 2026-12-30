/* 檐下 · 整幅原画只做水平移动。窗景、笔迹和热区共用同一套坐标。 */
(function (global) {
  'use strict';

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  function createPanorama(world, room, resetButton, hint) {
    var scale = 1, left = 0, top = 0, reach = 0;
    // 用行程比例保存位置，转屏或地址栏收起时仍停留在原来的一侧。
    var position = 0, target = 0;
    var lastX = null;

    function frame(width, height) {
      // 宽屏两端各预留约 4% 的画幅。窄屏只取窗前一段，避免长距离滑动。
      scale = Math.max(height / room.height, width * 1.08 / room.width);
      var spare = Math.max(0, room.width * scale - width);
      reach = Math.min(spare / 2, width * 0.20, room.width * scale * 0.075);
      var center = width / 2 - room.focusX * scale;
      left = clamp(center, reach - spare, -reach);
      top = Math.round((height - room.height * scale) * 0.35);
      lastX = null;
      render(0, true);
    }

    function pan(pixels) {
      if (!reach) return;
      target = clamp(target + pixels / reach, -1, 1);
      hint.hidden = true;
    }

    function reset() {
      target = 0;
    }

    function hold() {
      // 回正动画中按下手指时，就地停住，避免画笔与玻璃错位。
      target = position;
    }

    function render(dt, direct) {
      if (direct || Math.abs(target - position) * reach < 0.25) position = target;
      else position += (target - position) * (1 - Math.exp(-dt * 15));
      var x = left - position * reach;
      if (x === lastX) return;
      lastX = x;
      world.style.transform = 'translate(' + x + 'px, ' + top + 'px) scale(' + scale + ')';
      resetButton.hidden = position === 0;
    }

    function glassPoint(x, y) {
      var glass = room.glass;
      return [
        clamp(((x - lastX) / scale - glass[0]) / glass[2], 0, 1),
        clamp(((y - top) / scale - glass[1]) / glass[3], 0, 1)
      ];
    }

    return {
      frame: frame, render: render, pan: pan, reset: reset, hold: hold, glassPoint: glassPoint,
      get position() { return position; }
    };
  }

  global.createPanorama = createPanorama;
})(window);
