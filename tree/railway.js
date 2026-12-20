const TRAIN_INTERVAL = 5 * 60 * 1000;
const CROSSING_TIME = 16000;
const isPaused = () => document.hidden
  || document.documentElement.dataset.scenePaused === '1'
  || document.documentElement.dataset.sceneOffscreen === '1';

export function createRailway(track) {
  const train = track.querySelector('.railway-train');
  const reflection = track.parentElement?.querySelector('.railway-train-ref');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let passage;
  let refPassage;
  let timer;

  function sync() {
    clearTimeout(timer);
    if (isPaused()) {
      passage?.pause();
      refPassage?.pause();
      return;
    }
    passage?.cancel();
    refPassage?.cancel();
    passage = null;
    refPassage = null;

    // 对齐墙上时钟的五分钟刻度，刷新或切回标签时按当前进度接上。
    const elapsed = Date.now() % TRAIN_INTERVAL;
    const crossing = elapsed < CROSSING_TIME;
    train.hidden = !crossing;
    if (reflection) reflection.hidden = !crossing;
    if (crossing && !motion.matches) {
      const frames = [
        { transform: 'translateX(-100%)' },
        { transform: `translateX(${track.clientWidth}px)` },
      ];
      passage = train.animate(frames, { duration: CROSSING_TIME, fill: 'both' });
      passage.currentTime = elapsed;
      if (reflection) {
        refPassage = reflection.animate(frames, { duration: CROSSING_TIME, fill: 'both' });
        refPassage.currentTime = elapsed;
      }
    }
    timer = setTimeout(sync, (crossing ? CROSSING_TIME : TRAIN_INTERVAL) - elapsed);
  }

  new ResizeObserver(sync).observe(track);
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('garden:pause', sync);
  motion.addEventListener('change', sync);
  sync();
}
