import * as T from '../pond/vendor/three-r180.js?v=2.0.0';
import { group, mesh, texture, setDetail } from './model.js?v=1.0.3';
import { createMachine } from './machine.js?v=1.2.0';
import { createClaw } from './claw.js?v=1.2.0';
import { makeDoll, createCompression } from './dolls.js?v=1.2.0';
import { SHELF } from './physics.mjs?v=1.2.0';

function lightRoom(renderer, scene, lite) {
  const key = new T.DirectionalLight(0xfff0df, 1.83);
  key.position.set(-5, 7, 5.7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6.5, bottom: -4, near: .1, far: 19 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -.00032;
  key.shadow.normalBias = .018;
  const rim = new T.DirectionalLight(0xd6f4ff, .87);
  rim.position.set(4, 3, -3);
  scene.add(key, rim, new T.HemisphereLight(0xfff8ef, 0xffddd0, lite ? 1.44 : 1.17));
  if (lite) return;
  if (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')) {
    const env = new T.PMREMGenerator(renderer);
    const room = new T.RoomEnvironment();
    scene.environment = env.fromScene(room, .035).texture;
    scene.environmentIntensity = .31;
    room.dispose();
    env.dispose();
  }
}

function createPile(scene) {
  const pieces = new Map();
  const press = createCompression();
  const floor = new T.PlaneGeometry(1.36, 1.21);
  const shade = new T.MeshBasicMaterial({
    transparent: true, depthWrite: false,
    map: texture(64, 64, ctx => {
      const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 32);
      g.addColorStop(0, '#610e30c9');
      g.addColorStop(1, '#6b0a2800');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    }),
  });
  function place(p, held) {
    if (!pieces.has(p)) {
      const root = group(scene);
      const model = makeDoll(p.id, p.tier);
      root.add(model);
      const shadow = mesh(root, floor, shade, 0, .008, 0);
      shadow.rotation.x = -Math.PI / 2;
      pieces.set(p, { root, model, shadow });
    }
    const { root, model, shadow } = pieces.get(p);
    root.visible = true;
    root.position.set(p.x, 0, p.z);
    const inTray = p.y < 0;
    model.position.y = p.y;
    model.rotation.set(p.pitch, p.yaw, p.tilt, 'YXZ');
    // 滑槽下方的软垫压住玩偶底部，给耳朵留出空间。
    const squeeze = inTray ? Math.min(1, -p.y / 2.18) * (p.id === 'rabbit' ? .24 : .155) : 0;
    model.scale.y = 1 - squeeze;
    const surface = inTray ? -2.687 : p.z < SHELF.edge ? SHELF.height : 0;
    shadow.position.y = surface + .008;
    shadow.visible = !held && p.y - surface < .83 && p.y - surface > .25;
  }
  return state => {
    for (const { root } of pieces.values()) root.visible = false;
    for (const toy of state.pile) place(toy, false);
    if (state.held) place(state.held, true);
    if (state.prize) place(state.prize, false);
    press(pieces.get(state.pinch?.toy)?.model, state.pinch, state.claw.swing);
    for (const [toy, { root }] of pieces) {
      if (!root.visible) {
        root.removeFromParent();
        pieces.delete(toy);
      }
    }
  };
}

function createCamera(canvas, machine, controls) {
  const camera = new T.PerspectiveCamera(28, 1, .3, 58);
  const center = new T.Vector3(0, 1.66, .65);
  const pt = new T.Vector3();
  const bounds = [];
  for (const side of [-1, 1]) {
    bounds.push(
      new T.Vector3(3.21 * side, 6.465, 2.49), new T.Vector3(3.21 * side, 5.38, -2.279),
      new T.Vector3(3.32 * side, -1.26, 3.556), new T.Vector3(3.21 * side, -3.025, 2.721),
      new T.Vector3(3.21 * side, -3.025, -2.279)
    );
  }
  let lastYaw;
  function frame(yaw, resize) {
    if (yaw === lastYaw && !resize) return;
    lastYaw = yaw;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const pitch = .145 + Math.abs(Math.sin(yaw)) * .24;
    camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    camera.position.multiplyScalar(23).add(center);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    // 同时考虑凸出的操作台和后侧底角。按相机空间包围框取景，转动时不裁掉机身。
    let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
    for (const corner of bounds) {
      pt.copy(corner).applyMatrix4(camera.matrixWorldInverse);
      left = Math.min(left, -pt.x / pt.z);
      right = Math.max(right, -pt.x / pt.z);
      top = Math.max(top, -pt.y / pt.z);
      bottom = Math.min(bottom, -pt.y / pt.z);
    }
    const span = Math.max(top - bottom, (right - left) * h / w) * 1.022;
    const focal = h / span;
    camera.fov = Math.atan(span / 2) * 360 / Math.PI;
    camera.setViewOffset(w, h, (left + right) * focal / 2, -(top + bottom) * focal / 2, w, h);
    // 按钮的命中区来自模型投影，侧面视角和横屏时仍然可以直接点机身。
    function project(element) {
      const depth = -pt.applyMatrix4(camera.matrixWorldInverse).z;
      pt.applyMatrix4(camera.projectionMatrix);
      element.style.left = (pt.x + 1) * w / 2 + 'px';
      element.style.top = (1 - pt.y) * h / 2 + 'px';
      if (element === controls.burst) return;
      const size = focal / depth;
      element.style.width = Math.max(52, 1.7 * size) + 'px';
      element.style.height = Math.max(52, 1.38 * size) + 'px';
    }
    machine.anchor.localToWorld(pt.set(0, .233, 0));
    project(controls.stick);
    machine.button.localToWorld(pt.set(0, .145, 0));
    project(controls.grab);
    pt.set(-.75, -2, 2.79);
    project(controls.burst);
  }
  return { camera, frame };
}

export function createScene(canvas, controls) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  // 软件光栅化时降低细分和像素数，仍保留完整的 3D 碰撞、视角和接触阴影。
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const lite = !!info && /SwiftShader|llvmpipe|Basic Render Driver/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  setDetail(lite);
  renderer.shadowMap.enabled = !lite;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  lightRoom(renderer, scene, lite);
  const machine = createMachine(scene);
  const updateClaw = createClaw(scene);
  const updatePile = createPile(scene);
  const { camera, frame } = createCamera(canvas, machine, controls);
  let resize = true;
  let wasBusy = true;

  function render(state, time, dx, dz, yaw) {
    if (resize) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const scale = Math.min(devicePixelRatio, lite ? 1 : 2.4, Math.sqrt((lite ? 610000 : 1900000) / (w * h)));
      renderer.setSize(Math.round(w * scale), Math.round(h * scale), false);
    }
    frame(yaw, resize);
    // 灯泡换色和相机转动不会改变投影，只有爪子、玩偶移动时才重绘阴影。
    const busy = state.phase !== 'aim' || state.moving;
    renderer.shadowMap.needsUpdate = resize || busy || wasBusy;
    wasBusy = busy;
    resize = false;
    machine.update(state, time, dx, dz);
    updateClaw(state);
    updatePile(state);
    renderer.render(scene, camera);
  }

  return { render, resize() { resize = true; } };
}
