// 以 wheat.webp 上的墙脚为基准，画里的屋脊、门口和烟囱也用于定位镜头与小径。
const width = 1672, height = 941;
const left = 965, right = 1139, center = (left + right) / 2;
const base = 485, eaves = 441, ridge = 416;
const scale = 1 / 26;
export const house = {
  x: -1.2, z: 22, floor: 1.5,
  halfWidth: (right - center) * scale, halfDepth: 2.4,
  doorOffset: (1072 - center) * scale,
  focus: [center / width, base / height],
};

export function buildCottage({ vertex, facet, triangle, group }) {
  const front = -house.halfDepth, back = house.halfDepth;
  const point = (u, v, depth) => [house.x + (u - center) * scale,
    house.floor + (base - v) * scale, house.z + depth];
  const plaster = 1, tile = 2;

  // 正面共三个三角形，沿用原画的门窗和两侧墙色。贴图坐标随顶点走，转头时不会滑动。
  function painted(u, v) {
    vertex(point(u, v, front), u / width, v / height, 1, 0);
  }
  painted(left, base);
  painted(right, base);
  painted(right, eaves);
  painted(left, base);
  painted(right, eaves);
  painted(left, eaves);
  painted(left, eaves);
  painted(right, eaves);
  painted(center, ridge);

  const wall = (a, b, c, d, color) => facet(a, b, c, d, color, plaster, .8, 1);
  wall(point(left, base, back), point(right, base, back),
    point(right, eaves, back), point(left, eaves, back), 0xffda91);
  triangle(point(left, eaves, back), point(right, eaves, back), point(center, ridge, back), 0xffda91, plaster);
  for (const side of [-1, 1]) {
    const x = side < 0 ? left : right;
    wall(point(x, base, front), point(x, base, back), point(x, eaves, back),
      point(x, eaves, front), side < 0 ? 0xb78366 : 0xffbe58);

    // 薄屋面伸出墙体，绕到侧面仍能看见屋檐和受光的瓦面。
    const end = x + side * 6;
    const edge = eaves + 6 * (eaves - ridge) / (right - center);
    const roof = (depth, lift) => [point(center, ridge - lift, depth), point(end, edge - lift, depth)];
    const [a, b] = roof(front - .14, 3);
    const [c, d] = roof(back + .14, 3);
    const [e, f] = roof(front - .14, 0);
    const [g, h] = roof(back + .14, 0);
    facet(a, b, d, c, 0xe56321, tile);
    facet(e, f, h, g, 0x783520, tile);
    facet(e, f, b, a, 0xd85a1d, tile);
    facet(g, h, d, c, 0xc1491a, tile);
    facet(f, h, d, b, 0x9f381b, tile);
  }

  function box(l, r, bottom, top, depth, color, material) {
    const layer = v => [point(l, v, -depth), point(r, v, -depth), point(r, v, depth), point(l, v, depth)];
    const low = layer(bottom), high = layer(top);
    facet(...high, color, material);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      facet(low[i], low[j], high[j], high[i], color, material);
    }
  }
  box(1080, 1094, 430, 397, .25, 0xffc76e, plaster);
  box(1078, 1096, 397, 394, .32, 0xc8571c, tile);
  group('cottage');
}
