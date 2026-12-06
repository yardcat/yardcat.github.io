// 存储适配层。
//
// EdgeOne Makers 有两种持久化方式：
//   KV  —— 需要在控制台申请开通并绑定命名空间（变量名 GARDEN_KV），当前账号仍在审批中；
//   Blob —— 首次 getStore() 调用即自动创建命名空间，无需绑定，且支持强一致读。
//
// 因此这里优先用 KV 绑定，没有绑定就退回 Blob，两者对外都暴露 get/put 两个方法，
// 上层代码（garden / barrage / treasure / comments）不需要知道底下用的是哪个。
import { getStore } from '@edgeone/pages-blob';

const STORE_NAME = 'garden';
const CONSISTENCY = 'strong';

let blobCache;

function blobKv() {
  if (blobCache) return blobCache;

  const store = getStore({ name: STORE_NAME, consistency: CONSISTENCY });

  blobCache = {
    // 统一按 JSON 读：所有 key 存的都是 JSON。
    async get(key) {
      const value = await store.get(key, { type: 'json', consistency: CONSISTENCY });
      return value ?? null;
    },
    async put(key, value) {
      const payload = typeof value === 'string' ? JSON.parse(value) : value;
      await store.setJSON(key, payload);
    },
  };

  return blobCache;
}

export function resolveKv(env) {
  return env?.GARDEN_KV || blobKv();
}
