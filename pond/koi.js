import * as T from './vendor/three-r180.js?v=2.0.0';
import { KOI } from './rules.mjs?v=2.0.0';
import { clamp } from './shoal.js?v=2.0.0';

// 所有鱼共用一份网格。局部坐标原点在鱼腹，鼻尖朝 +x，尾鳍末端在 -x。
const vertex = `
  attribute vec3 detail;
  uniform vec3 motion;

  varying mediump vec3 norm;
  varying mediump vec3 mark;
  varying mediump vec2 screen;

  void main() {
    float s = clamp(.40-position.x, 0., 1.);
    float phase = motion.y - 5.2*s;
    float wave = sin(phase)*.165 + motion.z*.31;
    float slope = 2.*s*wave - s*s*.858*cos(phase);
    vec3 p = position;
    p.z += s*s*wave;
    p.x += slope*position.z;
    if (detail.z == 1.) p.y += .08 * abs(p.z) * sin(phase*2.);
    p.y *= -1.;
    vec3 world = (modelMatrix * vec4(p, 1.)).xyz;
    norm = mat3(modelMatrix) * vec3(normal.x+slope*normal.z, -normal.y, normal.z-slope*normal.x);
    mark = detail;
    screen = world.xz * 91.;
    gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
  }
`;

// 按脊线展开左右两侧的鱼鳞和斑纹，叠加水上暖光、池底散射和水面反光。
const fragment = `
  precision mediump float;
  varying vec3 norm;
  varying vec3 mark;
  varying vec2 screen;
  uniform vec3 pigment;
  uniform float variety;
  uniform float seed;
  uniform float clock;
  uniform vec3 eye;
  uniform float daylight;
  void main() {
    vec3 n = normalize(norm);
    vec3 view = eye;
    vec3 sun = normalize(vec3(.38,1.,.42));
    float facing = abs(dot(n,view));
    float glint = max(0.,dot(n,normalize(view+sun)));
    float diffuse = max(0.,dot(n,sun));
    float sparkle = pow(glint,22.);
    vec2 uv = mark.xy;
    float kind = mark.z;
    vec3 ivory = vec3(1.,.972,.865);
    vec3 paint = ivory;
    float alpha = 1.;
    if (kind < .5) {
      float field = sin(uv.x*18.+.9*sin(uv.y*9.+seed)+seed)*.54
        + .22*cos(uv.x*33. - uv.y*17. + seed)
        + .16*sin(uv.y*50. + uv.x*42.) - .95*uv.y;
      float coverage = smoothstep(-.23,-.14,field);
      if (variety == 1.) coverage = 1.-smoothstep(.52,1.08,uv.y);
      if (variety == 2.) coverage = .33 + .18*sin(uv.x*12.);
      if (variety == 3.) {
        paint = mix(ivory, vec3(1.,.23,.04), smoothstep(.08,.2,sin(uv.x*15.)-uv.y));
      }
      paint = mix(paint,pigment,coverage);
      vec2 scales = uv * vec2(26.,16.);
      scales.x += .5*mod(floor(scales.y),2.);
      vec2 tile = fract(scales)-.5;
      float line = abs(tile.x+.9*tile.y*tile.y-.24);
      float body = smoothstep(.20,.29,uv.x)*(1.-smoothstep(.9,1.,uv.x));
      paint *= 1. - body * .13 * (1.-smoothstep(.02,.15,line));
      paint += body * .14 * smoothstep(.38,.5,tile.x);
      paint *= 1.-.18*(1.-smoothstep(0.,.014,abs(uv.x-.21-.075*sin(uv.y*3.14))));
      paint += vec3(.12,.18,.24)*pow(1.-facing,2.);
    } else if (kind < 1.5) {
      float vein = .5+.5*cos(uv.y*81.);
      paint = mix(mix(ivory,pigment,.52),ivory,uv.x);
      paint += vein*.13;
      diffuse = .56+.28*vein;
      alpha = .94-.4*uv.x+.07*vein;
    } else if (kind < 2.5) paint = vec3(1.,.72,.26);
    else if (kind < 3.5) paint = vec3(.07,.047,.03);
    else if (kind < 4.5) paint = vec3(1.35);
    else paint = vec3(1.,.62,.39);

    float caustic = sin(.058*screen.x+.026*screen.y+clock)
      + sin(.073*screen.y-.018*screen.x-clock*.72);
    vec3 color = paint * (vec3(.74,.76,.74)+diffuse*vec3(.42,.36,.28));
    color += (.16*sparkle+.13*diffuse*smoothstep(1.45,1.9,caustic))*vec3(1.,1.,.82);
    color += vec3(.0,.12,.12)*max(0.,-n.y);
    color *= mix(vec3(.43,.59,.81),vec3(1.),daylight);
    gl_FragColor = vec4(color*color,alpha);
  }
`;

