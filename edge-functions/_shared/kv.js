// 存储适配层。
//
// 三种运行环境，同一套 get/put 接口：
//   Node（自建服务器）—— env.GARDEN_KV 由 server/file-kv.js 注入，落本地 JSON 文件；
//   EdgeOne KV        —— 控制台绑定命名空间（变量名 GARDEN_KV）；
//   EdgeOne Blob      —— 没有绑定时退回，首次 getStore() 自动创建，支持强一致读。
//
// 上层用 updateKv 将同一个 key 的读、校验和写入一起排队。
// Blob SDK 用动态 import：跑在 Node 里时根本不会加载它，省一次无谓的模块解析。

const STORE_NAME = 'garden';
const CONSISTENCY = 'strong';

let blobStore;
const writeQueues = new WeakMap();

export function updateKv(kv, key, update) {
  let queue = writeQueues.get(kv);
  if (!queue) {
    queue = new Map();
    writeQueues.set(kv, queue);
  }
  // Node 单进程共用一个队列。边缘运行时的队列只在同一个实例内共享。
  const run = async () => {
    const { value, result } = await update(await kv.get(key, 'json'));
    if (value !== undefined) await kv.put(key, JSON.stringify(value));
    return result;
  };
  const task = (queue.get(key) ?? Promise.resolve()).then(run, run);
  queue.set(key, task);
  const cleanup = () => { if (queue.get(key) === task) queue.delete(key); };
  task.then(cleanup, cleanup);
  return task;
}

async function blob() {
  if (!blobStore) {
    const { getStore } = await import('@edgeone/pages-blob');
    blobStore = getStore({ name: STORE_NAME, consistency: CONSISTENCY });
  }
  return blobStore;
}

const blobKv = {
  // 统一按 JSON 读：所有 key 存的都是 JSON。
  async get(key) {
    const store = await blob();
    const value = await store.get(key, { type: 'json', consistency: CONSISTENCY });
    return value ?? null;
  },
  async put(key, value) {
    const store = await blob();
    const payload = typeof value === 'string' ? JSON.parse(value) : value;
    await store.setJSON(key, payload);
  },
};

export function resolveKv(env) {
  return env?.GARDEN_KV || blobKv;
}
