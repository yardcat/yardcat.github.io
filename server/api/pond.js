import { fail, HttpError, json, readJson } from '../_shared/http.js';
import { updateKv } from '../_shared/kv.js';
import { applyCare, pondState } from '../../pond/progress.mjs';
import { journalLimit, validId } from '../../pond/fishery.mjs?v=1.2.0';

const channels = new WeakMap();

function snapshot(saved) {
  return { revision: saved?.revision ?? 0, state: pondState(saved?.state) };
}

// 在线状态只活在当前服务进程中。一个人打开多个标签页，最后一条连接断开才算离开。
function channel(kv) {
  if (channels.has(kv)) return channels.get(kv);
  const peers = new Map();
  let heartbeat;
  function send(res, data) {
    if (res.destroyed || res.writableEnded) return;
    if (res.writableLength > 65536) return res.destroy();
    res.write(data);
  }
  function broadcast(message) {
    const data = 'data: '+JSON.stringify(message)+'\n\n';
    for (const res of peers.keys()) send(res, data);
  }
  function presence() {
    const clients = new Set([...peers.values()].filter(Boolean));
    for (const [res, client] of peers) {
      send(res, 'data: '+JSON.stringify({ online: !!client && clients.size > 1 })+'\n\n');
    }
  }
  async function connect(res, client) {
    if (peers.size >= 64) {
      res.writeHead(503).end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
    });
    res.write('retry: 5000\n\n');
    peers.set(res, validId(client) ? client : '');
    res.once('close', () => {
      peers.delete(res);
      if (peers.size) presence();
      else {
        clearInterval(heartbeat);
        heartbeat = null;
      }
    });
    // SSE 注释用于让中间代理保留已有连接，期间不读取存档。
    heartbeat ??= setInterval(() => {
      for (const peer of peers.keys()) send(peer, ': keepalive\n\n');
    }, 25000).unref();
    presence();
    // 先订阅再取快照，客户端按 revision 去掉晚到的旧消息。
    const value = snapshot(await kv.get('pond', 'json'));
    send(res, 'data: '+JSON.stringify(value)+'\n\n');
  }
  const stream = { connect, broadcast };
  channels.set(kv, stream);
  return stream;
}

export function subscribePond(kv, res, client) {
  return channel(kv).connect(res, client);
}

export async function onRequest({ request, kv }) {
  try {
    if (request.method === 'GET') return json(snapshot(await kv.get('pond', 'json')));
    if (request.method !== 'POST') {
      return json({ error: '不支持此请求方法。' }, 405, { Allow: 'GET, POST' });
    }
    const data = await readJson(request, '请指定照料动作。');
    if (!Number.isSafeInteger(data?.revision) || data.revision < 0) throw new HttpError(400, '缺少方塘版本。');
    const result = await updateKv(kv, 'pond', saved => {
      const { state, revision } = snapshot(saved);
      const fishery = data.action === 'fishery';
      const landing = fishery && data.op === 'catch' && validId(data.ticket);
      // 两人同时收竿都能入篓。同一竿重发只返回原来的渔获，不重新抽鱼。
      if (landing) {
        const receipt = state.fishery.journal.find(row => row.ticket === data.ticket);
        if (receipt) return { result: { response: json({ revision, state, receipt }) } };
      }
      const additive = landing && data.revision < revision && revision - data.revision < journalLimit;
      if (data.revision !== revision && !additive) {
        return { result: { response: json({ code: 'conflict', state, revision }, 409) } };
      }
      const before = JSON.stringify(state);
      if (!applyCare(state, data)) throw new HttpError(400, '操作无效，请检查鱼名、鱼篓或渔钱。');
      if (before === JSON.stringify(state)) return { result: { response: json({ revision, state }) } };
      const value = { revision: revision + 1, state };
      const receipt = fishery ? state.fishery.journal[0] : undefined;
      return { value, result: { value, response: json({ ...value, receipt }) } };
    });
    // updateKv 完成落盘后才把同一份状态推给两边。
    if (result.value) channels.get(kv)?.broadcast(result.value);
    return result.response;
  } catch (error) {
    return fail(error, '方塘暂时无法保存或读取。');
  }
}
