import { summary, towers, waves, difficulties, SHOP_SIZE } from './rules.mjs?v=0.4.0';
import { points } from './score.mjs?v=1.0.0';

const SAVE = 'teacher-td:round:v3';
const BOOK = 'teacher-td:book:v1';
const API = '/api/teacher/leaderboard';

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
    pending: [], best: 0, runs: 0, badges: [], last: null,
  };
  book.threeStars ??= [];
  book.unlocked ??= 1;
  const saveBook = () => write(BOOK, book);
  saveBook();
  let top = null;
  const sending = new Map();

  function load() {
    const game = read(SAVE);
    try {
      if (!game || game.id === book.last?.id || !waves[game.wave] || !game.minutes
        || !difficulties[game.difficulty - 1] || game.difficulty > book.unlocked
        || !['ready', 'battle'].includes(game.phase) || !Number.isInteger(game.coins)
        || game.cards?.length !== SHOP_SIZE || !Array.isArray(game.bench)
        || (game.phase === 'battle' && (!game.fight?.path || !game.fight.milestones))) return null;
      return game;
    } catch { return null; }
  }

  function discover(type) {
    if (book.threeStars.includes(type)) return;
    book.threeStars.push(type);
    if (book.threeStars.length === towers.length) book.badges.push('群英荟萃');
    saveBook();
  }

  function settle(game) {
    if (book.last?.id === game.id) return;
    const result = summary(game);
    const score = points(result);
    const entry = { ...result, score, name: book.name };
    const badges = [];
    const passed = game.phase === 'won';
    const unlocked = passed && game.difficulty === book.unlocked && book.unlocked < difficulties.length;
    if (unlocked) book.unlocked++;
    if (passed && game.difficulty === difficulties.length) badges.push('巅峰守校人');
    if (entry.cleared === 12) {
      badges.push('准点下班');
      if (!entry.heroes) badges.push('人民教师的基本素养');
      if (entry.minutes === 15) badges.push('全校放假');
    }
    if (game.stats.notes >= 10) badges.push('教育闭环');
    if (game.stats.fullCoverage) badges.push('校园规划大师');
    if (game.stats.cooks && !game.stats.shaken && entry.cleared === 12) badges.push('祖传手艺失灵');
    if (game.stats.danced >= 5) badges.push('社区终于安静了');
    if (game.stats.fastBoss) badges.push('不好意思，已读不回');
    if (game.towers.some(t => t.type === 0) && game.towers.some(t => t.type === 1)) badges.push('诗酒趁年华');
    if (game.towers.some(t => t.type === 5) && game.towers.some(t => t.type === 11)) badges.push('五虎同袍');
    book.badges = [...new Set([...book.badges, ...badges])];
    book.last = { ...entry, difficulty: game.difficulty, unlocked, stats: game.stats, badges, rank: null };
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
