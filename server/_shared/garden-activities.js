import {
  ALBUM_LIMITS, CARE, CHAPTERS, EXPLORATIONS, GUESTS, HELP, MATERIALS, PET_GIFTS, PET_IDS,
  RECIPES, SOCIAL, TEXT_LIMITS, entriesThisMonth, isBuilt, levelOf, photoScene, stock, validDay, visible,
} from '../../tree/growth-rules.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';

const has = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);

export function readActivities(saved, log = []) {
  const friends = {};
  for (const id of GUESTS) {
    const f = saved.friends?.[id];
    friends[id] = { affinity: 0, chapter: 0, slot: 0, lastChapterSlot: 0, ...f };
  }
  // 来访记录会分页、裁剪，故事只保留每位客人最近一次的真实时段。
  for (const { id, slot } of log) {
    if (has(friends, id)) friends[id].slot = Math.max(friends[id].slot, slot);
  }
  return {
    materials: { ...saved.materials }, built: { ...saved.built }, hidden: [...(saved.hidden ?? [])],
    plot: { stage: 0, ...saved.plot }, treeCare: saved.treeCare ?? 0,
    collection: { ...saved.collection }, friends, album: [...(saved.album ?? [])],
  };
}

export function publicGrowth(growth, today) {
  return { ...growth, album: growth.album.map(entry => {
    if (entry.type !== 'capsule' || entry.date <= today) return entry;
    return { id: entry.id, type: entry.type, date: entry.date, at: entry.at };
  }) };
}

