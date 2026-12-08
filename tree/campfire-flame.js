const FRAME_MS = 1000 / 30;
// 场景滚出视口 / 弹窗打开 / 页面隐藏，任一成立就停帧。
const isPaused = () => document.hidden
  || document.documentElement.dataset.scenePaused === '1'
  || document.documentElement.dataset.sceneOffscreen === '1';
const COLORS = [
  [0, 127, 28, 8, 0],
  [.17, 172, 38, 7, 34],
  [.35, 223, 58, 13, 176],
  [.53, 246, 106, 22, 245],
  [.70, 255, 160, 35, 255],
  [.87, 255, 215, 98, 255],
  [1, 255, 247, 193, 255],
];
const TONGUES = [
  { x: -.115, width: .21, height: .57, lean: -.17, phase: 1.2 },
  { x: .012, width: .26, height: .85, lean: .059, phase: .3 },
  { x: .15, width: .18, height: .64, lean: .16, phase: 3.8 },
];

function buildPalette() {
  const palette = new Uint8ClampedArray(256 * 4);
  let band = 0;
  for (let index = 0; index < 256; index += 1) {
    const heat = index / 255;
    while (heat > COLORS[band + 1][0]) band += 1;
    const lower = COLORS[band];
    const upper = COLORS[band + 1];
    const blend = (heat - lower[0]) / (upper[0] - lower[0]);
    for (let channel = 0; channel < 4; channel += 1) {
      palette[index * 4 + channel] = lower[channel + 1] + (upper[channel + 1] - lower[channel + 1]) * blend;
    }
  }
  return palette;
}

const palette = buildPalette();

export function createCampfireFlame(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const { width, height } = canvas;
  const base = height - 4;
  const pixels = ctx.createImageData(width, height);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let frameId = 0;
  let lastFrame = 0;
  let time = 0;

  function draw() {
    const flicker = TONGUES.map(tongue => {
      const phase = time * (4 + tongue.phase * .33) + tongue.phase;
      const tip = tongue.height + .105 * Math.sin(phase) + .038 * Math.sin(phase * 2.4);
      return { ...tongue, phase, tip };
    });
    for (let y = 0; y < height; y += 1) {
      const rise = (base - y) / base;
      // 火苗从同一片炭床升起，越向上越细，并被上升气流带向两侧。
      const row = flicker.flatMap(tongue => {
        const along = rise / tongue.tip;
        if (along < -.07 || along >= 1) return [];
        const wave = Math.sin(tongue.phase - along * 8);
        const bend = tongue.lean * along + along * (.072 * wave + .030 * Math.sin(tongue.phase * 1.7 - along * 16));
        const span = tongue.width * (1 - Math.abs(along)) ** .79 * (.92 + wave * .16);
        return [{ center: .5 + tongue.x * (1 - Math.max(0, along) * .42) + bend, span, heat: 1.12 - along * .65 }];
      });
      for (let x = 0; x < width; x += 1) {
        const across = (x + .5) / width;
        let heat = 0;
        for (const tongue of row) {
          const distance = Math.abs(across - tongue.center) / tongue.span;
          heat = Math.max(heat, tongue.heat - distance * .86);
        }
        // 小幅明暗扰动随火焰向上走，让边缘不会像固定的轮廓。
        if (heat > 0) heat += .045 * Math.sin(x * .49 + rise * 34 - time * 12) * Math.sin(x * .17 - rise * 15 + time * 5);
        const color = Math.round(Math.min(1, Math.max(0, heat)) * 255) * 4;
        const cell = (y * width + x) * 4;
        pixels.data[cell] = palette[color];
        pixels.data[cell + 1] = palette[color + 1];
        pixels.data[cell + 2] = palette[color + 2];
        pixels.data[cell + 3] = palette[color + 3];
      }
    }
    ctx.putImageData(pixels, 0, 0);
  }

  function frame(now) {
    frameId = requestAnimationFrame(frame);
    const elapsed = now - lastFrame;
    if (lastFrame && elapsed < FRAME_MS - 1) return;
    time += lastFrame ? Math.min(elapsed, 100) / 1000 : 0;
    lastFrame = now;
    draw();
  }

  function refresh() {
    cancelAnimationFrame(frameId);
    lastFrame = 0;
    if (!visible || isPaused()) return;
    draw();
    if (!motion.matches) frameId = requestAnimationFrame(frame);
  }

  document.addEventListener('visibilitychange', refresh);
  document.addEventListener('garden:pause', refresh);
  motion.addEventListener('change', refresh);
  return active => {
    if (visible === active) return;
    visible = active;
    refresh();
  };
}
