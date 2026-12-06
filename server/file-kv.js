// 本地 JSON 文件版的 KV。读取只看到已落盘的值，写操作通过 rename 原子替换文件。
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
      if (!value || typeof value !== 'object') throw new Error(`存档 ${key} 格式无效`);
    } catch (error) {
      // 只有 ENOENT 表示新存档。其余错误向上返回，避免初始化覆盖原文件。
      if (error.code !== 'ENOENT') throw error;
    }
    if (!cache.has(key)) cache.set(key, value);
    return cache.get(key);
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
      return structuredClone(await load(key));
    },

    async put(key, value) {
      const payload = typeof value === 'string' ? JSON.parse(value) : value;
      const encoded = JSON.stringify(payload);

      return enqueue(key, async () => {
        await mkdir(dir, { recursive: true });
        const target = fileOf(key);
        const temp = `${target}.${process.pid}.tmp`;
        // 先写临时文件再 rename：进程被杀也不会留下半个 JSON。
        await writeFile(temp, encoded, 'utf8');
        await rename(temp, target);
        cache.set(key, JSON.parse(encoded));
      });
    },
  };
}
