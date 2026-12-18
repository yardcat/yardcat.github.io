import { colors, stars, towers } from './rules.mjs?v=0.5.0';
import { AFTERGLOW } from './battle.mjs?v=0.5.0';
import { castLight, glint, arrival } from './attack-fx.js?v=0.4.0';

const sheets = ['action-dawn', 'action-jade', 'action-mist', 'action-moon'];
const sheetFor = type => type >= 12 ? 'action-friends' : sheets[Math.floor(type / 3)];
// 以立绘脚底为原点，按 270 × 180 的原画比例记录蓄力点、发光点和重心前移量。
// 苏轼从杖底起浪，其他人从手中法器或兵刃尖端出光。
const sockets = [
  [-75, -151, 115, -69, 10], [27, -153, 62, -3, 4], [48, -156, 97, -91, 13],
  [44, -145, 95, -44, 15], [44, -105, 97, -108, 3], [-93, -143, 112, -85, 10],
  [-44, -140, 95, -85, 13], [57, -126, 74, -99, 4], [-68, -117, 99, -108, 6],
  [41, -132, 60, -92, 5], [-69, -136, 80, -91, 5], [101, -70, 124, -75, 14],
  [61, -112, 68, -50, 4], [42, -73, 62, -77, 8],
  [54, -58, 84, -31, 12], [48, -111, 56, -104, 4],
];
const airborne = [3, 6, 7, 9];
const serene = [4, 7, 8, 9, 10];
const clamp = n => Math.min(1, Math.max(0, n));
const ease = t => t * t * (3 - 2 * t);
const height = rank => 100 + 6 * rank;
const angle = Math.PI * 2;

// 一次出手有一个主动作，副目标共用它的轨迹。高攻速人物缩短起手和收势，命中帧固定。
export function cue(e, x, y, targets, time) {
  const { type, rank } = e;
  const face = e.face ?? (x > 520 ? -1 : 1);
  const age = time - e.born;
  const lead = Math.min(.26, e.cooldown * .55);
  if (age < -lead || age >= AFTERGLOW) return null;
  const [ax, ay, bx, by, step] = sockets[type];
  const size = height(rank) / 180;
  const rush = type === 13 || type === 14;
  const travel = rush ? lead * .66 : Math.min(.104, lead * .43);
  const gather = clamp((age + lead) / (lead - travel));
  const flight = clamp(1 + age / travel);
  const recover = clamp(age / Math.min(.21, e.cooldown * .42));
  const faceUp = airborne.includes(type);
  let dx = age < -travel ? -5 * gather : (step - 5 * (1 - flight) ** 2) * (1 - ease(recover));
  let dy = age < -travel ? -Math.sin(gather * Math.PI / 2) * (faceUp ? 10 : 3)
    : (faceUp ? -7 : 2) * (1 - recover);
  let frame = age < -travel ? (gather < .44 ? 1 : 2) : recover < .24 ? 3 : recover < .81 ? 4 : 0;
  if (type >= 12) frame = age < -travel ? 1 : recover < .39 ? 2 : recover < .92 ? 3 : 0;
  if (rush && flight > 0) {
    // 飞腿对准主目标，摩托车冲到车道尽头。落点始终是出手时锁定的位置。
    const reach = t => Math.hypot(t.x - x, t.y - y);
    const hit = type === 13 ? targets[0] : targets.reduce((a, b) => reach(a) > reach(b) ? a : b);
    const p = ease(flight) * (1 - ease(recover));
    dx = ((hit.x - x) * face - (type === 13 ? 32 : 9)) * p;
    dy = (hit.y + 28 - y) * p - (type === 13 ? 37 : 5) * Math.sin(Math.PI * p);
  }
  return {
    type, rank, cell: e.cell, face, age, gather, flight, recover, frame, targets,
    powered: e.empowered, fade: clamp(age / AFTERGLOW),
    ink: towers[type].color, x, y, dx: dx * face, dy,
    chargeX: x + (ax * size - 5) * face, chargeY: y + 14 + ay * size,
    tipX: x + (bx * size + step) * face, tipY: y + 14 + by * size + (faceUp ? -7 : 2),
  };
}

