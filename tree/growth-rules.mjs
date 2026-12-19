// 前端用同一份门槛显示进度，实际结算只由宝箱服务执行。
export const PET_IDS = ['dog', 'cat', 'panda', 'capybara', 'otter'];
export const LEVEL_XP = [0, 40, 110, 210, 360, 560, 820, 1150, 1560, 2060];
export const BOND_MARKS = [0, 20, 50, 100, 200, 500];
export const XP = { care: 3, wish: 10, prepare: 5, build: 15, ride: 15, visit: 3 };
export const BOND_GAIN = 5;
export const levelOf = xp => LEVEL_XP.filter(n => xp >= n).length;
export const bondStage = points => BOND_MARKS.filter(n => points >= n).length - 1;
export const gardenDay = now => new Date(now + 8 * 3600000).toISOString().slice(0, 10);

export const MATERIALS = {
  wood: '木材', gold: '金叶子', crystal: '雪花结晶', fruit: '树果', flower: '鲜花', bookmark: '银杏书签',
};

export const RECIPES = {
  path: { name: '石子小路', level: 1, cost: { pebble: 5 }, use: '沿着石子找一找藏在草里的星光' },
  chime: { name: '海洋风铃', level: 1, cost: { shell: 3, glass: 2 }, use: '听贝壳和海玻璃轻轻碰响' },
  toy: { name: '旺财的玩具', level: 1, cost: { bone: 3 }, use: '选个落点，让旺财把骨头叼回来' },
  bookmark: { name: '银杏书签', level: 1, cost: { gold: 10 }, use: '收藏一枚，或把它送给柳随风', repeat: true },
  ice: { name: '冰晶摆件', level: 1, cost: { crystal: 5 }, use: '留住一场冬雪，四季都能赏雪' },
  plot: { name: '小花圃', level: 2, cost: { wood: 2 }, use: '种花、浇水、采花，每天可种一茬' },
  nest: { name: '枝头鸟窝', level: 3, cost: { wood: 4 }, use: '听小鸟唱歌，送来一枚树果' },
  den: { name: '水獭的小窝', level: 3, cost: { pebble: 3, wood: 3 }, use: '给水獭一个家，亲密后可捞回紫水晶' },
  dock: { name: '河边栈桥', level: 4, cost: { wood: 10, glass: 3 }, use: '坐到桥边，和沙沙一起打水漂' },
  bench: { name: '河边长椅', level: 5, cost: { pebble: 8, wood: 5 }, use: '和沙沙一起坐下看晚霞' },
  lamp: { name: '水晶庭院灯', level: 6, cost: { amethyst: 3, 'old-coin': 2 }, use: '夜里自动点亮灯串，轻触试灯' },
  grill: { name: '露天厨房', level: 7, cost: { wood: 6, pebble: 4 }, use: '围炉烤果子，招待伙伴们' },
  burrow: { name: '林间小屋', level: 8, cost: { wood: 8, fruit: 4 }, use: '让兔子和松鼠住进院子' },
  sky: { name: '云上阶梯', level: 9, cost: { gold: 8, glass: 2 }, use: '登上天空之城，寻找星星' },
  house: { name: '银杏树屋', level: 10, cost: { wood: 12, gold: 6 }, use: '爬上树梢，在屋里读信、留影、摘星' },
};
export const isBuilt = (g, id) => id === 'swing' ? !!g.swing.built : !!g.built[id];
export const visible = (g, id) => isBuilt(g, id) && !g.hidden.includes(id);
export const stock = (g, wallet, id) => (Object.hasOwn(MATERIALS, id) ? g.materials : wallet.items)[id] ?? 0;
export const CARE = {
  wood: ['拾枯枝', { wood: 3 }], water: ['浇水', { fruit: 1 }], compost: ['拾叶施肥', { gold: 3 }],
  pests: ['捉小虫', { wood: 1 }], shake: ['摇一摇', { fruit: 2, gold: 3 }], wrap: ['给树干围围巾', { crystal: 1 }],
};
export const SEASONS = ['winter', 'spring', 'summer', 'autumn'];
// 季节、奖励、完成次数都由服务端从这里取，客户端只提交活动编号。
export const EXPLORATIONS = [
  { iceDraw: ['冰上画画', { crystal: 1 }], snow: ['扫雪寻宝', { crystal: 2, pebble: 1 }],
    skate: ['水獭滑冰', { crystal: 1 }], curling: ['冰壶挑战', { crystal: 2 }], snowman: ['装扮雪人', { crystal: 1 }] },
  { willow: ['接住柳絮', { wood: 2 }], frog: ['蝌蚪成长记', { gold: 2 }],
    wreath: ['编花环', { flower: 2 }], bottle: ['找漂流瓶', { glass: 1 }] },
  { boat: ['放一艘纸船', { gold: 2 }], firefly: ['萤火小灯', { glass: 1 }],
    shrimp: ['捞河虾', { shell: 1 }], splash: ['水獭戏水', { pebble: 1 }] },
  { leaves: ['三种秋叶', { gold: 4 }], drift: ['放流落叶', { gold: 2 }], nuts: ['松鼠藏的坚果', { fruit: 3 }] },
];
export const PET_GIFTS = { dog: 'bone', cat: 'shell', panda: 'fruit', capybara: 'fruit', otter: 'pebble' };
export const HELP = {
  dog: ['带路挖宝', { pebble: 1, bone: 1 }], cat: ['叼回旧铜钱', { 'old-coin': 1 }],
  panda: ['照看花圃', { flower: 1 }], capybara: ['邀请柳随风', {}], otter: ['河底寻宝', { glass: 1 }],
};
export const GUESTS = ['wukong', 'daiyu', 'guanyu', 'liu-suifeng', 'gojo', 'naruto'];
export const SOCIAL = { chat: ['聊聊天', {}], meal: ['请吃树果', { fruit: 1 }], gift: ['送一束花', { flower: 1 }] };
export const CHAPTERS = {
  wukong: [['分享树果', { fruit: 1 }], ['一起栽下蟠桃种子', { wood: 2 }]],
  daiyu: [['赠一枝花', { flower: 1 }], ['拾叶题诗', { gold: 2 }]],
  guanyu: [['树下请茶', {}], ['赠旧铜钱', { 'old-coin': 1 }]],
  'liu-suifeng': [['送亲手做的书签', { bookmark: 1 }], ['树下等候', {}], ['并肩散步', {}],
    ['一起放烟花', { gold: 2 }], ['围炉吃火锅', { fruit: 2 }], ['一起荡秋千', {}, 'swing'], ['合搭木屋', { wood: 5 }]],
};
export const SOUVENIRS = { wukong: '蟠桃幼苗', daiyu: '落叶诗笺', guanyu: '庭院守护摆件', 'liu-suifeng': '两个人的小木屋' };
export const ALBUM_LIMITS = { capsule: 24, photo: 36, anniversary: 24 };
export const TEXT_LIMITS = { capsule: 100, photo: 24, anniversary: 20 };

// 共享回忆没有删除入口，只限制当月新增量，不会因为往年的照片而永久写满。
export function entriesThisMonth(g, type) {
  const month = g.daily.day.slice(0, 7);
  return g.album.filter(e => e.type === type && gardenDay(e.at).startsWith(month)).length;
}

// 合影只保存当下能看见的物件，之后收起设施、换季或换装都不改旧照片。
export function photoScene(g, outfits) {
  const props = ['swing', ...Object.keys(RECIPES)].filter(id => id !== 'bookmark' && visible(g, id));
  for (const id of Object.keys(SOUVENIRS)) {
    if (g.friends[id].chapter === CHAPTERS[id].length) props.push(id);
  }
  for (const id of ['snowman', 'wreath', 'firefly', 'leaves']) {
    if (g.daily.activities.includes('explore:' + id)) props.push(id);
  }
  if (g.daily.activities.includes('tree:wrap')) props.push('wrap');
  return { props, outfits: { ...outfits }, season: g.daily.season, level: levelOf(g.xp),
    plot: { stage: g.plot.stage, color: g.plot.color } };
}

export function validDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const time = Date.parse(day + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === day;
}

