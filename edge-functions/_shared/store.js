// 把 EdgeOne KV 包成 treasure-state.js 需要的 store 接口。
// KV 没有原子 CAS，save 用「读当前 revision → 比对 → 写」实现乐观锁：
// 同一节点写入立即可读，所以 2 个用户的场景下冲突窗口极小；跨节点最坏 60 秒内读到旧值。
const TREASURE_KEY = 'treasure';

export function createTreasureStore(kv, key = TREASURE_KEY) {
  async function read() {
    const row = await kv.get(key, 'json');
    return row && typeof row === 'object' ? row : undefined;
  }

  return {
    read,
    // 只有首次建宝箱时调用：并发下后写的一方会看到已存在的行，直接放弃，不会覆盖。
    async create(_owner, state) {
      if (await read()) return;
      await kv.put(key, JSON.stringify({ revision: 0, state }));
    },
    async save(_owner, revision, state) {
      const row = await read();
      if (!row || Number(row.revision) !== revision) return false;
      await kv.put(key, JSON.stringify({ revision: revision + 1, state }));
      return true;
    },
    // 宝箱已经是全院共用的一行，没有需要合并的历史行。
    async list() {
      return [];
    },
  };
}
