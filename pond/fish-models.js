import * as T from './vendor/three-r180.js?v=2.0.0';

export const tau = Math.PI * 2;
export const vec = (x, y, z) => new T.Vector3(x, y, z);
export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const ease = t => (t = clamp(t), t * t * (3 - 2 * t));
export function seed(n) {
  return () => (n = Math.imul(n, 1664525) + 1013904223 >>> 0) / 4294967296;
}

export function group(parent, x = 0, y = 0, z = 0) {
  const part = new T.Group();
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

export function mesh(parent, geometry, color, x = 0, y = 0, z = 0) {
  const material = color?.isMaterial ? color : new T.MeshStandardMaterial({ color, roughness: .79 });
  const part = new T.Mesh(geometry, material);
  part.castShadow = part.receiveShadow = !material.transparent;
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

export function box(parent, color, x, y, z, w, h, d, round = 0) {
  return mesh(parent, round ? new T.RoundedBoxGeometry(w, h, d, 1, round) : new T.BoxGeometry(w, h, d), color, x, y, z);
}

export function oval(parent, color, x, y, z, w, h, d, segments = 12) {
  const part = mesh(parent, new T.SphereGeometry(1, segments, Math.max(6, Math.floor(segments * .65))), color, x, y, z);
  part.scale.set(w, h, d);
  return part;
}

export function pot(parent, color, x, y, z, top, base, height, sides = 16) {
  return mesh(parent, new T.CylinderGeometry(top, base, height, sides), color, x, y, z);
}

export function ring(parent, color, x, y, z, r, thickness, sides = 28) {
  const part = mesh(parent, new T.TorusGeometry(r, thickness, 6, sides), color, x, y, z);
  part.rotation.x = Math.PI / 2;
  return part;
}

export function vessel(parent, color, x, y, z, profile) {
  return mesh(parent, new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), 32), color, x, y, z);
}

export function tube(parent, color, points, r, segments = 14) {
  const path = new T.CatmullRomCurve3(points.map(p => vec(...p)));
  return mesh(parent, new T.TubeGeometry(path, segments, r, 6, false), color);
}

const up = vec(0, 1, 0);
const direction = vec();
export function between(part, a, b) {
  direction.subVectors(b, a);
  part.position.lerpVectors(a, b, .5);
  part.scale.y = direction.length();
  part.quaternion.setFromUnitVectors(up, direction.normalize());
  return part;
}

export function pole(parent, color, a, b, r, tip = r, sides = 9) {
  return between(pot(parent, color, 0, 0, 0, tip, r, 1, sides), vec(...a), vec(...b));
}

// 以能独立运动的关节为界，把静态部件烘成带顶点色的一个网格，保留局部坐标轴。
export function bake(root, shadow = true) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const pieces = [];
  root.traverse(node => {
    if (!node.isMesh) return;
    const g = node.geometry;
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, node.matrixWorld));
    const pos = g.attributes.position;
    if (!g.attributes.color) {
      const colors = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) node.material.color.toArray(colors, i * 3);
      g.setAttribute('color', new T.BufferAttribute(colors, 3));
    }
    g.deleteAttribute('uv');
    // 只为没有索引的多面体补索引，圆柱、鱼身等保留共用顶点。
    if (!g.index) g.setIndex(Array.from({ length: pos.count }, (_, i) => i));
    pieces.push(g);
    node.material.dispose();
  });
  root.clear();
  const body = mesh(root, T.mergeGeometries(pieces), new T.MeshStandardMaterial({
    vertexColors: true, roughness: .78, side: T.DoubleSide,
  }));
  body.castShadow = body.receiveShadow = shadow;
  for (const g of pieces) g.dispose();
  return body;
}

export function clearModel(root) {
  root.traverse(node => {
    node.geometry?.dispose();
    node.material?.dispose();
    node.shadow?.dispose();
  });
  root.clear();
}

