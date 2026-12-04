const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const DAY = 24 * 60 * 60 * 1000;
// 与前端 tree/chime-art.js 的造型表保持一致；认不出的样式一律当没挑。
const SHAPES = [
  'bell', 'tube', 'shell', 'star', 'ceramic', 'crystal',
  'ginkgo', 'gourd', 'lantern', 'feather', 'pinwheel', 'lily', 'fish', 'moon',
  'classic', 'orb', 'drop', 'fan',
];

function v3Snapshot([garden, chimes, archive]) {
  return {
    ...garden.results[0],
    chimes: chimes.results.map(chime => ({ ...chime, protected: Boolean(chime.protected) })),
    archive: archive.results,
  };
}

const ACTIVE = 'SELECT id, slot, text, shape, owner_key IS NOT NULL AS protected FROM garden_chimes ORDER BY slot';
const ARCHIVE = 'SELECT id, text, archived_at AS archivedAt FROM garden_chime_archive ORDER BY archived_at DESC, id LIMIT 30';
const GARDEN = 'SELECT planted_at AS plantedAt, waters, revision FROM garden WHERE id = 1';

async function waterGarden(db, json, expectedWaters, read, snapshot) {
  if (!Number.isSafeInteger(expectedWaters) || expectedWaters < 0) {
    return json({ error: '请刷新小院后再浇水。' }, 400);
  }
  const water = db.prepare('UPDATE garden SET waters = waters + 1, revision = revision + 1 WHERE id = 1 AND waters = ?')
    .bind(expectedWaters);
  const [result, ...reads] = await db.batch([water, ...read]);
  const body = snapshot(reads);
  if (result.meta.changes) return json(body);
  return json({ ...body, code: 'water_count_changed', error: '小院刚有变化，请再点一次浇水。' }, 409);
}

