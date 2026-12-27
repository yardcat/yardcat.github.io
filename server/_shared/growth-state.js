import { seasonIndex } from '../../tree/season-schedule.mjs';
import { PET_IDS, BOND_GAIN, BOND_MARKS, XP, gardenDay, levelOf } from '../../tree/growth-rules.mjs';
import { TREASURE_COIN_LIMIT } from './store.js';
import { applyActivity, readActivities } from './garden-activities.js';
import { readSurvival } from './survival-state.js';
import { readFarm } from '../../tree/farm-rules.mjs';
import { readKitchen } from '../../tree/kitchen-rules.mjs';
import { readEstate } from '../../tree/estate-rules.mjs';
import { readEntertainment } from '../../tree/entertainment-rules.mjs';
import { readFishing } from '../../tree/fishing-rules.mjs';
import { computeStats } from '../../tree/survival-rules.mjs';

const gifts = { dog: 'bone', cat: 'shell', panda: 'pebble', capybara: 'old-coin', otter: 'glass' };
const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0;

// 以当天第一次进院时的时段、季节和库存选心愿。之后换设备、买东西都不换题。
function dailyWishes(state, swing, now, day) {
  const season = seasonIndex(now);
  const offset = Math.floor((now + 8 * 3600000) / 86400000) + season;
  const pet = PET_IDS[offset % PET_IDS.length];
  const hour = new Date(now + 8 * 3600000).getUTCHours();
  const treat = hour >= 18 || hour < 6 ? 'fireworks' : 'milk-tea';
  const available = state.digs > 0 || now - state.digRefilledAt >= 3600000;
  const second = state.goods?.[treat] ? treat : state.goods?.dogfood && pet !== 'dog' ? 'dogfood'
    : available ? 'dig' : PET_IDS[(offset + 2) % PET_IDS.length];
  const g = state.growth;
  const choices = [second, 'tree', 'explore'];
  if (g?.built?.plot && !g.plot?.stage) choices.push('plot');
  if (g?.friends?.['liu-suifeng']?.affinity) choices.push('visit');
  const wishes = [pet, g?.treeCare ? choices[offset % choices.length] : second];
  if (swing.ride && gardenDay(swing.ride) < day) wishes.push('swing');
  return { day, season, wishes, done: [], care: [], visited: false };
}

export function readGrowth(state, now) {
  const saved = state.growth ?? {};
  const bonds = Object.fromEntries(PET_IDS.map(id => [id, count(saved.bonds?.[id])]));
  const swing = Object.fromEntries(['plank', 'rope', 'built', 'ride'].map(key => [key, count(saved.swing?.[key])]));
  const day = gardenDay(now);
  // 零点前发出的请求可能在次日写入之后才重读，不能把新的一天倒回去。
  const daily = saved.daily?.day >= day && Array.isArray(saved.daily.wishes)
    ? { ...saved.daily, done: [...(saved.daily.done ?? [])], care: [...(saved.daily.care ?? [])] }
    : dailyWishes(state, swing, now, day);
  daily.activities = [...(daily.activities ?? [])];
  return { xp: count(saved.xp), bonds, swing, daily, memories: [...(saved.memories ?? [])],
    ...readActivities(saved, state.visitorLog),
    survival: readSurvival(saved.survival, now),
    farm: readFarm(saved.farm, now), kitchen: readKitchen(saved.kitchen, now),
    estate: readEstate(saved.estate), entertainment: readEntertainment(saved.entertainment),
    fishing: readFishing(saved.fishing) };
}

// 只操作待提交的快照。扣料、奖励和纪念跟随同一个 revision 保存，冲突时整份丢弃。
export function applyGrowth(state, action, item, now) {
  const growth = state.growth;
  const { daily, swing, bonds, memories } = growth;
  const before = growth.xp;
  const event = {};
  function remember(type, subject, extra = {}) {
    if (memories.some(m => m.type === type && (type === 'first-wish' || m.subject === subject))) return;
    memories.unshift({ type, subject, at: now, ...extra });
  }
  function fulfill(wish, special = false) {
    if (!special && (!daily.wishes.includes(wish) || daily.done.includes(wish))) return;
    if (!special) daily.done.push(wish);
    growth.xp += special ? XP.ride : XP.wish;
    event.wish = wish;
    remember('first-wish', wish);
  }
  function care(pet, activity) {
    const key = pet + ':' + activity;
    if (daily.care.includes(key)) return;
    daily.care.push(key);
    growth.xp += XP.care;
    bonds[pet] += BOND_GAIN;
    event.pet = pet;
    remember('first-care', pet);
    fulfill(pet);
    const gift = gifts[pet];
    if (bonds[pet] >= BOND_MARKS[4] && !memories.some(m => m.type === 'pet-gift' && m.subject === pet)
        && (state.items[gift] ?? 0) < TREASURE_COIN_LIMIT) {
      state.items[gift] = (state.items[gift] ?? 0) + 1;
      remember('pet-gift', pet, { gift });
      event.gift = gift;
    }
    if (bonds[pet] >= BOND_MARKS[5]) remember('close-friend', pet);
  }

  if (action === 'growth') {
    if (item?.kind === 'care' || item?.kind === 'ride') {
      if (item.day !== daily.day) return { error: '已经是新的一天了，看看沙沙今天的心愿吧。' };
      if (item.kind === 'care') {
        if (!PET_IDS.includes(item.pet) || !['pat', 'play'].includes(item.activity)) return { error: '找不到这个陪伴动作。' };
        care(item.pet, item.activity);
      } else {
        if (!swing.built || growth.hidden.includes('swing')) return { error: '先把柳树下的秋千挂起来吧。' };
        if (!swing.ride) {
          swing.ride = now;
          remember('first-ride', 'swing');
          fulfill('swing', true);
        } else fulfill('swing');
      }
    } else if (item?.kind === 'prepare' && ['plank', 'rope'].includes(item.part)) {
      if (!swing.built && !swing[item.part]) {
        swing[item.part] = now;
        growth.xp += XP.prepare;
      }
    } else if (item?.kind === 'build') {
      if (!swing.plank || !swing.rope) return { error: '还要备齐木板和绳子，秋千才能挂稳。' };
      if (!swing.built) {
        swing.built = now;
        growth.xp += XP.build;
        remember('built', 'swing');
      }
    } else {
      const error = applyActivity(state, item ?? {}, now, event, remember, fulfill, care);
      if (error) return { error };
    }
  } else if (action === 'dig') fulfill('dig');
  else if (action === 'use') {
    // 道具只在宝箱实际核销后生效，调试预览和客户端自报都不能完成。
    if (item === 'dogfood') care('dog', 'pat');
    if (item === 'shasha-call') {
      const guard = growth.survival;
      const { maxHp, maxMana } = computeStats(guard);
      const hp = Math.min(maxHp - guard.hp, Math.ceil(maxHp / 2));
      const mana = Math.min(maxMana - guard.mana, Math.ceil(maxMana / 2));
      guard.hp += hp;
      guard.mana += mana;
      event.message = hp || mana ? `柳随风回复 ${hp} 点生命、${mana} 点法力。` : '柳随风的生命和法力已满。';
    }
    fulfill(item);
  } else if (action === 'claim-visitor' && !daily.visited) {
    daily.visited = true;
    growth.xp += XP.visit;
  }

  if (growth.xp === before && !event.message && !event.gain) return {};
  event.xp = growth.xp - before;
  if (levelOf(growth.xp) > levelOf(before)) {
    event.level = levelOf(growth.xp);
    remember('level', event.level);
  }
  return { event };
}
