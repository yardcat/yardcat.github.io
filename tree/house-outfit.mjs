// 房内只存款式和色号，旧存档留空时继续跟随院里的穿搭。
export const ROOM_PARTS = {
  hair: { name: '发型', styles: { long: '长发', buns: '双丸子', bob: '齐肩发' }, tint: 'hairColor' },
  pin: { name: '发饰', styles: { none: '不戴', bloom: '玉兰', bow: '绸结', leaf: '银杏簪' }, tint: 'pinColor' },
  top: { name: '上衣', styles: { coat: '翻领衫', robe: '交领衫', sailor: '水手衫' }, tint: 'topColor' },
  skirt: { name: '下装', styles: { pleats: '百褶裙', petals: '花瓣裙', shorts: '短裤' }, tint: 'skirtColor' },
  shoes: { name: '鞋子', styles: { strap: '搭扣鞋', boots: '短靴', silk: '绣花鞋' }, tint: 'shoeColor' },
};

export const HAIR_COLORS = {
  ink: ['墨黑', '#39303b'], tea: ['栗棕', '#804934'], honey: ['蜜糖', '#c4834b'],
  plum: ['紫檀', '#7d435c'], mist: ['青灰', '#62788c'], snow: ['月白', '#d7cfd0'],
};
export const CLOTH_COLORS = {
  jade: ['竹青', '#339784'], blue: ['湖蓝', '#5285b8'], lilac: ['藤紫', '#9974ae'],
  rose: ['海棠', '#db6576'], gold: ['杏黄', '#d5974c'], milk: ['奶白', '#f8e6c7'],
  pine: ['松绿', '#205554'], cocoa: ['可可', '#694036'], night: ['藏蓝', '#35415f'],
};

export function roomDefault(outfit) {
  const hanfu = outfit === 'shasha-hanfu';
  return {
    hair: 'long', hairColor: 'ink', pin: hanfu ? 'bloom' : 'leaf', pinColor: hanfu ? 'milk' : 'gold',
    top: hanfu ? 'robe' : 'coat', topColor: hanfu ? 'milk' : 'gold',
    skirt: hanfu ? 'petals' : 'pleats', skirtColor: hanfu ? 'rose' : 'cocoa',
    shoes: hanfu ? 'silk' : 'strap', shoeColor: hanfu ? 'rose' : 'cocoa',
  };
}

export function readRoomOutfit(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const result = {};
  const valid = (key, choices) => typeof value[key] === 'string' && Object.hasOwn(choices, value[key]);
  for (const [key, { styles, tint }] of Object.entries(ROOM_PARTS)) {
    if (!valid(key, styles)) return null;
    result[key] = value[key];
    if (!tint) continue;
    if (!valid(tint, key === 'hair' ? HAIR_COLORS : CLOTH_COLORS)) return null;
    result[tint] = value[tint];
  }
  return result;
}
