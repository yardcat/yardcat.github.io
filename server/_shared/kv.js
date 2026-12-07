const writeQueues = new WeakMap();

export function updateKv(kv, key, update) {
  let queue = writeQueues.get(kv);
  if (!queue) {
    queue = new Map();
    writeQueues.set(kv, queue);
  }
  // 同一个存储实例中的读改写按 key 串行，避免并发请求覆盖彼此的结果。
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
