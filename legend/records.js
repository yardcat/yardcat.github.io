import { DEFAULTS, compareScores, difficultyIds } from './rules.mjs?v=1.1.0';
import { result } from './engine.mjs?v=1.1.0';

const prefix = 'legend:1:';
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
  // 自定义配置不用正式榜，用规则内容区分同版本的本机记录。
  const localKey = custom ? 'draft:' + JSON.stringify(config).split('').reduce((a, c) =>
    (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 0) : config.version;
  const storage = diff => 'board:' + localKey + ':' + diff;
  const top = diff => {
    const rows = read(storage(diff), []);
    return Array.isArray(rows) ? rows : [];
  };

  function overview() {
    return Object.fromEntries(difficultyIds.map(diff => [diff, top(diff).slice(0, 5)]));
  }

  function save(s, run) {
    // 本机直接保存战场，飞行中的招式只保存两端编号，读档时再连回同一批角色。
    const { config: rules, shots, ...state } = s;
    state.shots = shots.map(({ target, h, ...shot }) => ({ ...shot, target: target.id, hero: h.id }));
    return write('save', {
      run, state, version: rules.version, wave: s.wave, custom,
      snapshot: rules === DEFAULTS ? null : rules,
    });
  }

  async function post(entry) {
    try {
      const response = await request(board, entry);
      if (!response.entry || !response.top || !Number.isInteger(response.rank)) throw new Error('战报尚未确认');
      write('receipt:' + response.version + ':' + response.diff, response.entry);
      write('queue', read('queue', []).filter(e => e.id !== entry.id));
      notify(response);
      return response;
    } catch (error) {
      if (error.invalid) write('queue', read('queue', []).filter(e => e.id !== entry.id));
      return { invalid: error.invalid };
    }
  }

  async function finish(s, run, name) {
    const row = { ...result(s), name, id: run.id, time: Date.now() };
    const rows = [...top(s.diff).filter(r => r.id !== row.id), row].sort(compareScores).slice(0, 50);
    const rank = rows.indexOf(row) + 1;
    write(storage(s.diff), rows);
    write('last', row);
    if (read('save', null)?.run?.id === run.id) write('save', null);
    if (!run.ranked || custom) return { local: true, rank };
    write('queue', [...read('queue', []).filter(r => r.id !== run.id), row].slice(-10));
    const online = await post(row);
    return online.top ? online : { local: true, rank, retry: !online.invalid };
  }

  async function list(diff, local = false, version = config.version) {
    if (!local && !custom) {
      try {
        const data = await request(board + '?' + new URLSearchParams({ diff, version }));
        if (Array.isArray(data.top)) {
          const receipt = read('receipt:' + version + ':' + diff, null);
          return { ...data, mine: receipt };
        }
      } catch {
        if (version !== config.version) return { top: [], version, archived: true, unavailable: true };
      }
    }
    return { top: top(diff), version: config.version, local: true, mine: read('last', null)?.id };
  }

  async function retry() {
    if (!custom && navigator.onLine) {
      for (const entry of read('queue', [])) await post(entry);
    }
  }
  function restore(saved) {
    if (!saved?.state || !saved.run || saved.version !== config.version) return null;
    const state = saved.state;
    if (!['ready', 'battle', 'book'].includes(state.phase) || !config.difficulties[state.diff]) return null;
    try {
      state.shots = state.shots.map(({ hero, target, ...shot }) => ({
        ...shot, h: state.party.find(h => h.id === hero), target: state.foes.find(e => e.id === target),
      })).filter(shot => shot.h && shot.target);
      return { ...state, config };
    } catch { return null; }
  }
  return { save, finish, list, retry, restore, overview, custom };
}
