import { DEFAULTS, compareScores, difficultyIds } from './rules.mjs?v=1.4.0';
import { result } from './engine.mjs?v=1.5.0';

// 侠名、音效与难度是浏览器偏好，演练和战局数据只在当前版本内读取。
const prefix = 'legend:1:';
const gamePrefix = DEFAULTS.version + ':';
const previewPrefix = gamePrefix + 'preview:';
export function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(prefix + key) || 'null') ?? fallback; }
  catch { return fallback; }
}

export function write(key, value) {
  try {
    if (value == null) localStorage.removeItem(prefix + key);
    else localStorage.setItem(prefix + key, JSON.stringify(value));
    return true;
  } catch { return false; }
}

export const loadPreview = id => read(previewPrefix + id, null);
export function savePreview(id, draft) {
  if (!write(previewPrefix + id, draft)) return false;
  const keys = Object.keys(localStorage).filter(k => k.startsWith(prefix + previewPrefix)).sort();
  for (const key of keys.slice(0, -8)) localStorage.removeItem(key);
  return true;
}

async function request(path, body) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), body ? 6500 : 3200);
  try {
    const response = await fetch(path, {
      signal: controller.signal, cache: 'no-store',
      ...(body ? { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) {
      const error = new Error('英雄榜暂时不可用');
      error.invalid = response.status >= 400 && response.status < 500;
      throw error;
    }
    return await response.json();
  } finally { clearTimeout(timeout); }
}

const board = '/api/legend/leaderboard';

export async function loadHall() {
  try {
    const data = await request(board + '?view=lobby');
    if (data.version === (data.rules || DEFAULTS).version &&
      difficultyIds.every(diff => Array.isArray(data.top?.[diff]))) return data;
  } catch { /* 静态站或网络中断时仍可用浏览器存档开局。 */ }
  return null;
}

export function createRecords(config, custom, notify = () => {}) {
  // 战局、战报和待补交成绩共用当前规则的存储范围。工坊可在同一版本号下反复改数值。
  const localKey = custom ? 'draft:' + JSON.stringify(config).split('').reduce((a, c) =>
    (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 0) : config === DEFAULTS ? 'default' : 'official:' + config.version;
  const scope = gamePrefix + localKey + ':';
  const get = (key, fallback = null) => read(scope + key, fallback);
  const put = (key, value) => write(scope + key, value);
  const encountered = new Set(get('encountered', []));
  const last = () => get('last');
  const abandon = () => put('save', null);
  const top = diff => {
    const rows = get('board:' + diff, []);
    return Array.isArray(rows) ? rows : [];
  };

  function overview() {
    return Object.fromEntries(difficultyIds.map(diff => [diff, top(diff).slice(0, 5)]));
  }

  function firstEncounter(enemy) {
    if (encountered.has(enemy)) return false;
    encountered.add(enemy);
    put('encountered', [...encountered]);
    return true;
  }

  function save(s, run) {
    // 本机直接保存战场，飞行中的招式只保存两端编号，读档时再连回同一批角色。
    const { config: rules, shots, ...state } = s;
    state.shots = shots.map(({ target, h, ...shot }) => ({ ...shot, target: target.id, hero: h.id }));
    return put('save', { run, state, version: rules.version });
  }

  function saved() {
    const file = get('save');
    if (!file?.run?.id || file.version !== config.version) return null;
    const state = file.state;
    if (!['ready', 'battle', 'book'].includes(state?.phase) || !Object.hasOwn(config.difficulties, state.diff)) return null;
    if (!Array.isArray(state.party) || !Array.isArray(state.foes)) return null;
    if (!Array.isArray(state.shots) || state.shots.some(shot => !Number.isInteger(shot?.blades) || shot.blades < 1)) return null;
    return file;
  }

  function restore() {
    const file = saved();
    if (!file) return null;
    const { state, run } = file;
    // 飞行途中目标可能已被其他侠客击败，这类招式无需再结算。
    const shots = state.shots.map(({ hero, target, ...shot }) => ({
      ...shot, h: state.party.find(h => h.id === hero), target: state.foes.find(e => e.id === target),
    })).filter(shot => shot.h && shot.target);
    return { run, state: { ...state, shots, config } };
  }

  async function post(entry) {
    try {
      const response = await request(board, entry);
      if (response.version !== config.version || response.entry !== entry.id || !response.top ||
        !Number.isInteger(response.rank)) throw new Error('战报尚未确认');
      put('receipt:' + response.diff, response.entry);
      put('queue', get('queue', []).filter(e => e.id !== entry.id));
      notify(response);
      return response;
    } catch (error) {
      if (error.invalid) put('queue', get('queue', []).filter(e => e.id !== entry.id));
      return { invalid: error.invalid };
    }
  }

  async function finish(s, run) {
    const row = { ...result(s), name: run.name, id: run.id, time: Date.now() };
    const rows = [...top(s.diff).filter(r => r.id !== row.id), row].sort(compareScores).slice(0, 50);
    const rank = rows.indexOf(row) + 1;
    put('board:' + s.diff, rows);
    put('last', row);
    if (get('save')?.run?.id === run.id) abandon();
    if (!run.ranked || custom) return { local: true, rank };
    put('queue', [...get('queue', []).filter(r => r.id !== run.id), row].slice(-10));
    const online = await post(row);
    return online.top ? online : { local: true, rank, retry: !online.invalid };
  }

  async function list(diff, local = false) {
    if (!local && !custom) {
      try {
        const data = await request(board + '?' + new URLSearchParams({ diff, version: config.version }));
        if (data.version === config.version && Array.isArray(data.top)) {
          return { ...data, mine: get('receipt:' + diff) };
        }
      } catch { /* 共享榜不可用时显示当前规则的浏览器榜。 */ }
    }
    return { top: top(diff), version: config.version, local: true, mine: last()?.id };
  }

  async function retry() {
    if (!custom && navigator.onLine) {
      for (const entry of get('queue', [])) if (entry.version === config.version) await post(entry);
    }
  }
  return { save, saved, restore, abandon, last, firstEncounter, finish, list, retry, overview, custom };
}
