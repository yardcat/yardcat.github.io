import { CELLS, busy, distance, route, summary, waves } from './rules.mjs?v=1.1.0';
import { restoreBattle } from './battle.mjs?v=1.1.0';
import { points } from './score.mjs?v=1.0.0';

const SAVE = 'teacher-td:round:v1';
const BOOK = 'teacher-td:book:v1';
const API = '/api/teacher/leaderboard';
const { path } = route();

// 旧局允许在新路面摆放。先保留所有合法落点，再按塔、手牌、课桌的顺序就近挪位。
function restorePlots(game) {
  const free = Array.from({ length: CELLS }, (_, cell) => cell).filter(cell => !busy(game, cell));
  function relocate(cell) {
    if (!path.includes(cell)) return cell;
    if (!free.length) throw new Error('存档中的布阵位置过多。');
    free.sort((a, b) => distance(cell, a) - distance(cell, b));
    return free.shift();
  }
  for (const tower of game.towers) tower.cell = relocate(tower.cell);
  game.picks = game.picks.map(relocate);
  game.desks = game.desks.map(relocate);
}

async function request(entry) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(API, {
      signal: controller.signal,
      ...(entry ? {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify(entry),
      } : {}),
    });
    const data = await response.json();
    if (!response.ok || !Array.isArray(data.top)) throw new Error(data.error || '暂时无法读取下班榜。');
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export function createRecords() {
  let writable = true;
  const read = key => {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  };
  const write = (key, value) => {
    try {
      if (value) localStorage.setItem(key, JSON.stringify(value));
      else localStorage.removeItem(key);
    } catch { writable = false; }
  };
  const book = read(BOOK) ?? {
    name: '值日老师' + Math.floor(1000 + Math.random() * 9000),
    pending: [], best: 0, runs: 0, heroes: [], badges: [], last: null,
  };
  const saveBook = () => write(BOOK, book);
  saveBook();
  let top = null;
  const sending = new Map();

  function load() {
    const game = read(SAVE);
    try {
      if (!game || game.id === book.last?.id || !waves[game.wave] || !game.minutes
        || !['plan', 'draw', 'ready', 'battle'].includes(game.phase)
        || (game.phase === 'battle' && (!game.fight?.path || !game.fight.milestones))
        || (game.phase === 'draw' && game.cards?.length !== 5)) return null;
      restorePlots(game);
      if (game.phase === 'battle') restoreBattle(game);
      return game;
    } catch { return null; }
  }

  function discover(type) {
    if (type < 9 || book.heroes.includes(type)) return;
    book.heroes.push(type);
    if (book.heroes.length === 5) book.badges.push('沙沙的情绪稳定器');
    saveBook();
  }

  function settle(game) {
    if (book.last?.id === game.id) return;
    const result = summary(game);
    const score = points(result);
    const entry = { ...result, score, name: book.name };
    const badges = [];
    if (entry.cleared === 12) {
      badges.push('准点下班');
      if (!entry.heroes) badges.push('人民教师的基本素养');
      if (entry.minutes === 15) badges.push('全校放假');
    }
    if (game.stats.notes >= 10) badges.push('教育闭环');
    // 旧局若已达成三倍路程，续玩结算时仍能获得印章。
    if (game.stats.fullCoverage || game.stats.peak >= 3 * (path.length - 1)) badges.push('校园规划大师');
    if (game.stats.cooks && !game.stats.shaken && entry.cleared === 12) badges.push('祖传手艺失灵');
    if (game.stats.danced >= 5) badges.push('社区终于安静了');
    if (game.stats.fastBoss) badges.push('不好意思，已读不回');
    if (game.towers.some(t => t.type === 11) && game.towers.some(t => t.type === 12)) badges.push('情绪稳定');
    if (game.towers.some(t => t.type === 10) && game.towers.some(t => t.type === 9)) badges.push('精神状态良好');
    book.badges = [...new Set([...book.badges, ...badges])];
    book.last = { ...entry, stats: game.stats, badges, rank: null };
    book.best = Math.max(book.best, score);
    book.runs++;
    book.pending.push(entry);
    saveBook();
    write(SAVE, null);
  }

  // 只发送固定的一局摘要。请求期间开始下一局，旧响应也不能覆盖新存档。
  function send(entry) {
    if (sending.has(entry.id)) return sending.get(entry.id);
    const task = request(entry).then(data => {
      top = data.top;
      if (book.last?.id === entry.id) book.last.rank = data.rank;
      book.pending = book.pending.filter(e => e.id !== entry.id);
      saveBook();
      return data;
    }).finally(() => sending.delete(entry.id));
    sending.set(entry.id, task);
    return task;
  }
  async function sync() {
    for (const entry of [...book.pending].reverse()) await send(entry);
    return top;
  }
  async function ranking() {
    if (book.pending.length) return sync();
    top = (await request()).top;
    return top;
  }

  return {
    load, discover, settle, sync, ranking, book,
    save: game => write(SAVE, game),
    rename(name) { book.name = name; saveBook(); },
    sound(value) { book.sound = value; saveBook(); },
    get writable() { return writable; },
    get cachedTop() { return top; },
  };
}
