// 按屏幕刷新时刻累进下一帧的期限。直接用上次绘制时间限帧会让 90Hz 屏上的 60 帧降到 45 帧。
export function createFrameClock(fps) {
  let last = null;
  let next = 0;
  let rate = fps;
  return {
    reset() {
      last = null;
      next = 0;
    },
    tick(now, target = fps) {
      if (target !== rate) {
        rate = target;
        next = now;
      }
      if (now + 1 < next) return null;
      const elapsed = last === null ? 0 : (now - last) / 1000;
      const interval = 1000 / rate;
      // 卡顿后跳过错过的帧，避免恢复时连着补画。
      next = (last === null || now - next >= interval ? now : next) + interval;
      last = now;
      return elapsed;
    },
  };
}

export const isPaused = () => document.hidden
  || document.documentElement.dataset.scenePaused === '1'
  || document.documentElement.dataset.sceneOffscreen === '1';

// 手机横向拖动时只更新一次可见区，画布共用场景坐标，不在绘制循环里读布局。
export function createSceneView(scene, scroller, mobile) {
  const view = { left: 0, right: Infinity };
  if (!scroller) return view;
  // 两侧保留一段画面，惯性滑动时不必等下一帧才出现鱼、船和光点。
  const margin = 128;
  let span = Infinity;
  let maxLeft = 0;
  function syncView() {
    view.left = Math.min(maxLeft, Math.max(0, Math.floor(scroller.scrollLeft) - margin));
    view.right = view.left + span;
  }
  const resize = new ResizeObserver(() => {
    const width = scroller.clientWidth;
    const total = scroller.scrollWidth;
    if (mobile.matches && width && total > width) {
      // 只在初次打开时对准银杏树，之后由手指控制视角。
      if (span === Infinity) scroller.scrollLeft = (total - width) / 2;
      span = Math.min(total, width + margin * 2);
      maxLeft = total - span;
    } else {
      span = Infinity;
      maxLeft = 0;
    }
    syncView();
  });
  resize.observe(scroller);
  resize.observe(scene);
  scroller.addEventListener('scroll', syncView, { passive: true });
  return view;
}