function addEntry(state, item, now, event) {
  const { type, id, date, text } = item;
  const g = state.growth;
  if (!has(ALBUM_LIMITS, type) || typeof id !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return '这份纪念缺少编号。';
  if (g.album.some(entry => entry.id === id)) return;
  if (entriesThisMonth(g, type) >= ALBUM_LIMITS[type]) return '本月这一册已经写满，下个月再添一笔吧。';
  if (typeof text !== 'string' || (type !== 'photo' && !text.trim()) || [...text].length > TEXT_LIMITS[type]) return '请检查纪念文字的长度。';
  const entry = { type, id, at: now, text: text.trim() };
  if (type === 'photo') {
    if (!['morning', 'noon', 'dusk', 'night'].includes(item.period)) return '请选择合影时段。';
    entry.period = item.period;
    entry.phase = ['flowering', 'fruiting'].includes(item.phase) ? item.phase : 'growing';
    entry.liu = !!item.liu && !!g.friends['liu-suifeng'].slot;
    Object.assign(entry, photoScene(g, state.wardrobe.equipped));
  } else {
    if (!validDay(date) || (type === 'capsule' && date <= g.daily.day)) return '胶囊请约在明天或更晚的日期，纪念日请填写有效日期。';
    entry.date = date;
  }
  g.album.unshift(entry);
  event.message = type === 'capsule' ? '胶囊已埋好，到期后全院可读。' : '已收进全院共享的回忆录。';
}

// 所有材料路径都核对玩家见到的库存版本。扣料只发生在临时快照里，失败时不保存。
export function applyActivity(state, item, now, event, remember, fulfill, care) {
  const g = state.growth;
  const { daily, friends, plot } = g;
  const { id, kind } = item;
  if (item.day !== daily.day) return '日期变了，请同步手记后重试。';
  const once = key => daily.activities.includes(key);
  const bag = id => has(MATERIALS, id) ? g.materials : state.items;
  function spend(cost) {
    if (!Object.keys(cost).length) return;
    if (item.confirm !== state.revision) return '材料有变化，请重新查看用料再确认。';
    if (Object.entries(cost).some(([key, n]) => stock(g, state, key) < n)) return '共用材料还没备齐。';
    for (const [key, n] of Object.entries(cost)) {
      const source = bag(key);
      source[key] -= n;
      if (!source[key]) delete source[key];
    }
  }
  function award(key, xp, gain = {}) {
    if (key) daily.activities.push(key);
    g.xp += xp;
    event.gain = {};
    for (const [name, n] of Object.entries(gain)) {
      const before = stock(g, state, name);
      const after = Math.min(TREASURE_COIN_LIMIT, before + n);
      bag(name)[name] = after;
      if (after > before) event.gain[name] = after - before;
    }
  }
  function collect(key) {
    const entry = g.collection[key];
    g.collection[key] = { first: entry?.first ?? now, last: now, count: (entry?.count ?? 0) + 1 };
    remember('explore', key);
  }

  if (kind === 'album') return addEntry(state, item, now, event);
  if (typeof id !== 'string' || typeof kind !== 'string') return '缺少活动编号。';
  if (kind === 'craft' && has(RECIPES, id)) {
    const recipe = RECIPES[id];
    if (!recipe.repeat && g.built[id]) return;
    if (levelOf(g.xp) < recipe.level) return '还没到制作这件作品的等级。';
    const error = spend(recipe.cost);
    if (error) return error;
    if (!g.built[id]) g.built[id] = now;
    award(null, recipe.repeat ? 5 : 15, recipe.repeat ? { bookmark: 1 } : {});
    remember('craft', id);
    event.message = recipe.name + '做好了。';
    return;
  }
  if (kind === 'display' && (id === 'swing' || has(RECIPES, id)) && id !== 'bookmark') {
    if (!isBuilt(g, id) || typeof item.show !== 'boolean') return '先把这件作品做好吧。';
    if (item.show === visible(g, id)) return;
    g.hidden = item.show ? g.hidden.filter(key => key !== id) : [...g.hidden, id];
    event.message = item.show ? '已在院里摆好。' : '暂时收好啦，随时可以再摆出来。';
    return;
  }
  if (kind === 'plot' && ['pink', 'gold', 'water', 'harvest'].includes(id)) {
    if (!visible(g, 'plot')) return '请先摆出花圃。';
    if (id === 'water') {
      if (plot.stage !== 1) return;
      plot.stage = 2;
      event.message = '幼苗开花了，可以留在院里，也可以采下送人。';
      award(null, 2);
    } else if (id === 'harvest') {
      if (plot.stage !== 2) return;
      plot.stage = 0;
      award(null, 3, { flower: 3 });
      remember('bloom', plot.color);
    } else {
      if (plot.stage || plot.planted === daily.day) return;
      Object.assign(plot, { stage: 1, planted: daily.day, color: id });
      award(null, 2);
      fulfill('plot');
    }
    return;
  }
  const key = kind + ':' + id;
  if (once(key)) return;
  if (kind === 'tree' && has(CARE, id)) {
    if (id === 'wrap' && daily.season !== 0) return '冬天再来围围巾吧。';
    g.treeCare++;
    award(key, 3, CARE[id][1]);
    remember('tree', id);
    fulfill('tree');
    return;
  }
  if (kind === 'explore') {
    const season = EXPLORATIONS[daily.season];
    if (!has(season, id)) return '季节换了，看看当季的河岸吧。';
    collect(id);
    award(key, 4, season[id][1]);
    fulfill('explore');
    return;
  }
  if (kind === 'use-prop' && ['nest', 'bench', 'dock', 'grill', 'sky', 'house'].includes(id)) {
    if (!visible(g, id)) return '请先把设施摆出来。';
    if (id === 'grill') {
      const error = spend({ fruit: 1 });
      if (error) return error;
    }
    award(key, 3, ({ nest: { fruit: 1 }, dock: { pebble: 1 }, sky: { gold: 2 }, house: { wood: 2 } })[id]);
    remember('facility', id);
    return;
  }
  if (kind === 'pet-gift' && PET_IDS.includes(id)) {
    const error = spend({ [PET_GIFTS[id]]: 1 });
    if (error) return error;
    daily.activities.push(key);
    care(id, 'gift');
    return;
  }
  if (kind === 'help' && PET_IDS.includes(id)) {
    if (g.bonds[id] < 200) return '亲密度达到 200 后再来吧。';
    if (id === 'panda') {
      if (plot.stage !== 1 || !visible(g, 'plot')) return '先在花圃里种下花籽吧。';
      plot.stage = 2;
    }
    if (id === 'capybara') {
      // 邀约只解锁叙旧，不伪造整点来访、礼物或委托时段。
      event.message = '柳随风应邀来了，去来客页聊聊天吧。';
    }
    award(key, 3, id === 'otter' && visible(g, 'den') ? { amethyst: 1 } : HELP[id][1]);
    remember('help', id);
    return;
  }
  if (!GUESTS.includes(id)) return '没有这项后院活动。';
  const friend = friends[id];
  if (!friend.slot && !(id === 'liu-suifeng' && once('help:capybara'))) return '这位客人还没有来过。';
  if (has(SOCIAL, kind)) {
    const error = spend(SOCIAL[kind][1]);
    if (error) return error;
    const delta = kind === 'chat' ? 3 : 5;
    friend.affinity += delta;
    award(key, 2);
    event.affinity = delta;
    remember('friend', id);
    if (id === 'liu-suifeng') fulfill('visit');
    return;
  }
  if (kind === 'chapter' && has(CHAPTERS, id)) {
    const steps = CHAPTERS[id];
    if (friend.chapter >= steps.length || friend.slot <= friend.lastChapterSlot || item.chapter !== friend.chapter) return;
    if (item.slot !== friend.slot) return '新一趟来访已记下，请重新查看委托。';
    const [, cost, prop] = steps[friend.chapter];
    if (prop && !visible(g, prop)) return '请先把秋千挂好。';
    const error = spend(cost);
    if (error) return error;
    remember('chapter', id + '/' + friend.chapter);
    friend.lastChapterSlot = friend.slot;
    friend.chapter++;
    friend.affinity += 10;
    award(null, 12);
    event.affinity = 10;
    if (id === 'liu-suifeng') fulfill('visit');
    return;
  }
  return '没有这项后院活动。';
}
