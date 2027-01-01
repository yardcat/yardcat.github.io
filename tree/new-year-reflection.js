// 河面单独缓存。每次取样时只更新波纹的相位，波面分段、投影和波长在转屏时重建。
export function createReflection(canvas, standalone) {
  const sky = document.createElement('canvas');
  const river = document.createElement('canvas');
  const capture = sky.getContext('2d');
  const waves = river.getContext('2d');
  const pieces = [];
  let width, top, depth, sampleHeight, next;

  function resize(w, h, line, waterDepth, scale) {
    width = w;
    top = line;
    sampleHeight = canvas.height * line / h;
    depth = waterDepth;
    next = 0;
    sky.width = river.width = Math.min(960, Math.ceil(w * 1.25));
    const rows = standalone ? Math.min(188, Math.ceil(h * .235)) : Math.min(84, Math.max(24, Math.ceil(h * .088)));
    sky.height = rows;
    river.height = Math.max(rows, Math.min(512, Math.ceil(depth * river.width / w)));
    capture.globalCompositeOperation = 'copy';
    waves.globalCompositeOperation = 'lighter';
    const columns = standalone ? Math.min(8, Math.ceil(w / 176) + 2) : 2;
    const ratio = sky.width / w;
    const stripe = river.height / rows;
    pieces.length = 0;
    for (let i = 0; i < rows; i++) {
      const p = (i + .5) / rows;
      const v = i * (2 - .66 * p);
      const horizon = (rows - 1) * (1 - p * (standalone ? depth / top : 1));
      const strength = standalone ? .49 - .22 * p : .57 * Math.min(1, (1 - p) * 7);
      let start = 0;
      for (let j = 0; j < columns; j++) {
        const end = j === columns - 1 ? sky.width
          : sky.width * (j + 1 + .31 * Math.sin(i * 7.23 + j * 11.31)) / columns;
        const q = (start + end) / (2 * sky.width);
        const a = 1.17 * v + q * 17;
        const b = .37 * v - q * 9;
        const c = 4.91 * v + q * 36;
        pieces.push({
          x: start, y: i * stripe, width: end - start, height: stripe, horizon, strength,
          dx: ratio * scale * (1.6 + 11 * p), dy: 1.3 + p * rows * .042,
          sa: Math.sin(a), ca: Math.cos(a), sb: Math.sin(b), cb: Math.cos(b), sc: Math.sin(c), cc: Math.cos(c),
        });
        start = end;
      }
    }
  }

  function refresh(time) {
    capture.drawImage(canvas, 0, 0, canvas.width, sampleHeight,
      0, 0, sky.width, sky.height);
    waves.clearRect(0, 0, river.width, river.height);
    const sa = Math.sin(time * 2.23), ca = Math.cos(time * 2.23);
    const sb = Math.sin(time * 1.67), cb = Math.cos(time * 1.67);
    const sc = Math.sin(time * 3.14), cc = Math.cos(time * 3.14);
    for (const piece of pieces) {
      const a = piece.sa * ca - piece.ca * sa;
      const b = piece.sb * cb + piece.cb * sb;
      const c = piece.sc * cc + piece.cc * sc;
      const dx = (b + c * .46) * piece.dx;
      const dy = (a + .68 * b + .38 * c) * piece.dy;
      const source = Math.max(0, Math.min(sky.height - 1, piece.horizon + dy));
      waves.globalAlpha = piece.strength * (.82 + .31 * c + .26 * a);
      waves.drawImage(sky, piece.x + dx, source, piece.width, 1,
        piece.x, piece.y, piece.width + .15, piece.height + .2);
    }
  }

  function draw(target, time, detail, flash, fade) {
    if (fade <= 0) return;
    if (flash || time + .001 >= next) {
      refresh(time);
      const fps = detail.level === 2 ? 20 : detail.level ? 24 : detail.mobile ? 30 : 60;
      const interval = 1 / fps;
      next = (flash || time - next >= interval ? time : next) + interval;
    }
    target.globalAlpha = fade;
    target.drawImage(river, 0, top, width, depth);
    target.globalAlpha = 1;
  }

  function release() {
    sky.width = sky.height = river.width = river.height = 1;
    pieces.length = 0;
  }

  return { resize, draw, release };
}
