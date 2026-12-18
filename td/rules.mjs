// 每格等于相邻两个阵位的间距。上排靠院墙，下排沿河，两个门口留给来客进出。
export const W = 16;
export const H = 2;
export const CELLS = W * H;
export const pads = Object.freeze(Array.from({ length: W - 4 }, (_, i) => i + 2));
const path = Object.freeze(Array.from({ length: W }, (_, i) => W + i));
export const markers = Object.freeze([5, 10]);
const milestones = Object.freeze([...markers, W - 1]);
export const stops = [path[0], ...milestones.map(i => path[i])];

export function route() {
  return { path, milestones };
}

export const col = c => c % W;
export const row = c => Math.floor(c / W);
export const distance = (a, b) => Math.hypot(col(a) - col(b), row(a) - row(b));
export const starNames = ['一星', '二星', '三星'];
export const stars = ['★', '★★', '★★★'];
export const colors = ['#ffffff', '#91e5ff', '#4479ff', '#d19aff', '#ffcf46'];
export const BENCH_SIZE = 6;
export const SHOP_SIZE = 3;

// 稀有度与费用对应，局内合成等级单独存为 rank。新人物只追加，保留已收集的编号。
// 名称、技能、费用、射程、威力、出手间隔、技能色、各星效果、出场台词、攻击台词。
export const towers = [
  ['李白', '月下飞诗', 1, 2.8, 12, .72, '#48dff6',
    ['月光穿透一线来客。', '月光加宽，穿透一线来客。', '宽月光穿透一线，每三击迸发满月，命中整个射程。'],
    ['今夜月色正好。', '借月光，送你下班。'], ['举杯，点名！', '一剑一行诗！', '月光照到你了！']],
  ['苏轼', '大江东去', 2, 2.4, 12, 1.08, '#479fff',
    ['水波席卷射程，减速 35% 持续 1.5 秒。', '水波减速 35% 持续 2 秒，每四击定身 0.5 秒。', '水波减速 35% 持续 2.5 秒，每三击定身 0.8 秒。'],
    ['下班吃东坡肉！', '我带了蓑衣。'], ['大江东去！', '这浪，醒瞌睡！', '慢些走，听雨。']],
  ['花木兰', '飞花连舞', 1, 2.55, 9, .49, '#ff6d9a',
    ['连击同一目标，每层增伤 22%，最多六层。', '连击每层增伤 32%，最多六层。', '连击每层增伤 42%，最多六层，满层时花瓣波及近邻。'],
    ['替你值这班！', '校门交给我。'], ['看招，飞花！', '又是你！', '一步也别溜！']],
  ['孙悟空', '如意金光', 5, 3.05, 23, .78, '#ffc63a',
    ['金光在三名来客之间弹射。', '金光弹射至多五人，击碎护盾。', '金光弹射至多七人并破盾，对无盾目标额外增伤 50%。'],
    ['俺老孙来也！', '谁喊俺来救场？'], ['吃俺一棒！', '一个都别跑！', '金箍棒，长！']],
  ['武则天', '凤诏天下', 4, 3.2, 19, .8, '#ff7850',
    ['凤印标记一人，三秒内受到的伤害增加 40%。', '同时标记两人，三秒内受到的伤害增加 40%。', '同时标记三人，三秒内受到的伤害增加 40%。'],
    ['朕来批假。', '今日，准时散朝。'], ['盖印，退回！', '点到者留步！', '朕记住你了。']],
  ['关羽', '青龙偃月', 3, 2.8, 22, .9, '#42e4a8',
    ['青龙扫过目标周围 1.25 格，击碎护盾。', '青龙破盾范围扩大至 1.65 格。', '青龙破盾范围扩大至 2.05 格，并禁言一秒。'],
    ['关某守此路。', '茶尚温，速决！'], ['青龙，出鞘！', '有盾也休走！', '此路不通！']],
  ['哪吒', '风火莲华', 3, 2.65, 15, .55, '#ff7136',
    ['每四击绽开火莲，席卷目标周围 1.4 格。', '每三击绽开火莲，席卷周围 1.7 格。', '每两击绽开火莲，席卷周围两格。'],
    ['风火轮停哪儿？', '小爷放学啦！'], ['莲花，开！', '尝尝三昧火！', '比比谁更快！']],
  ['紫霞仙子', '霞光织梦', 5, 3.25, 20, .73, '#c88bff',
    ['星尘命中两人，每四击定身 0.6 秒。', '星尘命中三人，每三击定身 0.7 秒。', '星尘命中四人，每两击定身 0.8 秒。'],
    ['我踏着彩霞来啦。', '晚霞归我守。'], ['眨眼就定住！', '分你一颗星！', '星光，落！']],
  ['诸葛亮', '借东风', 4, 3.15, 23, .78, '#36d4c5',
    ['每五击将领头的来客吹退一格。', '每四击吹退两人各 1.5 格。', '每三击吹退三人各两格。'],
    ['东风已到。', '下班亦有妙计。'], ['请君退几步。', '顺风，送客！', '此路是空城。']],
  ['嫦娥', '广寒清辉', 2, 3.1, 13, .76, '#9ce9ff',
    ['月华命中两人，对减速或定身者增伤 30%。', '月华命中三人，对减速或定身者增伤 50%。', '月华命中四人，对减速或定身者增伤 80%。'],
    ['玉兔也来值日。', '月亮替我打卡。'], ['月光不放行。', '广寒宫，落霜！', '留步赏个月。']],
  ['李清照', '暗香盈袖', 1, 2.85, 9, .7, '#ffad38',
    ['桂花命中两人，每五击破盾并禁言一秒。', '桂花命中两人，每四击破盾并禁言 1.5 秒。', '桂花命中三人，每三击破盾并禁言两秒。'],
    ['桂花开了，走吧。', '借一袖桂香。'], ['知否，知否？', '满袖桂花雨！', '争渡？且慢！']],
  ['赵云', '龙吟九霄', 2, 3, 14, .62, '#699eff',
    ['优先追击嘴硬值最高者，每四击造成双倍伤害。', '追击最强目标，每三击造成双倍伤害。', '追击最强目标，每两击造成双倍伤害并破盾。'],
    ['常山赵子龙在！', '我来护送老师。'], ['领头的，留步！', '一枪破阵！', '龙吟，起！']],
  ['柳随风', '代码风暴', 4, 3.1, 19, .82, '#2deaf7',
    ['敲下回车，代码命中目标及周围 1.35 格内的来客。', '代码覆盖目标周围 1.75 格。', '代码覆盖目标周围 2.15 格，每三次回车再增伤 50%。'],
    ['奶茶买好了，沙沙！', '键盘就位！'], ['回车，一锅端！', '这段我重写！', '全选，退格！']],
  ['沙沙', '凌空飞腿', 5, 2.75, 32, .56, '#ffb622',
    ['跃向目标飞踢，暴击率 30%，暴击造成 2 倍伤害。', '暴击率 40%，暴击造成 2.5 倍伤害。', '暴击率 50%，暴击造成 3 倍伤害并击碎护盾。'],
    ['铃响了，下班！', '谁还想拖堂？'], ['看我飞腿！', '这题，送分！', '点名点到你！']],
  ['00后小姐姐', '机车突进', 2, 2.9, 15, .76, '#ff8634',
    ['骑摩托沿直线冲刺，命中车道上的所有来客。', '车道加宽，冲刺伤害提高 15%。', '车道再加宽，冲刺伤害提高 30%，每三击定身 0.5 秒。'],
    ['沙沙，上车！', '头盔给你留着。'], ['借过，赶饭点！', '拧油门，走！', '这条道我熟！']],
  ['沙沙室友', '宿舍高音', 2, 2.35, 11, .98, '#ef81ff',
    ['向四周发出音波，无视跳跃闪避。', '音波无视跳跃闪避，每四击禁言一秒。', '音波无视跳跃闪避，每三击禁言 1.5 秒。'],
    ['沙沙，夜宵走起！', '宿舍麦霸报到！'], ['高音来了！', '这句一起唱！', '全楼都听好！']],
].map(([name, role, cost, range, power, cooldown, color, details, greetings, attacks]) => ({
  name, role, cost, rarity: cost, range, power, cooldown, color, details, greetings, attacks,
}));

