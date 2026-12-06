import { HttpError, json, readJson } from '../_shared/http.js';
import { resolveKv } from '../_shared/kv.js';

// 整座庭院存一个 KV key：风铃、归档、弹幕都是小数组，合在一起省读写次数。
const GARDEN_KEY = 'garden';
const SLOTS = [0, 1, 2, 3, 4, 5];
// 与前端 tree/chime-art.js 的造型表保持一致；认不出的样式一律当没挑。
const SHAPES = [
  'bell', 'tube', 'shell', 'star', 'ceramic', 'crystal',
  'ginkgo', 'gourd', 'lantern', 'feather', 'pinwheel', 'lily', 'fish', 'moon',
  'classic', 'orb', 'drop', 'fan',
];
const BARRAGE_LIMIT = 50;
const ARCHIVE_LIMIT = 30;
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
    barrage: Array.isArray(data.barrage) ? data.barrage : [],
  };
}

async function readGarden(kv) {
  const data = await kv.get(GARDEN_KEY, 'json');
  if (!data) {
    const init = blank();
    await kv.put(GARDEN_KEY, JSON.stringify(init));
    return init;
  }
  return normalize(data);
}

// KV 没有原子 CAS：同一节点写完立即可读，2 个用户的场景下读-改-写足够。
async function commit(kv, data, patch) {
  const next = { ...data, ...patch, revision: data.revision + 1 };
  await kv.put(GARDEN_KEY, JSON.stringify(next));
  return next;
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

async function hang(kv, data, id, caption, shape, owner) {
  if (data.chimes.some(entry => entry.id === id)) {
    return { status: 200, body: snapshot(data) };
  }
  const used = new Set(data.chimes.map(entry => entry.slot));
  const slot = SLOTS.find(candidate => !used.has(candidate));
  if (slot === undefined) {
    return { status: 409, body: { ...snapshot(data), error: '枝头已经挂满六只风铃。' } };
  }
  const chime = { id, slot, text: caption };
  if (shape) chime.shape = shape;
  if (owner) chime.owner = owner;
  const next = await commit(kv, data, { chimes: [...data.chimes, chime] });
  return { status: 200, body: snapshot(next) };
}

async function edit(kv, data, id, caption, shape, owner) {
  const index = data.chimes.findIndex(entry => entry.id === id);
  if (index < 0) throw new HttpError(404, '没有找到这只风铃。');
  const chime = data.chimes[index];
  assertOwned(chime, owner, '修改它');
  const updated = { ...chime, text: caption };
  if (shape) updated.shape = shape;
  else delete updated.shape;
  const chimes = data.chimes.map((entry, at) => (at === index ? updated : entry));
  const next = await commit(kv, data, { chimes });
  return { status: 200, body: snapshot(next) };
}

async function remove(kv, data, id, owner) {
  const chime = data.chimes.find(entry => entry.id === id);
  if (!chime) throw new HttpError(404, '没有找到这只风铃。');
  assertOwned(chime, owner, '取下它');
  const chimes = data.chimes.filter(entry => entry.id !== id);
  const archived = { id: chime.id, text: chime.text, archivedAt: Date.now() };
  const archive = [archived, ...data.archive.filter(entry => entry.id !== chime.id)].slice(0, ARCHIVE_LIMIT);
  const next = await commit(kv, data, { chimes, archive });
  return { status: 200, body: snapshot(next) };
}

// 庭院 + 弹幕一次取回，首屏只发一个请求。
export async function readFeed(kv) {
  const data = await readGarden(kv);
  return { ...snapshot(data), messages: data.barrage, serverTime: Date.now() };
}

export async function onRequest(context) {
  const { request, env } = context;
  const kv = resolveKv(env);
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
    const data = await readGarden(kv);
    const owner = readOwner(ownerKey);

    if (action === 'hang') {
      const result = await hang(kv, data, id, readCaption(text), readShape(shape), owner);
      return json(result.body, result.status);
    }
    if (action === 'edit') {
      const result = await edit(kv, data, id, readCaption(text), readShape(shape), owner);
      return json(result.body, result.status);
    }
    if (action === 'remove') {
      const result = await remove(kv, data, id, owner);
      return json(result.body, result.status);
    }
    throw new HttpError(400, '不支持这项庭院操作。');
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    console.error('garden failed', error);
    return json({ error: '庭院暂时无法保存或读取，请稍后重试。' }, 503);
  }
}
