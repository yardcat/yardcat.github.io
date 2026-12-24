// 以筹码直径为单位。z 正向朝玩家，y 是筹码底面高度。
export const TABLE = {
  width: 9.2, back: -5.55, retracted: -3.8, extended: -2.48,
  height: .62, lip: 2.91, thickness: .17,
};
export const LIMIT = TABLE.width / 2 - .5;
export const SUPPLY = 24;
export const STEP = 1 / 90;
const CYCLE = 234;
const COOLDOWN = 36;
const FRONT_OFFSETS = [.16, .1, .025, .1, .1, .025, .1, .16];
const { back, retracted, extended, height, lip, thickness } = TABLE;
const clampX = x => Math.max(-LIMIT, Math.min(LIMIT, x));

function chip(x, z, tier, value) {
  return {
    x, z, tier, value, y: tier === 'upper' ? height : 0,
    contact: 1, vy: 0, vz: 0, spin: Math.random() * 6.28, tilt: 0,
  };
}

function fill() {
  const chips = [];
  // 下层留一点前后空隙，前沿参差摆放，避免第一枚就把整排同时推过边缘。
  for (const tier of ['upper', 'lower']) {
    const upper = tier === 'upper';
    for (let row = 0; row < (upper ? 2 : 6); row++) {
      const count = 9 - row % 2;
      const z = upper ? back + .502 + row * .873 : extended + .502 + row * .9;
      const red = Math.floor(Math.random() * count);
      for (let col = 0; col < count; col++) {
        const value = col === red ? 50 : (col + row) % 3 === 0 ? 30 : 10;
        const x = (col - (count - 1) / 2) * 1.01;
        const offset = upper ? 0 : Math.sin(col * 2.8 + row * .8) * .035;
        const lead = row === 5 ? FRONT_OFFSETS[col] : 0;
        chips.push(chip(x + offset, z + lead, tier, value));
      }
    }
  }
  return chips;
}

// 薄圆片在平面上只传递挤压力。高度分层避免隔着推板互推，离台后再单独积分重力和翻转。
function settle(row, wall) {
  for (let pass = 0; pass < 6; pass++) {
    let moved = false;
    for (let i = 0; i < row.length; i++) {
      const a = row[i];
      a.z = Math.max(wall + .5, a.z);
      a.x = clampX(a.x);
      for (let j = i + 1; j < row.length; j++) {
        const b = row[j];
        const dx = b.x - a.x;
        if (Math.abs(dx) >= 1) continue;
        const dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (d2 >= .99998) continue;
        // 筹码刚触到下方的筹码时仍有高度差，随落平逐步加大挤压力。
        const contact = Math.min(a.contact, b.contact);
        if (d2 >= contact * contact - .00002) continue;
        const d = Math.sqrt(d2);
        const overlap = (contact - d) * .5;
        const sx = d ? overlap * dx / d : 0;
        const sz = d ? overlap * dz / d : (b.contact < a.contact ? -overlap : overlap);
        a.x -= sx;
        b.x += sx;
        a.z -= sz;
        b.z += sz;
        a.spin += sx * .5;
        b.spin -= sx * .5;
        moved = true;
      }
    }
    if (!moved) break;
  }
  for (const c of row) {
    c.x = clampX(c.x);
    c.z = Math.max(wall + .5, c.z);
  }
}

