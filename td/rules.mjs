export const W = 9;
export const H = 13;
export const CELLS = W * H;
export const stops = [1, 34, 73, 114];
export const trees = [3, 14, 27, 39, 53, 58, 63, 78, 84, 98, 100, 112];
export const col = c => c % W;
export const row = c => Math.floor(c / W);
export const address = c => String.fromCharCode(65 + col(c)) + (row(c) + 1);
export const distance = (a, b) => Math.hypot(col(a) - col(b), row(a) - row(b));
export const quality = ['普通', '精良', '史诗', '传说', '神话'];
export const colors = ['#fff4cc', '#7edfff', '#e4a6ff', '#ffb553', '#ff846f'];

// 索引与教具、塔身、神话图集顺序一致。射程按地格计算，画面上的纵深压缩不改变判定。
export const towers = [
  ['粉笔', '直线穿透', '白色算式穿过同一直线上的敌人。', 2.75, 13, .68, '#92efff'],
  ['下课铃', '群体减速', '铃声使周围敌人减速 35%，持续 1.5 秒。', 2.45, 11, 1.05, '#6fefee'],
  ['红笔', '连续批改', '连续命中同一人，每次增加 22% 伤害，最多六层。', 3, 10, .47, '#ff6855'],
  ['练习册', '连锁弹射', '作业在最多三个目标间传递。', 2.65, 13, .84, '#ffda75'],
  ['点名册', '标记增伤', '点名使目标在 3 秒内多承受 40% 伤害。', 3.15, 16, .8, '#ee9cff'],
  ['毕业纪念册', '闪光破盾', '消除目标护盾，闪光同时波及附近的人。', 2.9, 19, .9, '#fff0a7'],
  ['拖堂结界', '退回重走', '范围减速。首次走出结界时退回三格，首领退两格。', 2.8, 26, .82, '#8bf6ff'],
  ['朱批生死簿', '锁定强敌', '锁定最嘴硬的敌人，连击每层增伤 25%，最多八层。', 3.25, 20, .42, '#ff6556'],
  ['全班传阅', '六重弹射', '向六人传阅，清除护盾，无盾时追加半次伤害。', 3, 29, .72, '#ffe684'],
  ['忧郁的柳随风', '漫长的等待', '雨区减速 45%，首次离开时回退至多六格。每 18 秒全场发呆。', 3.2, 46, .79, '#82c6ff'],
  ['开心的柳随风', '今天我请客', '附近两格攻速提升 30%，每波多一朵花。每 15 秒全场加速五秒。', 3.25, 42, .62, '#ffbdd3'],
  ['狂暴的柳随风', '全员禁言', '按键连弹。敌人发动五次技能触发爆发，每 12 秒全场禁言四秒。', 3.25, 39, .46, '#ff9858'],
  ['生气的柳随风', '你再说一遍', '优先锁定最硬的成年人。每六秒破盾打断，每十二秒按最大嘴硬值批改。', 3.65, 34, .38, '#ff5446'],
  ['认真的柳随风', '这道题我讲过', '范围增伤 25%，再次经过重放上一次的伤害，最多两次。每波可调座一次。', 3.2, 36, .51, '#9affdc'],
].map(([name, role, detail, range, power, cooldown, color]) => ({ name, role, detail, range, power, cooldown, color }));

export const lines = ['奶茶不冰了，饭也凉了。', '沙沙，今天吃火锅！', '我就想接她下个班，有这么难吗？', '刚刚，是谁在说话？', '这里多摆一张课桌，还能再绕七格。'];
export const recipes = [[0, 1, 6], [2, 4, 7], [3, 5, 8], [6, 5, 9], [8, 0, 10], [8, 2, 11], [7, 1, 12], [6, 3, 13]];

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

export const busy = (game, c) => stops.includes(c) || trees.includes(c) || game.desks.includes(c)
  || game.towers.some(t => t.cell === c) || game.picks.includes(c);

// 分段走最短路。同一段不绕圈，但不同段允许重走，给折返阵和认真柳随风创造价值。
const adjacent = Array.from({ length: CELLS }, (_, c) => [c + 1, c + W, c - 1, c - W]
  .filter(k => k >= 0 && k < CELLS && Math.abs(col(k) - col(c)) <= 1));
