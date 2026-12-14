// 约定世界单位为米，入口朝 +Z，农舍的两扇门分别朝向小径和后山。
export const house = { x: -1.2, z: 22, floor: 1.5 };
export const trees = [[4.1, 22.1, 9.6], [6.55, 22.8, 11.8],
  [-24, .7, 7], [-26, -.8, 5.6], [17, -9, 6], [-9, -17, 8], [31, 35, 7.4]];
// 门、墙体、碰撞和自动寻路共用农舍的朝向与比例。
const scale = .78;
const cos = Math.cos(.44);
const sin = Math.sin(.44);
function fromHouse(u, v) {
  return { x: house.x + scale * (u * cos - v * sin), z: house.z + scale * (u * sin + v * cos) };
}
const tau = Math.PI * 2;
const radius = 96;
const extent = radius + 12;
const size = 2 * extent + 1;
const heights = new Float32Array(size * size);
const clamp01 = t => Math.min(1, Math.max(0, t));
const smooth = t => clamp01(t) ** 2 * (3 - 2 * clamp01(t));

export function pathAt(z) {
  const meander = house.x + .82 * Math.cos((z + 10) * .64) + .22 * Math.sin((z + 10) * .4);
  const yard = smooth((Math.abs(z - house.z) - 4) / 7);
  const door = house.x - Math.max(-3, Math.min(3, z - house.z)) * scale * sin;
  return door + (meander - door) * yard;
}

function hill(x, z) {
  const r = Math.hypot(x, z - 10);
  const farm = smooth((Math.max(Math.abs(x - house.x) - 5, Math.abs(z - house.z) - 4)) / 6);
  const meadow = .72 + .024 * (z - 8) + .22 * Math.sin(x * .32 + z * .14) + .19 * Math.cos(z * .4);
  const valley = Math.sin(.105 * x + .11 * z) * .73 + Math.sin(.14 * z - .06 * x) * .52 + .46;
  const fold = Math.sin(.23 * x + .31 * z) * 1.9 + Math.sin(.43 * x - .11 * z) * 1.1;
  const crest = Math.sin(x * .17) * 7 + Math.cos(z * .17) * 5;
  const ridge = Math.exp(-(((r - 78 + crest) / 13) ** 2)) * (4 + 1.58 * Math.sin(x * .09 - z * .14) + fold * .23);
  return house.floor + (meadow - house.floor) * farm +
    (valley - meadow + fold * .13) * smooth((r - 17) / 17) + ridge - 14 * smooth((r - radius) / 12);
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
  return Math.min(yard, Math.abs(x - pathAt(z)) - .68);
}

