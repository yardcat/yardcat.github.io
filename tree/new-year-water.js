// 离线导出与手机播放共用同一组参数，喷口、干冰脉冲和音效一一对应。
export const WATER = {
  fan:   { life: 8.5, count: 5, seed: 331 },
  cross: { life: 11.2, count: 6, seed: 6876 },
  sway:  { life: 8.85, count: 5, seed: 7351 },
  wave:  { life: 7.28, count: 9, seed: 1649 },
  arch:  { life: 7.68, count: 7, seed: 583 },
};

export const TILE = { width: 400, height: 256, line: 224, sceneHeight: 660, columns: 5, fps: 30 };

export function makeWater(at, style, fixed) {
  const { life, count } = WATER[style];
  let state = WATER[style].seed;
  const random = fixed ? () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  } : Math.random;
  const palette = ['#26ddff', '#9d76ff', '#ff4aab', '#ffca51', '#32ffd4'];
  const reverse = random() < .5;
  if (reverse) palette.reverse();
  const offset = Math.floor(random() * palette.length);
  const pulses = [];
  const outlets = Array.from({ length: count }, (_, index) => {
    const u = index / (count - 1);
    const side = u * 2 - 1;
    const order = reverse ? 1 - u : u;
    const delay = style === 'wave' ? order * 1.17 : style === 'arch' ? .58 * (1 - Math.abs(side))
      : style === 'cross' ? index % 2 * .37 : .65 * Math.abs(side);
    const x = .115 + .77 * u;
    const color = palette[(index + offset) % palette.length];
    const hits = style === 'cross'
      ? [delay, 3.42 + .54 * order, 7.27 + .31 * Math.abs(side)]
      : [delay, life * .48 + .51 * (1 - order)];
    for (const hit of hits) {
      pulses.push({ at: hit, x, color, power: .78 + random() * .28, tilt: side * .35 + random() * .32 - .16 });
    }
    return { x, side, order, color, delay, index };
  });
  return { at, kind: 'water', style, life, outlets, pulses, phase: random() * Math.PI * 2 };
}

// 每张图存一秒，播放头只保留当前秒和下一秒。解码来不及就沿用实时水景。
export function createWaterPlayer(fountains) {
  const { width, height, line, sceneHeight, columns, fps } = TILE;
  const sheets = [];
  for (const event of fountains) {
    if (event.kind !== 'water') continue;
    for (let i = 0; i < event.life; i++) {
      sheets.push({ start: event.at + i, end: event.at + Math.min(i + 1, event.life),
        path: event.style + '-' + i + '.webp' });
    }
  }
  let head = 0, queued = 0;
  // 趁两段水景之间提前下载压缩文件。解码后的大图最多同时留两张。
  function load(sheet) {
    sheet.controller = new AbortController();
    const url = new URL('./yard-art/fireworks/water/' + sheet.path + '?v=3', import.meta.url);
    sheet.blob = fetch(url, { signal: sheet.controller.signal })
      .then(response => response.ok ? response.blob() : null).catch(() => null);
  }

  async function decode(sheet) {
    sheet.decoding = true;
    const blob = await sheet.blob;
    const { signal } = sheet.controller;
    if (!blob || signal.aborted) return;
    let image;
    try {
      if (typeof createImageBitmap === 'function') {
        image = await createImageBitmap(blob);
      } else {
        const url = URL.createObjectURL(blob);
        try {
          image = new Image();
          image.src = url;
          await image.decode();
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      const tileHeight = image.height / (fps / columns);
      if (signal.aborted || image.width !== columns * width || !Number.isInteger(tileHeight)
        || tileHeight < 8 || tileHeight > height) {
        image.close?.();
        return;
      }
      sheet.tileHeight = tileHeight;
      sheet.image = image;
    } catch { /* 解码失败时由实时水景接管。 */ }
  }

  function release(sheet) {
    sheet.controller?.abort();
    sheet.image?.close?.();
    sheet.image = sheet.blob = null;
  }

  function draw(ctx, time, w, h, waterline, level) {
    while (head < sheets.length && time >= sheets[head].end) release(sheets[head++]);
    queued = Math.max(queued, head);
    while (queued < sheets.length && sheets[queued].start - time <= 5) load(sheets[queued++]);
    const current = sheets[head];
    if (!current || current.start - time > 2) return false;
    if (!current.decoding) decode(current);
    const next = sheets[head + 1];
    if (next && !next.decoding && next.start - time <= 1.5) decode(next);
    if (time < current.start || !current.image) return false;
    const position = (time - current.start) * fps;
    const frame = Math.min(fps - 1, Math.floor(position));
    const scale = h / sceneHeight;
    // 主画布使用加色混合，流畅时按播放时间插值，忙时只取一帧。
    const following = frame + 1 < fps ? current : next?.start === current.end ? next : null;
    const blend = !level && following?.image ? position - frame : 0;
    const bottom = waterline + (height - line) * scale;
    for (let i = 0; i <= (blend > .01 ? 1 : 0); i++) {
      const { image, tileHeight } = i ? following : current;
      const index = (frame + i) % fps;
      const x = index % columns * width;
      const y = Math.floor(index / columns) * tileHeight;
      ctx.globalAlpha = i ? blend : 1 - blend;
      ctx.drawImage(image, x + .5, y + .5, width - 1, tileHeight - 1,
        0, bottom - tileHeight * scale, w, tileHeight * scale);
    }
    ctx.globalAlpha = 1;
    return true;
  }

  function dispose() {
    for (const sheet of sheets) release(sheet);
    sheets.length = 0;
  }

  return { draw, dispose };
}
