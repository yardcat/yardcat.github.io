// 捕鱼达人前后端共用规则：渔网等级、鱼种倍率、捕获判定与存档清洗。
// 后端通过 server/_shared/tree-fish-state.js 静态导入本文件，修改后需重启 garden 服务。

export const NET_PRICE = 1;
export const NET_PACKS = [10, 50, 100, 300, 1000];
export const MAX_BUY_ONCE = 10000;
export const MAX_NETS = 999999;

export const NET_TIERS = [
  {
    id: 'gauze', level: 1, name: '轻纱小网', cost: 1, radius: 66, maxTargets: 4, rtp: 0.94,
    color: '#e6f8ff', rim: '#7ad7f0', glow: 'rgba(130, 224, 255, .45)',
    desc: '轻巧敏捷，适合群捞小鱼',
  },
  {
    id: 'bamboo', level: 2, name: '青麻中网', cost: 2, radius: 80, maxTargets: 5, rtp: 0.95,
    color: '#d4ffe8', rim: '#52d69f', glow: 'rgba(82, 214, 159, .48)',
    desc: '翠色编网，中小鱼群通吃',
  },
  {
    id: 'brocade', level: 3, name: '锦丝大网', cost: 5, radius: 96, maxTargets: 6, rtp: 0.96,
    color: '#ffe5dc', rim: '#ff8266', glow: 'rgba(255, 130, 102, .52)',
    desc: '韧性出众，专捕中型珍鱼',
  },
  {
    id: 'golden', level: 4, name: '黄金巨网', cost: 10, radius: 114, maxTargets: 7, rtp: 0.97,
    color: '#fff3c4', rim: '#f8be3a', glow: 'rgba(248, 190, 58, .58)',
    desc: '广域鎏金，直取大海龟与锦鲤',
  },
  {
    id: 'dragon', level: 5, name: '龙王神网', cost: 20, radius: 136, maxTargets: 8, rtp: 0.98,
    color: '#fff9d6', rim: '#ffd954', glow: 'rgba(255, 217, 84, .68)',
    desc: '碧波龙辉，决战金鲨与龙宫金龙',
  },
];

export const NET_TIER_BY_ID = new Map(NET_TIERS.map(tier => [tier.id, tier]));

export const RARITY_LABEL = {
  common: '常见',
  fine: '精良',
  rare: '稀有',
  legend: '传说',
};

