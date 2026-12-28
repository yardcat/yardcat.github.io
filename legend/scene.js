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
        box(l, y + i, width, 12, pick(['#ffdaa51c','#fff3ca0a','#03091521','#382c2c12']));
        box(l, y + i, width, 1, '#ffe4ad26');
      }
    }
    function roof(y, k) {
      local(0, y, k, () => {
        shape('M-154 -20 Q-121 -5 -62 -60 L56 -60 Q118 -9 154 -22 L126 7 L-125 7Z', grad(-60, 8, ['#162332','#536165','#243038','#141e26']), '#171d24', 3);
        for (let i = -24; i <= 24; i++) {
          const bottom = 3 - (i/24) ** 8 * 21;
          shape(`M${i * 2.52} -59 Q${i * 4.12} -19 ${i * 6.1} ${bottom}`, null, i % 2 ? '#d7c18d5e' : '#070f1999', 1.6);
        }
        shape('M-158 -30 Q-152 -5 -118 0 Q0 10 118 0 Q152 -5 158 -30 L148 -23 Q126 -4 85 -6 L-85 -6 Q-126 -4 -148 -23Z', '#222325', '#dfb574', 2);
        shape('M-80 -77 Q-77 -60 -51 -65 L51 -65 Q77 -60 80 -77 L72 -57 L-72 -57Z', '#343537', '#d9af70', 2);
        box(-113, 5, 226, 8, '#462822'); box(-111, 6, 222, 2, '#ab633c');
        for (let i = -100; i <= 100; i += 20) {
          box(i - 6, 11, 12, 5, '#1d2224'); box(i - 3, 12, 6, 3, '#d4a267');
        }
        for (const x of [-135,135]) {
          box(x - 1, 0, 2, 26, '#302b22'); dot(x, 26, 4, 6, '#d9b573');
        }
      });
    }
    function lantern(x, y, k) {
      local(x, y, k, () => {
        box(-1, -25, 2, 44, '#4d2820'); box(-2, 12, 4, 16, '#c25326');
        const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 41);
        g.addColorStop(0, '#ffb840be'); g.addColorStop(1, '#ff741000');
        box(-42, -42, 84, 84, g);
        dot(0, 0, 11, 15, '#c34719'); dot(0, 0, 8, 13, '#ff9e36'); dot(0, -1, 4, 12, '#ffdc81');
        for (const y of [-15,-8,0,8,14]) box(-9, y, 18, y % 2 ? 3 : 1, '#782c1bba');
      });
    }
    function tower(x, y, k, gate) {
      local(x, y, k, () => {
        panel(-128, -145, 256, 154, grad(-145, 0, ['#242933','#67635a','#282f34']));
        shape('M-140 0 L-130 -141 H-103 L-110 0 M140 0 L130 -141 H103 L110 0', '#252d32', '#93836b', 2);
        shape('M-64 3 V-51 A64 64 0 0 1 64 -51 V3Z', '#0c171a', '#b29567', 6);
        shape('M-49 3 V-50 A49 49 0 0 1 49 -50 V3Z', '#572920', '#1c1d1e', 4);
        for (let i = -40; i <= 40; i += 10) {
          box(i-1, -50-Math.sqrt(2100-i*i), 2, 50+Math.sqrt(2100-i*i), '#1a181ba8');
          if (i && !(i % 20)) for (let j = -62; j < 0; j += 16) dot(i,j,2.6,2.6,'#c38a48');
        }
        box(-2,-98,4,99,'#191718');
        for (const side of [-1,1]) {
          ctx.beginPath(); ctx.arc(13 * side, -41, 7, 0, tau); ctx.strokeStyle = '#ddab60'; ctx.lineWidth = 2.6; ctx.stroke();
        }
        for (let i = 0; i < 4; i++) box(-80 - i * 5, i * 4, 160 + i * 10, 4, i % 2 ? '#393938' : '#938776');
        for (let i = 0; i < 2; i++) {
          const size = 1 - i * .27, top = -218 - i * 77;
          local(0, top, size, () => {
            box(-98, 0, 196, 85, '#341f1c');
            for (let x = -85; x < 90; x += 34) {
              box(x-10, 18, 20, 39, grad(15,60,['#ad4a23','#fec477']));
              for (let j = -10; j <= 10; j += 5) box(x + j, 18, 2, 40, '#441c18');
              for (let j = 18; j < 58; j += 9) box(x-10,j,20,2,'#542518');
              box(x + 12, 3, 8, 70, '#9b4128'); box(x + 18, 3, 3, 70, '#421d18');
            }
            box(-114, 51, 228, 6, '#be6434'); box(-119, 69, 238, 9, '#482923');
            for (let l = -108; l < 113; l += 12) box(l, 51, 4, 19, '#a54a2b');
            roof(0, 1);
          });
        }
        box(-139, -146, 278, 10, '#262528'); box(-139,-146,278,2,'#dbad6e');
        for (const side of [-1,1]) { lantern(side*111, -177, 1.05); lantern(side*85,-94,.86); }
        if (gate) {
          box(-60,-202,120,44,'#251e1c'); box(-57,-199,114,38,'#daac62'); box(-54,-196,108,32,'#182b2c');
          ctx.font = 'bold 22px KaiTi,STKaiti,serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffdc90'; ctx.fillText('雁 回 关', 0, -172);
        }
      });
    }
    function maple(x, y, k, dir) {
      local(x, y, k, () => {
        ctx.scale(dir, 1);
        shape('M-12 3 Q12 -36 -4 -93 L-31 -125 L-4 -105 L-1 -152 L7 -104 L42 -140 L24 -102 L8 -86 Q24 -49 10 -2Z', '#392d27');
        shape('M0 -88 L-61 -110 M4 -77 L76 -112 M2 -90 L-33 -142 M10 -90 L26 -130', null, '#452f23', 4);
        for (let i = 0; i < 17; i++) {
          const cx = (rnd() - .5)*137, cy = -158 + Math.abs(cx)*.8 + rnd()*38;
          for (let j = 0; j < 53; j++) {
            const a = rnd()*tau, r = rnd()*34;
            dot(cx + r*Math.cos(a), cy + r*.53*Math.sin(a), rnd()*9+1, rnd()*4+1, pick(['#672515','#a83719','#b9431c','#db5820','#d5782d','#ed9734']));
          }
        }
      });
    }
    function flag(x, y, k, enemy) {
      local(x, y, k, () => {
        ctx.scale(enemy ? -1 : 1, 1);
        box(-3,-158,6,160,'#36261f'); box(-2,-158,2,160,'#c39859');
        shape('M-5 -152 L0 -176 L5 -152Z', '#ad864a');
        shape('M1 -150 Q24 -159 60 -139 Q55 -120 66 -80 L51 -88 L49 -71 L37 -92 L30 -84 L7 -94Z', enemy ? '#7a2317' : '#153d3e', '#e1aa5e', 1.8);
        shape('M8 -143 Q24 -150 52 -137 L56 -94 L11 -102Z', null, '#e9b665', 1.35);
        ctx.translate(30, -114); ctx.scale(enemy ? -1 : 1, 1);
        ctx.fillStyle = '#f7cd84'; ctx.font = 'bold 26px KaiTi,serif'; ctx.textAlign='center'; ctx.fillText(enemy ? '朔' : '雁', 0, 0);
      });
    }
    function paint() {
      if (!canvas.width) return;
      seed = 4820;
      ctx.setTransform(canvas.width / 1600, 0, 0, canvas.height / 900, 0, 0);
      box(0,0,1600,900,'#edbd86');
      if (sky.naturalWidth) {
        ctx.drawImage(sky,0,80,845,405,0,-64,1600,396);
        ctx.save(); ctx.translate(1600,0); ctx.scale(-1,1); ctx.globalAlpha=.64;
        ctx.drawImage(sky,0,135,385,340,0,-10,475,302); ctx.restore();
      }
      for (let j = 0; j < 3; j++) {
        let d = 'M0 295';
        for (let x = 0; x <= 1620; x += 10) d += ` L${x} ${195 + 19*j - 37*Math.cos(x/85 + j) - rnd()*18 - Math.abs(780-x)*.045}`;
        shape(d+' V310 H0Z', ['#766a545e','#48535181','#344342aa'][j]);
      }
      box(0,163,1600,129,grad(163,292,['#ffe7ab00','#f9cd90a6','#95916b']));
      for (let i = 0; i < 14; i++) {
        const x = 90 + i*126, y = 218 + rnd()*22;
        if (i%3 === 0) tower(x, y, .16 + .08*rnd(), false);
        for (let j = 0; j < 4; j++) maple(x-40+35*j,y+6,.18+rnd()*.21,1);
      }
      box(0,224,1600,676,grad(224,900,['#91805d','#7e704e','#504d37','#222e2e']));
      if (stone.naturalWidth) {
        ctx.save(); ctx.globalAlpha=.4;
        for (let j=0; j<4; j++) for (let i=0; i<3; i++) {
          ctx.drawImage(stone,310,65,610,164,i*555,225+j*178,556,179);
        }
        ctx.restore();
      }
      for (let i = 0; i < 9200; i++) {
        const x = rnd()*1600, y = 227+rnd()*641;
        dot(x,y,rnd()*12,rnd()*3,pick(['#efb55f37','#ffe9a727','#081d2036','#18281f27']));
      }
      // 同一片河滩，远近两岸有草木，中间不画分隔线。
      const plain = ctx.createRadialGradient(900,480,40,900,480,845);
      plain.addColorStop(0,'#f1d6a1c9'); plain.addColorStop(.69,'#dbb57f9c'); plain.addColorStop(1,'#bf91591c');
      box(0,226,1600,523,plain);
      for(let j=0;j<760;j++) {
        const x=220+rnd()*1430, y=234+rnd()*504;
        const tone=pick(['#79552e21','#fce1a937','#c3a47247','#fff3c12b','#87754726']);
        for(let i=0;i<9;i++) dot(x+(rnd()-.5)*82,y+(rnd()-.5)*29,rnd()*12,rnd()*2.7,tone);
      }
      for (const y of [230,724]) {
        for (let i=0;i<100;i++) {
          const x=285+rnd()*1350, z=y+rnd()*16, k=rnd()*1.5;
          dot(x,z,11*k,4*k,'#141f2459');
          shape(`M${x-7*k} ${z}l${3*k} ${-7*k}h${8*k}l${6*k} ${7*k}z`,pick(['#41453e','#525346','#827157','#67573c']),'#c6ac704a');
          for(let j=0;j<6;j++) shape(`M${x+8} ${z}l${(rnd()-.5)*20} ${-rnd()*17}`,null,pick(['#99894a','#b6a35e','#dca14b','#344535']),1.5);
        }
      }
      const shade = ctx.createRadialGradient(118,490,70,118,490,295);
      shade.addColorStop(0,'#18272977'); shade.addColorStop(1,'#18272900');
      dot(118,490,295,295,shade);
      ctx.save();
      const gateScale = Math.min(1, canvas.width / canvas.height * .76);
      ctx.translate(0, 472 * (1 - gateScale)); ctx.scale(1, gateScale);
      for (let i=0;i<6;i++) tower(20 + rnd()*148,215+i*113,.45+rnd()*.2,false);
      panel(-10,232,188,539,grad(231,700,['#495355','#343e44','#333c3d']));
      for(let i=0;i<22;i++) {
        box(147,222+i*24,47,18,'#252f35');box(148,222+i*24,43,5,'#9a947d');box(143,221+i*24,13,20,'#5a635b');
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
        dot(x,y,29,8,'#141e2096');
        shape(`M${x-21} ${y} l9 -17 l23 -7 l16 23Z`,pick(['#303538','#333c40','#484d48']), '#c4a36f46');
      }
      for(const x of [80,360,930,1380,1540]) maple(x, 827+rnd()*48, .6+rnd()*.58, 1);
      for(let i=0;i<340;i++) {
        const x=rnd()*1600,y=248+rnd()*504;
        local(x,y,.32+rnd()*.55,()=>{
          ctx.rotate(rnd()*tau);
          shape('M0 0L-9 -3L-5 -5L-5 -11L-1 -8L2 -16L5 -7L10 -9L7 -4L11 -2L1 0L2 5Z',pick(['#c75420bc','#862c1994','#f99b3188']));
        });
      }
      box(0,0,1600,900,grad(0,900,['#30212528','#ffd0750a','#feab430c','#17232f25','#051923ce']));
      const vignette=ctx.createRadialGradient(840,403,308,840,403,927);
      vignette.addColorStop(0,'#201a1000');vignette.addColorStop(1,'#18171480');box(0,0,1600,900,vignette);
    }
    return paint;
  }
  Object.assign(CM,{ landscape, X, Y });
})();

