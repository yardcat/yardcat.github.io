const { rest } = require('./db');
const { HttpError, isJson, readJson } = require('./http');

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const SLOTS = [0, 1, 2, 3, 4, 5];
// 与前端 tree/chime-art.js 的造型表保持一致；认不出的样式一律当没挑。
const SHAPES = [
  'bell', 'tube', 'shell', 'star', 'ceramic', 'crystal',
  'ginkgo', 'gourd', 'lantern', 'feather', 'pinwheel', 'lily', 'fish', 'moon',
  'classic', 'orb', 'drop', 'fan',
];
// 弹幕不设过期，永远返回最新的 50 条。
const BARRAGE_LIMIT = 50;

// shape 列可能还没迁移（undefined_column），迁移前后都要能读写。
const MISSING_COLUMN = '42703';

function readShape(value) {
  return typeof value === 'string' && SHAPES.includes(value) ? value : null;
}

function toChime(row) {
  const chime = { id: row.id, slot: Number(row.slot), text: row.text };
  const shape = readShape(row.shape);
  if (shape) chime.shape = shape;
  if (row.protected !== undefined) chime.protected = row.protected;
  return chime;
}

function toBarrage(row) {
  return { id: row.id, text: row.text, createdAt: Number(row.created_at) };
}

async function readSnapshot() {
  const garden = rest('/garden?select=planted_at,waters,revision&id=eq.1&limit=1');
  try {
    const [gardenRows, chimeRows, archiveRows] = await Promise.all([
      garden,
      rest('/garden_chimes?select=id,slot,text,shape,owner_key&order=slot.asc'),
      rest('/garden_chime_archive?select=id,text,archived_at&order=archived_at.desc,id&limit=30'),
    ]);
    return {
      ...toSnapshot(gardenRows, chimeRows.map(row => ({ ...row, protected: Boolean(row.owner_key) }))),
      archive: archiveRows.map(row => ({ id: row.id, text: row.text, archivedAt: Number(row.archived_at) })),
    };
  } catch (error) {
    if (!['42703', '42P01', 'PGRST204', 'PGRST205'].includes(error.code)) throw error;
    const [legacyRows, legacyChimes] = await Promise.all([
      garden,
      rest('/garden_chimes?select=*&order=slot.asc'),
    ]);
    return toSnapshot(legacyRows, legacyChimes);
  }
}

function toSnapshot(gardenRows, chimeRows) {

  const row = Array.isArray(gardenRows) ? gardenRows[0] : null;
  if (!row) throw new Error('garden 初始行不存在，请先执行 sql/0001_init.sql');

  return {
    plantedAt: Number(row.planted_at),
    waters: Number(row.waters),
    revision: Number(row.revision),
    chimes: Array.isArray(chimeRows) ? chimeRows.map(toChime) : [],
  };
}

async function readBarrage() {
  const rows = await rest(
    `/garden_barrage?select=id,text,created_at&order=created_at.desc&limit=${BARRAGE_LIMIT}`,
  );
  return (Array.isArray(rows) ? rows : []).map(toBarrage);
}

// 庭院 + 弹幕一次取回，页面轮询只发一个请求。
async function readFeed() {
  const [snapshot, messages] = await Promise.all([readSnapshot(), readBarrage()]);
  return { ...snapshot, messages, serverTime: Date.now() };
}

function readCaption(text) {
  const caption = typeof text === 'string' ? text.trim() : '';
  if (!caption || Array.from(caption).length > 6 || /[\u0000-\u001f\u007f]/u.test(caption)) {
    throw new HttpError(400, '请输入 1–6 个字的风铃文字。');
  }
  return caption;
}

async function water(expectedWaters) {
  if (!Number.isSafeInteger(expectedWaters) || expectedWaters < 0) {
    throw new HttpError(400, '请刷新小院后再浇水。');
  }
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const [current] = await rest('/garden?select=waters,revision&id=eq.1&limit=1');
    if (Number(current.waters) !== expectedWaters) break;
    const revision = Number(current.revision);
    const rows = await rest(`/garden?id=eq.1&waters=eq.${expectedWaters}&revision=eq.${revision}&select=waters`, {
      method: 'PATCH',
      body: { waters: expectedWaters + 1, revision: revision + 1 },
      prefer: 'return=representation',
    });
    if (rows.length) return { status: 200, body: await readSnapshot() };
  }
  return { status: 409, body: { ...await readSnapshot(), code: 'water_count_changed', error: '小院刚有变化，请再点一次浇水。' } };
}

async function insertChime(id, slot, caption, shape) {
  const body = shape ? { id, slot, text: caption, shape } : { id, slot, text: caption };
  try {
    await rest('/garden_chimes', { method: 'POST', body, prefer: 'return=minimal' });
  } catch (error) {
    // shape 列还没迁移就退回旧字段，别让挂风铃整个失败。
    if (!shape || error.code !== MISSING_COLUMN) throw error;
    await rest('/garden_chimes', {
      method: 'POST',
      body: { id, slot, text: caption },
      prefer: 'return=minimal',
    });
  }
}

