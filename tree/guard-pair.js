import { shashaImage, shashaOutfit } from './shasha-art.js?v=1.1.1';

const SIZE = 336;
const MOTION = new URL('./visitors/guard-motion.webp?v=1', import.meta.url).href;
const images = new Map();
const shoePortraits = new Map();

function loadImage(src) {
  if (!images.has(src)) {
    const image = new Image();
    image.src = src;
    images.set(src, image.decode().then(() => image, error => {
      images.delete(src);
      throw error;
    }));
  }
  return images.get(src);
}

// 坐标取自游戏现有图集。只取角色所占的区域，双人的前后遮挡由绘制顺序决定。
function part(ctx, image, crop, pivot, position, { scale = 1, flip = false, angle = 0, outline } = {}) {
  const [left, top, width, height] = crop;
  ctx.save();
  ctx.translate(...position);
  ctx.rotate(angle);
  ctx.scale(flip ? -scale : scale, scale);
  if (outline) {
    ctx.beginPath();
    for (const [index, [x, y]] of outline.entries()) {
      if (index) ctx.lineTo(x - pivot[0], y - pivot[1]);
      else ctx.moveTo(x - pivot[0], y - pivot[1]);
    }
    ctx.closePath();
    ctx.clip();
  }
  ctx.drawImage(image, left, top, width, height, -pivot[0], -pivot[1], width, height);
  ctx.restore();
}

function guard(ctx, image, frame, position, { angle = 0, flip = false } = {}) {
  part(ctx, image, [frame % 4 * 222, Math.floor(frame / 4) * 290, 222, 290], [113, 282],
    position, { scale: 1.08, angle, flip });
}

function lady(ctx, image, frame, position, { angle = 0, flip = false } = {}) {
  part(ctx, image, [frame * 240, 0, 240, 360], [122, 326],
    position, { scale: .87, angle, flip });
}

function armoredHand(ctx, shoulder, elbow, hand) {
  const [sx, sy] = shoulder;
  const [ex, ey] = elbow;
  const [hx, hy] = hand;
  ctx.lineCap = 'round';
  for (const [width, color] of [[22, '#514032'], [17, '#b9a98c'], [8, '#e0cfa7']]) {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(ex, ey, hx, hy);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.fillStyle = '#846143';
  ctx.strokeStyle = '#5f4535';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(hx, hy, 11, 7, -.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawShoe(ctx, sheet, hanfu, contact) {
  // 沙沙取第一格站姿，裙下只有原来的一双鞋。随风取第四格独立跪姿。
  const womanLeft = hanfu ? 192 : 202;
  part(ctx, sheet, [womanLeft, 35, 120, 297], [46, 290], [246, 325]);
  const outline = [[0, 0], [194, 0], [194, 95], [168, 108], [155, 126], [166, 174], [166, 216], [0, 216]];
  part(ctx, sheet, [0, 456, 199, 216], [169, 87],
    contact ? [230, 305] : [188, 241], { outline, ...(contact ? { scale: .87, angle: .73 } : { scale: .95 }) });
}

function drawTogether(ctx, art, frame) {
  const { knight, walking, sheet, hanfu } = art;
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.save();
  if (frame < 4) {
    const shift = [0, -21, 7, 22][frame];
    guard(ctx, knight, [0, 4, 5, 6][frame], [107 + shift, 323], { angle: -.04 });
    lady(ctx, walking, [0, 1, 3, 4][frame], [222 + shift, 323], { flip: frame !== 2, angle: [.02, -.06, .09, -.02][frame] });
    // 牵手处随着换步移动，转身时把两人的手抬到头顶上方。
    const hands = [173, 124, 74, 150][frame];
    armoredHand(ctx, [123 + shift, 149], [154 + shift, hands + 14], [180 + shift, hands]);
  } else if (frame <= 6) {
    // 取两人的脸部朝向，在接触帧对齐嘴的位置。
    const touching = frame === 5;
    const maleMouth = touching ? [166, 108] : [140, 104];
    const ladyMouth = touching ? [166, 108] : [192, 104];
    part(ctx, knight, [222, 0, 222, 290], [134, 91], maleMouth, { scale: 1.08, angle: touching ? .08 : 0 });
    const left = hanfu ? 192 : 202;
    part(ctx, sheet, [672 + left, 34, 120, 299], [hanfu ? 37 : 34, 64], ladyMouth,
      { scale: .96, angle: touching ? -.06 : 0 });
  } else if (frame <= 8) {
    guard(ctx, knight, 2, [114, 325]);
    lady(ctx, walking, frame === 8 ? 5 : 0, [211, 325], { flip: true });
    armoredHand(ctx, [126, 155], [135, 72], frame === 8 ? [207, 58] : [184, 47]);
  } else if (frame <= 11) {
    guard(ctx, knight, 1, [frame === 9 ? 120 : 149, 303], { angle: -.05 });
    lady(ctx, walking, frame === 11 ? 5 : 0, [184, 329], { angle: frame === 11 ? -.04 : 0 });
    if (frame !== 9) {
      armoredHand(ctx, [145, 172], [119, 219], [182, 224]);
      armoredHand(ctx, [162, 170], [227, 201], [187, 212]);
    }
  } else if (frame <= 15) {
    // 沿圆弧换脚，运用原公主抱的三个姿势交替换面，双人始终保持同一怀抱。
    const phase = frame - 12;
    const facing = phase >= 2;
    const index = [7, 8, 7, 8][phase];
    part(ctx, sheet, [index % 3 * SIZE, Math.floor(index / 3) * SIZE, SIZE, SIZE],
      [166, 328], [[150, 325], [182, 315], [190, 325], [149, 332]][phase],
      { flip: facing, scale: [1, .93, 1, .965][phase], angle: [-.09, .045, .09, -.04][phase] });
  } else {
    if (frame === 16) ctx.drawImage(sheet, 0, 0, SIZE, SIZE, 0, 0, SIZE, SIZE);
    else drawShoe(ctx, sheet, hanfu, frame === 18);
  }
  ctx.restore();
}

export async function loadGuardPair(outfit) {
  const [knight, walking, sheet] = await Promise.all([
    loadImage(MOTION), loadImage(shashaImage('walk', outfit)), loadImage(shashaImage('guardCall', outfit)),
  ]);
  const art = { knight, walking, sheet, hanfu: Boolean(shashaOutfit(outfit)) };
  return (canvas, frame) => drawTogether(canvas.getContext('2d'), art, frame);
}

export function guardShoePortrait(outfit) {
  const variant = shashaOutfit(outfit);
  if (!shoePortraits.has(variant)) {
    const portrait = loadImage(shashaImage('guardCall', variant)).then(sheet => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = SIZE;
      drawShoe(canvas.getContext('2d'), sheet, Boolean(variant), true);
      return canvas.toDataURL();
    }).catch(error => {
      shoePortraits.delete(variant);
      throw error;
    });
    shoePortraits.set(variant, portrait);
  }
  return shoePortraits.get(variant);
}
