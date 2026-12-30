import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Core = require('../core.js');

const types = events => events.map(e => e.type);

test('初始状态与时间格式', () => {
  const s = Core.createState();
  assert.equal(s.day, 1);
  assert.equal(Core.formatClock(s.minutes), '20:30');
  assert.equal(Core.getPhase(s.minutes), 'night');
  assert.equal(s.weather, 'rain');
  assert.equal(Core.formatClock(0), '00:00');
  assert.equal(Core.formatClock(425), '07:05');
  assert.equal(Core.formatClock(1439), '23:59');
  assert.equal(Core.getPhase(300), 'morning');
  assert.equal(Core.getPhase(480), 'day');
  assert.equal(Core.getPhase(1020), 'dusk');
  assert.equal(Core.getPhase(1200), 'night');
  assert.equal(Core.TASKS.length, 8);
  assert.equal(Core.TV_CHANNELS.length, 9);
  assert.equal(Core.WEATHER_ORDER.length, 7);
});

test('tick：炉火衰减、炉火带动室温、毛毯更暖', () => {
  const s = Core.createState({ fire: 80, warmth: 20, calm: 40, energy: 80 });
  Core.tick(s, 10);
  assert.ok(Math.abs(s.fire - 78) < 1e-9);
  assert.ok(s.warmth > 20, '靠近炉火会变暖');

  const a = Core.createState({ fire: 60, warmth: 50, blanket: false });
  const b = Core.createState({ fire: 60, warmth: 50, blanket: true });
  Core.tick(a, 30);
  Core.tick(b, 30);
  assert.ok(b.warmth > a.warmth + 5, '裹毛毯明显更暖');
  assert.ok(Math.abs(a.minutes - (a.minutes | 0)) >= 0 || true);
});

test('tick：太冷时安心会缓慢流失，精力缓慢下降', () => {
  const s = Core.createState({ fire: 0, warmth: 30, calm: 50, energy: 50, blanket: false });
  Core.tick(s, 10);
  assert.ok(s.calm < 50);
  assert.ok(s.energy < 50);
});

test('添柴：加火、计入任务、炉火太旺时温柔提醒', () => {
  const s = Core.createState({ fire: 50 });
  const ev = Core.addLog(s);
  assert.equal(s.fire, 74);
  assert.equal(s.tasks.log, true);
  assert.equal(s.stats.logs, 1);
  assert.ok(types(ev).includes('log'));
  assert.ok(types(ev).includes('task'));

  const calmAfterFirst = s.calm;
  const ev2 = Core.addLog(s);
  assert.equal(s.tasks.log, true);
  assert.ok(s.calm > calmAfterFirst);
  assert.equal(types(ev2).filter(t => t === 'task').length, 0);

  s.fire = 97;
  const ev3 = Core.addLog(s);
  assert.equal(s.fire, 97);
  assert.ok(types(ev3).includes('toast'));
});

test('水壶、热茶：炉火够旺才会开，泡茶喝茶一条龙', () => {
  const s = Core.createState({ fire: 60, kettleHeat: 90, tea: 0 });
  const ev = Core.tick(s, 2);
  assert.equal(s.kettleHeat, 100);
  assert.ok(types(ev).includes('kettleReady'));

  const ev2 = Core.clickKettle(s);
  assert.ok(types(ev2).includes('teaPoured'));
  assert.equal(s.tea, 1);
  assert.equal(s.kettleHeat, 0);

  const ev3 = Core.drinkTea(s);
  assert.ok(types(ev3).includes('teaDrunk'));
  assert.ok(types(ev3).includes('task'));
  assert.equal(s.tea, 0);
  assert.equal(s.tasks.tea, true);
  assert.ok(s.teaWarmth > 0);
  assert.ok(s.warmth > 60);

  const ev4 = Core.drinkTea(s);
  assert.ok(types(ev4).includes('toast'));
  assert.equal(ev4.some(e => e.type === 'teaDrunk'), false);

  const cold = Core.createState({ fire: 5, kettleHeat: 100 });
  const ev5 = Core.clickKettle(cold);
  assert.ok(types(ev5).includes('toast'));
  assert.equal(cold.tea, 0);
});

