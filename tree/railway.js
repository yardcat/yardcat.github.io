const TRAIN_INTERVAL = 5 * 60 * 1000;
const CROSSING_TIME = 16000;

export function createRailway(track) {
  const train = track.querySelector('.railway-train');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let passage;
  let timer;

  function sync() {
    clearTimeout(timer);
    passage?.cancel();
    passage = null;

    // 对齐墙上时钟的五分钟刻度，刷新或切回标签时按当前进度接上。
    const elapsed = Date.now() % TRAIN_INTERVAL;
    const crossing = elapsed < CROSSING_TIME;
    train.hidden = document.hidden || !crossing;
    if (document.hidden) return;
    if (crossing && !motion.matches) {
      passage = train.animate([
        { transform: 'translateX(-100%)' },
        { transform: `translateX(${track.clientWidth}px)` },
      ], { duration: CROSSING_TIME, fill: 'both' });
      passage.currentTime = elapsed;
    }
    timer = setTimeout(sync, (crossing ? CROSSING_TIME : TRAIN_INTERVAL) - elapsed);
  }

  new ResizeObserver(sync).observe(track);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  sync();
}
