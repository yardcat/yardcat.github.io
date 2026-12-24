import * as T from '../pond/vendor/three-r180.js?v=2.0.0';
import { bake, box, cylinder, group, light, mesh, oval, paint, panel, ring, tau, texture } from './model.js?v=1.0.3';
import { mascot } from './dolls.js?v=1.3.0';
import { BIN, SHELF } from './physics.mjs?v=1.3.0';

const red = paint(0xe53448, .23, .26);
const cherry = paint(0xa62139, .27, .25);
const vanilla = paint(0xffe4bd, .34);
const mint = paint(0x80ccbc, .29, .23);
const gold = paint(0xffb545, .25, .55);
const chrome = paint(0xe8dfdd, .19, .82);
const black = paint(0x321e2b, .45, .26);
const led = light(0xfff8d8);
const font = '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif';

function star(parent, x, y, z, r, angle = 0) {
  const vertices = [], uv = [];
  const point = i => {
    const a = Math.PI / 2 + i * tau / 10 + angle;
    const d = i % 2 ? r * .53 : r;
    return [x + d * Math.cos(a), y + d * Math.sin(a), z];
  };
  for (let i = 0; i < 10; i++) {
    vertices.push(x, y, z + r * .4, ...point(i), ...point(i + 1));
    uv.push(0, 0, 0, 0, 0, 0);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  mesh(parent, geo, gold, 0, 0, 0);
}

function bolt(root, x, y, z) {
  oval(root, chrome, x, y, z, .043, .043, .024, 12);
  box(root, black, x, y, z + .023, .048, .008, .004).rotation.z = .67;
}

function paw(root, x, y, z, tilt) {
  const stamp = group(root, x, y, z);
  stamp.rotation.z = tilt;
  oval(stamp, red, 0, -.053, 0, .131, .101, .019);
  for (const i of [-1.5, -.5, .5, 1.5]) {
    oval(stamp, red, i * .105, .147 - i * i * .035, 0, .043, .058, .017, 12).rotation.z = -i * .3;
  }
}

function titleMap() {
  return texture(1280, 260, (ctx, w, h) => {
    ctx.font = '900 185px ' + font;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 20;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [...'沙沙娃娃机'].forEach((char, i) => {
      const x = w / 2 + (i - 2) * 234, y = h / 2;
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#962539';
      ctx.lineWidth = 26;
      ctx.strokeText(char, x, y + 11);
      ctx.shadowColor = '#ffb02b';
      ctx.shadowBlur = 13;
      ctx.strokeStyle = '#ffb359';
      ctx.lineWidth = 18;
      ctx.strokeText(char, x, y);
      ctx.fillStyle = ctx.strokeStyle = '#fff6d1';
      ctx.lineWidth = 6;
      ctx.strokeText(char, x, y);
      ctx.fillText(char, x, y);
    });
  });
}

function marquee(root, chase) {
  box(root, red, 0, 5.73, 2.02, 6.42, 1.2, .68, .33);
  box(root, gold, 0, 5.73, 2.25, 6.25, 1.095, .29, .14);
  box(root, mint, 0, 5.73, 2.287, 6.17, 1.035, .285, .14);
  box(root, cherry, .605, 5.73, 2.39, 3.94, .86, .177, .085);
  box(root, red, .605, 5.73, 2.446, 3.87, .803, .093, .046);
  panel(root, titleMap(), .605, 5.73, 2.499, 3.914, .806);
  const cat = mascot(root);
  cat.position.set(-2.018, 5.595, 2.534);
  cat.rotation.z = .14;
  cat.scale.setScalar(1.08);
  star(root, -2.803, 5.687, 2.463, .196, .21);
  star(root, 2.787, 5.741, 2.46, .205, -.14);
  const halo = texture(64, 64, ctx => {
    const halo = ctx.createRadialGradient(32, 32, 3, 32, 32, 31);
    halo.addColorStop(0, '#ffffdd');
    halo.addColorStop(.27, '#ffc8599a');
    halo.addColorStop(1, '#ff850000');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 64, 64);
  });
  const glows = group(root);
  for (const s of [-1, 1]) {
    for (let i = -8; i <= 8; i++) {
      const x = i * .34, y = 5.73 + .489 * s;
      oval(root, gold, x, y, 2.411, .073, .073, .053, 12);
      oval(root, chase[(i + 8 + (s === 1 ? 0 : 1)) % 3], x, y, 2.449, .057, .057, .056, 12);
      panel(glows, halo, x, y, 2.512, .287, .287);
    }
  }
  for (const part of glows.children) part.material = glows.children[0].material;
}

