// 房内只存款式和色号，旧存档留空时继续跟随院里的穿搭。
export const ROOM_PARTS = {
  hair: { name: '发型', styles: { long: '长发', buns: '双丸子', bob: '齐肩发', twintail: '星纱双马尾' } },
  pin: { name: '发饰', styles: { none: '不戴', bloom: '玉兰', bow: '绸结', leaf: '银杏簪', star: '魔法星冠', crescent: '月光额饰', lotus: '青莲发簪', fox: '绯狐耳饰' }, tint: 'pinColor' },
  top: { name: '上衣', styles: { coat: '翻领衫', robe: '交领衫', sailor: '水手衫', magic: '樱花魔法衣', moon: '月光战服', lotus: '青莲剑装', fox: '绯狐灵衣', archer: '星弦猎装' }, tint: 'topColor' },
  skirt: { name: '下装', styles: { pleats: '百褶裙', petals: '花瓣裙', shorts: '短裤', magic: '樱花短裙', moon: '月光战裙', lotus: '青莲长摆', fox: '绯狐裙甲', archer: '星弦战裙' }, tint: 'skirtColor' },
  shoes: { name: '鞋子', styles: { strap: '搭扣鞋', boots: '短靴', silk: '绣花鞋', magic: '星光短靴', moon: '月轮长靴', lotus: '莲纹履', fox: '狐火靴', archer: '弦月战靴' }, tint: 'shoeColor' },
};

export const ROOM_PRESETS = {
  sakura: { name: '樱花魔法少女', outfit: { hair: 'twintail', hairColor: 'ink', pin: 'star', pinColor: 'rose', top: 'magic', topColor: 'rose', skirt: 'magic', skirtColor: 'milk', shoes: 'magic', shoeColor: 'rose' } },
  moon: { name: '月光水手战士', outfit: { hair: 'long', hairColor: 'ink', pin: 'crescent', pinColor: 'gold', top: 'moon', topColor: 'milk', skirt: 'moon', skirtColor: 'blue', shoes: 'moon', shoeColor: 'blue' } },
  lotus: { name: '青莲剑姬', outfit: { hair: 'long', hairColor: 'ink', pin: 'lotus', pinColor: 'jade', top: 'lotus', topColor: 'jade', skirt: 'lotus', skirtColor: 'milk', shoes: 'lotus', shoeColor: 'jade' } },
  fox: { name: '绯狐灵姬', outfit: { hair: 'buns', hairColor: 'ink', pin: 'fox', pinColor: 'rose', top: 'fox', topColor: 'rose', skirt: 'fox', skirtColor: 'rose', shoes: 'fox', shoeColor: 'rose' } },
  archer: { name: '星弦射手', outfit: { hair: 'twintail', hairColor: 'ink', pin: 'leaf', pinColor: 'gold', top: 'archer', topColor: 'night', skirt: 'archer', skirtColor: 'night', shoes: 'archer', shoeColor: 'night' } },
};
export const CLOTH_COLORS = {
  jade: ['竹青', '#339784'], blue: ['湖蓝', '#5285b8'], lilac: ['藤紫', '#9974ae'],
  rose: ['海棠', '#db6576'], gold: ['杏黄', '#d5974c'], milk: ['奶白', '#f8e6c7'],
  pine: ['松绿', '#205554'], cocoa: ['可可', '#694036'], night: ['藏蓝', '#35415f'],
};

export function roomDefault(outfit) {
  const hanfu = outfit === 'shasha-hanfu';
  return {
    hair: 'long', hairColor: 'ink', pin: 'none', pinColor: hanfu ? 'milk' : 'gold',
    top: hanfu ? 'robe' : 'coat', topColor: hanfu ? 'milk' : 'gold',
    skirt: hanfu ? 'petals' : 'pleats', skirtColor: hanfu ? 'rose' : 'cocoa',
    shoes: hanfu ? 'silk' : 'strap', shoeColor: hanfu ? 'rose' : 'cocoa',
  };
}

export function readRoomOutfit(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  // 保留衣柜存档的字段，读取旧穿搭时将发色统一为黑色。
  const result = { hairColor: 'ink' };
  const valid = (key, choices) => typeof value[key] === 'string' && Object.hasOwn(choices, value[key]);
  for (const [key, { styles, tint }] of Object.entries(ROOM_PARTS)) {
    if (!valid(key, styles)) return null;
    result[key] = value[key];
    if (!tint) continue;
    if (!valid(tint, CLOTH_COLORS)) return null;
    result[tint] = value[tint];
  }
  return result;
}
