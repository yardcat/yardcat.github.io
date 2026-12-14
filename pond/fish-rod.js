import * as T from './vendor/three-r180.js?v=2.0.0';
import { tau, vec, clamp, ease, group, mesh, oval, pot, ring, pole, bake, clearModel, modelFish } from './fish-models.js?v=1.0.0';
import { species } from './fishery.mjs?v=1.2.0';

// 从栈桥侧面抛出的线也要收回到桥头水面，避免鱼从脚下的木板里穿出来。
export function haulPoint(out, eye, lure) {
  return out.set(eye.x+(lure.x-eye.x)*.12,0,Math.min(-1.39,eye.z-2.28));
}

// 鱼竿和鱼线沿曲线重排截面，提竿、回弹和鱼挣扎时不必逐帧创建几何体。
function strand(parent, color, start, end) {
  const segments = 28, sides = 7;
  const geometry = new T.BufferGeometry();
  const vertices = new T.BufferAttribute(new Float32Array((segments+1)*sides*3), 3);
  vertices.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', vertices);
  const triangles = [];
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i*sides+j, b = i*sides+(j+1)%sides;
      triangles.push(a,b,b+sides,a,b+sides,a+sides);
    }
  }
  geometry.setIndex(triangles);
  const rope = mesh(parent, geometry, color);
  rope.material.side = T.DoubleSide;
  rope.frustumCulled = false;
  rope.castShadow = rope.receiveShadow = false;
  const delta = vec(), tangent = vec(), u = vec(), v = vec(), pos = vec(), point = vec();
  const across = vec(1, 0, 0), up = vec(0, 1, 0);
  return (a, b, bend) => {
    delta.subVectors(b, a);
    for (let i = 0; i <= segments; i++) {
      const t = i/segments;
      const r = start+(end-start)*t;
      pos.lerpVectors(a,b,t).addScaledVector(bend, 4*t*(1-t));
      tangent.copy(delta).addScaledVector(bend,4-8*t).normalize();
      u.crossVectors(tangent, Math.abs(tangent.x) < .96 ? across : up).normalize();
      v.crossVectors(tangent,u);
      for (let j = 0; j < sides; j++) {
        const angle = j*tau/sides;
        point.copy(pos).addScaledVector(u, Math.cos(angle)*r).addScaledVector(v, Math.sin(angle)*r);
        vertices.setXYZ(i*sides+j,point.x,point.y,point.z);
      }
    }
    vertices.needsUpdate = true;
    if (!rope.material.isMeshBasicMaterial) geometry.computeVertexNormals();
  };
}

function gripModel(root) {
  const hand = group(root);
  const tan = 0xe6a275, cuff = 0x225652, brass = 0xf6b950;
  pole(hand, cuff, [.153, -.23, .23], [0, -.055, .02], .12, .081, 16);
  pole(hand, 0xffda8b, [.04, -.101, .078], [.02, -.078, .056], .087, .087, 16);
  oval(hand, tan, .025, -.018, .018, .075, .077, .074);
  pole(hand, 0x512e20, [0, -.139, .163], [0, .113, -.193], .029, .023, 16);
  for (let i = 0; i < 4; i++) {
    oval(hand, 0xffbe8a, -.029, .024-i*.017, -.055+i*.031, .043, .022, .02, 14).rotation.x = .5;
  }
  oval(hand, 0xffc795, .015, .052, -.037, .028, .028, .073, 16).rotation.y = .58;
  for (let i = 0; i < 4; i++) {
    const v = i*.017;
    pole(hand, i === 1 ? 0x285550 : brass, [0,.066+v*.68,-.128-v], [0,.077+v*.68,-.145-v], .026, .025, 14);
  }
  pole(hand, 0x2b3e40, [0, 0, -.17], [0,.081,-.148], .015);
  pot(hand, 0x204347, -.016, -.015, -.172, .062,.062,.064,20).rotation.z = 1.571;
  pot(hand, brass, -.047, -.015, -.172, .057,.057,.012,20).rotation.z = 1.571;
  bake(hand);
  const crank = group(hand, -.062, -.015, -.172);
  pole(crank, brass,[0,0,0],[-.024,.068,0],.009);
  oval(crank, 0x37251c, -.047, .068, 0, .032, .013, .013);
  bake(crank);
  return { hand, crank };
}