function glassMap() {
  return texture(512, 512, ctx => {
    const edges = ctx.createLinearGradient(0, 0, 512, 0);
    edges.addColorStop(0, '#ffdcc98c');
    edges.addColorStop(.044, '#ffe1db27');
    edges.addColorStop(.14, '#ffffff00');
    edges.addColorStop(.89, '#ffffff00');
    edges.addColorStop(.988, '#daeeff38');
    edges.addColorStop(1, '#ffead482');
    ctx.fillStyle = edges;
    ctx.fillRect(0, 0, 512, 512);
    const sheen = ctx.createLinearGradient(0, 0, 512, 300);
    for (const [at, alpha] of [[0, 0], [.14, 0], [.143, .105], [.195, .015],
      [.205, .12], [.22, 0], [.7, 0], [.737, .07], [.84, .015], [1, .17]]) {
      sheen.addColorStop(at, 'rgba(255,255,255,' + alpha + ')');
    }
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 512, 512);
  });
}

function prizeChute(root) {
  const { x, z } = BIN;
  // 分块铺地板，给落奖口保留一个真实的通道。
  box(root, 0xf8929d, 0, -.067, -.705, 6.16, .134, 2.79);
  box(root, 0xf8929d, .705, -.067, 1.395, 4.75, .134, 1.41);
  box(root, 0xee889c, 0, SHELF.height / 2, (SHELF.edge - 2.1) / 2, 6.16, SHELF.height, 2.1 + SHELF.edge, .064);
  const acrylic = new T.MeshStandardMaterial({
    color: 0xffded6, roughness: .16, transparent: true, opacity: .21, depthWrite: false,
  });
  box(root, acrylic, x, .44, .69, 1.32, .88, .033);
  box(root, acrylic, -1.67, .44, z, .033, .88, 1.34);
  box(root, acrylic, x, .44, 2.03, 1.32, .88, .033);
  for (const edge of [.69, 2.03]) {
    box(root, led, x, .88, edge, 1.32, .022, .022);
    box(root, led, -1.67, .44, edge, .022, .88, .022);
  }
  box(root, led, -1.67, .88, z, .022, .022, 1.34);
  box(root, red, x, .465, 2.061, .161, .35, .026, .012);
  cylinder(root, red, x, .277, 2.061, .27, .017, .248, 3).scale.z = .112;
}

