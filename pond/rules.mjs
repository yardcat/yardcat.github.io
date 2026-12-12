// 规则同时供共享方塘和本机存档使用。客户端只提交动作，次数与解锁由服务端重算。
export const KOI = [
  { name: '丹霞', kind: '红白', color: '#ef481b', unlock: 0, length: 345, path: [-228, 252, 142, 122, 80, -1.9, 1] },
  { name: '月白', kind: '白金', color: '#ebd7c3', unlock: 0, length: 282, path: [205, 290, 148, 110, 83, 1.28, 1] },
  { name: '金穗', kind: '黄金', color: '#ffb117', unlock: 0, length: 218, path: [308, 130, 84, 112, 95, .95, 1] },
  { name: '小满', kind: '红白', color: '#e5512f', unlock: 0, length: 165, path: [-132, 155, 75, 155, 69, -1.36, 1] },
  { name: '流萤', kind: '黄白', color: '#fac45c', unlock: 0, length: 162, path: [-335, 112, 76, 103, 74, -2.2, 1] },
  { name: '晚照', kind: '红白', color: '#df3517', unlock: 0, length: 195, path: [135, 207, 38, 137, 94, 1.16, 1] },
  { name: '墨雨', kind: '昭和三色', color: '#40424a', unlock: 5, length: 192, path: [0, 316, 176, 185, 113, -1.2, -1] },
  { name: '琥珀', kind: '山吹黄金', color: '#f79117', unlock: 15, length: 173, path: [21, 95, 5, 193, 100, 2, -1] },
];

export const dayNumber = () => Math.floor((Date.now() + 8 * 3600000) / 86400000);
const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0;

export function pondState(raw) {
  const day = dayNumber();
  const today = raw?.day === day ? raw : {};
  return {
    since: Math.min(count(raw?.since) || day, day),
    day,
    feeds: count(raw?.feeds),
    pets: count(raw?.pets),
    meals: Math.min(3, count(today.meals)),
    cat: today.cat === true,
    dog: today.dog === true,
    names: KOI.map((fish, id) => {
      const name = raw?.names?.[id];
      return typeof name === 'string' && name.trim() ? Array.from(name.trim()).slice(0, 8).join('') : fish.name;
    }),
  };
}

export function applyCare(state, { action, id, name }) {
  if (action === 'rename') {
    if (!Number.isInteger(id) || !KOI[id] || KOI[id].unlock > state.feeds + state.pets) return false;
    if (typeof name !== 'string' || !name.trim() || Array.from(name.trim()).length > 8) return false;
    state.names[id] = name.trim();
  } else if (action === 'feed') {
    if (state.meals < 3) {
      state.meals++;
      state.feeds++;
    }
  } else if (action === 'cat' || action === 'dog') {
    if (!state[action]) {
      state[action] = true;
      state.pets++;
    }
  } else return false;
  return true;
}
