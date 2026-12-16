export const W = 9;
export const H = 13;
export const CELLS = W * H;
export const stops = [1, 34, 73, 114];
export const trees = [3, 14, 27, 39, 53, 58, 63, 78, 84, 98, 100, 112];

// 首页、布阵和十二波迎战共用同一条路。途经点按路程计数，供插队和首领增援使用。
const path = Object.freeze([
  1, 10, 19, 20, 21, 22, 23, 24, 25, 34,
  43, 52, 51, 50, 49, 48, 47, 46, 55, 64, 73,
  74, 75, 76, 85, 86, 87, 96, 105, 114,
]);
const milestones = Object.freeze(stops.slice(1).map(cell => path.indexOf(cell)));

export function route() {
  return { path, milestones };
}

export const col = c => c % W;
export const row = c => Math.floor(c / W);
export const address = c => String.fromCharCode(65 + col(c)) + (row(c) + 1);
export const distance = (a, b) => Math.hypot(col(a) - col(b), row(a) - row(b));
export const quality = ['普通', '稀有', '传说'];
export const colors = ['#e0f2ff', '#e4adff', '#ffd367'];
export const BENCH_SIZE = 6;

// 两张立绘图集各六人。序号也用于存档，新增角色从末尾追加。
export const towers = [
  ['李白', '月下飞诗', 2.95, 15, .68, '#48dff6',
    ['月光穿透一线来客。', '月光加宽，穿透一线来客。', '宽月光穿透一线，每三击迸发满月，命中整个射程。']],
  ['苏轼', '大江东去', 2.45, 11, 1.05, '#479fff',
    ['水波席卷射程，减速 35% 持续 1.5 秒。', '水波减速 35% 持续 2 秒，每四击定身 0.5 秒。', '水波减速 35% 持续 2.5 秒，每三击定身 0.8 秒。']],
  ['花木兰', '飞花连舞', 3, 11, .47, '#ff6d9a',
    ['连击同一目标，每层增伤 22%，最多六层。', '连击每层增伤 32%，最多六层。', '连击每层增伤 42%，最多六层，满层时花瓣波及近邻。']],
  ['孙悟空', '如意金光', 2.65, 13, .84, '#ffc63a',
    ['金光在三名来客之间弹射。', '金光弹射至多五人，击碎护盾。', '金光弹射至多七人并破盾，对无盾目标额外增伤 50%。']],
  ['武则天', '凤诏天下', 3.15, 16, .8, '#ff7850',
    ['凤印标记一人，三秒内受到的伤害增加 40%。', '同时标记两人，三秒内受到的伤害增加 40%。', '同时标记三人，三秒内受到的伤害增加 40%。']],
  ['关羽', '青龙偃月', 2.9, 18, .9, '#42e4a8',
    ['青龙扫过目标周围 1.25 格，击碎护盾。', '青龙破盾范围扩大至 1.65 格。', '青龙破盾范围扩大至 2.05 格，并禁言一秒。']],
  ['哪吒', '风火莲华', 2.7, 14, .56, '#ff7136',
    ['每四击绽开火莲，席卷目标周围 1.4 格。', '每三击绽开火莲，席卷周围 1.7 格。', '每两击绽开火莲，席卷周围两格。']],
  ['紫霞仙子', '霞光织梦', 3.1, 14, .73, '#c88bff',
    ['星尘命中两人，每四击定身 0.6 秒。', '星尘命中三人，每三击定身 0.7 秒。', '星尘命中四人，每两击定身 0.8 秒。']],
  ['诸葛亮', '借东风', 3, 17, .85, '#36d4c5',
    ['每五击将领头的来客吹退一格。', '每四击吹退两人各 1.5 格。', '每三击吹退三人各两格。']],
  ['嫦娥', '广寒清辉', 3.2, 14, .76, '#9ce9ff',
    ['月华命中两人，对减速或定身者增伤 30%。', '月华命中三人，对减速或定身者增伤 50%。', '月华命中四人，对减速或定身者增伤 80%。']],
  ['李清照', '暗香盈袖', 2.95, 13, .64, '#ffad38',
    ['桂花命中两人，每五击破盾并禁言一秒。', '桂花命中两人，每四击破盾并禁言 1.5 秒。', '桂花命中三人，每三击破盾并禁言两秒。']],
  ['赵云', '龙吟九霄', 3.2, 16, .6, '#699eff',
    ['优先追击嘴硬值最高者，每四击造成双倍伤害。', '追击最强目标，每三击造成双倍伤害。', '追击最强目标，每两击造成双倍伤害并破盾。']],
].map(([name, role, range, power, cooldown, color, details]) => ({ name, role, range, power, cooldown, color, details }));

