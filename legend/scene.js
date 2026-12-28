// 以 1600 × 900 的画稿绘制关城。山水、城墙和旷野仅在尺寸或底图改变时重绘。
(() => {
  'use strict';
  const CM = globalThis.ChangMing;
  const tau = Math.PI * 2;
  const X = x => 288 + 1312 * x / CM.field.right;
  const Y = y => 472 + 6.35 * y;
  function landscape(canvas) {
    const ctx = canvas.getContext('2d');
    const sky = new Image();
    sky.onload = paint;
    sky.src = 'art/pass.webp';
    const stone = new Image();
    stone.onload = paint;
    stone.src = 'art/court.webp';
    let seed = 1;
    function rnd() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
    const pick = a => a[Math.floor(rnd() * a.length)];
    function shape(d, fill, stroke, line = 1) {
      const path = new Path2D(d);
      if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.stroke(path); }
    }
    function box(x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
    function dot(x, y, rx, ry, color) {
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, tau); ctx.fillStyle = color; ctx.fill();
    }
    function grad(y, bottom, colors) {
      const result = ctx.createLinearGradient(0, y, 0, bottom);
      colors.forEach((c, i) => result.addColorStop(i / (colors.length - 1), c));
      return result;
    }
    function local(x, y, scale, fn) {
      ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); fn(); ctx.restore();
    }
    function panel(x, y, w, h, color) {
      box(x, y, w, h, color);
      for (let i = 0; i < h; i += 13) for (let j = 0; j < w; j += 39) {
        const start = j - (i / 13 % 2) * 19;
        const l = x + Math.max(start, 0), width = Math.min(x + w - l, start < 0 ? 19 : 38);
        box(l, y + i, width, 12, pick(['#fff2d04d','#fffbe31c','#7a603a24','#5e4a2a1f']));
        box(l, y + i, width, 1, '#fff7df66');
      }
    }
    function roof(y, k) {
      local(0, y, k, () => {
        shape('M-154 -20 Q-121 -5 -62 -60 L56 -60 Q118 -9 154 -22 L126 7 L-125 7Z', grad(-60, 8, ['#37506a','#8aa2a8','#46606f','#2a3d4b']), '#1b2a34', 3);
        for (let i = -24; i <= 24; i++) {
          const bottom = 3 - (i/24) ** 8 * 21;
          shape(`M${i * 2.52} -59 Q${i * 4.12} -19 ${i * 6.1} ${bottom}`, null, i % 2 ? '#f4dfa888' : '#13212daa', 1.6);
        }
        shape('M-158 -30 Q-152 -5 -118 0 Q0 10 118 0 Q152 -5 158 -30 L148 -23 Q126 -4 85 -6 L-85 -6 Q-126 -4 -148 -23Z', '#2c3844', '#f3cf8b', 2);
        shape('M-80 -77 Q-77 -60 -51 -65 L51 -65 Q77 -60 80 -77 L72 -57 L-72 -57Z', '#41505c', '#f0cb86', 2);
        box(-113, 5, 226, 8, '#7c3222'); box(-111, 6, 222, 2, '#e08a4b');
        for (let i = -100; i <= 100; i += 20) {
          box(i - 6, 11, 12, 5, '#2a3338'); box(i - 3, 12, 6, 3, '#e9bb74');
        }
        for (const x of [-135,135]) {
          box(x - 1, 0, 2, 26, '#3d3327'); dot(x, 26, 4, 6, '#f1c982');
        }
      });
    }
    function lantern(x, y, k) {
      local(x, y, k, () => {
        box(-1, -25, 2, 44, '#5c3324'); box(-2, 12, 4, 16, '#de642d');
        const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 52);
        g.addColorStop(0, '#ffd268d9'); g.addColorStop(.45, '#ff9b28a6'); g.addColorStop(1, '#ff8a1800');
        box(-52, -52, 104, 104, g);
        dot(0, 0, 11, 15, '#d6511e'); dot(0, 0, 8, 13, '#ffae42'); dot(0, -1, 4, 12, '#fff0a4');
        for (const y of [-15,-8,0,8,14]) box(-9, y, 18, y % 2 ? 3 : 1, '#8f3a21ba');
      });
    }
    function tower(x, y, k, gate) {
      local(x, y, k, () => {
        panel(-128, -145, 256, 154, grad(-145, 0, ['#cbb795','#e3d2b0','#b7a482']));
        shape('M-140 0 L-130 -141 H-103 L-110 0 M140 0 L130 -141 H103 L110 0', '#b04a2f', '#7d2e1e', 2);
        shape('M-64 3 V-51 A64 64 0 0 1 64 -51 V3Z', '#37231c', '#f2cd8c', 6);
        shape('M-49 3 V-50 A49 49 0 0 1 49 -50 V3Z', '#7c3a23', '#2a1c1b', 4);
        for (let i = -40; i <= 40; i += 10) {
          box(i-1, -50-Math.sqrt(2100-i*i), 2, 50+Math.sqrt(2100-i*i), '#2a1b1ba8');
          if (i && !(i % 20)) for (let j = -62; j < 0; j += 16) dot(i,j,2.8,2.8,'#ffd07a');
        }
        box(-2,-98,4,99,'#2c1c1b');
        for (const side of [-1,1]) {
          ctx.beginPath(); ctx.arc(13 * side, -41, 7, 0, tau); ctx.strokeStyle = '#f6c777'; ctx.lineWidth = 2.6; ctx.stroke();
        }
        for (let i = 0; i < 4; i++) box(-80 - i * 5, i * 4, 160 + i * 10, 4, i % 2 ? '#5c5142' : '#c2b392');
        for (let i = 0; i < 2; i++) {
          const size = 1 - i * .27, top = -218 - i * 77;
          local(0, top, size, () => {
            box(-98, 0, 196, 85, '#5a2a20');
            for (let x = -85; x < 90; x += 34) {
              box(x-10, 18, 20, 39, grad(15,60,['#d45c27','#ffe09a']));
              for (let j = -10; j <= 10; j += 5) box(x + j, 18, 2, 40, '#6d2a1c');
              for (let j = 18; j < 58; j += 9) box(x-10,j,20,2,'#7a3420');
              box(x + 12, 3, 8, 70, '#c75c30'); box(x + 18, 3, 3, 70, '#5d281d');
            }
            box(-114, 51, 228, 6, '#e08246'); box(-119, 69, 238, 9, '#6b3626');
            for (let l = -108; l < 113; l += 12) box(l, 51, 4, 19, '#c96034');
            roof(0, 1);
          });
        }
        box(-139, -146, 278, 10, '#3a3432'); box(-139,-146,278,2,'#f1c67e');
        for (const side of [-1,1]) { lantern(side*111, -177, 1.05); lantern(side*85,-94,.86); }
        if (gate) {
          box(-60,-202,120,44,'#3a2620'); box(-57,-199,114,38,'#f2c273'); box(-54,-196,108,32,'#1f3436');
          ctx.font = 'bold 22px KaiTi,STKaiti,serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe7a3'; ctx.fillText('雁 回 关', 0, -172);
        }
      });
    }
    function maple(x, y, k, dir) {
      local(x, y, k, () => {
        ctx.scale(dir, 1);
        shape('M-12 3 Q12 -36 -4 -93 L-31 -125 L-4 -105 L-1 -152 L7 -104 L42 -140 L24 -102 L8 -86 Q24 -49 10 -2Z', '#5b3d2a');
        shape('M0 -88 L-61 -110 M4 -77 L76 -112 M2 -90 L-33 -142 M10 -90 L26 -130', null, '#6a462c', 4);
        for (let i = 0; i < 17; i++) {
          const cx = (rnd() - .5)*137, cy = -158 + Math.abs(cx)*.8 + rnd()*38;
          for (let j = 0; j < 53; j++) {
            const a = rnd()*tau, r = rnd()*34;
            dot(cx + r*Math.cos(a), cy + r*.53*Math.sin(a), rnd()*9+1, rnd()*4+1, pick(['#c8461f','#e86a28','#f28e34','#f9b648','#ffd06c','#d75927']));
          }
        }
      });
    }
    function flag(x, y, k, enemy) {
      local(x, y, k, () => {
        ctx.scale(enemy ? -1 : 1, 1);
        box(-3,-158,6,160,'#4a3528'); box(-2,-158,2,160,'#e3b56c');
        shape('M-5 -152 L0 -176 L5 -152Z', '#d1a259');
        shape('M1 -150 Q24 -159 60 -139 Q55 -120 66 -80 L51 -88 L49 -71 L37 -92 L30 -84 L7 -94Z', enemy ? '#a12619' : '#175a58', '#f3c67a', 1.8);
        shape('M8 -143 Q24 -150 52 -137 L56 -94 L11 -102Z', null, '#ffd68f', 1.35);
        ctx.translate(30, -114); ctx.scale(enemy ? -1 : 1, 1);
        ctx.fillStyle = '#ffe3a2'; ctx.font = 'bold 26px KaiTi,serif'; ctx.textAlign='center'; ctx.fillText(enemy ? '朔' : '雁', 0, 0);
      });
    }
    function paint() {
      if (!canvas.width) return;
      seed = 4820;
      ctx.setTransform(canvas.width / 1600, 0, 0, canvas.height / 900, 0, 0);
      box(0, 0, 1600, 900, grad(0, 900, ['#8fb8cc', '#d7d6bd', '#f9d6a3', '#ffe4b5']));
      const sun = ctx.createRadialGradient(1180, 232, 10, 1180, 232, 380);
      sun.addColorStop(0, '#fff6d8e6'); sun.addColorStop(.28, '#ffe0a599'); sun.addColorStop(1, '#ffd28f00');
      box(0, 0, 1600, 520, sun);
      dot(1180, 232, 46, 46, '#fff3c9c9'); dot(1180, 232, 30, 30, '#fffbe8e8');
      if (sky.naturalWidth) {
        ctx.save(); ctx.globalAlpha = .8;
        ctx.drawImage(sky, 0, 80, 845, 405, 0, -64, 1600, 396);
        ctx.translate(1600, 0); ctx.scale(-1, 1); ctx.globalAlpha = .42;
        ctx.drawImage(sky, 0, 135, 385, 340, 0, -10, 475, 302);
        ctx.restore();
      }
      // 远山分三层，越远越淡，晨雾沉在山脚。
      for (let j = 0; j < 3; j++) {
        let d = 'M0 306';
        for (let x = 0; x <= 1620; x += 10) d += ` L${x} ${190 + 19*j - 37*Math.cos(x/85 + j) - rnd()*18 - Math.abs(780-x)*.045}`;
        shape(d + ' V330 H0Z', ['#b6ccd0d9', '#93b3b3c9', '#749a94bd'][j]);
      }
      box(0, 200, 1600, 150, grad(200, 350, ['#fff3d400', '#fff3d4b3', '#d6d1ad66']));
      for (let i = 0; i < 14; i++) {
        const x = 90 + i*126, y = 224 + rnd()*22;
        if (i%3 === 0) tower(x, y, .16 + .08*rnd(), false);
        for (let j = 0; j < 4; j++) maple(x-40+35*j, y+6, .18+rnd()*.21, 1);
      }
      box(0, 232, 1600, 668, grad(232, 900, ['#f6e3b8', '#ecd5a4', '#d8c794', '#bcbc97']));
      if (stone.naturalWidth) {
        ctx.save(); ctx.globalAlpha = .24;
        for (let j=0; j<4; j++) for (let i=0; i<3; i++) {
          ctx.drawImage(stone,310,65,610,164,i*555,225+j*178,556,179);
        }
        ctx.restore();
      }
      for (let i = 0; i < 9200; i++) {
        const x = rnd()*1600, y = 235+rnd()*641;
        dot(x,y,rnd()*12,rnd()*3,pick(['#f7cf80a6', '#fff1c44d', '#9b865c33', '#7aa07a30']));
      }
      const plain = ctx.createRadialGradient(940,490,40,940,490,845);
      plain.addColorStop(0,'#fff3d1e0'); plain.addColorStop(.66,'#f2d9a8b0'); plain.addColorStop(1,'#dcb98740');
      box(0,236,1600,523,plain);
      for(let j=0;j<760;j++) {
        const x=220+rnd()*1430, y=242+rnd()*504;
        const tone=pick(['#ad8c5e33','#fff2c74d','#e4cb9a5c','#fffbe24d','#9ea06a36']);
        for(let i=0;i<9;i++) dot(x+(rnd()-.5)*82,y+(rnd()-.5)*29,rnd()*12,rnd()*2.7,tone);
      }
      for (const y of [238,724]) {
        for (let i=0;i<100;i++) {
          const x=285+rnd()*1350, z=y+rnd()*16, k=rnd()*1.5;
          dot(x,z,11*k,4*k,'#4c6a644d');
          shape(`M${x-7*k} ${z}l${3*k} ${-7*k}h${8*k}l${6*k} ${7*k}z`,pick(['#87906e','#98a07a','#b5a479','#9e8d66']),'#f7e4b366');
          for(let j=0;j<6;j++) shape(`M${x+8} ${z}l${(rnd()-.5)*20} ${-rnd()*17}`,null,pick(['#c3b46c','#d6c47e','#efbd6b','#6d8a5d']),1.5);
        }
      }
      const shade = ctx.createRadialGradient(118,490,70,118,490,295);
      shade.addColorStop(0,'#7c5a3a44'); shade.addColorStop(1,'#7c5a3a00');
      dot(118,490,295,295,shade);
      ctx.save();
      const gateScale = Math.min(1, canvas.width / canvas.height * .76);
      ctx.translate(0, 472 * (1 - gateScale)); ctx.scale(1, gateScale);
      for (let i=0;i<6;i++) tower(20 + rnd()*148,215+i*113,.45+rnd()*.2,false);
      panel(-10,232,188,539,grad(231,700,['#b4a583','#9d8f72','#8d8169']));
      for(let i=0;i<22;i++) {
        box(147,222+i*24,47,18,'#5e4c3a');box(148,222+i*24,43,5,'#d6c49c');box(143,221+i*24,13,20,'#93866c');
      }
      tower(100,306,.64,false); flag(198,313,.82,false);
      maple(65,477,1.11,-1); maple(213,402,.88,1);
      tower(133,543,1.03,true);
      flag(253,523,.94,false); lantern(268,457,1.23);
      tower(88,718,.8,false); maple(206,707,1.02,1); maple(-2,749,1.42,1);
      ctx.restore();
      flag(1477,234,.74,true); flag(1563,737,.82,true);
      maple(1587,246,.86,-1);
      for(let n=0;n<180;n++) {
        const x=rnd()*1600, y=731+rnd()*110;
        dot(x,y,29,8,'#5d6c5c66');
        shape(`M${x-21} ${y} l9 -17 l23 -7 l16 23Z`,pick(['#828a7e','#8e978a','#a3a48f']), '#f4e3b866');
      }
      for(const x of [80,360,930,1380,1540]) maple(x, 827+rnd()*48, .6+rnd()*.58, 1);
      for(let i=0;i<340;i++) {
        const x=rnd()*1600,y=250+rnd()*504;
        local(x,y,.32+rnd()*.55,()=>{
          ctx.rotate(rnd()*tau);
          shape('M0 0L-9 -3L-5 -5L-5 -11L-1 -8L2 -16L5 -7L10 -9L7 -4L11 -2L1 0L2 5Z',pick(['#ea6c2ac9','#c9481f9c','#ffb0489e','#ffd3779e']));
        });
      }
      // 暖色天光轻覆全图，只压暗底部留给操作栏。
      box(0, 0, 1600, 900, grad(0, 900, ['#fff0c81a', '#ffd27a0f', '#ffb85c12', '#27485c14', '#12303a66']));
      const vignette = ctx.createRadialGradient(840,403,330,840,403,950);
      vignette.addColorStop(0,'#5a3a1a00'); vignette.addColorStop(1,'#6a45268c');
      box(0,0,1600,900,vignette);
    }
    return paint;
  }
  Object.assign(CM,{ landscape, X, Y });
})();