// 经线截面从鱼嘴到尾柄，分别给出高度、厚度和脊线起伏。
const sections = [
  [0, .009, .011, .026], [.025, .043, .041, .016], [.075, .068, .068, .005],
  [.15, .088, .086, 0], [.235, .106, .098, -.005], [.32, .112, .096, -.006],
  [.42, .101, .082, -.006], [.54, .075, .055, -.004], [.64, .046, .03, 0],
  [.706, .031, .019, 0], [.74, .026, .012, 0], [.75, .004, .003, 0],
];

function fishMesh() {
  const vertices = [];
  const indices = [];
  const tau = 2 * Math.PI;

  function grid(cols, rows, kind, point) {
    const base = vertices.length / 9;
    for (let i = 0; i <= cols; i++) {
      for (let j = 0; j <= rows; j++) {
        const u = i / cols;
        const v = j / rows;
        const [x, y, z, nx, ny, nz, a = u, b = v] = point(u, v, i);
        vertices.push(x, y, z, nx, ny, nz, a, b, kind);
        if (i && j) {
          const end = base + i * (rows + 1) + j;
          const start = end - rows - 2;
          indices.push(start, start + 1, end, start, end, end - 1);
        }
      }
    }
  }

  grid(sections.length - 1, 28, 0, (u, v, i) => {
    const [s, h, w, mid] = sections[i];
    const left = sections[Math.max(0, i - 1)];
    const right = sections[Math.min(i + 1, sections.length - 1)];
    const slope = (right[1] - left[1]) / (right[0] - left[0]);
    const y = -Math.cos(v * tau);
    const z = Math.sin(v * tau);
    return [.4 - s, mid + h * y, w * z, slope, y, z * h / w, s / .75, 1 - Math.abs(2 * v - 1)];
  });

  function oval(x, y, z, rx, ry, rz, kind) {
    grid(10, 8, kind, (u, v) => {
      const dx = Math.cos(u * tau) * Math.sin(v * Math.PI);
      const dy = Math.cos(v * Math.PI);
      const dz = Math.sin(u * tau) * Math.sin(v * Math.PI);
      return [x + rx * dx, y + ry * dy, z + rz * dz, dx, dy, dz];
    });
  }

  oval(.398, .026, 0, .013, .016, .031, 5);
  oval(.409, .026, 0, .004, .006, .022, 3);
  for (const sign of [-1, 1]) {
    oval(.309, -.012, sign * .069, .022, .023, .013, 2);
    oval(.314, -.013, sign * .078, .015, .016, .008, 3);
    oval(.318, -.019, sign * .085, .005, .005, .003, 4);
    grid(8, 2, 5, (u, v) => [
      .392 - .063 * u * u, .036 + .048 * u + .004 * v, sign * (.027 + .061 * u), 0, 1, 0,
    ]);
  }
  // 分叉的飘尾和成对的胸鳍、腹鳍留出透明的鳍膜。
  grid(14, 30, 1, (u, v) => {
    const h = v * 2 - 1;
    const reach = .19 + .105 * Math.sin(Math.PI * Math.abs(h) * .71);
    return [-.295 - u * reach, h * (.022 + .134 * u) - .024 * u * u, .016 * Math.cos(h * 5) * u, 0, h, 1];
  });
  grid(6, 16, 1, (u, v) => [
    .15 - .32 * v - .05 * u, -.09 + .039 * v - u * .065 * Math.sin(v * Math.PI), 0, 0, -.6, 1,
  ]);
  for (const sign of [-1, 1]) {
    for (const [x, z, k] of [[.205, .065, 1], [-.055, .036, .68]]) {
      grid(10, 14, 1, (u, v) => [
        x - k * (.04 * v + u * (.065 + .093 * v)), .047 + k * u * (.078 - .036 * v),
        sign * (z + k * u * (.04 + .093 * Math.sin(v * Math.PI))), .12, -.8, sign * .4,
      ]);
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

// 同一份鱼身网格配不同花纹；体长参与碰撞半径和游动速度。
export function createSchool(group, daylight, clock, eye, { halfSide, pondScale, waterDepth }) {
  const { vertices, indices } = fishMesh();
  const geometry = new T.BufferGeometry();
  for (const [index, name] of ['position', 'normal', 'detail'].entries()) {
    const data = new Float32Array(vertices.length / 3);
    for (let i = 0; i < data.length; i++) data[i] = vertices[Math.floor(i / 3) * 9 + index * 3 + i % 3];
    geometry.setAttribute(name, new T.BufferAttribute(data, 3));
  }
  geometry.setIndex(new T.BufferAttribute(indices, 1));
  const starts = [
    [-.66, -1.96, 2.14, -.21], [2.13, -2.19, -.31, 1.72],
    [2.65, -1.04, -1.35, 2.1], [-.66, -1.38, .86, -.36],
    [-1.65, -1, 2.47, -.01], [1.07, -1.66, .04, 1.77],
    [1.54, -2.45, 1.6, 2.9], [.23, -.72, .05, -.7],
  ];
  const fish = [];
  // 光源从右上方入水。影子固定落在砂面，鱼游近池底时影子随之收拢。
  const shadow = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 local;
      void main(){
        local = uv*2.-1.;
        gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 local;
      void main(){
        gl_FragColor = vec4(.006,.078,.065,.39*(1.-smoothstep(.09,1.,length(local))));
      }
    `,
  }), KOI.length);
  const footprint = new T.Object3D();
  shadow.frustumCulled = false;
  shadow.renderOrder = -1;
  group.add(shadow);
  const target = new T.Vector3();
  let fedAt = -20;

  function spawn(id) {
    const [x, y, z, angle] = starts[id];
    const depth = y * waterDepth / 3;
    const motion = new T.Vector3(0, id * 2, 0);
    const material = new T.ShaderMaterial({
      side: T.DoubleSide, transparent: true, vertexShader: vertex, fragmentShader: fragment,
      uniforms: {
        clock, daylight, eye, motion: { value: motion },
        pigment: { value: new T.Color(KOI[id].color).convertLinearToSRGB() },
        seed: { value: .18 + id * 1.47 }, variety: { value: [0, 2, 1, 0, 0, 0, 3, 1][id] },
      },
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x * pondScale, depth, z * pondScale);
    mesh.userData.fish = id;
    group.add(mesh);
    fish.push({
      id, mesh, motion, p: mesh.position, v: new T.Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(.54),
      steering: new T.Vector3(), depth, angle,
    });
  }

  function grow(points, feeds) {
    const size = KOI.filter(k => k.unlock <= points).length;
    while (fish.length > size) {
      const { mesh } = fish.pop();
      group.remove(mesh);
      mesh.material.dispose();
    }
    while (fish.length < size) spawn(fish.length);
    shadow.count = fish.length;
    fish.forEach(f => f.mesh.scale.setScalar(KOI[f.id].length * .0082 * (1 + Math.min(18, feeds) * .008)));
  }

  // 先读取前一帧的邻居，再统一积分，避免后更新的鱼被前面的鱼推着走。
  const offset = new T.Vector3();
  const alignment = new T.Vector3();
  const cohesion = new T.Vector3();
  function swim(time, dt) {
    const attraction = clamp((fedAt + 7 - time) / 2, 0, 1);
    for (const { p, v, steering, depth, mesh, id } of fish) {
      const extent = mesh.scale.x * .54;
      const phase = time * .65 + 2.3 * id;
      steering.set(.15 * Math.cos(phase), (depth + .16 * Math.sin(phase) - p.y) * 1.32, .14 * Math.sin(phase));
      alignment.set(0, 0, 0);
      cohesion.set(0, 0, 0);
      let count = 0;
      for (const other of fish) {
        if (other.p === p) continue;
        offset.subVectors(p, other.p);
        const d = offset.length();
        if (d > 3.65) continue;
        count++;
        alignment.add(other.v);
        cohesion.add(other.p);
        const radius = .32 * (mesh.scale.x + other.mesh.scale.x);
        if (d < radius) steering.addScaledVector(offset, 2.1 * (radius - d) / Math.max(.05, d));
      }
      if (count) {
        steering.addScaledVector(alignment.divideScalar(count).sub(v), .18);
        steering.addScaledVector(cohesion.divideScalar(count).sub(p), .12);
      }
      if (attraction) {
        const a = id * 2.4 + .24 * Math.sin(phase);
        offset.subVectors(target, p);
        offset.x += Math.cos(a) * extent;
        offset.z += Math.sin(a) * extent;
        offset.y += .09 * Math.sin(phase * 4);
        steering.lerp(offset.multiplyScalar(2.2).addScaledVector(v, -1.35), attraction * .87);
      }
      for (const axis of ['x', 'z']) {
        const lead = p[axis] + v[axis] * 1.15;
        const edge = halfSide - .38 - extent;
        steering[axis] += 1.92 * (clamp(lead, -edge, edge) - lead);
      }
      steering.y -= v.y * 1.2;
    }
    for (const f of fish) {
      const { mesh, p, v, steering, motion } = f;
      v.addScaledVector(steering.clampLength(0, 2.5), dt).clampLength(attraction ? .07 : .34, .63 + attraction * 1.06);
      p.addScaledVector(v, dt);
      const bound = halfSide - .05 - mesh.scale.x * .615;
      p.x = clamp(p.x, -bound, bound);
      p.z = clamp(p.z, -bound, bound);
      p.y = clamp(p.y, .43 - waterDepth, -.35);
      const angle = attraction > .7 && v.length() < .22 ? Math.atan2(target.z - p.z, target.x - p.x) : Math.atan2(v.z, v.x);
      const turn = Math.atan2(Math.sin(angle - f.angle), Math.cos(angle - f.angle));
      f.angle += clamp(turn, -dt * 3.3, dt * 3.3);
      mesh.rotation.set(0, -f.angle, clamp(v.y * .42, -.29, .29), 'YXZ');
      motion.y += dt * (1.8 + 3 * v.length());
      motion.z = clamp(turn, -.68, .68);
      const height = waterDepth + p.y;
      footprint.position.set(p.x - height * .18, .012 - waterDepth, p.z - height * .09);
      footprint.rotation.set(-Math.PI / 2, -f.angle, 0, 'YXZ');
      footprint.scale.set(mesh.scale.x * .92, mesh.scale.x * .24 + height * .1, 1);
      footprint.updateMatrix();
      shadow.setMatrixAt(f.id, footprint.matrix);
    }
    shadow.instanceMatrix.needsUpdate = true;
  }

  return {
    fish, grow, swim,
    gather(x, z, time) {
      target.set(x, -.27, z);
      fedAt = time;
    },
  };
}
