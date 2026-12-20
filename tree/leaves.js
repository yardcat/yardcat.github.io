import { paintGinkgoLeaf, paintMapleLeaf, paintCherryPetal, paintBanknote, paintGoldTreasure, paintGinsengFruit, leafPalettes, maplePalettes, cherryPalette, moneyPalette, goldPalette, ginsengPalette } from './tree-art.js?v=3.2.1';

const COARSE_MOBILE = matchMedia('(max-width: 950px) and (pointer: coarse)');
const FRAME_MS = COARSE_MOBILE.matches ? 1000 / 20 : 1000 / 30;
// 场景滚出视口 / 弹窗打开 / 页面隐藏，任一成立就停帧。
const isPaused = () => document.hidden
  || document.documentElement.dataset.scenePaused === '1'
  || document.documentElement.dataset.sceneOffscreen === '1';
const GROUND_TARGET = { growing: 0, flowering: 12, fruiting: 34 };
const RATE = { growing: .04, flowering: .42, fruiting: .8 };
const BURST = { growing: 3, flowering: 7, fruiting: 13 };
const MAX_GROUND = 62;

// 落叶图层：飘落中的叶子 + 落在地面的叶子 + 阵风
export function createLeafLayer(canvas, scene, tree) {
  const context = canvas.getContext('2d');
  const groundCanvas = document.createElement('canvas');
  const groundContext = groundCanvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 1;
  let height = 1;
  let dpr = 1;
  let phase = 'growing';
  let treeStyle = '';
  let season = scene.dataset.season;
  const snowy = () => !treeStyle && season === 'winter';
  const keepsGround = () => !snowy() && !disappearingFruit();
  const disappearingFruit = () => treeStyle === 'tree-ginseng' && season === 'autumn';
  // 原画的叶色由当前季节决定，生长阶段仍控制落叶的数量和频率。
  const paletteFor = () => !treeStyle
    ? (season === 'autumn' ? leafPalettes.fruiting : leafPalettes.growing)
    : treeStyle === 'tree-ginseng' ? (season === 'autumn' ? ginsengPalette : maplePalettes.green)
    : treeStyle === 'tree-money' ? (season === 'autumn' ? moneyPalette : maplePalettes.green)
    : treeStyle === 'tree-gold' ? (season === 'autumn' ? goldPalette : maplePalettes.green)
      : treeStyle === 'tree-cherry' ? cherryPalette : treeStyle === 'tree-maple' ? maplePalettes[season === 'autumn' ? 'autumn' : 'green'] : leafPalettes[phase];
  const paintLeaf = (...args) => (disappearingFruit() ? paintGinsengFruit : season === 'autumn' && treeStyle === 'tree-money' ? paintBanknote
    : season === 'autumn' && treeStyle === 'tree-gold' ? paintGoldTreasure
      : treeStyle === 'tree-cherry' ? paintCherryPetal : treeStyle === 'tree-maple' ? paintMapleLeaf : paintGinkgoLeaf)(...args);
  let wind = 0;
  let windTarget = 0;
  let nextGust = 4 + Math.random() * 4;
  let spawnCredit = 0;
  let last = performance.now();
  let lastDraw = 0;
  let frameId = 0;
  let clock = 0;
  let groundDirty = true;
  let needsRedraw = true;
  const falling = [];
  const ground = [];
  let onGust = () => {};

  function resize() {
    const box = scene.getBoundingClientRect();
    // 落叶是小尺寸的曲线色块，1.5x 与 2x 肉眼无差；两张全屏画布（落叶层 + 地面缓存）
    // 按 2x 铺开会把填充率翻倍，是手机端最重的一块。
    dpr = Math.min(1.5, devicePixelRatio || 1);
    width = box.width;
    height = box.height;
    canvas.width = groundCanvas.width = Math.round(width * dpr);
    canvas.height = groundCanvas.height = Math.round(height * dpr);
    groundDirty = true;
    needsRedraw = true;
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
    groundDirty = true;
    needsRedraw = true;
  }

  function spawn(count, fromX) {
    const box = treeBox();
    const palette = paletteFor();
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
    if (previous === 'fruiting' && next === 'growing') {
      ground.length = 0;
      groundDirty = true;
      needsRedraw = true;
    }
    const palette = paletteFor();
    while (keepsGround() && ground.length < GROUND_TARGET[phase]) {
      const [x, y] = groundPoint();
      addGround(x, y, pick(palette));
    }
    if (motion.matches && !isPaused()) drawStatic();
  }

  function setTreeStyle(next, nextSeason) {
    if (treeStyle === next && season === nextSeason) return;
    treeStyle = next;
    season = nextSeason;
    falling.length = 0;
    ground.length = 0;
    groundDirty = true;
    needsRedraw = true;
    setPhase(phase);
  }

  function refreshArt() {
    groundDirty = true;
    needsRedraw = true;
    if (motion.matches && !isPaused()) drawStatic();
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
    groundContext.setTransform(dpr, 0, 0, dpr, 0, 0);
    groundContext.clearRect(0, 0, width, height);
    for (const leaf of ground) {
      paintLeaf(groundContext, leaf.nx * width, leaf.ny * height, leaf.size, leaf.rotation, leaf.color, false);
    }
    groundDirty = false;
  }

  function drawStatic() {
    syncGround();
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    context.drawImage(groundCanvas, 0, 0, width, height);
    needsRedraw = false;
  }

  function frame(now) {
    frameId = requestAnimationFrame(frame);
    if (lastDraw && now - lastDraw < FRAME_MS - 1) return;
    lastDraw = now;
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    clock += dt;

    nextGust -= dt;
    if (nextGust <= 0) {
      gust(.6 + Math.random() * .8);
      nextGust = 9 + Math.random() * 9;
    }
    windTarget *= Math.pow(.35, dt);
    wind += (windTarget - wind) * Math.min(1, dt * 3);
    spawnCredit += RATE[phase] * dt;
    if (spawnCredit >= 1) { spawn(Math.floor(spawnCredit)); spawnCredit %= 1; }

    const hadFalling = falling.length > 0;
    for (let i = falling.length - 1; i >= 0; i -= 1) {
      const leaf = falling[i];
      leaf.y += (leaf.fall + wind * .12) * dt;
      leaf.x += (wind * leaf.drift + Math.cos(clock * leaf.freq + leaf.offset) * leaf.sway) * dt;
      leaf.rotation += (leaf.spin + wind * .01) * dt;
      if (leaf.y >= leaf.landingY) {
        falling.splice(i, 1);
        if (keepsGround() && leaf.x > 0 && leaf.x < width) addGround(leaf.x, leaf.landingY, leaf.color, leaf.size, leaf.rotation);
        continue;
      }
      if (leaf.x < -30 || leaf.x > width + 30) { falling.splice(i, 1); }
    }

    // 地面落叶已缓存到离屏画布；没有空中飘叶且地面未变化时跳过重绘。
    if (!hadFalling && !falling.length && !needsRedraw && !groundDirty) return;
    syncGround();
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    context.drawImage(groundCanvas, 0, 0, width, height);
    for (const leaf of falling) {
      if (snowy()) {
        context.fillStyle = '#f5fbff';
        context.beginPath();
        context.arc(leaf.x, leaf.y, leaf.size * .23, 0, Math.PI * 2);
        context.fill();
      } else {
        paintLeaf(context, leaf.x, leaf.y, leaf.size, leaf.rotation, leaf.color);
      }
    }
    needsRedraw = falling.length > 0;
  }

  function refresh() {
    cancelAnimationFrame(frameId);
    frameId = 0;
    lastDraw = 0;
    if (motion.matches) falling.length = 0;
    if (isPaused() || !width || !height) return;
    drawStatic();
    if (!motion.matches) {
      last = performance.now();
      frameId = requestAnimationFrame(frame);
    }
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
    gust,
    burstAt,
    onGust(callback) { onGust = callback; },
  };
}
