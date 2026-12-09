import { HttpError, json, readJson } from '../../_shared/http.js';
import { createTreasureStore } from '../../_shared/store.js';
import { operateMahjong, readMahjongRanking, readTodayMahjongRecords } from '../../_shared/mahjong-state.js';

const MAX_MAHJONG_BODY_BYTES = 32 * 1024;

export async function onRecordsRequest({ request, kv }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json({ error: '不支持此请求方法。' }, 405, { Allow: 'GET, HEAD' });
  }
  try {
    // 后院牌桌与独立麻将各写一份存档，两边都要读，否则 /majiang 的记录查不到。
    const records = await readTodayMahjongRecords([
      { mode: 'garden', store: createTreasureStore(kv) },
      { mode: 'free', store: createTreasureStore(kv, 'mahjong-free') },
    ]);
    return json(records, 200, { 'Cross-Origin-Resource-Policy': 'same-origin' });
  } catch (error) {
    console.error('mahjong records failed', error);
    return json({ error: '暂时无法读取麻将记录，请重试。' }, 503);
  }
}

export async function onRequest({ request, kv }) {
  return handleMahjong(request, kv, false);
}

export async function onFreeRequest({ request, kv }) {
  return handleMahjong(request, kv, true);
}

async function handleMahjong(request, kv, free) {
  const gardenStore = createTreasureStore(kv);
  const freeStore = createTreasureStore(kv, 'mahjong-free');
  if (!['GET', 'HEAD', 'POST'].includes(request.method)) {
    return json({ error: '不支持此请求方法。' }, 405, { Allow: 'GET, HEAD, POST' });
  }
  try {
    if (request.method !== 'POST') return json(await readMahjongRanking(gardenStore, freeStore));
    const input = await readJson(request, '请输入牌桌操作。', MAX_MAHJONG_BODY_BYTES);
    const result = await operateMahjong(free ? freeStore : gardenStore, input, { free });
    return json(result.body, result.status);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    console.error('mahjong failed', error);
    return json({ error: '麻将馆暂时无法保存或读取，请重试。' }, 503);
  }
}