function disc(ctx, x, y, rx, ry, fill, rim, weight = 2) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, angle);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (rim) { ctx.lineWidth = weight; ctx.strokeStyle = rim; ctx.stroke(); }
}

export function pedestal(ctx, x, y, active) {
  const rim = ctx.createLinearGradient(x - 33, y, x + 33, y);
  ['#94602a', '#ffd789', '#bc812d', '#ffedac', '#a0652b'].forEach((c, i) => rim.addColorStop(i / 4, c));
  const top = ctx.createLinearGradient(x, y - 10, x, y + 10);
  top.addColorStop(0, active ? '#054443' : '#ac753d');
  top.addColorStop(1, active ? '#41c6ac' : '#ffdb8b');
  const radius = active ? 35 : 29;
  disc(ctx, x, y + 5, radius + 3, 10, '#4c321873');
  disc(ctx, x, y + 3, radius, 9, rim, '#714422', 1);
  disc(ctx, x, y, radius, 9, top, '#fff1ad', 1.5);
  disc(ctx, x, y, radius - 4, 7, null, rim, 1.6);
}

export function createMotion(need) {
  const arrivals = new WeakMap();
  function summon(t, time) {
    arrivals.set(t, time);
  }

  function figure(ctx, sheet, type, frame, x, foot, h, face) {
    const campus = type >= 12;
    const w = sheet.naturalWidth / (campus ? 4 : 5), sh = sheet.naturalHeight / (campus ? 4 : 3);
    const width = campus ? h : 1.5 * h;
    const sx = campus ? Math.min(frame, 3) : frame;
    const sy = campus ? type - 12 : type % 3;
    ctx.save();
    ctx.translate(x, foot);
    ctx.scale(face, 1);
    ctx.drawImage(sheet, sx * w, sy * sh, w, sh, -width / 2, -.95 * h, width, h);
    ctx.restore();
  }

  function hero(ctx, t, x, y, time, action, calm, showGrade = true) {
    const { type, rank } = t;
    const sheet = need(sheetFor(type));
    const light = colors[towers[type].cost - 1];
    const ink = towers[type].color;
    const spin = calm ? 0 : time * 2 + type;
    const h = height(rank);
    const disabled = t.off > time;
    const entry = arrivals.get(t);
    const entering = !calm && entry !== undefined && time - entry < .66;
    const pose = !calm && !disabled && action && action.recover < 1 ? action : null;
    const face = pose?.face ?? t.face ?? (x > 520 ? -1 : 1);
    let frame = 0, offset = 0, lift = 0;

    if (entering) {
      const k = clamp((time - entry) / .66);
      const drop = clamp(k / .47);
      lift = -62 * (1 - drop * drop) + (k >= .47 ? 4 * Math.sin((k - .47) * 16) * (1 - k) : 0);
      frame = k < .34 ? 2 : k < .55 ? 3 : k < .78 ? 4 : 0;
      arrival(ctx, x, y + 12, k, ink, rank);
    } else if (pose) {
      frame = pose.frame;
      offset = pose.dx;
      lift = pose.dy;
    } else if (!calm && !disabled) {
      // 错开每个角色的待机动作，仙子悬浮，文士闭目聚气，武将变换站姿。
      const rest = (time + type * .36 + t.cell * .09) % 3.9;
      lift = (airborne.includes(type) ? -5 : -1.7) * (1 + Math.sin(spin));
      if (rest > 3.22 && rest < 3.7) {
        frame = 1;
        if (!serene.includes(type)) offset = -3 * face * Math.sin((rest - 3.22) * 6.55);
      }
    }

    ctx.save();
    pedestal(ctx, x, y + 13, true);
    if (rank || pose) {
      const arc = pose ? (1 - pose.recover) * pose.gather : 0;
      disc(ctx, x, y + 12, 39 + arc * 7, 14 + arc * 4, null, light);
      for (let i = 0; i < 2 + rank; i++) {
        const a = spin + i * angle / (2 + rank);
        disc(ctx, x + Math.cos(a) * 37, y - 10 + Math.sin(a) * 17, 2.5, 4, light);
      }
    }
    if (sheet.naturalWidth) {
      if (disabled) ctx.globalAlpha = .62;
      // 只在冲刺换帧处留一帧低亮残影，角色本身逐帧重画，不拉伸。
      if (pose && (frame === 3 || type === 13 || type === 14) && pose.flight < .96) {
        ctx.globalAlpha = .24 * (1 - pose.flight);
        figure(ctx, sheet, type, 2, x - 5 * face, y + 9, h, face);
        ctx.globalAlpha = 1;
      }
      figure(ctx, sheet, type, frame, x + offset, y + 14 + lift, h, face);
      ctx.globalAlpha = 1;
    } else glint(ctx, x, y - 30, 22, ink);
    if (pose?.frame === 2) glint(ctx, pose.chargeX, pose.chargeY, 7 + 11 * pose.gather, ink);
    if (entering) glint(ctx, x, y - 28, 27 * (1 - (time - entry) / .66), ink);
    ctx.font = 'bold 20px sans-serif';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#512912';
    ctx.fillStyle = '#ffe475';
    if (showGrade) {
      ctx.strokeText(stars[rank], x, y + 20);
      ctx.fillText(stars[rank], x, y + 20);
    }
    if (disabled && showGrade) {
      ctx.font = 'bold 27px sans-serif';
      ctx.fillStyle = '#ffd0ca';
      ctx.strokeText('停', x, y - 42);
      ctx.fillText('停', x, y - 42);
    }
    ctx.restore();
  }

  // 图鉴与战场共用动作和光效。用独立的靶子演示招式，不读写正在进行的对局。
  function preview(canvas, card, seconds, calm) {
    const ctx = canvas.getContext('2d');
    const { type, rank } = card;
    const actor = { type, rank, face: 1, cooldown: .78, cell: 0, born: .64 };
    actor.empowered = [2, 6, 7, 8, 10, 11, 13].includes(type) || type === 0 && rank === 2 || type === 1 && rank > 0
      || (type === 12 || type === 14) && rank === 2 || type === 15 && rank > 0;
    const time = calm ? actor.born : (seconds % 2.15) * .6;
    const spots = [[275, 99], [334, 58], [339, 143], [241, 46], [237, 155], [199, 82], [196, 129]];
    if (type === 0 && !actor.empowered) spots[1] = [337, 99];
    if (type === 14) spots.splice(0, 3, [206, 105], [278, 95], [348, 85]);
    const count = [actor.empowered ? 4 : 2, 3, rank === 2 ? 3 : 1, 3 + 2 * rank, 1 + rank, 3,
      3, 2 + rank, 1 + rank, 2 + rank, rank === 2 ? 3 : 2, 1, 3 + rank, 1, 3, 4][type];
    const targets = spots.slice(0, count).map(([x, y]) => ({ x, y }));
    const action = cue(actor, 86, 139, targets, time);
    ctx.save();
    ctx.scale(canvas.width / 420, canvas.height / 206);
    ctx.clearRect(0, 0, 420, 206);
    for (let i = 0; i < 28; i++) {
      const r = 1.3 + .6 * Math.sin(i + time * 5);
      disc(ctx, (i * 73 + 42) % 420, (i * 37 + 24) % 164, r, r, '#fff3bd99');
    }
    disc(ctx, 210, 161, 198, 34, '#18274580', '#f5db8c55');
    disc(ctx, 210, 161, 188, 30, null, '#f5db8c38');
    for (const [i, t] of targets.entries()) {
      const r = i ? 13 : 24;
      const k = !calm && action?.age >= 0 ? Math.sin(action.fade * Math.PI) * (1 - action.fade) : 0;
      const x = t.x + k * 18;
      disc(ctx, x, t.y + 2, r, r, '#55381f', '#4a2a21', 4);
      disc(ctx, x, t.y, r, r, '#a64634', '#ffdc8b', 3);
      disc(ctx, x, t.y, r * .66, r * .66, '#fbe4ad');
      disc(ctx, x, t.y, r * .34, r * .34, '#bd442e');
    }
    hero(ctx, actor, 86, 139, time, action, false);
    if (action) castLight(ctx, action, false);
    ctx.restore();
    return need(sheetFor(type)).complete;
  }
  return { hero, summon, preview };
}
