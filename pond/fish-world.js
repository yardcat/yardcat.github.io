import * as T from './vendor/three-r180.js?v=2.0.0';
import { vec, clamp, clearModel } from './fish-models.js?v=1.0.0';
import { createCoast } from './fish-coast.js?v=1.2.0';
import { createRod, haulPoint } from './fish-rod.js?v=1.2.0';
import { counter, createTable } from './fish-table.js?v=1.2.0';
import { companion } from './fish-guests.js?v=1.2.0';

export function createFishWorld(canvas, state, { act, advance, greet, enter, failure }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  let shaderError = false;
  renderer.debug.onShaderError = () => { shaderError = true; };
  const camera = new T.PerspectiveCamera(60, 1, .027, 194);
  camera.rotation.order = 'YXZ';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const ray = new T.Raycaster();
  const pointer = new T.Vector2();
  const plane = new T.Plane(vec(0,1,0),0);
  const target = vec(), position = vec();
  const pressed = new Set();
  let scene, coast, rod, table, spot, tackle, friend;
  let frame = 0, last, time = 0, pointerDown;
  let x = 0, z = 1.04, yaw = 0, pitch = -.245;
  let horizontal = 0, vertical = 0;
  let peek = 0, tilt = 0;
  let walking = 0;
  let previousPlace = 0;
  let active = false;
  let direct = true;
  let moved = true;
  let lost = false;
  let previousPhase;

  function disposeScene() {
    if (!scene) return;
    coast?.dispose();
    clearModel(scene);
    scene = coast = table = rod = friend = null;
  }

  function build() {
    if (!scene || spot !== state.spot) {
      disposeScene();
      scene = new T.Scene();
      spot = state.spot;
      coast = createCoast(scene, spot === 1);
      table = createTable(scene);
      moved = direct = true;
      shaderError = false;
    }
    if (friend && !state.peer) {
      clearModel(friend.boat);
      friend.boat.removeFromParent();
      friend = null;
    }
    if (!friend && state.peer) friend = companion(scene);
    const next = state.levels[0]*10+state.levels[1];
    if (rod && next === tackle) return;
    if (rod) {
      clearModel(rod.rig);
      rod.rig.removeFromParent();
    }
    tackle = next;
    rod = createRod(scene, state.levels);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(1650000/(w*h)));
    renderer.setSize(Math.round(w*scale), Math.round(h*scale), false);
    camera.aspect = w/h;
    camera.fov = camera.aspect < .76 ? 74 : 60;
    camera.updateProjectionMatrix();
    moved = true;
  }

  function aim(event) {
    if (event) {
      const rect = canvas.getBoundingClientRect();
      pointer.set((event.clientX-rect.left)*2/rect.width-1, 1-(event.clientY-rect.top)*2/rect.height);
    } else pointer.set(0,0);
    ray.setFromCamera(pointer,camera);
  }

  function cast(event) {
    if (!scene || state.place || walking > 0) return false;
    aim(event);
    if (event && state.phase === 'ready') {
      if (friend && ray.intersectObject(friend.boat).length) {
        enter('wave');
        return null;
      }
      const [hit] = ray.intersectObjects([coast.basket,table.room], false);
      if (hit) {
        enter(hit.object === coast.basket ? 'basket' : 'dine');
        return null;
      }
    }
    if (!ray.ray.intersectPlane(plane,target) || target.z > -.47) {
      if (event) return false;
      target.set(x-5.9*Math.sin(yaw),0,z-5.9*Math.cos(yaw));
    }
    target.z = clamp(target.z,-9.6,-1.78);
    target.x = clamp(target.x,-6.33,6.33);
    if (friend && Math.abs(target.x+1.47) < 1.17 && Math.abs(target.z+5.35) < .71) target.z = -4.54;
    state.lure.copy(target);
    yaw = Math.atan2(x-target.x,z-target.z);
    pitch = -Math.atan2(1.71, Math.hypot(x-target.x,z-target.z));
    moved = true;
    return true;
  }

  function reset() {
    if (state.place) peek = tilt = 0;
    else if (['ready','landed'].includes(state.phase)) {
      yaw = x = state.spin = 0;
      z = 1.04;
      pitch = -.245;
    }
    moved = true;
  }

  function move(side, forward) {
    if (state.place || state.phase !== 'ready') return;
    x = clamp(x+side*Math.cos(yaw)-forward*Math.sin(yaw),-1.24,1.76);
    z = clamp(z-side*Math.sin(yaw)-forward*Math.cos(yaw),.47,3.97);
    moved = true;
  }

  function view(dx, dy) {
    if (state.place) {
      peek = clamp(peek+dx,-.42,.42);
      tilt = clamp(tilt+dy,-.23,.19);
    } else if (state.phase === 'landed') state.spin += dx*2.9;
    else if (state.phase === 'ready') {
      yaw = clamp(yaw+dx,-1.86,1.48);
      pitch = clamp(pitch+dy,-.84,.16);
    }
    moved = true;
  }

  function cameraStep(dt) {
    const s = state;
    if (previousPlace !== s.place) {
      previousPlace = s.place;
      walking = motion.matches ? 0 : 1;
      peek = tilt = 0;
      cancelInput();
      if (!s.place) reset();
    }
    if (previousPhase !== s.phase) {
      if (s.phase === 'wait' || s.phase === 'bite') coast.splash(s.lure.x,s.lure.z,motion.matches ? 0 : time);
      if (s.phase === 'menu') s.greeted = time;
      if (s.place && s.phase !== 'menu') peek = tilt = 0;
      previousPhase = s.phase;
    }
    const side = horizontal + Number(pressed.has('d')) - Number(pressed.has('a'));
    const forward = vertical + Number(pressed.has('w')) - Number(pressed.has('s'));
    if (side || forward) move(side*dt*1.63,forward*dt*1.63);
    const close = s.place && !['menu','thanks','serving'].includes(s.phase);
    let angle = yaw, slope = pitch;
    const approach = walking > 0;
    if (approach) walking = Math.max(0,walking-dt*1.13);
    if (s.place) {
      // 操作时往案板倾身，上菜后沿传菜方向抬头。横竖屏保持食客和灶具在同一条视线上。
      const showGuest = s.phase === 'thanks';
      const distance = close ? 1.04 : showGuest ? .83 : 1.47;
      const height = close ? 1.13 : showGuest ? 1.06 : .936;
      position.set(counter[0]+peek,counter[1]+height,counter[2]+distance);
      angle = Math.atan2(peek,distance+(close ? 0 : .6));
      slope = (close ? -.789 : showGuest ? -.263 : -.277)+tilt;
    } else {
      const sway = motion.matches ? 0 : (side || forward) ? .031*Math.sin(time*11) : .005*Math.sin(time*1.38);
      position.set(x,2.02+sway,z);
      if (s.phase === 'reel' || s.phase === 'saving' || s.phase === 'landed') {
        haulPoint(target,position,s.lure).lerp(s.lure,1-s.progress);
        yaw = angle = Math.atan2(x-target.x,z-target.z);
        pitch = slope = s.phase === 'landed' ? -.22 : -Math.atan2(1.94,Math.hypot(x-target.x,z-target.z));
      }
    }
    const k = direct || motion.matches ? 1 : 1-Math.exp(-dt*(approach ? 5.6 : 10.4));
    const change = camera.position.distanceToSquared(position) > .001 || Math.abs(camera.rotation.x-slope)+Math.abs(camera.rotation.y-angle) > .001;
    camera.position.lerp(position,k);
    camera.rotation.set(camera.rotation.x+(slope-camera.rotation.x)*k,camera.rotation.y+(angle-camera.rotation.y)*k,0,'YXZ');
    camera.updateMatrixWorld();
    direct = false;
    return change;
  }

  function draw(dt) {
    build();
    const still = motion.matches;
    time += dt;
    const changed = cameraStep(dt);
    const clock = still ? 0 : time;
    rod.rig.visible = !state.place && !walking;
    const bait = rod.rig.visible ? rod.tick(camera,state,clock,dt,still) : null;
    coast.tick(clock,bait,['bite','reel'].includes(state.phase));
    table.tick(state,clock,still,peek);
    friend?.tick(clock,state.wave,still);
    coast.draw(renderer,camera,clock,changed || moved,!!state.place);
    renderer.render(scene,camera);
    if (shaderError) throw new Error('无法绘制水岸');
    moved = false;
  }

  function running() {
    return active && !document.hidden && !lost && canvas.isConnected;
  }

  function animate(now) {
    frame = 0;
    if (!running()) return;
    const elapsed = now-last;
    if (elapsed >= (state.sheet ? 96 : 30)) {
      last = now;
      try {
        const dt = Math.min(.082,elapsed/1000);
        advance(dt);
        draw(dt);
      } catch (error) {
        stop();
        failure(error);
        return;
      }
    }
    frame = requestAnimationFrame(animate);
  }

  function resume() {
    cancelAnimationFrame(frame);
    cancelInput();
    if (!running()) return;
    last = performance.now();
    resize();
    frame = requestAnimationFrame(animate);
  }

  function cancelInput() {
    pressed.clear();
    pointerDown = null;
    horizontal = vertical = 0;
    state.drag = 0;
    state.holding = false;
  }

  function stop() {
    active = false;
    resume();
    disposeScene();
    renderer.renderLists.dispose();
    time = walking = previousPlace = 0;
    previousPhase = '';
  }

  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || !scene || walking || state.sheet) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    aim(e);
    let hit = 'look';
    if (state.place) {
      if (ray.intersectObject(table.guest).length) hit = 'guest';
      else if (ray.intersectObjects(table.objects.filter(o => o.visible)).length) hit = 'counter';
    }
    const hold = ['heat','finish','reel'].includes(state.phase);
    if (hold) state.holding = true;
    pointerDown = { x: e.clientX, y: e.clientY, start: e.clientY, id: e.pointerId, hit, hold, phase: state.phase, moved: false };
  });
  canvas.addEventListener('pointermove', e => {
    const p = pointerDown;
    if (!p || p.id !== e.pointerId || p.hold) return;
    const dx = e.clientX-p.x, dy = e.clientY-p.y;
    if (!p.moved && Math.hypot(dx,dy) < 5) return;
    p.moved = true;
    if (p.hit === 'counter' && ['prep','season','turn','plate'].includes(state.phase)) {
      state.drag = clamp((p.start-e.clientY)/Math.min(canvas.clientHeight*.19,116));
    } else view(dx*2.24/canvas.clientHeight,dy*1.74/canvas.clientHeight);
    p.x = e.clientX;
    p.y = e.clientY;
  });
  canvas.addEventListener('pointerup', e => {
    const p = pointerDown;
    if (!p || p.id !== e.pointerId) return;
    pointerDown = null;
    const distance = state.drag;
    state.drag = 0;
    state.holding = false;
    if (p.hold || p.phase !== state.phase) return;
    if (!state.place) {
      if (!p.moved || (state.phase === 'bite' && p.start-e.clientY > 22)) act(e);
    } else if (p.hit === 'guest' && !p.moved) {
      if (['plate','thanks'].includes(state.phase)) act();
      else { state.greeted = time; greet(); }
    } else if (p.hit === 'counter' && (!p.moved || distance > .34)) act(null,distance);
  });
  canvas.addEventListener('pointercancel', cancelInput);
  canvas.addEventListener('keydown', e => {
    const key = e.key.toLowerCase();
    if (key === ' ' || key === 'enter') {
      if (!e.repeat) {
        if (['heat','finish','reel'].includes(state.phase)) state.holding = true;
        else act();
      }
    } else if (['w','a','s','d'].includes(key)) pressed.add(key);
    else if (key === 'arrowleft') view(.093,0);
    else if (key === 'arrowright') view(-.093,0);
    else if (key === 'arrowup') view(0,.076);
    else if (key === 'arrowdown') view(0,-.076);
    else if (key === 'home') reset();
    else return;
    e.preventDefault();
  });
  canvas.addEventListener('keyup', e => {
    pressed.delete(e.key.toLowerCase());
    if ([' ','Enter'].includes(e.key)) state.holding = false;
  });
  canvas.addEventListener('blur', cancelInput);
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    lost = true;
    if (!active) return;
    stop();
    failure(new Error('三维画面已中断'));
  });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; });
  document.addEventListener('visibilitychange', resume);
  new ResizeObserver(resize).observe(canvas);
  return {
    start() {
      if (lost) throw new Error('三维画面还未恢复');
      state.lure = vec(0,0,-5);
      active = true;
      reset();
      build();
      resume();
      draw(0);
    },
    cast, reset, stop, cancelInput,
    walk(dx,dz) { horizontal = dx; vertical = dz; },
  };
}