// 横截面随鱼种调整，顶点色沿侧线从背脊过渡到腹部。鱼头朝 -X，Z 指向观察者。
export function modelFish(parent, fish, cooked = -1) {
  const { id, height, color } = fish;
  const root = group(parent);
  const body = group(root);
  const h = height / 108;
  const depth = .073 + height * .0011;
  const gold = [0xffd599, 0xc85b24, 0xe5a446][cooked];
  const back = new T.Color(gold ?? color);
  const belly = new T.Color(cooked < 0 ? 0xfff6d9 : 0xffd58a);
  const fin = new T.Color(gold ?? ([5, 12, 14].includes(id) ? 0xe88f44 : color)).multiplyScalar(.76);
  const points = [], indices = [], colors = [];
  const steps = 40, sides = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = .045 + Math.pow(Math.sin(t * Math.PI), .68) * (1.41 - t) + .15 * t;
    for (let j = 0; j < sides; j++) {
      const a = tau * j / sides;
      const v = Math.cos(a);
      points.push(-.5 + .81 * t, v * h * r + .022 * (t - .5), Math.sin(a) * depth * r);
      const pigment = back.clone().lerp(belly, ease((.32 - v) * .94) * .89);
      if (i > 10 && i < 36) {
        if (cooked >= 0 && i % 7 === Math.floor(v * 2 + 3)) pigment.multiplyScalar(.47);
        if (cooked < 0 && [3, 6, 7, 13].includes(id) && Math.sin(i * 1.4 + Math.floor(v * 5)) * Math.cos(v * 16) > .64) pigment.multiplyScalar(.29);
        if (cooked < 0 && [2, 5, 9, 12].includes(id) && Math.sin(t * 39 + v * 2) > .42) pigment.multiplyScalar(.55);
        if (cooked < 0 && Math.abs(v) < .08) pigment.lerp(new T.Color(id === 6 ? 0xf54e77 : 0xffda7c), .7);
        if ((i + j) % 2) pigment.multiplyScalar(1.13);
      }
      colors.push(...pigment.toArray());
      if (i) {
        const k = i * sides + j, next = i * sides + (j + 1) % sides;
        indices.push(k - sides, next - sides, k, next - sides, next, k);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  mesh(body, g, 0xffffff);
  oval(body, 0xf4a16d, -.488, -.012, 0, .026, .016, .031);
  if (id === 15) pole(body, color, [-.46, .006, 0], [-.79, .022, 0], .024, .002);
  for (const s of [-1, 1]) {
    const eyeZ = depth * .82 * s;
    oval(body, 0xffce69, -.367, .028, eyeZ, .041, .041, .017);
    oval(body, 0x182930, -.37, .029, eyeZ * 1.08, .03, .03, .018);
    oval(body, 0xffffff, -.381, .042, eyeZ * 1.27, .009, .009, .007);
    oval(body, fin, -.14, -h * .46, depth * s, .11, .04, .016).rotation.z = -.45;
    tube(body, fin, [[-.3, .51*h, .084*s], [-.273, 0, .099*s], [-.31, -.53*h, .082*s]], .006, 7);
    if (id === 2) tube(body, 0x744c21, [[-.49, -.018, .014*s], [-.53, -.1, .083*s], [-.44, -.17, .12*s]], .006);
  }
  oval(body, fin, -.037, h * .93, 0, .172, id === 15 ? .181 : .076, .018).rotation.z = -.3;
  oval(body, fin, .068, -h * .84, 0, .072, .048, .012).rotation.z = -.55;
  bake(body).material.roughness = .39;
  const tail = group(root, .27, .01, 0);
  for (const s of [-1, 1]) {
    oval(tail, fin, .103, .067*s, 0, .167, .049, .016).rotation.z = .61*s;
    oval(tail, back, .071, .026*s, 0, .105, .033, .018).rotation.z = .34*s;
  }
  bake(tail);
  return { root, tail };
}
