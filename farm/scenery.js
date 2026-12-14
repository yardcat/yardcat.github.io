// 按原画小径的弯道标出中心线，让自动漫游沿路走，麦穗和野花留在两侧。
export function pathAt(z) {
  const centers = [0, 0, -.34, -.5, -.4, .26, 1.17, 1.54, 1.4, 1.02,
    .72, .39, .25, .21, .3, .45, .71, .95, 1.23, 1.55];
  const i = Math.min(Math.floor(z), centers.length - 2);
  const t = z - i;
  return centers[i] + (centers[i + 1] - centers[i]) * t * t * (3 - 2 * t);
}

// 以原画像素为控制点，瓦片、挑檐和百叶窗从墙面向前伸出，柏树由两侧向中间隆起。
// 从入口看轮廓与原画重合，侧移时靠近的边缘会比远景移动得更快。
function farmhouse(facet) {
  function project([u, v, relief]) {
    const z = 22 - relief;
    return [(u / 1672 - .5) * z * 2.56, 1.6 + (.5 - v / 941) * z * 1.44, z];
  }
  function panel(a, b, c, d) {
    facet(project(a), project(b), project(c), project(d), 0xffffff);
  }
  panel([730, 396, .76], [841, 391, 1], [841, 456, 1], [730, 456, .76]);
  panel([841, 391, 1], [890, 381, 0], [890, 455, 0], [841, 456, 1]);
  panel([841, 391, 1], [865, 368, .56], [890, 381, 0], [859, 409, .62]);
  panel([764, 363, .68], [778, 363, .7], [778, 382, .7], [764, 382, .68]);
  for (let i = 0; i < 30; i++) {
    const a = i / 30;
    const b = (i + 1) / 30;
    const tile = (t, edge) => [725 + 116 * t + 49 * edge - t * edge * 22,
      398 - 7 * t - 23 * edge, .97 + .24 * t - .69 * edge + (i % 2) * .025];
    panel(tile(a, 0), tile(b, 0), tile(b, 1), tile(a, 1));
    panel(tile(a, 0), tile(b, 0), [725 + 116 * b, 403 - 7 * b, .76 + .24 * b],
      [725 + 116 * a, 403 - 7 * a, .76 + .24 * a]);
  }
  for (const [x, y] of [[756, 411], [786, 410], [816, 408], [757, 441], [817, 439]]) {
    const depth = .76 + (x - 730) * .0022;
    for (const side of [-1, 1]) {
      const a = x + side * 5;
      const b = x + side * 10;
      panel([a, y - 8, depth + .04], [b, y - 8, depth + .13],
        [b, y + 8, depth + .13], [a, y + 8, depth + .04]);
    }
  }
  for (const [x, y, width] of [[882, 230, 21], [929, 250, 20]]) {
    const tree = (i, j) => {
      const t = i / 30;
      const angle = Math.PI * j / 10;
      const radius = width * Math.sin(Math.PI * t ** 1.7) ** .66;
      return [x + Math.cos(angle) * radius, y + (448 - y) * t,
        .72 + Math.sin(angle) * radius * .029 + .05 * Math.sin(i * 11 + j)];
    };
    for (let i = 0; i < 30; i++) {
      for (let j = 0; j < 10; j++) panel(tree(i, j), tree(i + 1, j), tree(i + 1, j + 1), tree(i, j + 1));
    }
  }
}