export function route(game, extra = -1) {
  const blocked = new Set([...trees, ...game.desks, ...game.picks, ...game.towers.map(t => t.cell), extra]);
  const path = [stops[0]];
  const milestones = [];
  for (let leg = 1; leg < stops.length; leg++) {
    const start = stops[leg - 1];
    const end = stops[leg];
    const seen = new Int16Array(CELLS).fill(-1);
    const queue = [start];
    seen[start] = start;
    for (let i = 0; i < queue.length && seen[end] === -1; i++) {
      for (const next of adjacent[queue[i]]) {
        if (seen[next] !== -1 || blocked.has(next) || (stops.includes(next) && next !== end)) continue;
        seen[next] = queue[i];
        queue.push(next);
      }
    }
    if (seen[end] === -1) return null;
    const part = [];
    for (let c = end; c !== start; c = seen[c]) part.push(c);
    path.push(...part.reverse());
    milestones.push(path.length - 1);
  }
  return { path, milestones };
}

export function newGame() {
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
  return {
    id, wave: 0, minutes: 15, flowers: 2, dry: 0, phase: 'plan', towers: [], desks: [], picks: [], cards: [],
    stats: { stopped: 0, notes: 0, bags: 0, distance: 0, peak: 0, danced: 0, cooks: 0, shaken: 0, fastBoss: false },
    exchanged: false, fight: null,
  };
}

export function togglePlot(game, cell) {
  if (game.phase !== 'plan' || cell < 0 || cell >= CELLS) return;
  const i = game.picks.indexOf(cell);
  if (i !== -1) game.picks.splice(i, 1);
  else if (busy(game, cell)) return '这个位置不能摆。';
  else if (game.picks.length === 5) return '已有五个位置，点编号可撤回。';
  else if (!route(game, cell)) return '这会堵死道路，给同学们留个出口。';
  else game.picks.push(cell);
}

export function suggest(game) {
  if (game.phase !== 'plan') return;
  while (game.picks.length < 5) {
    const { path } = route(game);
    const choices = [];
    for (let cell = 0; cell < CELLS; cell++) {
      if (busy(game, cell)) continue;
      const preview = route(game, cell);
      if (!preview) continue;
      const coverage = preview.path.filter(p => distance(cell, p) <= 2.75).length;
      const crowded = game.picks.filter(p => distance(p, cell) < 2).length;
      choices.push({ cell, value: coverage - 5 * crowded + Math.min(4, preview.path.length - path.length) });
    }
    if (!choices.length) return '请先收起几张旧课桌。';
    choices.sort((a, b) => b.value - a.value);
    game.picks.push(choices[0].cell);
  }
}

function card(epic) {
  const p = Math.random();
  return { type: Math.floor(Math.random() * 6), rank: epic || p < .04 ? 2 : p < .3 ? 1 : 0 };
}

export function reveal(game) {
  if (game.phase !== 'plan' || game.picks.length !== 5) return;
  const guaranteed = game.dry >= 3 ? Math.floor(Math.random() * 5) : -1;
  game.cards = game.picks.map((_, i) => card(i === guaranteed));
  game.epic = game.cards.some(t => t.rank === 2);
  game.phase = 'draw';
}

export function redraw(game, lock) {
  if (game.phase !== 'draw' || game.flowers < 2 || !game.cards[lock]) return;
  game.flowers -= 2;
  game.cards = game.cards.map((t, i) => i === lock ? t : card(false));
  game.epic ||= game.cards.some(t => t.rank === 2);
}

export function retain(game, index) {
  if (game.phase !== 'draw' || !game.cards[index]) return;
  const tower = { ...game.cards[index], cell: game.picks[index] };
  game.towers.push(tower);
  game.desks.push(...game.picks.filter(c => c !== tower.cell));
  game.dry = game.epic ? 0 : game.dry + 1;
  game.picks = [];
  game.cards = [];
  game.phase = 'ready';
  return tower;
}

export function options(list) {
  const result = [];
  for (const [a, b, type] of recipes) {
    if (type >= 9 && list.some(t => t.type === type)) continue;
    for (const first of list.filter(t => t.type === a)) {
      for (const second of list) {
        const fits = type < 9 ? second.type === b : second.rank === 2 && (second.type === b || second.type === 4);
        if (fits) result.push({ first, second, type });
      }
    }
  }
  return result;
}

export function merge(game, option, cell) {
  const { first, second, type } = option;
  if (!['plan', 'ready'].includes(game.phase) || ![first.cell, second.cell].includes(cell)) return;
  if (!options(game.towers).some(o => o.first === first && o.second === second && o.type === type)) return;
  game.towers = game.towers.filter(t => t !== first && t !== second);
  const tower = { cell, type, rank: type < 9 ? 3 : 4 };
  game.desks.push(cell === first.cell ? second.cell : first.cell);
  game.towers.push(tower);
  return tower;
}

export function summary(game) {
  return {
    id: game.id, cleared: game.phase === 'won' ? 12 : game.wave, minutes: game.minutes,
    stopped: game.stats.stopped, heroes: game.towers.filter(t => t.type >= 9).length,
  };
}
