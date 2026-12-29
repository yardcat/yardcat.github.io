// 沿河岸、篱笆和石径留出疏密不同的花草。坐标按整幅小院计算，飞絮也从这些位置起飞。
const verge = [
  // 横向位置、离地面底边的距离、大小、草穗或花丛。
  [5, 54, .55, 'plume'], [19, 53, .48], [24, 54, .7, 'plume'],
  [36, 53, .6], [39, 54, .47, 'plume'], [57, 53, .5], [61, 54, .66, 'plume'],
  [67, 53, .49], [81, 54, .69, 'plume'], [94, 53, .62],
  [2, 39, .88, 'plume'], [26, 36, .63], [31, 27, .72, 'plume'], [40, 43, .54],
  [44, 34, .53], [56, 38, .67, 'plume'], [68, 32, .64], [92, 41, .7, 'plume'],
  [33, 13, .95], [39, 17, .81, 'plume'], [42, 9, .73], [56, 22, .63],
  [59, 7, 1.12, 'plume'], [64, 14, .92], [67, 6, .7, 'plume'],
  [1, 1, 1.28, 'plume'], [31, 1, 1.17, 'plume'], [35, 2, 1.08],
  [41, 1, .97], [56, 1, .87], [69, 1.6, 1.23], [98, .8, 1.4, 'plume'],
];

export function plantVerge(layer, template) {
  const plants = document.createDocumentFragment();
  const roots = [];
  for (const [index, [x, bottom, scale, kind = 'blooms']] of verge.entries()) {
    const sprig = template.content.firstElementChild.cloneNode(true);
    sprig.style.left = x + '%';
    sprig.style.bottom = bottom + '%';
    sprig.style.setProperty('--size', scale);
    sprig.style.setProperty('--sway-phase', -(index * 1700 % 6000) + 'ms');
    const delay = x * 11;
    sprig.style.setProperty('--wind-delay', delay + 'ms');
    sprig.querySelector('use').setAttribute('href', '#verge-' + kind);
    plants.append(sprig);
    roots.push({ x: x / 100, y: 1 - bottom / 100, scale, kind, delay: delay / 1000 });
  }
  layer.append(plants);
  return roots;
}

// 纹理固定在场景坐标内，只在尺寸或季节变化时生成，滚动和昼夜切换都不重画草地。
function randomGenerator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function createMeadowTexture(canvas, scene) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let previous = '';

  function draw() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const snow = scene.hasAttribute('data-snow');
    const ratio = Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(1800000 / (width * height)));
    const key = [width, height, ratio, snow].join('/');
    if (key === previous) return;
    previous = key;
    canvas.width = Math.ceil(width * ratio);
    canvas.height = Math.ceil(height * ratio);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);

    const random = randomGenerator(87129);
    // 用有重叠的色块铺出草地和雪面的起伏，底色由四季和天光决定。
    const patches = Math.min(105, Math.max(28, Math.ceil(width * height / 6500)));
    const tones = snow ? ['#6383a420', '#fffffa57'] : ['#38472b3a', '#eff8b348'];
    for (let i = 0; i < patches; i += 1) {
      const y = random() * height;
      const depth = y / height;
      const radius = (26 + random() * 58) * (.46 + depth * .84);
      ctx.save();
      ctx.translate(random() * width, y);
      ctx.scale(1.12 + random() * .68, .45 + depth * .38);
      const patch = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
      patch.addColorStop(0, tones[i % 3 === 0 ? 0 : 1]);
      patch.addColorStop(1, 'transparent');
      ctx.fillStyle = patch;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      ctx.restore();
    }

    // 小颗粒在局部聚成簇，前景略大，留出大片连续底色。
    const clusters = Math.min(470, Math.max(45, Math.round(width * height / 1400)));
    const grains = snow ? ['#ffffff50', '#718dab26'] : ['#eff4bd55', '#47562d3e'];
    for (const color of grains) {
      ctx.beginPath();
      for (let i = 0; i < clusters; i += 1) {
        const x = random() * width;
        const y = random() * height;
        const scale = .4 + (y / height) ** 1.2 * .9;
        const spread = 3 + random() * 8;
        const count = 3 + Math.floor(random() * 5);
        for (let j = 0; j < count; j += 1) {
          const px = x + (random() - .5) * spread * scale * 2.4;
          const py = y + (random() - .5) * spread * scale;
          const radius = (.35 + random() * .86) * scale;
          ctx.moveTo(px + radius, py);
          ctx.ellipse(px, py, radius, radius * .68, 0, 0, Math.PI * 2);
        }
      }
      ctx.fillStyle = color;
      ctx.fill();
    }

    // 笔触在远处压扁，近处散开。用同一张底纹承接天光，避免为每一片草叶单独做动画。
    if (snow) return;
    for (const color of ['#294629ac', '#fffcb0dc']) {
      ctx.beginPath();
      for (let i = 0; i < clusters; i++) {
        const x = random() * width;
        const y = random() * height;
        const size = (.42 + y / height) * (2.2 + random() * 4);
        for (let j = -1; j <= 1; j++) {
          const root = x + size * j * .52;
          const tip = root + (j + .2) * size * .85;
          const length = size * (.57 + random() * .6);
          ctx.moveTo(root, y);
          ctx.quadraticCurveTo(root, y - length * .65, tip, y - length);
          ctx.lineTo(root + size * .38, y);
        }
      }
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  new ResizeObserver(draw).observe(canvas);
  new MutationObserver(draw).observe(scene, { attributes: true, attributeFilter: ['data-snow'] });
  draw();
}
