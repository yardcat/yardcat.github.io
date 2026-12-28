import { LANES, covers } from './rules.mjs?v=1.4.0';
import { FPS, attackTargets } from './engine.mjs?v=1.5.0';

// 每张图集为 4 × 2，单格 256 像素，脚底在 y=248。长枪向右多留了 26 像素。
// cut 是相对出手时刻的换帧时间（毫秒），tip 按帧标记杖头、枪尖或指尖。
export const swings = [
  {
    name: 'shaolin', scale: 1.18, pivot: 128,
    cut: [-240, -155, -48, 0, 95, 190, 305, 405],
    tip: [[226,110],[196,115],[65,75],[239,184],[247,136],[233,223],[206,140],[226,112]],
  },
  {
    name: 'wudang', scale: 1, pivot: 128,
    cut: [-230, -156, -65, 0, 126, 216, 318, 424],
    tip: [[154,89],[191,157],[165,51],[214,72],[244,88],[224,122],[147,95],[148,91]],
  },
  {
    name: 'tang', scale: .94, pivot: 128,
    cut: [-150, -100, -35, 0, 74, 132, 205, 270],
    tip: [[131,150],[135,114],[131,56],[225,157],[246,102],[218,187],[125,141],[130,151]],
  },
  {
    name: 'emei', scale: 1.02, pivot: 128,
    cut: [-260, -171, -74, 0, 125, 231, 353, 465],
    tip: [[149,150],[130,119],[154,35],[241,85],[248,77],[234,139],[151,156],[154,151]],
  },
  {
    name: 'beggar', scale: 1.12, pivot: 128,
    cut: [-235, -154, -55, 0, 82, 179, 290, 390],
    tip: [[235,86],[211,137],[204,240],[220,130],[244,44],[197,23],[206,80],[232,90]],
  },
  {
    name: 'spear', scale: 1.2, pivot: 102,
    cut: [-200, -137, -50, 0, 86, 165, 255, 352],
    tip: [[196,112],[196,139],[191,153],[228,154],[250,154],[235,170],[209,145],[204,118]],
  },
];

const tickMs = 1000 / FPS;
export const sheetUrl = art => 'art/attack-' + swings[art].name + '.webp?v=1';

// 工坊可设极短间隔。追刺、枪芒和收招应同时缩短，给下次起手留够时间。
export function swingTiming(action) {
  const { cut } = swings[action.art];
  const repeat = action.fx === 'thrust' && action.hits.length > 1 ? 180 : 0;
  const rate = Math.min(1, action.interval * tickMs / (cut[7] - cut[0] + repeat));
  return { rate, repeat };
}

// 图鉴按战场的帧间比例慢放。手动翻帧无需启动战斗或改动随机数。
export function previewMove(art, img, replay, advance, counter) {
  const { cut } = swings[art];
  const offset = frame => `translate(${-(frame % 4) * 25}%, ${-Math.floor(frame / 4) * 50}%)`;
  const start = 140 - cut[0];
  const duration = start + cut[7];
  const slowMs = duration * 1.65;
  const keys = [0, ...cut.map(ms => (ms + start) / duration)].map((at, i) => ({
    offset: at, transform: offset(i % 8), easing: 'steps(1, end)',
  }));
  let animation;
  let frame = 0;
  function play() {
    animation?.cancel();
    frame = 0;
    img.style.transform = offset(frame);
    counter.textContent = '';
    animation = img.animate(keys, slowMs);
  }
  replay.onclick = play;
  advance.onclick = () => {
    if (animation?.playState === 'running') {
      const progress = animation.currentTime / slowMs;
      frame = Math.max(0, keys.findIndex(k => k.offset > progress) - 1);
    }
    animation?.cancel();
    frame = (frame + 1) % 8;
    img.style.transform = offset(frame);
    const label = frame === 0 ? '守势' : frame < 4 ? '起手' : frame === 4 ? '出招' : '收招';
    counter.textContent = label + ' ' + (frame + 1) + '/8';
  };
  img.onload = () => {
    if (!img.isConnected) return;
    advance.disabled = replay.disabled = false;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) play();
  };
  img.onerror = () => { counter.textContent = '招式图集未载入'; };
  img.src = sheetUrl(art);
}

// 第一批会在第一个战斗步长立刻出兵，先在画面中留出蓄力时间，战斗计时仍从零开始。
export function openingMs(s) {
  let lead = 0;
  for (const h of s.party) {
    const move = swings[s.config.heroes[h.id].art];
    const next = incoming(s, h, -move.cut[0] / tickMs);
    if (next) lead = Math.max(lead, -move.cut[0] - next.tick * tickMs);
  }
  return lead;
}

function incoming(s, h, until) {
  // 同批后排敌人可能已生成却还没进入射界。用剩余路程估计入场时刻，只影响起手。
  let next;
  for (const e of s.foes) {
    if (e.progress >= 0 || !covers(h.lane, e.lane)) continue;
    const tick = s.elapsed + Math.ceil(-e.progress * e.eta / (1 - e.progress));
    if (tick <= until && (!next || next.tick > tick)) {
      next = { tick, target: { id: e.id, lane: e.lane, progress: 0 } };
    }
  }
  for (let i = s.batch; i < s.plan.length; i++) {
    const group = s.plan[i];
    const tick = Math.round(group.at * FPS) + 1;
    if (tick > until || next && next.tick <= tick) break;
    const lane = group.lanes.find(key => covers(h.lane, LANES.indexOf(key)));
    if (lane) return { tick, target: { id: 0, lane: LANES.indexOf(lane), progress: 0 } };
  }
  return next;
}

// 起手、命中、收招都用战斗时钟。只在下一次出手临近时查看目标，空路不空挥。
export function pose(s, h, move, action, time, fraction) {
  const cut = move.cut;
  const rate = action?.rate ?? 1;
  if (action) {
    const extra = action.repeat;
    let age = (time - action.time) * 1000 / rate;
    if (age < cut[7] + extra) {
      const second = extra > 0 && age >= extra;
      if (second) age -= extra;
      let frame = 4;
      while (frame < 7 && age >= cut[frame]) frame++;
      if (extra && !second && age >= 96) frame = age < 137 ? 2 : 3;
      return { frame, target: action.hits[second ? 1 : 0] };
    }
  }
  if (s.phase !== 'battle') return null;
  const now = s.elapsed + fraction;
  const until = now - cut[0] * rate / tickMs;
  const ready = Math.max(s.elapsed + 1, h.ready);
  if (ready > until) return null;
  const first = attackTargets(s, h)[0];
  const next = first ? { tick: ready, target: first } : incoming(s, h, until);
  if (!next) return null;
  const age = (now - Math.max(ready, next.tick)) * tickMs / rate;
  return { frame: age < cut[1] ? 1 : age < cut[2] ? 2 : 3, target: next.target };
}
