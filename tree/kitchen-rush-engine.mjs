import {
  KITCHEN_RUSH, KITCHEN_RUSH_DISHES, KITCHEN_RUSH_GUESTS, kitchenRushGuest, kitchenRushRecipe, kitchenRushStars,
} from './kitchen-rush-rules.mjs?v=1.0.0';

// 忙碌厨房的纯规则状态机：不碰 DOM，方便前端动画和离线模拟共用同一套节奏。
const GUEST_COUNT = KITCHEN_RUSH_GUESTS.length;
const DISH_IDS = KITCHEN_RUSH_DISHES;
const RECIPES = Object.fromEntries(DISH_IDS.map(id => [id, kitchenRushRecipe(id)]));
const fail = (reason, code = 'blocked') => ({ ok: false, reason, code });
const pick = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

export function rushRecipe(id) {
  return RECIPES[id] ?? null;
}

export function rushComboMultiplier(state) {
  return 1 + Math.min(state.combo, 5) * 0.1;
}

export function rushSelectedTicket(state) {
  return state.tickets.find(ticket => ticket.id === state.selectedId) ?? null;
}

export function rushTargetDish(state) {
  return rushSelectedTicket(state)?.dishes.find(dish => !dish.served) ?? null;
}

function mostUrgent(tickets) {
  return tickets.reduce((best, ticket) => (!best || ticket.expiresAt < best.expiresAt ? ticket : best), null);
}

function spawnGap(state) {
  return state.peak ? 3800 : 5000;
}

function spawnTicket(state, rng) {
  const serial = ++state.ticketSerial;
  const earlyPool = DISH_IDS.filter(id => RECIPES[id].price < 110);
  const pool = state.elapsed < 15_000 ? earlyPool : DISH_IDS;
  const picks = [];
  // 首桌和每三桌带上一道今日招牌，让招牌加成有稳定的出场机会。
  if (serial === 1 || serial % 3 === 0) picks.push(state.signature);
  const count = serial <= 2 || state.elapsed < 16_000 ? 1 : (rng() < (state.peak ? .45 : .28) ? 2 : 1);
  while (picks.length < count) {
    const available = pool.filter(id => !picks.includes(id));
    if (!available.length) break;
    picks.push(pick(available, rng));
  }
  const urgent = picks.length === 1 && state.elapsed >= 18_000 && rng() < (state.peak ? .24 : .12);
  const signature = picks.includes(state.signature);
  const factor = (urgent ? 1.5 : 1) * (signature ? 1.25 : 1);
  let patience = 26_000 + (picks.length > 1 ? 7000 : 0);
  if (state.peak) patience *= .85;
  if (urgent) patience *= .62;
  patience = Math.round(Math.max(14_000, patience));
  let guestIndex = Math.floor(rng() * GUEST_COUNT) % GUEST_COUNT;
  // 同时候餐的客人尽量不重名，三张订单更好认。
  for (let tries = 0; tries < 5 && state.tickets.some(ticket => ticket.guestIndex === guestIndex); tries += 1) {
    guestIndex = (guestIndex + 1) % GUEST_COUNT;
  }
  const guest = kitchenRushGuest(guestIndex);
  const ticket = {
    id: serial,
    serial,
    guestIndex,
    name: guest.name,
    group: guest.group,
    dishes: picks.map(id => ({ id, served: false })),
    arrivedAt: state.elapsed,
    patience,
    expiresAt: state.elapsed + patience,
    urgent,
    signature,
    factor,
    estimate: picks.reduce((sum, id) => sum + Math.round(RECIPES[id].base * factor), 0),
  };
  state.tickets.push(ticket);
  state.selectedId ??= ticket.id;
  return ticket;
}

export function createRushRound(rng = Math.random) {
  const signaturePool = DISH_IDS.filter(id => RECIPES[id].price >= 40 && RECIPES[id].price <= 120);
  const signature = pick(signaturePool, rng);
  const state = {
    durationMs: KITCHEN_RUSH.durationMs,
    peakAtMs: KITCHEN_RUSH.peakAtMs,
    elapsed: 0,
    phase: 'playing',
    signature,
    peak: false,
    tickets: [],
    selectedId: null,
    ticketSerial: 0,
    nextTicketAt: 6000,
    board: null,
    burners: Array.from({ length: KITCHEN_RUSH.burners }, () => null),
    pass: [],
    score: 0,
    dishes: 0,
    served: 0,
    missed: 0,
    burnt: 0,
    perfects: 0,
    combo: 0,
    maxCombo: 0,
  };
  spawnTicket(state, rng);
  spawnTicket(state, rng);
  state.nextTicketAt = 6000;
  state.selectedId = state.tickets[0]?.id ?? null;
  return state;
}

