import { describe, validId } from './fishery.mjs?v=1.2.0';
import { pondState } from './progress.mjs?v=1.2.0';

export function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,'0')).join('');
}

// 同一浏览器的多个标签页共用一个随机号，避免自己看到自己的小船。
function browserId() {
  const key = 'pond:client:v1';
  const id = randomId();
  try {
    const saved = localStorage.getItem(key);
    if (validId(saved)) return saved;
    localStorage.setItem(key,id);
  } catch { /* 禁用存储时只在当前页面内区分来源。 */ }
  return id;
}

export function createTogether({ onChange, onPresence, notice }) {
  const client = browserId();
  let revision = -1;
  let online = false;
  let stream, fallback;
  let busy = false, reading = false, connected = false;
  let queued;
  function presence(value) {
    online = value;
    onPresence();
  }

  function accept(value, own = false) {
    if (!value?.state || !Number.isSafeInteger(value.revision)) throw new Error('方塘数据缺失');
    if (!own && busy) {
      if (!queued || value.revision >= queued.revision) queued = value;
      return;
    }
    if (value.revision < revision) return;
    const first = revision < 0;
    const changed = value.revision > revision;
    revision = value.revision;
    onChange(pondState(value.state), { own, first, changed });
  }

  async function request(body) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch('/api/pond', {
        cache: 'no-store',
        signal: controller.signal,
        ...(body && {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify(body),
        }),
      });
      if (!response.ok && response.status !== 409 && response.status !== 400) throw new Error('方塘未连接');
      return { status: response.status, data: await response.json() };
    } finally {
      clearTimeout(timeout);
    }
  }

  async function sync() {
    if (reading) return;
    reading = true;
    try {
      const { data } = await request();
      accept(data);
    } catch {
      if (!connected) notice('暂时连不上共同方塘，联网后再试。');
    } finally {
      reading = false;
    }
  }

  function disconnect() {
    clearTimeout(fallback);
    stream?.close();
    stream = null;
    connected = false;
    presence(false);
  }

  function connect() {
    disconnect();
    if (document.hidden) return;
    if (!window.EventSource) return sync();
    const url = '/api/pond/live?client='+client;
    const source = stream = new EventSource(url);
    // 首条消息即全量快照。老内置浏览器或代理不支持事件流时仍可从同一个接口读写。
    fallback = setTimeout(sync, 4200);
    source.onmessage = event => {
      if (source !== stream) return;
      const data = JSON.parse(event.data);
      if (typeof data.online === 'boolean') return presence(data.online);
      clearTimeout(fallback);
      const reconnect = !connected;
      connected = true;
      accept(data);
      if (reconnect) onPresence();
    };
    source.onerror = () => {
      if (source !== stream) return;
      const wasConnected = connected;
      connected = false;
      presence(false);
      clearTimeout(fallback);
      if (revision < 0 || wasConnected) sync();
    };
  }

  async function commit(command) {
    if (busy) {
      notice('上一笔还在保存，请稍等。');
      return false;
    }
    if (revision < 0) {
      await sync();
      if (revision < 0 || busy) return false;
    }
    busy = true;
    const body = { ...command, revision, client };
    try {
      let reply;
      try {
        reply = await request(body);
      } catch (error) {
        // 掉线时只重送有唯一编号的这一竿，避免重复升级、卖鱼或上菜。
        if (body.op !== 'catch' || !body.ticket) throw error;
        const receipt = queued?.state.fishery?.journal?.find(row => row.ticket === body.ticket);
        if (receipt) {
          accept(queued,true);
          return receipt;
        }
        reply = await request(body);
      }
      const { status, data } = reply;
      if (status === 400) {
        notice(data.error);
        return false;
      }
      accept(data, true);
      if (status === 409) {
        notice('共同进度有变化，已更新，请重新确认。');
        return false;
      }
      if (body.action === 'fishery' && !data.receipt) {
        notice('服务器版本已变化，请刷新方塘查看共同进度。');
        return false;
      }
      return data.receipt || true;
    } catch {
      notice('连接中断，暂时无法确认这笔操作。请重连查看共同进度。');
      return false;
    } finally {
      busy = false;
      // 让发起操作的界面先展示自己的回执，再应用对方紧接着提交的变化。
      if (queued) {
        const next = queued;
        queued = null;
        setTimeout(() => { if (next.revision > revision) accept(next); }, 0);
      }
    }
  }

  function start() {
    document.addEventListener('visibilitychange', connect);
    window.addEventListener('pagehide',disconnect);
    window.addEventListener('pageshow',e => { if (e.persisted) connect(); });
    window.addEventListener('online',connect);
    window.addEventListener('offline',disconnect);
    connect();
  }

  return {
    start, sync, commit,
    fromPeer(event) { return !!event?.client && event.client !== client; },
    describe(event) { return describe(event, client); },
    get busy() { return busy; },
    get ready() { return revision >= 0; },
    get connected() { return connected; },
    get peer() { return connected && online; },
  };
}

export function pairPanel(link, fishery, inGame = false) {
  const title = link.peer ? '同伴也在方塘' :
    link.connected ? '共同进度已同步' : link.ready ? '共同存档 · 实时连接中断' : '正在连接共同方塘…';
  const rows = fishery.journal.map(row => {
    const at = new Date(row.at + 8*3600000).toISOString();
    return '<li><time>'+at.slice(5,10)+' '+at.slice(11,16)+'</time>'+link.describe(row)+'</li>';
  }).join('');
  return '<div class="pair-panel"><b>'+title+'</b>'+
    '<div class="pair-actions">'+(inGame ? '<button type="button" data-fish="wave">挥挥手 ♡</button>' : '')+
    '<button type="button" data-reload>同步进度</button></div>'+
    '<h3>两个人的渔记</h3><ol>'+(rows || '<li>一起钓上第一条鱼，写下第一笔渔记吧。</li>')+'</ol></div>';
}
