import { HttpError, json, readJson } from '../../_shared/http.js';
import { resolveKv } from '../../_shared/kv.js';
import { createTreasureStore } from '../../_shared/store.js';
import { operateTreasure } from '../../_shared/treasure-state.js';
import { readFeed } from '../garden.js';

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method !== 'POST') {
    return json({ error: '不支持此请求方法。' }, 405, { Allow: 'POST' });
  }

  try {
    const input = await readJson(request, '请输入宝箱操作。');
    const kv = resolveKv(env);
    const store = createTreasureStore(kv);
    const result = await operateTreasure(store, input);

    // 首屏把庭院 + 弹幕一起带回去：前端只发一个请求。
    // 只在首次同步时附带，挖宝、买卖这些写操作不多读一次。
    if (input?.action === 'sync' && input.withFeed && result.status === 200) {
      try {
        result.body.feed = await readFeed(kv);
      } catch { /* 带不上就让前端退回单独的 /api/garden 请求。 */ }
    }

    return json(result.body, result.status);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    console.error('treasure failed', error);
    return json({ error: '庭院暂时无法保存或读取，请稍后重试。' }, 503);
  }
}