// 阵营影响全队，职业有各自触发方式，双人奇缘还可以叠加在前两项之上。
export const bonds = [
  ['阵营', 'reach', '文墨', [0, 1, 8, 10], [.25, .55], n => '全队射程增加 ' + n + ' 格'],
  ['阵营', 'strength', '战阵', [2, 4, 5, 11], [10, 22], n => '全队伤害提升 ' + n + '%'],
  ['阵营', 'speed', '仙缘', [3, 6, 7, 9], [10, 20], n => '全队攻速提升 ' + n + '%'],
  ['职业', 'frost', '月华', [0, 7, 9, 10], [5, 3], n => '月华成员每 ' + n + ' 击定身主目标 0.5 秒'],
  ['职业', 'flare', '烈阳', [2, 3, 4, 6], [4, 2], n => '烈阳成员每 ' + n + ' 击追加 40% 范围伤害'],
  ['职业', 'harvest', '山河', [1, 5, 8, 11], [1, 2], n => '过波多得 ' + n + ' 块钱'],
  ['奇缘', 'poetry', '诗酒', [0, 1], [50], n => '李白对减速目标增伤 ' + n + '%'],
  ['奇缘', 'decree', '双姝', [2, 4], [2], n => '花木兰持续追击凤印目标时，每击叠 ' + n + ' 层连击'],
  ['奇缘', 'wheels', '风火', [3, 6], [20], n => '两人相距不超过两格时，彼此攻速提升 ' + n + '%'],
  ['奇缘', 'oath', '同袍', [5, 11], [35], n => '二人对有盾目标及首领增伤 ' + n + '%'],
  ['奇缘', 'eclipse', '双月', [7, 9], [10], n => '开战第 7 秒起每 ' + n + ' 秒全场定身一秒，首领减半'],
  ['奇缘', 'scheme', '妙计', [8, 10], [1], n => '过波后下次刷新只需 ' + n + ' 块，优惠不累积'],
  ['羁绊', 'friends', '沙沙的朋友圈', [12, 14, 15], [15, 30], n => '朋友圈成员攻速提升 ' + n + '%', [2, 3]],
].map(([kind, key, name, members, values, describe, thresholds = values.map((_, i) => (i + 1) * 2)]) =>
  ({ kind, key, name, members, values, describe, thresholds }));