(() => {
  'use strict';
  const { heroes, foes, X, Y, field, landscape, MAX_OIL } = globalThis.ChangMing;
  function createScene(ground, canvas) {
    const ctx = canvas.getContext('2d');
    const paint = landscape(ground);
    const image = name => {
      const img = new Image(); img.src = 'art/' + name + '.webp'; return img;
    };
    const army = image('army'), friends = image('heroes');
    const attacks = heroes.map(hero => image('attack-' + hero.id));
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const tau = 2 * Math.PI;
    let w, h, size, effects = [], rotated = false, shake = 0, last = 0;
    const x = p => X(p.x) * w / 1600, y = p => Y(p.y) * h / 900;
    function resize() {
      w = canvas.clientWidth; h = canvas.clientHeight;
      rotated = getComputedStyle(canvas).getPropertyValue('--turned').trim() === '1';
      const dpr = Math.min(devicePixelRatio || 1, 2, 3000 / w);
      if (!w || !h) return;
      ground.width = canvas.width = Math.round(w * dpr);
      ground.height = canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      size = Math.min(h * .141, w * .099);
      ctx.imageSmoothingQuality = 'high';
      paint();
    }
    new ResizeObserver(resize).observe(canvas);
    resize();
    function circle(cx, cy, rx, ry, fill, line, weight = 1.5, arc = tau) {
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, -Math.PI / 2, arc - Math.PI / 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (line) { ctx.lineWidth = weight; ctx.strokeStyle = line; ctx.stroke(); }
    }
    function rad(cx, cy, r, stops) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      for (const [o, c] of stops) g.addColorStop(o, c);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, tau); ctx.fill();
    }
    function text(value, tx, ty, color, fontSize) {
      const px = Math.max(11, fontSize);
      ctx.font = `bold ${px}px KaiTi, STKaiti, serif`;
      ctx.textAlign='center'; ctx.lineJoin='round'; ctx.lineWidth = Math.max(2.2,px * .19);
      ctx.strokeStyle='#201915e0'; ctx.fillStyle=color;
      const margin = ctx.measureText(value).width / 2 + 2;
      const center = Math.min(w-margin,Math.max(margin,tx));
      ctx.strokeText(value,center,ty); ctx.fillText(value,center,ty);
    }
    function glow(cx, cy, r, color) {
      const g = ctx.createRadialGradient(cx,cy,0,cx,cy,r);
      g.addColorStop(0,'#fff6c8'); g.addColorStop(.23,color+'bc'); g.addColorStop(1,color+'00');
      circle(cx,cy,r,r,g);
    }
    function backdrop(motion) {
      // 流云
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const span = w + 360;
        const cx = ((i * 347 + motion * (5 + i * 1.7)) % span) - 180;
        const cy = h * (.07 + i * .048) + Math.sin(motion * .25 + i) * 5;
        const rx = w * (.12 + (i % 3) * .045), ry = rx * .27;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
        g.addColorStop(0, '#fff6e0a6'); g.addColorStop(.55, '#ffe9c75e'); g.addColorStop(1, '#ffe9c700');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, tau); ctx.fill();
      }
      ctx.restore();
      // 晨光斜照
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const sx = w * .735, sy = h * .235;
      for (let i = 0; i < 4; i++) {
        const a = .42 + i * .19 + Math.sin(motion * .14 + i) * .045;
        const len = h * 1.15, wid = w * (.036 + i * .012);
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(a);
        const g = ctx.createLinearGradient(0, 0, 0, len);
        g.addColorStop(0, '#fff0b52e'); g.addColorStop(.55, '#ffe1a014'); g.addColorStop(1, '#ffe1a000');
        ctx.fillStyle = g; ctx.beginPath();
        ctx.moveTo(-wid * .2, 0); ctx.lineTo(wid * .2, 0); ctx.lineTo(wid, len); ctx.lineTo(-wid, len); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      // 山岚流动
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const cx = ((i * 613 + motion * (11 + i * 5)) % (w + 500)) - 250;
        const cy = h * (.3 + i * .026);
        const rx = w * .2, ry = h * .035;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
        g.addColorStop(0, '#fff6e070'); g.addColorStop(1, '#fff6e000');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, tau); ctx.fill();
      }
      ctx.restore();
      // 城楼灯火摇曳
      for (const [fx, fy, k] of [[.09, .36, 1], [.052, .53, .8], [.148, .615, .9], [.19, .3, .6]]) {
        const flick = .82 + .18 * Math.sin(motion * (5.3 + k * 2) + fx * 40);
        rad(w * fx, h * fy, size * (1.25 + .14 * Math.sin(motion * 3.1 + fy * 90)) * k * flick, [
          [0, '#ffe0a0c9'], [.3, '#ffab3c66'], [1, '#ff9a2800'],
        ]);
      }
      // 飘叶
      ctx.save();
      for (let i = 0; i < 22; i++) {
        const span = w + 60;
        const px = ((i * 197 + motion * (20 + (i % 5) * 7)) % span) - 30;
        const py = h * (((i * .379 + motion * (.012 + (i % 3) * .006)) % 1) * .78 + .18) + Math.sin(motion * 1.3 + i) * 8;
        const r = size * (.075 + (i % 3) * .028);
        ctx.save(); ctx.translate(px, py); ctx.rotate(motion * (.9 + (i % 4) * .35) + i);
        ctx.fillStyle = ['#e86f2a9c', '#ffb44a96', '#c84a22a0', '#ffd27aa0'][i % 4];
        ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * .9, 0, 0, r); ctx.quadraticCurveTo(-r * .9, 0, 0, -r); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    function unit(run, u, ally, time, preview) {
      const hero = ally && heroes[u.index];
      const active = ally && u === run.s.team[run.s.active];
      const color = ally ? hero.color : u.boss ? '#ffe068' : '#ff6442';
      const n = size * (ally ? preview ? 1.65 : 1.11 : u.boss ? 1.27 : u.elite ? 1 : .85);
      const cx = x(u), cy = y(u) + n*.23;
      const idle = Math.sin(time*3 + cx*.04);
      const age = run.time - (ally ? u.pose : u.swing);
      const attack = ally && age >= 0 && age < .46;
      const enemySwing = !ally && age >= 0 && age < .24;
      const k = hero && ['shaolin','wudang','tang','emei','beggar','spear'].indexOf(hero.id);
      const frame = attack ? Math.min(7, Math.floor(age*17)) : k;
      const img = !ally ? army : attack ? attacks[u.index] : friends;
      const col = attack || !ally ? 4 : 3, art = ally ? frame : u.kind;
      const cell = img.naturalWidth / col;
      const flip = ally ? u.left : !u.left;
      const face = flip ? -1 : 1;
      // 地面投影与光环
      circle(cx, cy, n*.42, n*.11, '#2a1f1660');
      if (active || u.boss) {
        rad(cx, cy, n*.62, [[0, color + '33'], [.6, color + '14'], [1, color + '00']]);
      }
      if (active || u.boss || u === run.s.enemies[0] && !preview) {
        const pulse = .5 + .5 * Math.sin(time * 5);
        circle(cx,cy,n*.45,n*.145,color+'2b','#392418ba',4);
        circle(cx,cy,n*.45,n*.145,null,active ? '#fff7b6' : '#ffe890',1.7);
        circle(cx,cy,n*(.51 + pulse*.02),n*(.174 + pulse*.006),null,color,1.2);
      }
      if (u.invuln > run.time || u.root > run.time || u.stun > run.time) {
        const ring = u.invuln ? '#ffe291' : u.stun > run.time ? '#ffd76a' : '#a2ebff';
        circle(cx,cy-n*.39,n*.45,n*.49, u.invuln ? '#ffdd6135' : '#a2ebff22', ring, 2);
      }
      if (ally && u.qi >= 100 && u.hp > 0) {
        rad(cx, cy - n*.35, n*.9, [[0, color + '40'], [1, color + '00']]);
        for (let i = 0; i < 3; i++) {
          const ang = time * 2.4 + i * tau / 3;
          circle(cx + Math.cos(ang) * n * .46, cy - n*.42 + Math.sin(ang) * n * .18, 2.4, 2.4, '#fff3b0');
        }
      }
      // 敌人：踏步起伏、受击顿挫、蓄力光环、中毒气泡
      let jump = Math.abs(Math.sin(u.walk*.38))*n*.035;
      let tilt = 0, lunge = 0;
      if (!ally) {
        const stepPhase = u.walk * .9 + u.id * .7;
        const mov = u.root > run.time || u.stun > run.time ? 0 : 1;
        jump = Math.abs(Math.sin(stepPhase)) * n * .055 * mov;
        tilt = Math.sin(stepPhase) * .07 * mov * face;
        if (enemySwing) lunge = Math.min(1, age / .08) * n * .2 * face;
        if (u.hurt > run.time) tilt += Math.sin(time * 60 + u.id) * .05;
        if (u.poison) for (let i = 0; i < 3; i++) {
          const bub = (time * .9 + i * .33 + u.id * .17) % 1;
          circle(cx + Math.sin(i * 2.1 + u.id) * n * .22, cy - n * (.35 + bub * .5), n * .055, n * .055, '#d9a2ffb8');
        }
        if (u.cast) {
          const p = 1 - Math.min(1, (u.cast - run.time) / 2.5);
          rad(cx, cy - n*.35, n * (.8 + p * .5), [[0, '#ff513a88'], [1, '#ff513a00']]);
          circle(cx, cy, n*(.5 + p*.18), n*(.16 + p*.06), null, '#ff6a47', 2.2);
        }
        if (mov && Math.abs(Math.sin(stepPhase)) > .86) {
          const dust = (u.walk * .9) % 1;
          circle(cx - face * n * .28, cy + n * .2, n * (.1 + dust * .09), n * .045, '#e8d8b04d');
          circle(cx - face * n * .42, cy + n * .16, n * (.07 + dust * .05), n * .035, '#e8d8b033');
        }
        if (u.boss) rad(cx, cy - n*.4, n*1.05, [[0, '#ffd25733'], [.55, '#ff8a2a14'], [1, '#ff8a2a00']]);
      } else if (!preview) {
        // 侠客待机呼吸与衣袂摆动
        tilt = Math.sin(time * 1.8 + u.index) * .018;
      }
      if (cell) {
        ctx.save();
        ctx.translate(cx + lunge, cy - jump);
        ctx.rotate(tilt * (flip ? -1 : 1));
        ctx.scale(face, 1);
        if (u.hurt > run.time || (ally && run.time - u.hit < .1)) ctx.filter = 'brightness(1.85) saturate(.85)';
        else if (u.slow > run.time && !ally) ctx.filter = 'saturate(.55) hue-rotate(190deg)';
        if (enemySwing) {
          const sw = Math.min(1, age / .24);
          ctx.save(); ctx.globalAlpha = (1 - sw) * .8;
          ctx.beginPath(); ctx.arc(n*.06, -n*.42, n*.52, -.95, .35);
          ctx.strokeStyle = u.boss ? '#ffd868' : '#ffb199'; ctx.lineWidth = n * .07; ctx.lineCap = 'round'; ctx.stroke();
          ctx.restore();
        }
        if (!ally && !u.boss && u.elite) {
          circle(0, -n*.96, n*.11, n*.11, '#ffd770', '#7a4a14', 1.5);
        }
        const striding = !ally && age < .19 ? n*.08 : 0;
        ctx.drawImage(img, art%col*cell, Math.floor(art/col)*cell, cell, cell, -n*.5 - striding, -n*.94 + idle*1.25, n, n);
        ctx.restore();
      }
      const top = cy - n*.95 - (u.boss ? n*.06 : 0);
      if (!preview) {
        const width = Math.max(19, n*(ally ? .66 : u.boss ? .62 : .49));
        const max = ally ? run.stats[run.s.team.indexOf(u)].max : u.max;
        const ratio = Math.max(0, Math.min(1, u.hp / max));
        ctx.fillStyle = '#221914e0'; ctx.fillRect(cx-width/2-1, top-1, width+2, 6);
        if (ally) {
          const g = ctx.createLinearGradient(cx-width/2, 0, cx+width/2, 0);
          g.addColorStop(0, '#5fe09b'); g.addColorStop(1, '#c8ffd9');
          ctx.fillStyle = g;
        } else if (u.poison) ctx.fillStyle = '#dfa5ff';
        else if (u.boss) ctx.fillStyle = '#ffd257';
        else ctx.fillStyle = '#ff7b57';
        ctx.fillRect(cx-width/2, top, width*ratio, 4);
        if (!ally && u.broken > run.time) ctx.fillStyle = '#ffe9a8', ctx.fillRect(cx-width/2, top+4, width*ratio, 1.5);
      }
      const label = preview ? '' : ally ? hero.name : u.cast ? '蓄力 ' + Math.max(0,u.cast-run.time).toFixed(1) : u.stun>run.time ? '破招' : u.root>run.time ? '定身' : u.boss || u.elite ? foes[u.kind].name : '';
      if (label) text(label,cx,top-5,ally ? '#fff7cd' : '#fff0b8',size*.165);
    }
    function trail(a,b,ink,thick,bend,t) {
      const ax=x(a),ay=y(a),bx=x(b),by=y(b);
      const p=Math.min(1,t*2.5), dx=bx-ax,dy=by-ay;
      const endX=ax+dx*p,endY=ay+dy*p+bend*4*p*(1-p);
      ctx.beginPath();ctx.moveTo(ax,ay);ctx.quadraticCurveTo(ax+dx*p*.5,ay+dy*p*.5+2*bend*p,endX,endY);
      ctx.lineCap='round';
      for (const [d,c] of [[thick*3.4,ink+'3a'],[thick,ink],[thick*.3,'#fff7d8']]) {
        ctx.lineWidth=Math.max(.8,d);ctx.strokeStyle=c;ctx.stroke();
      }
      glow(endX,endY,Math.max(4,thick*2.1),ink);
    }
    function draw(run, preview, anim) {
      if (!w || !h) return;
      const s = run.s, now = run.time;
      const motion = still.matches ? 0 : preview ? anim : now;
      ctx.clearRect(0,0,w,h);
      const dt = Math.min(.05, Math.max(0, anim - last));
      last = anim;
      shake = Math.max(0, shake - dt * 26);
      ctx.save();
      if (shake > .02) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
      backdrop(motion);
      if (!preview) {
        glow(w*.164,h*.512,size*(.4+.05*Math.sin(motion*4)),'#ffa538');
      }
      for (let i=0;i<24;i++) {
        const a = ((i*137.55 + motion*(15+i%4*4)) % 1000)/1000;
        const b = (i*.358 + motion*.043)%1;
        circle(a*w,(b+.02*Math.sin(a*33))*h,2.8,1.3,i%2?'#ff9a3cc9':'#ffe6a6c9');
      }
      for (const lamp of s.lamps) {
        const lx=x(lamp),ly=y(lamp)+Math.sin(motion*3)*3,r=size*.14;
        circle(lx,ly+r*1.4,r*1.55,r*.44,'#c9851f80','#ffe69e');
        glow(lx,ly,r*3.8,'#ffa524');
        circle(lx,ly,r,r*1.18,'#ffb02a','#9c3f16'); circle(lx,ly,r*.59,r,'#fff0a0');
        ctx.fillStyle='#a43c18';for (const flip of [-1,1]) ctx.fillRect(lx-r*.6,ly+flip*r,r*1.2,3);
        text('河灯',lx,ly-r*1.85,'#fff3ab',size*.15);
      }
      if (!preview && s.bossAt-now<=8) {
        const yy=Y(s.bossY)*h/900;
        const g=ctx.createLinearGradient(w*.72,0,w,0);g.addColorStop(0,'#e04a1800');g.addColorStop(1,'#c02a149c');
        ctx.fillStyle=g; ctx.fillRect(.72*w,yy-size*.45,.28*w,size*.9);
        for(let i=0;i<3;i++) text('❮',w*(.975-i*.027)-Math.sin(motion*6)*4,yy+size*.095,'#ffd38f',size*.36);
      }
      const units=[];
      for(const e of s.enemies) if(e.hp>0) {
        if(e.cast && e.aim) {
          ctx.save();ctx.setLineDash([9,7]);ctx.lineDashOffset=-motion*40;ctx.strokeStyle='#ff523f';ctx.lineWidth=2.6;
          ctx.beginPath();ctx.moveTo(x(e),y(e));ctx.lineTo(x(e.aim),y(e.aim));ctx.stroke();ctx.restore();
          circle(x(e),y(e),size*.67,size*.67,null,'#ff5733',4,tau*(e.cast-now)/2.5);
        }
        units.push([e,false]);
      }
      for(const a of s.team) if(a.hp>0) units.push([a,true]);
      units.sort(([a],[b])=>a.y-b.y);
      for(const [u,ally] of units) unit(run,u,ally,motion,preview);
      effects=effects.filter(f=>now-f.at<f.life);
      for (const f of effects) {
        const [a,b,c,d]=f.args, t=Math.max(.01,(now-f.at)/f.life);
        ctx.save();ctx.globalAlpha=Math.min(1,(1-t)*2.2);
        if(f.type==='text') {
          const pop = 1 + (1 - Math.min(1, t * 5)) * .35;
          text(b,x(a)+f.offset*size*.15,y(a)-size*(.55+t*.59),c,size*.19*pop);
        }
        if(f.type==='line') trail(a,b,c,d,0,t);
        if(f.type==='swords') for(let i=0;i<d;i++) trail(a,b,c,d===1?6:2.6,(i-(d-1)/2)*size*.29,t);
        if(f.type==='ring') {
          const k=1-(1-t)**3, rx=w*c*1312/field.right/1600*k, ry=h*c*6.35/900*k;
          circle(x(a),y(a),rx,ry,b+'26',b,2.6);
          circle(x(a),y(a),rx*.72,ry*.72,null,b+'88',1.4);
        }
        if(f.type==='burst') {
          const bx=x(a),by=y(a), r0=size*(.22+t*.55);
          circle(bx,by,r0,r0*.5,null,b,2.2);
          for(let i=0;i<12;i++) {
            const ang=i*.5236+ (i%2)*.3, r=size*(.22+(i%4)*.15)*(t*1.4);
            circle(bx+Math.cos(ang)*r,by+Math.sin(ang)*r*.6,size*.045*(1-t)+1.5,size*.04*(1-t)+1.2,i%3?'#fff2c0':b);
          }
        }
        ctx.restore();
      }
      // 低灯油时的红色呼吸边缘
      if (!preview && s.oil > 0 && s.oil < MAX_OIL * .22) {
        const a = (.16 + .1 * Math.sin(motion * 4)) * (1 - s.oil / (MAX_OIL * .22));
        const g = ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.32,w/2,h/2,Math.max(w,h)*.72);
        g.addColorStop(0,'#ff3a1a00'); g.addColorStop(1,'#ff3a1a');
        ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0,0,w,h); ctx.restore();
      }
      ctx.restore();
    }
    function add(at,type,...args) {
      if (type === 'shake') { shake = Math.max(shake, args[0] || 8); return; }
      if (still.matches && type!=='text') return;
      effects.push({at,type,args,life:type==='text'?.62:type==='ring'?.5:type==='burst'?.42:.32,offset:effects.length%3-1});
      if(effects.length>110) effects.shift();
    }
    function point(evt) {
      const rect=canvas.getBoundingClientRect();
      const px=rotated?(evt.clientY-rect.top)/rect.height:(evt.clientX-rect.left)/rect.width;
      const py=rotated?(rect.right-evt.clientX)/rect.width:(evt.clientY-rect.top)/rect.height;
      return { x:(px*1600-288)*field.right/1312, y:(py*900-472)/6.35 };
    }
    return { draw,add,point,resize,shake(v){ shake=Math.max(shake,v); },clear(){ effects=[]; } };
  }
  globalThis.ChangMing.createScene=createScene;
})();
