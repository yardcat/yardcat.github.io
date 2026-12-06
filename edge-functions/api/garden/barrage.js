import { HttpError, json, readJson } from '../../_shared/http.js';
import { resolveKv } from '../../_shared/kv.js';

const GARDEN_KEY = 'garden';
const BARRAGE_LIMIT = 50;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

async function readGarden(kv) {
  const data = await kv.get(GARDEN_KEY, 'json');
  if (!data) return { plantedAt: Date.now(), revision: 0, chimes: [], archive: [], barrage: [] };
  return { ...data, barrage: Array.isArray(data.barrage) ? data.barrage : [] };
}

export async function onRequest(context) {
  const { request, env } = context;
  const kv = resolveKv(env);
  const now = Date.now();

  try {
    if (request.method === 'GET') {
      const data = await readGarden(kv);
      return json({ messages: data.barrage, serverTime: now });
    }

    if (request.method !== 'POST') {
      return json({ error: '不支持此请求方法。' }, 405, { Allow: 'GET, POST' });
    }

    const { id, text } = await readJson(request, '请输入弹幕文字。');
    const message = typeof text === 'string' ? text.trim() : '';
    if (typeof id !== 'string' || !UUID.test(id)) {
      throw new HttpError(400, '无法识别这次发送，请重试。');
    }
    if (!message || Array.from(message).length > 32 || /[\u0000-\u001f\u007f]/u.test(message)) {
      throw new HttpError(400, '请输入 1–32 个字的弹幕。');
    }

    const data = await readGarden(kv);
    // 同一个 id 重发时保持幂等，不重复插入。
    const existing = data.barrage.find(entry => entry.id === id);
    if (existing) return json({ message: existing, serverTime: now }, 201);

    const entry = { id, text: message, createdAt: now };
    const barrage = [entry, ...data.barrage].slice(0, BARRAGE_LIMIT);
    await kv.put(GARDEN_KEY, JSON.stringify({
      ...data,
      barrage,
      revision: (Number(data.revision) || 0) + 1,
    }));
    return json({ message: entry, serverTime: now }, 201);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    console.error('barrage failed', error);
    return json({ error: '弹幕暂时发不出去，请稍后重试。' }, 503);
  }
}
