// 原画 1774 × 887，左右各取 576 × 530 的围栏范围。坐标取植株根部和牛羊脚下，
// 让菜单缩略图、田里实物和宠物避让共用同一套尺寸。
export const FIELD_SIZE = { width: 576, height: 530 };
export const PLOT_SLOTS = [
  [132, 270], [298, 268], [451, 268],
  [96, 385], [275, 382], [440, 377],
];

// 图集四列三行。每格透明留白不同，单独记录落地线，长大或换姿势时脚下不跳动。
const CROPS = { wheat: 0, carrot: 1, sunflower: 2, pumpkin: 3, strawberry: 4, sapling: 5 };
const FEET = [90, 89, 93, 86, 79, 77, 64, 74, 86, 77, 82, 73];

function sprite(cell) {
  const node = document.createElement('span');
  node.className = 'farm-sprite';
  node.setAttribute('aria-hidden', 'true');
  node.style.backgroundPosition = (cell % 4) * 100 / 3 + '% ' + Math.floor(cell / 4) * 50 + '%';
  node.style.setProperty('--foot', FEET[cell] + '%');
  return node;
}

export function cropArt(id, stage) {
  if (stage === 'sprout') return sprite(6);
  if (stage === 'growing') return sprite(7);
  return sprite(CROPS[id]);
}

export function animalArt(kind, alternate = false) {
  return sprite((kind === 'cow' ? 8 : 10) + Number(alternate));
}