const byKey = Object.fromEntries(bonds.map(b => [b.key, b]));
export const belongs = (type, key) => byKey[key].members.includes(type);

export function formation(team) {
  const deployed = new Set(team.map(t => t.type));
  return bonds.map(b => {
    const count = b.members.filter(type => deployed.has(type)).length;
    const misplaced = b.key === 'wheels' && count === 2 &&
      !team.some(a => a.type === 3 && team.some(c => c.type === 6 && distance(a.cell, c.cell) <= 2));
    const level = misplaced ? 0 : b.thresholds.filter(n => count >= n).length;
    return { ...b, count, level, misplaced, value: b.values[level - 1] ?? 0 };
  });
}

export function bonuses(team) {
  return Object.fromEntries(formation(team).map(b => [b.key, b.value]));
}

export function statsFor(t, buffs, wave = 0, team = []) {
  const def = towers[t.type];
  const partner = buffs.wheels && belongs(t.type, 'wheels') && team.some(other =>
    other.type !== t.type && belongs(other.type, 'wheels') && distance(other.cell, t.cell) <= 2);
  const speed = buffs.speed + (partner ? buffs.wheels : 0) + (belongs(t.type, 'friends') ? buffs.friends ?? 0 : 0);
  return {
    range: Math.round((def.range + t.rank * .25 + buffs.reach) * 100) / 100,
    power: def.power * [1, 1.9, 3.6][t.rank] * (1 + buffs.strength / 100) * (1 + wave * .06),
    cooldown: def.cooldown / (1 + t.rank * .12 + speed / 100),
  };
}

export const difficulties = [
  ['初试', 1, 1, 1],
  ['进阶', 1.2, 1.03, .97],
  ['挑战', 1.45, 1.06, .94],
  ['大师', 1.75, 1.09, .91],
  ['巅峰', 2.1, 1.12, .88],
].map(([name, health, speed, gap], index) => ({ name, health, speed, gap, level: index + 1 }));