function chamber(root) {
  box(root, red, 0, 5.21, 0, 6.39, .291, 4.39, .126);
  box(root, vanilla, 0, 5.067, 0, 6.159, .079, 4.161, .035);
  box(root, gold, 0, 5.092, 2.187, 6.25, .044, .041);
  box(root, led, 0, 5.047, 2.174, 5.86, .044, .057);
  box(root, red, 0, -.035, 2.14, 6.35, .155, .157, .057);
  box(root, chrome, 0, .058, 2.114, 6.22, .053, .082);
  const backdrop = texture(256, 512, ctx => {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#80c7be');
    g.addColorStop(.45, '#b9efd8');
    g.addColorStop(1, '#fff0c3');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 512);
  });
  box(root, new T.MeshStandardMaterial({ map: backdrop, roughness: .88 }), 0, 2.5, -2.129, 6.13, 5.11, .09);
  for (const [x, y, r] of [[-2.49, 3.14, .17], [-1.44, 3.945, .13], [2.13, 3.77, .225],
    [1.5, 2.96, .105], [-1.94, 2.69, .093], [2.61, 2.39, .145]]) {
    star(root, x, y, -2.052, r, .18 * x);
  }
  const reflections = glassMap();
  panel(root, reflections, 0, 2.535, 2.138, 6.08, 4.97, .64);
  for (const s of [-1, 1]) {
    panel(root, reflections, 3.106 * s, 2.51, 0, 4.18, 5, .91).rotation.y = s * Math.PI / 2;
    box(root, red, 3.096 * s, 2.5, 2.097, .198, 5.241, .213, .069);
    box(root, chrome, 3.009 * s, 2.5, 2.16, .065, 5.11, .113, .027);
    box(root, led, 2.948 * s, 2.5, 2.085, .03, 5.04, .078);
    box(root, red, 3.073 * s, 2.5, -2.087, .217, 5.24, .193, .064);
    box(root, led, 2.972 * s, 2.5, -1.987, .055, 5.014, .086);
    box(root, led, s * 1.676, 5.014, -.041, 1.6, .035, 3.373);
    box(root, chrome, 2.905 * s, 4.882, 0, .122, .143, 3.998, .04);
    for (const y of [.71, 4.28]) {
      cylinder(root, chrome, s * 3.088, y, 2.225, .084, .084, .443);
      for (const edge of [-1, 1]) {
        cylinder(root, gold, s * 3.088, y + edge * .176, 2.225, .089, .089, .019);
      }
      bolt(root, 3.088 * s, y, 2.306);
    }
  }
  prizeChute(root);
}

function sidePanel(root, side) {
  const wall = group(root, side * 3.165, -1.744, .233);
  wall.rotation.y = side * Math.PI / 2;
  box(wall, vanilla, 0, 0, 0, 4.695, 2.096, .07, .033);
  box(wall, red, side * .233, 1.336, 0, 4.244, .754, .071, .035);
  box(wall, gold, side * .233, 1.643, .044, 4.212, .026, .024);
  box(wall, mint, 0, .907, .039, 4.62, .118, .023);
  box(wall, mint, 0, -.862, .039, 4.62, .05, .023);
  const badge = group(wall, -.79 * side, 0, .061);
  cylinder(badge, mint, 0, 0, 0, .647, .647, .067, 48).rotation.x = Math.PI / 2;
  cylinder(badge, vanilla, 0, 0, .046, .547, .547, .054, 48).rotation.x = Math.PI / 2;
  const print = group(badge, 0, 0, .077);
  paw(print, 0, 0, 0, side * .26);
  print.scale.setScalar(1.97);
  star(wall, -1.686 * side, .352, .071, .158, .3);
  star(wall, -.008 * side, -.304, .071, .106, -.3);
  for (let i = 0; i < 5; i++) {
    box(wall, cherry, side * 1.259, -.324 + .146 * i, .048, 1.113, .062, .044, .022);
  }
  for (const x of [-2.136, 2.136]) for (const y of [-.665, .66]) bolt(wall, x, y, .041);
}

