// 每种雪晶只画一根冰枝，旋转六次，避免设备把雪花显示成彩色表情。
const ICE_BRANCHES = [
  'M0 0V-14M-4-11 0-7 4-11',
  'M0 0V-14M-3-13 0-10 3-13M-4-8 0-5 4-8',
  'M0 0-3-7 0-14 3-7Z',
  'M0 0V-14M-3-5 0-8 3-5M-2-12H2',
];

export function snowCrystal(shape) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '-16 -16 32 32');
  for (let angle = 0; angle < 360; angle += 60) {
    const branch = document.createElementNS(ns, 'path');
    branch.setAttribute('d', ICE_BRANCHES[shape % ICE_BRANCHES.length]);
    branch.setAttribute('transform', `rotate(${angle})`);
    svg.append(branch);
  }
  return svg;
}
