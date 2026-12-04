// 进入页面时拉一次庭院与弹幕，之后不再轮询。
// 浇水、挂风铃、发弹幕这些写操作各自返回最新快照，前端会用返回值直接更新，
// 所以不需要靠定时请求来同步自己的操作。首帧仍先用本地快照画出来。

const CACHE_KEY = 'garden-feed:v1';
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000;

export function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (!entry || !Number.isSafeInteger(entry.savedAt) || !entry.garden) return null;
    if (Date.now() - entry.savedAt > CACHE_TTL) return null;
    return entry;
  } catch {
    return null;
  }
}

export function writeCache(entry) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), ...entry }));
  } catch { /* 隐私模式或配额满时就不缓存，不影响页面 */ }
}

export function createFeed({ request, onData, onState }) {
  let inflight = false;
  let disposed = false;
  let lastRun = 0;
  // 切标签页、切回前台都可能触发，加个最小间隔，避免来回切时连着敲服务器。
  const MIN_GAP = 5000;

  async function run(force) {
    if (inflight || disposed) return;
    if (!force && Date.now() - lastRun < MIN_GAP) return;
    lastRun = Date.now();
    inflight = true;
    try {
      const data = await request();
      onState?.(0);
      onData(data);
    } catch {
      onState?.(1);
    } finally {
      inflight = false;
    }
  }

  return {
    start() {
      run(true);
    },
    refresh(force = false) {
      return run(force);
    },
    touch() {},
    pause() {},
    resume() {},
    stop() {
      disposed = true;
    },
  };
}