function base(root, prizeLight) {
  box(root, red, 0, -2.889, .21, 6.41, .251, 4.981, .114);
  box(root, vanilla, 0, -1.437, -.854, 6.307, 2.73, 2.566, .096);
  box(root, cherry, -.755, -2.01, .503, 3.788, 1.64, .149);
  box(root, 0xe58490, -.755, -2.747, 1.569, 3.8, .12, 2.162, .046);
  box(root, vanilla, -2.905, -1.751, 1.525, .507, 2.1, 2.34, .102);
  box(root, vanilla, 2.139, -1.751, 1.525, 2.037, 2.1, 2.34, .101);
  box(root, vanilla, -.761, -.971, 2.591, 4.027, .55, .178, .078);
  for (const s of [-1, 1]) sidePanel(root, s);
  box(root, vanilla, -.761, -2.76, 1.569, 4.037, .109, 2.209);
  const window = group(root, -.76, -1.99, 2.686);
  for (const s of [-1, 1]) {
    box(window, mint, s * 1.878, 0, 0, .143, 1.53, .113, .052);
    box(window, mint, 0, s * .738, 0, 3.854, .128, .114, .05);
    box(window, chrome, s * 1.789, 0, .012, .045, 1.418, .071);
    box(window, chrome, 0, s * .661, .014, 3.616, .043, .069);
    cylinder(window, chrome, 1.13 * s, .642, .074, .076, .076, .375).rotation.z = Math.PI / 2;
    box(window, prizeLight, s * 1.689, 0, -.423, .033, 1.383, .054);
    box(root, cherry, s * 3.112, -1.891, 2.591, .111, 1.844, .115, .055);
  }
  box(window, prizeLight, 0, -.645, -.207, 3.415, .044, .05);
  panel(window, glassMap(), 0, 0, .055, 3.547, 1.298);
  box(window, gold, 0, -.591, .088, .75, .044, .05, .021);
  paw(root, -2.881, -1.65, 2.708, .39);
  paw(root, 2.789, -2.44, 2.705, -.34);
  star(root, -2.871, -2.368, 2.709, .128, .2);
  star(root, 2.787, -1.596, 2.709, .122, -.18);
  box(root, chrome, 1.982, -1.983, 2.712, .931, 1.477, .131, .065);
  box(root, black, 1.982, -1.983, 2.783, .73, 1.251, .063, .031);
  box(root, chrome, 1.982, -1.986, 2.824, .681, 1.192, .049, .024);
  box(root, black, 1.982, -1.728, 2.851, .091, .464, .031, .014);
  box(root, cherry, 1.982, -2.366, 2.853, .084, .22, .026, .012);
  box(root, chrome, 1.982, -2.141, 2.929, .394, .16, .192, .069);
  for (const x of [1.603, 2.361]) for (const y of [-1.35, -2.619]) bolt(root, x, y, 2.783);
}

function timer(deck) {
  const map = texture(384, 202, () => {});
  const ctx = map.image.getContext('2d');
  const screen = panel(deck, map, 0, .177, 0, 1.045, .566);
  screen.rotation.x = -Math.PI / 2;
  const bars = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgecd', 'abc', 'abcdefg', 'abcdfg'];
  const strokes = [[7, 0, 71, 0], [78, 7, 78, 67], [78, 81, 78, 141],
    [7, 148, 71, 148], [0, 81, 0, 141], [0, 7, 0, 67], [7, 74, 71, 74]];
  let last;
  return seconds => {
    if (seconds === last) return;
    last = seconds;
    ctx.clearRect(0, 0, 384, 202);
    ctx.lineWidth = 13;
    ctx.shadowColor = seconds <= 5 ? '#ff3014' : '#ff7800';
    [...String(seconds).padStart(2, '0')].forEach((digit, n) => {
      const x = 92 + n * 122;
      strokes.forEach(([x1, y1, x2, y2], i) => {
        const lit = bars[digit].includes('abcdefg'[i]);
        ctx.strokeStyle = lit ? (seconds <= 5 ? '#ff7250' : '#ffda69') : '#55252a';
        ctx.shadowBlur = lit ? 17 : 0;
        ctx.beginPath();
        ctx.moveTo(x + x1, 27 + y1);
        ctx.lineTo(x + x2, 27 + y2);
        ctx.stroke();
      });
    });
    map.needsUpdate = true;
  };
}

