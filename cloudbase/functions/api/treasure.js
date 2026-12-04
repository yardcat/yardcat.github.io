const { rest } = require('./db');
const { isJson, readJson, HttpError } = require('./http');
const { operateTreasure } = require('./treasure-state');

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
};

async function treasure(event) {
  if (!isJson(event)) throw new HttpError(415, '提交内容必须为 JSON。');
  return operateTreasure(store, readJson(event, '请输入宝箱操作。'));
}

module.exports = { treasure };
