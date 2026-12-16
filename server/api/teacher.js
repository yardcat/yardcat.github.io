import { HttpError, fail, json, readJson } from '../_shared/http.js';
import { updateKv } from '../_shared/kv.js';

const KEY = 'teacher-ranking';
const LIMIT = 50;
const publicRows = rows => rows.map(({ name, score, cleared, minutes, stopped, heroes, at }) =>
  ({ name, score, cleared, minutes, stopped, heroes, at }));

function entryFor(body) {
  const { id, name, score, cleared, minutes, stopped, heroes } = body ?? {};
  // 只确认榜单所用的字段类型。昵称规则和成绩计算都留在浏览器。
  if (typeof id !== 'string' || typeof name !== 'string' ||
    ![score, cleared, minutes, stopped, heroes].every(Number.isFinite)) {
    throw new HttpError(400, '本局成绩格式有误。');
  }
  return { id, name, score, cleared, minutes, stopped, heroes, at: Date.now() };
}

export async function onRequest({ request, kv }) {
  try {
    if (request.method === 'GET') {
      const rows = await kv.get(KEY, 'json') ?? [];
      return json({ top: publicRows(rows) });
    }
    if (request.method !== 'POST') return json({ error: '不支持此请求方法。' }, 405, { Allow: 'GET, POST' });
    const entry = entryFor(await readJson(request, '请提供本局成绩。', 1024));
    return await updateKv(kv, KEY, stored => {
      const rows = stored ?? [];
      const previous = rows.findIndex(row => row.id === entry.id);
      if (previous !== -1) {
        // 提交成功但响应丢失时，重发同一局只取原名次。
        return { result: json({ top: publicRows(rows), rank: previous + 1 }) };
      }
      const top = [...rows, entry].sort((a, b) => b.score - a.score || a.at - b.at).slice(0, LIMIT);
      const rank = top.indexOf(entry) + 1;
      return { value: rank ? top : undefined, result: json({ top: publicRows(top), rank }) };
    });
  } catch (error) {
    return fail(error, '下班榜暂时无法读写，请稍后重试。');
  }
}
