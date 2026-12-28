import { stats } from './rules.mjs?v=1.2.0';
import { col, row, distance } from './battle.mjs?v=1.2.0';
import { WIDTH, HEIGHT, project, anchor, cells, floorPath, createTerrace } from './terrace.js?v=1.1.0';

const TAU = Math.PI * 2;
const clamp = n => Math.min(1, Math.max(0, n));
const ease = n => n * n * (3 - 2 * n);
const PREPARE = .23;
const IMPACT = .52;
const enemyPoses = [0, 1, 3, 3, 2, 1, 0];
const heroPoses = [0, 1, 2, 3, 4, 5, 0];
const heroHeight = [167, 165, 155, 154];
const beastHeight = [104, 137, 177, 143];
// 只在棋盘以外用碑座和栏杆遮住探出台沿的衣摆。
const foreground = new Path2D('M0 165 L135 207 L174 248 L186 430 L172 498 L201 550 L204 581 L132 645 L203 664 H1774 V887 H0 Z');
for (const x of [280, 540, 784, 1017, 1249, 1497, 1691]) {
  foreground.rect(x - 18, 648, 36, 16);
}
const maple = new Path2D('M0 5 L-8 7 L-6 4 L-14 -1 L-9 -2 L-10 -7 L-4 -3 L-2 -14 L2 -4 L8 -9 L7 -3 L13 -3 L7 3 L10 5 L2 5 L3 10 L1 10 Z');
const colors = {
  sword: '#ffde82', lance: '#ff9c40', palm: '#ffbe42', arrow: '#b5ff72',
  bite: '#ff6c44', axe: '#f25e35', breath: '#58c6fc', flame: '#ff4c65',
  thunder: '#c99dff', fire: '#ff7129',
};

export async function loadArt() {
  const names = ['court', 'heroes', 'monsters', 'portraits', 'tablets', 'relics', 'stride', 'prowl'];
  const images = {};
  await Promise.all(names.map(key => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      images[key] = img;
      // 在布阵前解码动作图集，避免第一步和第一剑临时解码。
      if (img.decode) await img.decode().catch(() => {});
      resolve();
    };
    img.onerror = () => reject(new Error(key));
    const version = key === 'court' || key === 'portraits' ? '1.1.0' : '1.0.0';
    img.src = new URL('./art/' + key + '.webp?v=' + version, import.meta.url);
  })));
  return images;
}

