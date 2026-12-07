import { HttpError, json, readJson } from '../../_shared/http.js';
import { createTreasureStore } from '../../_shared/store.js';
import { operateMahjong } from '../../_shared/mahjong-state.js';

export async function onRequest({ request, kv }) {
  if (request.method !== 'POST') return json({ error: '不支持此请求方法。' }, 405, { Allow: 'POST' });
  try {
    const input = await readJson(request, '请输入牌桌操作。');
    const result = await operateMahjong(createTreasureStore(kv), input);
    return json(result.body, result.status);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    console.error('mahjong failed', error);
    return json({ error: '麻将馆暂时无法保存或读取，请重试。' }, 503);
  }
}
