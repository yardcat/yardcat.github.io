const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const DAY = 24 * 60 * 60 * 1000;
// 与前端 tree/chime-art.js 的造型表保持一致；认不出的样式一律当没挑。
const SHAPES = [
  'bell', 'tube', 'shell', 'star', 'ceramic', 'crystal',
  'ginkgo', 'gourd', 'lantern', 'feather', 'pinwheel', 'lily', 'fish', 'moon',
  'classic', 'orb', 'drop', 'fan',
];

export async function handleGarden(request, db, json, readJson, isJson) {
  try {
    // shape 列可能还没迁移，先探一下，迁移前后都能用。
    let hasShape = true;
    try {
      await db.prepare('SELECT shape FROM garden_chimes LIMIT 1').all();
    } catch {
      hasShape = false;
    }
    const chimeColumns = hasShape ? 'id, slot, text, shape' : 'id, slot, text';
    const statements = [
      db.prepare('SELECT planted_at AS plantedAt, waters, revision FROM garden WHERE id = 1'),
      db.prepare(`SELECT ${chimeColumns} FROM garden_chimes ORDER BY slot`),
    ];
    if (request.method === 'GET') {
      const [garden, chimes] = await db.batch(statements);
      return json({ ...garden.results[0], chimes: chimes.results });
    }
    if (!isJson(request)) return json({ error: '提交内容必须为 JSON。' }, 415);
    const payload = await readJson(request, '请输入庭院操作。');
    if (payload.error) return json({ error: payload.error }, payload.status);
    const { action, id, text, shape } = payload.data ?? {};
    const style = typeof shape === 'string' && SHAPES.includes(shape) ? shape : null;
    if (typeof id !== 'string' || !UUID.test(id)) {
      return json({ error: '无法识别这次操作，请重试。' }, 400);
    }

    let mutation;
    if (action === 'water') {
      mutation = db.prepare('INSERT OR IGNORE INTO garden_watering (id) VALUES (?)').bind(id);
    } else if (action === 'hang' || action === 'edit') {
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
    if (action !== 'water') {
      const chime = snapshot.chimes.find(entry => entry.id === id);
      if (!chime && action === 'hang') return json({ ...snapshot, error: '枝头已经挂满六只风铃。' }, 409);
      if (!chime) return json({ error: '没有找到这只风铃。' }, 404);
    }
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