// 只拦住实体墙和树干。前后墙中段留空，入口与院内地坪等高。
const walls = [
  [-4, -3.83, -3, 3], [3.83, 4, -3, 3],
  [-4, -.87, -3, -2.82], [.87, 4, -3, -2.82],
  [-4, -.87, 2.82, 3], [.87, 4, 2.82, 3],
];
function clear(x, z) {
  const u = ((x - house.x) * cos + (z - house.z) * sin) / scale;
  const v = ((z - house.z) * cos - (x - house.x) * sin) / scale;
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
  const destination = orbit ? { x: house.x, z: 12 } : fromHouse(0, -7);
  if (c.z < 11 && Math.abs(c.x - pathAt(c.z)) < 2.5 && c.z > -12) {
    const route = [];
    for (let z = c.z + .55; z < destination.z; z += .55) route.push({ x: pathAt(z), z });
    route.push(destination);
    return route;
  }
  if (passage(c, destination)) return [destination];
  const nodes = [{ x: c.x, z: c.z, distance: 0 }, destination];
  for (const s of [-1, 1]) {
    for (const x of [-4.7, 0, 4.7]) nodes.push(fromHouse(x, s * 3.7));
    nodes.push(fromHouse(0, s * 2.3));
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
    const a = i / 192 * tau;
    const b = (j / 96 - .5) * Math.PI;
    return [202 * Math.cos(b) * Math.sin(a), 202 * Math.sin(b), 10 + 202 * Math.cos(b) * Math.cos(a)];
  }
  for (let i = 0; i < 192; i++) {
    for (let j = 0; j < 96; j++) {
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
    const color = r < 32 ? 0xf3a424 : patch;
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

  // 共用一组环形截面，分别构造太阳、石子、枝叶和树干。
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

  spindle(-74, 101, -43, 5, 5, 5, 0xffedbd, 0, 20, 16);
  group('sun');

  for (const [x, z, height] of trees) {
    const base = heightAt(x, z);
    spindle(x, base + height * .09, z, .2, height * .12, .2, 0x694129, .23);
    // 柏树用参差的枝梢收尖。冠顶向盛行风偏转，树干仍落在碰撞中心。
    for (let i = 0; i < 19; i++) {
      const t = i / 19;
      const r = (.25 + Math.sin(t * Math.PI) ** .54) * (1 - t * .85) * height * .096;
      const y = base + height * (.145 + t * .855);
      const u = x + height * (.155 * t ** 3 - .022 * Math.sin(t * 5));
      spindle(u, y, z, r, height * .073, r, 0x0d302e, .38);
      for (let j = 0; j < 6; j++) {
        const a = j * tau / 6 + t * 12;
        const dx = Math.cos(a), dz = Math.sin(a);
        const pointAt = (f, h, w) => [u + r * (dx * f + dz * w) + h * (.07 + .32 * t * t),
          y + h, z + r * (dz * f - dx * w)];
        const tip = pointAt(1.18 + random() * .32, (.06 + .11 * random()) * height * (1 - t * .52), 0);
        const color = pick([0x536628, 0x223d28, 0x0b2932, 0x44582a]);
        const left = pointAt(.87, 0, -.5), right = pointAt(.87, 0, .5);
        const mid = pointAt(1.18, height * .037, 0);
        const foot = pointAt(.61, -height * .054, 0);
        facet(foot, left, tip, mid, color, 0, .47, 1.07);
        facet(foot, mid, tip, right, color, 0, .79, 1.15);
      }
    }
  }
  // 稠密的内冠遮住地面，外缘由朝不同方向伸展的叶丛打破轮廓。
  function shrub(x, z, size, color) {
    const y = heightAt(x, z);
    spindle(x, y + .18 * size, z, size * .88, size * .72, size * .82, color, .69, 6, 4);
    for (let j = 0; j < 28; j++) {
      const angle = j * 2.4;
      const dx = Math.cos(angle), dz = Math.sin(angle);
      const d = .27 + .66 * random();
      const height = .79 + .59 * random() - d * .49;
      const leaf = (r, h, w) => [x + size * (r * dx + w * dz), y + h * size, z + size * (r * dz - w * dx)];
      const sprig = pick([color, 0x466237, 0x344b39, 0x758243, 0x9d9c42]);
      const root = leaf(.38 * d, .04, 0);
      const tip = leaf(d * 1.33, height, .13);
      const mid = leaf(d * 1.19, height * .61, 0);
      for (const side of [-1, 1]) {
        facet(root, leaf(d, height * .67, .22 * side), tip, mid, sprig, 0, .43, 1.17);
      }
    }
  }
  for (let i = 0; i < 160; i++) {
    const a = random() * tau;
    const r = 23 + random() * 45;
    const x = Math.sin(a) * r;
    const z = 10 + Math.cos(a) * r;
    if (fieldEdge(x, z) < 1) continue;
    const s = .35 + random() * 1.38;
    for (let j = -1; j <= 1; j++) {
      const u = x + .72 * s * j;
      const w = s * (.85 - .33 * Math.abs(j));
      shrub(u, z, w, pick([0x818238, 0x55734c, 0x355848]));
    }
  }
  // 低矮灌木沿墙根生长，避开前后门和自动绕行的路线。
  for (const [u, v, width] of [[-5.8, -2.5, 1.01], [-4.5, -3.4, .56], [-2.9, -3.3, .42],
    [3.9, -3.4, .45], [5.7, .7, .81], [-4.8, 2, 1.12], [2.9, 3.9, .57], [4.1, 4.6, .74]]) {
    const { x, z } = fromHouse(u, v);
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4;
      const r = width * (.29 + random() * .32);
      const dx = x + width * .84 * Math.sin(a), dz = z + width * .56 * Math.cos(a);
      shrub(dx, dz, r * 1.23, pick([0x889339, 0x3e613a, 0x39453c, 0x838857]));
    }
  }
  for (let i = 0; i < 500; i++) {
    const z = random() * 52 - 13;
    if (Math.abs(z - house.z) < 3.3) continue;
    const x = pathAt(z) + (random() - .5) * 1.33;
    const s = .015 + random() * .063;
    spindle(x, heightAt(x, z), z, s, s * .43, s * .82, pick([0xe5b77a, 0xd49b60, 0xf3cfa1]), .45, 5, 3);
  }
  group('plants');

  // 所有构件用房屋中心的局部坐标。前后门贯通，屋面内外共用坡度。
  const local = (u, y, v) => {
    const { x, z } = fromHouse(u, v);
    return [x, house.floor + y * .735, z];
  };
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
  const timber = 0x814128;
  const stone = 0xe5b479;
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
      piece(.9 * sign, 1.15, .075, .51, 1.59, .1, 0x564638);
      for (let i = 0; i < 11; i++) piece(.9 * sign, 1.26 + i * .123, .14, .41, .076, .051, 0x907447);
    }
  }

  for (const s of [-1, 1]) {
    box(3.915 * s, -.08, 0, .17, 1.29, 6, plaster);
    box(3.915 * s, 2.67, 0, .17, 1.73, 6, plaster);
    box(3.915 * s, 1.21, 0, .17, 1.46, 1.8, plaster);
    triangle(local(-4, 4.39, 3 * s), local(4, 4.39, 3 * s), local(0, 6.28, 3 * s), plaster);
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
    box(0, 4.29, s * 3, 8.15, .1, .21, stone);
    box(s * 4.01, 4.23, 0, .17, .18, 6.12, timber);
    box(0, 4.42, s * 3.025, .76, .89, .12, 0x493027);
    box(0, 4.36, s * 3.1, .94, .11, .24, stone);
    for (let j = 0; j < 5; j++) box(0, 4.5 + j * .16, s * 3.1, .73, .068, .07, timber);

    const roof = (x, t, extra) => local(t * s * 4.48, 6.27 - t * 2.12 + extra, x * .782);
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
    box(s * 4.48, 4, 0, .095, .17, 6.88, timber);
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
  box(0, 6.15, 0, .25, .23, 6.95, 0xce5523);
  box(2.64, 5.02, -.82, .69, 1.89, .62, stone);
  box(2.64, 6.91, -.82, .82, .16, .77, timber);
  box(2.64, 7.07, -.82, .91, .14, .86, 0xcf572f);
  group('cottage');

  // 窗棂间的玻璃需要透出室内和远景，单独在不透明物体之后绘制。
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const x = t * 2.42, z = t * 1.42;
      const pane = (u, y) => local(x + u, y, s * 2.92);
      const sidePane = (u, y) => local(s * 3.92, y, z + u);
      for (const p of [pane, sidePane]) {
        facet(p(-.52, 1.21), p(.52, 1.21), p(.52, 2.67), p(-.52, 2.67), 0x492d2b);
      }
    }
  }
  group('glass');

  // 远望时逆光下的屋内较暗，走近后视线适应阴影，两扇门始终敞开。
  for (const s of [-1, 1]) {
    facet(local(-.87, 0, 2.88 * s), local(.87, 0, 2.88 * s),
      local(.87, 2.64, 2.88 * s), local(-.87, 2.64, 2.88 * s), 0x351c15);
  }
  group('doorShade');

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
    const d = .005 + random() * .009;
    const v = [[x, y + d, z], [x + d, y - d, z], [x - d, y - d, z + d], [x, y, z - d]];
    const phase = random() * tau;
    for (const face of [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 2, 3]]) {
      for (const j of face) point(v[j], 0xfff0b0, 1, phase);
    }
  }
  group('dust');
}
