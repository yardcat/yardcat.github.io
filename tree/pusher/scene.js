import * as T from '../../pond/vendor/three-r180.js?v=2.0.0';
import { TABLE } from './machine.mjs?v=1.1.0';
import { laneArt, marquee, surface } from './art.js?v=1.0.0';

const { back, width, lip, height, thickness } = TABLE;
const gold = new T.MeshStandardMaterial({ color: 0xf1b655, roughness: .28, metalness: .28 });
const enamel = new T.MeshStandardMaterial({ color: 0x176159, roughness: .25 });
const dark = new T.MeshStandardMaterial({ color: 0x082d32, roughness: .43 });
const brass = new T.MeshStandardMaterial({ color: 0x965120, roughness: .36, metalness: .22 });
const lamp = new T.MeshBasicMaterial({ color: 0xffefa8 });
const mint = new T.MeshBasicMaterial({ color: 0x80ffe0 });

function texture(canvas) {
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function printed(canvas) {
  return new T.MeshBasicMaterial({ map: texture(canvas) });
}

function mesh(parent, geometry, material, x, y, z) {
  const part = new T.Mesh(geometry, material);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function block(parent, material, x, y, z, w, h, d, radius = 0) {
  const geometry = radius ? new T.RoundedBoxGeometry(w, h, d, 1, radius) : new T.BoxGeometry(w, h, d);
  return mesh(parent, geometry, material, x, y, z);
}

function plaque(parent, material, x, y, z, w, h, angle = 0) {
  const part = mesh(parent, new T.PlaneGeometry(w, h), material, x, y, z);
  part.rotation.x = angle;
  return part;
}

// 柜体和推板不会转动，软件渲染时可以把两盏灯的明暗一次性算到顶点上。
function shadeVertices(geo, material, key, rim) {
  const normals = geo.attributes.normal;
  const normal = new T.Vector3();
  const rgb = new Float32Array(normals.count * 3);
  const { r, g, b } = material.color;
  for (let i = 0; i < normals.count; i++) {
    normal.fromBufferAttribute(normals, i);
    const strength = material.isMeshBasicMaterial ? 1
      : .36 + .58 * Math.max(0, normal.dot(key)) + .26 * Math.max(0, normal.dot(rim));
    rgb[i * 3] = r * strength;
    rgb[i * 3 + 1] = g * strength;
    rgb[i * 3 + 2] = b * strength;
  }
  geo.setAttribute('color', new T.BufferAttribute(rgb, 3));
}

// 金边和灯泡很多，按材质合并固定部件，避免每盏灯都单独提交绘制。
function bake(group, tint, key, rim) {
  const batches = new Map();
  for (const part of group.children) {
    part.updateMatrix();
    const geo = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry;
    geo.applyMatrix4(part.matrix);
    let material = part.material;
    if (tint && !material.map) {
      shadeVertices(geo, material, key, rim);
      material = tint;
    }
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(geo);
  }
  group.clear();
  for (const [material, geometries] of batches) {
    mesh(group, T.mergeGeometries(geometries), material, 0, 0, 0);
  }
}

function cabinet(scene, lite, key, rim) {
  const fixed = new T.Group();
  const pusher = new T.Group();
  const feeder = new T.Group();
  const dot = surface(48, 48, ctx => {
    ctx.beginPath();
    ctx.arc(24, 24, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#fffce2';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#074440';
    ctx.stroke();
  });
  const guide = new T.InstancedMesh(new T.PlaneGeometry(.19, .19),
    new T.MeshBasicMaterial({ map: texture(dot), transparent: true, depthWrite: false }), 14);
  const marker = new T.Matrix4().makeRotationX(-1.05);
  guide.frustumCulled = false;
  scene.add(fixed, pusher, feeder, guide);

  block(fixed, dark, 0, -1.07, -.27, 10.66, .76, 11.98, .32);
  block(fixed, gold, 0, -.93, -.27, 10.68, .12, 11.97, .06);
  block(fixed, enamel, 0, -.72, -.27, 10.63, .33, 11.92, .16);
  block(fixed, dark, 0, -.34, (lip + back) / 2, width, .68, lip - back, .04);
  block(fixed, gold, 0, -.1, lip, width, .2, .055, .02);
  block(fixed, lamp, 0, -.055, lip + .03, width, .045, .03);
  // 收集槽比下层台面低一阶，给筹码翻转、坠入灯槽留出空间。
  block(fixed, dark, 0, -.77, 3.71, width, .45, 1.65);
  block(fixed, brass, 0, -.49, 5.04, width + .3, .42, 1.25, .13);
  block(fixed, gold, 0, -.28, 5, width + .3, .085, 1.18, .04);
  const laneMaps = [printed(laneArt(false)), printed(laneArt(true))];
  const lanes = [];
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * width / 3;
    const label = plaque(scene, laneMaps[0], x, -.066, 5.03, 2.93, .86, -1.26);
    const light = block(scene, mint, x, -.34, 4.29, 2.94, .21, .09, .04);
    lanes.push({ label, light });
  }
  for (const side of [-1, 1]) {
    block(fixed, gold, side * width / 6, -.425, 3.89, .058, .38, .97, .025);
    const x = side * 4.97;
    block(fixed, brass, x, -.15, -.28, .8, 1.35, 11.98, .22);
    block(fixed, enamel, x, .38, -.28, .77, .56, 11.96, .22);
    block(fixed, gold, x, .64, -.3, .6, .086, 11.61, .04);
    block(fixed, dark, x, .685, -.3, .436, .048, 11.43, .02);
    block(fixed, mint, x - side * .34, .46, -.38, .045, .082, 11.48);
    for (let i = 0; i < 16; i++) {
      const z = 5.05 - .65 * i;
      mesh(fixed, new T.CylinderGeometry(.143, .16, .045, 16), gold, x, .713, z);
      mesh(fixed, new T.SphereGeometry(.103, 12, 8), lamp, x, .74, z);
    }
    block(fixed, enamel, x, 1.72, -5.64, .82, 3.04, 1.24, .23);
    block(fixed, gold, x, 3.15, -5.64, .85, .22, 1.24, .11);
    block(fixed, gold, x, 1.91, -5.04, .36, 1.96, .1, .05);
    block(fixed, lamp, x, 1.91, -4.98, .185, 1.81, .06, .03);
  }

  block(fixed, enamel, 0, 1.46, -5.93, 9.52, 3.47, .76, .16);
  block(fixed, gold, 0, 3.17, -5.93, 9.54, .16, .76, .07);
  plaque(fixed, printed(marquee()), 0, 1.93, back + .01, width, 2.4);
  block(fixed, gold, 0, 1.315, back + .09, width, .16, .17, .08);
  block(fixed, dark, 0, 1.04, back + .05, width, .21, .08);
  for (let i = -8; i <= 8; i++) {
    block(fixed, gold, .5 * i, 1.04, back + .1, .04, i % 2 ? .085 : .16, .025);
  }

  const tray = block(scene, enamel, 0, height / 2, 0, width, height, 1);
  block(pusher, brass, 0, .3, 0, width, .58, .1, .035);
  block(pusher, gold, 0, .557, .012, width, .123, .13, .04);
  block(pusher, dark, 0, .282, .062, width - .16, .28, .073, .03);
  block(pusher, mint, 0, .29, .103, width - .34, .066, .025);
  for (let i = -4; i <= 4; i++) {
    block(pusher, gold, i, .623, -.15, .43, .01, .07);
  }

  block(feeder, gold, 0, 1.52, -5.43, 1.18, .55, .24, .1);
  block(feeder, dark, 0, 1.54, -5.305, 1.03, .38, .07, .035);
  block(feeder, lamp, 0, 1.54, -5.26, .76, .112, .045, .02);
  for (const side of [-1, 1]) {
    block(feeder, gold, side * .16, 1.2, -5.13, .414, .07, .097).rotation.y = side * .63;
  }
  const tint = lite && new T.MeshBasicMaterial({ vertexColors: true });
  for (const group of [fixed, pusher, feeder]) bake(group, tint, key, rim);
  return state => {
    tray.scale.z = state.edge - back;
    tray.position.z = (state.edge + back) / 2;
    pusher.position.z = state.edge;
    feeder.position.x = guide.position.x = state.aim;
    guide.visible = !!state.stock;
    for (let i = 0; i < guide.count; i++) {
      const z = -4.44 + i * .54;
      guide.setMatrixAt(i, marker.setPosition(0, (z < state.edge ? height : 0) + .27, z));
    }
    guide.instanceMatrix.needsUpdate = true;
    lanes.forEach(({ label, light }, i) => {
      const active = state.bonus === i;
      label.material = laneMaps[+active];
      light.material = active ? lamp : enamel;
    });
  };
}

function pile(scene, art, capacity, lite) {
  const transform = new T.Object3D();
  // 台上和待投筹码的总数只会减少，按开局总数预留实例，后续只更新变换矩阵。
  function instances(geo, mat) {
    const pile = new T.InstancedMesh(geo, mat, capacity);
    pile.instanceMatrix.setUsage(T.DynamicDrawUsage);
    pile.frustumCulled = false;
    scene.add(pile);
    return pile;
  }
  const faces = {};
  const cylinder = new T.CylinderGeometry(.495, .495, thickness, lite ? 20 : 32);
  function finish(canvas) {
    const map = texture(canvas);
    return lite ? new T.MeshBasicMaterial({ map }) : new T.MeshStandardMaterial({ map, roughness: .36 });
  }
  for (const [value, { face, band }] of Object.entries(art)) {
    const top = finish(face);
    faces[value] = instances(cylinder, [finish(band), top, top]);
  }
  const shade = surface(64, 64, ctx => {
    const g = ctx.createRadialGradient(32, 32, 15, 32, 32, 32);
    g.addColorStop(0, '#011218dc');
    g.addColorStop(.55, '#01121888');
    g.addColorStop(1, '#01121800');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
  const shadows = instances(new T.PlaneGeometry(1.34, 1.34),
    new T.MeshBasicMaterial({ map: texture(shade), transparent: true, depthWrite: false }));
  const batches = [...Object.values(faces), shadows];
  return state => {
    for (const batch of batches) batch.count = 0;
    for (const c of state.chips) {
      const batch = faces[c.value];
      transform.position.set(c.x, c.y + thickness / 2, c.z);
      transform.rotation.set(c.tilt, c.spin, 0);
      transform.updateMatrix();
      batch.setMatrixAt(batch.count++, transform.matrix);
      if (c.tier === 'prize') continue;
      transform.position.set(c.x + .028, (c.z < state.edge ? height : 0) + .009, c.z + .038);
      transform.rotation.set(-Math.PI / 2, 0, 0);
      transform.updateMatrix();
      shadows.setMatrixAt(shadows.count++, transform.matrix);
    }
    for (const batch of batches) batch.instanceMatrix.needsUpdate = true;
  };
}

export function createView(canvas, art, capacity) {
  // 筹码纹理已带高光。软件光栅化时沿用立体几何，省掉逐像素光照和多重采样。
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, powerPreference: 'low-power' });
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const lite = info && /SwiftShader|llvmpipe|Basic Render Driver/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(33, 1, .2, 65);
  const key = new T.DirectionalLight(0xfff2d8, 1.93);
  key.position.set(-5, 9, 4);
  const rim = new T.DirectionalLight(0xa8efff, .97);
  rim.position.set(4, 6, -7);
  scene.add(key, rim, new T.HemisphereLight(0xfff8ee, 0xffcd91, 1.52));
  const move = cabinet(scene, lite, key.position.clone().normalize(), rim.position.clone().normalize());
  const place = pile(scene, art, capacity, lite);
  const ray = new T.Raycaster();
  const table = new T.Plane(new T.Vector3(0, 1, 0), -.25);
  const point = new T.Vector3();
  let w, h, lastAngle;

  function frame(angle) {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (width === w && height === h && lastAngle === angle) return;
    if (width !== w || height !== h) {
      w = width;
      h = height;
      const ratio = Math.min(Math.max(devicePixelRatio, lite ? 1.2 : 1.5), 2.3,
        Math.sqrt((lite ? 510000 : 1650000) / (w * h)));
      renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
    }
    lastAngle = angle;
    camera.position.set(0, 24 * Math.sin(angle), 24 * Math.cos(angle));
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    // 取背板、前沿和灯柱的投影边界取景，切换俯视和横竖屏时都能完整看到收集槽。
    let half = 0, high = -Infinity, low = Infinity;
    for (const [y, z] of [[3.28, -6.35], [.86, 5.72], [-1.46, 5.72], [-1.46, -6.35]]) {
      point.set(5.43, y, z).applyMatrix4(camera.matrixWorldInverse);
      half = Math.max(half, -point.x / point.z);
      high = Math.max(high, -point.y / point.z);
      low = Math.min(low, -point.y / point.z);
    }
    const span = Math.max(high - low, 2 * half * h / w) * 1.025;
    camera.fov = Math.atan(span / 2) * 360 / Math.PI;
    camera.setViewOffset(w, h, 0, -(high + low) * h / (span * 2), w, h);
  }

  function render(state, angle) {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    frame(angle);
    move(state);
    place(state);
    renderer.render(scene, camera);
  }

  function aimAt(x, y) {
    ray.setFromCamera({ x: x * 2 - 1, y: 1 - y * 2 }, camera);
    return ray.ray.intersectPlane(table, point)?.x ?? 0;
  }

  function payout(x) {
    point.set(x, 0, lip + .8).project(camera);
    return [(1 + point.x) / 2, (1 - point.y) / 2];
  }

  return { render, aimAt, payout };
}
