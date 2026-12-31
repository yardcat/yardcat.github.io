const PAIR_ART = { kiss: 'kiss', guardCall: 'call', fireworks: 'fireworks' };
const ORIGINAL_ART = {
  dance: './shasha-frames/dance.webp?v=3',
  sing: './shasha-frames/sing.webp?v=3',
  walk: './shasha-frames/walk.webp?v=3',
  swing: './shasha-frames/swing.webp?v=1',
  pet: './shasha-frames/pet.webp?v=1',
  reach: './shasha-frames/reach.webp?v=1',
  snack: './shasha-frames/snack.webp?v=1',
  mirror: './shasha-frames/mirror.webp?v=1',
  idle: '../feed/assets/shasha-idle.webp',
  eating: '../feed/assets/shasha-eating.webp',
  happy: '../feed/assets/shasha-happy.webp',
};

export function visitorImage(id) {
  return id === 'liu-suifeng' ? './visitors/liu-suifeng-guard.webp?v=2' : `./visitors/${id}.webp`;
}

export function shashaOutfit(id) {
  return id === 'shasha-hanfu' ? id : '';
}

export function shashaImage(action, outfit = '') {
  const current = shashaOutfit(outfit);
  // 告别、呼唤与元旦观景各自按需加载对应装扮的双人图。
  const id = PAIR_ART[action];
  if (id) {
    return new URL(`./visitors/guard-${id}${current ? '-hanfu' : ''}.webp?v=1`, import.meta.url).href;
  }
  const path = current
    ? `./shasha-outfits/${current.slice('shasha-'.length)}/${action}.webp?v=1`
    : ORIGINAL_ART[action];
  return new URL(path, import.meta.url).href;
}