// 每人同时属于两个阵营。战斗数值和说明共用阈值，四人效果替换两人效果。
export const bonds = [
  ['reach', '文墨', [0, 1, 8, 10], [.35, .7], n => '全队射程增加 ' + n + ' 格'],
  ['strength', '战阵', [2, 4, 5, 11], [12, 24], n => '全队伤害提升 ' + n + '%'],
  ['speed', '仙缘', [3, 6, 7, 9], [10, 20], n => '全队攻速提升 ' + n + '%'],
  ['frost', '月华', [0, 7, 9, 10], [6, 4], n => '每人每 ' + n + ' 击定身主目标 0.45 秒'],
  ['flare', '烈阳', [2, 3, 4, 6], [5, 3], n => '每人每 ' + n + ' 击对主目标周围 1.25 格追加 40% 伤害'],
  ['harvest', '山河', [1, 5, 8, 11], [1, 2], n => '过波多得 ' + n + ' 朵小红花'],
].map(([key, name, members, values, describe]) => ({ key, name, members, values, describe }));

export function formation(team) {
  const deployed = new Set(team.map(t => t.type));
  return bonds.map(b => {
    const count = b.members.filter(type => deployed.has(type)).length;
    const level = Math.floor(count / 2);
    return { ...b, count, level, value: b.values[level - 1] ?? 0 };
  });
}

export function bonuses(team) {
  return Object.fromEntries(formation(team).map(b => [b.key, b.value]));
}

export function statsFor(t, buffs) {
  const def = towers[t.type];
  return {
    range: Math.round((def.range + t.rank * .35 + buffs.reach) * 100) / 100,
    power: def.power * [1, 2.45, 5.6][t.rank] * (1 + buffs.strength / 100),
    cooldown: def.cooldown / (1 + buffs.speed / 100),
  };
}

export const enemies = [
  ['熊孩子', '连续走三格直路就加速，遇弯恢复。', '我没有啊！', 1.82, 1],
  ['玩梗小鬼', '首次受控分出两个纸分身，同种塔的第四击减伤。', '急了急了。', 1.55, 1.05],
  ['老登', '免疫普通减速，每逢拐弯要点评一秒。', '我跟校长很熟。', 1.28, 2.25],
  ['讹人大妈', '首击坐地三秒，把期间伤害转为护盾。', '我的玉镯啊！', 1.3, 1.53],
  ['德育老登', '每个拐角加一层盾，走十二格点停一座塔。', '我强调三点。', 1.28, 1.96],
  ['食堂抖勺大妈', '每四秒抖掉一击的八成伤害，每八秒治疗两名同伴。', '多给你点汤。', 1.36, 1.58],
  ['公交占座大爷', '每八秒扔包，三秒后跳到包旁。打掉包可阻止。', '这里有人了！', 1.49, 1.49],
  ['广场舞大妈', '两格内队友加速 35%，每八秒起舞免疫减速。', '姐妹们，来！', 1.36, 1.5],
  ['大嗓门老登', '吸气两秒后让两座塔停工，半血时喊得更勤。', '喂！听得到吗？', 1.5, 1.63],
  ['家长群（500）', '途经点召唤小鬼，六成血量呼叫援军，四分之一血量冲刺回血。', '我简单说两句。', .94, 14],
].map(([name, detail, line, speed, factor]) => ({ name, detail, line, speed, factor }));

