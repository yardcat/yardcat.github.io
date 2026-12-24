// 机柜、宝箱和服务端共用款式编号，避免同一个玩偶在不同页面显示不同的售价。
export const PLAY_COST = 5;
export const PRIZES = {
  cat: '围巾橘猫', rabbit: '长耳兔', panda: '熊猫宝宝', capybara: '橘子水豚',
  bear: '红围巾熊', corgi: '小柯基', dog: '垂耳小狗', dino: '薄荷恐龙',
  elephant: '香芋小象', duck: '小黄鸭', octopus: '桃桃章鱼', penguin: '蓝企鹅', seal: '小海豹',
};
export const TIERS = {
  normal: { name: '普通', fabric: '柔软短绒', price: 20, stars: 3, weight: 80 },
  rare: { name: '稀有', fabric: '极光缎绒', price: 50, stars: 4, weight: 17 },
  legendary: { name: '传说', fabric: '星金丝绒', price: 100, stars: 5, weight: 3 },
};

export const dollId = toy => `doll-${toy.tier}-${toy.id}`;
export const DOLL_ITEMS = Object.entries(TIERS).flatMap(([tier, spec]) =>
  Object.entries(PRIZES).map(([kind, name]) => {
    const id = dollId({ tier, id: kind });
    return {
      id, tier, kind, name: `${spec.name} · ${name}`, caption: spec.fabric,
      stars: spec.stars, price: spec.price, image: `/tree/doll-icons/${id}.webp?v=1`,
    };
  }));
export const DOLL_BY_ID = new Map(DOLL_ITEMS.map(item => [item.id, item]));

export function rollTier(random) {
  let roll = random() * 100;
  for (const [tier, { weight }] of Object.entries(TIERS)) {
    if ((roll -= weight) < 0) return tier;
  }
  return 'normal';
}