async function gardenV3(request, db, json, readJson, isJson) {
  const read = [GARDEN, ACTIVE, ARCHIVE].map(sql => db.prepare(sql));
  if (request.method === 'GET') {
    const query = new URL(request.url).searchParams.get('with');
    if (query !== 'barrage' && query !== 'all') return json(v3Snapshot(await db.batch(read)));
    const now = Date.now();
    const messages = db.prepare(`SELECT id, text, created_at AS createdAt FROM garden_barrage
      WHERE created_at > ? AND created_at <= ? ORDER BY created_at DESC LIMIT 50`).bind(now - DAY, now);
    const result = await db.batch([...read, messages]);
    return json({ ...v3Snapshot(result), messages: result[3].results, serverTime: now });
  }
  if (!isJson(request)) return json({ error: '提交内容必须为 JSON。' }, 415);
  const payload = await readJson(request, '请输入庭院操作。');
  if (payload.error) return json({ error: payload.error }, payload.status);
  const { action, id, text, shape, ownerKey, expectedWaters } = payload.data ?? {};
  if (action === 'water') return waterGarden(db, json, expectedWaters, read, v3Snapshot);
  if (typeof id !== 'string' || !UUID.test(id)) {
    return json({ error: '无法识别这次操作，请重试。' }, 400);
  }
  const owner = typeof ownerKey === 'string' && UUID.test(ownerKey) ? ownerKey : null;
  const style = typeof shape === 'string' && SHAPES.includes(shape) ? shape : null;
  const caption = typeof text === 'string' ? text.trim() : '';
  if (['hang', 'edit'].includes(action) &&
      (!caption || Array.from(caption).length > 6 || /[\u0000-\u001f\u007f]/u.test(caption))) {
    return json({ error: '请输入 1–6 个字的风铃文字。' }, 400);
  }
  if (action === 'hang') {
    const now = Date.now();
    const statements = owner ? [
      db.prepare(`INSERT INTO garden_chime_archive (id, text, shape, archived_at)
        SELECT id, text, shape, ? FROM garden_chimes
        WHERE (SELECT COUNT(*) FROM garden_chimes) = 6
          AND NOT EXISTS (SELECT 1 FROM garden_chimes WHERE id = ?)
          AND NOT EXISTS (SELECT 1 FROM garden_chime_archive WHERE id = ?)
        ORDER BY created_at, slot LIMIT 1`).bind(now, id, id),
      db.prepare('DELETE FROM garden_chimes WHERE id IN (SELECT id FROM garden_chime_archive)'),
    ] : [];
    const insert = db.prepare(`WITH slots(slot) AS (VALUES (0),(1),(2),(3),(4),(5))
      INSERT OR IGNORE INTO garden_chimes (id, slot, text, shape, owner_key, created_at)
      SELECT ?, slot, ?, ?, ?, ? FROM slots
      WHERE NOT EXISTS (SELECT 1 FROM garden_chimes WHERE garden_chimes.slot = slots.slot)
        AND NOT EXISTS (SELECT 1 FROM garden_chime_archive WHERE id = ?)
      ORDER BY slot LIMIT 1`).bind(id, caption, style, owner, now, id);
    const lookup = db.prepare('SELECT id FROM garden_chime_archive WHERE id = ?').bind(id);
    const result = await db.batch([...statements, insert, lookup, ...read]);
    const snapshot = v3Snapshot(result.slice(-3));
    if (snapshot.chimes.some(chime => chime.id === id) || result.at(-4).results.length) return json(snapshot);
    return json({ ...snapshot, error: '枝头已经挂满六只风铃。' }, 409);
  }
  if (action !== 'edit' && action !== 'remove') return json({ error: '不支持这项庭院操作。' }, 400);

  const target = 'WHERE id = ? AND (owner_key IS NULL OR owner_key = ?)';
  const mutation = action === 'edit'
    ? db.prepare(`UPDATE garden_chimes SET text = ?, shape = ? ${target}`).bind(caption, style, id, owner)
    : db.prepare(`DELETE FROM garden_chimes ${target}`).bind(id, owner);
  const [result, ...reads] = await db.batch([mutation, ...read]);
  const snapshot = v3Snapshot(reads);
  if (result.meta.changes) return json(snapshot);
  return json({ ...snapshot, error: '这只风铃已收起，或你没有修改权限。' }, 403);
}

