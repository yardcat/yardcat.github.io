const ORIGINAL_ART = {
  dance: './shasha-frames/dance.webp?v=2',
  sing: './shasha-frames/sing.webp?v=2',
  walk: './shasha-frames/walk.webp?v=2',
  pet: './shasha-frames/pet.webp?v=1',
  mirror: './shasha-frames/mirror.webp?v=1',
  idle: '../feed/assets/shasha-idle.webp',
  eating: '../feed/assets/shasha-eating.webp',
  happy: '../feed/assets/shasha-happy.webp',
  kiss: './visitors/liu-suifeng-kiss.webp',
};

export function shashaOutfit(id) {
  return id === 'shasha-suit' || id === 'shasha-hanfu' ? id : '';
}

export function shashaImage(action, outfit = '') {
  const current = shashaOutfit(outfit);
  const path = current
    ? `./shasha-outfits/${current.slice('shasha-'.length)}/${action}.webp?v=1`
    : ORIGINAL_ART[action];
  return new URL(path, import.meta.url).href;
}
