// 沿用场景的七分量顶点。农舍把末一项用作材质编号，窗、瓦和木料各有自己的走笔方向。
const lime = 0, stone = 1, beams = 2, posts = 3, clay = 4, leaves = 5, boards = 6;
const sides = [-1, 1];
const pi = Math.PI;

export function buildCottage({ facet, triangle, random, pick, group }, fromHouse, floor) {
  // 共用接点的偏移让檐线和墙角略带手绘起伏，门洞底部与可行走地面不动。
  function local(u, h, v) {
    const t = Math.max(0, Math.min(1, h / 3));
    const { x, z } = fromHouse(u + t * (.063 * Math.sin(h * 1.5) - .015 * v),
      v + t * .038 * Math.sin(u * 1.21 + h * .79));
    const sag = .055 * Math.sin(u * 1.57 + .4) + .058 * Math.cos(v * 1.73 + u * .29);
    return [x, floor + h * .735 + t * sag, z];
  }

  // 在每一面墙上使用相同的二维坐标，深度正方向朝室外。
  function wallSpace(side, end) {
    return end ? (u, y, d) => local(u, y, side * (3 + d))
      : (u, y, d) => local(side * (4 + d), y, u);
  }

  function solid(p, u, y, d, w, h, depth, color, material, skew = 0) {
    const layer = (a, b) => [
      p(u - w / 2 + b, a - skew, d - depth / 2), p(u + w / 2 + b, a + skew, d - depth / 2),
      p(u + w / 2 + b, a + skew, d + depth / 2), p(u - w / 2 + b, a - skew, d + depth / 2),
    ];
    const low = layer(y, 0), high = layer(y + h, skew * .52);
    facet(...high, color, material, 1.03, 1.12);
    facet(...low, color, material, .65, .75);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      facet(low[i], low[j], high[j], high[i], color, material, .83, 1.04);
    }
  }

  const chalk = 0xffeca9;
  const umber = 0x81412a;
  const limestone = [0xffdb8b, 0xe5a764, 0xf9c470, 0xefbd7f, 0xd39457];
  const tiles = [0xea5624, 0xe57a2c, 0xf59137, 0xc84927, 0xe96a27, 0xbd4221];
  const roofHeight = u => 6.22 - .47 * Math.abs(u);

  // 墙面按窗洞分段，拱门另用弧线封边，屋脊与山墙共用坡度。
  function wall(p, end) {
    const half = end ? 4 : 2.82;
    const center = end ? 2.42 : 1.42;
    const rim = end ? .87 : 0;
    function panel(l, r, low, a, b = a) {
      const face = d => [p(l, low, d), p(r, low, d), p(r, b, d), p(l, a, d)];
      const outer = face(0), inner = face(-.18);
      facet(...outer, chalk, lime, 1, 1);
      facet(...inner, chalk, lime, .86, .92);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        facet(outer[i], outer[j], inner[j], inner[i], chalk, lime, .9, .78);
      }
    }
    for (const sign of sides) {
      const cuts = [rim, center - .52, center + .52, half];
      for (let i = 0; i < 3; i++) {
        const a = cuts[i] * sign, b = cuts[i + 1] * sign;
        const top = x => end ? roofHeight(x) + .073 : 4.42;
        panel(a, b, -.06, 1.21);
        if (i !== 1) {
          panel(a, b, 1.21, spring);
          panel(a, b, spring, 2.67);
        }
        panel(a, b, 2.67, 3.32);
        panel(a, b, 3.32, top(a), top(b));
      }
    }
    if (end) {
      // 山墙和拱肩共用一排分割点，避免起伏的墙面出现透光缝。
      for (let i = 0; i < spans; i++) {
        const a = .87 * Math.cos(i * pi / spans), b = .87 * Math.cos((i + 1) * pi / spans);
        panel(a, b, 3.32, roofHeight(a) + .073, roofHeight(b) + .073);
      }
    }
  }

  const spring = 2.47;
  const spans = 14;
  const arch = (p, a, r, d) => p((.87 + r) * Math.cos(a), spring + (.73 + r) * Math.sin(a), d);
  function doorway(p, shade) {
    if (shade) {
      facet(p(-.87, 0, -.09), p(.87, 0, -.09), p(.87, spring, -.09), p(-.87, spring, -.09), 0x331827);
    }
    for (let i = 0; i < spans; i++) {
      const a = i * pi / spans, b = (i + 1) * pi / spans;
      if (shade) {
        triangle(p(0, spring, -.09), arch(p, a, 0, -.09), arch(p, b, 0, -.09), 0x331827);
        continue;
      }
      for (const d of [0, -.18]) {
        const top = t => p(.87 * Math.cos(t), 3.32, d);
        const lowA = arch(p, a, 0, d), lowB = arch(p, b, 0, d);
        if (i === 0 || i === spans - 1) {
          const split = p(i === 0 ? .87 : -.87, 2.67, d);
          triangle(lowA, lowB, split, chalk, lime);
          triangle(i === 0 ? lowB : lowA, top(i === 0 ? b : a), split, chalk, lime);
          triangle(top(a), top(b), split, chalk, lime);
        } else facet(lowA, lowB, top(b), top(a), chalk, lime, 1, 1);
      }
      const key = i === 6 || i === 7;
      const r = key ? .34 : .205 + random() * .062;
      const depth = key ? .18 : .11 + random() * .045;
      const color = key ? 0xffdf92 : pick(limestone);
      facet(arch(p, a, 0, -.2), arch(p, b, 0, -.2), arch(p, b, 0, depth), arch(p, a, 0, depth), umber, beams);
      facet(arch(p, a, 0, depth), arch(p, b, 0, depth), arch(p, b, r, depth), arch(p, a, r, depth), color, stone);
      facet(arch(p, a, r, depth), arch(p, b, r, depth), arch(p, b, r, -.03), arch(p, a, r, -.03), color, stone);
      for (const edge of [a, b]) {
        facet(arch(p, edge, 0, -.04), arch(p, edge, r, -.04), arch(p, edge, r, depth),
          arch(p, edge, 0, depth), 0xb67242, stone);
      }
    }
    if (shade) return;
    for (const sign of sides) {
      solid(p, sign * .915, 0, -.06, .14, spring, .32, umber, posts);
      for (let i = 0; i < 7; i++) {
        const w = .19 + .075 * random();
        solid(p, sign * (.9 + w / 2), i * spring / 7, .035, w, spring / 7, .18 + random() * .03,
          pick(limestone), stone, (random() - .5) * .035);
      }
    }
  }

  // 花叶为有折面的短笔触。沿窗沿错落下垂，保留从屋内望出去的视线。
  function flowerBox(p, x) {
    solid(p, x, .88, .28, 1.26, .22, .26, 0xb94321, clay, .012);
    solid(p, x, 1.06, .28, 1.32, .072, .31, 0xe17432, clay);
    for (let i = 0; i < 37; i++) {
      const u = x + (random() - .5) * 1.28;
      const y = 1.13 + (random() - .5) * .19;
      const d = .37 + random() * .08;
      const dir = (random() - .5) * .29;
      const lift = random() < .36 ? -.18 - .19 * random() : .09 + .09 * random();
      const leaf = (t, s) => p(u + dir * t + s * .062, y + lift * t - .039 * s, d + .109 * t);
      const green = pick([0x496329, 0x1e513b, 0x7f912f, 0xb9aa3d, 0x234741]);
      for (const s of sides) {
        facet(leaf(0, 0), leaf(.44, s), leaf(.77, s * .77), leaf(1, 0), green, leaves, .66, 1.1);
      }
      if (i % 3) continue;
      const cy = y + .06 + random() * .12;
      for (let j = 0; j < 6; j++) {
        const a = j * pi / 3, r = .052 + random() * .051;
        const dab = (t, w) => p(u + r * t * Math.cos(a) - w * Math.sin(a),
          cy + r * t * Math.sin(a) + w * Math.cos(a), d + t * .041 + w * .65);
        facet(dab(0, 0), dab(.7, -.036), dab(1.11, -.014), dab(.94, .039),
          pick([0xd21d19, 0xed4021, 0xff7d2c, 0xff4526]), leaves, .62, 1.27);
      }
    }
  }

  function windowFrame(p, x, flowers) {
    const frame = (u, y, d, w, h, depth, color, material, tilt) =>
      solid(p, x + u, y, d, w, h, depth, color, material, tilt);
    frame(0, 1.12, -.055, 1.28, .11, .28, umber, beams);
    frame(0, 2.61, -.04, 1.29, .15, .33, umber, beams, -.019);
    frame(0, 1.21, -.052, .056, 1.46, .095, 0xffc573, posts);
    frame(0, 2.04, -.05, 1.04, .054, .095, 0xffd688, beams);
    frame(0, 1.01, .038, 1.52, .14, .49, 0xffe099, stone, .013);
    frame(0, 2.74, .01, 1.48, .16, .35, 0xffcf82, stone, -.019);
    for (const sign of sides) {
      frame(.55 * sign, 1.15, -.07, .12, 1.56, .31, umber, posts);
      const u = .872 * sign;
      const tilt = (random() - .5) * .07;
      for (let i = -1; i <= 1; i++) {
        frame(u + i * .149, 1.15 + .03 * random(), .089, .152, 1.51 + .04 * random(), .12,
          pick([0x326675, 0x31646a, 0x418381, 0x296071]), posts, tilt);
      }
      for (const y of [1.36, 2.39]) {
        frame(u, y, .158, .47, .088, .05, 0x29505a, beams, tilt);
        frame(u - sign * .174, y - .022, .18, .1, .12, .044, 0x422e29, stone);
      }
    }
    if (flowers) flowerBox(p, x);
  }

  // 弧瓦由起拱的横截面铺成。下缘稍微探出，明亮的圆脊和瓦底暗边在侧面也有厚度。
  function roof(sign) {
    const slope = (u, v, extra) => local(sign * u, roofHeight(u) + extra, v);
    const extent = 4.46;
    for (let i = 0; i < 9; i++) {
      const a = i * extent / 9, b = (i + 1) * extent / 9;
      for (let j = 0; j < 12; j++) {
        const l = (j - 6) * .57, r = l + .57;
        facet(slope(a, l, 0), slope(a, r, 0), slope(b, r, 0), slope(b, l, 0), 0x864025, beams);
      }
    }
    for (let i = 0; i < 26; i++) {
      const v = (i - 12.5) * .264;
      for (let j = 0; j < 11; j++) {
        const a = j * extent / 11;
        const b = (j + 1) * extent / 11 + .038 + .05 * random();
        const rise = .103 + .049 * random();
        const color = pick(tiles);
        const tile = (t, k, edge = 0) => slope(t, v + .137 * Math.cos(k * pi / 4),
          .035 + rise * Math.sin(k * pi / 4) + .065 * (t - a) - edge);
        for (let k = 0; k < 4; k++) {
          facet(tile(a, k), tile(a, k + 1), tile(b, k + 1), tile(b, k), color, clay, .8, 1.08);
          facet(tile(b, k, .045), tile(b, k + 1, .045), tile(b, k + 1), tile(b, k), color, clay, .58, 1.03);
        }
      }
    }
    for (let i = 0; i <= 12; i++) {
      const v = (i - 6) * .56;
      const end = extent - random() * .08;
      for (const s of sides) {
        facet(slope(0, v + s * .08, -.15), slope(0, v + s * .08, .04),
          slope(end, v + s * .08, .04), slope(end, v + s * .08, -.15), umber, beams);
      }
      facet(slope(0, v - .08, -.15), slope(0, v + .08, -.15),
        slope(end, v + .08, -.15), slope(end, v - .08, -.15), umber, beams);
      facet(slope(end, v - .08, -.15), slope(end, v + .08, -.15),
        slope(end, v + .08, .04), slope(end, v - .08, .04), 0xc7813b, beams);
    }
    solid(local, sign * 4.36, 3.99, 0, .13, .17, 6.88, 0x9a4321, beams);
  }

  for (const side of sides) {
    const front = wallSpace(side, true);
    const flank = wallSpace(side, false);
    wall(front, true);
    wall(flank, false);
    doorway(front, false);
    for (const t of sides) {
      windowFrame(front, t * 2.42, side === -1 || t === 1);
      windowFrame(flank, t * 1.42, t === -1);
      for (let i = 0; i < 8; i++) {
        const w = .14 + .217 * random();
        solid(front, t * (4 - w / 2), i * .515, -.021, w + .056, .47 + .061 * random(),
          .181 + random() * .037, pick(limestone), stone, (random() - .5) * .055);
      }
    }
    solid(front, 0, 4.41, .02, .7, .91, .14, 0x482635, posts);
    solid(front, 0, 4.35, .058, .94, .12, .26, 0xffcb76, stone, .016);
    solid(front, 0, 5.29, .048, .85, .1, .21, umber, beams, -.02);
    for (const t of [-1, 0, 1]) solid(front, t * .235, 4.43, .084, .042, .87, .08, 0xb87539, posts);
    roof(side);
  }

  for (let i = 0; i < 25; i++) {
    solid(local, 0, -.042, -2.88 + i * .24, 7.68, .055, .238, pick([0xbe8150, 0xb96942, 0xcf935a]), boards);
  }
  for (const z of [-2.5, -1.25, 0, 1.25, 2.5]) solid(local, 0, 4.02, z, 7.88, .24, .2, umber, beams);
  for (let j = 0; j < 15; j++) {
    const v = -3.5 + j * .47;
    const cap = (k, z) => local(.21 * Math.cos(k * pi / 6), 6.22 + .23 * Math.sin(k * pi / 6), z);
    const color = pick(tiles);
    for (let k = 0; k < 6; k++) {
      facet(cap(k, v), cap(k + 1, v), cap(k + 1, v + .49), cap(k, v + .49), color, clay, .85, 1.14);
      if (j === 0 || j === 14) {
        const z = j ? v + .49 : v;
        triangle(cap(k, z), cap(k + 1, z), local(0, 6.18, z), 0xc65724, clay);
      }
    }
  }
  solid(local, 2.49, 4.76, -1.24, .71, 2.05, .65, 0xffbd71, stone, .025);
  solid(local, 2.49, 6.68, -1.24, .78, .16, .71, umber, beams);
  solid(local, 2.49, 6.81, -1.24, .91, .18, .85, 0xe46927, clay, -.021);
  group('cottage');

  for (const side of sides) {
    for (const end of [true, false]) {
      const p = wallSpace(side, end);
      for (const t of sides) {
        const x = t * (end ? 2.42 : 1.42);
        facet(p(x - .52, 1.21, -.115), p(x + .52, 1.21, -.115),
          p(x + .52, 2.67, -.115), p(x - .52, 2.67, -.115), 0x30243a);
      }
    }
  }
  group('glass');
  for (const side of sides) doorway(wallSpace(side, true), true);
  group('doorShade');
}