// 波次用出场顺序编排。孩子与家长在同波内按先后配对。
export const waves = [
  ['他还是个孩子', '0000000', 33, 1.55],
  ['不是哥们', '0010010100', 52, 1.36],
  ['我跟校长很熟', '00201020102', 75, 1.38],
  ['叫你家长来', '0103203013200', 99, 1.32],
  ['我强调三个问题', '00142041204140', 130, 1.3],
  ['今天食堂有红烧肉', '005012504150235', 162, 1.24],
  ['这里有人了', '0106206106345616', 203, 1.19],
  ['全民健身', '070010170071275710', 247, 1.12],
  ['喂！听得到吗！', '0104184084210845308', 290, 1.08],
  ['夕阳红旅游团', '013276575632671465786', 338, 1.05],
  ['今天谁也别想下班', '0106543780126375801427658', 386, 1],
  ['我简单说两句', '010346781259', 449, 1.3],
].map(([title, order, hp, gap]) => ({ title, order: [...order].map(Number), hp, gap }));

export const busy = (game, c) => path.includes(c) || trees.includes(c) || game.desks.includes(c)
  || game.towers.some(t => t.cell === c) || game.picks.includes(c);

export function newGame() {
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
  return {
    id, bench: [], wave: 0, minutes: 15, flowers: 2, dry: 0, phase: 'plan', towers: [], desks: [], picks: [], cards: [],
    stats: { stopped: 0, notes: 0, bags: 0, distance: 0, fullCoverage: false, danced: 0, cooks: 0, shaken: 0, fastBoss: false },
    fight: null,
  };
}

export function togglePlot(game, cell) {
  if (game.phase !== 'plan' || cell < 0 || cell >= CELLS) return;
  const i = game.picks.indexOf(cell);
  if (i !== -1) game.picks.splice(i, 1);
  else if (busy(game, cell)) return '这个位置不能摆。';
  else if (game.picks.length === 5) return '已有五个位置，点编号可撤回。';
  else game.picks.push(cell);
}

export function suggest(game) {
  if (game.phase !== 'plan') return;
  while (game.picks.length < 5) {
    const choices = [];
    for (let cell = 0; cell < CELLS; cell++) {
      if (busy(game, cell)) continue;
      const coverage = path.filter(p => distance(cell, p) <= 2.75).length;
      const crowded = game.picks.filter(p => distance(p, cell) < 2).length;
      choices.push({ cell, value: coverage - 5 * crowded });
    }
    if (!choices.length) return '请先收起几张旧课桌。';
    choices.sort((a, b) => b.value - a.value);
    game.picks.push(choices[0].cell);
  }
}

function card(rare, type = Math.floor(Math.random() * towers.length)) {
  return { type, rank: rare || Math.random() < .1 ? 1 : 0 };
}

export function reveal(game) {
  if (game.phase !== 'plan' || game.picks.length !== 5) return;
  const guaranteed = game.dry >= 3 ? Math.floor(Math.random() * 5) : -1;
  // 每波为已有阵容留一次追同名的机会，其余位置仍能抽到所有人。
  const pool = [...new Set(roster(game).filter(t => t.rank < 2).map(t => t.type))];
  const repeat = pool[Math.floor(Math.random() * pool.length)];
  const slot = Math.floor(Math.random() * 5);
  game.cards = game.picks.map((_, i) => card(i === guaranteed, i === slot ? repeat : undefined));
  game.rare = game.cards.some(t => t.rank === 1);
  game.phase = 'draw';
}

