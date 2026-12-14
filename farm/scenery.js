import { buildLand, fieldEdge, heightAt } from './land.js?v=1.4.0';
import { buildCottage } from './cottage.js?v=1.1.0';

// 农舍正面复用颜色分量存原画坐标，其他物体仍使用 RGB。
export function buildScenery() {
  let seed = 761;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  let vertices = new Float32Array(6800000);
  let used = 0;
  const tau = 2 * Math.PI;
  const pick = colors => colors[Math.floor(random() * colors.length)];

  function vertex(p, r, g, b, detail) {
    if (used + 7 > vertices.length) {
      const larger = new Float32Array(vertices.length * 2);
      larger.set(vertices);
      vertices = larger;
    }
    vertices[used++] = p[0];
    vertices[used++] = p[1];
    vertices[used++] = p[2];
    vertices[used++] = r;
    vertices[used++] = g;
    vertices[used++] = b;
    vertices[used++] = detail;
  }

  function point(p, color, light, wind) {
    vertex(p, (color >> 16) * light / 255, ((color >> 8) & 255) * light / 255, (color & 255) * light / 255, wind);
  }

  function triangle(a, b, c, color, wind = 0, light = 1) {
    point(a, color, .74 * light, wind);
    point(b, color, light, wind);
    point(c, color, 1.1 * light, wind);
  }

  function facet(a, b, c, d, color, wind = 0, lo = .84, hi = 1.05) {
    point(a, color, lo, wind);
    point(b, color, lo, wind);
    point(c, color, hi, wind);
    point(a, color, lo, wind);
    point(c, color, hi, wind);
    point(d, color, hi, wind);
  }

  const groups = {};
  let start = 0;
  function group(name) {
    groups[name] = { start, count: used / 7 - start };
    start = used / 7;
  }
  buildLand({ point, facet, triangle, group, pick, random });
  buildCottage({ vertex, facet, triangle, group });
  // 让农舍和山坡的细节调整不影响麦田和花簇的布局。
  seed = 761;

  function stem(x, z, height, lean, color, wind) {
    const tip = [x + lean, height, z];
    const edge = (t, side) => [x + lean * t * t + side * (.011 - .006 * t), height * t, z];
    facet(edge(0, -1), edge(0, 1), edge(.6, 1), edge(.6, -1), color, wind, .48, .82);
    facet(edge(.6, -1), edge(.6, 1), edge(1, 1), edge(1, -1), color, wind, .82, 1.06);
    const side = random() < .5 ? -1 : 1;
    const leaf = [x + side * .15, height * .63, z + .06];
    const end = [x + side * .33, height * .74, z + .11];
    triangle(edge(.29, 0), leaf, end, color, wind, .86);
    triangle(edge(.29, 0), [leaf[0], leaf[1] + .055, leaf[2]], end, color, wind, 1.12);
    return tip;
  }

  function bloom([x, y, z], size, colors, wind) {
    const count = 6;
    const tilt = .95;
    for (let i = 0; i < count; i++) {
      const angle = .25 + i * tau / count;
      const length = size * (.89 + random() * .19);
      const color = pick(colors);
      function petal(t, s) {
        const r = t * length * (1 - .17 * s * s + .028 * Math.cos(s * 9 + i));
        const w = Math.sin(t * 1.86) * length * s * .69;
        const dx = Math.cos(angle) * r - Math.sin(angle) * w;
        const dz = Math.sin(angle) * r + Math.cos(angle) * w;
        const lift = size * t * (.41 * t + .19 * s * s + .074 * Math.sin(s * 8 + i));
        return [x + dx, y + lift + dz * tilt, z + dz - lift * tilt];
      }
      for (let j = 0; j < 7; j++) {
        const a = 2 * j / 7 - 1, b = 2 * (j + 1) / 7 - 1;
        triangle([x, y, z], petal(.26, a), petal(.26, b), 0x59182a, wind);
        facet(petal(.26, a), petal(.26, b), petal(.68, b), petal(.68, a), color, wind, .61, 1.06);
        facet(petal(.68, a), petal(.68, b), petal(1, b), petal(1, a), color, wind, 1.06, 1.18);
      }
    }
    for (let i = 0; i < 14; i++) {
      const a = i * tau / 14;
      const u = x + Math.cos(a) * size * .24;
      const v = z + Math.sin(a) * size * .24;
      triangle([x, y, z], [u, y + size * .16, v - size * .16],
        [u + size * .08, y + size * .22, v - size * .22], i % 3 ? 0x35132c : 0xffb12b, wind);
    }
  }

  // 每丛麦子的叶片从茎上长出，弧线两侧分别保留背光的赭色和迎光的浅金色。
  function blade(start, length, height, depth, width, color, wind, steps) {
    function line(t, side) {
      const w = width * Math.sin(.23 + t * 2.91);
      return [start[0] + length * t * t + w * side,
        start[1] + height * (1.85 * t - .85 * t * t) - w * side * t,
        start[2] + depth * t + w * (side === 0 ? -.47 : .38)];
    }
    for (let i = 0; i < steps; i++) {
      const a = i / steps, b = (i + 1) / steps;
      facet(line(a, -1), line(a, 0), line(b, 0), line(b, -1), color, wind, .76 + .46 * a, .76 + .46 * b);
      facet(line(a, 0), line(a, 1), line(b, 1), line(b, 0), color, wind, .49 + .5 * a, .49 + .5 * b);
    }
  }

  function wheat(detail) {
    const wind = .076;
    const stalk = (t, side) => [.34 * t * t + side * .012, .86 * t - side * .012 * t, 0];
    const steps = detail ? 7 : 3;
    for (let i = 0; i < steps; i++) {
      const a = i / steps, b = (i + 1) / steps;
      facet(stalk(a, -1), stalk(a, 1), stalk(b, 1), stalk(b, -1), 0xffc14d, wind, .54 + .6 * a, .54 + .6 * b);
    }
    blade(stalk(.18, 0), .54, .58, .14, .056, 0xffbf36, wind, steps);
    blade(stalk(.35, 0), .28, .59, -.13, .047, 0xffda62, wind, steps);
    if (detail) blade(stalk(.1, 0), -.17, .49, -.17, .053, 0xe58419, wind, 3);
    const head = (t, s) => [.34 + .29 * t - .44 * s, .86 + .235 * t - .14 * t * t + s, s * .48];
    const tip = head(1.06, 0);
    for (const side of [-1, 1]) {
      const r = .02 * side;
      facet(head(0, 0), head(.42, r), head(.92, r * .62), tip, 0xffcf53, wind, .87, 1.09);
      if (!detail) continue;
      for (let i = 0; i < 8; i++) {
        const t = i * .107 + (side === 1 ? .045 : 0);
        const spread = side * (.031 - .011 * t);
        const grain = head(t + .18, spread);
        facet(head(t, 0), head(t + .085, spread * .89), grain, head(t + .14, 0),
          side > 0 ? 0xffeb8e : 0xffbc47, wind, .78, 1.17);
        triangle(grain, head(t + .12, spread * .8), head(t + .42, spread * 1.64), 0xffec9a, wind);
      }
    }
  }

  wheat(true);
  group('wheat');
  wheat(false);
  group('farWheat');
  bloom(stem(0, 0, 1.01, .12, 0x869029, .06), .082, [0xff4924, 0xe5200b, 0xc50804], .06);
  group('poppy');

  // 小径边缘的短叶填补麦秆根部，避免从低角度看见一排裸杆。
  for (let i = 0; i < 5; i++) {
    const a = i * tau / 5;
    blade([0, 0, 0], Math.cos(a) * .23, .21 + random() * .27, Math.sin(a) * .18,
      .042, pick([0xb75e16, 0xc57218, 0xef9e24, 0xb9992a]), .032, 3);
  }
  group('tufts');
  const tufts = [];
  const fields = [];
  const flowers = [];
  for (const [x, z, rotation] of [[-2.02, -8, .58], [-1.78, -7.7, .4], [1.73, -8.28, .35]]) {
    flowers.push(x, heightAt(x, z), z, rotation);
  }
  for (let i = 0; i < 54000; i++) {
    const a = random() * tau;
    const r = Math.sqrt(random()) * 31;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r + 10;
    const edge = fieldEdge(x, z);
    if (edge < 0) continue;
    if (edge < .37) tufts.push(x, heightAt(x, z) - .024, z, random());
    const list = random() < (edge < 1.1 ? .003 : .0012) ? flowers : fields;
    list.push(x, heightAt(x, z) - .035, z, random());
  }
  return {
    vertices: vertices.subarray(0, used), groups,
    fields: new Float32Array(fields), flowers: new Float32Array(flowers), tufts: new Float32Array(tufts),
  };
}

