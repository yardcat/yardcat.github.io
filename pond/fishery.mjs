// 下标是存档里的鱼种编号。新增鱼种只往末尾追加，锦鲤不进入渔获。
export const waters = ['柳溪河湾', '听潮海湾'];
export const journalLimit = 24;
export const validId = value => typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
export const methods = ['姜葱清蒸', '酱香红烧', '炭火盐烤'];
export const species = [
  // 名称、钓点、竿级、单价、相对权重、拿手做法、背色、体形
  ['白条', 0, 1, 12, 35, 2, '#609698', 12],
  ['鲫鱼', 0, 1, 18, 28, 1, '#888459', 20],
  ['黄颡鱼', 0, 1, 25, 17, 1, '#ce9428', 15],
  ['鳜鱼', 0, 2, 42, 18, 0, '#75954f', 19],
  ['翘嘴鲌', 0, 2, 54, 12, 2, '#728baa', 13],
  ['河鲈', 0, 3, 76, 12, 0, '#699248', 17],
  ['虹鳟', 0, 3, 98, 8, 2, '#bf7080', 15],
  ['松江鲈', 0, 4, 188, 7, 1, '#895d42', 16],
  ['沙丁鱼', 1, 1, 10, 40, 2, '#347995', 12],
  ['竹荚鱼', 1, 1, 17, 25, 2, '#509683', 14],
  ['黄花鱼', 1, 1, 32, 15, 0, '#d99928', 17],
  ['鲳鱼', 1, 2, 44, 18, 1, '#799599', 25],
  ['真鲷', 1, 2, 60, 10, 0, '#ce6553', 21],
  ['石斑鱼', 1, 3, 82, 12, 0, '#a86339', 18],
  ['金枪鱼', 1, 3, 116, 7, 2, '#355887', 17],
  ['旗鱼', 1, 4, 218, 5, 1, '#294c73', 13],
].map(([name, spot, level, price, weight, style, color, height], id) =>
  ({ id, name, spot, level, price, weight, style, color, height }));

export const gear = [
  { name: '鱼竿', tiers: ['青竹竿', '紫檀竿', '逐浪竿', '龙吟竿'], costs: [45, 180, 420] },
  { name: '鱼线', tiers: ['棉线', '蚕丝线', '冰丝线', '流光线'], costs: [35, 125, 320] },
  { name: '灶台', tiers: ['柴火灶', '青砖灶', '白瓷灶', '御膳灶'], costs: [50, 160, 380] },
];

const guests = [
  ['摇橹阿公', 0, 1, '跑了一天船，想吃口浓油赤酱的河鲜。'],
  ['卖花姑娘', 1, 0, '清蒸海鱼，留住海风的鲜味。'],
  ['橘猫掌柜', 0, 2, '喵，河鱼烤得焦香些！'],
  ['远航船长', 1, 1, '来条红烧海鱼，我多添碗饭。'],
  ['采茶婆婆', 0, 0, '清蒸河鲜，配我的新茶正好。'],
  ['赶海少年', 1, 2, '最想念沙滩上烤海鱼的香味。'],
];
export function guest(s) {
  const [name, spot, style, line] = guests[s.served % guests.length];
  return { name, spot, style, line };
}

const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
export function fisheryState(raw) {
  const caught = species.map(f => count(raw?.caught?.[f.id]));
  return {
    coins: count(raw?.coins),
    served: count(raw?.served),
    levels: gear.map((g, i) => Math.min(count(raw?.levels?.[i]) || 1, g.tiers.length)),
    caught,
    recipes: species.map(f => raw?.recipes?.[f.id] === true),
    stock: species.map(f => Math.min(caught[f.id], count(raw?.stock?.[f.id]))),
    // 旧渔记保留动作和结果，去掉旧版署名。
    journal: Array.isArray(raw?.journal) ? raw.journal.slice(0, journalLimit).map(({ player, ...entry }) => entry) : [],
  };
}

export const fame = s => Math.min(5, Math.floor(s.served / 5));
export function dishPrice(s, fish, style) {
  const order = guest(s);
  const bonus = 130 + (s.levels[2] - 1) * 20 + fame(s) * 10
    + (order.spot === fish.spot ? 30 : 0) + (order.style === style ? 40 : 0)
    + (fish.style === style ? 20 : 0);
  const debut = !s.recipes[fish.id] && fish.style === style;
  return Math.round(fish.price * bonus / 100) + (debut ? 25 : 0);
}

export const basketValue = s => species.reduce((sum, f) => sum + f.price * s.stock[f.id], 0);

function draw(s, spot) {
  const pool = species.filter(f => f.spot === spot && f.level <= s.levels[0]);
  // 竿级越高，已解锁的高阶鱼也越容易出现。
  const odds = f => f.weight * (1 + (s.levels[0] - 1) * (f.level - 1) / 3);
  let ticket = Math.random() * pool.reduce((sum, f) => sum + odds(f), 0);
  return pool.find(f => (ticket -= odds(f)) < 0) || pool[0];
}

// 只信任提交的动作。渔获、收入、装备等级和时间均从本次实际结算提取。
export function applyFishery(s, { op, spot, id, style, client, ticket }) {
  const event = { op, at: Date.now() };
  if (validId(client)) event.client = client;
  const coins = s.coins;
  if (op === 'catch') {
    if (spot !== 0 && spot !== 1) return false;
    const f = draw(s, spot);
    const amount = Math.random() < (s.levels[1] - 1) * .1 ? 2 : 1;
    s.stock[f.id] += amount;
    s.caught[f.id] += amount;
    Object.assign(event, { id: f.id, amount, first: s.caught[f.id] === amount });
    if (validId(ticket)) event.ticket = ticket;
  } else if (op === 'sellAll') {
    const value = basketValue(s);
    if (!value) return false;
    s.coins += value;
    s.stock.fill(0);
  } else if (op === 'upgrade') {
    if (!Number.isInteger(id) || !gear[id]) return false;
    const cost = gear[id].costs[s.levels[id] - 1];
    if (!cost || cost > s.coins) return false;
    s.coins -= cost;
    s.levels[id]++;
    Object.assign(event, { id, level: s.levels[id] });
  } else if (op === 'sell' || op === 'cook') {
    if (!Number.isInteger(id) || !s.stock[id]) return false;
    if (op === 'cook') {
      if (!Number.isInteger(style) || !methods[style]) return false;
      s.coins += dishPrice(s, species[id], style);
      event.style = style;
      if (species[id].style === style) {
        event.debut = !s.recipes[id];
        s.recipes[id] = true;
      }
      s.served++;
    } else s.coins += species[id].price;
    s.stock[id]--;
    event.id = id;
  } else if (op !== 'wave') return false;
  if (s.coins !== coins) event.coins = s.coins - coins;
  s.journal.unshift(event);
  s.journal.length = Math.min(s.journal.length, journalLimit);
  return true;
}

export function describe(event, client) {
  const { op, id, style, amount, level, coins } = event;
  const who = !event.client ? '' : event.client === client ? '我' : '同伴';
  if (op === 'catch') return who+'在'+waters[species[id].spot]+'钓到了'+species[id].name+' × '+amount;
  if (op === 'upgrade') return who+'把咱们的'+gear[id].name+'升级成了'+gear[id].tiers[level-1];
  if (op === 'wave') return who+'挥了挥手 ♡';
  const what = op === 'cook' ? '端出了'+methods[style]+species[id].name :
    op === 'sell' ? '卖了一条'+species[id].name : '卖掉了鱼篓里的鱼';
  return who+what+'，赚了 '+coins+' 渔钱';
}