(() => {
  'use strict';
  const { heroes, foes, X, Y, field, landscape } = globalThis.ChangMing;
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
    let w, h, size, effects = [], rotated = false;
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
    function text(value, tx, ty, color, fontSize) {
      const px = Math.max(11, fontSize);
      ctx.font = `bold ${px}px KaiTi, STKaiti, serif`;
      ctx.textAlign='center'; ctx.lineJoin='round'; ctx.lineWidth = Math.max(2.2,px * .19);
      ctx.strokeStyle='#201915dc'; ctx.fillStyle=color;
      const margin = ctx.measureText(value).width / 2 + 2;
      const center = Math.min(w-margin,Math.max(margin,tx));
      ctx.strokeText(value,center,ty); ctx.fillText(value,center,ty);
    }
    function glow(cx, cy, r, color) {
      const g = ctx.createRadialGradient(cx,cy,0,cx,cy,r);
      g.addColorStop(0,'#fff4bb'); g.addColorStop(.23,color+'bc'); g.addColorStop(1,color+'00');
      circle(cx,cy,r,r,g);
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
      const k = hero && ['shaolin','wudang','tang','emei','beggar','spear'].indexOf(hero.id);
      const frame = attack ? Math.min(7, Math.floor(age*17)) : k;
      const img = !ally ? army : attack ? attacks[u.index] : friends;
      const col = attack || !ally ? 4 : 3, art = ally ? frame : u.kind;
      const cell = img.naturalWidth / col;
      const flip = ally ? u.left : !u.left;
      circle(cx,cy,n*.39,n*.105,'#1f17126c');
      if (active || u.boss || u === run.s.enemies[0] && !preview) {
        circle(cx,cy,n*.45,n*.145,color+'2b','#392418ba',4);
        circle(cx,cy,n*.45,n*.145,null,active ? '#fff7b6' : '#ffe890',1.7);
        circle(cx,cy,n*.51,n*.174,null,color,1.2);
      }
      if (u.invuln > run.time || u.root > run.time || u.stun > run.time) {
        circle(cx,cy-n*.39,n*.45,n*.49,'#ffdd6135',u.invuln ? '#ffe291' : '#a2ebff',2);
      }
      const jump = Math.abs(Math.sin(u.walk*.38))*n*.035;
      if (cell) {
        ctx.save(); ctx.translate(cx,cy-jump); ctx.scale(flip ? -1 : 1,1);
        if (u.hurt > run.time || run.time - u.hit < .1) ctx.filter='brightness(1.8)';
        const striding = !ally && age < .19 ? n*.08 : 0;
        ctx.drawImage(img,art%col*cell,Math.floor(art/col)*cell,cell,cell,-n*.5-striding,-n*.94+idle*1.25,n,n); ctx.restore();
      }
      const top = cy-n*.95;
      if (!preview) {
        const width = Math.max(19, n*(ally ? .66 : .49));
        const max = ally ? run.stats[run.s.team.indexOf(u)].max : u.max;
        ctx.fillStyle='#221914e0'; ctx.fillRect(cx-width/2-1,top-1,width+2,6);
        ctx.fillStyle=ally ? '#83f4b1' : u.poison ? '#dfa5ff' : '#ff7852';
        ctx.fillRect(cx-width/2,top,width*u.hp/max,4);
      }
      const label = preview ? '' : ally ? hero.name : u.cast ? '蓄力 ' + Math.max(0,u.cast-run.time).toFixed(1) : u.stun>run.time ? '破招' : u.root>run.time ? '定身' : u.boss || u.elite ? foes[u.kind].name : '';
      if (label) text(label,cx,top-5,ally ? '#fff7cd' : '#ffdf91',size*.165);
    }
    function trail(a,b,ink,thick,bend,t) {
      const ax=x(a),ay=y(a),bx=x(b),by=y(b);
      const p=Math.min(1,t*2.5), dx=bx-ax,dy=by-ay;
      const endX=ax+dx*p,endY=ay+dy*p+bend*4*p*(1-p);
      ctx.beginPath();ctx.moveTo(ax,ay);ctx.quadraticCurveTo(ax+dx*p*.5,ay+dy*p*.5+2*bend*p,endX,endY);
      ctx.lineCap='round';
      for (const [d,c] of [[thick*3,ink+'44'],[thick,ink],[thick*.33,'#fff5cf']]) {
        ctx.lineWidth=Math.max(.8,d);ctx.strokeStyle=c;ctx.stroke();
      }
      glow(endX,endY,Math.max(4,thick*2),ink);
    }
    function draw(run, preview, anim) {
      if (!w || !h) return;
      const s = run.s, now = run.time;
      const motion = still.matches ? 0 : preview ? anim : now;
      ctx.clearRect(0,0,w,h);
      glow(w*.164,h*.512,size*(.38+.04*Math.sin(motion*4)),'#ff9625');
      for (let i=0;i<21;i++) {
        const a = ((i*137.55 + motion*(15+i%4*4)) % 1000)/1000;
        const b = (i*.358 + motion*.043)%1;
        circle(a*w,(b+.02*Math.sin(a*33))*h,2.8,1.3,i%2?'#ef8d30b0':'#ffdf91b0');
      }
      for (const lamp of s.lamps) {
        const lx=x(lamp),ly=y(lamp)+Math.sin(motion*3)*3,r=size*.14;
        circle(lx,ly+r*1.4,r*1.55,r*.44,'#8354126e','#ffe69e');
        glow(lx,ly,r*3.4,'#ff9b18');
        circle(lx,ly,r,r*1.18,'#ffab26','#803114'); circle(lx,ly,r*.59,r,'#ffea8b');
        ctx.fillStyle='#832c14';for (const flip of [-1,1]) ctx.fillRect(lx-r*.6,ly+flip*r,r*1.2,3);
        text('河灯',lx,ly-r*1.85,'#fff0a0',size*.15);
      }
      if (s.bossAt-now<=8) {
        const yy=Y(s.bossY)*h/900;
        const g=ctx.createLinearGradient(w*.73,0,w,0);g.addColorStop(0,'#dc421200');g.addColorStop(1,'#b1220f9c');
        ctx.fillStyle=g; ctx.fillRect(.73*w,yy-size*.45,.27*w,size*.9);
        for(let i=0;i<3;i++) text('❮',w*(.975-i*.027)-Math.sin(motion*6)*4,yy+size*.095,'#ffce86',size*.36);
      }
      const units=[];
      for(const e of s.enemies) if(e.hp>0) {
        if(e.cast && e.aim) {
          ctx.save();ctx.setLineDash([8,7]);ctx.strokeStyle='#ff4437';ctx.lineWidth=2.4;
          ctx.beginPath();ctx.moveTo(x(e),y(e));ctx.lineTo(x(e.aim),y(e.aim));ctx.stroke();ctx.restore();
          circle(x(e),y(e),size*.67,size*.67,null,'#ff4b29',4,tau*(e.cast-now)/2.5);
        }
        units.push([e,false]);
      }
      for(const a of s.team) if(a.hp>0) units.push([a,true]);
      units.sort(([a],[b])=>a.y-b.y);
      for(const [u,ally] of units) unit(run,u,ally,motion,preview);
      effects=effects.filter(f=>now-f.at<f.life);
      for (const f of effects) {
        const [a,b,c,d]=f.args, t=Math.max(.01,(now-f.at)/f.life);
        ctx.save();ctx.globalAlpha=Math.min(1,(1-t)*2);
        if(f.type==='text') text(b,x(a)+f.offset*size*.15,y(a)-size*(.55+t*.59),c,size*.19);
        if(f.type==='line') trail(a,b,c,d,0,t);
        if(f.type==='swords') for(let i=0;i<d;i++) trail(a,b,c,d===1?6:2.6,(i-(d-1)/2)*size*.29,t);
        if(f.type==='ring') {
          const k=1-(1-t)**3;
          circle(x(a),y(a),w*c*1312/field.right/1600*k,h*c*6.35/900*k,b+'21',b,2.4);
        }
        if(f.type==='burst') for(let i=0;i<10;i++) {
          const r=size*(.2+(i%4)*.14)*t;
          circle(x(a)+Math.cos(i*2.4)*r,y(a)+Math.sin(i*2.4)*r,3,2,b);
        }
        ctx.restore();
      }
    }
    function add(at,type,...args) {
      if (still.matches && type!=='text') return;
      effects.push({at,type,args,life:type==='text'?.62:type==='ring'?.49:.32,offset:effects.length%3-1});
      if(effects.length>95) effects.shift();
    }
    function point(evt) {
      const rect=canvas.getBoundingClientRect();
      const px=rotated?(evt.clientY-rect.top)/rect.height:(evt.clientX-rect.left)/rect.width;
      const py=rotated?(rect.right-evt.clientX)/rect.width:(evt.clientY-rect.top)/rect.height;
      return { x:(px*1600-288)*field.right/1312, y:(py*900-472)/6.35 };
    }
    return { draw,add,point,resize,clear(){ effects=[]; } };
  }
  globalThis.ChangMing.createScene=createScene;
})();
