import { seasonIndex } from './season-schedule.mjs?v=1.0.0';
import { snowCrystal } from './snow-art.js?v=1.0.0';

const DAY = 86400000;
const BEIJING_OFFSET = 8 * 60 * 60 * 1000;

function makeSnow() {
  return Array.from({ length: 28 }, (_, index) => {
    const track = document.createElement('span');
    const flake = document.createElement('i');
    const crystal = index % 4 === 0;
    const duration = (crystal ? 17 : 23) + index * 11 % 13;
    // 雪晶沿两侧飘，中央只散落细雪，让牌面和读数之间留得住空白。
    const edge = 4 + index * 7 % 17;
    const x = crystal ? (index % 8 ? 100 - edge : edge) : (index * 37 + 11) % 97;
    track.className = 'mahjong-snow-track';
    track.style.setProperty('--snow-x', `${x}%`);
    track.style.setProperty('--snow-time', `${duration}s`);
    track.style.setProperty('--snow-delay', `${-duration * ((index * 13 + 7) % 29) / 29}s`);
    track.style.setProperty('--snow-rest', `${8 + index * 19 % 84}%`);
    flake.className = crystal ? 'mahjong-snow-crystal' : 'mahjong-snow-dust';
    flake.style.setProperty('--snow-size', `${crystal ? 14 + index * 3 % 9 : 2 + index % 3}px`);
    flake.style.setProperty('--snow-drift', `${(x < 50 ? 1 : -1) * (12 + index % 17)}px`);
    flake.style.setProperty('--snow-turn', `${x < 50 ? 92 : -116}deg`);
    if (crystal) flake.append(snowCrystal(index / 4));
    track.append(flake);
    return track;
  });
}

export function bindMahjongSnow(dialog, gardenScene) {
  const layer = dialog.querySelector('.mahjong-snow');
  let timer;

  function sync() {
    clearTimeout(timer);
    if (!dialog.open || document.hidden) {
      layer.hidden = true;
      return;
    }

    // 后院已经用服务器时间校准，调试切季也沿用小院当前的季节。
    const now = Date.now();
    const winter = dialog.dataset.appearance === 'winter-lamp'
      || (gardenScene ? gardenScene.dataset.season === 'winter' : seasonIndex(now) === 0);
    if (winter && !layer.childElementCount) layer.append(...makeSnow());
    layer.hidden = !winter;
    if (!gardenScene) timer = setTimeout(sync, DAY - (now + BEIJING_OFFSET) % DAY + 50);
  }

  const observer = new MutationObserver(sync);
  observer.observe(dialog, { attributes: true, attributeFilter: ['open', 'data-appearance'] });
  if (gardenScene) observer.observe(gardenScene, { attributes: true, attributeFilter: ['data-season'] });
  document.addEventListener('visibilitychange', sync);
}
