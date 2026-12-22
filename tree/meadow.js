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
    const winter = scene.dataset.season === 'winter';
    const ratio = Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(1800000 / (width * height)));
    const key = [width, height, ratio, winter].join('/');
    if (key === previous) return;
    previous = key;
    canvas.width = Math.ceil(width * ratio);
    canvas.height = Math.ceil(height * ratio);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);

    const random = randomGenerator(87129);
    // 用有重叠的色块铺出草地和雪面的起伏，底色由四季和天光决定。
    const patches = Math.min(105, Math.max(28, Math.ceil(width * height / 6500)));
    const tones = winter ? ['#6383a420', '#fffffa57'] : ['#38472b3a', '#eff8b348'];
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
    const grains = winter ? ['#ffffff50', '#718dab26'] : ['#eff4bd55', '#47562d3e'];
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
  }

  new ResizeObserver(draw).observe(canvas);
  new MutationObserver(draw).observe(scene, { attributes: true, attributeFilter: ['data-season'] });
  draw();
}
