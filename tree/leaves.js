import {
  paintGinkgoLeaf, paintMapleLeaf, paintCherryPetal, paintGoldTreasure, paintGoldenApple, paintGinsengFruit, paintTreasureLeaf,
  leafPalettes, maplePalettes, cherryPalette, ginsengPalette, treasureTrees, treasureSeasons,
} from './tree-art.js?v=3.4.1';

import { createFrameClock, isPaused } from './scene-motion.js?v=1.0.0';

const GROUND_TARGET = { growing: 0, flowering: 12, fruiting: 34 };
const RATE = { growing: .04, flowering: .42, fruiting: .8 };
const BURST = { growing: 3, flowering: 7, fruiting: 13 };
const MAX_GROUND = 62;

// 落叶图层：飘落中的叶子 + 落在地面的叶子 + 阵风
export function createLeafLayer(canvas, groundCanvas, scene, tree) {
  const context = canvas.getContext('2d');
  const groundContext = groundCanvas.getContext('2d');
  const frames = createFrameClock(30);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 1;
  let height = 1;
  let dpr = 1;
  let phase = 'growing';
  let treeStyle = '';
  let season = scene.dataset.season;
  const snowy = () => !treeStyle && season === 'winter';
  const fallingFruit = () => treeStyle === 'tree-golden-apple' ? paintGoldenApple
    : treeStyle === 'tree-ginseng' && season === 'autumn' ? paintGinsengFruit : null;
  const keepsGround = () => !snowy() && !fallingFruit();
  // 原画的叶色由当前季节决定，生长阶段仍控制落叶的数量和频率。
  const paletteFor = () => treasureTrees[treeStyle]?.palette ?? (!treeStyle
    ? (season === 'autumn' ? leafPalettes.fruiting : leafPalettes.growing)
    : treeStyle === 'tree-ginseng' ? (season === 'autumn' ? ginsengPalette : maplePalettes.green)
    : treeStyle === 'tree-cherry' ? cherryPalette : treeStyle === 'tree-maple' ? maplePalettes[season === 'autumn' ? 'autumn' : 'green'] : leafPalettes[phase]);
  const pickOrnament = () => Boolean(treasureTrees[treeStyle]) && Math.random() < (treasureSeasons[season]?.fallChance ?? 0);

  function paintLeaf(ctx, x, y, leaf, vein = true) {
    const treasureTree = treasureTrees[treeStyle];
    if (treasureTree) {
      // 在生成时决定落下的是金饰还是叶子，飘动和落地时沿用同一造型。
      if (leaf.ornament) paintGoldTreasure(ctx, x, y, leaf.size, leaf.rotation, treasureTree.ingot);
      else paintTreasureLeaf(ctx, x, y, leaf.size, leaf.rotation, leaf.color, treasureTree.ingot);
      return;
    }
    const paint = fallingFruit() ?? (treeStyle === 'tree-cherry' ? paintCherryPetal
      : treeStyle === 'tree-maple' ? paintMapleLeaf : paintGinkgoLeaf);
    paint(ctx, x, y, leaf.size, leaf.rotation, leaf.color, vein);
  }
  let wind = 0;
  let windTarget = 0;
  let nextGust = 4 + Math.random() * 4;
  let spawnCredit = 0;
  let frameId = 0;
  let clock = 0;
  let groundDirty = true;
  const falling = [];
  const ground = [];
  let onGust = () => {};

  function resize() {
    const box = scene.getBoundingClientRect();
    // 地面和空中两层共用坐标，地面只在落叶变化时重画。
    dpr = Math.min(1.5, devicePixelRatio || 1);
    width = box.width;
    height = box.height;
    canvas.width = groundCanvas.width = Math.round(width * dpr);
    canvas.height = groundCanvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    groundContext.setTransform(dpr, 0, 0, dpr, 0, 0);
    groundDirty = true;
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

  function groundPoint(box) {
    const baseY = box.top + box.height * (506 / 540);
    const x = box.left + box.width * (.5 + (Math.random() - .5) * .62);
    const y = baseY + (Math.random() - .25) * height * .07;
    return [x, y];
  }

  function addGround(x, y, color, size = 7 + Math.random() * 4, rotation = Math.random() * 6.28, ornament = pickOrnament()) {
    ground.push({ nx: x / width, ny: y / height, size, rotation, color, ornament });
    if (ground.length > MAX_GROUND) ground.shift();
    groundDirty = true;
  }

  function spawn(count, fromX) {
    const box = treeBox();
    const palette = paletteFor();
    for (let i = 0; i < count; i += 1) {
      const [, landingY] = groundPoint(box);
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
        ornament: pickOrnament(),
      });
    }
  }

  function setPhase(next) {
    if (next === phase && ground.length) return;
    const previous = phase;
    phase = next;
    if (previous === 'fruiting' && next === 'growing') {
      ground.length = 0;
      groundDirty = true;
    }
    if (keepsGround() && ground.length < GROUND_TARGET[phase]) {
      const box = treeBox();
      const palette = paletteFor();
      while (ground.length < GROUND_TARGET[phase]) {
        const [x, y] = groundPoint(box);
        addGround(x, y, pick(palette));
      }
    }
    if (motion.matches && !isPaused()) syncGround();
  }

  function setTreeStyle(next, nextSeason) {
    if (treeStyle === next && season === nextSeason) return;
    treeStyle = next;
    season = nextSeason;
    falling.length = 0;
    ground.length = 0;
    groundDirty = true;
    context.clearRect(0, 0, width, height);
    setPhase(phase);
  }

  function refreshArt() {
    groundDirty = true;
    if (motion.matches && !isPaused()) syncGround();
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

  function syncGround() {
    if (!groundDirty) return;
    groundContext.clearRect(0, 0, width, height);
    for (const leaf of ground) {
      paintLeaf(groundContext, leaf.nx * width, leaf.ny * height, leaf, false);
    }
    groundDirty = false;
  }

  function frame(now) {
    frameId = requestAnimationFrame(frame);
    const elapsed = frames.tick(now);
    if (elapsed === null) return;
    const dt = Math.min(.05, elapsed);
    clock += dt;

    // 微风天保持向右的底风，阵风仍由同一时钟带动树冠、风铃和河水。
    const breezy = scene.dataset.weather === 'breeze';
    nextGust -= dt * (breezy ? 2 : 1);
    if (nextGust <= 0) {
      gust(.6 + Math.random() * (breezy ? .45 : .8));
      nextGust = 9 + Math.random() * 9;
    }
    windTarget *= Math.pow(.35, dt);
    const steady = breezy ? 28 + 12 * Math.sin(clock * 1.7) : 0;
    wind += (windTarget + steady - wind) * Math.min(1, dt * 3);
    spawnCredit += RATE[phase] * dt;
    if (spawnCredit >= 1) { spawn(Math.floor(spawnCredit)); spawnCredit %= 1; }

    for (let i = falling.length - 1; i >= 0; i -= 1) {
      const leaf = falling[i];
      // 先擦掉所有旧位置再画新位置，重叠的叶片不会互相擦除。留足旋转和果实光晕的边距。
      const radius = leaf.size * 2 + 2;
      context.clearRect(leaf.x - radius, leaf.y - radius, radius * 2, radius * 2);
      leaf.y += (leaf.fall + wind * .12) * dt;
      leaf.x += (wind * leaf.drift + Math.cos(clock * leaf.freq + leaf.offset) * leaf.sway) * dt;
      leaf.rotation += (leaf.spin + wind * .01) * dt;
      if (leaf.y >= leaf.landingY) {
        falling.splice(i, 1);
        if (keepsGround() && leaf.x > 0 && leaf.x < width) addGround(leaf.x, leaf.landingY, leaf.color, leaf.size, leaf.rotation, leaf.ornament);
        continue;
      }
      if (leaf.x < -30 || leaf.x > width + 30) { falling.splice(i, 1); }
    }

    syncGround();
    for (const leaf of falling) {
      if (snowy()) {
        context.fillStyle = '#f5fbff';
        context.beginPath();
        context.arc(leaf.x, leaf.y, leaf.size * .23, 0, Math.PI * 2);
        context.fill();
      } else {
        paintLeaf(context, leaf.x, leaf.y, leaf);
      }
    }
  }

  function refresh() {
    cancelAnimationFrame(frameId);
    frameId = 0;
    frames.reset();
    if (motion.matches) falling.length = 0;
    if (isPaused() || !width || !height) return;
    syncGround();
    context.clearRect(0, 0, width, height);
    if (!motion.matches) frameId = requestAnimationFrame(frame);
  }

  new ResizeObserver(() => { resize(); refresh(); }).observe(scene);
  document.addEventListener('visibilitychange', refresh);
  document.addEventListener('garden:pause', refresh);
  motion.addEventListener('change', refresh);
  resize();
  refresh();

  return {
    setPhase,
    setTreeStyle,
    refreshArt,
    resize() { resize(); refresh(); },
    gust,
    burstAt,
    onGust(callback) { onGust = callback; },
  };
}