export function rushSelectTicket(state, id) {
  if (state.phase !== 'playing') return fail('本局已经结束啦。');
  if (!state.tickets.some(ticket => ticket.id === id)) return fail('这桌客人已经离开了。');
  state.selectedId = id;
  return { ok: true };
}

export function rushPickup(state) {
  if (state.phase !== 'playing') return fail('本局已经结束啦。');
  if (state.board) return fail('案板上还有菜，先切好下锅。');
  const target = rushTargetDish(state);
  if (!target) return fail('没有等待制作的订单，先选一桌客人。');
  const meta = RECIPES[target.id];
  state.board = { dish: target.id, hits: 0, chops: meta.chops, chopped: false };
  return { ok: true, event: 'pickup', dish: target.id };
}

export function rushChop(state) {
  if (state.phase !== 'playing') return fail('本局已经结束啦。');
  const board = state.board;
  if (!board) return fail('案板是空的，先去取料。');
  if (board.chopped) return fail('已经切好了，快下锅！');
  board.hits += 1;
  if (board.hits >= board.chops) {
    board.chopped = true;
    return { ok: true, event: 'chopped', dish: board.dish };
  }
  return { ok: true, event: 'chop', dish: board.dish, hits: board.hits, chops: board.chops };
}

export function rushStartCook(state, index = -1) {
  if (state.phase !== 'playing') return fail('本局已经结束啦。');
  if (!state.board) return fail('案板上没有菜，先去取料切配。');
  if (!state.board.chopped) return fail('还没切好，再切几刀。');
  let slot = index;
  if (slot < 0) slot = state.burners.findIndex(burner => !burner);
  if (slot < 0 || slot >= state.burners.length) return fail('两个灶眼都占着，先出锅或倒掉糊锅。');
  if (state.burners[slot]) return fail('这个灶眼还占着。');
  const meta = RECIPES[state.board.dish];
  state.burners[slot] = {
    dish: meta.id,
    startedAt: state.elapsed,
    readyAt: state.elapsed + meta.cookMs,
    perfectUntil: state.elapsed + meta.cookMs + meta.perfectMs,
    burnAt: state.elapsed + meta.cookMs + meta.perfectMs + meta.burnMs,
    burnt: false,
  };
  state.board = null;
  return { ok: true, event: 'cook', dish: meta.id, slot };
}

export function rushFinishBurner(state, index) {
  if (state.phase !== 'playing') return fail('本局已经结束啦。');
  const burner = state.burners[index];
  if (!burner) return fail('这个灶眼是空的。');
  if (burner.burnt) {
    state.burners[index] = null;
    return { ok: true, event: 'cleared', dish: burner.dish, slot: index };
  }
  if (state.elapsed < burner.readyAt) {
    return fail(`还没熟，再等 ${Math.max(0.1, Math.ceil((burner.readyAt - state.elapsed) / 100) / 10)} 秒。`, 'undercooked');
  }
  if (state.pass.length >= KITCHEN_RUSH.passSize) return fail('出餐口摆满了，先给客人上菜。');
  const perfect = state.elapsed <= burner.perfectUntil;
  state.pass.push({ dish: burner.dish, perfect });
  state.burners[index] = null;
  return { ok: true, event: 'taken', dish: burner.dish, perfect, slot: index, passIndex: state.pass.length - 1 };
}

// 快捷键 D：先出锅，再清糊锅，最后才把切好的菜下锅。
export function rushStoveAction(state, index = -1) {
  if (index >= 0) return rushFinishBurner(state, index);
  if (state.phase !== 'playing') return fail('本局已经结束啦。');
  const ready = state.burners
    .map((burner, slot) => ({ burner, slot }))
    .filter(({ burner }) => burner && !burner.burnt && state.elapsed >= burner.readyAt)
    .sort((a, b) => a.burner.readyAt - b.burner.readyAt)[0];
  if (ready) return rushFinishBurner(state, ready.slot);
  const burnt = state.burners.findIndex(burner => burner?.burnt);
  if (burnt >= 0) return rushFinishBurner(state, burnt);
  if (state.board?.chopped) return rushStartCook(state);
  if (state.board) return fail('还没切好，再切几刀。');
  return fail('还没有可下锅的菜，先取料切配。');
}

