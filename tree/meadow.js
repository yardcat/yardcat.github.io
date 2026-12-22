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
    // 大小不规则的明暗斑铺出草甸变化，底色留给 CSS 的四季和天光调色。
    for (let i = 0; i < 36; i += 1) {
      const y = random() * height;
      const depth = y / height;
      const radius = (22 + random() * 54) * (.44 + depth * .95);
      ctx.save();
      ctx.translate(random() * width, y);
      ctx.scale(1.5 + random() * .8, .45 + depth * .28);
      const patch = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
      patch.addColorStop(0, i % 3 ? '#ffffdf32' : '#2945233b');
      patch.addColorStop(1, 'transparent');
      ctx.fillStyle = patch;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      ctx.restore();
    }

    const total = Math.min(8500, Math.max(1400, Math.round(width * height / 75)));
    ctx.lineCap = 'round';
    // 远处细碎、近处较大；按深度批量绘制，避免为每根草单独提交一条路径。
    for (let band = 0; band < 7; band += 1) {
      const depth = (band + .5) / 7;
      const scale = .38 + depth ** 1.8 * 1.42;
      for (let light = 0; light < 2; light += 1) {
        ctx.beginPath();
        for (let i = 0; i < total / 14; i += 1) {
          const x = random() * width;
          const y = (band + random()) / 7 * height;
          const length = (.9 + random() * 2.9) * scale;
          if (winter) {
            // 积雪只有细小颗粒和浅浅的晶面，没有露出的绿色草叶。
            ctx.moveTo(x, y);
            ctx.lineTo(x + length * .8, y - length * .16);
          } else {
            const lean = (random() - .5) * length * 1.25;
            ctx.moveTo(x, y);
            ctx.quadraticCurveTo(x + lean * .25, y - length * .55, x + lean, y - length);
            if (random() > .72) {
              ctx.moveTo(x, y);
              ctx.quadraticCurveTo(x - lean * .25, y - length * .47, x - lean * .86, y - length * .7);
            }
          }
        }
        ctx.lineWidth = (winter ? .5 : .65) + depth * .48;
        ctx.strokeStyle = light ? '#ffffdc63' : winter ? '#6383a240' : '#344e245b';
        ctx.stroke();
      }
    }
  }

  new ResizeObserver(draw).observe(canvas);
  new MutationObserver(draw).observe(scene, { attributes: true, attributeFilter: ['data-season'] });
  draw();
}
