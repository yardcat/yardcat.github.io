import { PRIZES, rollTier } from '../tree/doll-rules.mjs?v=1.0.0';

export { PRIZES };
export const BIN = { x: -2.33, z: 1.36 };
export const SHELF = { edge: -.83, height: .61 };
export const CLAW_RANGE = { x: 2.39, z: 1.43 };
export const SAFE = .30;
export const GRIP_RULES_VERSION = 2;
export const WINCH = 4.67;
export const FINGERS = [-1, 3, 7].map((n, index) => {
  const angle = n * Math.PI / 6;
  return { index, angle, x: Math.cos(angle), z: -Math.sin(angle) };
});
export const TIP = { x: .206, y: -1.203, radius: .055 };
const TIP_LENGTH = Math.hypot(TIP.x, TIP.y);
const TIP_ANGLE = Math.atan2(TIP.x, -TIP.y);
const CLOSED = .365;
const RADIUS = .58;
const HEIGHT = 4.23;
const GRIP = 1.09;
const STEP = 1 / 90;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);

export function planGripSlip(hit, claw, random = Math.random) {
  // 超出绿圈仍按原接触规则滑落。绿圈内越偏心、搬得越远，越难夹稳。
  if (!hit || hit.offset > SAFE) return null;
  const edge = (hit.offset / SAFE) ** 1.4;
  const travel = Math.min(1, Math.hypot(claw.x - BIN.x, claw.z - BIN.z) / 4.6);
  const lift = .12 + .14 * edge;
  const carry = (1 - lift) * travel * (.13 + .12 * edge + .08 * travel);
  const roll = random();
  if (roll < lift) return { phase: 'lift', at: mix(.39, .88, roll / lift) };
  if (roll < lift + carry) return { phase: 'carry', at: mix(.18, .77, (roll - lift) / carry) };
  return null;
}

// 夹指和橡胶垫的接触计算共用同一角度，贴近玻璃的一指先停止张开。
export function fingerAngle(claw, finger) {
  const { x, z } = finger;
  const edge = Math.min(
    (3 - (claw.x + claw.swing.x) * Math.sign(x)) / Math.abs(x),
    (2.04 - (claw.z + claw.swing.z) * Math.sign(z)) / Math.abs(z)
  );
  const angle = Math.max(-.121 + .43 * claw.open, claw.stops[finger.index]);
  return Math.min(angle, Math.max(-.02, edge - .568));
}

// 吊点在小车下沿，x、z 是负载偏离铅垂线的距离。起步时滞后，刹车后继续向前摆。
function pendulum(claw, dt, ax, az, loaded, support, bottom) {
  const s = claw.swing;
  const length = WINCH - claw.y + GRIP;
  const drag = loaded ? 2.85 : 6.8;
  const gravity = (loaded ? 62 : 97) / length;
  s.vx -= (gravity * s.x + drag * s.vx + ax * .8) * dt;
  s.vz -= (gravity * s.z + drag * s.vz + az * .8) * dt;
  const reach = .245 * length;
  let x = s.x + s.vx * dt, z = s.z + s.vz * dt;
  if (support) {
    // 下落时爪尖遇到斜面，柔性悬索让爪子沿玩偶外侧滑下，小车仍停在原位。
    const slide = smooth(clamp(1 - (claw.y - bottom) / .86, 0, 1));
    const yieldRatio = slide * Math.max(0, 1 - .125 / Math.max(.125, support.offset));
    x = (support.toy.x - claw.x) * yieldRatio;
    z = (support.toy.z - claw.z) * yieldRatio;
  }
  s.x = clamp(x, Math.max(-reach, -2.41 - claw.x), Math.min(reach, 2.41 - claw.x));
  s.z = clamp(z, Math.max(-reach, -1.45 - claw.z), Math.min(reach, 1.45 - claw.z));
  // 玻璃限制的是负载的世界速度，碰到后要扣除小车仍在继续的位移。
  if (x !== s.x) s.vx = -claw.vx - .09 * (s.vx + claw.vx);
  if (z !== s.z) s.vz = -claw.vz - .09 * (s.vz + claw.vz);
  // 绳长固定，摆开时会略微升高。先绕 Z 轴，再绕 X 轴，与渲染层的转轴顺序一致。
  const vertical = Math.sqrt(length * length - s.x * s.x - s.z * s.z);
  s.rise = length - vertical;
  s.roll = Math.asin(s.x / length);
  s.pitch = -Math.atan2(s.z, vertical);
}

