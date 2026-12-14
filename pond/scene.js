import * as T from './vendor/three-r180.js?v=2.0.0';
import { clamp } from './shoal.js?v=2.0.0';
import { createSchool } from './koi.js?v=2.0.3';
import { createTide } from './tide.js?v=2.0.5';

const tau = Math.PI * 2;
const cycle = ['晴昼', '黄昏', '月夜', '随时间'];

// 模型按 8 × 8 建模。地形只扩展水平两轴，房屋、栈桥和树按各自落脚点平移。
const pondScale = 1.2;
const halfSide = 4 * pondScale;
// 以水面为零点，石基和水草随池底下移，岸边、船和镜面反射沿用同一条水线。
const waterDepth = 4;
const bedOffset = 3 - waterDepth;
const bankShift = (x, z) => new T.Vector3(x * (pondScale - 1), 0, z * (pondScale - 1));
const cottageShift = bankShift(-2.99, -.70);
const jettyShift = bankShift(-1.56, 2.54);
const treeShift = bankShift(2.18, -2.99);

function createLighting(renderer, shore, below, nodes, daylight) {
  if (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')) {
    const env = new T.PMREMGenerator(renderer);
    const room = new T.RoomEnvironment();
    shore.environment = env.fromScene(room, .03).texture;
    room.dispose();
    env.dispose();
  }
  const sky = new T.HemisphereLight(0xfff8de, 0xc0a489, 1.35);
  const sun = new T.DirectionalLight(0xffe3ae, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const span = 6 * pondScale;
  Object.assign(sun.shadow.camera, { left: -span, right: span, bottom: -span, top: span, near: .1, far: 30 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .021;
  sun.shadow.bias = -.0003;
  const lamps = new T.PointLight(0xffa144, 1.4, 4);
  lamps.position.set(-1.24, 1.53, -.85).add(cottageShift);
  shore.add(sky, sun, lamps);
  const aqua = new T.HemisphereLight(0xfff6dc, 0x318783, 2.35);
  below.add(aqua);
  const glass = nodes.Lanterns.material;
  glass.emissive.set(0xff9d23);
  const day = new T.Color(0xffedc4);
  const dusk = new T.Color(0xff9659);
  const night = new T.Color(0x8cb7ff);
  let index = 0;

  function update(dt, direct) {
    const hour = (Date.now() / 3600000 + 8) % 24;
    const goal = [1, .47, .03, clamp(.5 + 2 * Math.sin((hour - 6) * tau / 24), .03, 1)][index];
    daylight.value += (goal - daylight.value) * (direct ? 1 : 1 - Math.exp(-dt * 2.7));
    const level = daylight.value;
    const amber = 1 - Math.abs(level * 2 - 1);
    shore.environmentIntensity = .09 + level * .26;
    sky.intensity = .45 + 1.08 * level;
    sky.color.copy(night).lerp(day, level);
    sun.intensity = 1.2 + 1.15 * level;
    sun.position.set(6.4, 4 + level * 6, 2 + amber * 6);
    sun.color.copy(night).lerp(day, level).lerp(dusk, amber);
    glass.emissiveIntensity = 1.8 - level * 1.53;
    lamps.intensity = .4 + 4.6 * (1 - level);
    aqua.intensity = 1.2 + 1.65 * level;
  }

  return {
    update,
    next() { index = (index + 1) % cycle.length; return cycle[index]; },
  };
}

function createPets(nodes) {
  const pets = [
    { name: 'Cat', x: -1.26 + jettyShift.x, y: .296, z: 2.5 + jettyShift.z, turn: -.13, travel: .21, pet: -10 },
    { name: 'Dog', x: .45 * pondScale, y: .209, z: -2.68 * pondScale, turn: -.98, travel: .66, pet: -10 },
  ];
  function tick(time) {
    for (const pet of pets) {
      const { name, x, y, z, turn, travel } = pet;
      const rig = nodes[name + 'Rig'];
      const cat = name === 'Cat';
      const love = Math.max(0, 1 - (time - pet.pet) / 2.7);
      const phase = time * (cat ? .51 : .38);
      const pace = (.5 - .5 * Math.cos(phase)) * tau;
      const step = Math.sin(8 * pace) * Math.abs(Math.sin(phase)) * (cat ? .12 : .32);
      rig.position.set(x + travel * Math.sin(pace), y + Math.abs(step) * .065, z);
      rig.rotation.y = turn + Math.sin(phase) * .23;
      const head = nodes[name + 'Head'];
      head.rotation.z = (cat ? -.24 : .015) + .06 * Math.sin(2 * time) + love * .26;
      head.rotation.y = (cat ? -.23 : -.08) + .22 * Math.sin(phase * 2) + .21 * love * Math.sin(8 * time);
      head.rotation.x = .14 * Math.sin(phase * 3.5);
      nodes[name + 'Tail'].rotation.y = (.42 + love * .62) * Math.sin((cat ? 2.4 : 5.2) * time);
      nodes[name + 'Tip'].rotation.x = Math.cos(time * 3.7) * .45;
      nodes[name + 'FrontL'].rotation.z = nodes[name + 'HindR'].rotation.z = step;
      nodes[name + 'FrontR'].rotation.z = nodes[name + 'HindL'].rotation.z = -step;
    }
  }
  return { tick, touch(who, time) { pets[who === 'cat' ? 0 : 1].pet = time; } };
}

// 气泡、鱼食和叶子分别共用一个实例网格，避免为每个粒子单独提交绘制命令。
function particles(group, geometry, material, count) {
  const mesh = new T.InstancedMesh(geometry, material, count);
  const obj = new T.Object3D();
  mesh.frustumCulled = false;
  group.add(mesh);
  return (active, place) => {
    mesh.visible = active;
    if (!active) return;
    for (let i = 0; i < count; i++) {
      place(obj, i);
      obj.updateMatrix();
      mesh.setMatrixAt(i, obj.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

function createDetails(shore, below, nodes, tide) {
  const bubbles = particles(below, new T.SphereGeometry(1, 8, 6),
    new T.MeshBasicMaterial({ color: 0xc0fffa, transparent: true, opacity: .48, depthWrite: false }), 34);
  const food = particles(shore, new T.SphereGeometry(1, 7, 5),
    new T.MeshStandardMaterial({ color: 0xf19f36 }), 21);
  // 让枝条和树冠一起绕树根摆动，叶簇不会在摇树时脱离枝梢。
  const ginkgo = new T.Group();
  ginkgo.position.set(2.18, .15, -2.99);
  shore.add(ginkgo);
  ginkgo.attach(nodes.Boughs);
  ginkgo.attach(nodes.Ginkgo);
  ginkgo.position.add(treeShift);
  const leaf = nodes.GinkgoLeaf;
  leaf.removeFromParent();
  const leaves = particles(shore, leaf.geometry, leaf.material, 17);
  let launched = -30;
  let shake = -15;
  let feeding = -15;

  function tick(time) {
    const progress = clamp((time - launched) / 15, 0, 1);
    const a = -progress * tau;
    const boat = nodes.Boat;
    boat.position.set((1.36 + 1.11 * Math.cos(a)) * pondScale, .013 * Math.sin(time * 1.7),
      (.93 + 1.29 * Math.sin(a) - .99 * Math.cos(a)) * pondScale);
    const heading = Math.atan2(1.29 * Math.cos(a) + .99 * Math.sin(a), 1.11 * Math.sin(a));
    boat.rotation.set(.065 * Math.cos(time * 1.5),
      heading - .325 * Math.pow(Math.cos(progress * Math.PI), 12) + .06 * Math.sin(time * .51),
      .029 * Math.sin(1.8 * time));
    const elapsed = time - shake;
    ginkgo.rotation.z = Math.sin(time * 1.4) * .008 + .04 * Math.sin(13 * elapsed) * Math.max(0, 1 - elapsed);
    leaves(true, (obj, i) => {
      // 平时偶尔飘落一片，触碰树干时再落一阵。叶片触水后逐渐摊平。
      const age = i < 2 ? (time + i * 6) % 12 : elapsed - .052 * (i - 2);
      const duration = 3.6 + .24 * (i % 4);
      const t = clamp(age / duration, 0, 1);
      const drift = clamp(age - duration, 0, 2);
      const height = 2.82 + .47 * Math.sin(i * 3.4);
      obj.position.set(1.95 + Math.cos(i * 7) + .23 * Math.cos(12 * t + i) - .08 * drift,
        height * (1 - t) + .026, -2.55 + .51 * Math.sin(i * 2.4) + 3.1 * t + .16 * drift).add(treeShift);
      obj.rotation.set(.76 * Math.sin(18 * t + i) * (1 - t), i + t * 5 + drift * .24,
        (1 - t) * (1 + Math.cos(12 * t + i)));
      obj.scale.setScalar((.14 + .021 * (i % 4)) * Math.min(1, 8 * t, 2 - drift));
    });
    bubbles(true, (obj, i) => {
      const u = (time * (.09 + i % 7 * .014) + .367 * i) % 1;
      obj.position.set(3.24 * pondScale * Math.sin(i * 3.9) + .06 * Math.cos(i + u * 13),
        .2 - waterDepth + (waterDepth - .23) * u, 3.19 * pondScale * Math.cos(i * 1.5));
      obj.scale.setScalar((.019 + .01 * (i % 4)) * Math.sin(Math.PI * u));
    });
    food(time - feeding < 5, (obj, i) => {
      const age = time - feeding - .018 * i;
      const drop = clamp(age / .41, 0, 1);
      obj.position.set(tide.ripple.x + (.1 + .019 * i) * Math.cos(7 * i) * drop,
        .03 + 1.32 * (1 - drop * drop), tide.ripple.y + (.1 + .018 * i) * Math.sin(7 * i) * drop);
      obj.scale.setScalar(age < 0 || age > 2.14 + .117 * i ? 0 : .047);
    });
  }
  return {
    tick,
    shake(time) { shake = time; },
    launch(time) { if (time - launched >= 15) launched = time; },
    feed(time, hungry) { feeding = hungry ? time : -15; },
  };
}

export async function createScene(element, canvas, model, onAction) {
  const loader = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder);
  const { scene: garden } = await loader.parseAsync(model, '');
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  // 个别 WebView 能建立上下文，却不能链接完整的水体着色器。初始化失败时交回画卷模式。
  let failed = false;
  renderer.debug.onShaderError = () => { failed = true; };
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const shore = new T.Scene();
  const below = new T.Scene();
  const nodes = {};
  const actions = { Cottage: 'home', Lanterns: 'home', Cat: 'cat', Dog: 'dog', Boat: 'boat', Boughs: 'tree', Ginkgo: 'tree' };
  const targets = [];
  garden.traverse(node => {
    nodes[node.name] = node;
    if (!node.isMesh) return;
    node.material = new T.MeshStandardMaterial({ vertexColors: true, roughness: .83, side: T.DoubleSide });
    node.castShadow = node.name !== 'Reeds';
    node.receiveShadow = true;
    if (actions[node.name]) targets.push(node);
  });
  for (const name of ['Base', 'Shore', 'Reeds', 'Lotus']) {
    nodes[name].scale.set(pondScale, 1, pondScale);
  }
  nodes.Base.position.y += bedOffset;
  nodes.Reeds.position.y += bedOffset;
  nodes.Cottage.position.add(cottageShift);
  nodes.Lanterns.position.add(cottageShift);
  nodes.Jetty.position.add(jettyShift);
  below.add(nodes.Reeds);
  shore.add(garden);
  const floor = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: .15 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -waterDepth - .288;
  floor.receiveShadow = true;
  shore.add(floor);
  // 按方塘对角线取景，给石基留出余量，保持原来的俯视角度。
  const halfWidth = Math.SQRT2 * halfSide + .14;
  const targetY = -.4 + bedOffset / 2;
  const camera = new T.OrthographicCamera(-halfWidth, halfWidth, halfWidth, -halfWidth, .1, 70);
  camera.position.set(12, 7 + targetY, 12);
  const controls = new T.OrbitControls(camera, canvas);
  controls.target.y = targetY;
  controls.enablePan = false;
  controls.minPolarAngle = .19;
  controls.maxPolarAngle = 1.415;
  controls.minZoom = .78;
  controls.maxZoom = 2.65;
  controls.rotateSpeed = .56;
  controls.update();
  controls.saveState();
  const clock = { value: 0 };
  const daylight = { value: 1 };
  const eye = { value: new T.Vector3() };
  const tide = createTide(renderer, shore, below, camera, {
    clock, daylight, eye, halfSide: { value: halfSide }, waterDepth: { value: waterDepth },
  });
  const school = createSchool(below, daylight, clock, eye, { halfSide, pondScale, waterDepth });
  school.grow(0, 0);
  const light = createLighting(renderer, shore, below, nodes, daylight);
  const pets = createPets(nodes);
  const details = createDetails(shore, below, nodes, tide);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ray = new T.Raycaster();
  const pointer = new T.Vector2();
  const projected = new T.Vector3();
  const anchors = {
    home: new T.Vector3(-2.4, 2.02, -.83).add(cottageShift),
    tree: new T.Vector3(2.12, 3, -2.67).add(treeShift),
  };
  const buttons = [...element.querySelectorAll('.spot')];
  let paused = false;
  let frame = 0;
  let last = 0;
  let settle;
  let press;
  let meal = [pondScale, 1.69 * pondScale];

  function project(who) {
    if (who === 'feed') projected.set(meal[0], .32, meal[1]);
    else if (anchors[who]) projected.copy(anchors[who]);
    else projected.copy(({ cat: nodes.CatRig, dog: nodes.DogRig, boat: nodes.Boat })[who].position);
    projected.project(camera);
    return [(1 + projected.x) * 50, (1 - projected.y) * 50];
  }

  function paint(dt = 0) {
    clock.value += dt;
    const now = clock.value;
    eye.value.subVectors(camera.position, controls.target).normalize();
    light.update(dt, reduced.matches);
    pets.tick(now);
    details.tick(now);
    school.swim(now, dt);
    tide.draw(controls.target, nodes.Boat);
    for (const button of buttons) {
      const [x, y] = project(button.dataset.action);
      button.style.left = x + '%';
      button.style.top = y + '%';
    }
  }

  function animate(timestamp) {
    frame = 0;
    if (paused || document.hidden || reduced.matches) return;
    const elapsed = timestamp - last;
    if (elapsed >= 32) {
      last = timestamp;
      paint(Math.min(.065, elapsed / 1000));
    }
    frame = requestAnimationFrame(animate);
  }

  function resume() {
    cancelAnimationFrame(frame);
    if (paused || document.hidden) return;
    last = performance.now();
    paint();
    if (!reduced.matches) frame = requestAnimationFrame(animate);
  }

  function still(seconds) {
    if (!reduced.matches) return;
    clearTimeout(settle);
    const advance = duration => {
      // 保持积分步长，减少动态效果时只显示操作结果与收尾两帧。
      for (let i = 0; i < duration * 20; i++) {
        clock.value += .05;
        school.swim(clock.value, .05);
      }
      paint();
    };
    advance(seconds);
    settle = setTimeout(() => { if (reduced.matches) advance(16); }, 2400);
  }

  function resize() {
    const width = Math.round(Math.min(1512, element.clientWidth * Math.min(devicePixelRatio, 2)));
    const height = Math.round(width * element.clientHeight / element.clientWidth);
    camera.top = halfWidth * height / width;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    tide.resize(width, height);
    resume();
  }

  function pick(event) {
    const box = canvas.getBoundingClientRect();
    pointer.set(2 * (event.clientX - box.left) / box.width - 1, 1 - 2 * (event.clientY - box.top) / box.height);
    ray.setFromCamera(pointer, camera);
    const [hit] = ray.intersectObjects([...targets, nodes.Shore, nodes.Jetty, tide.glass], false);
    if (!hit) return;
    if (hit.object === tide.glass) {
      const [swimmer] = ray.intersectObjects(school.fish.map(f => f.mesh), false);
      if (swimmer) onAction(swimmer.object.userData.fish);
      else onAction('feed', hit.point.x, hit.point.z);
    } else if (actions[hit.object.name]) onAction(actions[hit.object.name]);
  }

  canvas.addEventListener('pointerdown', e => {
    press = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
  });
  canvas.addEventListener('pointermove', e => {
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) press = null;
  });
  canvas.addEventListener('pointercancel', () => { press = null; });
  canvas.addEventListener('pointerup', e => {
    if (press?.id === e.pointerId) pick(e);
    press = null;
  });
  canvas.addEventListener('keydown', e => {
    const offset = camera.position.clone().sub(controls.target);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      offset.applyAxisAngle(new T.Vector3(0, 1, 0), e.key === 'ArrowLeft' ? -.16 : .16);
      camera.position.copy(offset.add(controls.target));
    } else if (['+', '-', '='].includes(e.key)) {
      camera.zoom = clamp(camera.zoom * (e.key === '-' ? .9 : 1.11), controls.minZoom, controls.maxZoom);
      camera.updateProjectionMatrix();
    } else if (e.key === 'Home') controls.reset();
    else return;
    e.preventDefault();
    controls.update();
    resume();
  });
  controls.addEventListener('change', () => {
    if (reduced.matches) paint();
  });
  resize();
  renderer.debug.onShaderError = null;
  if (failed) {
    cancelAnimationFrame(frame);
    controls.dispose();
    renderer.dispose();
    throw new Error('当前设备无法绘制三维方塘');
  }
  new ResizeObserver(resize).observe(element);
  document.addEventListener('visibilitychange', resume);
  if (reduced.addEventListener) reduced.addEventListener('change', resume);
  else reduced.addListener(resume);
  canvas.addEventListener('webglcontextrestored', resume);
  return {
    project,
    pause(value) { paused = value; resume(); },
    reset() { controls.reset(); resume(); },
    light() { const label = light.next(); resume(); return label; },
    grow(points, feeds) { school.grow(points, feeds); if (reduced.matches) paint(); },
    pet(who) { pets.touch(who, clock.value); still(.5); },
    shake() { details.shake(clock.value); still(2); },
    launch() { details.launch(clock.value); still(6); },
    feed(x = pondScale, z = 1.69 * pondScale, hungry = true) {
      meal = [clamp(x, -1.33 * pondScale, 3.38 * pondScale), clamp(z, -1.58 * pondScale, 3.38 * pondScale)];
      tide.ripple.set(...meal, clock.value);
      school.gather(...meal, clock.value);
      details.feed(clock.value, hungry);
      still(3);
    },
  };
}