export function createScene(canvas, ground, art) {
  const ctx = canvas.getContext('2d');
  const terrace = createTerrace(ground);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let run;
  let actors = [];
  let strikes = [];
  let start = 0;
  let span = 1;
  let last = 0;
  let burst = null;
  let loot = null;
  let hover = null;
  let frozen = false;
  let frameId = 0;
  let now = 0;
  let previousTime = null;
  let pending = null;
  let onImpact = null;
  const glyphs = new Map();
  const centres = new Map();
  const silhouettes = new Map();
  let correction = 1;
  const clock = () => now;

  function resize() {
    const ratio = Math.min(2.5, window.devicePixelRatio || 1, 2048 / (canvas.clientWidth || 1));
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    if (!canvas.width || !canvas.height) return;
    terrace.resize(canvas.width, canvas.height);
    correction = WIDTH * canvas.height / (HEIGHT * canvas.width);
    ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    if (run) paint(clock());
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function path(draw, stroke, width, fill) {
    ctx.beginPath();
    draw();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }

  function ring(x, y, rx, ry, ink, line, fill) {
    path(() => ctx.ellipse(x, y, rx, ry, 0, 0, TAU), ink, line, fill);
  }

  function light(x, y, radius, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  // 将阵纹光晕只绘制一次，战斗中复用纹理，避免每帧给几十条路径做模糊。
  function glyph(color, lotus) {
    const key = color + lotus;
    if (glyphs.has(key)) return glyphs.get(key);
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = 256;
    const g = sheet.getContext('2d');
    g.translate(128, 128);
    g.strokeStyle = color;
    g.lineWidth = lotus ? 3 : 2;
    g.shadowColor = color;
    g.shadowBlur = 8;
    for (const r of lotus ? [100, 86] : [100, 94, 78, 74]) {
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.stroke();
    }
    const divisions = lotus ? 12 : 8;
    for (let i = 0; i < divisions; i++) {
      g.rotate(TAU / divisions);
      if (lotus) {
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(-26, 39, 0, 77);
        g.quadraticCurveTo(26, 39, 0, 0);
        g.fillStyle = color + '38';
        g.fill();
        g.stroke();
      } else {
        g.fillStyle = color;
        // 乾、兑、离、震、坤、艮、坎、巽。把卦爻刻在两道金环之间。
        const pattern = [7, 3, 5, 1, 0, 4, 2, 6][i];
        for (let bit = 0; bit < 3; bit++) {
          const y = 80 + bit * 5;
          if (pattern & 1 << bit) g.fillRect(-14, y, 28, 2.5);
          else {
            g.fillRect(-14, y, 11, 2.5);
            g.fillRect(3, y, 11, 2.5);
          }
        }
        g.save();
        g.rotate(TAU / 16);
        g.beginPath();
        g.moveTo(0, 110);
        g.lineTo(5, 97);
        g.lineTo(0, 69);
        g.lineTo(-5, 97);
        g.fill();
        g.restore();
      }
    }
    glyphs.set(key, sheet);
    return sheet;
  }

  function aura(x, y, radius, color, angle, lotus = false) {
    const half = radius * 1.28;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(glyph(color, lotus), -half, -half, 2 * half, 2 * half);
    ctx.restore();
  }

  function floor(t) {
    terrace.paint(run);
    if (hover !== null) {
      ctx.fillStyle = '#99ffdc76';
      ctx.fill(cells[hover]);
      ctx.strokeStyle = '#e7fff3';
      ctx.lineWidth = 3;
      ctx.stroke(cells[hover]);
    }
    if (run.phase !== 'setup') {
      for (const h of run.crew) {
        if (run.crew.concat(run.foes).some(u => u.hp && u.p === h.home)) continue;
        const { x, y, scale } = anchor(h.home);
        ctx.save();
        ctx.translate(x, y - 17 * scale);
        ctx.scale(scale, scale * .51);
        light(0, 0, 63, '#56ffcc4d');
        aura(0, 0, 39, '#c2ffe8', 0, true);
        ctx.restore();
      }
    }
    if (loot !== null && run.phase === 'return' && !onImpact) {
      const spot = anchor(loot);
      const x = spot.x;
      const y = spot.y - 34;
      light(x, y, 88, '#ffa640ae');
      const beam = ctx.createLinearGradient(x, y - 110, x, y + 32);
      beam.addColorStop(0, '#ffbf2600');
      beam.addColorStop(1, '#fff194b0');
      ctx.fillStyle = beam;
      ctx.fillRect(x - 18, y - 110, 36, 142);
      ring(x, y + 32, 40, 9, '#fff698', 3, '#ffba3254');
      ctx.save();
      ctx.translate(x, y - 9 + 6 * Math.cos(t / 220));
      ctx.rotate(-.58);
      const id = run.drops[0]?.id ?? 0;
      const sw = art.relics.width / 4;
      const sh = art.relics.height / 3;
      ctx.drawImage(art.relics, (id % 4) * sw, Math.floor(id / 4) * sh, sw, sh, -40, -40, 80, 80);
      ctx.restore();
    }
  }

  function meter(x, y, unit, boss, hp) {
    const width = boss ? 144 : 54;
    const height = boss ? 10 : 5;
    const left = x - width / 2;
    ctx.fillStyle = '#201e25e8';
    ctx.fillRect(left - 2, y - 2, width + 4, height + 4);
    const ink = ctx.createLinearGradient(0, y, 0, y + height);
    ink.addColorStop(0, unit.enemy ? '#ffdda0' : '#d2ffe6');
    ink.addColorStop(.42, unit.enemy ? '#ff6c4d' : '#72ebc0');
    ink.addColorStop(1, unit.enemy ? '#cc3425' : '#238e78');
    ctx.fillStyle = ink;
    ctx.fillRect(left, y, width * clamp(hp / unit.max), height);
    if (boss) {
      ctx.strokeStyle = '#f9d583';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(left - 2, y - 3, width + 4, height + 6);
      for (const dx of [-1, 1]) {
        ctx.save();
        ctx.translate(x + dx * (width / 2 + 3), y + height / 2);
        ctx.scale(dx, 1);
        path(() => {
          ctx.moveTo(-8, -8);
          ctx.lineTo(0, -12);
          ctx.quadraticCurveTo(9, -2, 17, 0);
          ctx.quadraticCurveTo(9, 2, 0, 12);
          ctx.lineTo(-8, 8);
          ctx.lineTo(-2, 0);
          ctx.closePath();
        }, '#ffdb89', 2, '#604125');
        ctx.translate(4, 0);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#ffe6a6';
        ctx.fillRect(-3.8, -3.8, 7.6, 7.6);
        ctx.restore();
      }
    }
  }

  function place(u, t, k) {
    const moving = u.from !== u.p && k < 1;
    // 在石台上先迈步，再投到屏幕上。走斜向消失点的列时，脚步也一直对准该列。
    const launch = u.continuous ? 0 : 1 - k;
    const settle = u.stop ? k : 0;
    const stride = k + .84 * k * (1 - k) * (settle - launch);
    const across = col(u.from) + (col(u.p) - col(u.from)) * stride;
    const lane = row(u.from) + (row(u.p) - row(u.from)) * stride;
    const spot = project(across + .5, lane + .79);
    const boss = u.enemy && u.kind >= 2;
    const acting = u.attack && k < .91;
    const flip = u.direction !== (u.enemy ? -1 : 1);
    const jumping = moving ? Math.sin(k * TAU) ** 2 * 4 : 0;
    const thrust = k < PREPARE ? -7 * ease(k / PREPARE) :
      k < IMPACT ? -7 + 26 * ease((k - PREPARE) / (IMPACT - PREPARE)) : 19 * (1 - ease(clamp((k - IMPACT) / .39)));
    const recoil = u.hit && k > IMPACT ? Math.sin(clamp((k - IMPACT) / .25) * Math.PI) * 9 : 0;
    const floating = (!u.enemy && u.kind === 0) || (boss && u.kind === 2);
    const lift = floating && !reduce.matches ? 8 + Math.sin(t / 420) * 4 : 0;
    const poses = u.enemy ? enemyPoses : heroPoses;
    const index = k < .10 ? 0 : k < PREPARE ? 1 : k < .35 ? 2 : k < IMPACT ? 3 : k < .70 ? 4 : k < .86 ? 5 : 6;
    const frame = moving ? Math.floor(k * 6) : acting ? poses[index] : 0;
    const sheet = u.enemy ? (moving ? art.prowl : art.monsters) : (moving ? art.stride : art.heroes);
    const sw = sheet.width / (moving || !u.enemy ? 6 : 4);
    const sh = sheet.height / 4;
    // 脚下落点服从棋盘，画面长宽比变化时人物比例保持不变。
    const scale = spot.scale / Math.sqrt(correction);
    const height = (u.enemy ? beastHeight : heroHeight)[u.kind] * scale;
    const width = height * sw / sh * correction;
    const bottom = spot.y - (jumping + lift) * scale;
    const x = spot.x + u.direction * ((acting ? thrust : 0) - recoil) * scale;
    const y = bottom - height * .49;
    const alpha = u.hp || onImpact ? 1 : clamp((.98 - k) / .36);
    return {
      ...u, x, y, spot, scale, boss, acting, flip, sheet, bottom, frame, sw, sh, width, height, alpha,
      selected: !u.enemy && run.pick === u.id,
    };
  }

  // 用每帧自身的轮廓投影，半尺寸图集足以表现柔和的影缘。
  function silhouette(sheet) {
    if (!silhouettes.has(sheet)) {
      const buffer = document.createElement('canvas');
      buffer.width = sheet.width / 2;
      buffer.height = sheet.height / 2;
      const g = buffer.getContext('2d');
      g.drawImage(sheet, 0, 0, buffer.width, buffer.height);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#172137';
      g.fillRect(0, 0, buffer.width, buffer.height);
      silhouettes.set(sheet, buffer);
    }
    return silhouettes.get(sheet);
  }

  function sprite(u, shadow) {
    const { sw, sh, sheet, width, height } = u;
    const source = shadow ? silhouette(sheet) : sheet;
    const ratio = source.width / sheet.width;
    const offset = u.boss ? width * .071 : 0;
    if (u.flip) ctx.scale(-1, 1);
    ctx.drawImage(source, u.frame * sw * ratio, u.kind * sh * ratio, sw * ratio, sh * ratio,
      offset - width / 2, -height, width, height);
  }

  // 近排人物头肩会伸到上一排。取物时按从前到后的顺序命中立绘，落子仍以石格为准。
  function pickUnit(event) {
    const box = canvas.getBoundingClientRect();
    const a = (event.clientX - box.left) / box.width;
    const b = (event.clientY - box.top) / box.height;
    const rotated = window.matchMedia('(orientation: portrait)').matches;
    const x = WIDTH * (rotated ? b : a);
    const y = HEIGHT * (rotated ? 1 - a : b);
    for (const u of Array.from(centres.values()).reverse()) {
      if (!u.hp) continue;
      const px = (x - u.x) / u.width * (u.flip ? -1 : 1) + (u.boss ? .429 : .5);
      const py = 1 + (y - u.bottom) / u.height;
      if (px < 0 || px >= 1 || py < 0 || py >= 1) continue;
      const sx = Math.floor((u.frame + px) * u.sw / 2);
      const sy = Math.floor((u.kind + py) * u.sh / 2);
      const mask = silhouette(u.sheet).getContext('2d');
      if (mask.getImageData(sx, sy, 1, 1).data[3] > 70) return u;
    }
    return null;
  }

  function shadow(u, t) {
    if (!u.alpha) return;
    const { spot, x, bottom, alpha } = u;
    const foot = spot.y;
    ctx.save();
    ctx.translate(x, foot);
    ctx.globalAlpha = alpha * .29;
    ctx.transform(1, 0, .54, -.29, 0, 0);
    ctx.translate(0, bottom - foot);
    sprite(u, true);
    ctx.restore();
    ctx.save();
    ctx.translate(spot.x, foot - 3);
    ctx.globalAlpha = alpha;
    ctx.scale(spot.scale, spot.scale * .21);
    light(0, 0, u.boss ? 144 : 87, '#171c2d99');
    light(0, 0, u.boss ? 92 : 51, '#15172966');
    if (u.selected) {
      ctx.scale(1, 1.32);
      light(0, 0, 90, '#ffbf4063');
      aura(0, 0, 73, '#ffe38a', t / 2000);
      ring(0, 0, 60, 60, '#fff6b6', 2.5);
    }
    ctx.restore();
  }

  function actor(u, t, k) {
    if (!u.alpha) return;
    const { x, y, bottom, scale } = u;
    ctx.save();
    ctx.globalAlpha = u.alpha;
    if (!u.enemy && u.kind === 0 && u.acting) {
      ctx.save();
      ctx.globalAlpha *= clamp(k * 6) * clamp((.9 - k) * 4);
      ctx.translate(x, y);
      ctx.scale(correction, 1);
      aura(0, 0, (81 + 9 * k) * scale, '#ffe083', t / 510);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(x, bottom);
    if (u.hit && k > IMPACT && k < .65) {
      ctx.shadowColor = '#ffef96';
      ctx.shadowBlur = 14;
    }
    sprite(u, false);
    ctx.restore();
    if (u.frozen) {
      light(x, y, 72 * scale, '#baf6ffcc');
      aura(x, y, 42 * scale, '#aeefff', t / 400);
    }
    ctx.restore();
  }

  function health(u) {
    const hp = onImpact ? u.oldHp : u.hp;
    if (hp <= 0 || (!u.enemy && hp >= u.max) || run.phase === 'setup') return;
    meter(u.x, Math.max(103, u.bottom - u.height - (u.boss ? 10 : 4)), u, u.boss, hp);
  }

  function flare(x, y, color, p) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha *= 1 - p;
    light(0, 0, 60, color);
    for (let n = 0; n < 13; n++) {
      ctx.rotate(2.4);
      const r = (32 + (n * 29) % 50) * (.3 + p);
      path(() => {
        ctx.moveTo(1 + p * 35, 0);
        ctx.lineTo(r, 0);
        ctx.lineTo(2 + p * 51, 4);
      }, null, 0, n % 2 ? color : '#fffde2');
    }
    ctx.restore();
  }

  function featheredBlade(style) {
    const sword = style === 'sword';
    const lance = style === 'lance';
    const length = sword ? 80 : lance ? 58 : 26;
    const radius = lance ? 10 : 6;
    const outline = () => {
      ctx.moveTo(0, 0);
      ctx.lineTo(-length * .36, -radius);
      ctx.lineTo(-length, -radius * .68);
      ctx.lineTo(-length * .92, 0);
      ctx.lineTo(-length, radius * .68);
      ctx.lineTo(-length * .36, radius);
      ctx.closePath();
    };
    ctx.fillStyle = sword ? '#303745' : '#63502a';
    ctx.fillRect(-111, -2.6, 111 - length + 9, 5.2);
    ctx.fillStyle = '#ffde8d';
    ctx.fillRect(-111, -2.8, 111 - length + 7, 1.5);
    path(outline, '#ffe899', 1.7, sword ? '#31658d' : '#7899a3');
    path(() => {
      ctx.moveTo(0, 0);
      ctx.lineTo(-length * .36, -radius);
      ctx.lineTo(-length, -radius * .68);
      ctx.lineTo(-length * .94, -1);
      ctx.closePath();
    }, null, 0, '#fffce6');
    if (sword) {
      path(() => {
        ctx.moveTo(-68, -14);
        ctx.quadraticCurveTo(-92, -9, -92, 0);
        ctx.quadraticCurveTo(-92, 9, -68, 14);
        ctx.quadraticCurveTo(-82, 0, -68, -14);
      }, '#ffef9c', 1.5, '#b47036');
      ring(-81, 0, 6, 5, '#ffe080', 2, '#196168');
      ring(-111, 0, 4, 4, '#ffe080', 1.5, '#db922f');
    } else if (lance) {
      path(() => {
        ctx.moveTo(-52, -5);
        ctx.quadraticCurveTo(-70, -7, -102, 14);
        ctx.quadraticCurveTo(-80, 7, -70, 18);
        ctx.lineTo(-52, 4);
      }, '#fdac4d', 1.5, '#c13320');
    } else {
      for (const side of [1, -1]) {
        path(() => {
          ctx.moveTo(-112, 0);
          ctx.lineTo(-118, side * 6);
          ctx.lineTo(-96, side * 6);
          ctx.lineTo(-88, 0);
        }, '#c2ed97', 1, '#4e7a59');
      }
    }
  }

  function bolt(style, color, length, p) {
    ctx.save();
    const tip = length * p;
    const weapon = ['sword', 'arrow', 'lance'].includes(style);
    const tail = Math.min(weapon ? 330 : 175, tip);
    ctx.translate(tip, 0);
    const gradient = ctx.createLinearGradient(-tail, 0, 0, 0);
    gradient.addColorStop(0, color + '00');
    gradient.addColorStop(.72, color + 'b0');
    gradient.addColorStop(1, color + '36');
    path(() => {
      ctx.moveTo(-tail, 0);
      ctx.quadraticCurveTo(-45, -20, 0, 0);
      ctx.quadraticCurveTo(-45, 20, -tail, 0);
    }, null, 0, gradient);
    if (weapon) {
      for (let i = 0; i < 8; i++) {
        const x = -tail * ((p * .53 + i * .147) % 1);
        ctx.fillStyle = i % 2 ? '#fff5af' : color;
        ctx.fillRect(x, Math.sin(i * 2.1 + p * 7) * (5 + i), 4 + i, 1.7);
      }
      light(-42, 0, 58, color + 'a3');
      featheredBlade(style);
    } else if (style === 'palm') {
      aura(0, 0, 40, '#ffd668', 0);
      ring(0, 5, 13, 16, '#fff1b0', 2, '#ffd663');
      for (let j = -1; j <= 2; j++) ring(j * 6 - 3, -12, 2.8, 13 - Math.abs(j), null, 0, '#fff2b5');
    } else {
      light(0, 0, 28, color);
      path(() => ctx.arc(-21, 0, 26, -1.1, 1.1), '#fff4c9', 4);
    }
    ctx.restore();
  }

  function effect(event, k) {
    if (event.type === 'step') return;
    if (event.type === 'breach') {
      if (k < IMPACT) return;
      ctx.fillStyle = 'rgba(207,46,19,' + (.45 * (1 - k) / (1 - IMPACT)) + ')';
      ctx.fillRect(0, 0, 170, HEIGHT);
      return;
    }
    if (event.type === 'frost') {
      const target = centres.get(event.id);
      if (target && k >= IMPACT) light(target.x, target.y, 78 * target.scale, '#83faffbb');
      return;
    }
    // 受击目标同拍也可能在走格，弹道和伤害数字跟随当帧立绘。
    const source = centres.get(event.id);
    const target = centres.get(event.target);
    if (!source || !target) return;
    const { x, y } = source;
    const { x: tx, y: ty } = target;
    const { style, amount } = event;
    const color = colors[style];
    const len = Math.hypot(tx - x, ty - y);
    if (k < PREPARE) return;
    if (k < .69 && !reduce.matches) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(ty - y, tx - x));
      ctx.globalAlpha = clamp((k - PREPARE) * 14) * clamp((.69 - k) * 6);
      if (style === 'thunder') {
        path(() => {
          ctx.moveTo(0, 0);
          for (let n = 1; n < 10; n++) ctx.lineTo(len * n / 10, Math.sin(n * 7.8 + k * 39) * 16);
          ctx.lineTo(len, 0);
        }, '#c69dff', 7);
        ctx.strokeStyle = '#fffefa';
        ctx.lineWidth = 2.3;
        ctx.stroke();
      } else {
        const n = style === 'sword' ? Math.min(5, event.count + 2) : Math.min(5, event.count);
        for (let i = 0; i < n; i++) {
          const delay = i * .017;
          const p = clamp(.18 + .82 * (k - PREPARE - delay) / (IMPACT - PREPARE - delay));
          const fan = (i - (n - 1) / 2) * 33;
          ctx.save();
          if (n > 1) {
            ctx.translate(0, fan * Math.sin(p * Math.PI));
            ctx.translate(len * p, 0);
            ctx.rotate(Math.atan2(fan * Math.PI * Math.cos(p * Math.PI), len));
            ctx.translate(-len * p, 0);
          }
          bolt(style, color, len, p);
          ctx.restore();
        }
      }
      ctx.restore();
    }
    if (k < IMPACT) return;
    const p = clamp((k - IMPACT) / (1 - IMPACT));
    if (!reduce.matches) {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(target.scale * correction, target.scale);
      flare(0, 0, color, p);
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = clamp((1 - p) * 3);
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.font = 'bold ' + (event.crit ? '39' : '31') + 'px Georgia, serif';
    const label = event.reborn ? '复生' : event.crit ? amount + '!' : String(amount);
    const dy = Math.max(108, ty - 33 - p * 57);
    const dx = tx + event.offset * 31;
    ctx.strokeStyle = '#3d221be0';
    ctx.strokeText(label, dx, dy);
    ctx.fillStyle = event.reborn ? '#97ffd7' : typeof event.target === 'string' ? '#ffefb7' : '#ff9781';
    ctx.fillText(label, dx, dy);
    ctx.restore();
  }

  function paint(time) {
    const t = reduce.matches ? 0 : time;
    const k = clamp((time - start) / span);
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    floor(t);
    const pose = reduce.matches ? 1 : k;
    const sorted = actors.map(u => place(u, t, pose)).sort((a, b) => a.spot.y - b.spot.y);
    centres.clear();
    ctx.save();
    ctx.clip(floorPath);
    for (const u of sorted) {
      centres.set(u.id, u);
      shadow(u, t);
    }
    ctx.restore();
    for (const u of sorted) actor(u, t, pose);
    ctx.save();
    ctx.clip(foreground);
    ctx.drawImage(art.court, 0, 0, WIDTH, HEIGHT);
    ctx.restore();
    for (const u of sorted) health(u);
    if (k < 1) for (const event of strikes) effect(event, k);
    if (burst && time - burst.time < 830) {
      const p = (time - burst.time) / 830;
      const { x, y, scale } = centres.get(burst.id)?.spot ?? anchor(burst.p);
      ctx.save();
      ctx.globalAlpha = (1 - p) * .95;
      ctx.translate(x, y - scale * 66);
      ctx.scale(scale * correction, scale);
      aura(0, 0, 55 + p * 80, '#fff3af', p * 1.5);
      light(0, 0, 114, '#ffcb56cb');
      ctx.restore();
    }
    if (!reduce.matches) {
      light(1550, 148, 34 + 5 * Math.sin(t / 73), '#ffac3d99');
      light(1651, 229, 41 + 6 * Math.cos(t / 79), '#ffa326b3');
      light(111, 371, 93 + Math.sin(t / 600) * 18, '#61ffec52');
      for (let i = 0; i < 22; i++) {
        const x = ((i * 701 + t * .023) % (WIDTH + 100)) - 50;
        const y = 105 + (i * 233 + t * .014) % 630 + 12 * Math.sin(i + t / 700);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(i + t / 850);
        if (i % 3) ring(0, 0, 2.6, 2.6, null, 0, '#fff9c8b0');
        else {
          const size = .39 + i * .027;
          ctx.scale(size, size * (.72 + .24 * Math.sin(t / 310 + i)));
          ctx.fillStyle = i % 2 ? '#b12e1dce' : '#da4b1fb5';
          ctx.fill(maple);
        }
        ctx.restore();
      }
    }
  }

  // 用同一条时间线驱动逻辑和动画。暂停不积累时间，掉帧时不补跑多拍。
  function frame(timestamp) {
    if (frozen) return;
    if (previousTime !== null) now += Math.max(0, Math.min(48, timestamp - previousTime));
    previousTime = timestamp;
    if (onImpact && now >= start + span * IMPACT) {
      const apply = onImpact;
      onImpact = null;
      apply();
    }
    if (pending && now >= pending.at) {
      const fire = pending.fn;
      pending = null;
      fire();
    } else if (run && (pending || now < start + span || (burst && now < burst.time + 880) || now - last > 40)) {
      paint(now);
      last = now;
    }
    if (!frozen) frameId = requestAnimationFrame(frame);
  }

  function sync(next, events = [], duration = 1, impact = null) {
    run = next;
    onImpact = impact;
    const old = new Map(actors.filter(u => u.hp).map(u => [u.id, u]));
    const counts = new Map();
    for (const e of events) {
      if (e.type !== 'hit') continue;
      e.offset = counts.get(e.target) || 0;
      counts.set(e.target, e.offset + 1);
    }
    strikes = events;
    span = duration;
    start = clock();
    // 清场会从规则层移除整批妖兽，画面仍要保留它们最后一拍的移动、攻击和受击。
    const units = run.crew.concat(run.foes).filter(u => u.hp || (events.length && old.has(u.id)));
    if (events.length && !run.foes.length) {
      for (const u of old.values()) {
        if (!u.enemy) continue;
        const dest = events.find(e => e.type === 'step' && e.id === u.id)?.to;
        units.push({ id: u.id, p: dest ?? u.p, hp: 0, max: u.max, kind: u.kind });
      }
    }
    actors = units.map(u => {
      const enemy = u.kind !== undefined;
      const previous = old.get(u.id);
      const hit = events.some(e => e.target === u.id);
      const attack = events.find(e => e.id === u.id && e.type === 'hit' && !['fire', 'thunder'].includes(e.style));
      const from = events.find(e => e.id === u.id && e.type === 'step')?.from ?? u.p;
      const aim = attack?.to ?? u.p;
      const info = !enemy && stats(run, u);
      const opponents = enemy ? run.crew : run.foes;
      const delta = u.p - from;
      const stop = run.phase === 'return'
        ? enemy || run.steps[0]?.[u.id] !== u.p + delta
        : (enemy && col(u.p) === 0) ||
          opponents.some(v => v.hp && distance(u.p, v.p) <= (enemy ? 1 : info.reach));
      return {
        id: u.id, p: u.p, from, hp: u.hp, oldHp: previous?.hp ?? u.hp,
        max: enemy ? u.max : info.max,
        enemy, kind: enemy ? u.kind : u.id, frozen: u.frozen, hit, attack,
        stop, continuous: previous && !previous.stop && previous.p - previous.from === delta,
        direction: Math.sign(col(aim) - col(from)) || (from !== u.p && previous?.direction) || (enemy ? -1 : 1),
      };
    });
    if (run.phase !== 'return') loot = null;
    else if (run.ward && loot === null) loot = events.filter(e => e.kill).pop()?.to ?? null;
    paint(start);
  }

  function freeze(paused) {
    if (paused === frozen) return;
    frozen = paused;
    previousTime = null;
    if (paused) cancelAnimationFrame(frameId);
    else frameId = requestAnimationFrame(frame);
  }

  frameId = requestAnimationFrame(frame);
  return {
    sync, freeze, pickUnit,
    cue(delay, fn) {
      pending = fn ? { at: Math.max(now + delay, start + span), fn } : null;
    },
    focus() {
      if (!run) return;
      for (const u of actors) {
        if (u.enemy) continue;
        const hero = run.crew[u.id];
        u.max = stats(run, hero).max;
        u.hp = hero.hp;
      }
      paint(clock());
    },
    glow(p, id) { burst = { time: clock(), p, id }; },
    target(p) { hover = p; },
  };
}
