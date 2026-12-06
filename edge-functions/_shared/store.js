import { updateKv } from './kv.js';

const TREASURE_KEY = 'treasure';
export const TREASURE_COIN_LIMIT = 2147483647;

export function createTreasureStore(kv, key = TREASURE_KEY) {
  async function read() {
    const row = await kv.get(key, 'json');
    return row && typeof row === 'object' ? row : undefined;
  }

  return {
    read,
    create(_owner, state) {
      return updateKv(kv, key, row => row ? {} : { value: { revision: 0, state } });
    },
    save(_owner, revision, state) {
      return updateKv(kv, key, row => !row || Number(row.revision) !== revision
        ? { result: false }
        : { value: { revision: revision + 1, state }, result: true });
    },
    transact(change) {
      return updateKv(kv, key, change);
    },
    // 宝箱已经是全院共用的一行，没有需要合并的历史行。
    async list() {
      return [];
    },
  };
}
