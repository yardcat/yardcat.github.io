// 地形只由世界种子决定，月度事件另外取数。打开舆图和读档都不会重掷地形或出价。
export const REGIONS = {
  wind: { name: '听风岭', element: '风', treasure: '青鸾翎', foe: '逐风隼', art: 'bat', move: '风刃', pattern: 'row', book: 'drift' },
  thunder: { name: '惊雷泽', element: '雷', treasure: '雷鸣石', foe: '雷池蛟', art: 'dragon', move: '落雷', pattern: 'cross', book: 'thunder' },
  fire: { name: '赤霞峡', element: '火', treasure: '赤焰芝', foe: '赤翼蝠', art: 'bat', move: '炎浪', pattern: 'burst', book: 'blaze' },
  earth: { name: '黄石原', element: '土', treasure: '地心玉', foe: '镇山兽', art: 'dragon', move: '震地', pattern: 'row', book: 'cliff' },
  water: { name: '明镜潭', element: '水', treasure: '寒泉珠', foe: '寒潭蛟', art: 'dragon', move: '冰雨', pattern: 'cross', book: 'tide' },
  wood: { name: '长春林', element: '木', treasure: '长生藤', foe: '青叶蝠', art: 'bat', move: '棘刺', pattern: 'burst', book: 'spring' },
};
export const REGION_IDS = Object.keys(REGIONS);
export const PLACES = {
  field: '山野', bridge: '桃溪桥', town: '桃溪镇', sect: '栖云宗', cave: '灵竹洞',
  ...Object.fromEntries(REGION_IDS.map(key => [key, REGIONS[key].name])),
};
export const GOODS = {
  fish: { name: '鱼干', price: 12, use: '送给橘大侠或陆行舟' },
  herb: { name: '灵草', price: 20, use: '拜师、交宗务或炼丹' },
  pill: { name: '回春散', price: 32, use: '恢复气血与 60 灵力' },
  dew: { name: '凝露丹', price: 65, use: '突破境界，每次用 1 枚' },
  sword: { name: '青锋剑', price: 240, use: '自动佩戴，剑攻 +18' },
};

export const FRIENDS = {
  cat: {
    name: '橘大侠', gift: 'fish', boon: '剑攻 +8', quote: '今日练剑三百回，换你一条鱼，成不成？',
    route: ['bridge', 'town', 'bridge'], move: '鱼骨剑', start: 0, pace: 2, assist: '武技追加半倍剑攻',
  },
  healer: {
    name: '阿桃', gift: 'herb', boon: '每月赠回春散', quote: '桃花落在水面上，顺水找，准有灵草。',
    route: ['town', 'sect', 'bridge'], move: '飞花', start: 1, pace: 3, assist: '每回合恢复气血上限的 5%',
  },
  master: {
    name: '云松真人', gift: 'dew', boon: '打坐修为 +10', quote: '别急，看这一朵云飘过山头，也算修行。',
    route: ['sect', 'cave', 'sect'], move: '松涛', start: 5, pace: 2, assist: '每战起手多 1 层剑势',
  },
  trader: {
    name: '陆行舟', gift: 'fish', boon: '每月赠灵石 50', quote: '我在灵竹洞外听见了龙吟，你可要当心。',
    route: ['cave', 'bridge', 'town'], move: '掷金', start: 2, pace: 4, assist: '六域传送免费，山野赶路每格 1 行动',
  },
  dragon: {
    name: '青麟', gift: 'dew', boon: '每月赠 1 心得', quote: '一潭水可照见两座山，山上的人却总想独占这潭水。',
    route: ['water', 'cave', 'wind'], move: '潮涌', start: 4, pace: 3, assist: '身法额外回灵 30',
  },
  bat: {
    name: '绛羽', gift: 'pill', boon: '每次采药多得 1 株', quote: '赤羽坞的药园今年又开了一茬花。来喝茶可以，带兵就免了。',
    route: ['fire', 'wood', 'earth'], move: '流火', start: 3, pace: 2, assist: '绝技少耗 15 灵力',
  },
};

export const rank = s => Math.floor(s.stage / 3);
export const isMember = s => s.seals.includes('sect');
export const PEOPLE = Object.keys(FRIENDS);
export const HOUSES = {
  cloud: { name: '栖云宗', lord: 'master', color: '#317862' },
  tide: { name: '沧澜府', lord: 'dragon', color: '#345e9a' },
  ember: { name: '赤羽坞', lord: 'bat', color: '#b1462b' },
};
const houses = Object.keys(HOUSES);
export const WORLD_COST = {
  search: 2, delve: 4, aid: 2, claim: 2, raid: 4, defend: 3, fortify: 2, siege: 6,
  swear: 2, mediate: 2, introduce: 2, parley: 2, apprentice: 3,
};
export const ECONOMY = {
  supplies: 8, monthlySupply: 2, mineIncome: 12, branchIncome: 25, battleMerit: 25, siegeMerit: 80,
  ruinInsight: 3, ruinStones: 60, commission: 10,
};
export const COLS = 9;
export const ROWS = 7;
export const HOME = Math.floor(COLS * ROWS / 2);
export const TERRAINS = {
  plain: ['草甸', 1], forest: ['松林', 1], hill: ['山岭', 2], pool: ['水泽', 2],
};
const has = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);
const fail = error => ({ error });
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const sample = (list, rng) => list[Math.floor(rng() * list.length)];

