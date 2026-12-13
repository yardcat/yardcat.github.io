import { fail, HttpError, json, readJson } from '../_shared/http.js';
import { updateKv } from '../_shared/kv.js';
import { applyCare, pondState } from '../../pond/progress.mjs';

export async function onRequest({ request, kv }) {
  try {
    if (request.method === 'GET') {
      const saved = await kv.get('pond', 'json');
      return json({ revision: saved?.revision ?? 0, state: pondState(saved?.state) });
    }
    if (request.method !== 'POST') {
      return json({ error: '不支持此请求方法。' }, 405, { Allow: 'GET, POST' });
    }
    const data = await readJson(request, '请指定照料动作。');
    if (!Number.isSafeInteger(data?.revision)) throw new HttpError(400, '缺少方塘版本。');
    return await updateKv(kv, 'pond', saved => {
      const state = pondState(saved?.state);
      const revision = saved?.revision ?? 0;
      if (data.revision !== revision) {
        return { result: json({ code: 'conflict', state, revision }, 409) };
      }
      const before = JSON.stringify(state);
      if (!applyCare(state, data)) throw new HttpError(400, '操作无效，请检查鱼名、鱼篓或渔钱。');
      // 吃饱后仍可以逗鱼，重复摸猫狗也不用写磁盘。
      if (before === JSON.stringify(state)) return { result: json({ revision, state }) };
      const value = { revision: revision + 1, state };
      return { value, result: json(value) };
    });
  } catch (error) {
    return fail(error, '方塘暂时无法保存或读取。');
  }
}
