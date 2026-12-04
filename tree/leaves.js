import { paintGinkgoLeaf, leafPalettes } from './tree-art.js?v=3.0.0';

const GROUND_TARGET = { growing: 0, flowering: 12, fruiting: 34 };
const RATE = { growing: .04, flowering: .42, fruiting: .8 };
const BURST = { growing: 3, flowering: 7, fruiting: 13 };
const MAX_GROUND = 62;

// 落叶图层：飘落中的叶子 + 落在地面的叶子 + 阵风
export function createLeafLayer(canvas, scene, tree) {
  const context = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 1;
  let height = 1;
  let dpr = 1;
  let phase = 'growing';
  let wind = 0;
  let windTarget = 0;
  let nextGust = 4 + Math.random() * 4;
  let spawnCredit = 0;
  let last = performance.now();
  let clock = 0;
  const falling = [];
  const ground = [];
  let onGust = () => {};

  function resize() {
    const box = scene.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1);
    width = box.width;
    height = box.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  function treeBox() {
    const sceneBox = scene.getBoundingClientRect();
    const box = tree.getBoundingClientRect();
    return {
      left: box.left - sceneBox.left,
      top: box.top - sceneBox.top,
      width: box.width,
      height: box.height,
    };
  }

  function pick(colors) {
    return colors[1 + Math.floor(Math.random() * (colors.length - 1))];
  }

  function groundPoint() {
    const box = treeBox();
    const baseY = box.top + box.height * (506 / 540);
    const x = box.left + box.width * (.5 + (Math.random() - .5) * .62);
    const y = baseY + (Math.random() - .25) * height * .07;
    return [x, y];
  }

  function addGround(x, y, color, size = 7 + Math.random() * 4, rotation = Math.random() * 6.28) {
    ground.push({ nx: x / width, ny: y / height, size, rotation, color });
    if (ground.length > MAX_GROUND) ground.shift();
  }

  function spawn(count, fromX) {
    const box = treeBox();
    const palette = leafPalettes[phase];
    for (let i = 0; i < count; i += 1) {
      const [, landingY] = groundPoint();
      falling.push({
        x: fromX ?? box.left + box.width * (.2 + Math.random() * .6),
        y: box.top + box.height * (.16 + Math.random() * .4),
        landingY,
        size: 7 + Math.random() * 5,
        rotation: Math.random() * 6.28,
        spin: (Math.random() - .5) * 2.4,
        fall: 28 + Math.random() * 30,
        sway: 8 + Math.random() * 17,
        freq: 1.2 + Math.random() * 1.6,
        offset: Math.random() * 6.28,
        drift: .5 + Math.random() * .8,
        color: pick(palette),
      });
    }
  }

  function setPhase(next) {
    if (next === phase && ground.length) return;
    const previous = phase;
    phase = next;
    if (previous === 'fruiting' && next === 'growing') ground.length = 0;
    const palette = leafPalettes[phase];
    while (ground.length < GROUND_TARGET[phase]) {
      const [x, y] = groundPoint();
      addGround(x, y, pick(palette));
    }
  }

  function gust(strength = 1) {
    if (motion.matches) return;
    windTarget = 150 * strength;
    spawn(Math.round(BURST[phase] * strength));
    onGust(strength);
  }

  function burstAt(x, y) {
    if (motion.matches) return;
    const count = Math.max(4, BURST[phase]);
    spawn(count, x);
    for (const leaf of falling.slice(-count)) leaf.y = y + (Math.random() - .5) * 24;
  }

  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    clock += dt;
    if (motion.matches) falling.length = 0;
    else {
      nextGust -= dt;
      if (nextGust <= 0) {
        gust(.6 + Math.random() * .8);
        nextGust = 9 + Math.random() * 9;
      }
      windTarget *= Math.pow(.35, dt);
      wind += (windTarget - wind) * Math.min(1, dt * 3);
      spawnCredit += RATE[phase] * dt;
      if (spawnCredit >= 1) { spawn(Math.floor(spawnCredit)); spawnCredit %= 1; }
    }

    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    for (const leaf of ground) {
      paintGinkgoLeaf(context, leaf.nx * width, leaf.ny * height, leaf.size, leaf.rotation, leaf.color, false);
    }
    for (let i = falling.length - 1; i >= 0; i -= 1) {
      const leaf = falling[i];
      leaf.y += (leaf.fall + wind * .12) * dt;
      leaf.x += (wind * leaf.drift + Math.cos(clock * leaf.freq + leaf.offset) * leaf.sway) * dt;
      leaf.rotation += (leaf.spin + wind * .01) * dt;
      if (leaf.y >= leaf.landingY) {
        falling.splice(i, 1);
        if (leaf.x > 0 && leaf.x < width) addGround(leaf.x, leaf.landingY, leaf.color, leaf.size, leaf.rotation);
        continue;
      }
      if (leaf.x < -30 || leaf.x > width + 30) { falling.splice(i, 1); continue; }
      paintGinkgoLeaf(context, leaf.x, leaf.y, leaf.size, leaf.rotation, leaf.color);
    }
    requestAnimationFrame(frame);
  }

  new ResizeObserver(resize).observe(scene);
  resize();
  requestAnimationFrame(frame);

  return {
    setPhase,
    gust,
    burstAt,
    onGust(callback) { onGust = callback; },
  };
}