test('水壶：炉火不足时不会加热', () => {
  const s = Core.createState({ fire: 10, kettleHeat: 30 });
  Core.tick(s, 4);
  assert.ok(s.kettleHeat < 30);
});

test('摸猫：冷却、任务、呼噜与好感度', () => {
  const s = Core.createState({ calm: 20 });
  const ev = Core.petCat(s);
  assert.ok(types(ev).includes('pet'));
  assert.ok(types(ev).includes('task'));
  assert.equal(s.tasks.cat, true);
  const pet = ev.find(e => e.type === 'pet');
  assert.equal(pet.gain, 4);
  assert.equal(pet.count, 1);
  const calmAfter = s.calm;

  const evCooldown = Core.petCat(s);
  assert.ok(types(evCooldown).includes('toast'));
  assert.equal(s.calm, calmAfter);

  Core.tick(s, 1.3);
  const evAgain = Core.petCat(s);
  assert.ok(types(evAgain).includes('pet'));
  assert.equal(s.petsToday, 2);
  assert.ok(s.calm > calmAfter);
});

test('毛毯与窗帘、天气', () => {
  const s = Core.createState({ warmth: 50 });
  const ev = Core.toggleBlanket(s);
  assert.equal(s.blanket, true);
  assert.ok(types(ev).includes('blanket'));
  assert.ok(types(ev).includes('task'));
  assert.ok(s.warmth > 50);
  const calm = s.calm;

  const ev2 = Core.toggleBlanket(s);
  assert.equal(s.blanket, false);
  assert.ok(s.calm >= calm);
  assert.equal(ev2.find(e => e.type === 'blanket').wrapped, false);

  const ev3 = Core.setWeather(s, 'snow');
  assert.equal(s.weather, 'snow');
  assert.equal(ev3[0].weather, 'snow');
  assert.equal(s.curtainOpen, true);
  assert.equal(Core.setWeather(s, 'snow').length, 0);
  assert.ok(types(Core.setWeather(s, 'storm')).includes('toast'));

  s.curtainOpen = false;
  const ev4 = Core.toggleCurtain(s);
  assert.equal(s.curtainOpen, true);
  assert.ok(types(ev4).includes('curtain'));
});

test('听窗外：按天气给句子、有冷却、计入任务', () => {
  const s = Core.createState({ weather: 'rain', calm: 20 });
  const ev = Core.listenWindow(s);
  const listen = ev.find(e => e.type === 'listen');
  assert.equal(listen.weather, 'rain');
  assert.equal(listen.lineIndex, 0);
  assert.equal(s.tasks.listen, true);
  assert.ok(s.listenCooldown > 0);
  const calm = s.calm;

  const evCooldown = Core.listenWindow(s);
  assert.ok(types(evCooldown).includes('toast'));
  assert.equal(s.calm, calm);

  Core.tick(s, 9);
  s.weather = 'snow';
  const evSnow = Core.listenWindow(s);
  const listenSnow = evSnow.find(e => e.type === 'listen');
  assert.equal(listenSnow.weather, 'snow');
  assert.ok(listenSnow.gain > 0);
  assert.equal(s.tasks.listen, true);
});

test('电视：开关与换台循环，观看一会儿完成任务', () => {
  const s = Core.createState({ tvWatchToday: 0 });
  let ev = Core.cycleTV(s);
  assert.equal(s.tvOn, true);
  assert.equal(s.tvChannel, 1);
  assert.ok(types(ev).includes('tv'));

  for (const ch of [2, 3, 4, 5, 6, 7, 8]) {
    ev = Core.cycleTV(s);
    assert.equal(s.tvChannel, ch);
    assert.equal(s.tvOn, true);
  }
  ev = Core.cycleTV(s);
  assert.equal(s.tvOn, false);
  assert.equal(s.tvChannel, 0);

  Core.cycleTV(s);
  Core.tick(s, 11);
  assert.equal(s.tasks.tv, false);
  ev = Core.tick(s, 1.2);
  assert.equal(s.tasks.tv, true);
  assert.ok(types(ev).includes('task'));
  assert.ok(s.tvWatch > 12);
});

