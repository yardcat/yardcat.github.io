import { TABLE } from './machine.mjs?v=1.1.0';
import { marquee, laneArt, surface } from './art.js?v=1.0.0';

// 不支持 WebGL 2 的内置浏览器用正交投影，沿用原来的台面坐标、落点和收集槽。
export function createFlatView(canvas, art) {
  const ctx = canvas.getContext('2d');
  // 先把花纹缩到接近显示尺寸，避免内置浏览器每帧从大图抽样时出现锯齿和闪烁。
  function scaled(source, w, h) {
    return surface(w, h, buffer => {
      buffer.imageSmoothingQuality = 'high';
      buffer.drawImage(source, 0, 0, w, h);
    });
  }
  const panel = scaled(marquee(), 768, 200);
  const labels = [scaled(laneArt(false), 192, 56), scaled(laneArt(true), 192, 56)];
  const faces = {};
  for (const [value, chip] of Object.entries(art)) faces[value] = scaled(chip.face, 64, 64);
  const sides = { 10: '#b26315', 30: '#006357', 50: '#b12134' };
  const { back, width, height, lip } = TABLE;
  let scale, w, h, depth, elevation;

  function py(z, y = 0) {
    return (z + .36) * depth - (y - .85) * elevation;
  }

  function rect(color, x, y, width, height) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  }

  function render(state, angle) {
    const ratio = Math.min(devicePixelRatio, 2);
    w = Math.round(canvas.clientWidth * ratio);
    h = Math.round(canvas.clientHeight * ratio);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    depth = Math.sin(angle);
    elevation = Math.cos(angle);
    scale = Math.min(w / 10.95, h / (12.3 * depth + 4.8 * elevation));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(scale, 0, 0, scale, w / 2, h / 2);
    const top = py(back, 3.15);
    const bottom = py(5.3, -.64);
    rect('#995425', -5.25, top, 10.5, bottom - top);
    rect('#ecc376', -5.18, top + .07, 10.36, bottom - top - .22);
    rect('#063739', -5.12, top + .13, 10.24, bottom - top - .36);
    ctx.drawImage(panel, -4.6, top + .14, width, py(back, height) - top);
    rect('#041c21', -4.6, py(lip), width, 1.7 * depth);
    rect('#1a7467', -4.6, py(back, height), width, (state.edge - back) * depth);
    rect('#ffc766', -4.6, py(state.edge, height), width, height * elevation);
    rect('#591f16', -4.6, py(state.edge, height * .68), width, .2 * elevation);
    rect('#ffe5a4', -4.6, py(lip) - .05, width, .06);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * width / 3 - 1.46;
      ctx.drawImage(labels[+(state.bonus === i)], x, bottom - 1.17, 2.92, .83);
    }
    for (const x of [-4.88, 4.88]) {
      rect('#ce9642', x - .22, top + .18, .44, bottom - top - .5);
      rect('#153a35', x - .17, top + .24, .34, bottom - top - .62);
      ctx.fillStyle = '#fff1a1';
      for (let i = 0; i < 17; i++) {
        ctx.beginPath();
        ctx.arc(x, top + .48 + i * (bottom - top - 1) / 16, .105, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    rect('#ffc96e', state.aim - .56, py(back, 1.42), 1.12, .4);
    rect('#083335', state.aim - .42, py(back, 1.42) + .13, .84, .14);
    // 前排覆盖后排，空中投进来的筹码覆盖台面。
    const ordered = state.chips.slice().sort((a, b) => (a.z + a.y) - (b.z + b.y));
    for (const c of ordered) {
      const y = py(c.z, c.y);
      ctx.save();
      ctx.translate(c.x, y);
      const stretch = Math.sin(angle + c.tilt);
      ctx.fillStyle = '#0019149e';
      ctx.beginPath();
      ctx.ellipse(.03, .045, .52, stretch * .52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sides[c.value];
      ctx.beginPath();
      ctx.ellipse(0, 0, .5, stretch * .5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(0, -TABLE.thickness * elevation);
      ctx.scale(1, stretch);
      ctx.rotate(c.spin);
      ctx.drawImage(faces[c.value], -.5, -.5, 1, 1);
      ctx.restore();
    }
    if (state.stock) {
      for (let z = back + .7; z < lip; z += .48) {
        const y = py(z, (z < state.edge ? height : 0) + .2);
        rect('#073539', state.aim - .076, y - .03, .152, .18);
        rect('#fffacf', state.aim - .045, y, .09, .12);
      }
    }
  }

  return {
    render,
    aimAt: x => (x - .5) * w / scale,
    payout: x => [.5 + x * scale / w, .5 + py(lip + .75) * scale / h],
  };
}