function pinchToy(toy) {
  return {
    toy, released: 0,
    pads: FINGERS.map(() => ({ pressure: 0, velocity: 0, lateral: 0, height: 0 })),
  };
}

function pressPads(pinch, claw, dt, touching) {
  const { toy, pads } = pinch;
  const dx = toy.x - claw.x - claw.swing.x, dz = toy.z - claw.z - claw.swing.z;
  const dy = toy.y - (claw.y - GRIP + claw.swing.rise);
  const { roll, pitch } = claw.swing;
  const vertical = dy * Math.cos(pitch) + dz * Math.sin(pitch);
  const x = dx * Math.cos(roll) + vertical * Math.sin(roll);
  const y = vertical * Math.cos(roll) - dx * Math.sin(roll);
  const z = dz * Math.cos(pitch) - dy * Math.sin(pitch);
  for (let i = 0; i < pads.length; i++) {
    const pad = pads[i], finger = FINGERS[i];
    let load = 0;
    if (touching) {
      const width = finger.z < 0 ? .415 : .487;
      const center = x * finger.x + z * finger.z;
      pad.lateral = x * finger.z - z * finger.x;
      // 橡胶垫最多压入约一层填充棉，反推该指独立的闭合限位，避免偏抓时穿过脸。
      const core = width + TIP.radius - .172;
      const stop = center + Math.sqrt(Math.max(0, core * core - pad.lateral ** 2));
      claw.stops[i] = Math.asin(clamp((stop - .12) / TIP_LENGTH, -1, 1)) - TIP_ANGLE;
      const angle = fingerAngle(claw, finger);
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const radius = .12 + TIP.x * cos - TIP.y * sin;
      const along = radius - center;
      pad.height = GRIP - .015 + TIP.y * cos + TIP.x * sin - y;
      // 取每个指垫压进填充层的深度。偏抓时，近侧先承压，远侧可能完全碰不到。
      const depth = width + TIP.radius - Math.hypot(along, pad.lateral, pad.height * .52);
      load = clamp(depth / .158, 0, 1);
    } else {
      claw.stops[i] = Math.max(-.121, claw.stops[i] - dt * 2);
    }
    // 填充棉回弹稍慢于张爪，放手后只允许轻微过冲。
    pad.velocity += (780 * (load - pad.pressure) - 36 * pad.velocity) * dt;
    pad.pressure += pad.velocity * dt;
  }
  if (!touching) pinch.released += dt;
}

export function fillPile(random = Math.random) {
  // 每柜至少包含每种造型各一只，多出来的九个位置随机补齐，再洗牌分层摆放。
  const kinds = Object.keys(PRIZES);
  const stock = [...kinds];
  while (stock.length < 22) stock.push(kinds[Math.floor(random() * kinds.length)]);
  for (let i = stock.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [stock[i], stock[j]] = [stock[j], stock[i]];
  }
  const pile = [];
  function row(size, x, y, z) {
    for (let i = 0; i < size; i++) {
      const n = pile.length;
      const lean = .19 * Math.sin(1.8 * n + .4);
      pile.push({
        id: stock[n], tier: rollTier(random), x: x + 1.17 * i, y, z, vx: 0, vy: 0, vz: 0,
        yaw: .27 * Math.sin(n * 3.8), lean, tilt: lean, pitch: -.09 + .12 * Math.sin(n),
      });
    }
  }
  row(5, -2.34, 1.22, -1.39);
  row(5, -2.34, .61, -.16);
  row(4, -1.1, .61, 1.13);
  row(4, -1.755, 2.22, -1.39);
  row(3, -.585, 1.46, .485);
  row(1, 0, 2.31, -.145);
  return pile;
}

function confine(toy) {
  toy.x = clamp(toy.x, -2.41, 2.41);
  toy.z = clamp(toy.z, -1.45, 1.45);
  const floor = .61 + (toy.z < SHELF.edge ? SHELF.height : 0);
  if (toy.y < floor) {
    toy.y = floor;
    if (toy.vy < 0) toy.vy *= -.12;
    toy.vx *= .82;
    toy.vz *= .82;
  }
  // 只有被爪子提过围挡的奖品才能进洞，散落的玩偶不能从侧面挤进去。
  const dx = toy.x - (BIN.x + .66 + RADIUS);
  const dz = toy.z - (BIN.z - .67 - RADIUS);
  if (dx < 0 && dz > 0) {
    if (-dx < dz) toy.x -= dx;
    else toy.z -= dz;
  }
}