export async function handleGarden(request, db, json, readJson, isJson) {
  try {
    const columns = await db.prepare('PRAGMA table_info(garden_chimes)').all();
    if (columns.results.some(column => column.name === 'owner_key')) {
      return await gardenV3(request, db, json, readJson, isJson);
    }
    // shape 列可能还没迁移，先探一下，迁移前后都能用。
    let hasShape = true;
    try {
      await db.prepare('SELECT shape FROM garden_chimes LIMIT 1').all();
    } catch {
      hasShape = false;
    }
    const chimeColumns = hasShape ? 'id, slot, text, shape' : 'id, slot, text';
    const statements = [
      db.prepare(GARDEN),
      db.prepare(`SELECT ${chimeColumns} FROM garden_chimes ORDER BY slot`),
    ];
    if (request.method === 'GET') {
      const [garden, chimes] = await db.batch(statements);
      return json({ ...garden.results[0], chimes: chimes.results });
    }
    if (!isJson(request)) return json({ error: '提交内容必须为 JSON。' }, 415);
    const payload = await readJson(request, '请输入庭院操作。');
    if (payload.error) return json({ error: payload.error }, payload.status);
    const { action, id, text, shape, expectedWaters } = payload.data ?? {};
    if (action === 'water') {
      return waterGarden(db, json, expectedWaters, statements, ([garden, chimes]) =>
        ({ ...garden.results[0], chimes: chimes.results }));
    }
    const style = typeof shape === 'string' && SHAPES.includes(shape) ? shape : null;
    if (typeof id !== 'string' || !UUID.test(id)) {
      return json({ error: '无法识别这次操作，请重试。' }, 400);
    }

    let mutation;
    if (action === 'hang' || action === 'edit') {
      const caption = typeof text === 'string' ? text.trim() : '';
      if (!caption || Array.from(caption).length > 6 || /[\u0000-\u001f\u007f]/u.test(caption)) {
        return json({ error: '请输入 1–6 个字的风铃文字。' }, 400);
      }
      if (action === 'hang') {
        mutation = hasShape
          ? db.prepare(`
              WITH slots(slot) AS (VALUES (0), (1), (2), (3), (4), (5))
              INSERT OR IGNORE INTO garden_chimes (id, slot, text, shape)
              SELECT ?, slot, ?, ? FROM slots
              WHERE NOT EXISTS (SELECT 1 FROM garden_chimes WHERE garden_chimes.slot = slots.slot)
              ORDER BY slot LIMIT 1
            `).bind(id, caption, style)
          : db.prepare(`
              WITH slots(slot) AS (VALUES (0), (1), (2), (3), (4), (5))
              INSERT OR IGNORE INTO garden_chimes (id, slot, text)
              SELECT ?, slot, ? FROM slots
              WHERE NOT EXISTS (SELECT 1 FROM garden_chimes WHERE garden_chimes.slot = slots.slot)
              ORDER BY slot LIMIT 1
            `).bind(id, caption);
      } else {
        mutation = hasShape
          ? db.prepare('UPDATE garden_chimes SET text = ?, shape = ? WHERE id = ?').bind(caption, style, id)
          : db.prepare('UPDATE garden_chimes SET text = ? WHERE id = ?').bind(caption, id);
      }
    } else {
      return json({ error: '不支持这项庭院操作。' }, 400);
    }

    const [, garden, chimes] = await db.batch([mutation, ...statements]);
    const snapshot = { ...garden.results[0], chimes: chimes.results };
    const chime = snapshot.chimes.find(entry => entry.id === id);
    if (!chime && action === 'hang') return json({ ...snapshot, error: '枝头已经挂满六只风铃。' }, 409);
    if (!chime) return json({ error: '没有找到这只风铃。' }, 404);
    return json(snapshot);
  } catch (error) {
    console.error('Garden database request failed', error);
    return json({ error: '庭院暂时无法保存或读取，请稍后重试。' }, 503);
  }
}

export async function handleBarrage(request, db, json, readJson, isJson) {
  try {
    const now = Date.now();
    if (request.method === 'GET') {
      const { results } = await db.prepare(`
        SELECT id, text, created_at AS createdAt FROM garden_barrage
        WHERE created_at > ? AND created_at <= ? ORDER BY random() LIMIT 40
      `).bind(now - DAY, now).all();
      return json({ messages: results, serverTime: now });
    }
    if (!isJson(request)) return json({ error: '提交内容必须为 JSON。' }, 415);
    const payload = await readJson(request, '请输入弹幕文字。');
    if (payload.error) return json({ error: payload.error }, payload.status);
    const { id, text } = payload.data ?? {};
    const message = typeof text === 'string' ? text.trim() : '';
    if (typeof id !== 'string' || !UUID.test(id)) {
      return json({ error: '无法识别这次发送，请重试。' }, 400);
    }
    if (!message || Array.from(message).length > 32 || /[\u0000-\u001f\u007f]/u.test(message)) {
      return json({ error: '请输入 1–32 个字的弹幕。' }, 400);
    }
    const [, saved] = await db.batch([
      db.prepare('INSERT OR IGNORE INTO garden_barrage (id, text, created_at) VALUES (?, ?, ?)').bind(id, message, now),
      db.prepare('SELECT id, text, created_at AS createdAt FROM garden_barrage WHERE id = ?').bind(id),
    ]);
    return json({ message: saved.results[0], serverTime: now }, 201);
  } catch (error) {
    console.error('Garden barrage request failed', error);
    return json({ error: '弹幕暂时无法保存或读取，请稍后重试。' }, 503);
  }
}
