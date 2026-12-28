import { readFile } from 'node:fs/promises';
import { DEFAULTS, compareScores, difficultyIds } from '../../legend/rules.mjs?v=1.1.0';
import { validate } from '../../legend/config.mjs?v=1.1.0';
import { HttpError, fail, json, readJson } from '../_shared/http.js';
import { updateKv } from '../_shared/kv.js';

const KEY = 'legend-ranking';
const LIMIT = 50;
export const MAX_REPORT_BYTES = 8192;
const supported = diff => typeof diff === 'string' && Object.hasOwn(DEFAULTS.difficulties, diff);
const boardKey = (v, diff) => v + '/' + diff;
const publicTop = (data, key) => (data?.boards?.[key] || []);

// 只接受随代码交付的规则快照。工坊的 config.json 不能改变共享榜的规则。
let rulebook;
async function readRules() {
  let source;
  try {
    source = await readFile(new URL('../../legend/official.json', import.meta.url), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return DEFAULTS;
    throw error;
  }
  const config = JSON.parse(source);
  const problems = validate(config, DEFAULTS);
  if (problems.length || config.version === DEFAULTS.version) {
    throw new HttpError(503, '正式规则未通过校验，或未指定新版本。');
  }
  return config;
}
function rules() {
  return rulebook ??= readRules();
}

function versions(data, config) {
  const known = Object.keys(data?.boards || {}).map(key => key.split('/')[0]).reverse();
  return [...new Set([config.version, ...known])];
}

// 大厅一次带回四档难度的前五，切换难度时无需再发请求。
function overview(data, config) {
  return Object.fromEntries(difficultyIds.map(diff => {
    const entries = data?.boards?.[boardKey(config.version, diff)] || [];
    return [diff, entries.slice(0, 5).map(({ name, score, cleared, won }) => ({ name, score, cleared, won }))];
  }));
}

// 分数、用时和战报均由游戏直接结算。这里只整理展示字段，限制单条记录的体积。
const label = (value, fallback = '') => typeof value === 'string' ? value.trim().slice(0, 24) || fallback : fallback;
const amount = value => Number.isFinite(value) ? value : 0;
function entryFor(body, config) {
  if (!body || typeof body.id !== 'string' || !body.id || body.id.length > 80 ||
    !supported(body.diff) || !Number.isFinite(body.score)) throw new HttpError(400, '请提供完整战绩。');
  if (body.version !== config.version) throw new HttpError(409, '该版本的英雄榜已归档。');
  const party = Array.isArray(body.party) ? body.party.slice(0, 6)
    .filter(h => typeof h?.id === 'string' && Object.hasOwn(config.heroes, h.id))
    .map(h => {
      const info = config.heroes[h.id];
      const path = h.path === 0 || h.path === 1 ? h.path : null;
      return {
        id: h.id, lane: amount(h.lane), damage: amount(h.damage), up: !!h.up, path,
        name: info.name, art: info.art, move: info.paths[path]?.name || info.move,
      };
    }) : [];
  const books = {}, bookNames = {};
  for (const [id, book] of Object.entries(config.books)) {
    if (body.books?.[id]) {
      books[id] = amount(body.books[id]);
      bookNames[id] = book.name;
    }
  }
  const losses = Array.isArray(body.losses) ? body.losses.slice(0, 3).filter(Boolean).map(row => ({
    wave: amount(row.wave), lane: amount(row.lane), name: label(row.name), loss: amount(row.loss),
  })) : [];
  return {
    entry: body.id, name: label(body.name, '无名侠客'), time: Date.now(),
    diff: body.diff, version: config.version, score: body.score, won: !!body.won,
    ticks: amount(body.ticks), cleared: amount(body.cleared), life: amount(body.life),
    combo: amount(body.combo), kills: amount(body.kills), party, books, bookNames, losses,
  };
}

export async function onRequest({ request, kv }) {
  try {
    const config = await rules();
    if (request.method === 'GET' || request.method === 'HEAD') {
      const params = new URL(request.url).searchParams;
      const data = await kv.get(KEY, 'json');
      const available = versions(data, config);
      if (params.get('view') === 'lobby') {
        return json({
          version: config.version, versions: available, top: overview(data, config),
          rules: config === DEFAULTS ? undefined : config,
        });
      }
      const diff = params.get('diff') || 'normal';
      const version = params.get('version') || config.version;
      if (!supported(diff) || !available.includes(version)) throw new HttpError(400, '榜单不存在');
      const top = publicTop(data, boardKey(version, diff));
      return json({ top, version, diff, versions: available, archived: version !== config.version });
    }
    if (request.method !== 'POST') throw new HttpError(405, '仅支持读取与结算');
    const row = entryFor(await readJson(request, '缺少守关记录', MAX_REPORT_BYTES), config);
    return await updateKv(kv, KEY, previous => {
      const data = previous || { boards: {} };
      const key = boardKey(row.version, row.diff);
      const rows = data.boards[key] ||= [];
      // 断线补交同一局时只返回当前名次，保留首次收到的时间。
      const exists = rows.some(item => item.entry === row.entry);
      if (!exists) {
        rows.push(row);
        rows.sort(compareScores);
        rows.splice(LIMIT);
      }
      const rank = rows.findIndex(item => item.entry === row.entry) + 1;
      return {
        value: exists || !rank ? undefined : data,
        result: json({ version: row.version, diff: row.diff, entry: row.entry, rank, top: overview(data, config) }),
      };
    });
  } catch (error) { return fail(error, '英雄榜暂时无法读写'); }
}