// 用软球近似可压缩的身体，沿接触法线分开重叠的两只，较低的玩偶承担上层重量。
function separate(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const d2 = dx * dx + dy * dy + dz * dz;
  if (d2 >= 4 * RADIUS * RADIUS || d2 < 1e-9) return;
  const d = Math.sqrt(d2);
  const nx = dx / d, ny = dy / d, nz = dz / d;
  const push = (2 * RADIUS - d) * .5;
  a.x -= nx * push; a.y -= ny * push; a.z -= nz * push;
  b.x += nx * push; b.y += ny * push; b.z += nz * push;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny + (a.vz - b.vz) * nz;
  if (closing <= 0) return;
  const impulse = .56 * closing;
  a.vx -= nx * impulse; a.vy -= ny * impulse; a.vz -= nz * impulse;
  b.vx += nx * impulse; b.vy += ny * impulse; b.vz += nz * impulse;
}

function settle(pile) {
  for (const p of pile) {
    p.vy -= 15 * STEP;
    p.vx *= .974;
    p.vz *= .974;
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    p.z += p.vz * STEP;
    p.tilt += (p.lean - p.vx * .34 - p.tilt) * .08;
    p.yaw -= p.vz * STEP * .55;
  }
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < pile.length; i++) {
      for (let j = i + 1; j < pile.length; j++) separate(pile[i], pile[j]);
    }
    for (const p of pile) confine(p);
  }
}