export function rushServeDish(state, passIndex) {
  if (state.phase !== 'playing') return fail('本局已经结束啦。');
  const item = state.pass[passIndex];
  if (!item) return fail('出餐口没有这道菜。');
  const meta = RECIPES[item.dish];
  const candidates = state.tickets.filter(ticket => ticket.dishes.some(dish => !dish.served && dish.id === item.dish));
  if (!candidates.length) return fail(`没有客人点${meta.name}，可以先倒掉。`, 'nomatch');
  const ticket = mostUrgent(candidates);
  const target = ticket.dishes.find(dish => !dish.served && dish.id === item.dish);
  target.served = true;
  state.pass.splice(passIndex, 1);
  const multiplier = rushComboMultiplier(state);
  const base = Math.round(meta.base * ticket.factor * multiplier);
  const perfectBonus = item.perfect ? Math.round(meta.price * 0.12 * ticket.factor) : 0;
  state.score += base + perfectBonus;
  state.dishes += 1;
  if (item.perfect) state.perfects += 1;
  const completed = ticket.dishes.every(dish => dish.served);
  const remaining = ticket.dishes.filter(dish => !dish.served).length;
  let tip = 0;
  let speed = 0;
  if (completed) {
    state.combo += 1;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    speed = Math.max(0, Math.min(1, (ticket.expiresAt - state.elapsed) / ticket.patience));
    const ticketPrice = ticket.dishes.reduce((sum, dish) => sum + RECIPES[dish.id].price, 0);
    tip = Math.round(ticketPrice * .22 * (.2 + .8 * speed) * ticket.factor);
    state.score += tip;
    state.served += 1;
    state.tickets = state.tickets.filter(entry => entry.id !== ticket.id);
    if (state.selectedId === ticket.id) state.selectedId = mostUrgent(state.tickets)?.id ?? null;
  }
  return {
    ok: true,
    event: 'served',
    dish: item.dish,
    perfect: item.perfect,
    ticketId: ticket.id,
    completed,
    remaining,
    base,
    perfectBonus,
    tip,
    totalGain: base + perfectBonus + tip,
    combo: state.combo,
    multiplier,
    speed,
    urgent: ticket.urgent,
    signature: ticket.signature,
    guest: ticket.name,
  };
}

export function rushDiscardDish(state, passIndex) {
  if (state.phase !== 'playing') return fail('本局已经结束啦。');
  const item = state.pass[passIndex];
  if (!item) return fail('出餐口没有这道菜。');
  state.pass.splice(passIndex, 1);
  return { ok: true, event: 'discarded', dish: item.dish };
}

export function rushAdvance(state, deltaMs, rng = Math.random) {
  const events = [];
  if (state.phase !== 'playing') return events;
  state.elapsed = Math.min(state.durationMs, state.elapsed + Math.max(0, Number(deltaMs) || 0));
  if (!state.peak && state.elapsed >= state.peakAtMs) {
    state.peak = true;
    events.push({ event: 'peak' });
  }
  state.burners.forEach((burner, slot) => {
    if (!burner || burner.burnt || state.elapsed < burner.burnAt) return;
    burner.burnt = true;
    state.burnt += 1;
    state.combo = 0;
    events.push({ event: 'burned', dish: burner.dish, slot });
  });
  const leaving = state.tickets.filter(ticket => state.elapsed >= ticket.expiresAt);
  if (leaving.length) {
    for (const ticket of leaving) {
      state.missed += 1;
      state.combo = 0;
      events.push({ event: 'expired', id: ticket.id, name: ticket.name, dish: ticket.dishes.find(dish => !dish.served)?.id ?? ticket.dishes[0].id });
    }
    state.tickets = state.tickets.filter(ticket => !leaving.includes(ticket));
    if (leaving.some(ticket => ticket.id === state.selectedId)) state.selectedId = mostUrgent(state.tickets)?.id ?? null;
    // 跑单后留一小段喘息，不让新客立刻补位。
    state.nextTicketAt = Math.max(state.nextTicketAt, state.elapsed + 1500);
  }
  let guard = 0;
  while (state.elapsed < state.durationMs && state.tickets.length < KITCHEN_RUSH.maxTickets
    && state.elapsed >= state.nextTicketAt && guard < 8) {
    const ticket = spawnTicket(state, rng);
    state.nextTicketAt = Math.max(state.nextTicketAt + spawnGap(state), state.elapsed + 200);
    events.push({ event: 'arrived', id: ticket.id, name: ticket.name, urgent: ticket.urgent, signature: ticket.signature });
    guard += 1;
  }
  if (state.elapsed >= state.durationMs) {
    state.phase = 'ended';
    events.push({ event: 'ended' });
  }
  return events;
}

export function rushResult(state) {
  return {
    score: state.score,
    dishes: state.dishes,
    served: state.served,
    missed: state.missed,
    burnt: state.burnt,
    maxCombo: state.maxCombo,
    perfects: state.perfects,
    stars: kitchenRushStars(state.score),
    signature: state.signature,
  };
}