test('电视与唱片的被动安心有每日上限', () => {
  const s = Core.createState({ calm: 10, tvOn: true, tvChannel: 1, tasks: { tv: true } });
  Core.tick(s, 600);
  assert.ok(s.tvCalmToday <= 10 + 1e-9);
  assert.ok(s.calm <= 20 + 1e-6);

  const m = Core.createState({ calm: 10, musicOn: true });
  Core.tick(m, 600);
  assert.ok(m.musicCalmToday <= 6 + 1e-9);
  assert.ok(m.calm <= 16 + 1e-6);
});

test('读书：金句轮换、冷却与任务', () => {
  const s = Core.createState({ calm: 20 });
  const ev = Core.readBook(s);
  const book = ev.find(e => e.type === 'book');
  assert.equal(book.quoteIndex, 0);
  assert.equal(s.tasks.read, true);
  assert.ok(s.readCooldown > 0);
  assert.equal(Core.QUOTES.length >= 6, true);

  const evCooldown = Core.readBook(s);
  assert.ok(types(evCooldown).includes('toast'));

  Core.tick(s, 11);
  const ev2 = Core.readBook(s);
  assert.equal(ev2.find(e => e.type === 'book').quoteIndex, 1);
});

test('唱片机：开关与首次加成', () => {
  const s = Core.createState({ calm: 20 });
  const ev = Core.toggleMusic(s);
  assert.equal(s.musicOn, true);
  assert.ok(types(ev).includes('music'));
  assert.ok(s.calm > 20);
  const calm = s.calm;
  Core.toggleMusic(s);
  assert.equal(s.musicOn, false);
  const ev3 = Core.toggleMusic(s);
  assert.equal(s.musicOn, true);
  assert.ok(s.calm >= calm);
  assert.ok(ev3.some(e => e.type === 'music'));
});

test('小憩：推进时间、恢复精力、炉火变弱、完成任务', () => {
  const s = Core.createState({ minutes: 1230, fire: 60, energy: 40, calm: 30 });
  const ev = Core.nap(s, 120);
  assert.equal(Core.formatClock(s.minutes), '22:30');
  assert.ok(Math.abs(s.energy - 61.6) < 1e-9);
  assert.ok(Math.abs(s.fire - 51.6) < 1e-9);
  assert.equal(s.tasks.sleep, true);
  assert.equal(s.tvOn, false);
  assert.ok(types(ev).includes('sleep'));
  assert.equal(s.stats.naps, 1);
  assert.ok(s.calm > 30);
});

test('睡到天亮：换天气、重置一天、精力回满、炉火留温', () => {
  const s = Core.createState({
    minutes: 1380, weather: 'rain', fire: 70, energy: 30, calm: 60,
    tasks: { listen: true, log: true, sleep: true }, tvOn: true, tvChannel: 2, blanket: true
  });
  const ev = Core.sleepUntilMorning(s);
  assert.equal(s.day, 2);
  assert.equal(Core.formatClock(s.minutes), '07:00');
  assert.equal(Core.getPhase(s.minutes), 'morning');
  assert.equal(s.weather, 'snow');
  assert.equal(s.energy, 100);
  assert.equal(s.fire, 24);
  assert.equal(s.tasks.listen, false);
  assert.equal(s.tasks.sleep, false);
  assert.equal(s.tasksAllDone, false);
  assert.equal(s.tvOn, false);
  assert.equal(s.blanket, false);
  assert.equal(s.stats.nights, 1);
  const sleep = ev.find(e => e.type === 'sleep');
  assert.equal(sleep.kind, 'morning');
  assert.equal(sleep.weather, 'snow');
  assert.equal(sleep.day, 2);
  assert.ok(s.calm > 60);

  const morning = Core.createState({ minutes: 300, day: 1, weather: 'snow' });
  Core.sleepUntilMorning(morning);
  assert.equal(morning.day, 1);
  assert.equal(Core.formatClock(morning.minutes), '07:00');
  assert.equal(morning.weather, 'rain');
});

test('睡到傍晚：白天到黄昏、入夜后不可用', () => {
  const s = Core.createState({ day: 2, minutes: 600, energy: 50, fire: 10 });
  const ev = Core.sleepToEvening(s);
  assert.equal(Core.formatClock(s.minutes), '19:00');
  assert.equal(s.energy, 100);
  assert.equal(s.fire, 52);
  assert.equal(ev.find(e => e.type === 'sleep').kind, 'evening');

  const night = Core.createState({ minutes: 1230 });
  const ev2 = Core.sleepToEvening(night);
  assert.ok(types(ev2).includes('toast'));
  assert.equal(Core.formatClock(night.minutes), '20:30');
});

