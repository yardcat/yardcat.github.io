// 约定世界单位为米，入口朝 +Z，农舍的两扇门分别朝向小径和后山。
export const house = { x: -1.2, z: 22, floor: 1.5 };
export const trees = [[4.75, 21.4, 10.4], [6.8, 23.1, 8.9], [-8.1, 25.4, 6.2],
  [-13, 5, 7], [-15, 3.8, 5.6], [17, -9, 6], [-9, -17, 8], [12, 37, 7.4]];
const tau = Math.PI * 2;
const radius = 96;
const extent = radius + 12;
const size = 2 * extent + 1;
const heights = new Float32Array(size * size);
const clamp01 = t => Math.min(1, Math.max(0, t));
const smooth = t => clamp01(t) ** 2 * (3 - 2 * clamp01(t));

export function pathAt(z) {
  const meander = Math.sin(z * .53 - 2.1) * 1.03 + Math.cos(z * .22) * .9;
  const yard = smooth((Math.abs(z - house.z) - 4) / 7);
  return house.x + (meander - house.x) * yard;
}

function hill(x, z) {
  const r = Math.hypot(x, z - 10);
  const farm = smooth((Math.max(Math.abs(x - house.x) - 5, Math.abs(z - house.z) - 4)) / 6);
  const meadow = .68 + .048 * (z - 8) + .38 * Math.sin(x * .32 + z * .14) + .3 * Math.cos(z * .4);
  const valley = Math.sin(.18 * x + .11 * z) * 1.4 + Math.sin(.24 * z - .06 * x) + .8;
  const fold = Math.sin(.23 * x + .31 * z) * 1.9 + Math.sin(.43 * x - .11 * z) * 1.1;
  const crest = Math.sin(x * .17) * 7 + Math.cos(z * .17) * 5;
  const ridge = Math.exp(-(((r - 78 + crest) / 13) ** 2)) * (14 + 4 * Math.sin(x * .09 - z * .14) + fold);
  return house.floor + (meadow - house.floor) * farm +
    (valley - meadow + fold * .26) * smooth((r - 17) / 17) + ridge - 14 * smooth((r - radius) / 12);
}

// 地形网格、脚底和植物根部共用三角形插值，翻过山脊时视点也贴合实际坡面。
function index(x, z) {
  return (z - 10 + extent) * size + x + extent;
}
for (let z = 10 - extent; z <= 10 + extent; z++) {
  for (let x = -extent; x <= extent; x++) heights[index(x, z)] = hill(x, z);
}

export function heightAt(x, z) {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const u = x - i;
  const v = z - j;
  const k = index(i, j);
  const h = heights[k];
  const opposite = heights[k + size + 1];
  if (u >= v) return h * (1 - u) + heights[k + 1] * (u - v) + opposite * v;
  return h * (1 - v) + heights[k + size] * (v - u) + opposite * u;
}

export function fieldEdge(x, z) {
  const yard = Math.max(Math.abs(x - house.x) - 5.6, Math.abs(z - house.z) - 4.6);
  return Math.min(yard, Math.abs(x - pathAt(z)) - 1);
}

// 只拦住实体墙和树干。前后墙中段留空，入口与院内地坪等高。
const walls = [
  [-4, -3.83, -3, 3], [3.83, 4, -3, 3],
  [-4, -.87, -3, -2.82], [.87, 4, -3, -2.82],
  [-4, -.87, 2.82, 3], [.87, 4, 2.82, 3],
];
function clear(x, z) {
  const u = x - house.x;
  const v = z - house.z;
  return !walls.some(([l, r, a, b]) => u > l - .24 && u < r + .24 && v > a - .24 && v < b + .24)
    && !trees.some(([tx, tz]) => (tx - x) ** 2 + (tz - z) ** 2 < .19);
}