export const enemies = [
  ['熊孩子', '走满三格就加速，经过银杏路标恢复原速。', '我没有啊！', 1.82, 1,
    ['我写！我写！', '别告我妈！', '作业在狗肚子里！']],
  ['玩梗小鬼', '首次受控分出两个纸分身，同种塔的第四击减伤。', '急了急了。', 1.55, 1.05,
    ['不是，哥们？', '这段掐掉！', '刚才卡了！']],
  ['老登', '免疫普通减速，每到银杏路标停下点评一秒。', '我跟校长很熟。', 1.28, 2.25,
    ['我话还没说完！', '校长咋不接呢？', '年轻人手真快！']],
  ['讹人大妈', '首击坐地三秒，把期间伤害转为护盾。', '我的玉镯啊！', 1.3, 1.53,
    ['拍下来没？', '这回真疼！', '慢点，我还没躺！']],
  ['德育老登', '每到银杏路标加一层盾，让附近一位英雄停工三秒。', '我强调三点。', 1.28, 1.96,
    ['哪个班的？', '扣两分！', '第三点忘了！'], '停课三秒！'],
  ['食堂抖勺大妈', '每四秒抖掉一击的八成伤害，每八秒治疗两名同伴。', '多给你点汤。', 1.36, 1.58,
    ['肉给你，停手！', '鸡腿掉了！', '这勺没抖啊！'], '加餐啦！'],
  ['公交占座大爷', '每八秒扔包，三秒后跳到包旁。打掉包可阻止。', '这里有人了！', 1.49, 1.49,
    ['我让，我让！', '包里有鸡蛋！', '下一站就下！'], '包先去占个座！'],
  ['广场舞大妈', '两格内队友加速 35%，每八秒起舞免疫减速。', '姐妹们，来！', 1.36, 1.5,
    ['哎哟，跳反了！', '我关音响还不行？', '这步谁教的？'], '跟我扭起来！'],
  ['大嗓门老登', '吸气两秒后让两座塔停工，半血时喊得更勤。', '喂！听得到吗？', 1.5, 1.63,
    ['咳！破音了！', '我小声点！', '让我喘口气！'], '全校听我说！'],
  ['家长群（500）', '途经点召唤小鬼，六成血量呼叫援军，四分之一血量冲刺回血。', '我简单说两句。', .94, 14,
    ['谁把群主踢了？', '撤回！快撤回！', '已开启免打扰']],
  ['滑板小子', '蹬地冲刺一秒，速度翻倍。减速或禁言可以压住冲刺。', '借过，刹车坏了！', 1.78, 1.12,
    ['我轮子呢？', '这招叫脸刹！', '板先走了！'], '下坡不刹车！'],
  ['青蛙雨衣妹', '跳起时闪避普通攻击。音波能命中空中目标，定身和禁言可让她落地。', '水坑也要跳！', 1.53, 1.16,
    ['呱？呱！', '靴子进水啦！', '跳早了！'], '呱，起飞！'],
  ['纸飞机投手', '用纸飞机干扰四格内最远的防守者，令其停工 1.3 秒。', '接一下我的请假条！', 1.48, 1.21,
    ['请求迫降！', '那是我的试卷！', '谁折的回旋镖？'], '请假条发射！'],
  ['鼓号队长', '每五秒给两格内的其他小朋友增加 16% 护盾，最多叠两层。', '一二一，跟紧我！', 1.39, 1.52,
    ['一二……几来着？', '鼓槌飞啦！', '谁在打反拍？'], '听鼓点，列队！'],
].map(([name, detail, line, speed, factor, replies, skillLine]) => ({ name, detail, line, speed, factor, replies, skillLine }));

export const isKid = type => type < 2 || (type >= 10 && type <= 13);

// 每个十六进制位代表一人。a 至 d 依次为滑板、雨衣、纸飞机和鼓号队长。
export const waves = [
  ['他还是个孩子', '0000a0000', 35, 1.38],
  ['不是哥们', '001b00a1010b0', 57, 1.19],
  ['我跟校长很熟', '00c20a1020b102', 85, 1.16],
  ['叫你家长来', '0d1032ab0301c3200', 115, 1.08],
  ['我强调三个问题', '00c14d2041b20a4c140', 156, 1.04],
  ['今天食堂有红烧肉', '0d05b0125a041c50b235', 199, 1],
  ['这里有人了', '0106ad2061c06b345a6d16', 256, .96],
  ['全民健身', '07a00d1b017c00a71d2757b10', 321, .91],
  ['喂！听得到吗！', '01c04d1840b84a210c845d3b08', 387, .86],
  ['夕阳红旅游团', '01a32d765b7563c267a14d657b8c6', 461, .82],
  ['今天谁也别想下班', '0d10a6543c780b1263d75a801c427b65a8', 544, .77],
  ['我简单说两句', '0d10a34bc67a8d1cb259', 651, .95],
].map(([title, order, hp, gap]) => ({ title, order: [...order].map(code => parseInt(code, 16)), hp, gap }));

