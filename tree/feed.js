// 数据轮询：一个请求同时取庭院与弹幕，空闲自动降频、断网指数退避、
// 首帧先用本地快照画出来。目标是不管服务器在不在，页面都不空着。

const CACHE_KEY = 'garden-feed:v1';
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000;
// 有人动页面时 20 秒一刷；闲置 2 分钟后 45 秒；闲置 10 分钟后 90 秒。
const ACTIVE_GAP = 20000;
const IDLE_GAP = 45000;
const DEEP_GAP = 90000;
const IDLE_AFTER = 2 * 60 * 1000;
const DEEP_AFTER = 10 * 60 * 1000;
const BACKOFF_BASE = 3000;
const BACKOFF_MAX = 60000;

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
  let timer = 0;
  let inflight = false;
  let disposed = false;
  let failures = 0;
  let lastTouch = Date.now();
  let lastSuccess = 0;

  function gap() {
    const idle = Date.now() - lastTouch;
    const base = idle >= DEEP_AFTER ? DEEP_GAP : idle >= IDLE_AFTER ? IDLE_GAP : ACTIVE_GAP;
    // 加一点抖动，多个标签页不会同一秒一起敲服务器。
    return Math.round(base * (.9 + Math.random() * .2));
  }

  function plan(delay) {
    clearTimeout(timer);
    if (disposed || document.hidden) return;
    timer = setTimeout(run, delay ?? gap());
  }

  async function run() {
    if (inflight || disposed || document.hidden) return;
    inflight = true;
    try {
      const data = await request();
      failures = 0;
      lastSuccess = Date.now();
      onState?.(0);
      onData(data);
    } catch {
      failures += 1;
      onState?.(failures);
    } finally {
      inflight = false;
      plan(failures ? Math.min(BACKOFF_MAX, BACKOFF_BASE * 2 ** (failures - 1)) : undefined);
    }
  }

  function refresh() {
    if (Date.now() - lastSuccess < 3000) return;
    clearTimeout(timer);
    run();
  }

  return {
    start() {
      lastTouch = Date.now();
      run();
    },
    // 用户动过页面：回到高频档，顺手补一次刷新（有节流）。
    touch() {
      lastTouch = Date.now();
      // 断网期间不跟着点击猛敲，交给退避重试。
      if (failures >= 2) return;
      if (Date.now() - lastSuccess > 30000) refresh();
      else if (!timer) plan();
    },
    pause() {
      clearTimeout(timer);
      timer = 0;
    },
    resume() {
      lastTouch = Date.now();
      if (Date.now() - lastSuccess > 5000) refresh();
      else plan();
    },
    stop() {
      disposed = true;
      clearTimeout(timer);
    },
  };
}