export function redraw(game, lock) {
  if (game.phase !== 'draw' || game.flowers < 2 || !game.cards[lock]) return;
  game.flowers -= 2;
  game.cards = game.cards.map((t, i) => i === lock ? t : card(false));
  game.rare ||= game.cards.some(t => t.rank === 1);
}

export function retain(game, index) {
  if (game.phase !== 'draw' || !game.cards[index]) return;
  const [tower] = game.cards.splice(index, 1);
  tower.cell = game.picks[index];
  game.towers.push(tower);
  game.desks.push(...game.picks.filter(c => c !== tower.cell));
  game.dry = game.rare ? 0 : game.dry + 1;
  game.picks = [];
  game.phase = 'reserve';
  return tower;
}

export function reserve(game, index, replace) {
  if (game.phase !== 'reserve') return;
  if (index !== null) {
    const card = game.cards[index];
    if (!card) return;
    if (game.bench.length < BENCH_SIZE) game.bench.push(card);
    else {
      const spot = game.bench.indexOf(replace);
      if (spot < 0) return;
      game.bench[spot] = card;
    }
  }
  game.cards = [];
  game.phase = 'ready';
  return true;
}

export const roster = game => [...game.towers, ...game.bench];
export const capacity = game => game.wave + Number(!['plan', 'draw'].includes(game.phase));
const planning = game => ['plan', 'ready'].includes(game.phase);

export function withdraw(game, tower) {
  if (!planning(game) || game.bench.length >= BENCH_SIZE || !game.towers.includes(tower)) return;
  game.towers.splice(game.towers.indexOf(tower), 1);
  delete tower.cell;
  game.bench.push(tower);
  return true;
}

// 调位只在布阵期间进行。备战区满员时仍能直接换人，不会丢牌。
export function place(game, card, cell) {
  if (!planning(game) || !roster(game).includes(card)) return '请在布阵时调位。';
  if (!Number.isInteger(cell) || cell < 0 || cell >= CELLS || path.includes(cell)
    || trees.includes(cell) || game.picks.includes(cell)) return '请选择空地、课桌或场上人物。';
  const target = game.towers.find(t => t.cell === cell);
  const spot = game.bench.indexOf(card);
  if (spot >= 0) {
    if (target) {
      delete target.cell;
      game.bench[spot] = target;
      game.towers[game.towers.indexOf(target)] = card;
    } else {
      if (game.towers.length >= capacity(game)) return '上阵已满，点场上人物可以直接互换。';
      game.bench.splice(spot, 1);
      game.towers.push(card);
    }
  } else if (target) target.cell = card.cell;
  game.desks = game.desks.filter(c => c !== cell);
  card.cell = cell;
}

export function options(game, incoming = null) {
  const groups = new Map();
  const cards = roster(game);
  if (incoming && game.phase === 'reserve' && game.cards.includes(incoming)) cards.push(incoming);
  for (const t of cards) {
    if (t.rank >= 2) continue;
    const key = t.type + '/' + t.rank;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  return [...groups.values()].filter(group => group.length >= 3);
}

export function merge(game, members, keep) {
  if (members.length !== 3 || new Set(members).size !== 3 || !members.includes(keep)) return;
  // 满仓时只允许带一张待暂存牌参加合成，结果留在已有的位置。
  const incoming = game.phase === 'reserve' && members.find(t => game.cards.includes(t));
  if (!planning(game) && (!incoming || incoming === keep)) return;
  if (!options(game, incoming).some(group => members.every(t => group.includes(t)))) return;
  const consume = t => members.includes(t) && t !== keep;
  game.towers = game.towers.filter(t => !consume(t));
  game.bench = game.bench.filter(t => !consume(t));
  keep.rank++;
  if (incoming) reserve(game, null);
  return keep;
}

export function summary(game) {
  return {
    id: game.id, cleared: game.phase === 'won' ? 12 : game.wave, minutes: game.minutes,
    stopped: game.stats.stopped, heroes: game.towers.filter(t => t.rank === 2).length,
  };
}