export const roster = game => [...game.towers, ...game.bench];
export const slotPrices = [5, 8, 12, 16, 20];
export const capacity = game => 2 + game.expansions;
export const canStartBattle = game => game.phase === 'ready' && game.towers.length > 0 && game.towers.length <= capacity(game);
export const slotPrice = game => slotPrices[game.expansions];
export const interest = coins => Math.min(4, Math.floor(coins / 10));
export function payout(game) {
  if (game.wave === waves.length - 1) return 0;
  const harvest = game.fight?.buffs.harvest ?? bonuses(game.towers).harvest;
  const savings = game.fight?.interest ?? interest(game.coins);
  return 2 + harvest + savings;
}

export function expand(game) {
  const price = slotPrice(game);
  if (game.phase !== 'ready' || price === undefined || game.coins < price) return false;
  game.coins -= price;
  game.expansions++;
  return true;
}

export const buildable = cell => pads.includes(cell);
export const refund = t => towers[t.type].cost * 3 ** t.rank - [0, 1, 3][t.rank];
export const refreshPrice = game => game.discount ? 1 : 2;
const offerPools = colors.map((_, i) => towers.flatMap((def, type) => def.cost === i + 1 ? [type] : []));
const odds = [
  [38, 30, 18, 10, 4],
  [26, 26, 23, 16, 9],
  [17, 21, 24, 22, 16],
];
const sample = pool => pool[Math.floor(Math.random() * pool.length)];

export function newGame(difficulty = 1) {
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
  const game = {
    id, difficulty, discount: false, bench: [], wave: 0, minutes: 15, coins: 6, expansions: 0, phase: 'ready', towers: [], cards: [],
    stats: { stopped: 0, notes: 0, bags: 0, distance: 0, fullCoverage: false, danced: 0, cooks: 0, shaken: 0, fastBoss: false },
    fight: null,
  };
  stock(game);
  return game;
}

// 上架和开关商店分开，关掉面板、切后台或读档都不能免费换牌。
function stock(game) {
  const owned = roster(game);
  const maxed = new Set(owned.filter(t => t.rank === 2).map(t => t.type));
  const pool = [...new Set(owned.map(t => t.type))].filter(type => !maxed.has(type));
  const featured = Math.floor(Math.random() * SHOP_SIZE);
  const weights = odds[Math.floor(game.wave / 4)];
  game.cards = Array.from({ length: SHOP_SIZE }, (_, i) => {
    // 首手保底一费。之后每手留一格追同名，五费角色也有机会在十二波内凑齐九张。
    if (i === featured) return { type: sample(pool.length ? pool : offerPools[0]), rank: 0 };
    let roll = Math.random() * 100;
    const tier = weights.findIndex(weight => (roll -= weight) < 0);
    return { type: sample(offerPools[tier]), rank: 0 };
  });
}

export function canRefresh(game) {
  // 没有任何人物时，至少保留买一张白卡的钱。
  return game.phase === 'ready' && game.coins >= refreshPrice(game) + (roster(game).length ? 0 : 1);
}

export function refresh(game) {
  if (!canRefresh(game)) return false;
  game.coins -= refreshPrice(game);
  game.discount = false;
  stock(game);
  return true;
}

// 购买到暂存、直接上阵和买入升星共用一次扣款，只有实际占用暂存格时才检查容量。
function takeOffer(game, card) {
  const slot = game.cards.indexOf(card);
  if (game.phase !== 'ready' || !card || slot < 0) return false;
  const price = towers[card.type].cost;
  if (price > game.coins) return false;
  game.coins -= price;
  game.cards[slot] = null;
  return true;
}

export function buy(game, card) {
  if (game.bench.length >= BENCH_SIZE || !takeOffer(game, card)) return false;
  game.bench.push(card);
  return true;
}

export function sell(game, t) {
  const all = roster(game);
  if (game.phase !== 'ready' || !all.includes(t) || all.length === 1) return false;
  game.bench = game.bench.filter(card => card !== t);
  game.towers = game.towers.filter(card => card !== t);
  game.coins += refund(t);
  return true;
}

export function withdraw(game, tower) {
  if (game.phase !== 'ready' || game.bench.length >= BENCH_SIZE || !game.towers.includes(tower)) return;
  game.towers.splice(game.towers.indexOf(tower), 1);
  delete tower.cell;
  game.bench.push(tower);
  return true;
}

