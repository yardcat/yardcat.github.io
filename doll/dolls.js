import * as T from '../pond/vendor/three-r180.js?v=2.0.0';
import { bake, cord, cylinder, group, mesh, oval as ellipsoid, paint, ring, sculpt, tau, texture } from './model.js?v=1.0.3';
import { FINGERS } from './physics.mjs?v=1.1.0';

const cream = 0xffefd8, milk = 0xfff7e9, cocoa = 0x492531, ink = 0x27151e;
const pink = 0xff939e, orange = 0xf2913f, mint = 0x3eaf98;
const sides = [-1, 1];
const round = x => Math.sqrt(Math.max(0, 1 - x * x));

// 绣线端点、肉垫和眼睛反光都很小，不需要和头部用同样的细分。
function oval(parent, color, x, y, z, rx, ry, rz, sides = 18) {
  const radius = Math.max(rx, ry, rz);
  const limit = radius < .028 ? 7 : radius < .05 ? 9 : radius < .1 ? 12 : radius < .16 ? 14 : 18;
  return ellipsoid(parent, color, x, y, z, rx, ry, rz, Math.min(sides, limit));
}

// 让同款玩偶在重进页面、机柜和收藏柜里具有相同的绒向。
function randomStream(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
}

const thread = texture(512, 256, (ctx, w, h) => {
  const next = randomStream(1718);
  ctx.fillStyle = '#f7f5f1';
  ctx.fillRect(0, 0, w, h);
  for (const tint of ['#80604a26', '#ffffffa8', '#ad877e32']) {
    ctx.strokeStyle = tint;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let i = 0; i < 15000; i++) {
      const x = next() * w, y = next() * h;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 3 * (next() - .5), y + 1 + next() * 3);
    }
    ctx.stroke();
  }
});
const plush = new T.MeshStandardMaterial({ vertexColors: true, roughness: .93, map: thread });
// 通过顶点属性区分玻璃眼珠和面料，保留同一只玩偶一次绘制的开销。
plush.onBeforeCompile = shader => {
  shader.vertexShader = 'attribute float pile; varying float vPile;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', 'vPile = pile;\n#include <begin_vertex>');
  shader.fragmentShader = 'varying float vPile;\n' +
    shader.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = 1.0 - clamp(dot(normal, geometryViewDir), 0.0, 1.0);
      if (vPile < -0.5) {
        vec3 halfLight = normalize(geometryViewDir + normalize(vec3(-.53, .75, .4)));
        float glint = pow(max(0.0, dot(halfLight, normal)), 43.0);
        outgoingLight = diffuseColor.rgb + vec3(glint * .8 + .085 * pow(edge, 3.));
      } else {
        float fuzz = pow(edge, 2.3);
        outgoingLight += fuzz * (.052 + .28 * diffuseColor.rgb);
        outgoingLight = mix(outgoingLight, vec3(1.0) - .29 * exp(-max(outgoingLight - .71, 0.) / .29),
          step(vec3(.71), outgoingLight));
      }
      #include <opaque_fragment>
    `);
};

// 只在有绒的布面上按实际面积采样。根部随曲面的法线，尖端顺重力倒伏。
function finish(root) {
  bake(root, plush);
  const part = root.children[0];
  const geo = part.geometry;
  const { position, normal, color, pile, uv } = geo.attributes;
  const idx = geo.index.array;
  const next = randomStream(idx.length);
  const points = [], normals = [], colors = [], coords = [], lengths = [];
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), cross = new T.Vector3();
  const center = new T.Vector3(), axis = new T.Vector3();
  for (let i = 0; i < idx.length; i += 3) {
    const j = idx[i], k = idx[i + 1], l = idx[i + 2];
    const length = pile.getX(j);
    if (length <= 0) continue;
    a.fromBufferAttribute(position, j);
    b.fromBufferAttribute(position, k).sub(a);
    c.fromBufferAttribute(position, l).sub(a);
    const count = Math.floor(cross.crossVectors(b, c).length() * 196 + next());
    for (let n = 0; n < count; n++) {
      const r = Math.sqrt(next()), u = next() * r, v = r - u;
      center.copy(a).addScaledVector(b, u).addScaledVector(c, v);
      const mix = (attr, channel) => attr.getComponent(j, channel) * (1 - r) +
        attr.getComponent(k, channel) * u + attr.getComponent(l, channel) * v;
      const nx = mix(normal, 0), ny = mix(normal, 1), nz = mix(normal, 2);
      const cr = mix(color, 0), cg = mix(color, 1), cb = mix(color, 2);
      axis.set(next() - .5, next() - .5, next() - .5).cross(cross).normalize().multiplyScalar(.003 + next() * .005);
      const len = length * (.47 + .63 * next());
      for (let corner = -1; corner <= 1; corner++) {
        const offset = corner ? -.002 : len;
        const tint = corner ? .89 : 1.09;
        points.push(center.x + nx * offset + axis.x * corner,
          center.y + ny * offset + axis.y * corner - (corner ? 0 : len * .38),
          center.z + nz * offset + axis.z * corner);
        colors.push(cr * tint, cg * tint, cb * tint);
        normals.push(nx, ny, nz);
        coords.push(uv.getX(j), uv.getY(j));
        lengths.push(length);
      }
    }
  }
  if (points.length) {
    const coat = new T.BufferGeometry();
    coat.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    coat.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    coat.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    coat.setAttribute('uv', new T.Float32BufferAttribute(coords, 2));
    coat.setAttribute('pile', new T.Float32BufferAttribute(lengths, 1));
    coat.setIndex(Array.from({ length: lengths.length }, (_, i) => i));
    part.geometry = T.mergeGeometries([geo, coat]);
    geo.dispose();
    coat.dispose();
  }
  return root;
}

// 头部横截面下宽上窄，纵截面在两颊鼓起。五官与网格共用同一个曲面方程。
function head(root, color, level, w = 1, h = 1, cheeks = .11, power = 2.28) {
  const face = group(root, 0, level, .021);
  face.scale.set(w, h, 1);
  const radius = y => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y), power)), 1 / power);
  const width = y => .53 * (1 - cheeks * y);
  const depth = y => .444 * (1 - .09 * y);
  sculpt(face, color, 0, 0, 0, 32, (x, y, z) => {
    const factor = radius(y) / (round(y) || 1);
    return [x * width(y) * factor, y * .45, z * depth(y) * factor];
  }, .018);
  face.userData.skin = (x, height) => {
    const y = height / .45;
    const u = x / width(y);
    return depth(y) * Math.sqrt(Math.max(.001, radius(y) ** 2 - u * u));
  };
  face.userData.layers = [];
  return face;
}

function surface(face, x, y) {
  const { skin, layers } = face.userData;
  let height = 0;
  for (const layer of layers) height = Math.max(height, layer(x, y));
  return skin(x, y) + height;
}

// 贴布用同心环铺到脸上，收边藏进底布。后加的眼睛和绣线还要考虑贴布厚度。
function patch(face, color, x, y, w, h, rise = .019, turn = 0, taper = 0, bend = null) {
  const cos = Math.cos(turn), sin = Math.sin(turn);
  const large = Math.max(w, h) > .13;
  const rows = bend ? 8 : large ? 5 : 3, segments = bend ? 56 : large ? 32 : 16;
  const centerY = y + (bend?.(0) ?? 0);
  const positions = [x, centerY, face.userData.skin(x, centerY) + rise + .005];
  const coords = [.5, .5], index = [];
  const offset = r => rise * round(r);
  for (let i = 1; i <= rows; i++) {
    const r = Math.sin(i / rows * Math.PI / 2);
    for (let j = 0; j < segments; j++) {
      const a = tau * j / segments;
      const v = r * Math.sin(a), u = r * Math.cos(a) * (1 - taper * v);
      const px = x + w * u * cos - h * v * sin;
      const py = y + h * v * cos + w * u * sin + (bend?.(px - x) ?? 0);
      positions.push(px, py, face.userData.skin(px, py) + (i === rows ? -.006 : offset(r) + .005));
      coords.push(.5 + .42 * u, .5 + .42 * v);
      const start = (i - 1) * segments + 1;
      const curr = start + j, next = start + (j + 1) % segments;
      index.push(i === 1 ? 0 : curr - segments, curr, next);
      if (i > 1) index.push(curr - segments, next, next - segments);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(coords, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  mesh(face, geo, color, 0, 0, 0);
  face.userData.layers.push((px, py) => {
    if (bend) py -= bend(px - x);
    const v = ((py - y) * cos - (px - x) * sin) / h;
    if (Math.abs(v) >= 1) return 0;
    const u = ((px - x) * cos + (py - y) * sin) / (w * (1 - taper * v));
    return offset(Math.hypot(u, v));
  });
}

function stitch(face, path, radius = .012, color = cocoa) {
  const curve = path.map(([x, y]) => [x, y, surface(face, x, y) + .007]);
  cord(face, color, curve, radius, Math.min(12, curve.length * 2));
  for (const p of [curve[0], curve.at(-1)]) oval(face, color, ...p, radius, radius, radius, 8);
}

function button(face, color, x, y, rx, ry, rz) {
  const bead = oval(face, color, x, y, surface(face, x, y) + .004, rx, ry, rz, 18);
  bead.rotation.set(-y * 1.8, x * 1.85, 0, 'YXZ');
  bead.userData.pile = -1;
  return bead;
}

function eyes(face, expression = 'bright', spread = .191, level = .018) {
  for (const s of sides) {
    const x = s * spread;
    if (expression === 'bright') {
      const pupil = button(face, ink, x, level, .048, .056, .036);
      const glint = group(face, x, level, pupil.position.z);
      glint.rotation.copy(pupil.rotation);
      oval(glint, milk, -.015, .019, .033, .013, .014, .006, 9);
      oval(glint, 0xffdbac, .017, -.015, .032, .006, .006, .005, 8);
    } else {
      const happy = expression === 'happy';
      const arc = [];
      for (let i = -4; i <= 4; i++) {
        const t = i / 4;
        arc.push([x + .066 * t, level + (happy ? .042 : -.023) * (1 - t * t)]);
      }
      stitch(face, arc, .016);
    }
    const cheek = s * (spread + .08);
    const blush = oval(face, pink, cheek, level - .091, surface(face, cheek, level - .091), .061, .024, .013, 12);
    blush.rotation.set(.15, cheek * 1.9, .17 * s, 'YXZ');
  }
}

function smile(face, y = -.058) {
  stitch(face, [[-.071, y], [-.045, y - .041], [0, y - .053], [.045, y - .041], [.071, y]], .013);
}

function muzzle(face, color, nose = cocoa) {
  patch(face, color, 0, -.095, .203, .142, .083);
  button(face, nose, 0, -.048, .059, .04, .031);
  stitch(face, [[0, -.056], [0, -.077], [0, -.097]], .009);
  for (const s of sides) stitch(face, [[0, -.097], [s * .031, -.125], [s * .064, -.13], [s * .091, -.112]], .011);
}

function torso(root, color, bib, width = .399, height = .394) {
  const middle = -.613 + height;
  sculpt(root, color, 0, middle, -.025, 20, (x, y, z) =>
    [x * width * (1 - .24 * y), y * height, z * .362 * (1 - .21 * y)], .014);
  if (bib) {
    sculpt(root, bib, 0, -.318, .234, 18, (x, y, z) =>
      [x * width * .71 * (1 - .19 * y), .272 * y, .129 * z - .04 * y * y], .01);
  }
}

function collar(root, color, y, width, height) {
  // 一整圈包住颈部，后颈和左右两侧都要留出布料厚度。
  const band = mesh(root, new T.TorusGeometry(1, .14, 8, 32), color, 0, y, 0);
  band.scale.set(width, .364, height / .14);
  band.rotation.x = Math.PI / 2;
}

function arm(root, s, color, angle = .45, z = .139) {
  const limb = sculpt(root, color, s * .395, -.204, z, 16, (x, y, z) =>
    [.141 * x * (1 - .126 * y), .216 * y, .145 * z + .046 * y * y], .012);
  limb.rotation.set(-.42, s * .18, s * angle);
  return limb;
}

function paw(root, s, color, pad, x = .244) {
  const foot = group(root, x * s, -.444, .222);
  foot.rotation.set(-.193, s * .23, .157 * s);
  sculpt(foot, color, 0, 0, 0, 16, (x, y, z) =>
    [.164 * x * (1 + .13 * z), .166 * y, .218 * z], .012);
  if (pad) {
    oval(foot, pad, 0, -.033, .211, .063, .046, .014, 12);
    for (let j = -1; j <= 1; j++) {
      oval(foot, pad, j * .057, .053 - .013 * j * j, .209 - .01 * j * j, .021, .026, .011, 9);
    }
  }
  return foot;
}

function pointEar(face, s, color, height = .249) {
  const ear = group(face, .352 * s, .326, -.064);
  ear.rotation.z = -s * .42;
  sculpt(ear, color, 0, 0, 0, 20, (x, y, z) =>
    [.176 * x * (1 - .61 * y), height * y, .135 * z - .04 * y], .013);
  sculpt(ear, 0xffa09a, 0, .041, .089, 16, (x, y, z) =>
    [.107 * x * (1 - .52 * y), height * .69 * y, .049 * z - .054 * y - .016 * y * y]);
}

function roundEars(face, outside, inside) {
  for (const s of sides) {
    const ear = group(face, s * .389, .301, -.065);
    ear.rotation.y = -s * .22;
    sculpt(ear, outside, 0, 0, 0, 18, (x, y, z) =>
      [x * .174, y * .181, z * .135 - .048 * Math.max(z, 0) ** 4], .014);
    oval(ear, inside, 0, 0, .078, .112, .115, .028, 14);
  }
}

// 用连续变化的截面做尾巴和象鼻，避免关节处一节一节的球形凸起。
function sweep(root, color, points, radius, flat = 1) {
  const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
  const geo = new T.TubeGeometry(curve, 20, 1, 10, false);
  const pos = geo.attributes.position;
  for (let i = 0; i <= 20; i++) {
    const t = i / 20, center = curve.getPointAt(t), r = radius(t);
    for (let j = 0; j <= 10; j++) {
      const k = i * 11 + j;
      pos.setXYZ(k, center.x + (pos.getX(k) - center.x) * r,
        center.y + (pos.getY(k) - center.y) * r * flat, center.z + (pos.getZ(k) - center.z) * r);
    }
  }
  geo.computeVertexNormals();
  mesh(root, geo, color, 0, 0, 0);
}

function kitten(root) {
  const f = head(root, orange, .187, 1.026, .949, .1, 2.27);
  for (const s of sides) {
    pointEar(f, s, orange);
    patch(f, 0xce612e, s * .123, .329, .03, .084, .012, -s * .24, -.33);
    for (const y of [-.009, -.083]) patch(f, 0xd9642e, s * .436, y, .066, .019, .011, s * .25);
  }
  patch(f, 0xc35728, 0, .318, .036, .113, .011, 0, -.44);
  patch(f, cream, 0, -.167, .382, .187, .054, 0, -.08);
  eyes(f, 'happy', .189, .024);
  for (const s of sides) {
    for (const y of [-.122, -.174]) stitch(f, [[s * .264, y], [s * .324, y + .008], [s * .386, y + .023]], .008);
  }
  const mouth = surface(f, 0, -.127);
  oval(f, cocoa, 0, -.123, mouth, .069, .08, .027, 16);
  oval(f, 0xf77b82, 0, -.155, mouth + .021, .047, .038, .013, 14);
  for (const s of sides) {
    stitch(f, [[0, -.058], [s * .03, -.085], [s * .066, -.095], [s * .11, -.062]], .012);
  }
  button(f, 0xb84940, 0, -.042, .043, .026, .024);
}

function cat(root) {
  torso(root, orange, cream);
  kitten(root);
  for (const s of sides) {
    arm(root, s, orange, .19);
    paw(root, s, cream, pink);
  }
  collar(root, mint, -.141, .382, .061);
  sculpt(root, mint, 0, -.239, .379, 20, (x, y, z) =>
    [x * .215 * (1 + .64 * y), y * .166, .043 * z - .053 * x * x]);
  oval(root, cream, 0, -.269, .423, .048, .035, .009, 12);
  for (const j of [-1.5, -.5, .5, 1.5]) {
    oval(root, cream, j * .041, -.202 - .012 * j * j, .419, .016, .019, .008, 8);
  }
  sweep(root, orange, [[-.14, -.38, -.198], [-.426, -.451, -.211], [-.564, -.326, -.134], [-.551, -.12, -.029]],
    t => .083 + t * .012 - .021 * t ** 5);
  oval(root, cream, -.551, -.112, -.029, .101, .109, .101);
}

export function mascot(parent) {
  const badge = group(parent);
  kitten(badge);
  for (const s of sides) {
    oval(badge, orange, s * .328, -.153, .153, .142, .154, .228);
    oval(badge, cream, s * .35, -.216, .307, .167, .124, .158);
    for (const j of [-1, 1]) {
      cord(badge, 0xe7c6a6, [[s * .35 + .044 * j, -.242, .452], [s * .35 + .046 * j, -.195, .46],
        [s * .35 + .048 * j, -.16, .44]], .006);
    }
  }
  return finish(badge);
}

function rabbit(root) {
  torso(root, milk, cream, .381);
  const f = head(root, milk, .126, .971, 1, .124);
  for (const s of sides) {
    const ear = group(f, s * .217, .519, -.058);
    ear.rotation.z = s === 1 ? -.177 : .393;
    for (const inner of [false, true]) {
      sculpt(ear, inner ? 0xffb1b9 : milk, 0, .016, inner ? .082 : 0, 20, (x, y, z) => {
        const t = y * (inner ? .79 : 1);
        return [x * (inner ? .091 : .147) * (1 + .12 * t) + s * t * t * .043,
          t * .34, (inner ? .041 : .117) * z + (s < 0 ? .179 : .045) * Math.max(0, t) ** 2];
      }, inner ? 0 : .015);
    }
    arm(root, s, milk, -.32, .196);
    paw(root, s, milk, 0xffa4b4, .216);
  }
  eyes(f, 'happy', .18);
  button(f, 0xd76973, 0, -.05, .033, .023, .018);
  smile(f, -.098);
  const bow = group(f, -.295, .325, surface(f, -.295, .325) + .032);
  bow.rotation.set(-.55, -.64, .24, 'YXZ');
  for (const s of sides) {
    sculpt(bow, 0xf27689, s * .079, 0, 0, 14, (x, y, z) =>
      [.089 * x, .084 * y * (1 + s * .55 * x), .051 * z - .015 * x * x]);
  }
  oval(bow, 0xffafab, 0, 0, .029, .049, .044, .043);
  oval(root, milk, 0, -.379, -.38, .155, .149, .154);
}

function bear(root) {
  const chestnut = 0xb8784d;
  torso(root, chestnut, 0xedb575, .428);
  const f = head(root, chestnut, .182, 1, .98, .052);
  roundEars(f, 0xa56039, 0xf1ac81);
  eyes(f, 'bright', .203, .043);
  muzzle(f, 0xffdaa7);
  for (const s of sides) {
    arm(root, s, chestnut, .47);
    paw(root, s, chestnut, 0xffc386);
  }
  const wool = 0xc92d3c;
  collar(root, wool, -.131, .401, .077);
  const end = group(root, .166, -.284, .404);
  end.rotation.z = .335;
  sculpt(end, wool, 0, 0, 0, 16, (x, y, z) => [x * .087, .185 * y, z * .041 + .064 * y * y]);
  for (const y of [-.081, -.112]) oval(end, 0xffc284, 0, y, .056, .077, .013, .018, 12);
  for (let i = -2; i <= 2; i++) oval(end, wool, i * .03, -.175, .059, .018, .042, .017, 10);
  oval(root, 0xde4052, .116, -.151, .432, .118, .084, .077);
}

function panda(root) {
  const black = 0x302b37;
  torso(root, milk, milk, .419);
  oval(root, black, 0, -.139, -.014, .439, .149, .307);
  const f = head(root, milk, .178, 1.04, 1, .087);
  roundEars(f, black, 0x51404c);
  for (const s of sides) {
    patch(f, black, s * .209, .021, .115, .155, .027, s * .52, .16);
    arm(root, s, black, -.412, .184);
    paw(root, s, black, 0x9e6e6d, .23);
  }
  eyes(f, 'bright', .178, .044);
  muzzle(f, cream, ink);
  const twig = group(root, -.26, -.237, .345);
  twig.rotation.z = -.45;
  cord(twig, 0x699e56, [[-.13, -.137, 0], [.015, -.014, .018], [.13, .111, .048]], .019);
  for (const s of sides) oval(twig, s < 0 ? 0x7cb65a : 0xb9d765, .082 + s * .072, .083, .043, .049, .114, .023).rotation.z = -s * .76;
}

function capybara(root) {
  const tan = 0xc28656;
  torso(root, tan, 0xd9a16c, .457, .365);
  const f = head(root, tan, .123, 1.032, 1.033, .069, 2.58);
  for (const s of sides) {
    oval(f, 0x945635, s * .368, .314, -.04, .093, .102, .078);
    oval(f, 0x713f2f, s * .373, .337, .02, .059, .059, .036);
    arm(root, s, tan, -.135, .166);
    paw(root, s, 0x92573c, null, .189);
  }
  eyes(f, 'sleepy', .226, .054);
  patch(f, 0x975840, 0, -.108, .21, .177, .087);
  for (const s of sides) {
    const n = button(f, cocoa, s * .042, -.052, .014, .026, .011);
    n.rotation.z = s * .38;
  }
  stitch(f, [[-.077, -.147], [0, -.159], [.077, -.147]], .011);
  const fruit = group(f, -.029, .564, .042);
  sculpt(fruit, 0xff8b0e, 0, 0, 0, 20, (x, y, z) =>
    [.166 * x, .139 * y - .028 * Math.max(0, y) ** 12, .162 * z]);
  cord(fruit, 0x6d7623, [[0, .101, 0], [.012, .145, 0], [.034, .172, 0]], .011);
  oval(fruit, 0x60ac50, .09, .145, 0, .104, .041, .055).rotation.z = .224;
}

function corgi(root) {
  const tan = 0xe5883f;
  torso(root, tan, milk, .408, .374);
  const f = head(root, tan, .145, 1.015, .991, .145);
  for (const s of sides) {
    pointEar(f, s, tan, .3);
    arm(root, s, tan, -.178);
    paw(root, s, milk, 0xf09c95, .212);
  }
  patch(f, milk, 0, .132, .093, .277, .027, .025, .35);
  patch(f, milk, 0, -.155, .379, .191, .077, 0, -.028);
  eyes(f, 'bright', .209, .037);
  const mouth = surface(f, 0, -.127);
  oval(f, cocoa, 0, -.121, mouth, .12, .095, .03);
  oval(f, 0xf77d86, .019, -.192, mouth + .021, .069, .091, .032).rotation.z = .206;
  cord(f, 0xc85568, [[.007, -.172, mouth + .053], [.011, -.195, mouth + .054], [.02, -.216, mouth + .052]], .005);
  button(f, ink, 0, -.055, .081, .051, .039);
  oval(root, milk, .132, -.332, -.375, .149, .129, .128);
}

function dog(root) {
  torso(root, cream, milk, .407);
  const f = head(root, cream, .175, .955, .94, .071);
  for (const s of sides) {
    const ear = sculpt(f, 0xaf693f, s * .423, .045, .021, 20, (x, y, z) =>
      [x * .147 * (1 - y * .315) + s * .065 * (1 - y * y), y * .368, z * .179 - y * .157], .017);
    ear.rotation.z = s * .175;
    arm(root, s, cream, -.34, .172);
    paw(root, s, milk, 0xea9d85);
  }
  patch(f, 0xe5a362, -.241, .117, .16, .186, .018, -.37);
  eyes(f, 'happy', .206, .018);
  muzzle(f, milk);
  collar(root, 0xe44b4d, -.171, .385, .043);
  oval(root, 0xffbd38, 0, -.269, .389, .084, .086, .056);
  oval(root, 0x974528, 0, -.296, .441, .021, .021, .01, 10);
  sweep(root, 0xaf693f, [[.162, -.429, -.189], [.438, -.371, -.254], [.515, -.106, -.224]], t => .097 * round(t));
}

function elephant(root) {
  const lilac = 0xb394df;
  torso(root, lilac, 0xe1caf4, .416);
  const f = head(root, lilac, .139, .858, 1, .05);
  for (const s of sides) {
    const ear = group(f, s * .508, .044, -.069);
    ear.rotation.y = -s * .39;
    for (const inner of [false, true]) {
      const scale = inner ? .739 : 1;
      sculpt(ear, inner ? 0xf0aad3 : lilac, s * .006, .005, inner ? .078 : 0, 20, (x, y, z) =>
        [.26 * x * scale * (1 + .263 * y) + s * .045 * y, .348 * y * scale,
          (inner ? .055 : .153) * z - (inner ? .016 : .071) * Math.max(0, z) ** 3], inner ? 0 : .013);
    }
    arm(root, s, lilac, .18);
    const foot = paw(root, s, lilac, null);
    for (const i of [-1, 0, 1]) oval(foot, 0xf1d8ff, .062 * i, -.061, .193 - .011 * i * i, .033, .043, .013, 10);
  }
  eyes(f, 'bright', .212, .03);
  sweep(f, lilac, [[0, -.037, .335], [0, -.12, .449], [-.009, -.266, .491],
    [.034, -.36, .503], [.138, -.375, .536], [.208, -.292, .567]], t => .144 - .072 * t + .023 * t ** 9);
  const tip = group(f, .207, -.291, .567);
  tip.rotation.set(-.957, .433, 0, 'YXZ');
  oval(tip, lilac, 0, 0, 0, .095, .095, .038);
  oval(tip, 0x815da5, 0, 0, .033, .052, .047, .012);
  for (const y of [-.147, -.198]) {
    const z = y < -.15 ? .596 : .582;
    cord(f, 0x916bc1, [[-.058, y + .008, z - .02], [-.01, y, z], [.045, y + .008, z - .02]], .006);
  }
}

function dino(root) {
  const jade = 0x65c3a7;
  torso(root, jade, 0xffdfa2, .432);
  const f = head(root, jade, .143, .992, 1.01, .123);
  for (let i = 0; i < 5; i++) {
    const a = .19 + i * .612;
    const spike = sculpt(f, 0xffbe46, 0, Math.cos(a) * .452, -Math.sin(a) * .441, 14, (x, y, z) =>
      [x * .102, y * .161, z * .154 * (1 - .55 * y)]);
    spike.rotation.x = -a;
  }
  eyes(f, 'bright', .256, .102);
  patch(f, 0x67313a, 0, -.13, .209, .144, .046);
  oval(f, 0xf8807a, 0, -.204, .443, .107, .048, .022);
  for (const s of sides) {
    sculpt(f, milk, s * .134, -.118, .473, 12, (x, y, z) =>
      [.037 * x * (1 + .57 * y), .061 * y, .028 * z]);
    arm(root, s, jade, -.474, .175).scale.y = .826;
    const foot = paw(root, s, jade, null);
    for (let j = -1; j <= 1; j++) oval(foot, cream, j * .06, .031, .21 - .019 * j * j, .021, .032, .02, 9);
  }
  oval(f, 0x84d2ad, 0, -.006, .447, .257, .105, .135);
  for (const s of sides) oval(f, 0x318969, s * .08, .022, .572, .021, .014, .01, 10);
  sweep(root, jade, [[.05, -.252, -.169], [.234, -.33, -.365], [.439, -.289, -.417],
    [.567, -.123, -.371]], t => .215 * Math.pow(1 - t, .709));
  for (const [x, y] of [[.226, -.18], [.369, -.191], [.49, -.172]]) {
    oval(root, 0xffc052, x, y, -.399, .061, .075, .044, 12);
  }
}

function duck(root) {
  const lemon = 0xffcd47;
  torso(root, lemon, 0xffe79a, .447, .368);
  const f = head(root, lemon, .138, .99, .973, .135);
  eyes(f, 'bright', .211, .013);
  for (const s of sides) {
    oval(f, lemon, s * .046, .455, -.019, .057, .119, .076).rotation.z = -s * .57;
    const wing = sculpt(root, 0xffbf2f, s * .406, -.249, .009, 16, (x, y, z) =>
      [x * .142 * (1 + z * .37), y * .205 * (1 + z * .24), z * .305], .01);
    wing.rotation.x = .271;
    sculpt(root, orange, s * .213, -.532, .222, 16, (x, y, z) =>
      [.182 * x * (1 + .427 * z), .081 * y, .212 * z], .007).rotation.set(-.298, s * .34, 0);
  }
  oval(f, 0xac4b22, 0, -.108, .467, .162, .017, .141);
  oval(f, 0xeb6a23, 0, -.128, .458, .16, .036, .141);
  sculpt(f, 0xff9022, 0, -.073, .463, 22, (x, y, z) =>
    [.185 * x * (1 + .22 * z), .051 * y + .023 * x * x, .151 * z]);
  oval(root, lemon, 0, -.283, -.379, .143, .096, .167).rotation.x = .609;
}

function octopus(root) {
  const rose = 0xff809e;
  const f = head(root, rose, .028, 1.014, 1.123, -.065, 2.17);
  eyes(f, 'bright', .177, -.039);
  smile(f, -.11);
  for (let i = 0; i < 8; i++) {
    const leg = group(root);
    leg.rotation.y = (i + .5) * tau / 8;
    // 直接弯曲整块布料，避免在急转弯的内侧折叠管壁。
    const up = i % 2 ? .083 : .026;
    sculpt(leg, rose, 0, -.422, .383, 16, (x, y, z) => [
      .159 * x * (1 - .116 * z) + .035 * z, .182 * y * (1 - .16 * z) +
      .127 * z * z + up * Math.max(z, 0) ** 2, .245 * z,
    ], .009);
    oval(leg, 0xffc2c6, .027, -.443 + .65 * up, .572, .068, .055, .029).rotation.x = .51;
    oval(leg, 0xffb6c6, .014, -.555, .48, .051, .048, .025).rotation.x = .9;
  }
  for (const s of sides) patch(f, 0xffc6cd, s * .08, .298, .048, .037);
  patch(f, 0xffb5c1, .177, .251, .024, .021);
}

function penguin(root) {
  const blue = 0x5676ab;
  const f = head(root, blue, -.031, .983, 1.285, .137, 2.34);
  for (const s of sides) {
    const wing = sculpt(root, blue, s * .46, -.147, -.046, 18, (x, y, z) =>
      [.121 * x * (1 + .26 * y), y * .278, .188 * z * (1 + .21 * y)], .014);
    wing.rotation.set(-.216, 0, s * .49);
    oval(root, 0xffab3f, s * .217, -.501, .244, .165, .105, .192).rotation.set(-.33, s * .36, 0);
  }
  patch(f, milk, 0, -.041, .387, .334, .04, 0, .04, x => .045 - .073 * Math.exp(-90 * x * x));
  eyes(f, 'happy', .184, .102);
  sculpt(f, 0xffb237, 0, .025, .48, 18, (x, y, z) =>
    [.105 * x * (1 - .26 * z), y * .052 - .023 * z, .105 * z]);
}

function seal(root) {
  const f = head(root, milk, -.048, 1.019, 1.242, .112, 2.181);
  eyes(f, 'happy', .205, .036);
  muzzle(f, 0xf5dcc4);
  for (const s of sides) {
    const flipper = sculpt(root, cream, s * .455, -.307, .051, 18, (x, y, z) =>
      [.122 * x * (1 + .21 * y), .236 * y, .122 * z], .012);
    flipper.rotation.set(-.41, 0, s * .722);
    oval(root, milk, s * .125, -.432, -.376, .128, .099, .251).rotation.set(.31, -s * .517, 0);
    for (let i = -1; i <= 1; i++) {
      const y = -.153 + i * .028;
      stitch(f, [[s * .168, y], [s * .239, y + .011 * i], [s * .315, y + .022 * i]], .007);
    }
  }
}

const makers = { cat, rabbit, bear, panda, capybara, corgi, dog, elephant, dino, duck, octopus, penguin, seal };
const models = new Map();

// 同一造型的三种面料共用网格，仅为绒布染色。嘴、眼睛、贴布和刺绣保留原色。
function specialFabric(gold) {
  const material = plush.clone();
  material.roughness = gold ? .39 : .57;
  material.customProgramCacheKey = () => gold ? 'doll-gold' : 'doll-aurora';
  material.onBeforeCompile = shader => {
    plush.onBeforeCompile(shader);
    shader.vertexShader = 'varying vec3 vCloth;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', 'vCloth = position;\n#include <begin_vertex>');
    shader.fragmentShader = 'varying vec3 vCloth;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        bool dyed = vPile > .0 || (vPile < -.1 && vPile > -.5);
        if (dyed) {
          float gradient = smoothstep(-.54, .63, vCloth.y + vCloth.x * .24);
          vec3 dye = ${gold
            ? 'mix(vec3(.97,.21,.046),vec3(1.,.855,.24),gradient)'
            : 'mix(vec3(.08,.87,.92),vec3(.57,.185,1.),gradient)'};
          float value = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
          diffuseColor.rgb = dye * (.29 + .72 * sqrt(value)) + .065 * diffuseColor.rgb;
        }`)
      .replace('#include <opaque_fragment>', `
        if (dyed) {
          float sheen = pow(1. - clamp(dot(normal, geometryViewDir), 0., 1.), 1.65);
          outgoingLight += sheen * ${gold ? 'vec3(.55,.32,.075)' : 'vec3(.13,.39,.57)'};
          vec3 weave = 17. * vCloth;
          vec3 cell = fract(weave) - .5 + .24 * sin(floor(weave).yzx * vec3(9.7, 4.3, 7.2));
          float star = 1. - smoothstep(.02, .145, length(cell));
          outgoingLight += star * ${gold ? 'vec3(1.,.84,.36)' : 'vec3(.58,.74,1.)'};
        }
        #include <opaque_fragment>`);
  };
  return material;
}
const fabrics = { normal: plush, rare: specialFabric(false), legendary: specialFabric(true) };
const ornaments = new Map();
const forehead = {
  rabbit: .576, panda: .628, bear: .623, cat: .615, duck: .575, dog: .598, dino: .598,
  capybara: .588, penguin: .547, elephant: .589, seal: .51, octopus: .534, corgi: .591,
};