export function stepOnLand(c, dx, dz) {
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .12));
  for (let i = 0; i < count; i++) {
    const x = c.x + dx / count;
    const z = c.z + dz / count;
    if (clear(x, z)) {
      c.x = x;
      c.z = z;
    } else if (clear(x, c.z)) c.x = x;
    else if (clear(c.x, z)) c.z = z;
    const r = Math.hypot(c.x, c.z - 10);
    if (r > radius) {
      c.x *= radius / r;
      c.z = 10 + (c.z - 10) * radius / r;
    }
  }
}

// 沿可见的门口、屋角和树干两侧找短路，自动漫游同样要遵守墙体和树干的阻挡。
function passage(from, to) {
  const n = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / .09);
  for (let i = 1; i <= n; i++) {
    if (!clear(from.x + (to.x - from.x) * i / n, from.z + (to.z - from.z) * i / n)) return false;
  }
  return true;
}

export function routeToHouse(c, orbit) {
  const destination = { x: house.x, z: orbit ? 12 : 16.5 };
  if (c.z < 11 && Math.abs(c.x - pathAt(c.z)) < 2.5 && c.z > -12) {
    const route = [];
    for (let z = c.z + .55; z < destination.z; z += .55) route.push({ x: pathAt(z), z });
    route.push(destination);
    return route;
  }
  if (passage(c, destination)) return [destination];
  const nodes = [{ x: c.x, z: c.z, distance: 0 }, destination];
  for (const s of [-1, 1]) {
    for (const x of [-4.7, 0, 4.7]) nodes.push({ x: house.x + x, z: house.z + s * 3.7 });
    nodes.push({ x: house.x, z: house.z + s * 2.3 });
    for (const [x, z] of trees) {
      nodes.push({ x: x + s * .88, z }, { x, z: z + s * .88 });
    }
  }
  const open = new Set(nodes.filter(p => clear(p.x, p.z)));
  while (open.size) {
    let best;
    for (const p of open) {
      if (p.distance < (best?.distance ?? Infinity)) best = p;
    }
    if (!best) break;
    if (best === destination) {
      const route = [];
      for (let p = best; p.previous; p = p.previous) route.unshift(p);
      return route;
    }
    open.delete(best);
    for (const p of open) {
      const distance = best.distance + Math.hypot(best.x - p.x, best.z - p.z);
      if (distance < (p.distance ?? Infinity) && passage(best, p)) {
        p.previous = best;
        p.distance = distance;
      }
    }
  }
  return [];
}