// 新上阵的牌留在落点。只找场上的同名同星伙伴，升至二星后还能接着合三星。
export function fieldFusion(team, card) {
  const materials = [];
  let rank = card.rank;
  while (rank < 2) {
    const pair = team.filter(t => t !== card && t.type === card.type && t.rank === rank);
    if (pair.length < 2) break;
    materials.push(pair[0], pair[1]);
    rank++;
  }
  return { rank, materials };
}

function applyFusion(game, card, plan) {
  if (!plan.materials.length) return;
  game.towers = game.towers.filter(t => !plan.materials.includes(t));
  card.rank = plan.rank;
}

// 旧存档可能留有整组三张。继续布阵时才处理，保留靠后上阵的位置，不动正在迎战的阵容。
export function mergeSavedField(game) {
  if (game.phase !== 'ready') return [];
  const upgraded = [];
  for (const t of game.towers.slice().reverse()) {
    if (t.rank === 2 || !game.towers.includes(t)) continue;
    const plan = fieldFusion(game.towers, t);
    if (!plan.materials.length) continue;
    applyFusion(game, t, plan);
    upgraded.push(t);
  }
  return upgraded.filter(t => game.towers.includes(t));
}

// 预览和松手时重新计算同一份结果。布阵允许超员，人数限制只在迎战时生效。
export function placementPlan(game, card, cell) {
  if (game.phase !== 'ready' || !card) return { error: '迎战前才能调位。' };
  if (!buildable(cell)) return { error: '请放到草岸的圆台上。' };
  const shop = game.cards.includes(card);
  const moving = game.towers.includes(card);
  if (shop && game.coins < towers[card.type].cost) return { error: '金币不足。' };
  if (!shop && !moving && !game.bench.includes(card)) return { error: '人物不在队伍中。' };
  const { rank, materials } = fieldFusion(game.towers, card);
  // 拖到合成材料身上时，原人物直接参与升星，无需挤入暂存区。
  const target = game.towers.find(t => t !== card && t.cell === cell && !materials.includes(t));
  if (shop && target && game.bench.length >= BENCH_SIZE) {
    return { error: '暂存已满，无法换人，请拖到空圆台。' };
  }
  const count = game.towers.length + (moving || target ? 0 : 1) - materials.length;
  return { shop, moving, target, rank, materials, count };
}

export const placementError = (game, card, cell) => placementPlan(game, card, cell).error;

export function place(game, card, cell) {
  const plan = placementPlan(game, card, cell);
  if (plan.error) return plan.error;
  if (plan.shop && !takeOffer(game, card)) return '无法购买这张牌。';
  const { target } = plan;
  if (plan.moving) {
    if (target) target.cell = card.cell;
  } else {
    const spot = game.bench.indexOf(card);
    if (target) {
      delete target.cell;
      if (plan.shop) game.bench.push(target);
      else game.bench[spot] = target;
      game.towers[game.towers.indexOf(target)] = card;
    } else {
      if (!plan.shop) game.bench.splice(spot, 1);
      game.towers.push(card);
    }
  }
  card.cell = cell;
  applyFusion(game, card, plan);
}

export function options(game, incoming = null) {
  const groups = new Map();
  const cards = roster(game);
  if (incoming && game.cards.includes(incoming)) cards.push(incoming);
  for (const t of cards) {
    if (t.rank >= 2) continue;
    const key = t.type + '/' + t.rank;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  return [...groups.values()].filter(group => group.length >= 3);
}

export function merge(game, members, keep) {
  if (game.phase !== 'ready' || members.length !== 3 || new Set(members).size !== 3 || !members.includes(keep)) return;
  // 满仓时允许购买第三张直接升星，选好保留位置才扣款。
  const incoming = members.find(t => game.cards.includes(t));
  if (!options(game, incoming).some(group => members.every(t => group.includes(t)))) return;
  if (incoming && (incoming === keep || !takeOffer(game, incoming))) return;
  const consume = t => members.includes(t) && t !== keep;
  game.towers = game.towers.filter(t => !consume(t));
  game.bench = game.bench.filter(t => !consume(t));
  keep.rank++;
  if (game.towers.includes(keep)) applyFusion(game, keep, fieldFusion(game.towers, keep));
  return keep;
}

export function summary(game) {
  return {
    id: game.id, cleared: game.phase === 'won' ? 12 : game.wave, minutes: game.minutes,
    stopped: game.stats.stopped, heroes: game.towers.filter(t => t.rank === 2).length,
  };
}