async function hang(id, caption, shape) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const snapshot = await readSnapshot();
    if (snapshot.chimes.some(entry => entry.id === id)) return { status: 200, body: snapshot };
    const used = new Set(snapshot.chimes.map(entry => entry.slot));
    const slot = SLOTS.find(candidate => !used.has(candidate));

    if (slot === undefined) {
      return { status: 409, body: { ...snapshot, error: '枝头已经挂满六只风铃。' } };
    }

    try {
      await insertChime(id, slot, caption, shape);
      return { status: 200, body: await readSnapshot() };
    } catch (error) {
      if (error.status !== 409) throw error;
      // 可能是 id 重放，也可能是 slot 被并发占用。
      const current = await readSnapshot();
      if (current.chimes.some(entry => entry.id === id)) {
        return { status: 200, body: current };
      }
    }
  }
  throw new HttpError(409, '枝头有点挤，请再试一次。');
}

async function hangOwned(id, caption, shape, owner) {
  await rest('/garden_chimes', {
    method: 'POST',
    body: { id, slot: 0, text: caption, shape, owner_key: owner, created_at: Date.now() },
    prefer: 'return=minimal',
  });
  return { status: 200, body: await readSnapshot() };
}

function chimeTarget(id, owner, snapshot) {
  const chime = snapshot.chimes.find(entry => entry.id === id);
  if (!chime) throw new HttpError(404, '没有找到这只风铃。');
  const target = `/garden_chimes?id=eq.${id}&select=id`;
  if (!snapshot.archive) return target;
  if (!chime.protected) return `${target}&owner_key=is.null`;
  if (!owner) throw new HttpError(403, '只有挂上这只风铃的访客可以修改它。');
  return `${target}&owner_key=eq.${owner}`;
}

async function edit(id, caption, shape, owner, snapshot) {
  const target = chimeTarget(id, owner, snapshot);
  const send = body => rest(target, { method: 'PATCH', body, prefer: 'return=representation' });
  let updated;
  try {
    updated = await send({ text: caption, shape });
  } catch (error) {
    if (error.code !== MISSING_COLUMN) throw error;
    updated = await send({ text: caption });
  }
  if (!Array.isArray(updated) || updated.length === 0) {
    throw new HttpError(403, '这只风铃已收起，或你没有修改权限。');
  }
  return { status: 200, body: await readSnapshot() };
}

async function remove(id, owner, snapshot) {
  const deleted = await rest(chimeTarget(id, owner, snapshot), {
    method: 'DELETE',
    prefer: 'return=representation',
  });
  if (!Array.isArray(deleted) || deleted.length === 0) {
    throw new HttpError(403, '这只风铃已收起，或你没有取下权限。');
  }
  return { status: 200, body: await readSnapshot() };
}

async function garden(event) {
  if (event.httpMethod === 'GET') {
    const query = event.queryStringParameters || {};
    const withBarrage = query.with === 'barrage' || query.with === 'all';
    return { status: 200, body: withBarrage ? await readFeed() : await readSnapshot() };
  }

  if (!isJson(event)) throw new HttpError(415, '提交内容必须为 JSON。');

  const { action, id, text, shape, ownerKey, expectedWaters } = readJson(event, '请输入庭院操作。');
  if (action === 'water') return water(expectedWaters);
  if (typeof id !== 'string' || !UUID.test(id)) {
    throw new HttpError(400, '无法识别这次操作，请重试。');
  }

  const owner = typeof ownerKey === 'string' && UUID.test(ownerKey) ? ownerKey : null;
  if (['hang', 'edit', 'remove'].includes(action)) {
    const snapshot = await readSnapshot();
    if (action === 'hang') {
      const caption = readCaption(text);
      if (snapshot.archive && owner) return hangOwned(id, caption, readShape(shape), owner);
      return hang(id, caption, readShape(shape));
    }
    if (action === 'edit') return edit(id, readCaption(text), readShape(shape), owner, snapshot);
    return remove(id, owner, snapshot);
  }

  throw new HttpError(400, '不支持这项庭院操作。');
}

async function barrage(event) {
  const now = Date.now();

  if (event.httpMethod === 'GET') {
    return { status: 200, body: { messages: await readBarrage(), serverTime: now } };
  }

  if (!isJson(event)) throw new HttpError(415, '提交内容必须为 JSON。');

  const { id, text } = readJson(event, '请输入弹幕文字。');
  const message = typeof text === 'string' ? text.trim() : '';
  if (typeof id !== 'string' || !UUID.test(id)) {
    throw new HttpError(400, '无法识别这次发送，请重试。');
  }
  if (!message || Array.from(message).length > 32 || /[\u0000-\u001f\u007f]/u.test(message)) {
    throw new HttpError(400, '请输入 1–32 个字的弹幕。');
  }

  await rest('/garden_barrage', {
    method: 'POST',
    body: { id, text: message, created_at: now },
    prefer: 'resolution=ignore-duplicates,return=minimal',
  });

  const rows = await rest(`/garden_barrage?select=id,text,created_at&id=eq.${encodeURIComponent(id)}&limit=1`);
  const saved = Array.isArray(rows) ? rows[0] : null;
  if (!saved) throw new Error('弹幕写入后未能读回');

  return { status: 201, body: { message: toBarrage(saved), serverTime: now } };
}

module.exports = { garden, barrage };