// 顶点依次存位置、颜色和受风幅度，复位和导出时保持种子不变。
export function buildScenery(scene) {
  let seed = 761 + scene;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  let vertices = new Float32Array(scene === 0 ? 2100000 : 262144);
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
    vertices[used++] = wind * p[1];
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
    const poppy = scene === 0;
    const layers = scene === 1 ? 3 : 1;
    const count = poppy ? 6 : 9;
    const tilt = poppy ? .62 + random() * .37 : .14;
    const offset = random() * tau;
    for (let layer = 0; layer < layers; layer++) {
      for (let i = 0; i < count; i++) {
        const angle = offset + i * tau / count + layer * .39;
        const length = size * (.91 + random() * .2 - layer * .18);
        const width = length * (poppy ? .66 : .29);
        const color = pick(colors);
        function petal(t, s) {
          const dx = Math.cos(angle) * length * t - Math.sin(angle) * width * s;
          const dz = Math.sin(angle) * length * t + Math.cos(angle) * width * s;
          const lift = size * (.45 * t * t + .14 * s * s + layer * .23 * t);
          return [x + dx, y + lift + dz * tilt, z + dz - lift * tilt];
        }
        const a = petal(.34, -.48);
        const b = petal(.34, .48);
        const c = petal(.76, 1);
        const d = petal(.76, -1);
        triangle([x, y, z], a, b, poppy ? 0x761827 : color, wind, .86);
        facet(a, b, c, d, color, wind, .68, 1.08);
        facet(d, c, petal(1, poppy ? .63 : .04), petal(1, poppy ? -.63 : -.04), color, wind, 1.08, 1.2);
      }
    }
    for (let i = 0; i < 15; i++) {
      const angle = i * tau / 15;
      const u = x + Math.cos(angle) * size * .21;
      const v = z + Math.sin(angle) * size * .21;
      triangle([x, y + .02, z], [u, y + size * .22, v], [u + size * .11, y + size * .28, v],
        poppy ? 0x411429 : 0xffbc3b, wind);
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

  function lilyPad(x, z, r) {
    const angle = random() * tau;
    const color = pick([0x6f996d, 0x97ac70, 0x447572, 0x619281]);
    const at = (i, t) => {
      const a = angle + (tau - .31) * i / 26;
      return [x + Math.cos(a) * r * t, .02 + (.025 + Math.sin(a * 6) * .014) * t * t, z + Math.sin(a) * r * t * .84];
    };
    for (let i = 0; i < 26; i++) {
      triangle([x, .025, z], at(i, 1), at(i + 1, 1), color, 0, .96 + .07 * Math.cos(i * 2));
      if (i % 3 === 0) triangle([x, .031, z], at(i, .93), at(i + .15, .83), 0xbec886);
      facet(at(i, 1), at(i + 1, 1), at(i + 1, 1.027), at(i, 1.027), 0xb9c48c);
    }
  }

  // 以一组半径和高度旋出分段轮廓，石头的棱角和路灯的金属收边各自保留。
  function lathe(x, z, profile, sides, rough = 0) {
    const offsets = Array.from({ length: sides }, () => 1 + (random() - .5) * rough);
    const rim = (i, [y, r]) => {
      const a = tau * i / sides;
      const radius = r * offsets[i % sides];
      return [x + Math.cos(a) * radius, y, z + Math.sin(a) * radius];
    };
    for (let i = 0; i < sides; i++) {
      const light = .84 - Math.cos((i + .5) * tau / sides) * .19;
      for (let j = 1; j < profile.length; j++) {
        const a = profile[j - 1];
        const b = profile[j];
        facet(rim(i, a), rim(i + 1, a), rim(i + 1, b), rim(i, b), b[2], 0, light * .86, light * 1.1);
      }
    }
  }

  function lantern(x, z) {
    const iron = 0x30283b;
    const brass = 0xb97844;
    lathe(x, z, [[0, .18], [.09, .18, iron], [.13, .125, brass], [.4, .105, iron],
      [.46, .07, brass], [.52, .046, iron], [2.38, .034, iron], [2.43, .07, brass],
      [2.49, .061, iron], [2.56, .155, iron], [2.59, .151, brass], [2.96, .208, 0xffdd87],
      [2.99, .238, brass], [3.04, .255, iron], [3.19, .073, iron], [3.22, .058, brass],
      [3.28, .044, iron], [3.37, 0, brass]], 8);
    for (let i = 0; i < 8; i++) {
      const a = i * tau / 8;
      const bar = (t, side) => {
        const r = .157 + .055 * t;
        return [x + r * Math.cos(a + side), 2.58 + .4 * t, z + r * Math.sin(a + side)];
      };
      facet(bar(0, -.06), bar(0, .06), bar(1, .06), bar(1, -.06), iron);
    }
  }

  function fir(x, z) {
    const h = 1.9 + random() * 2.6;
    lathe(x, z, [[0, .09], [h, .01, 0x634d52]], 7);
    for (let i = 0; i < 10; i++) {
      const y = h * (.14 + i * .085);
      const r = h * (.27 - .023 * i);
      for (let j = 0; j < 14; j++) {
        const angle = j * tau / 14 + i * .47;
        const length = r * (.73 + random() * .42);
        const branch = (t, side, lift) => [
          x + Math.cos(angle + side) * length * t,
          y + h * (.115 * (1 - t) ** 2 - .035 * t + lift),
          z + Math.sin(angle + side) * length * t,
        ];
        const a = branch(.56, -.39, 0);
        const b = branch(.56, .39, 0);
        const tip = branch(1, 0, -.015);
        triangle(a, b, tip, 0x264868);
        const spine = branch(.64, 0, .032);
        const snow = pick([0xe2ecfc, 0xbcd5ef, 0xfff5ea]);
        for (const edge of [a, b]) {
          triangle(edge, spine, branch(0, 0, .029), snow);
          triangle(edge, spine, branch(.97, 0, 0), snow);
        }
      }
    }
  }

  const count = [4400, 138, 190, 84, 670, 130, 10, 35][scene];
  for (let i = 0; i < count; i++) {
    const z = 1.7 + random() * 17;
    const side = random() < .5 ? -1 : 1;
    const path = scene === 0 ? pathAt(z) : Math.sin(z * .6) * .52;
    const x = path + side * (.98 + random() ** 1.5 * 7);
    if (scene === 0) {
      wheat(x, z, Math.abs(x - path) < 2.7 && z < 15);
      if (random() < .022 && Math.abs(x - path) < 3.5) {
        bloom(stem(x, z, .99 + random() * .22, .15, 0x869029, .122), .115,
          [0xff4924, 0xe5200b, 0xc50804], .122);
      }
    } else if (scene === 1) {
      const size = .14 + random() * .4;
      lilyPad(x, z, size);
      if (random() < .22) bloom([x, .08, z], size * .67, [0xfa95b3, 0xffdbcf, 0xffcbdf], .05);
    } else if (scene === 2) {
      if (Math.abs(x) > 2.6) bloom(stem(x, z, .36, .06, 0x205367, .13), .09, [0xad8afa, 0xffb363], .13);
    } else if (scene === 3) {
      if (Math.abs(x) > 3.5) {
        const r = .13 + random() * .83;
        lathe(x, z, [[0, r], [.15 * r, .93 * r, 0x30404b], [.41 * r, .7 * r, 0x655652],
          [.55 * r, .46 * r, 0x8d8071], [.59 * r, 0, 0xc7b588]], 7, .86);
      }
    } else if (scene === 4 || scene === 5) {
      const color = scene === 4 ? pick([0xf56612, 0xf49e14, 0xb72e0a]) : pick([0xf594b0, 0xffe2da]);
      const r = random() * .088 + .035;
      const angle = random() * tau;
      const leaf = (t, s) => [x + r * (Math.cos(angle) * t - Math.sin(angle) * s),
        .02 + r * (.24 * s * s + .16 * t), z + r * (Math.sin(angle) * t + Math.cos(angle) * s)];
      for (const sign of [-1, 1]) {
        facet(leaf(-1, 0), leaf(-.24, sign * .56), leaf(.4, sign * .39), leaf(1, 0), color, 0, .77, 1.08 + sign * .12);
      }
    } else if (scene === 6) {
      lantern(i % 2 ? -3.5 : 3.5, 3 + Math.floor(i / 2) * 3.7);
    } else if (Math.abs(x) > 4.4) {
      fir(x, z);
    }
  }
  const reliefStart = used / 7;
  if (scene === 0) farmhouse(facet);
  return { vertices: vertices.subarray(0, used), reliefStart };
}