export function createRod(scene, levels) {
  const rig = group(scene);
  const { hand, crank } = gripModel(rig);
  const shaft = strand(rig, [0xca842b,0x792a23,0x1c746e,0xe6ad34][levels[0]-1], .021, .006);
  const line = strand(rig, new T.MeshBasicMaterial({ color: [0xfff7de,0xfffffa,0xbefaff,0xffe988][levels[1]-1] }), .0028, .0046);
  const joints = Array.from({ length: 5 }, () => {
    const guide = group(rig);
    pot(guide, 0x322d27, 0, 0, 0, 1.07, 1.07, 2.7, 10);
    pot(guide, 0xffc050, 0, .95, 0, 1.16, 1.16, .52, 10);
    ring(guide, 0xb6803c, 0, 0, -1.9, 1.08, .33, 10);
    bake(guide, false);
    return guide;
  });
  const float = group(rig);
  oval(float, 0xf03819, 0, .073, 0, .056, .126, .056, 18);
  pot(float, 0xffefaf, 0, .1, 0, .054, .058, .047);
  pot(float, 0x2a3440, 0, .226, 0, .018, .021, .11);
  pot(float, 0xffdc42, 0, .27, 0, .017, .017, .065);
  oval(float, 0xff3214, 0, .337, 0, .032, .064, .032);
  bake(float);
  const rings = [0, 1].map(() => {
    const shape = ring(rig, new T.MeshBasicMaterial({ color: 0xfffae2, transparent: true, depthWrite: false }), 0, 0, 0, 1, .019);
    shape.renderOrder = 2;
    return shape;
  });
  const spray = Array.from({ length: 11 }, () => oval(rig, 0xb9fafa, 0, 0, 0, .01, .02, .01, 7));
  const prize = group(rig);
  let caught;
  let lastId;
  let wind = 0;
  const butt = vec(), tip = vec(), bend = vec(), thread = vec(), upper = vec(), normal = vec(), axis = vec(0,1,0);
  const origin = vec(), target = vec();
  const bait = vec();

  function tick(camera, state, time, dt, still) {
    const { phase, age, tension, progress, holding, result, lure } = state;
    const pulling = phase === 'reel';
    const landed = phase === 'landed';
    const hooked = pulling || phase === 'bite' || phase === 'saving';
    const flying = phase === 'air';
    const cast = flying ? clamp(age/.66) : 1;
    const power = hooked ? .49+tension*.51 : 0;
    const lift = flying && !still ? Math.sin(cast*tau)*.73 : 0;
    const bob = still ? 0 : .009*Math.sin(time*1.73);
    const shake = (still ? 0 : power)*Math.sin(time*19);
    const halfY = Math.tan(camera.fov*Math.PI/360);
    const halfX = Math.min(.99, halfY*camera.aspect);
    hand.position.set(.63*.59*halfX, (-.61+.14*lift+.13*power)*halfY*.59+bob, -.59);
    camera.localToWorld(hand.position);
    hand.quaternion.copy(camera.quaternion);
    hand.rotateX(-.32+lift*.44+power*.21);
    hand.rotateY(.17);
    hand.localToWorld(butt.set(0, .109, -.186));
    if (pulling && (holding || state.relaxed)) wind += dt*11.4;
    crank.rotation.x = wind;
    tip.set(halfX*(landed ? .67 : .38)*2.45, (.29+lift+.13*power+.04*shake)*halfY*2.45+bob*4, -2.45);
    camera.localToWorld(tip);
    bend.set(-.046, .054+.29*power+.14*lift, -.049).applyQuaternion(camera.quaternion);
    shaft(butt, tip, bend);
    joints.forEach((part,i) => {
      const t = [.08,.39,.67,.87,1][i];
      part.position.lerpVectors(butt,tip,t).addScaledVector(bend,4*t*(1-t));
      part.quaternion.setFromUnitVectors(axis,normal.subVectors(tip,butt).addScaledVector(bend,4-8*t).normalize());
      part.scale.setScalar(.022-.015*t);
    });
    const live = flying || phase === 'wait' || hooked;
    bait.copy(lure);
    bait.x += power*.18*Math.sin(time*5.6);
    if (pulling || phase === 'saving') {
      haulPoint(target,camera.position,lure);
      target.y = 0;
      bait.lerp(target, progress);
    }
    const idle = !live && !landed;
    origin.copy(tip);
    origin.y = Math.max(.17,origin.y-.85);
    if (idle) bait.copy(origin);
    if (flying) {
      bait.lerpVectors(origin, lure, cast);
      bait.y += 3.93*cast*(1-cast);
    }
    const sink = hooked ? -.254+.052*shake : 0;
    float.position.copy(bait);
    float.position.y += idle ? bob : sink+bob*1.7;
    float.rotation.z = idle ? bob*6 : .065+.25*shake;
    float.visible = !landed;
    thread.copy(float.position);
    thread.y += .355;
    if (landed) {
      if (lastId !== result.id) {
        clearModel(prize);
        caught = modelFish(prize, species[result.id]);
        lastId = result.id;
      }
      const p = still ? 1 : ease(age/.79);
      target.set(0, .065+bob, -1.13);
      camera.localToWorld(target);
      haulPoint(origin,camera.position,lure);
      origin.y = .06;
      prize.position.lerpVectors(origin,target,p);
      prize.position.y += .61*Math.sin(Math.PI*p);
      prize.quaternion.copy(camera.quaternion);
      prize.rotateY(state.spin+(still ? 0 : .25*Math.sin(time*1.7)));
      prize.rotateZ(-1.16+.98*p+.036*Math.sin(time*4));
      prize.scale.setScalar(Math.min(.92, halfX*1.39));
      caught.tail.rotation.y = still ? 0 : Math.sin(time*9)*.38;
      prize.localToWorld(thread.set(-.49,0,0));
    }
    prize.visible = landed;
    line(tip,thread,upper.set(.014, hooked || landed || idle ? -.005 : -.21, 0));
    const splashing = phase === 'bite' || pulling || phase === 'wait' || phase === 'saving';
    rings.forEach((shape,i) => {
      shape.visible = splashing;
      const t = (time*(hooked ? 1.91 : .68)+i*.5)%1;
      shape.position.set(bait.x,.045,bait.z);
      shape.scale.setScalar(.105+t*(hooked ? .68 : .43));
      shape.material.opacity = (1-t)*.96;
    });
    spray.forEach((part,i) => {
      part.visible = !still && (hooked || (phase === 'wait' && age < .45) || (landed && age < .46));
      if (!part.visible) return;
      const t = (age*2.17 + (hooked ? i*.37 : 0))%1;
      const center = landed ? origin : bait;
      part.position.set(center.x+Math.cos(i*7)*t*.62, (1.1+i*.11)*t*(1-t), center.z+Math.sin(i*7)*t*.49);
      part.scale.set(.026, .048, .026).multiplyScalar(1-t*.68);
    });
    return splashing ? bait : null;
  }
  return { rig, tick };
}
