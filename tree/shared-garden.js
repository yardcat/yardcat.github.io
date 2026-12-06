// CloudBase HTTP 网关默认域名（<envId>-<appId>.ap-shanghai.app.tcloudbase.com）
const CLOUDBASE_ORIGIN = 'https://cssly-d1gmi4ctxa813545e-1258631190.ap-shanghai.app.tcloudbase.com';
const LEGACY_WORKERS_ORIGIN = 'https://yardcat-comments.cssly.workers.dev';
const PAGES_API_ORIGIN = CLOUDBASE_ORIGIN.includes('<envId>') ? LEGACY_WORKERS_ORIGIN : CLOUDBASE_ORIGIN;
const origin = location.hostname === 'yardcat.github.io' ? PAGES_API_ORIGIN : '';

export function requestId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function createChimeIdentity() {
  const prefix = 'garden-chime-owner:v3:';
  const session = new Map();

  function keyFor(id) {
    if (session.has(id)) return session.get(id);
    try {
      return localStorage.getItem(prefix + id);
    } catch {
      return null;
    }
  }

  return {
    keyFor,
    remember(id) {
      const ownerKey = keyFor(id) ?? requestId();
      session.set(id, ownerKey);
      try {
        localStorage.setItem(prefix + id, ownerKey);
      } catch { /* The current page still remembers its chimes. */ }
    },
  };
}

// 用 text/plain 提交 JSON：这个 Content-Type 属于 CORS 简单请求头，浏览器不会先发 OPTIONS 预检。
// 每次 POST 少一次云函数调用（云函数按实例存活时长计费，预检纯属白烧），后端照常 JSON.parse。
const JSON_BODY_TYPE = 'text/plain;charset=UTF-8';

async function request(path, operation) {
  const headers = new Headers({ Accept: 'application/json' });
  if (operation) headers.set('Content-Type', JSON_BODY_TYPE);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  let response;
  let snapshot;
  try {
    response = await fetch(`${origin}${path}`, {
      method: operation ? 'POST' : 'GET',
      body: operation ? JSON.stringify(operation) : undefined,
      headers,
      signal: controller.signal,
      cache: 'no-store',
    });
    snapshot = await response.json();
  } catch {
    throw new Error('暂时无法连接共享庭院，请重试。');
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    const error = new Error(snapshot.error ?? '庭院暂时无法保存或读取，请重试。');
    error.snapshot = snapshot;
    throw error;
  }
  return snapshot;
}

export const requestGarden = operation => request('/api/garden', operation);
// 一次取回庭院与弹幕，页面轮询只发这一个请求。
export const requestFeed = () => request('/api/garden?with=barrage');
export const requestBarrage = operation => request('/api/garden/barrage', operation);
export const requestTreasure = operation => request('/api/garden/treasure', operation);
