import { bake, box, cord, cylinder, group, light, oval, paint, ring, tau } from './model.js?v=1.0.3';
import { SAFE, SHELF, FINGERS, TIP, WINCH, fingerAngle } from './physics.mjs?v=1.3.0';

const steel = paint(0xd8e3ed, .176, .82);
const rubber = paint(0x352830, .48, .15);
const brass = paint(0xffc56a, .23, .67);
const enamel = paint(0xe73d4b, .23, .22);

function finger(head, angle) {
  const axis = group(head);
  axis.rotation.y = angle;
  const arm = group(axis, .12, -.015, 0);
  const tip = [TIP.x, TIP.y, 0];
  cord(arm, steel, [[0, 0, 0], [.18, -.166, 0], [.445, -.565, 0], [.448, -.9, 0],
    [.336, -1.125, 0], tip], .042, 28);
  cord(arm, rubber, [[.412, -1.005, 0], [.336, -1.125, 0], tip], TIP.radius);
  oval(arm, rubber, ...tip, TIP.radius, TIP.radius, TIP.radius, 12);
  cylinder(arm, steel, 0, 0, 0, .087, .087, .128).rotation.x = Math.PI / 2;
  cylinder(arm, brass, 0, 0, 0, .044, .044, .151).rotation.x = Math.PI / 2;
  bake(arm);
  arm.children.forEach(part => { part.castShadow = true; });
  return arm;
}

export function createClaw(scene) {
  const rail = group(scene);
  for (const s of [-1, 1]) {
    cylinder(rail, steel, 0, 4.871, s * .145, .051, .051, 5.855, 20).rotation.z = Math.PI / 2;
    box(rail, steel, s * 2.9, 4.865, 0, .263, .224, .623, .04);
    box(rail, rubber, s * 2.901, 4.721, 0, .173, .068, .361, .027);
  }
  bake(rail);
  const trolley = group(rail);
  box(trolley, steel, 0, 4.833, 0, .914, .328, .576, .074);
  box(trolley, enamel, 0, 4.798, .27, .814, .221, .075, .031);
  for (const s of [-1, 1]) oval(trolley, brass, s * .321, 4.8, .314, .031, .031, .02, 12);
  cylinder(trolley, rubber, 0, WINCH, 0, .163, .12, .112);
  bake(trolley);

  // 钢索、弹簧线和爪头共用卷扬机下方的支点，摆动时不会拉断连接处。
  const hanger = group(trolley, 0, WINCH, 0);
  const wire = cylinder(hanger, rubber, 0, 0, 0, .031, .031, 1, 10);
  const spiral = [];
  for (let i = 0; i <= 96; i++) {
    const t = i / 96, a = t * tau * 12;
    spiral.push([-.165 - .35 * Math.sin(Math.PI * t) + .053 * Math.sin(a), -t, .054 * Math.cos(a)]);
  }
  const spring = cord(hanger, rubber, spiral, .023, 216);
  spring.position.y = .04;
  const head = group(hanger);
  cylinder(head, steel, 0, .176, 0, .201, .211, .32, 40);
  cylinder(head, steel, 0, .356, 0, .149, .195, .069);
  for (const y of [.043, .306]) ring(head, brass, 0, y, 0, .205, .023);
  ring(head, rubber, 0, .238, 0, .2, .012);
  bake(head);
  const fingers = FINGERS.map(f => finger(head, f.angle));
  const marker = group(scene);
  const aim = light(0x49ffbc);
  ring(marker, aim, 0, 0, 0, .25, .021);
  ring(marker, light(0xfffbe4), 0, .002, 0, .289, .009);
  oval(marker, aim, 0, 0, 0, .038, .038, .038, 12);
  const ray = light(0xfffbd7);
  ray.transparent = true;
  ray.opacity = .52;
  ray.depthWrite = false;
  const beam = cylinder(marker, ray, 0, 0, 0, .008, .008, 1, 6);

  return function update(state) {
    const { x, y, z, swing } = state.claw;
    rail.position.z = z;
    trolley.position.x = x;
    hanger.rotation.set(swing.pitch, 0, swing.roll);
    head.position.y = y - WINCH;
    wire.scale.y = WINCH - y - .35;
    wire.position.y = -wire.scale.y * .5;
    spring.scale.y = WINCH + spring.position.y - y - .195;
    fingers.forEach((arm, i) => { arm.rotation.z = fingerAngle(state.claw, FINGERS[i]); });
    marker.visible = state.phase === 'aim';
    if (!marker.visible) return;
    const hit = state.target();
    aim.color.set(hit && hit.offset <= SAFE ? 0x04f59e : 0xffa71f);
    const floor = z < SHELF.edge ? SHELF.height : 0;
    marker.position.set(x, hit ? hit.toy.y + .739 : floor + .141, z);
    beam.scale.y = Math.max(.01, y - marker.position.y - .492);
    beam.position.y = beam.scale.y / 2;
  };
}