export function createRound(emit, { pile = fillPile(), onTimeout, restock = fillPile } = {}) {
  const upright = { x: 0, z: 0, vx: 0, vz: 0, rise: 0, roll: 0, pitch: 0 };
  const claw = {
    x: 0, y: HEIGHT, z: -.145, vx: 0, vz: 0, open: 1,
    swing: { ...upright }, stops: FINGERS.map(() => -.121),
  };
  const state = {
    claw, pile: pile.map(toy => ({ ...toy })), phase: 'aim', seconds: 30, moving: false, aiming: false,
    pinch: null, held: null, prize: null, flash: 0, target, grab, step,
  };
  let elapsed = 0, duration = 0, remaining = 30, physicsTime = 0, debt = 0;
  let origin, contact, bottom, grip, plannedSlip, slipped, landing;

  // 取竖直射线最先碰到的表面，避免隔着上层抓到下面的玩偶。
  function target() {
    let hit = null;
    for (const toy of state.pile) {
      const offset = Math.hypot(toy.x - claw.x, toy.z - claw.z);
      if (offset > .64) continue;
      const surface = toy.y + Math.sqrt(.64 ** 2 - offset ** 2);
      if (!hit || surface > hit.surface) hit = { toy, offset, surface };
    }
    return hit;
  }

  function phase(name, time) {
    state.phase = name;
    elapsed = 0;
    duration = time;
    origin = { ...claw };
  }

  function grab(slip = null) {
    if (state.phase !== 'aim') return;
    state.moving = false;
    state.aiming = false;
    state.prize = null;
    state.flash = 0;
    contact = target();
    plannedSlip = slip;
    slipped = false;
    const overBin = claw.x < -1.4 && claw.z > .36;
    bottom = Math.max(contact ? contact.toy.y + GRIP : 1.22, overBin ? 1.98 : 0,
      claw.z < SHELF.edge ? SHELF.height + 1.28 : 0);
    phase('lower', .38 + (HEIGHT - bottom) * .24);
    emit('lower');
  }

  function reset() {
    if (!state.pile.length) state.pile = restock();
    phase('aim', 0);
    remaining = state.seconds = 30;
    claw.open = 1;
    claw.stops.fill(-.121);
    Object.assign(claw.swing, upright);
    state.pinch = null;
    emit('ready');
  }

  function pickUp(toy) {
    state.held = toy;
    grip = {
      x: toy.x - claw.x - claw.swing.x, z: toy.z - claw.z - claw.swing.z,
      tilt: toy.tilt, pitch: toy.pitch, yaw: toy.yaw, rollSpeed: 0, pitchSpeed: 0,
      stretch: claw.y - GRIP + claw.swing.rise - toy.y, stretchSpeed: 0,
    };
    // 原来的歪斜、脸朝向和抓偏量决定离开支撑瞬间的摆向。
    claw.swing.vx = clamp(grip.x * 2.7 - toy.tilt * 4 + .9 * Math.sin(toy.yaw), -1.1, 1.1);
    claw.swing.vz = clamp(grip.z * 2.7 + toy.pitch * 4 + .48 * Math.cos(toy.yaw), -1.1, 1.1);
    state.pile.splice(state.pile.indexOf(toy), 1);
    physicsTime = 2.6;
  }

  function suspend(dt, ax, ay, az) {
    const p = state.held, s = claw.swing;
    const loose = contact.offset > SAFE;
    const offset = loose ? .72 : 0;
    const drift = mix(1, offset, smooth(Math.min(1, elapsed / .32)));
    const weight = state.phase === 'lift' ? drift : offset;
    // 四肢和身体比吊杆晚半拍转向，提速时下坠，到顶时减载回弹。
    const tilt = s.roll + grip.tilt * .25 + grip.x * .65 - ax * .006;
    const pitch = s.pitch + grip.pitch * .25 - grip.z * .65 + az * .006;
    grip.rollSpeed += (95 * (tilt - p.tilt) - 9 * grip.rollSpeed) * dt;
    grip.pitchSpeed += (95 * (pitch - p.pitch) - 9 * grip.pitchSpeed) * dt;
    const extension = .018 + clamp(ay * .003, -.045, .06);
    grip.stretchSpeed += (235 * (extension - grip.stretch) - 16 * grip.stretchSpeed) * dt;
    grip.stretch += grip.stretchSpeed * dt;
    p.tilt += grip.rollSpeed * dt;
    p.pitch += grip.pitchSpeed * dt;
    p.yaw = grip.yaw * (.67 + .33 * weight) + .16 * s.x - .09 * s.z;
    const x = clamp(claw.x + s.x + weight * grip.x, -2.41, 2.41);
    const z = clamp(claw.z + s.z + weight * grip.z, -1.45, 1.45);
    const y = claw.y - GRIP + s.rise - grip.stretch;
    p.vx = (x - p.x) / dt;
    p.vy = (y - p.y) / dt;
    p.vz = (z - p.z) / dt;
    p.x = x;
    p.y = y;
    p.z = z;
  }

  function releaseHeld(reason) {
    const toy = state.held;
    toy.vx += grip.x * 2.1;
    toy.vy = Math.min(.85, toy.vy);
    toy.vz += grip.z * 2.1;
    state.pile.push(toy);
    state.held = null;
    physicsTime = reason === 'edge' ? 1.15 : 1.4;
    slipped = true;
    emit('slip', reason);
  }

  function drive(dt, dx, dz) {
    const speed = Math.hypot(dx, dz);
    state.moving = speed > .02;
    if (state.moving) {
      state.aiming = true;
      const distance = 2.15 * Math.min(.15, dt) / Math.max(1, speed);
      claw.x = clamp(claw.x + dx * distance, -CLAW_RANGE.x, CLAW_RANGE.x);
      claw.z = clamp(claw.z + dz * distance, -CLAW_RANGE.z, CLAW_RANGE.z);
    }
    if (!state.aiming) return;
    remaining = Math.max(0, remaining - dt);
    if (remaining < 1e-8) remaining = 0;
    const next = Math.ceil(remaining);
    if (next < state.seconds && next > 0 && next <= 5) emit('tick');
    state.seconds = next;
    if (!remaining) {
      state.aiming = false;
      state.moving = false;
      if (onTimeout) onTimeout();
      else grab();
    }
  }

  function animate(dt) {
    elapsed += dt;
    const motion = state.phase;
    const t = Math.min(1, elapsed / duration);
    const ease = smooth(t);
    // 用轨道缓动曲线的二阶导数驱动摆动，避免用帧差估算加速度导致低帧时抖动。
    const acceleration = 6 * (1 - 2 * t) / (duration * duration);
    const ax = state.phase === 'carry' ? (BIN.x - origin.x) * acceleration : 0;
    const az = state.phase === 'carry' ? (BIN.z - origin.z) * acceleration : 0;
    const ay = state.phase === 'lift' ? (HEIGHT - bottom) * acceleration : 0;
    const velocity = state.phase === 'carry' ? 6 * t * (1 - t) / duration : 0;
    claw.vx = (BIN.x - origin.x) * velocity;
    claw.vz = (BIN.z - origin.z) * velocity;
    if (state.phase === 'lower') {
      claw.y = mix(HEIGHT, bottom, ease);
      if (t === 1) {
        phase('close', .34);
        if (contact) state.pinch = pinchToy(contact.toy);
        emit('close');
      }
    } else if (state.phase === 'close') {
      const toy = contact?.toy;
      claw.open = mix(1, toy ? CLOSED : 0, ease);
      if (t === 1) {
        if (toy && contact.offset <= .59) pickUp(toy);
        phase('lift', .4 + (HEIGHT - bottom) * .26);
      }
    } else if (state.phase === 'lift') {
      claw.y = mix(bottom, HEIGHT, ease);
      if (contact && contact.offset > SAFE) {
        const start = contact.offset > .59 ? 0 : .42;
        claw.open = mix(CLOSED, .78, smooth(clamp((t - start) / .23, 0, 1)));
      }
      if (state.held && contact.offset > SAFE && t > .54) {
        releaseHeld('edge');
      }
      if (t === 1) {
        if (state.held) {
          phase('carry', .58 + Math.hypot(claw.x - BIN.x, claw.z - BIN.z) * .2);
          emit('carry');
        } else {
          phase('miss', slipped ? .96 : .48);
          if (!slipped) emit('miss');
        }
      }
    } else if (state.phase === 'miss') {
      claw.open = mix(origin.open, 1, ease);
      if (t === 1) reset();
    } else if (state.phase === 'carry') {
      claw.x = mix(origin.x, BIN.x, ease);
      claw.z = mix(origin.z, BIN.z, ease);
      if (t === 1) phase('open', .21);
    } else if (state.phase === 'open') {
      claw.open = mix(origin.open, 1, smooth(t * .7));
      if (t === 1) {
        state.prize = state.held;
        state.held = null;
        landing = { ...state.prize };
        phase('drop', 1.18);
        emit('drop');
      }
    } else if (state.phase === 'drop') {
      const p = state.prize;
      claw.open = mix(CLOSED, 1, smooth(Math.min(1, .7 + elapsed / .3)));
      const y = landing.y + landing.vy * elapsed - 7.5 * elapsed * elapsed;
      // 离爪时保留余速，到达洞口附近再由围挡导正。
      const guide = smooth(clamp((2.92 - y) / 1.94, 0, 1));
      const x = mix(landing.x + landing.vx * elapsed, BIN.x, guide);
      const z = mix(landing.z + landing.vz * elapsed, BIN.z, guide);
      // 穿过地板后顺着机内的斜槽滚到前窗。
      const slide = clamp((-.52 - y) / 3.1, 0, 1);
      p.y = Math.max(-2.183, y) + .119 * Math.sin(slide * Math.PI);
      p.x = mix(clamp(x, -2.41, 2.41), -.75, slide);
      p.z = mix(clamp(z, -1.45, 1.45), 2.091, slide);
      p.tilt = mix(landing.tilt + grip.rollSpeed * elapsed * .54, -.08, slide);
      p.pitch = mix(landing.pitch + grip.pitchSpeed * elapsed * .54, -.035, slide);
      if (t === 1) {
        state.flash = 2.6;
        phase('home', .92);
        emit('win', p.id);
      }
    } else if (state.phase === 'home') {
      claw.x = mix(origin.x, 0, ease);
      claw.z = mix(origin.z, -.145, ease);
      if (t === 1) reset();
    }
    const support = state.phase === 'lower' || state.phase === 'close' ? contact : null;
    pendulum(claw, dt, ax, az, !!state.held, support, bottom);
    if (state.held) suspend(dt, ax, ay, az);
    if (state.held && state.phase === motion && plannedSlip?.phase === motion) {
      const easing = smooth(clamp((t - plannedSlip.at + .12) / .12, 0, 1));
      claw.open = mix(CLOSED, .83, easing);
      if (t >= plannedSlip.at) {
        releaseHeld(motion);
        if (motion === 'carry') phase('miss', 1.3);
      }
    }
    if (state.pinch) {
      pressPads(state.pinch, claw, dt, state.phase === 'close' || !!state.held);
      if (state.pinch.released > .35) state.pinch = null;
    }
  }

  function step(dt, dx = 0, dz = 0) {
    state.flash = Math.max(0, state.flash - dt);
    if (state.phase === 'aim') return drive(dt, dx, dz);
    // 慢设备一帧可能跨过好几个动作。分步补足经过的时间，避免动画和计时一起变慢。
    while (dt > 1e-9 && state.phase !== 'aim') {
      const slice = Math.min(dt, 1 / 120);
      animate(slice);
      dt -= slice;
      if (physicsTime > 0) {
        physicsTime -= slice;
        debt += slice;
        while (debt >= STEP) {
          settle(state.pile);
          debt -= STEP;
        }
      }
    }
  }
  return state;
}
