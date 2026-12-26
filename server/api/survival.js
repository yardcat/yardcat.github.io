import { HttpError, fail, json, readJson } from '../_shared/http.js';
import { updateKv } from '../_shared/kv.js';

const KEY = 'survival-ranking';
const LIMIT = 50;
const TOP_LIMIT = 5;

const publicRows = rows => rows.slice(0, TOP_LIMIT).map(({ day, win, icon, ending, diff, ts }) =>
  ({ day, win, icon, ending, diff, ts }));

function cleanText(value, maxLen, fallback = '') {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen) || fallback;
}

function entryFor(body) {
  const { id, day, win, icon, ending, diff } = body ?? {};
  if (
    typeof id !== 'string' || !id.trim() || id.length > 80 ||
    !Number.isSafeInteger(day) || day < 1 || day > 10000 ||
    typeof win !== 'boolean' ||
    typeof ending !== 'string' || !ending.trim() || ending.length > 40 ||
    typeof diff !== 'string' || !diff.trim() || diff.length > 24
  ) {
    throw new HttpError(400, '本局成绩格式有误。');
  }
  return {
    id: id.trim(),
    day,
    win,
    icon: cleanText(icon, 32, 'flag'),
    ending: ending.trim(),
    diff: diff.trim(),
    ts: Date.now(),
  };
}

function compareRows(a, b) {
  return (b.day - a.day) || (Number(b.win) - Number(a.win)) || ((a.ts || 0) - (b.ts || 0));
}

export async function onRequest({ request, kv }) {
  try {
    if (request.method === 'GET') {
      const rows = await kv.get(KEY, 'json') ?? [];
      return json({ top: publicRows(rows) });
    }
    if (request.method !== 'POST') {
      return json({ error: '不支持此请求方法。' }, 405, { Allow: 'GET, POST' });
    }
    const entry = entryFor(await readJson(request, '请提供本局成绩。', 1024));
    return await updateKv(kv, KEY, stored => {
      const rows = Array.isArray(stored) ? stored : [];
      const previous = rows.findIndex(row => row.id === entry.id);
      if (previous !== -1) {
        // 提交成功但响应丢失时，重发同一局只取原名次，不重复入榜。
        return { result: json({ top: publicRows(rows), rank: previous + 1 }) };
      }
      const next = [...rows, entry].sort(compareRows).slice(0, LIMIT);
      const rank = next.indexOf(entry) + 1;
      return { value: rank ? next : undefined, result: json({ top: publicRows(next), rank }) };
    });
  } catch (error) {
    return fail(error, '生存榜暂时无法读写，请稍后重试。');
  }
}
