import { buildLand, fieldEdge, heightAt } from './land.js?v=1.2.0';

// 顶点依次存位置、颜色和受风幅度，复位和导出时保持种子不变。
export function buildScenery() {
  let seed = 761;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  let vertices = new Float32Array(5500000);
  let used = 0;
  const tau = 2 * Math.PI;
  const pick = colors => colors[Math.floor(random() * colors.length)];

  function point(p, color, light, wind) {
    if (used + 7 > vertices.length) {
      const larger = new Float32Array(vertices.length * 2);
      larger.set(vertices);
      vertices = larger;
    }
    vertices[used++] = p[0];
    vertices[used++] = p[1];
    vertices[used++] = p[2];
    vertices[used++] = (color >> 16) * light / 255;
    vertices[used++] = ((color >> 8) & 255) * light / 255;
    vertices[used++] = (color & 255) * light / 255;
    vertices[used++] = wind;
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
    const tilt = .62 + random() * .37;
    const offset = random() * tau;
    for (let i = 0; i < count; i++) {
      const angle = offset + i * tau / count;
      const length = size * (.91 + random() * .2);
      const width = length * .66;
      const color = pick(colors);
      function petal(t, s) {
        const dx = Math.cos(angle) * length * t - Math.sin(angle) * width * s;
        const dz = Math.sin(angle) * length * t + Math.cos(angle) * width * s;
        const lift = size * (.45 * t * t + .14 * s * s);
        return [x + dx, y + lift + dz * tilt, z + dz - lift * tilt];
      }
      const a = petal(.34, -.48);
      const b = petal(.34, .48);
      const c = petal(.76, 1);
      const d = petal(.76, -1);
      triangle([x, y, z], a, b, 0x761827, wind, .86);
      facet(a, b, c, d, color, wind, .68, 1.08);
      facet(d, c, petal(1, .63), petal(1, -.63), color, wind, 1.08, 1.2);
    }
    for (let i = 0; i < 15; i++) {
      const angle = i * tau / 15;
      const u = x + Math.cos(angle) * size * .21;
      const v = z + Math.sin(angle) * size * .21;
      triangle([x, y + .02, z], [u, y + size * .22, v], [u + size * .11, y + size * .28, v],
        0x411429, wind);
    }
  }

  function wheat(x, z, detail) {
    const height = .55 + random() * .37 + .065 * Math.sin(x * 2 + z);
    const bend = .03 + random() * .23;
    const color = pick([0xe6a228, 0xffc04b, 0xffdf82, 0xef9d21, 0xffce4d]);
    const wind = .105 + random() * .045;
    const [u, v] = stem(x, z, height, bend, color, wind);
    const lean = .12 + random() * .15;
    const head = (t, side) => [u + lean * t * (.66 + t * .34) - side * .62,
      v + .235 * t - lean * .72 * t * t + side, z + side * .23];
    const mid = head(.45, .038);
    const tip = head(1, 0);
    triangle([u, v, z], mid, tip, color, wind);
    triangle([u, v, z], head(.47, -.028), tip, color, wind, .89);
    if (!detail) return;
    for (let i = 0; i < 9; i++) {
      const t = i / 11;
      const side = i % 2 === 0 ? 1 : -1;
      const r = side * (.043 - t * .016);
      const grain = head(t + .21, r);
      triangle(head(t, 0), head(t + .095, r * .9), grain, color, wind, side > 0 ? 1.16 : .95);
      triangle(grain, head(t + .15, r * .68), head(t + .45, r * 1.6), 0xffe5a2, wind);
    }
  }

  // 近处逐粒绘制麦穗，远处只保留轮廓。共用网格，每棵麦子的高度和方向由实例决定。
  wheat(0, 0, true);
  group('wheat');
  wheat(0, 0, false);
  group('farWheat');
  bloom(stem(0, 0, 1.14, .15, 0x869029, .122), .115, [0xff4924, 0xe5200b, 0xc50804], .122);
  group('poppy');

  const fields = [];
  const flowers = [];
  for (let i = 0; i < 45000; i++) {
    const a = random() * tau;
    const r = Math.sqrt(random()) * 31;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r + 10;
    const edge = fieldEdge(x, z);
    if (edge < 0) continue;
    const list = random() < (edge < 1.1 ? .048 : .009) ? flowers : fields;
    list.push(x, heightAt(x, z) - .035, z, random());
  }
  return { vertices: vertices.subarray(0, used), groups, fields: new Float32Array(fields), flowers: new Float32Array(flowers) };
}