function ornament(tier) {
  if (!ornaments.has(tier)) {
    const band = group();
    const gold = paint(0xffc33a, .22, .4);
    const gem = paint(tier === 'rare' ? 0x29ddee : 0xee4461, .2);
    if (tier === 'legendary') {
      cylinder(band, gold, 0, .042, 0, .14, .113, .103);
      ring(band, gold, 0, .008, 0, .12, .014);
      for (let j = 0; j < 6; j++) {
        const point = group(band);
        point.rotation.y = j * tau / 6;
        cylinder(point, gold, 0, .126, .108, .009, .078, .115, 5).rotation.x = .35;
        oval(point, gold, 0, .182, .129, .026, .026, .026);
      }
      oval(band, gem, 0, .069, .13, .035, .045, .021);
    } else {
      const crystal = new T.IcosahedronGeometry(.135, 0);
      mesh(band, crystal, gem, 0, .067, .032).scale.set(.8, 1.08, .55);
      ring(band, paint(0xfff3be), 0, .048, .032, .142, .016).rotation.z = .36;
    }
    bake(band);
    ornaments.set(tier, band);
  }
  return ornaments.get(tier).clone();
}

export function makeDoll(id, tier = 'normal') {
  if (!models.has(id)) {
    const root = group();
    makers[id](root);
    models.set(id, finish(root));
  }
  const model = models.get(id).clone();
  if (tier !== 'normal') {
    model.children[0].material = fabrics[tier];
    const badge = ornament(tier);
    const side = ['capybara', 'duck', 'dino'].includes(id);
    badge.position.set(side ? .272 : .065, forehead[id] - (side ? .114 : .038), .126);
    badge.rotation.set(.19, -.12, side ? -.51 : -.14);
    model.add(badge);
  }
  return model;
}