export function buildLand({ point, facet, triangle, random, pick, group }) {
  // 天球的下半部也封闭，山顶俯瞰时远处延续到雾色地平线。
  function sphere(i, j) {
    const a = i / 80 * tau;
    const b = (j / 48 - .5) * Math.PI;
    return [202 * Math.cos(b) * Math.sin(a), 202 * Math.sin(b), 10 + 202 * Math.cos(b) * Math.cos(a)];
  }
  for (let i = 0; i < 80; i++) {
    for (let j = 0; j < 48; j++) {
      facet(sphere(i, j), sphere(i + 1, j), sphere(i + 1, j + 1), sphere(i, j + 1), 0xffffff);
    }
  }
  group('sky');

  // 地表的第七个分量在这里保存距麦田边缘的有符号距离。
  function ground(x, z) {
    const h = heights[index(x, z)];
    const r = Math.hypot(x, z - 10);
    const band = Math.sin(x * .64 + Math.sin(z * .19) * 3) + Math.cos(z * .8 + x * .13);
    const far = [0xcf9944, 0x9caa52, 0xc9ae59, 0xa8875d, 0x819657, 0xe1b257];
    const patch = far[Math.floor((Math.sin(x * .092 + h * .1) + Math.sin(z * .17) + 2) * 2.8) % far.length];
    const color = r < 32 ? 0xedac30 : h > 7 ? (h > 14 ? 0x9790ba : 0x726ab3) : patch;
    // 午后光从左前方照入，地面上保留屋檐和柏树的接触阴影。
    const u = x - house.x;
    const v = z - house.z;
    const shade = Math.max(Math.abs(u - 1.3) - 5.3, Math.abs(v - .95) - 4.1,
      Math.abs(u * .68 - v) - 5.7);
    let light = .68 + .32 * smooth((shade + .55) / 1.2);
    if (r < 33) {
      for (const [tx, tz, tall] of trees) {
        const t = clamp01((x - tx) / (tall * .64));
        const d = Math.hypot(x - tx - t * tall * .64, z - tz - t * tall * .46);
        light *= .63 + .37 * smooth(d / (1.65 - t * .65));
      }
    }
    point([x, h, z], color, light * (.97 + .042 * band), fieldEdge(x, z));
  }
  for (let z = 10 - extent; z < 10 + extent; z++) {
    for (let x = -extent; x < extent; x++) {
      ground(x, z);
      ground(x + 1, z);
      ground(x + 1, z + 1);
      ground(x, z);
      ground(x + 1, z + 1);
      ground(x, z + 1);
    }
  }
  group('ground');

  // 共用一组环形截面，分别构造云团、石子、枝叶和树干。
  function spindle(x, y, z, rx, ry, rz, color, rough, n = 9, m = 6) {
    let ring;
    for (let j = 0; j <= m; j++) {
      const a = (j / m - .5) * Math.PI;
      const row = [];
      for (let i = 0; i < n; i++) {
        const b = i * tau / n + j * .19;
        const r = Math.cos(a) * (1 + (random() - .5) * rough);
        row.push([x + rx * r * Math.cos(b), y + ry * Math.sin(a), z + rz * r * Math.sin(b)]);
      }
      if (ring) {
        for (let i = 0; i < n; i++) {
          const k = (i + 1) % n;
          facet(ring[i], ring[k], row[k], row[i], color, 0, .86 + .17 * (j - 1) / m, .86 + .17 * j / m);
        }
      }
      ring = row;
    }
  }

  // 云带绕山谷高低错落，卷起的云头来自相交的立体椭球。
  for (let i = 0; i < 24; i++) {
    const a = i * tau / 24;
    const distance = 52 + random() * 65;
    const x = Math.sin(a) * distance;
    const z = 10 + Math.cos(a) * distance;
    const y = 27 + random() * 32;
    for (let j = 0; j < 9; j++) {
      const offset = (j - 4) * 3;
      const r = (1.15 - Math.abs(offset) / 15) * (4 + random() * 6);
      spindle(x + offset, y + r * .37, z + Math.sin(j * .9) * 2, r * 1.7, r * .66, r,
        pick([0xfff5df, 0xf8efdf, 0xf5f1ed]), .13, 12, 8);
    }
  }
  spindle(-74, 101, -43, 5, 5, 5, 0xffedbd, 0, 20, 16);
  group('clouds');

  for (const [x, z, height] of trees) {
    const base = heightAt(x, z);
    spindle(x, base + .85, z, .22, 1.27, .22, 0x694129, .23);
    for (let i = 0; i < 16; i++) {
      const t = i / 16;
      const r = (.33 + Math.sin(t * Math.PI) ** .56) * (1 - t * .64) * height * .092;
      const y = base + height * (.115 + t * .89);
      spindle(x, y, z, r, height * .093, r, 0x24472f, .3);
      for (let j = 0; j < 7; j++) {
        const a = j * tau / 7 + t * 12;
        spindle(x + r * .77 * Math.cos(a), y, z + r * .77 * Math.sin(a),
          r * .44, .73, r * .42, pick([0x475b24, 0x304726, 0x1f3c36, 0x58652a]), .57, 6, 4);
      }
    }
  }
  for (let i = 0; i < 250; i++) {
    const a = random() * tau;
    const r = 23 + random() * 45;
    const x = Math.sin(a) * r;
    const z = 10 + Math.cos(a) * r;
    if (fieldEdge(x, z) < 1) continue;
    const s = .45 + random() * 1.65;
    spindle(x, heightAt(x, z) + s * .28, z, s, s * .8, s, pick([0x778037, 0x537051, 0x355848]), .53, 7, 5);
  }
  for (let i = 0; i < 500; i++) {
    const z = random() * 52 - 13;
    const x = pathAt(z) + (random() - .5) * 2.2;
    const s = .015 + random() * .063;
    spindle(x, heightAt(x, z), z, s, s * .43, s * .82, pick([0xe5b77a, 0xd49b60, 0xf3cfa1]), .45, 5, 3);
  }
  group('plants');

  // 所有构件用房屋中心的局部坐标。前后门贯通，屋面内外共用坡度。
  const local = (x, y, z) => [house.x + x, house.floor + y, house.z + z];
  function box(x, y, z, width, height, depth, color) {
    const l = x - width / 2, r = x + width / 2;
    const a = z - depth / 2, b = z + depth / 2;
    const layer = h => [local(l, h, a), local(r, h, a), local(r, h, b), local(l, h, b)];
    const low = layer(y);
    const high = layer(y + height);
    facet(...high, color);
    facet(...low, color, 0, .73, .73);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      facet(low[i], low[j], high[j], high[i], color);
    }
  }

  const plaster = 0xffdf98;
  const timber = 0x673621;
  const stone = 0xcf9c66;
  const tiles = [0xdd5a27, 0xca5228, 0xf27c29, 0xe36d32, 0xc34720];
  function windowFrame(x, z, side, gable) {
    function piece(u, y, offset, width, height, d, color) {
      if (gable) box(x + side * offset, y, z + u, d, height, width, color);
      else box(x + u, y, z + side * offset, width, height, d, color);
    }
    // 窗洞前后贯通，从屋内可以透过窗棂看到田野，阳光也能落到地板上。
    piece(0, 1.12, -.075, 1.24, .09, .29, timber);
    piece(0, 2.67, -.075, 1.24, .1, .29, timber);
    piece(0, 1.21, -.04, .06, 1.46, .095, 0xffdfaa);
    piece(0, 1.93, -.04, 1.04, .065, .095, 0xffdfaa);
    piece(0, 1, -.025, 1.53, .13, .5, 0xffefbd);
    piece(0, 2.77, -.035, 1.54, .15, .37, stone);
    for (const sign of [-1, 1]) {
      piece(.57 * sign, 1.21, -.075, .1, 1.46, .29, timber);
      piece(.9 * sign, 1.15, .075, .51, 1.59, .1, 0x30596a);
      for (let i = 0; i < 11; i++) piece(.9 * sign, 1.26 + i * .123, .14, .41, .076, .051, 0x638e98);
    }
  }

  for (const s of [-1, 1]) {
    box(3.915 * s, -.08, 0, .17, 1.29, 6, plaster);
    box(3.915 * s, 2.67, 0, .17, 1.73, 6, plaster);
    box(3.915 * s, 1.21, 0, .17, 1.46, 1.8, plaster);
    triangle(local(4 * s, 4.39, -3), local(4 * s, 4.39, 3), local(4 * s, 6.28, 0), plaster);
    box(0, 2.67, 2.91 * s, 7.66, 1.73, .18, plaster);
    for (const t of [-1, 1]) {
      box(3.915 * s, 1.21, t * 2.47, .17, 1.46, 1.06, plaster);
      box(t * 2.35, -.08, 2.91 * s, 2.96, 1.29, .18, plaster);
      box(t * 1.385, 1.21, 2.91 * s, 1.03, 1.46, .18, plaster);
      box(t * 3.385, 1.21, 2.91 * s, .89, 1.46, .18, plaster);
      box(t * 2.44, 0, 3.01 * s, 3.1, .31, .09, stone);
      box(t * .94, 0, 2.91 * s, .17, 2.68, .31, timber);
      windowFrame(t * 2.42, 3 * s, s, false);
      windowFrame(4 * s, t * 1.42, s, true);
      for (let i = 0; i < 12; i++) {
        box(t * 3.86, .34 * i, s * 2.9, i % 2 ? .39 : .51, .31, .31, stone);
      }
    }
    box(0, 2.64, 2.91 * s, 2.27, .21, .46, timber);
    box(0, 4.21, s * 3, 8.48, .21, .27, timber);
    box(s * 4.01, 4.23, 0, .17, .18, 6.12, timber);
    box(s * 4.025, 4.68, 0, .12, .78, .66, 0x4d4135);
    for (let j = 0; j < 5; j++) box(s * 4.1, 4.73 + j * .14, 0, .07, .063, .62, timber);

    const roof = (x, t, extra) => local(x, 6.27 - t * 2.12 + extra, t * s * 3.46);
    facet(roof(-4.38, 0, 0), roof(4.38, 0, 0), roof(4.38, 1, 0), roof(-4.38, 1, 0), 0x803821);
    for (let i = 0; i < 43; i++) {
      const x = -4.39 + i * .204;
      for (let j = 0; j < 14; j++) {
        const t = j / 14, b = (j + 1) / 14;
        const color = pick(tiles);
        for (const rim of [x, x + .204]) {
          facet(roof(rim, t, .01), roof(x + .102, t, .061),
            roof(x + .102, b, .096), roof(rim, b, .038), color, 0, .84, 1.08);
        }
      }
    }
    box(0, 4, s * 3.46, 8.8, .17, .095, timber);
    for (let i = 0; i < 11; i++) {
      const x = -4.27 + i * .853;
      for (const t of [-1, 1]) {
        facet(roof(x + t * .068, 0, -.13), roof(x + t * .068, 0, .02),
          roof(x + t * .068, 1, .02), roof(x + t * .068, 1, -.13), timber);
      }
      facet(roof(x - .068, 0, -.13), roof(x + .068, 0, -.13),
        roof(x + .068, 1, -.13), roof(x - .068, 1, -.13), timber);
    }
  }

  for (let i = 0; i < 25; i++) {
    box(0, -.042, -2.88 + i * .24, 7.68, .055, .237, pick([0xbe8858, 0xc98d5d, 0xcd9663]));
  }
  for (const x of [-3.3, -1.65, 0, 1.65, 3.3]) box(x, 3.87, 0, .16, .23, 5.8, timber);
  box(0, 6.15, 0, 8.87, .23, .25, 0xce5523);
  box(-2.64, 5.02, .88, .69, 1.89, .62, stone);
  box(-2.64, 6.91, .88, .82, .16, .77, timber);
  box(-2.64, 7.07, .88, .91, .14, .86, 0xcf572f);
  group('cottage');

  // 燕群的身体、尾羽和两段翼随同一条空间轨迹运动。第七个分量表示翼尖抬升权重。
  for (let i = 0; i < 8; i++) {
    const x = i * 1.12, y = Math.sin(i * 2) * .83, z = i % 3 * 1.43;
    spindle(x, y, z, .105, .087, .29, 0x352938, .05, 7, 5);
    for (const sign of [-1, 1]) {
      const wing = (u, v, w, flex) => point([x + sign * u, y + v, z + w], 0x342b40, 1, flex);
      wing(.02, 0, .19, 0);
      wing(.03, 0, -.14, 0);
      wing(.42, .045, .07, .45);
      wing(.03, 0, -.14, 0);
      wing(.42, .045, .07, .45);
      wing(.82, .06, -.23, 1);
      triangle([x, y, z - .12], [x + sign * .1, y, z - .17], [x + sign * .15, y, z - .48], 0x302231);
    }
  }
  group('birds');

  // 微小的四面体在田野上方随风移动，和其他模型一起做深度比较。
  for (let i = 0; i < 1450; i++) {
    const a = random() * tau;
    const r = Math.sqrt(random()) * 37;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r + 10;
    if (Math.abs(x - house.x) < 5 && Math.abs(z - house.z) < 4) continue;
    const y = heightAt(x, z) + .8 + random() * 4.8;
    const d = .007 + random() * .017;
    const v = [[x, y + d, z], [x + d, y - d, z], [x - d, y - d, z + d], [x, y, z - d]];
    const phase = random() * tau;
    for (const face of [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 2, 3]]) {
      for (const j of face) point(v[j], 0xfff0b0, 1, phase);
    }
  }
  group('dust');
}