function consoleDeck(parent) {
  const deck = group(parent, 0, -.565, 2.735);
  deck.rotation.x = .56;
  const plate = group(deck);
  box(plate, cherry, 0, -.207, 0, 6.5, .193, 1.55, .096);
  box(plate, red, 0, -.099, 0, 6.612, .303, 1.654, .15);
  box(plate, gold, 0, .035, 0, 6.318, .112, 1.386, .056);
  box(plate, mint, 0, .061, 0, 6.232, .099, 1.311, .049);
  for (const x of [-2.973, 2.973]) {
    for (const z of [-.493, .493]) oval(plate, chrome, x, .114, z, .054, .023, .054, 12);
  }
  box(plate, chrome, 0, .114, 0, 1.245, .093, .784, .045);
  box(plate, black, 0, .139, 0, 1.129, .066, .663, .032);
  const display = timer(deck);
  const left = group(plate, -1.862, .111, 0);
  cylinder(left, chrome, 0, .025, 0, .313, .339, .05, 40);
  cylinder(left, black, 0, .063, 0, .256, .302, .058, 40);
  for (let i = 0; i < 3; i++) ring(left, black, 0, .082 + i * .043, 0, .201 - i * .041, .039);
  for (let i = 0; i < 4; i++) {
    const arrow = group(left);
    arrow.rotation.y = i * Math.PI / 2;
    const triangle = cylinder(arrow, led, 0, .014, i % 2 ? .605 : .489, .13, .131, .028, 3);
    triangle.scale.z = .83;
  }
  const anchor = group(deck, -1.862, .24, 0);
  const stick = group(anchor);
  cylinder(stick, chrome, 0, .185, 0, .061, .073, .4);
  ring(stick, gold, 0, .31, 0, .078, .024);
  oval(stick, paint(0xee1c32, .135, .28), 0, .507, 0, .264, .264, .264, 36);
  const right = group(plate, 1.862, .111, 0);
  cylinder(right, chrome, 0, .048, 0, .602, .627, .098, 64);
  ring(right, gold, 0, .108, 0, .538, .052);
  ring(right, led, 0, .144, 0, .524, .028);
  const button = group(deck, 1.862, .213, 0);
  const cap = new T.MeshStandardMaterial({
    color: 0xffb62b, emissive: 0xff9212, emissiveIntensity: .2, roughness: .24,
  });
  cylinder(button, cap, 0, .071, 0, .491, .498, .139, 64);
  ring(button, cap, 0, .135, 0, .428, .062);
  cylinder(button, cap, 0, .163, 0, .432, .439, .071, 64);
  const label = texture(416, 236, (ctx, w, h) => {
    ctx.font = '900 177px ' + font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7;
    ctx.fillStyle = ctx.strokeStyle = '#8e301f';
    ctx.strokeText('抓取', w / 2, h / 2);
    ctx.fillText('抓取', w / 2, h / 2);
  });
  panel(button, label, 0, .203, 0, .783, .464).rotation.x = -Math.PI / 2;
  bake(plate);
  return { anchor, button, stick, display, cap };
}

export function createMachine(scene) {
  const cabinet = group(scene);
  const chase = [light(0xffefab), light(0xfff6dd), light(0xffd78a)];
  const prizeLight = light(0xffb4a2);
  base(cabinet, prizeLight);
  chamber(cabinet);
  marquee(cabinet, chase);
  bake(cabinet);
  const { anchor, button, stick, display, cap } = consoleDeck(scene);
  function update(state, time, dx, dz) {
    const cycle = Math.floor(time * (state.flash ? 10 : 3));
    chase.forEach((bulb, i) => {
      bulb.color.set((cycle + i) % 3 === 0 ? 0xffc05b : state.flash ? 0xafffea : 0xfff6d9);
    });
    prizeLight.color.set(state.prize ? 0xffed86 : 0xffad9d);
    stick.rotation.z = -.595 * dx;
    stick.rotation.x = .595 * dz - .19;
    button.position.y = state.phase === 'lower' ? .116 : .213;
    cap.emissiveIntensity = state.phase === 'aim' ? .21 + .089 * Math.sin(3 * time) : .08;
    display(state.seconds);
  }
  return { anchor, button, update };
}