export const FISH_SPECIES = [
  {
    id: 'sardine', name: '银闪小鲦', mult: 2, rarity: 'common',
    length: 48, hitR: 20, speed: 102, weight: 28, school: 5, boss: false,
    desc: '结群穿梭的银蓝色小鱼，一网常常能兜住好几条。',
  },
  {
    id: 'clown', name: '珊瑚小丑鱼', mult: 3, rarity: 'common',
    length: 54, hitR: 22, speed: 88, weight: 24, school: 3, boss: false,
    desc: '鲜橙配雪白条纹，最爱在阳光斑驳的浅水里嬉戏。',
  },
  {
    id: 'butterfly', name: '柠檬蝴蝶鱼', mult: 4, rarity: 'common',
    length: 58, hitR: 24, speed: 82, weight: 20, school: 2, boss: false,
    desc: '亮黄色的扁圆身姿像一只海底蝴蝶。',
  },
  {
    id: 'puffer', name: '圆滚河豚', mult: 5, rarity: 'common',
    length: 60, hitR: 26, speed: 66, weight: 16, school: 1, boss: false,
    desc: '慢吞吞的圆球小胖鱼，受惊时会把尖刺全鼓起来。',
  },
  {
    id: 'angel', name: '翡翠神仙鱼', mult: 6, rarity: 'fine',
    length: 70, hitR: 28, speed: 74, weight: 15, school: 2, boss: false,
    desc: '拖着碧蓝长飘带鳍膜，游动起来轻盈优雅。',
  },
  {
    id: 'lantern', name: '荧光灯笼鱼', mult: 8, rarity: 'fine',
    length: 76, hitR: 29, speed: 66, weight: 12, school: 1, boss: false,
    desc: '额前吊着一盏会摇晃的暖金小灯笼，在深水里格外醒目。',
  },
  {
    id: 'jelly', name: '幻彩水母', mult: 10, rarity: 'fine',
    length: 72, hitR: 30, speed: 48, weight: 10, school: 2, boss: false,
    desc: '半透明粉紫伞盖随波轻舒，带着长长的荧光触须。',
  },
  {
    id: 'manta', name: '碧波魔鬼鱼', mult: 15, rarity: 'rare',
    length: 112, hitR: 40, speed: 64, weight: 7, school: 1, boss: false,
    desc: '展开宽大的青蓝双翼，在水中如同滑翔的飞鸟。',
  },
  {
    id: 'turtle', name: '聚宝大海龟', mult: 20, rarity: 'rare',
    length: 106, hitR: 40, speed: 48, weight: 6, school: 1, boss: false,
    desc: '背负翠金花纹龟甲，步调从容，捕获回报丰厚。',
  },
  {
    id: 'koi', name: '招财金锦鲤', mult: 30, rarity: 'rare',
    length: 118, hitR: 38, speed: 70, weight: 4.5, school: 1, boss: false,
    desc: '绯红与鎏金交织的锦鲤，游过之处洒满碎金星光。',
  },
  {
    id: 'shark', name: '霸王金鲨', mult: 50, rarity: 'legend',
    length: 172, hitR: 48, speed: 80, weight: 2.2, school: 1, boss: true,
    desc: '披着金纹的海域霸主，出没迅猛，一网擒获可赢巨额沙币。',
  },
  {
    id: 'dragon', name: '龙宫金龙', mult: 100, rarity: 'legend',
    length: 208, hitR: 52, speed: 68, weight: 1.1, school: 1, boss: true,
    desc: '传说中的百倍黄金海龙，祥辉环身，可遇不可求。',
  },
];

export const FISH_BY_ID = new Map(FISH_SPECIES.map(fish => [fish.id, fish]));

function safeCount(value, limit = MAX_NETS) {
  return Number.isSafeInteger(value) && value >= 0 && value <= limit ? value : 0;
}

export function readTreeFish(saved) {
  const src = saved && typeof saved === 'object' ? saved : {};
  const caught = {};
  for (const fish of FISH_SPECIES) {
    const qty = safeCount(src.caught?.[fish.id], 2147483647);
    if (qty > 0) caught[fish.id] = qty;
  }
  return {
    nets: safeCount(src.nets, MAX_NETS),
    tier: NET_TIER_BY_ID.has(src.tier) ? src.tier : NET_TIERS[0].id,
    shots: safeCount(src.shots, 2147483647),
    caughtTotal: safeCount(src.caughtTotal, 2147483647),
    earnedCoins: safeCount(src.earnedCoins, 2147483647),
    spentNets: safeCount(src.spentNets, 2147483647),
    bestWin: safeCount(src.bestWin, 2147483647),
    caught,
  };
}

// 同一张网覆盖多条鱼时，将网的捕获预算平分到命中的鱼上，
// 既保留一网打尽的连击乐趣，也杜绝多目标刷币漏洞。
export function rollTreeFishCast(tier, targetIds, random = Math.random) {
  if (!tier || !Array.isArray(targetIds) || !targetIds.length) {
    return { hits: [], totalReward: 0 };
  }
  const count = Math.min(targetIds.length, tier.maxTargets);
  const share = 1 / count;
  const hits = [];
  let totalReward = 0;
  for (let i = 0; i < count; i += 1) {
    const fish = FISH_BY_ID.get(targetIds[i]);
    if (!fish) continue;
    const chance = Math.min(0.92, (tier.rtp * share) / fish.mult);
    if (random() < chance) {
      const reward = tier.cost * fish.mult;
      hits.push({ index: i, id: fish.id, reward });
      totalReward += reward;
    }
  }
  return { hits, totalReward };
}
