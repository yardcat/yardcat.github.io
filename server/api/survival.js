import { HttpError, fail, json, readJson } from '../_shared/http.js';
import { updateKv } from '../_shared/kv.js';

const KEY = 'survival-ranking';
const LIMIT = 50;
const TOP_LIMIT = 5;

function diffMultFor(diff, diffId) {
  if (diffId === 'tsar_bomba' || diff === '炼狱') return 2.5;
  if (diffId === 'nightmare' || diff === '噩梦') return 2.0;
  if (diffId === 'hard' || diff === '困难') return 1.6;
  if (diffId === 'fat_man' || diff === '正常') return 1.3;
  if (diffId === 'little_boy' || diff === '简单') return 1.0;
  return 1.3;
}

function gradeFor(score) {
  if (score >= 780) return 'S';
  if (score >= 580) return 'A';
  if (score >= 400) return 'B';
  if (score >= 200) return 'C';
  return 'D';
}

function computeRating(day, survivors, win, diff, diffId) {
  const mult = diffMultFor(diff, diffId);
  const raw = win
    ? 200 + Math.max(0, 60 - day) * 6 + survivors * 40
    : Math.min(day, 60) * 2;
  const score = Math.round(raw * mult);
  return { score, grade: gradeFor(score) };
}

function normalizeRow(row) {
  const day = Number.isSafeInteger(row.day) ? row.day : 1;
  const win = Boolean(row.win);
  const diff = cleanText(row.diff, 24, '正常');
  const diffId = cleanText(row.diffId, 24, '');
  const survivors = Number.isSafeInteger(row.survivors) && row.survivors >= 0 && row.survivors <= 4
    ? row.survivors
    : (win ? 1 : 0);
  const { score, grade } = computeRating(day, survivors, win, diff, diffId);
  return {
    id: row.id,
    day,
    survivors,
    win,
    icon: cleanText(row.icon, 32, 'flag'),
    ending: cleanText(row.ending, 40, ''),
    diff,
    diffId,
    score,
    grade,
    ts: row.ts || 0,
  };
}

const publicRows = rows => rows
  .map(normalizeRow)
  .sort(compareRows)
  .slice(0, TOP_LIMIT)
  .map(({ day, survivors, score, grade, win, icon, ending, diff, ts }) =>
    ({ day, survivors, score, grade, win, icon, ending, diff, ts }));

function cleanText(value, maxLen, fallback = '') {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen) || fallback;
}

function entryFor(body) {
  const { id, day, survivors, win, icon, ending, diff, diffId } = body ?? {};
  const validSurvivors = survivors === undefined
    ? (win ? 1 : 0)
    : survivors;
  if (
    typeof id !== 'string' || !id.trim() || id.length > 80 ||
    !Number.isSafeInteger(day) || day < 1 || day > 10000 ||
    !Number.isSafeInteger(validSurvivors) || validSurvivors < 0 || validSurvivors > 4 ||
    typeof win !== 'boolean' ||
    typeof ending !== 'string' || !ending.trim() || ending.length > 40 ||
    typeof diff !== 'string' || !diff.trim() || diff.length > 24
  ) {
    throw new HttpError(400, '本局成绩格式有误。');
  }
  const cleanDiff = diff.trim();
  const cleanDiffId = cleanText(diffId, 24, '');
  const { score, grade } = computeRating(day, validSurvivors, win, cleanDiff, cleanDiffId);
  return {
    id: id.trim(),
    day,
    survivors: validSurvivors,
    win,
    icon: cleanText(icon, 32, 'flag'),
    ending: ending.trim(),
    diff: cleanDiff,
    diffId: cleanDiffId,
    score,
    grade,
    ts: Date.now(),
  };
}

function compareRows(a, b) {
  return (b.score - a.score) ||
    (Number(b.win) - Number(a.win)) ||
    (a.win ? (a.day - b.day) : (b.day - a.day)) ||
    (b.survivors - a.survivors) ||
    ((a.ts || 0) - (b.ts || 0));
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
      const rows = (Array.isArray(stored) ? stored : []).map(normalizeRow).sort(compareRows);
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
