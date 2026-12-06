// 本地 JSON 文件版的 KV，给自建服务器用。
//
// 为什么不装数据库：全部状态就是 3 个 key（treasure / garden / comments），
// 加起来不到 10 KB。一个进程、两个用户，SQLite 的索引和事务在这里没有收益，
// 反而多一层依赖和编译。JSON + 原子 rename 已经够用，备份就是 cp 一个目录。
//
// 并发：读走内存缓存（零成本），写按 key 串行排队。
// read → 改 → put 之间仍有窗口，但宝箱有 revision 乐观锁兜底（冲突返回 409），
// 风铃是追加操作，两人同时挂的概率可以忽略。
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

const SAFE_KEY = /^[a-z0-9_-]{1,64}$/i;

export function createFileKv(dir) {
  const cache = new Map(); // key -> 已解析的对象，null 表示确认不存在
  const queue = new Map(); // key -> 上一次写入的 promise

  function fileOf(key) {
    if (!SAFE_KEY.test(key)) throw new Error(`非法的存储键：${key}`);
    return path.join(dir, `${key}.json`);
  }

  async function load(key) {
    if (cache.has(key)) return cache.get(key);
    let value = null;
    try {
      value = JSON.parse(await readFile(fileOf(key), 'utf8'));
    } catch (error) {
      // 文件不存在是正常情况（首次启动）；解析失败说明文件损坏，让上层当空处理。
      if (error.code !== 'ENOENT') console.error(`读取 ${key} 失败`, error);
    }
    cache.set(key, value);
    return value;
  }

  // 串行化同一个 key 的写入，避免两个请求同时 rename 造成半截文件。
  function enqueue(key, task) {
    const previous = queue.get(key) || Promise.resolve();
    const next = previous.then(task, task);
    queue.set(key, next.catch(() => {}));
    return next;
  }

  return {
    async get(key) {
      return await load(key);
    },

    async put(key, value) {
      const payload = typeof value === 'string' ? JSON.parse(value) : value;
      cache.set(key, payload);

      return enqueue(key, async () => {
        await mkdir(dir, { recursive: true });
        const target = fileOf(key);
        const temp = `${target}.${process.pid}.tmp`;
        // 先写临时文件再 rename：进程被杀也不会留下半个 JSON。
        await writeFile(temp, JSON.stringify(payload), 'utf8');
        await rename(temp, target);
      });
    },
  };
}