export function createMachine(onScore) {
  const state = {
    chips: fill(), edge: retracted, aim: 0, stock: SUPPLY, score: 0, collected: 0,
    bonus: 1, cooldown: 0, finished: false,
  };
  let tick = 0;
  let settleUntil = Infinity;
  let rotateAt = Infinity;
  const upper = [], lower = [];

  function aim(x) {
    if (state.stock) state.aim = clampX(x);
  }

  function drop() {
    if (state.cooldown || !state.stock) return false;
    const c = chip(state.aim, back + .72, 'feed', 10);
    c.y = height + 1.09;
    c.tilt = 1.38;
    c.vz = -.84;
    state.chips.push(c);
    state.stock--;
    state.cooldown = COOLDOWN;
    // 最后一枚落地后还得等推板退到底、再完整前推一次，最后给入槽的筹码留出坠落时间。
    if (!state.stock) settleUntil = Math.ceil((tick + COOLDOWN) / CYCLE) * CYCLE + CYCLE * .75;
    return true;
  }

  function land(c, tier, floor, wall) {
    c.y = floor + thickness;
    c.contact = 0;
    c.tier = tier;
    c.vz = c.vy = 0;
    c.z = Math.max(wall + .5, c.z);
  }

  function fall(c) {
    c.vy -= 25 * STEP;
    c.y += c.vy * STEP;
    c.z += c.vz * STEP;
    c.spin += 3.2 * STEP;
    if (c.tier === 'feed') {
      c.tilt = Math.max(0, c.tilt - 4.8 * STEP);
      if (c.y <= height + thickness) land(c, 'upper', height, back);
    } else if (c.tier === 'transfer') {
      c.tilt = Math.min(.75, c.tilt + STEP * 4);
      // 推板可能在筹码下落期间向前移动，边缘沿着推板滑下，避免落地瞬间穿过板面。
      c.z = Math.max(c.z, state.edge + .5 * Math.min(1, -c.vy / 4.6));
      if (c.y <= thickness) land(c, 'lower', 0, state.edge);
    } else {
      c.tilt += STEP * 6;
      if (c.y <= -.6) {
        const lane = c.x < -TABLE.width / 6 ? 0 : c.x > TABLE.width / 6 ? 2 : 1;
        const points = c.value * (lane === state.bonus ? 2 : 1);
        state.score += points;
        state.collected++;
        c.tier = 'out';
        onScore(c, points);
      }
    }
  }

  function step() {
    if (state.finished) return;
    tick++;
    if (state.cooldown) state.cooldown--;
    const phase = tick % CYCLE;
    const previous = state.edge;
    state.edge = retracted + (extended - retracted) * (.5 - .5 * Math.cos(phase * 2 * Math.PI / CYCLE));
    upper.length = lower.length = 0;
    for (const c of state.chips) {
      // 上层随托盘平移，固定的后挡板在回程时把筹码刮落。下层只在推板碰到时才前进。
      if (c.tier === 'upper') c.z += (state.edge - previous) * c.contact;
      else if (c.tier !== 'lower') fall(c);
      if (c.contact < 1 && (c.tier === 'upper' || c.tier === 'lower')) {
        c.contact = Math.min(1, c.contact + .085);
        c.y = (c.tier === 'upper' ? height : 0) + thickness * (1 - c.contact);
        c.tilt = Math.max(0, c.tilt - .065);
      }
      if (c.tier === 'upper') upper.push(c);
      if (c.tier === 'lower') lower.push(c);
    }
    settle(upper, back);
    settle(lower, state.edge);
    for (let i = state.chips.length - 1; i >= 0; i--) {
      const c = state.chips[i];
      if (c.tier === 'out') {
        state.chips.splice(i, 1);
      } else if (c.tier === 'upper' && c.z >= state.edge) {
        c.tier = 'transfer';
        c.vz = 2.65;
      } else if (c.tier === 'lower' && c.z >= lip) {
        c.tier = 'prize';
        c.vz = 3.1;
        rotateAt = Math.min(rotateAt, tick + CYCLE - phase);
      }
    }
    // 跨过前沿与入槽相差约 0.2 秒，回程到位时也要等同一批筹码计完分再换灯。
    if (tick >= rotateAt && !state.chips.some(c => c.tier === 'prize')) {
      rotateAt = Infinity;
      state.bonus = (state.bonus + 1) % 3;
    }
    if (tick >= settleUntil && !state.chips.some(c => c.tier === 'prize' || c.tier === 'transfer')) {
      state.finished = true;
    }
  }

  return { state, aim, drop, step };
}
