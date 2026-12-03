const { pool, withTransaction } = require('./db');
const { HttpError, isJson, readJson } = require('./http');

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const DAY = 24 * 60 * 60 * 1000;

async function readSnapshot(client) {
  const garden = await client.query(
    'SELECT planted_at::double precision AS "plantedAt", waters, revision FROM garden WHERE id = 1',
  );
  const chimes = await client.query('SELECT id, slot, text FROM garden_chimes ORDER BY slot');
  return { ...garden.rows[0], chimes: chimes.rows };
}

async function garden(event) {
  if (event.httpMethod === 'GET') {
    return { status: 200, body: await withTransaction(readSnapshot) };
  }

  if (!isJson(event)) throw new HttpError(415, '提交内容必须为 JSON。');

  const { action, id, text } = readJson(event, '请输入庭院操作。');
  if (typeof id !== 'string' || !UUID.test(id)) {
    throw new HttpError(400, '无法识别这次操作，请重试。');
  }

  let sql;
  let params;

  if (action === 'water') {
    sql = 'INSERT INTO garden_watering (id) VALUES ($1::uuid) ON CONFLICT (id) DO NOTHING';
    params = [id];
  } else if (action === 'hang' || action === 'edit') {
    const caption = typeof text === 'string' ? text.trim() : '';
    if (!caption || Array.from(caption).length > 6 || /[\u0000-\u001f\u007f]/u.test(caption)) {
      throw new HttpError(400, '请输入 1–6 个字的风铃文字。');
    }
    if (action === 'hang') {
      sql = `
        WITH slots(slot) AS (VALUES (0), (1), (2), (3), (4), (5))
        INSERT INTO garden_chimes (id, slot, text)
        SELECT id, slot, text FROM (
          SELECT $1::uuid AS id, slots.slot AS slot, $2::text AS text
          FROM slots
          WHERE NOT EXISTS (SELECT 1 FROM garden_chimes WHERE garden_chimes.slot = slots.slot)
          ORDER BY slots.slot
          LIMIT 1
        ) picked
        ON CONFLICT DO NOTHING`;
      params = [id, caption];
    } else {
      sql = 'UPDATE garden_chimes SET text = $1 WHERE id = $2::uuid';
      params = [caption, id];
    }
  } else {
    throw new HttpError(400, '不支持这项庭院操作。');
  }

  const snapshot = await withTransaction(async client => {
    await client.query(sql, params);
    return readSnapshot(client);
  });

  if (action !== 'water') {
    const chime = snapshot.chimes.find(entry => entry.id === id);
    if (!chime && action === 'hang') {
      return { status: 409, body: { ...snapshot, error: '枝头已经挂满六只风铃。' } };
    }
    if (!chime) throw new HttpError(404, '没有找到这只风铃。');
  }
  return { status: 200, body: snapshot };
}

async function barrage(event) {
  const now = Date.now();

  if (event.httpMethod === 'GET') {
    const { rows } = await pool.query(
      `SELECT id, text, created_at::double precision AS "createdAt" FROM garden_barrage
       WHERE created_at > $1 AND created_at <= $2 ORDER BY random() LIMIT 40`,
      [now - DAY, now],
    );
    return { status: 200, body: { messages: rows, serverTime: now } };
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

  const saved = await withTransaction(async client => {
    await client.query(
      'INSERT INTO garden_barrage (id, text, created_at) VALUES ($1::uuid, $2, $3) ON CONFLICT (id) DO NOTHING',
      [id, message, now],
    );
    const row = await client.query(
      'SELECT id, text, created_at::double precision AS "createdAt" FROM garden_barrage WHERE id = $1::uuid',
      [id],
    );
    return row.rows[0];
  });

  return { status: 201, body: { message: saved, serverTime: now } };
}

module.exports = { garden, barrage };
