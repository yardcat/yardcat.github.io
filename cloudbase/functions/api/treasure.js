const { rest } = require('./db');
const { isJson, readJson, HttpError } = require('./http');
const { operateTreasure } = require('./treasure-state');
const { readFeed } = require('./garden');

const store = {
  async read(key) {
    const rows = await rest(`/garden_treasure?owner=eq.${key}&select=revision,state`);
    return rows[0];
  },
  async create(key, state) {
    await rest('/garden_treasure', {
      method: 'POST', body: { owner: key, revision: 0, state },
      prefer: 'resolution=ignore-duplicates,return=minimal',
    });
  },
  async save(key, revision, state) {
    const rows = await rest(`/garden_treasure?owner=eq.${key}&revision=eq.${revision}&select=revision`, {
      method: 'PATCH', body: { revision: revision + 1, state }, prefer: 'return=representation',
    });
    return rows.length === 1;
  },
  // 只给首次建共用宝箱时合并历史数据用。
  async list() {
    const rows = await rest('/garden_treasure?select=owner,state');
    return Array.isArray(rows) ? rows : [];
  },
};

async function treasure(event) {
  if (!isJson(event)) throw new HttpError(415, '提交内容必须为 JSON。');
  const input = readJson(event, '请输入宝箱操作。');
  const result = await operateTreasure(store, input);
  // 首屏把庭院 + 弹幕一起带回去：前端只发一个请求，同一次调用、同一个 PG 计费窗口。
  // 只在首次同步时附带，挖宝、买卖这些写操作不多读四张表。
  if (input?.action === 'sync' && input.withFeed && result.status === 200) {
    try {
      result.body.feed = await readFeed();
    } catch { /* 带不上就让前端退回单独的 /api/garden 请求。 */ }
  }
  return result;
}

module.exports = { treasure };
