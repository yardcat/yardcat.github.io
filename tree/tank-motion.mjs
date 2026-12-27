import { FISH_BY_ID, tankLength } from './fishing-rules.mjs?v=1.2.0';

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const tau = Math.PI * 2;

function swimLevel(id, offset) {
  if (id === 'loach' || id === 'thunderEel') return .61 + offset * .18;
  if (id === 'goldenDragon' || id === 'minnow') return .17 + offset * .22;
  return .24 + offset * .46;
}

// 先按水层选位，再给鱼身留出横向空间。关闭动画时也能看清满缸的鱼。
function startPoint(entry, idx, others, aspect) {
  const level = swimLevel(entry.species, (.24 + idx * .56) % 1);
  const cols = Math.max(3, Math.round(Math.sqrt(18 * aspect)));
  const rows = Math.max(3, Math.ceil(24 / cols));
  let best = -Infinity;
  let position;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = .17 + .66 * (col + (row % 2 - .5) * .21) / (cols - 1);
      const y = .19 + .58 * row / (rows - 1) + .018 * Math.sin(col * 3.5 + row);
      let space = .25;
      for (const fish of others) {
        space = Math.min(space, Math.hypot((x - fish.x) * aspect * .6, y - fish.y));
      }
      const score = space * 5 - Math.abs(level - y) - .035 * Math.abs(x - .5);
      if (score > best) {
        best = score;
        position = { x, y };
      }
    }
  }
  return position;
}

export function syncSchool(entries, actors, aspect, arrange = false) {
  const previous = new Map(actors.map(f => [f.id, f]));
  const occupied = arrange ? [] : entries.map(entry => previous.get(entry.id)).filter(Boolean);
  return entries.map((entry, idx) => {
    const known = previous.get(entry.id);
    if (known && !arrange) {
      known.entry = entry;
      return known;
    }
    const position = startPoint(entry, idx, occupied, aspect);
    occupied.push(position);
    const dir = position.x < .5 ? 1 : -1;
    const phase = (idx * 2.4) % tau;
    return {
      ...position, entry, id: entry.id, spec: FISH_BY_ID.get(entry.species),
      dir, turn: dir > 0 ? 0 : Math.PI, vx: 0, vy: 0, pitch: 0,
      phase, tailPhase: phase, thrust: .46, depth: .48 + .32 * Math.sin(phase),
      pulse: phase, drift: phase * 2, course: 0, rest: 0, speed: rand(.84, 1.14),
    };
  });
}

export function scatterMeal(actors, x, y) {
  // 每条鱼有自己的目标。远处的鱼稍后才发现食物，避免全缸同时转身。
  const pellets = [];
  for (const [i, actor] of actors.entries()) {
    const angle = i * 2.4;
    const radius = .22 * Math.sqrt(i / actors.length);
    const food = {
      x: clamp(x + Math.cos(angle) * radius, .07, .93),
      y: clamp(y + Math.sin(angle) * radius * .65, .09, .75),
      age: 0, delay: Math.abs(actor.x - x) * .9 + rand(.05, .48),
      drift: angle, fall: rand(.028, .046), eaten: false,
    };
    // 靠近玻璃时从内侧接近，鱼头贴近食物后不再反复换边。
    food.approach = food.x < .25 ? -1 : food.x > .75 ? 1 : actor.x < food.x ? 1 : -1;
    actor.food = food;
    pellets.push(food);
  }
  return pellets;
}

function cruise(fish) {
  const { x, spec, dir } = fish;
  const reverse = dir > 0 ? x > .62 : x < .38;
  const heading = reverse ? -dir : dir;
  fish.targetX = clamp(x + heading * rand(.19, .64), .1, .9);
  fish.targetY = swimLevel(spec.id, Math.random());
  fish.course = rand(4.5, 11);
  fish.rest = Math.random() < .3 ? rand(.4, 1.6) : 0;
}