function randomStream(seed, salt = 0) {
  let x = (seed + Math.imul(salt, 0x9e3779b1)) >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

function shuffle(items, rng) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function distance(a, b) {
  return Math.abs(a % COLS - b % COLS) + Math.abs(Math.floor(a / COLS) - Math.floor(b / COLS));
}

// 每域都有一座传送阵、一处矿脉、一座遗迹，传送阵附近一定能找到第一条线索。
function generateMap(seed) {
  const rng = randomStream(seed);
  const regions = shuffle(REGION_IDS, rng);
  const cells = Array.from({ length: COLS * ROWS }, (_, index) => {
    const zone = Math.floor(index % COLS / 3) + (index < COLS * 3 ? 0 : 3);
    const land = sample(['plain', 'plain', 'forest', 'hill', 'pool'], rng);
    return { index, land, region: regions[zone], kind: index === HOME ? 'home' : 'wild' };
  });
  const order = shuffle(cells.filter(c => c.kind === 'wild'), rng);
  for (const id of regions) {
    const local = order.filter(c => c.region === id);
    local[0].kind = 'portal';
    local[1].kind = 'mine';
    local[2].kind = 'ruin';
    local[3].kind = 'herbs';
    local[4].kind = 'spring';
    local[5].kind = 'cache';
  }
  const gates = order.filter(c => c.kind === 'wild' && distance(c.index, HOME) > 1);
  for (const house of ['tide', 'ember']) {
    const gate = gates.find(c => c.kind === 'wild' && (!c.house) &&
      (house === 'tide' || c.region !== gates[0].region));
    gate.kind = 'gate';
    gate.house = house;
  }
  return cells;
}

let lastSeed;
let lastCells;
export function landscape(s) {
  if (s.world.seed !== lastSeed) {
    lastSeed = s.world.seed;
    lastCells = generateMap(lastSeed);
  }
  return lastCells;
}
export function point(s, kind, id) {
  return landscape(s).find(c => c.kind === kind && (kind === 'gate' ? c.house : c.region) === id);
}
export function pointName(cell) {
  const prefix = REGIONS[cell.region].element;
  return {
    home: '桃溪谷', portal: PLACES[cell.region], mine: prefix + '灵矿', gate: HOUSES[cell.house]?.name,
    herbs: '百草园', spring: '灵泉', ruin: prefix + '行遗府', cache: '行商遗箱', wild: TERRAINS[cell.land][0],
  }[cell.kind];
}
function uncover(s) {
  const w = s.world;
  for (const c of landscape(s)) {
    if (distance(c.index, w.pos) <= 2 && !w.seen.includes(c.index)) w.seen.push(c.index);
  }
}
export function locate(s, place) {
  s.world.pos = has(REGIONS, place) ? point(s, 'portal', place).index : HOME;
  uncover(s);
}

// 山路和渡水耗两点。自动择路与地图预览共用同一份代价，途经格也会驱散迷雾。
export function routeTo(s, to) {
  const cells = landscape(s);
  const origin = s.world.pos;
  const cost = cells.map(() => Infinity);
  const prev = [];
  const open = new Set([origin]);
  cost[origin] = 0;
  while (open.size) {
    let at;
    for (const i of open) if (at === undefined || cost[i] < cost[at]) at = i;
    if (at === to) break;
    open.delete(at);
    for (const n of [at - 1, at + 1, at - COLS, at + COLS]) {
      if (!cells[n] || distance(n, at) !== 1) continue;
      const next = cost[at] + (s.ally === 'trader' ? 1 : TERRAINS[cells[n].land][1]);
      if (cost[n] <= next) continue;
      cost[n] = next;
      prev[n] = at;
      open.add(n);
    }
  }
  const path = [];
  for (let n = to; n !== origin && n !== undefined; n = prev[n]) path.unshift(n);
  return { cost: cost[to], path };
}

function walk(s, id) {
  const to = Number(id);
  const cells = landscape(s);
  if (!Number.isInteger(to) || !cells[to] || String(to) !== id || to === s.world.pos) return fail('请选择另一处落脚点');
  const route = routeTo(s, to);
  if (route.cost > s.ap) return fail(`赶路还差 ${route.cost - s.ap} 行动，可先到近处或乘六域传送阵`);
  const cell = cells[to];
  const before = s.world.seen.length;
  s.ap -= route.cost;
  for (const pos of route.path) {
    s.world.pos = pos;
    uncover(s);
  }
  s.place = cell.kind === 'home' ? 'bridge' : cell.kind === 'portal' ? cell.region : 'field';
  return { message: `抵达${pointName(cell)} · 行动 −${route.cost} · 新探明 ${s.world.seen.length - before} 格` };
}

export const PEOPLE_LINKS = PEOPLE.flatMap((id, i) => PEOPLE.slice(i + 1).map(other => id + ':' + other));

// 已生成的天下图沿用原矿权与行踪，下次过月才开始新的行程。
export function addResidents(s) {
  const w = s.world;
  const rng = randomStream(w.seed, 103);
  w.peace = { tide: 0, ember: 0 };
  w.people = Object.fromEntries(PEOPLE.map(id => {
    const route = FRIENDS[id].route;
    return [id, { stones: 330 + Math.floor(rng() * 121), manuals: [], post: route[s.month % route.length] }];
  }));
}

// 月初排定行程，月内矿权变化、机缘结算都不会把刚见到的道友移走。
function assignPosts(s) {
  const w = s.world;
  const event = opportunity(s);
  const rng = randomStream(w.seed, s.month * 29);
  for (const id of PEOPLE) {
    const route = FRIENDS[id].route;
    const npc = w.people[id];
    npc.post = route[s.month % route.length];
    if (id === event.a || (id === event.b && event.share)) npc.post = event.cell.index;
    else if (id === 'trader' && s.month % 3 === 0) npc.post = 'town';
    else if (id === 'healer') npc.post = point(s, 'herbs', sample(REGION_IDS, rng)).index;
    else if (id === 'dragon' || id === 'bat') {
      const house = id === 'dragon' ? 'tide' : 'ember';
      if (w.threat?.from === house) npc.post = point(s, 'mine', w.threat.target).index;
      else if (!w.branches.includes(house) && rng() < 0.5) npc.post = point(s, 'gate', house).index;
    }
  }
  // 二版的切磋可能正打到一半，先留在彼时约定的地点。
  if (s.fight?.kind === 'spar' && has(FRIENDS, s.fight.id)) w.people[s.fight.id].post = s.place;
}

export function friendPlace(s, id) {
  if (s.ally === id) return s.place;
  const post = s.world.people[id].post;
  return typeof post === 'number' ? 'field' : post;
}

export function whereabouts(s, id) {
  const place = friendPlace(s, id);
  const index = s.ally === id ? s.world.pos : place === 'field' ? s.world.people[id].post :
    has(REGIONS, place) ? point(s, 'portal', place).index : HOME;
  const cell = landscape(s)[index];
  const here = s.place === place && s.world.pos === index;
  const name = place === 'field' ? pointName(cell) : PLACES[place];
  return { place, index, here, name, area: place === 'field' ? PLACES[cell.region] : name };
}

const pair = (a, b) => PEOPLE.indexOf(a) < PEOPLE.indexOf(b) ? a + ':' + b : b + ':' + a;
export const relation = (s, a, b) => a === 'hero' ? s.favor[b] : b === 'hero' ? s.favor[a] : s.world.links[pair(a, b)];
export const tieName = score => ['宿敌', '仇视', '不睦', '点头之交', '相识', '好友', '知己'][score + 3];
const changeLink = (s, a, b, delta) => {
  const key = pair(a, b);
  s.world.links[key] = clamp(s.world.links[key] + delta, -3, 3);
};

function report(s, line) {
  s.world.news.unshift(line);
  s.world.news.length = Math.min(s.world.news.length, 12);
}

export function changeFavor(s, id, delta) {
  const old = s.favor[id];
  s.favor[id] = clamp(old + delta, -3, 3);
  if (s.favor[id] === old) return '';
  if (s.favor[id] < 3 && s.ally === id) s.ally = null;
  if (s.favor[id] <= 0 && s.world.sworn === id) {
    s.world.sworn = null;
    report(s, `${FRIENDS[id].name}与你断了金兰之交。`);
  }
  return `${FRIENDS[id].name}好感 ${delta > 0 ? '+' : ''}${s.favor[id] - old}`;
}

function socialAction(s, action, id) {
  const w = s.world;
  if (!has(FRIENDS, id)) return fail('未找到这位道友');
  const label = FRIENDS[id].name;
  if (action === 'swear') {
    if (w.sworn || s.favor[id] !== 3) return fail('须与知己结义，且只能有一位金兰');
    w.sworn = id;
    const friends = PEOPLE.filter(n => n !== id && relation(s, n, id) >= 2);
    const effects = friends.map(n => changeFavor(s, n, 1)).filter(Boolean);
    s.ap -= WORLD_COST.swear;
    return { message: [`与${label}义结金兰`, ...effects].join(' · ') };
  }
  if (action === 'part') {
    if (w.sworn !== id) return fail('你们并未结义');
    w.sworn = null;
    return { message: '解开金兰契 · ' + changeFavor(s, id, -2) };
  }
  const friend = w.sworn;
  if (!friend || friend === id) return fail('先与一位知己结义，再请其帮忙');
  if (w.social) return fail('本月已经托付过金兰');
  const link = relation(s, friend, id);
  if (action === 'mediate' && link >= 0) return fail('双方并无嫌隙');
  if (action === 'introduce' && (link < 0 || s.favor[id] >= 3)) return fail('须先化解双方嫌隙，或对方已是知己');
  s.ap -= WORLD_COST[action];
  w.social = true;
  changeLink(s, friend, id, action === 'mediate' ? 2 : 1);
  const effect = changeFavor(s, id, 1);
  const note = (action === 'mediate' ? '你出面调停' : '金兰出面引荐') + '，两人如今是' + tieName(relation(s, friend, id));
  return { message: `${note}${effect && ' · ' + effect}` };
}

function socialMonth(s) {
  const rng = randomStream(s.world.seed, s.month * 19);
  const meetings = PEOPLE_LINKS.map(key => key.split(':')).filter(([a, b]) => s.world.people[a].post === s.world.people[b].post);
  const [a, b] = meetings.length ? sample(meetings, rng) : shuffle(PEOPLE, rng);
  const old = relation(s, a, b);
  const delta = old === 3 || (old > -3 && rng() < 0.38) ? -1 : 1;
  changeLink(s, a, b, delta);
  const how = meetings.length ? '在' + whereabouts(s, a).name + '相遇' : '飞剑传书';
  const text = delta > 0 ? '谈得投机' : '起了争执';
  report(s, `${FRIENDS[a].name}与${FRIENDS[b].name}${how}，${text}，如今是${tieName(old + delta)}。`);
}

export const CONSIGN = {
  herb: { name: '灵草', amount: 3, base: 48 },
  pill: { name: '回春散', amount: 2, base: 50 },
  dew: { name: '凝露丹', amount: 1, base: 55 },
  jade: { name: '遗府古玉', amount: 1, base: 180 },
};
export const LOTS = {
  dew: { name: '凝露丹 ×3', base: 95, step: 10, art: 'dew', hint: '可用于三次破境' },
  pill: { name: '回春散 ×4', base: 68, step: 8, art: 'pill', hint: '随身携带的疗伤药' },
  notes: { name: '剑修手札', base: 90, step: 10, art: 'scroll', hint: '心得 +8' },
  banner: { name: '行军令旗', base: 80, step: 10, art: 'seal', hint: '栖云宗军资 +8，入宗后可用' },
  gale: { name: '《破阵歌》', base: 160, step: 20, art: 'sword', book: true, hint: '绝技 · 3.8 倍剑攻，耗灵 65' },
  reed: { name: '《渡江诀》', base: 135, step: 15, art: 'scroll', book: true, hint: '身法 · 0.9 倍剑攻，免伤回灵 30' },
};

// 老存档只保存了出价和底价。配置工具载入自定义价格前，先记下旧场次采用的牌价。
const originalQuotes = Object.fromEntries(Object.entries(LOTS).map(([id, { base, step }]) => [id, { base, step }]));
const originalReserves = Object.fromEntries(Object.entries(CONSIGN).map(([id, item]) => [id, item.base]));
const originalCommission = ECONOMY.commission;

export function commissionFor(s) {
  const pending = s.world.auction.consignment;
  return pending ? pending.commission ?? originalCommission : ECONOMY.commission;
}

function auctionFor(s) {
  const month = s.month + (3 - s.month % 3) % 3;
  const rng = randomStream(s.world.seed, month * 7);
  return {
    month, lots: [sample(['dew', 'pill'], rng), sample(['notes', 'banner'], rng), sample(['gale', 'reed'], rng)],
    index: 0, price: 0, leader: null, consignment: null, sold: false,
  };
}

export function lotDetails(s) {
  const a = s.world.auction;
  const id = a.lots[a.index];
  if (!id) return null;
  const { base, step } = a.price ? a.quote ?? originalQuotes[id] : LOTS[id];
  return { ...LOTS[id], id, base, step, next: a.price ? a.price + step : base, token: [a.month, a.index, a.price].join(':') };
}

// 各道友的估价随场次固定。旧识会让价，心存芥蒂者更愿抬价，重开面板不能重抽对手。
function buyers(s, lot, index, selling) {
  const a = s.world.auction;
  const rng = randomStream(s.world.seed, a.month * 57 + index);
  return shuffle(PEOPLE, rng).slice(0, 3).map(id => {
    const npc = s.world.people[id];
    // 同时处理寄拍时，已报出的最高价必须先留在竞拍者的账上。
    const available = npc.stones - (selling && a.leader === id ? a.price : 0);
    const goodwill = s.favor[id] * (selling ? 0.07 : -0.08);
    const scale = selling ? 0.65 + rng() * 0.86 : 1.03 + rng() * 0.72;
    const limit = npc.manuals.includes(lot.id) ? 0 : Math.min(available, Math.round(lot.base * (scale + goodwill)));
    return { id, limit };
  }).sort((a, b) => b.limit - a.limit);
}

export function auctionRivals(s) {
  const a = s.world.auction;
  const lot = lotDetails(s);
  if (!lot || a.month !== s.month) return [];
  return buyers(s, lot, a.index, false).map(({ id, limit }) => {
    const knows = s.favor[id] >= 2 || s.world.sworn === id || s.favor.trader === 3;
    const value = a.leader === id ? Math.max(a.price, limit) : limit;
    return { id, estimate: knows ? value : null };
  });
}

function apprentice(s, token) {
  const [id, book] = String(token).split(':');
  if (!has(FRIENDS, id) || !s.world.people[id].manuals.includes(book)) return fail('道友并未习得这门功法');
  if (!whereabouts(s, id).here) return fail('传功需要当面请教');
  if (s.favor[id] < 2) return fail('成为好友后才能请教');
  if (s.books[book]) return fail('已经习得这门功法');
  const cost = s.world.sworn === id ? 0 : 4;
  if (s.insight < cost) return fail('请教需要 4 心得，可先论道或切磋');
  s.ap -= WORLD_COST.apprentice;
  s.insight -= cost;
  return { message: `${FRIENDS[id].name}传功${cost ? ' · 心得 −4' : ' · 金兰相授'}`, learn: book };
}

function receipt(s, message) {
  const w = s.world;
  w.history.unshift(`第${w.auction.month}月 · ${message}`);
  w.history.length = Math.min(8, w.history.length);
  report(s, message);
  return { message };
}

function consignmentResult(s) {
  const w = s.world;
  const a = w.auction;
  const { id, reserve, base = originalReserves[id] } = a.consignment;
  const commission = commissionFor(s);
  const item = { ...CONSIGN[id], base };
  const [first, second] = buyers(s, item, 4, true);
  a.consignment = null;
  a.sold = true;
  if (first.limit < reserve) {
    (id === 'jade' ? w : s.bag)[id] += item.amount;
    return receipt(s, `${item.name}流拍，已退还 ${item.amount} 件`);
  }
  const price = Math.max(reserve, Math.min(first.limit, second.limit + 5));
  const net = Math.floor(price * (100 - commission) / 100);
  w.people[first.id].stones -= price;
  s.stones += net;
  return receipt(s, `${FRIENDS[first.id].name}以 ${price} 灵石拍下${item.name}，扣佣后到账 ${net}`);
}

function nextLot(a) {
  a.index++;
  a.leader = null;
  a.price = 0;
  delete a.quote;
}

function settleRivals(s, voluntary) {
  const a = s.world.auction;
  const lot = lotDetails(s);
  const [first, second] = buyers(s, lot, a.index, false);
  const rival = a.leader;
  const previous = a.price;
  nextLot(a);
  if (!rival && first.limit < lot.base) return receipt(s, lot.name + '流拍');
  const winner = rival && previous >= first.limit ? rival : first.id;
  const price = Math.max(previous, lot.base, Math.min(first.limit, second.limit + lot.step));
  const npc = s.world.people[winner];
  npc.stones -= price;
  if (lot.book) npc.manuals.push(lot.id);
  const gift = voluntary && winner === rival ? changeFavor(s, winner, 1) : '';
  return receipt(s, `${FRIENDS[winner].name}以 ${price} 灵石拍得${lot.name}${gift && ' · ' + gift}`);
}

function auctionAction(s, action, token) {
  if (s.place !== 'town') return fail('请先到桃溪镇拍卖行');
  const w = s.world;
  const a = w.auction;
  if (action === 'consign' || action === 'reserve') {
    if (a.consignment || a.sold) return fail('每场只能寄拍一件');
    if (!has(CONSIGN, token)) return fail('不能寄拍这件物品');
    const item = CONSIGN[token];
    const stock = token === 'jade' ? w : s.bag;
    if (stock[token] < item.amount) return fail('寄拍物品不足');
    stock[token] -= item.amount;
    a.consignment = {
      id: token, base: item.base, commission: ECONOMY.commission,
      reserve: action === 'consign' ? item.base : Math.round(item.base * 1.4),
    };
    return { message: `已托管${item.name} ×${item.amount}，底价 ${a.consignment.reserve} 灵石` };
  }
  if (action === 'withdraw') {
    if (!a.consignment) return fail('没有待拍的物品');
    const { id } = a.consignment;
    (id === 'jade' ? w : s.bag)[id] += CONSIGN[id].amount;
    a.consignment = null;
    return { message: '已撤拍，物品退回行囊' };
  }
  if (s.month !== a.month) return fail('拍卖会每三个月举办一次');
  if (action === 'hammer') return a.consignment ? consignmentResult(s) : fail('没有待拍的物品');
  const lot = lotDetails(s);
  if (!lot || token !== lot.token) return fail('拍品或价格已变化，请重新查看');
  if (action === 'passLot') return settleRivals(s, true);
  const bidders = buyers(s, lot, a.index, false);
  const price = lot.next + (action === 'jumpBid' ? lot.step * 2 : 0);
  if (s.stones < price) return fail('灵石不足，可放弃此件');
  const next = bidders.filter(b => b.limit >= price + lot.step);
  if (next.length) {
    const bidder = next.find(b => b.id !== a.leader) || next[0];
    a.leader = bidder.id;
    a.quote = { base: lot.base, step: lot.step };
    a.price = price + lot.step;
    return { message: `你出价 ${price}，${FRIENDS[bidder.id].name}加至 ${a.price} 灵石` };
  }
  const rival = a.leader;
  nextLot(a);
  s.stones -= price;
  if (lot.id === 'dew') s.bag.dew += 3;
  if (lot.id === 'pill') s.bag.pill += 4;
  if (lot.id === 'notes') s.insight += 8;
  if (lot.id === 'banner') w.supplies += 8;
  const known = lot.book && s.books[lot.id];
  if (known) s.insight += 6;
  const rivalry = rival && action === 'jumpBid' ? changeFavor(s, rival, -1) : '';
  const result = receipt(s, `以 ${price} 灵石拍得${lot.name}${known ? ' · 重复秘籍化为 6 心得' : ''}${rivalry && ' · ' + rivalry}`);
  if (lot.book && !known) result.learn = lot.id;
  return result;
}

export const holding = (s, house = 'cloud') => REGION_IDS.filter(id => s.world.mines[id].owner === house);
export const currentCell = s => landscape(s)[s.world.pos];
export const WORLD_FIGHTS = ['delve', 'raid', 'defend', 'siege', 'lord'];
export const SUPPLY_COST = { fortify: 1, raid: 2, defend: 0, siege: 5 };

function parley(s, house) {
  const w = s.world;
  if (!isMember(s) || !w.threat || w.threat.from !== house || w.mines[w.threat.target].owner !== 'cloud') {
    return fail('只能为本宗受袭的灵矿议和');
  }
  const lord = HOUSES[house].lord;
  if (s.favor[lord] < 2) return fail('与对方掌门成为好友后方可议和');
  s.ap -= WORLD_COST.parley;
  w.peace[house] = s.month + 2;
  w.threat = null;
  changeLink(s, 'master', lord, 1);
  const message = `${HOUSES[house].name}撤兵，双方停战三个月 · ${changeFavor(s, lord, -1)}`;
  report(s, message);
  return { message };
}

function planRaid(s) {
  const w = s.world;
  const rng = randomStream(w.seed, s.month * 23);
  const rivals = ['ember', 'tide'].filter(id => !w.branches.includes(id));
  if (!rivals.length) return null;
  const from = sample(rivals, rng);
  const ours = holding(s);
  const targets = REGION_IDS.filter(id => w.mines[id].owner !== from &&
    (w.mines[id].owner !== 'cloud' || w.peace[from] < s.month));
  if (!targets.length) return null;
  const target = sample(ours.length && s.month % 2 && w.peace[from] < s.month ? ours : targets, rng);
  const tension = relation(s, HOUSES[from].lord, HOUSES[w.mines[target].owner].lord);
  const power = clamp(1 + Math.floor(rng() * 2) + Number(tension < 0), 1, 3);
  return { from, target, power };
}

export function defense(s, id) {
  const w = s.world;
  const mine = w.mines[id];
  const opponent = w.threat?.target === id ? HOUSES[w.threat.from].lord : null;
  const help = mine.owner === 'cloud' && w.sworn && w.sworn !== opponent ? 1 : 0;
  return 1 + mine.fort + help;
}

function transfer(s, id, faction) {
  const w = s.world;
  const mine = w.mines[id];
  const old = mine.owner;
  mine.owner = faction;
  mine.fort = 0;
  if (w.threat?.target === id) w.threat = null;
  changeLink(s, HOUSES[old].lord, HOUSES[faction].lord, -1);
  report(s, `${HOUSES[faction].name}从${HOUSES[old].name}手中夺得${REGIONS[id].element}灵矿。`);
}

function monthlyWar(s) {
  const w = s.world;
  const attack = w.threat;
  let result = '';
  if (attack) {
    const { from, target, power } = attack;
    const mine = w.mines[target];
    if (isMember(s) && mine.owner === 'cloud') {
      result = REGIONS[target].element + '灵矿' + (power > defense(s, target) ? '失守' : '守住了');
    }
    if (power > defense(s, target)) transfer(s, target, from);
    else {
      mine.fort = Math.max(0, mine.fort - 1);
      report(s, `${HOUSES[mine.owner].name}守住了${REGIONS[target].element}灵矿，击退${HOUSES[from].name}。`);
    }
  }
  const mines = holding(s).length;
  const bonus = isMember(s) ? mines * ECONOMY.mineIncome + w.branches.length * ECONOMY.branchIncome : 0;
  s.stones += bonus;
  // 月度补给有仓储上限，拍来的令旗可以额外囤积。
  if (w.supplies < 40) w.supplies = Math.min(40, w.supplies + ECONOMY.monthlySupply + mines);
  if (bonus) report(s, `灵矿与分舵分红 ${bonus} 灵石，军资现有 ${w.supplies} 份。`);
  w.threat = planRaid(s);
  return [result, bonus && `分红 +${bonus} 灵石`].filter(Boolean).join(' · ');
}

export function warError(s, action, cell = currentCell(s)) {
  const w = s.world;
  if (!isMember(s)) return '先在栖云宗拜师';
  if (action === 'siege') {
    if (cell.kind !== 'gate' || w.branches.includes(cell.house)) return '只能攻打尚未收服的山门';
    if (w.peace[cell.house] >= s.month) return '停战期间不能攻打对方山门';
    if (s.merit < 100 || holding(s).length < 2) return '真传弟子以上且宗门占据两座灵矿方可出征';
  } else {
    if (cell.kind !== 'mine') return '请前往灵矿';
    const mine = w.mines[cell.region];
    if (action === 'raid' && mine.owner === 'cloud') return '此矿已属栖云宗';
    if (action === 'raid' && w.peace[mine.owner] >= s.month) return '停战期间不能夺取对方灵矿';
    if (action !== 'raid' && mine.owner !== 'cloud') return '只能守卫本宗灵矿';
    if (action === 'defend' && w.threat?.target !== cell.region) return '本月没有敌军来犯';
    if (action === 'fortify' && mine.fort >= 2) return '此地防务已满';
  }
  if (w.supplies < SUPPLY_COST[action]) return '军资不足，过月由宗门与灵矿补给';
  return '';
}

function warAction(s, action) {
  const w = s.world;
  const cell = currentCell(s);
  const error = warError(s, action, cell);
  if (error) return fail(error);
  w.supplies -= SUPPLY_COST[action];
  s.ap -= WORLD_COST[action];
  if (action === 'fortify') {
    w.mines[cell.region].fort++;
    return { message: pointName(cell) + '增派守军，守势 +1' };
  }
  return { encounter: action, id: action === 'siege' ? cell.house : cell.region };
}

export function worldEnemy(s) {
  const w = s.world;
  const { kind, id, turn } = s.fight;
  const base = rank(s);
  if (kind === 'delve') {
    const area = REGIONS[currentCell(s).region];
    return { name: area.element + '行傀儡', art: area.art, move: '灵刃', pattern: area.pattern,
      hp: 380 + base * 410, attack: 59 + base * 38 };
  }
  const house = kind === 'defend' ? w.threat.from : kind === 'raid' ? w.mines[id].owner : id;
  const faction = HOUSES[house];
  const chief = FRIENDS[faction.lord];
  const difficulty = { defend: 1, raid: 1 + (w.mines[id]?.fort || 0) * 0.2, siege: 1.12, lord: 1.45 }[kind];
  const label = { defend: '先锋', raid: '守将', siege: '护阵', lord: '掌门' }[kind];
  return {
    name: kind === 'lord' ? chief.name : faction.name.slice(0, 2) + label, art: faction.lord, lord: faction.lord,
    move: chief.move, hp: Math.round((370 + base * 420) * difficulty),
    attack: Math.round((62 + base * 37) * difficulty),
    hint: kind === 'siege' ? '破阵后连战掌门，不恢复气血' : kind === 'lord' ? '决战掌门 · 两回合一重击' : '',
    rule: kind === 'lord' ? 'storm' : '', pattern: ['burst', 'cross', 'row'][turn % 3],
  };
}

export function warWitnesses(s, house) {
  const lord = HOUSES[house].lord;
  return PEOPLE.filter(id => s.favor[id] > -3 && (id === lord || relation(s, id, lord) >= 2));
}

function fallout(s, house) {
  const lord = HOUSES[house].lord;
  const effects = warWitnesses(s, house).map(id => changeFavor(s, id, -1));
  if (effects.length) report(s, `战后有人替${FRIENDS[lord].name}不平 · ${effects.join(' · ')}`);
  return effects;
}

export function worldVictory(s, { kind, id }) {
  const w = s.world;
  if (kind === 'siege') {
    return { encounter: 'lord', id, message: '护山大阵已破，迎战掌门！' };
  }
  if (kind === 'delve') {
    w.cleared.push(w.pos);
    w.jade++;
    s.insight += ECONOMY.ruinInsight;
    s.stones += ECONOMY.ruinStones;
    return { message: `探尽遗府 · 古玉 +1 · 心得 +${ECONOMY.ruinInsight} · 灵石 +${ECONOMY.ruinStones}` };
  }
  const faction = kind === 'defend' ? w.threat.from : kind === 'raid' ? w.mines[id].owner : id;
  // 易主会改变掌门间的交情，先按战前确认过的亲友名单结算。
  const effects = kind === 'defend' ? [] : fallout(s, faction);
  let title;
  if (kind === 'lord') {
    w.branches.push(id);
    for (const mine of holding(s, id)) transfer(s, mine, 'cloud');
    if (w.threat?.from === id) w.threat = null;
    title = `收服${HOUSES[id].name}，设立分舵，接管麾下灵矿`;
    if (w.branches.length === 2) title += ' · 六域归一';
  } else if (kind === 'raid') {
    transfer(s, id, 'cloud');
    title = '夺下' + pointName(currentCell(s));
  } else {
    w.threat = null;
    title = '守住' + pointName(currentCell(s));
  }
  const merit = kind === 'lord' ? ECONOMY.siegeMerit : ECONOMY.battleMerit;
  s.merit += merit;
  s.contribution += merit;
  s.stones += merit * 2;
  report(s, title);
  return { message: [title, '贡献 +' + merit, '灵石 +' + merit * 2, ...effects].join(' · '), war: true };
}

export function worldLoss(s, fight) {
  if (fight.kind !== 'defend') return '';
  const name = pointName(currentCell(s));
  transfer(s, fight.id, s.world.threat.from);
  return name + '失守。';
}

// 每月一处限时机缘。地点随月份轮换，处理后与普通搜寻共用足迹，读档不会再出现。
export function opportunity(s) {
  const rng = randomStream(s.world.seed, 271);
  const wild = shuffle(landscape(s).filter(c => c.kind === 'wild'), rng);
  const cell = wild[(s.month - 1) % wild.length];
  if (s.world.tapped.includes(cell.index)) return null;
  // 开局留橘大侠守桥、陆行舟赴会，云松真人常驻桃溪，便于新弟子拜访。
  const travelers = PEOPLE.filter(id => id !== 'master' && (s.month > 3 || !['cat', 'trader'].includes(id)));
  const [a, b] = shuffle(travelers, randomStream(s.world.seed, 37 * s.month));
  const first = FRIENDS[a].name;
  const second = FRIENDS[b].name;
  const share = (s.month + s.world.seed) % 3 !== 0;
  const title = share ? '灵泉之争' : '失落的古玉';
  const detail = share ? `${first}与${second}争泉。帮谁，谁好感 +1，另一人 −1，两人交情 −1。` :
    `${first}遗落古玉。归还得 3 心得、好感 +1。私藏得古玉，可寄拍，好感 −1。`;
  return {
    cell, a, b, share, title, detail, token: [s.month, cell.index].join(':'),
    left: share ? '助' + first + ' · 凝露丹' : '归还古玉',
    right: share ? '助' + second + ' · 回春散×3' : '私藏古玉',
  };
}

function encounterChoice(s, action, token) {
  const event = opportunity(s);
  if (!event || s.world.pos !== event.cell.index || token !== event.token) return fail('这场机缘已经错过了');
  const { a, b, share } = event;
  const help = action === 'aid';
  const effects = [changeFavor(s, a, help ? 1 : -1)];
  s.world.tapped.push(s.world.pos);
  s.ap -= WORLD_COST[action];
  let reward;
  if (share) {
    effects.push(changeFavor(s, b, help ? -1 : 1));
    changeLink(s, a, b, -1);
    if (help) s.bag.dew++;
    else s.bag.pill += 3;
    reward = help ? '凝露丹 +1' : '回春散 +3';
  } else if (help) {
    s.insight += 3;
    reward = '归还古玉 · 心得 +3';
  } else {
    s.world.jade++;
    reward = '私藏古玉 · 古玉 +1';
  }
  const message = [event.title, reward, ...effects].filter(Boolean).join(' · ');
  report(s, message);
  return { message };
}

function search(s, action) {
  const w = s.world;
  const cell = currentCell(s);
  if (action === 'delve') {
    if (cell.kind !== 'ruin' || w.cleared.includes(w.pos)) return fail('此处没有可挑战的遗府');
    s.ap -= WORLD_COST.delve;
    return { encounter: 'delve', id: cell.region };
  }
  if (cell.kind === 'wild' && opportunity(s)?.cell.index === w.pos) return fail('此处遇到一场机缘，请先做出选择');
  if (!['wild', 'herbs', 'spring', 'cache'].includes(cell.kind) || w.tapped.includes(w.pos)) return fail('此地本月已搜寻，或没有可采之物');
  w.tapped.push(w.pos);
  s.ap -= WORLD_COST.search;
  const rng = randomStream(w.seed, w.pos * 421 + s.month);
  if (cell.kind === 'herbs') {
    s.bag.herb += 4;
    return { message: '百草园 · 灵草 +4' };
  }
  if (cell.kind === 'spring') {
    s.bag.dew++;
    return { message: '灵泉凝丹 · 凝露丹 +1' };
  }
  if (cell.kind === 'cache') {
    const amount = 38 + Math.floor(rng() * 50);
    s.stones += amount;
    return { message: '行商遗箱 · 灵石 +' + amount };
  }
  const gift = sample(['fish', 'pill', 'herb'], rng);
  s.bag[gift]++;
  return { message: `山野搜寻 · ${GOODS[gift].name} +1` };
}

export function worldAction(s, action, id) {
  switch (action) {
    case 'walk': return walk(s, id);
    case 'apprentice': return apprentice(s, id);
    case 'parley': return parley(s, id);
    case 'aid':
    case 'claim': return encounterChoice(s, action, id);
    case 'delve':
    case 'search': return search(s, action);
    case 'siege':
    case 'defend':
    case 'fortify':
    case 'raid': return warAction(s, action);
    case 'swear':
    case 'part':
    case 'mediate':
    case 'introduce': return socialAction(s, action, id);
    case 'bid':
    case 'jumpBid':
    case 'passLot':
    case 'consign':
    case 'reserve':
    case 'withdraw':
    case 'hammer': return auctionAction(s, action, id);
    default: return fail('此时无法行动');
  }
}

export function initWorld(s, seed = Math.floor(Math.random() * 4294967296)) {
  const rng = randomStream(seed, 101);
  const order = shuffle(REGION_IDS, rng);
  const links = Object.fromEntries(PEOPLE_LINKS.map(key => [key, sample([-1, 0, 1, 2], rng)]));
  links[pair('master', 'healer')] = 3;
  links[pair('cat', 'trader')] = 2;
  links[pair('dragon', 'bat')] = -2;
  s.world = {
    seed, pos: HOME, seen: [], cleared: [], tapped: [], jade: 0, news: [], history: [],
    supplies: ECONOMY.supplies, branches: [], links, sworn: null, social: false,
    mines: Object.fromEntries(order.map((id, i) => [id, { owner: houses[i % 3], fort: 0 }])),
  };
  addResidents(s);
  locate(s, s.place);
  s.world.auction = auctionFor(s);
  s.world.threat = planRaid(s);
  assignPosts(s);
  report(s, '六域各有一座遗府，战胜傀儡可获古玉，带到桃溪镇寄拍。');
  return s;
}

export function worldMonth(s) {
  const w = s.world;
  const alerts = [];
  w.news = [];
  w.social = false;
  w.tapped = [];
  if (w.auction.month < s.month) {
    if (w.auction.consignment) alerts.push(consignmentResult(s).message);
    while (lotDetails(s)) settleRivals(s, false);
    w.auction = auctionFor(s);
  }
  alerts.push(monthlyWar(s));
  for (const id of PEOPLE) {
    const house = houses.find(h => HOUSES[h].lord === id);
    const income = house ? 18 + holding(s, house).length * 7 : id === 'trader' ? 44 : 25;
    w.people[id].stones += income;
  }
  assignPosts(s);
  socialMonth(s);
  if (w.auction.month === s.month) {
    alerts.push('桃溪镇开拍');
    report(s, '桃溪镇拍卖会开场，本月共有三件拍品。');
  }
  if (w.threat) {
    const { from, target } = w.threat;
    report(s, `${HOUSES[from].name}准备攻打${REGIONS[target].element}灵矿，月底交锋。`);
    if (isMember(s) && w.mines[target].owner === 'cloud' && w.threat.power > defense(s, target)) {
      alerts.push(REGIONS[target].element + '灵矿告急');
    }
  }
  return alerts.filter(Boolean).join(' · ');
}

function validAuction(s) {
  const a = s.world.auction;
  const expected = auctionFor(s);
  const price = n => Number.isInteger(n) && n > 0 && n <= 9999;
  if (!a || a.month !== expected.month || !Array.isArray(a.lots) || a.lots.length !== 3 ||
      !a.lots.every((id, i) => id === expected.lots[i]) || !Number.isInteger(a.index) || a.index < 0 || a.index > 3 ||
      typeof a.sold !== 'boolean' || !Number.isSafeInteger(a.price) || a.price < 0 ||
      (s.month !== a.month && (a.index || a.price || a.sold))) return false;
  if (a.price) {
    const lot = lotDetails(s);
    if (!lot || !price(lot.base) || !price(lot.step) || !has(FRIENDS, a.leader) || a.price <= lot.base || a.price > lot.base * 2 ||
        (a.price - lot.base) % lot.step !== 0) return false;
  } else if (a.leader !== null || a.quote !== undefined) return false;
  if (a.consignment === null) return true;
  if (a.sold || !has(CONSIGN, a.consignment?.id)) return false;
  const { id, reserve, base = originalReserves[id] } = a.consignment;
  const commission = commissionFor(s);
  return price(base) && [base, Math.round(base * 1.4)].includes(reserve) &&
    Number.isInteger(commission) && commission >= 0 && commission <= 100;
}

export function validWorld(s) {
  const w = s.world;
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const unique = (list, valid) => Array.isArray(list) && new Set(list).size === list.length && list.every(valid);
  if (!w || !count(w.seed) || w.seed >= 4294967296 || !count(w.pos) || !count(w.jade) || !count(w.supplies) ||
      typeof w.social !== 'boolean' || (w.sworn !== null && (!has(FRIENDS, w.sworn) || s.favor[w.sworn] <= 0)) ||
      !PEOPLE_LINKS.every(k => Number.isInteger(w.links?.[k]) && Math.abs(w.links[k]) <= 3) ||
      !['tide', 'ember'].every(id => count(w.peace?.[id]) && w.peace[id] <= s.month + 2) ||
      !unique(w.branches, id => id === 'tide' || id === 'ember') ||
      ![w.history, w.news].every(list => Array.isArray(list) && list.length <= 12 && list.every(line => typeof line === 'string')) ||
      !REGION_IDS.every(id => {
        const mine = w.mines?.[id];
        return has(HOUSES, mine?.owner) && !w.branches.includes(mine.owner) && count(mine.fort) && mine.fort <= 2;
      }) || !validAuction(s)) return false;
  const t = w.threat;
  if (t !== null && (!t || !has(REGIONS, t.target) || !['tide', 'ember'].includes(t.from) ||
      w.branches.includes(t.from) || t.from === w.mines[t.target].owner || ![1, 2, 3].includes(t.power) ||
      (w.peace[t.from] >= s.month && w.mines[t.target].owner === 'cloud'))) return false;
  const cells = landscape(s);
  if (!PEOPLE.every(id => {
    const npc = w.people?.[id];
    if (!count(npc?.stones) || !unique(npc.manuals, key => has(LOTS, key) && LOTS[key].book)) return false;
    return has(PLACES, npc.post) ? npc.post !== 'field' :
      count(npc.post) && !!cells[npc.post] && !['portal', 'home'].includes(cells[npc.post].kind);
  })) return false;
  if (w.auction.leader) {
    const bidder = w.people[w.auction.leader];
    if (bidder.stones < w.auction.price || bidder.manuals.includes(w.auction.lots[w.auction.index])) return false;
  }
  const cell = cells[w.pos];
  if (!cell || !unique(w.seen, n => count(n) && !!cells[n]) || !w.seen.includes(w.pos) ||
      !unique(w.tapped, n => w.seen.includes(n) && ['wild', 'herbs', 'cache', 'spring'].includes(cells[n].kind)) ||
      !unique(w.cleared, n => w.seen.includes(n) && cells[n].kind === 'ruin')) return false;
  if (cell.kind === 'home') return ['bridge', 'sect', 'town', 'cave'].includes(s.place);
  return s.place === (cell.kind === 'portal' ? cell.region : 'field');
}

// 战前已扣过军资和行动，读档只复核地点、归属和已锁定的对手。
export function validWorldFight(s) {
  const cell = currentCell(s);
  const { kind, id } = s.fight;
  const w = s.world;
  if (kind === 'delve') return cell.kind === 'ruin' && id === cell.region && !w.cleared.includes(w.pos);
  if (!isMember(s)) return false;
  if (kind === 'siege' || kind === 'lord') return cell.kind === 'gate' && id === cell.house && !w.branches.includes(id) &&
    w.peace[id] < s.month && s.merit >= 100 && holding(s).length >= 2;
  if (cell.kind !== 'mine' || cell.region !== id) return false;
  if (kind === 'raid') return w.mines[id].owner !== 'cloud' && w.peace[w.mines[id].owner] < s.month;
  return kind === 'defend' && w.mines[id].owner === 'cloud' && w.threat?.target === id;
}
