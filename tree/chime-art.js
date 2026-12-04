// 原版与新插画共用样式键，已经挂好的风铃会按原先选择显示。
const STYLES = {
  bell: { name: '玻璃铃', paper: 'jade', tie: [80, 184] },
  tube: { name: '竹管', paper: 'honey', tie: [81, 205] },
  shell: { name: '贝壳', paper: 'rose', tie: [81, 193] },
  star: { name: '星星', paper: 'blue', tie: [83, 184] },
  ceramic: { name: '陶罐', paper: 'blue', tie: [82, 205] },
  crystal: { name: '水晶', paper: 'lilac', tie: [80, 205] },
  ginkgo: { name: '银杏叶', paper: 'olive', tie: [81, 166] },
  gourd: { name: '葫芦', paper: 'honey', tie: [81, 205] },
  lantern: { name: '灯笼', paper: 'rose', tie: [81, 198] },
  feather: { name: '羽毛', paper: 'jade', tie: [73, 205] },
  pinwheel: { name: '风车', paper: 'jade', tie: [80, 192] },
  lily: { name: '铃兰', paper: 'olive', tie: [97, 189] },
  fish: { name: '小鱼', paper: 'rose', tie: [72, 186] },
  moon: { name: '月亮', paper: 'blue', tie: [76, 205] },
  classic: { name: '原版' },
  orb: { name: '玻璃球', paper: 'lilac', tie: [85, 205] },
  drop: { name: '水滴', paper: 'jade', tie: [80, 205] },
  fan: { name: '折扇', paper: 'rose', tie: [81, 145] },
};

// 保持挂位轮转的顺序，兼容没有保存过样式的风铃。
const SHAPES = Object.keys(STYLES);
const TAGS = ['slip', 'round', 'card'];
const PAPER = {
  jade: { a: '#cfe9df', b: '#7fb2a3', ink: '#33544a' },
  olive: { a: '#dbe8cf', b: '#94b183', ink: '#3f5340' },
  blue: { a: '#d3e5f2', b: '#87aac4', ink: '#33505f' },
  rose: { a: '#f4dbe1', b: '#cf9fae', ink: '#5e4048' },
  lilac: { a: '#e2daf1', b: '#a795c5', ink: '#463a5c' },
  honey: { a: '#f1e2bd', b: '#c6a968', ink: '#5e4c26' },
};
const CLASSIC_PAPERS = Object.values(PAPER);
const SPRITE_WIDTH = 160;

export const CHIME_STYLES = ['classic', ...SHAPES.filter(key => key !== 'classic')]
  .map(key => ({ key, name: STYLES[key].name }));
export const isChimeShape = value => typeof value === 'string' && Object.hasOwn(STYLES, value);

function hash(text, seed = 0) {
  let value = 2166136261 ^ seed;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

export function chimeImage(shape, preview = false) {
  const image = document.createElement('img');
  image.alt = '';
  image.decoding = 'async';
  image.src = shape === 'classic' ? './wind-chime.webp' : `./chimes/${shape}.webp`;
  image.width = shape === 'classic' ? 184 : SPRITE_WIDTH;
  image.height = shape === 'classic' ? 276 : 224;
  if (preview) image.loading = 'lazy';
  return image;
}

export function chimeArt(id, slot, seed, preferred) {
  const key = String(id ?? '');
  const index = Number.isInteger(slot) ? slot : hash(key);
  const turn = hash(String(seed ?? ''), 0x2f1d) % SHAPES.length;
  const shape = isChimeShape(preferred) ? preferred : SHAPES[(index + turn) % SHAPES.length];
  const colors = shape === 'classic'
    ? CLASSIC_PAPERS[hash(key, 0x9e37) % CLASSIC_PAPERS.length]
    : PAPER[STYLES[shape].paper];
  const tag = TAGS[hash(key, 0x51ed) % TAGS.length];
  // 吊坠在透明画布上的下端，用来对齐写字的纸签。
  const tie = STYLES[shape].tie;
  const attachment = tie && { offset: (tie[0] / SPRITE_WIDTH - .5) * 100, aspect: `${SPRITE_WIDTH} / ${tie[1]}` };
  return { shape, tag, colors, attachment };
}