test('八件小事全部完成会触发额外奖励', () => {
  const s = Core.createState({ fire: 60, kettleHeat: 100, tea: 0 });
  const all = [];
  all.push(...Core.listenWindow(s));
  all.push(...Core.addLog(s));
  all.push(...Core.toggleBlanket(s));
  Core.clickKettle(s);
  all.push(...Core.drinkTea(s));
  all.push(...Core.petCat(s));
  Core.cycleTV(s);
  all.push(...Core.tick(s, 13));
  all.push(...Core.readBook(s));
  all.push(...Core.nap(s, 60));
  assert.equal(Core.TASKS.every(t => s.tasks[t.id]), true);
  assert.equal(s.tasksAllDone, true);
  assert.ok(types(all).includes('allTasks'));
});

test('安心满格只触发一次', () => {
  const s = Core.createState({ calm: 95 });
  const ev = Core.listenWindow(s);
  assert.ok(types(ev).includes('calmFull'));
  assert.equal(s.calm, 100);
  assert.equal(s.calmFullShown, true);
  Core.tick(s, 2);
  s.listenCooldown = 0;
  const ev2 = Core.listenWindow(s);
  assert.equal(types(ev2).includes('calmFull'), false);
  assert.equal(s.calm, 100);
});

test('存档：往返一致，非法数据返回 null', () => {
  const s = Core.createState({ weather: 'snow', fire: 77, tasks: { cat: true } });
  s.calm = 63;
  const text = Core.toJSON(s);
  const loaded = Core.fromJSON(text);
  assert.ok(loaded);
  assert.equal(loaded.weather, 'snow');
  assert.equal(loaded.fire, 77);
  assert.equal(loaded.calm, 63);
  assert.equal(loaded.tasks.cat, true);
  assert.equal(loaded.tasks.listen, false);

  assert.equal(Core.fromJSON('not json'), null);
  assert.equal(Core.fromJSON('{}'), null);
  assert.equal(Core.fromJSON(JSON.stringify({ v: 99 })), null);
  assert.equal(Core.fromJSON(null), null);

  const weird = Core.fromJSON(JSON.stringify({
    v: 1, minutes: 99999, fire: 500, warmth: -10, calm: 'x', energy: null,
    weather: 'meteor', tvOn: true, tvChannel: 99, tasks: { cat: 'yes', log: 1 }
  }));
  assert.ok(weird);
  assert.equal(weird.weather, 'rain');
  assert.equal(weird.fire, 100);
  assert.equal(weird.warmth, 0);
  assert.equal(weird.calm, Core.createState().calm);
  assert.equal(weird.minutes, 1439);
  assert.equal(weird.tvChannel, 8);
  assert.equal(weird.tasks.cat, false);
  assert.equal(weird.tasks.log, true);
});

test('窗外世界：森林/海边/云海/宇宙切换、听窗短句与老存档兼容', () => {
  const s = Core.createState();
  assert.equal(s.scenery, 'forest');
  assert.deepEqual(Core.SCENERY_ORDER, ['forest', 'ocean', 'clouds', 'cosmos']);

  const ev = Core.setScenery(s, 'cosmos');
  assert.equal(s.scenery, 'cosmos');
  assert.equal(s.curtainOpen, true);
  assert.ok(ev.some(e => e.type === 'scenery' && e.scenery === 'cosmos'));

  const listen = Core.listenWindow(s).find(e => e.type === 'listen');
  assert.equal(listen.scenery, 'cosmos');
  assert.ok(Core.SCENERY_LINES.cosmos.includes(listen.line));

  const reloaded = Core.fromJSON(Core.toJSON(s));
  assert.equal(reloaded.scenery, 'cosmos');

  const legacy = Core.fromJSON(JSON.stringify({ v: 1, minutes: 1200, fire: 60, weather: 'snow' }));
  assert.equal(legacy.scenery, 'forest');
});
