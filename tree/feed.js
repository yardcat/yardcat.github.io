// 进入页面时拉一次庭院与弹幕，之后不再轮询。
// 挂风铃、发弹幕这些写操作各自返回最新快照，前端会用返回值直接更新，
// 所以不需要靠定时请求来同步自己的操作。首帧仍先用本地快照画出来。
//
// 云函数 V2 按「实例存活时长」计费（连请求结束后的实例保留时间也算），
// 周期性请求会让实例一直不销毁。这里只做事件驱动 + 退避，绝不定时轮询。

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
  let failures = 0;
  let nextAllowedAt = 0;
  // 切回前台 5 分钟内不再敲服务器：PG 按 5 分钟窗口计费，刷得再勤也只算同一个窗口，
  // 而 60 秒的间隔会把「频繁切标签页」变成每个窗口都亮一次。断网按 30/60/120/240 秒退避。
  const MIN_GAP = 300000;
  const RETRY_BASE = 30000;
  const RETRY_MAX = 240000;

  async function run(force) {
    if (inflight || disposed) return;
    const now = Date.now();
    if (!force && (now - lastRun < MIN_GAP || now < nextAllowedAt)) return;
    lastRun = now;
    inflight = true;
    try {
      const data = await request();
      failures = 0;
      nextAllowedAt = 0;
      onState?.(0);
      onData(data);
    } catch {
      failures += 1;
      nextAllowedAt = now + Math.min(RETRY_BASE * 2 ** (failures - 1), RETRY_MAX);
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
    // 首屏数据由别的请求带回时用它记时，免得紧接着的切回前台又发一次。
    touch() { lastRun = Date.now(); },
    pause() {},
    resume() {},
    stop() {
      disposed = true;
    },
  };
}