export function swim(actors, dt, w, h, now) {
  const density = Math.min(1, Math.sqrt(8 / actors.length));
  for (const fish of actors) {
    const { spec } = fish;
    const slender = spec.shape === 'slim';
    const eel = spec.shape === 'eel';
    // 给成年体型预留空间，大型鱼在竖屏也能看出每一餐带来的变化。
    const base = Math.min(w * .26, (27 + 1.14 * fish.entry.len) * density * Math.min(1, w / 325));
    const growth = tankLength(fish.entry, now) / fish.entry.len;
    fish.drift += dt * (.36 + fish.speed * .22);
    fish.depth = .46 + .31 * Math.sin(fish.drift * .53 + fish.phase);
    fish.length = base * growth * (1 - fish.depth * .23);
    const mx = fish.length * .54 / w;
    const my = (fish.length * (eel ? .15 : .29) + 6) / h;
    const food = fish.food;
    const feeding = food && food.age > food.delay && !food.eaten && food.age < 9;
    fish.course -= dt;
    fish.rest -= dt;
    if (feeding) {
      fish.targetX = food.x - food.approach * mx * .78;
      fish.targetY = food.y + food.fall * .42;
      fish.course = 0;
      fish.rest = 0;
      const mouth = fish.x + Math.cos(fish.turn) * fish.length * .42 / w;
      if (Math.hypot((mouth - food.x) * w, (fish.y - food.y) * h) < 8) food.eaten = true;
    } else if (fish.course <= 0 || Math.hypot(fish.targetX - fish.x, fish.targetY - fish.y) < .05) {
      cruise(fish);
    }

    let dx = (clamp(fish.targetX, mx, 1 - mx) - fish.x) * w;
    let dy = (clamp(fish.targetY, my, .96 - my) - fish.y) * h;
    // 按照实际鱼长在画面坐标中避让，处在不同景深的鱼可以自然交错。
    for (const other of actors) {
      if (other === fish) continue;
      const sx = (fish.x - other.x) * w;
      const sy = (fish.y - other.y) * h;
      const room = (fish.length + (other.length ?? fish.length)) * .45;
      const distance = Math.hypot(sx, sy * 1.95, (fish.depth - other.depth) * room * 1.45);
      if (distance < room && distance > .01) {
        const push = (room - distance) / distance * (feeding ? .56 : 1.65);
        dx += sx * push;
        dy += sy * push * 1.8;
      }
    }

    // 每次摆尾发力后短暂滑行。转身先减速，避免鱼头还朝右，身体已经往左滑。
    if (feeding && Math.abs(dx) < 10) {
      fish.dir = food.approach;
    } else if (Math.abs(dx) > 9) {
      fish.dir = dx > 0 ? 1 : -1;
    }
    const desired = fish.dir > 0 ? 0 : Math.PI;
    fish.turn += (desired - fish.turn) * (1 - Math.exp(-(feeding ? 5.4 : 3.8) * dt));
    const turn = Math.abs(Math.sin(fish.turn));
    fish.pulse += dt * fish.speed * (slender ? 2.65 : 1.9);
    const kick = .5 + .5 * Math.sin(fish.pulse);
    const effort = feeding ? 1.2 : fish.rest > 0 ? .18 : .46 + .54 * kick;
    const pace = (slender ? 40 : eel ? 32 : 27) * fish.speed * effort * (feeding ? 1.42 : 1);
    const run = pace / Math.max(28, Math.hypot(dx, dy));
    const response = 1 - Math.exp(-(feeding ? 5 : 2.4) * dt);
    const facing = Math.cos(fish.turn);
    const forward = dx * facing > 0 ? dx * run * Math.abs(facing) : 0;
    fish.vx += (forward - fish.vx) * response;
    fish.vy += (dy * run * .68 + Math.sin(fish.drift * 2) * 2.4 - fish.vy) * response;
    fish.x = clamp(fish.x + fish.vx * dt / w, mx, 1 - mx);
    fish.y = clamp(fish.y + fish.vy * dt / h, my, .96 - my);
    fish.yaw = fish.turn + .18 * Math.sin(fish.drift * 1.35);
    const pitch = clamp(Math.atan2(fish.vy, Math.abs(fish.vx) + 10), -.36, .36);
    fish.pitch += (facing * pitch - fish.pitch) * response;
    fish.thrust += (Math.min(1.18, .12 + effort * .77 + turn * .4) - fish.thrust) * response;
    fish.tailPhase += dt * ((slender ? 3.8 : eel ? 3.2 : 2.4) + effort * 3.5 + turn);
    fish.px = fish.x * w;
    fish.py = fish.y * h + Math.sin(fish.drift * 2.2) * 1.6;
  }
}
