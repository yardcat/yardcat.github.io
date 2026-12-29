import { GARDEN_DISPLAY_KEY, displayOverrides } from '../_shared/garden-display.js';
import { HttpError, json, readJson } from '../_shared/http.js';
import { updateKv } from '../_shared/kv.js';

// 整座庭院存一个 KV key：风铃、归档、弹幕都是小数组，合在一起省读写次数。
const GARDEN_KEY = 'garden';
const SLOTS = [0, 1, 2, 3, 4, 5];
// 与前端 tree/chime-art.js 的造型表保持一致；认不出的样式一律当没挑。
const SHAPES = [
  'bell', 'tube', 'shell', 'star', 'ceramic', 'crystal',
  'ginkgo', 'gourd', 'lantern', 'feather', 'pinwheel', 'lily', 'fish', 'moon',
  'classic', 'orb', 'drop', 'fan',
];
const ARCHIVE_LIMIT = 30;
export const BARRAGE_LIMIT = 100;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function blank() {
  return { plantedAt: Date.now(), revision: 0, chimes: [], archive: [], barrage: [] };
}

function normalize(data) {
  return {
    plantedAt: Number(data.plantedAt) || Date.now(),
    revision: Number(data.revision) || 0,
    chimes: Array.isArray(data.chimes) ? data.chimes : [],
    archive: Array.isArray(data.archive) ? data.archive : [],
    barrage: Array.isArray(data.barrage) ? data.barrage.slice(0, BARRAGE_LIMIT) : [],
  };
}

export async function readGarden(kv) {
  const data = await kv.get(GARDEN_KEY, 'json');
  if (data) return normalize(data);
  return updateGarden(kv, () => ({}));
}

// 风铃和弹幕共用一个 key，必须在同一个队列里完成读、改、写。
export function updateGarden(kv, change) {
  return updateKv(kv, GARDEN_KEY, stored => {
    const data = stored ? normalize(stored) : blank();
    const { patch, result } = change(data);
    const next = patch ? { ...data, ...patch, revision: data.revision + 1 } : data;
    return { value: patch || !stored ? next : undefined, result: result ?? next };
  });
}

function snapshot(data) {
  return {
    plantedAt: data.plantedAt,
    revision: data.revision,
    chimes: data.chimes,
    archive: data.archive,
  };
}

function readShape(value) {
  return typeof value === 'string' && SHAPES.includes(value) ? value : null;
}

function readCaption(text) {
  const caption = typeof text === 'string' ? text.trim() : '';
  if (!caption || Array.from(caption).length > 6 || /[\u0000-\u001f\u007f]/u.test(caption)) {
    throw new HttpError(400, '请输入 1–6 个字的风铃文字。');
  }
  return caption;
}

function readOwner(value) {
  return typeof value === 'string' && UUID.test(value) ? value : null;
}

// 谁挂的谁才能改/取；老数据没有 owner 的，任何人都能动。
function assertOwned(chime, owner, action) {
  if (chime.owner && chime.owner !== owner) {
    throw new HttpError(403, `只有挂上这只风铃的访客可以${action}。`);
  }
}

function hang(data, id, caption, shape, owner) {
  if (data.chimes.some(entry => entry.id === id)) {
    return {};
  }
  const used = new Set(data.chimes.map(entry => entry.slot));
  const slot = SLOTS.find(candidate => !used.has(candidate));
  if (slot === undefined) {
    return { result: { status: 409, body: { ...snapshot(data), error: '枝头已经挂满六只风铃。' } } };
  }
  const chime = { id, slot, text: caption, hungAt: Date.now() };
  if (shape) chime.shape = shape;
  if (owner) chime.owner = owner;
  return { patch: { chimes: [...data.chimes, chime] } };
}

function edit(data, id, caption, shape, owner) {
  const index = data.chimes.findIndex(entry => entry.id === id);
  if (index < 0) throw new HttpError(404, '没有找到这只风铃。');
  const chime = data.chimes[index];
  assertOwned(chime, owner, '修改它');
  const updated = { ...chime, text: caption };
  if (shape) updated.shape = shape;
  else delete updated.shape;
  const chimes = data.chimes.map((entry, at) => (at === index ? updated : entry));
  return { patch: { chimes } };
}

function remove(data, id, owner) {
  const chime = data.chimes.find(entry => entry.id === id);
  if (!chime) throw new HttpError(404, '没有找到这只风铃。');
  assertOwned(chime, owner, '取下它');
  const chimes = data.chimes.filter(entry => entry.id !== id);
  const archived = { id: chime.id, text: chime.text, archivedAt: Date.now() };
  if (chime.hungAt) archived.hungAt = chime.hungAt;
  const archive = [archived, ...data.archive.filter(entry => entry.id !== chime.id)].slice(0, ARCHIVE_LIMIT);
  return { patch: { chimes, archive } };
}

// 展示文案随庭院和弹幕一起取回，配置读取失败时仍能正常打开小院。
export async function readFeed(kv) {
  const [data, display] = await Promise.all([
    readGarden(kv),
    kv.get(GARDEN_DISPLAY_KEY, 'json').then(displayOverrides).catch(error => {
      console.error('读取小院展示配置失败', error);
    }),
  ]);
  return { ...snapshot(data), messages: data.barrage, display, serverTime: Date.now() };
}

export async function onRequest({ request, kv }) {
  try {
    if (request.method === 'GET') {
      const withBarrage = ['barrage', 'all'].includes(new URL(request.url).searchParams.get('with'));
      return json(withBarrage ? await readFeed(kv) : snapshot(await readGarden(kv)));
    }

    if (request.method !== 'POST') {
      return json({ error: '不支持此请求方法。' }, 405, { Allow: 'GET, POST' });
    }

    const { action, id, text, shape, ownerKey } = await readJson(request, '请输入庭院操作。');
    if (typeof id !== 'string' || !UUID.test(id)) {
      throw new HttpError(400, '无法识别这次操作，请重试。');
    }
    const owner = readOwner(ownerKey);
    const next = await updateGarden(kv, data => {
      if (action === 'hang') return hang(data, id, readCaption(text), readShape(shape), owner);
      if (action === 'edit') return edit(data, id, readCaption(text), readShape(shape), owner);
      if (action === 'remove') return remove(data, id, owner);
      throw new HttpError(400, '不支持这项庭院操作。');
    });
    return json(next.body ?? snapshot(next), next.status ?? 200);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    console.error('garden failed', error);
    return json({ error: '庭院暂时无法保存或读取，请稍后重试。' }, 503);
  }
}