// 同款共用静态网格。只有指垫接触的那一只需要可写副本，阴影也跟着变形。
export function createCompression() {
  let part, rest;
  const claws = FINGERS.map(() => ({ axis: new T.Vector3(), side: new T.Vector3() }));
  const relative = new T.Quaternion(), inverse = new T.Quaternion(), rotation = new T.Euler();
  const up = new T.Vector3(), point = new T.Vector3(), normal = new T.Vector3();
  const offset = new T.Vector3(), bend = new T.Vector3();

  return function press(model, pinch, swing) {
    const next = model?.children[0];
    const changed = part !== next;
    if (changed) {
      if (part) {
        part.geometry.dispose();
        part.geometry = rest;
      }
      part = next;
      rest = part?.geometry;
      if (part) {
        part.geometry = rest.clone();
        for (const key of ['position', 'normal', 'color']) part.geometry.attributes[key].setUsage(T.DynamicDrawUsage);
      }
    }
    if (!part) return;
    // 把吊杆的坐标轴转进玩偶自身空间，爪下歪着的玩偶也会在实际受力处凹下去。
    // 松手后压痕留在原来的布料上回弹，不再跟随爪头移动。
    if (!pinch.released || changed) {
      relative.setFromEuler(rotation.set(swing.pitch, 0, swing.roll));
      relative.premultiply(inverse.copy(model.quaternion).invert());
      up.set(0, 1, 0).applyQuaternion(relative);
      for (let j = 0; j < claws.length; j++) {
        const { x, z } = FINGERS[j];
        claws[j].axis.set(x, 0, z).applyQuaternion(relative);
        claws[j].side.set(z, 0, -x).applyQuaternion(relative);
      }
    }
    const { position, normal: normals, color } = part.geometry.attributes;
    const base = rest.attributes.color;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(rest.attributes.position, i);
      normal.fromBufferAttribute(rest.attributes.normal, i);
      offset.set(0, 0, 0);
      bend.set(0, 0, 0);
      let light = 1;
      for (let j = 0; j < claws.length; j++) {
        const { axis, side } = claws[j];
        const pad = pinch.pads[j];
        const reach = Math.min(1, point.dot(axis) / .475);
        if (reach <= 0 || Math.abs(pad.pressure) < .0001) continue;
        const across = point.dot(side) + pad.lateral;
        const height = point.dot(up) - pad.height - .035;
        const span = height > 0 ? .39 : .475;
        const weight = 1 - (across / .36) ** 2 - (height / span) ** 2;
        if (weight <= 0) continue;
        // 椭圆压痕向里渐弱。被挤开的填充棉向上下和两侧鼓起，脸、配件和绒毛共用位移场。
        const depth = .182 * pad.pressure * reach * reach * (3 - 2 * reach);
        const dent = depth * weight * weight;
        light -= Math.max(0, dent) * 1.72;
        offset.addScaledVector(axis, -dent).addScaledVector(side, dent * across * .7)
          .addScaledVector(up, dent * height * .94);
        // 用压痕斜率修正光照，保留绒毛和缝线各自的法线。
        const slope = -4 * depth * weight * normal.dot(axis);
        bend.addScaledVector(side, slope * across / (.36 ** 2))
          .addScaledVector(up, slope * height / (span * span));
      }
      point.add(offset);
      normal.add(bend).normalize();
      position.setXYZ(i, point.x, point.y, point.z);
      normals.setXYZ(i, normal.x, normal.y, normal.z);
      color.setXYZ(i, base.getX(i) * light, base.getY(i) * light, base.getZ(i) * light);
    }
    position.needsUpdate = normals.needsUpdate = color.needsUpdate = true;
  };
}
