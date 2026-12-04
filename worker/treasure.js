import treasureState from '../cloudbase/functions/api/treasure-state.js';

export async function handleTreasure(request, db, json, readJson, isJson) {
  if (request.method !== 'POST') return json({ error: '请提交宝箱操作。' }, 405, { Allow: 'POST, OPTIONS' });
  if (!isJson(request)) return json({ error: '提交内容必须为 JSON。' }, 415);
  const input = await readJson(request, '请输入宝箱操作。');
  if (input.error) return json({ error: input.error }, input.status);
  const store = {
    async read(key) {
      const { results } = await db.prepare('SELECT revision, state FROM garden_treasure WHERE owner = ?').bind(key).all();
      if (results.length) return { revision: results[0].revision, state: JSON.parse(results[0].state) };
    },
    async create(key, state) {
      await db.prepare('INSERT INTO garden_treasure (owner, state) VALUES (?, ?) ON CONFLICT(owner) DO NOTHING')
        .bind(key, JSON.stringify(state)).all();
    },
    async save(key, revision, state) {
      const { results } = await db.prepare(
        'UPDATE garden_treasure SET revision = revision + 1, state = ? WHERE owner = ? AND revision = ? RETURNING revision',
      ).bind(JSON.stringify(state), key, revision).all();
      return results.length === 1;
    },
  };
  try {
    const { status, body } = await treasureState.operateTreasure(store, input.data);
    return json(body, status);
  } catch (error) {
    console.error('Treasure database request failed', error);
    return json({ error: '宝箱暂时无法保存或读取，请稍后重试。' }, 503);
  }
}
