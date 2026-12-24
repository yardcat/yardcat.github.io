import * as T from '../pond/vendor/three-r180.js?v=2.0.0';

export const tau = Math.PI * 2;
const paints = new Map();
const spheres = new Map();
let lite = false;

export function setDetail(lowPower) {
  lite = lowPower;
}

// 镀铬件映出机柜两侧灯带，避免在没有环境贴图的设备上变成单色灰。
function reflectStrips(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    vec3 reflected = reflect(-geometryViewDir, normal);
    float bars = smoothstep(0.84, 0.98, abs(reflected.x + reflected.y * 0.23));
    float ceiling = smoothstep(0.77, 0.96, reflected.y);
    outgoingLight += bars * vec3(0.61, 0.69, 0.73) + ceiling * vec3(0.75, 0.62, 0.50);
    #include <opaque_fragment>
  `);
}

export function paint(color, roughness = .38, metalness = .07) {
  const key = [color, roughness, metalness].join('/');
  if (!paints.has(key)) {
    const material = new T.MeshStandardMaterial({ color, roughness, metalness });
    if (metalness > .7) material.onBeforeCompile = reflectStrips;
    paints.set(key, material);
  }
  return paints.get(key);
}

export function light(color) {
  return new T.MeshBasicMaterial({ color });
}

export function group(parent, x = 0, y = 0, z = 0) {
  const part = new T.Group();
  part.position.set(x, y, z);
  parent?.add(part);
  return part;
}

export function mesh(parent, geometry, material, x, y, z) {
  const part = new T.Mesh(geometry, material.isMaterial ? material : paint(material));
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

export function box(parent, material, x, y, z, w, h, d, bevel = 0) {
  const geometry = bevel ? new T.RoundedBoxGeometry(w, h, d, lite ? 1 : 2, bevel) : new T.BoxGeometry(w, h, d);
  return mesh(parent, geometry, material, x, y, z);
}

export function oval(parent, material, x, y, z, rx, ry, rz, sides = 18) {
  if (lite) sides = Math.max(7, Math.round(sides * .54));
  if (!spheres.has(sides)) spheres.set(sides, new T.SphereGeometry(1, sides, Math.max(7, Math.round(sides * .68))));
  const part = mesh(parent, spheres.get(sides), material, x, y, z);
  part.scale.set(rx, ry, rz);
  return part;
}

// 定制玩偶的布片时只拷贝要变形的网格，普通椭球仍共用原来的几何体。
export function sculpt(parent, color, x, y, z, sides, shape, pile = 0) {
  const part = oval(parent, color, x, y, z, 1, 1, 1, sides);
  const geo = new T.BufferGeometry().copy(part.geometry);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const p = shape(pos.getX(i), pos.getY(i), pos.getZ(i));
    pos.setXYZ(i, p[0], p[1], p[2]);
  }
  geo.computeVertexNormals();
  // 经纬网在 UV 的起止处分开了顶点，缝合两边法线，避免脸颊出现一道竖线。
  const stride = part.geometry.parameters.widthSegments + 1;
  const normal = geo.attributes.normal;
  const a = new T.Vector3(), b = new T.Vector3();
  for (let i = stride; i < normal.count - stride; i += stride) {
    const j = i + stride - 1;
    a.fromBufferAttribute(normal, i).add(b.fromBufferAttribute(normal, j)).normalize();
    normal.setXYZ(i, a.x, a.y, a.z);
    normal.setXYZ(j, a.x, a.y, a.z);
  }
  // 两个极点各有一整圈重合顶点，统一法线后，头顶和耳尖不会出现放射状暗纹。
  for (const start of [0, normal.count - stride]) {
    a.set(0, 0, 0);
    for (let j = start; j < start + stride; j++) a.add(b.fromBufferAttribute(normal, j));
    a.normalize();
    for (let j = start; j < start + stride; j++) normal.setXYZ(j, a.x, a.y, a.z);
  }
  part.geometry = geo;
  // 轻量模式省去绒毛三角面，仍要让材质辨认哪些布片需要染色。
  part.userData.pile = lite && pile ? -.25 : pile;
  return part;
}

export function cylinder(parent, material, x, y, z, top, bottom, height, sides = 24) {
  return mesh(parent, new T.CylinderGeometry(top, bottom, height, sides), material, x, y, z);
}

export function ring(parent, material, x, y, z, radius, width) {
  const part = mesh(parent, new T.TorusGeometry(radius, width, 8, 44), material, x, y, z);
  part.rotation.x = Math.PI / 2;
  return part;
}

export function cord(parent, material, path, radius, segments = 16) {
  const curve = new T.CatmullRomCurve3(path.map(p => new T.Vector3(...p)));
  return mesh(parent, new T.TubeGeometry(curve, segments, radius, lite ? 4 : 8, false), material, 0, 0, 0);
}

export function texture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function panel(parent, map, x, y, z, width, height, opacity = 1) {
  const material = new T.MeshBasicMaterial({
    map, transparent: true, opacity, depthWrite: false, side: T.DoubleSide,
  });
  return mesh(parent, new T.PlaneGeometry(width, height), material, x, y, z);
}

// 把头、身体和四肢近似成填充棉团，一次性烘入布料褶缝的遮光。转动时无需再算。
function shadeFabric(geometry, pads) {
  const { position, normal, color } = geometry.attributes;
  const p = new T.Vector3(), n = new T.Vector3(), toward = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i);
    let light = .92 + .13 * n.y + .08 * p.y;
    for (const { center, radiusSq } of pads) {
      toward.subVectors(center, p);
      const facing = n.dot(toward);
      if (facing <= 0) continue;
      const d2 = toward.lengthSq();
      light -= .39 * Math.min(1, radiusSq / d2) * facing / Math.sqrt(d2);
    }
    const value = Math.max(.48, light);
    color.setXYZ(i, color.getX(i) * value, color.getY(i) * value, color.getZ(i) * value);
  }
}

// 只合并不需要相对运动的部件。机柜按材质分组，玩偶把不同布色烘到顶点上。
export function bake(root, fabric) {
  const batches = new Map();
  const pads = [];
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  root.traverse(node => {
    if (!node.isMesh) return;
    const mat = fabric || node.material;
    if (!batches.has(mat)) batches.set(mat, []);
    // 避免 clone 再构造一次默认球面或管线，尤其是脸部的多条短缝线。
    const geo = new T.BufferGeometry().copy(node.geometry);
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, node.matrixWorld));
    const { position } = geo.attributes;
    if (!geo.index) geo.setIndex(Array.from({ length: position.count }, (_, i) => i));
    if (fabric) {
      const colors = new Float32Array(position.count * 3);
      const pile = new Float32Array(position.count).fill(node.userData.pile || 0);
      if (node.userData.pile > 0) {
        geo.computeBoundingBox();
        const size = geo.boundingBox.getSize(new T.Vector3());
        const radius = .45 * Math.cbrt(size.x * size.y * size.z);
        pads.push({ center: geo.boundingBox.getCenter(new T.Vector3()), radiusSq: radius * radius });
      }
      for (let i = 0; i < position.count; i++) node.material.color.toArray(colors, 3 * i);
      geo.setAttribute('color', new T.BufferAttribute(colors, 3));
      geo.setAttribute('pile', new T.BufferAttribute(pile, 1));
    }
    batches.get(mat).push(geo);
  });
  root.clear();
  for (const [mat, geometries] of batches) {
    const part = mesh(root, T.mergeGeometries(geometries), mat, 0, 0, 0);
    if (fabric) shadeFabric(part.geometry, pads);
    part.castShadow = Boolean(fabric);
    part.receiveShadow = !mat.transparent;
    for (const geo of geometries) geo.dispose();
  }
  return root;
}
