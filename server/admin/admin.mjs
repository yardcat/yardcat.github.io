import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { HttpError, json, readJson } from '../_shared/http.js';
import { updateKv } from '../_shared/kv.js';
import { normalizeTopScores } from '../_shared/mahjong-state.js';
import { TREASURE_COIN_LIMIT } from '../_shared/store.js';

const ASSETS = new Map([
  ['/admin/', ['index.html', 'text/html; charset=utf-8']],
  ['/admin/login', ['login.html', 'text/html; charset=utf-8']],
  ['/admin/admin.css', ['admin.css', 'text/css; charset=utf-8']],
  ['/admin/admin.js', ['admin.js', 'text/javascript; charset=utf-8']],
  ['/admin/login.js', ['login.js', 'text/javascript; charset=utf-8']],
]);
const HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
};
const TABLES = ['treasure', 'mahjong-free'];
const SESSION_SECONDS = 8 * 60 * 60;
const SESSION_COOKIE = '__Secure-garden-admin';
const SECTIONS = new Map([
  ['barrage', ['garden']],
  ['comments', ['comments']],
  ['games', TABLES],
  ['ranking', TABLES],
  ['chimes', ['garden']],
  ['wallet', ['treasure']],
]);

// 版本覆盖整份文件，记录位置在删除或新增后也不会误指另一条记录。
function versionOf(value) {
  return createHash('sha256').update(JSON.stringify(value ?? null)).digest('hex');
}

function listRecords(section, key, stored, ranking) {
  if (section === 'barrage') {
    return (stored?.barrage ?? []).map(({ text, createdAt }, index) => ({
      index, at: createdAt, values: { text }, editable: true, removable: true,
    }));
  }
  if (section === 'comments') {
    return (stored ?? []).map(({ name, content, created_at }, index) => ({
      index, at: created_at, values: { name, content }, editable: true, removable: true,
    }));
  }
  if (section === 'chimes') {
    return (stored?.chimes ?? []).map(({ text, slot, shape }, index) => ({
      index, note: `枝位 ${slot + 1} · ${shape ?? '默认造型'}`, values: { text }, editable: true,
    }));
  }
  if (section === 'wallet') {
    return stored?.state ? [{ index: 0, values: { coins: stored.state.coins ?? 0 }, editable: true }] : [];
  }

  const ledger = stored?.state?.mahjong;
  if (!ledger) return [];
  const mode = key === 'treasure' ? '后院麻将' : '独立麻将';
  if (section === 'ranking') {
    return (ledger.topScores ?? []).map(({ id, points, message, settledAt, cleared, totalRounds }, index) => ({
      index, mode, at: settledAt, rank: ranking ? ranking.get(id) : undefined,
      cleared, totalRounds, values: { points, message: message ?? '' }, editable: true, removable: true,
    }));
  }

  const receipts = (ledger.receipts ?? []).map(({ startedAt, settledAt, summary }, index) => ({
    index, mode, kind: 'receipt', startedAt, at: settledAt, reason: summary?.reason,
    cleared: summary?.cleared, totalRounds: summary?.totalRounds, lastPlay: summary?.lastPlay?.name,
    values: { points: summary?.points ?? 0, ...(summary?.reason === 'cleared' || summary?.message
      ? { message: summary?.message ?? '' } : {}) },
    editable: Boolean(summary),
  }));
  const abandoned = (ledger.abandoned ?? []).map(({ startedAt, endedAt, points }, index) => ({
    index, mode, kind: 'abandoned', startedAt, at: endedAt, reason: 'abandoned', values: { points }, editable: true,
  }));
  const starts = key === 'treasure' ? (ledger.localTickets ?? []) : Object.values(ledger.starts ?? {});
  return [...receipts, ...abandoned, ...starts.map(({ startedAt, rulesVersion }, index) => ({
    index, mode, kind: 'start', startedAt, reason: 'playing', note: `规则版本 ${rulesVersion ?? '未知'}`,
    values: {},
  }))];
}

async function readSection(kv, section, keys, dataDir) {
  const snapshots = await Promise.all(keys.map(key => kv.get(key, 'json')));
  const ranking = section === 'ranking' ? new Map(normalizeTopScores(
    snapshots.flatMap(row => row?.state?.mahjong?.topScores ?? []),
  ).map(({ id }, index) => [id, index + 1])) : undefined;
  const records = snapshots.flatMap((stored, position) => {
    const key = keys[position];
    const version = versionOf(stored);
    return listRecords(section, key, stored, ranking).map(record => ({ key, version, ...record }));
  });
  if (section === 'games') {
    records.sort((a, b) => (b.at ?? b.startedAt ?? 0) - (a.at ?? a.startedAt ?? 0));
  }
  if (section === 'ranking') {
    records.sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || b.values.points - a.values.points);
  }
  return { dataDir, records };
}

function readText(value, label, max, { optional = false, controls = false, codePoints = false } = {}) {
  if (typeof value !== 'string') throw new HttpError(400, `请填写${label}。`);
  const text = value.trim();
  const length = codePoints ? Array.from(text).length : text.length;
  if ((!optional && !length) || length > max || (controls ? /[\u0000-\u001f\u007f]/u : /\u0000/u).test(text)) {
    throw new HttpError(400, `${label}须为 ${optional ? '0' : '1'}–${max} 字。`);
  }
  return text;
}

function readInteger(value, label, min, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new HttpError(400, `${label}须为 ${min}–${max} 的整数。`);
  }
  return value;
}

function withMessage(entry, message) {
  const { message: previous, ...fields } = entry;
  return message ? { ...fields, message } : fields;
}

function updateMahjong(stored, section, { index, kind }, values, remove) {
  const ledger = stored.state.mahjong;
  const scores = ledger.topScores ?? [];
  const receipts = ledger.receipts ?? [];
  if (section === 'games' && kind === 'abandoned') {
    ledger.abandoned[index].points = values.points === null ? null : readInteger(values.points, '得分', 0);
    return;
  }
  if (remove) {
    // 只移除榜单条目。结算凭证承担防重复结算和发奖的职责。
    scores.splice(index, 1);
    return;
  }
  const points = readInteger(values.points, '得分', section === 'ranking' ? 1 : 0);
  const message = values.message === undefined ? undefined
    : readText(values.message, '通关留言', 12, { optional: true, controls: true, codePoints: true });
  const receipt = section === 'games' ? receipts[index]
    : receipts.find(entry => (entry.scoreId ?? entry.id) === scores[index].id);
  const scoreIndex = section === 'ranking' ? index
    : scores.findIndex(entry => entry.id === (receipt.scoreId ?? receipt.id));

  if (receipt?.summary) {
    const summary = { ...receipt.summary, points };
    receipt.summary = message === undefined ? summary : withMessage(summary, message);
  }
  if (scoreIndex >= 0) {
    if (!points) {
      scores.splice(scoreIndex, 1);
    } else {
      const score = { ...scores[scoreIndex], points };
      scores[scoreIndex] = message === undefined ? score : withMessage(score, message);
    }
  }
}

function applyChange(stored, section, record, values, remove) {
  const { index } = record;
  if (section === 'comments') {
    if (remove) stored.splice(index, 1);
    else Object.assign(stored[index], {
      name: readText(values.name, '昵称', 40), content: readText(values.content, '评论', 1000),
    });
    return;
  }
  if (section === 'barrage' || section === 'chimes') {
    const isBarrage = section === 'barrage';
    const records = stored[section];
    if (remove) records.splice(index, 1);
    else records[index].text = readText(values.text, isBarrage ? '弹幕' : '风铃文字', isBarrage ? 32 : 6,
      { controls: true, codePoints: true });
  } else if (section === 'wallet') {
    stored.state.coins = readInteger(values.coins, '沙币余额', 0, TREASURE_COIN_LIMIT);
  } else {
    updateMahjong(stored, section, record, values, remove);
  }
  stored.revision = (Number(stored.revision) || 0) + 1;
}

async function writeSection(kv, section, keys, dataDir, input) {
  const { key, version, index, kind, action, values } = input ?? {};
  if (!keys.includes(key) || !Number.isInteger(index) || !['save', 'remove'].includes(action)) {
    throw new HttpError(400, '无效的修改请求。');
  }
  const remove = action === 'remove';
  return updateKv(kv, key, async stored => {
    if (versionOf(stored) !== version) throw new HttpError(409, '这份存档已更新，请刷新后再修改。');
    const record = listRecords(section, key, stored).find(entry => entry.index === index && entry.kind === kind);
    if (!record || !(remove ? record.removable : record.editable)) throw new HttpError(404, '这条记录无法修改。');
    if (!remove && Object.keys(record.values).some(field => !Object.hasOwn(values ?? {}, field))) {
      throw new HttpError(400, '修改字段不完整。');
    }

    // 同一把写入锁内保留原文件，并在备份成功后才允许写回。
    const previous = JSON.stringify(stored);
    const accepted = Object.fromEntries(Object.keys(record.values).map(field => [field, values?.[field]]));
    applyChange(stored, section, record, accepted, remove);
    const backupDir = path.join(dataDir, '.admin-backups');
    const backup = `${key}-${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID()}.json`;
    await mkdir(backupDir, { recursive: true, mode: 0o700 });
    await writeFile(path.join(backupDir, backup), previous, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    return { value: stored, result: { backup } };
  });
}

export function createAdminHandler(kv, dataDir, origin, password) {
  if (password.length < 24) throw new Error('管理密码文件至少需要 24 个字符。');
  const digest = text => createHash('sha256').update(text).digest();
  const passwordDigest = digest(password);
  const sessions = new Map();
  const cookie = (value, maxAge) =>
    `${SESSION_COOKIE}=${value}; Path=/admin; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=Strict`;
  const redirect = location => new Response(null, { status: 303, headers: { ...HEADERS, Location: location } });

  return async request => {
    const url = new URL(request.url);
    if (url.origin !== origin) return json({ error: '无效的管理地址。' }, 403, HEADERS);
    const pathname = url.pathname;
    const reading = ['GET', 'HEAD'].includes(request.method);
    const session = request.headers.get('cookie')?.split(';').map(entry => entry.trim())
      .find(entry => entry.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
    const now = Date.now();
    const signedIn = (sessions.get(session) ?? 0) > now;
    const readAsset = async () => {
      const [filename, contentType] = ASSETS.get(pathname);
      return new Response(await readFile(new URL(filename, import.meta.url)), {
        headers: { ...HEADERS, 'Content-Type': contentType },
      });
    };
    try {
      if (reading && (pathname === '/' || pathname === '/admin')) return redirect('/admin/');
      if (request.method === 'POST' && (request.headers.get('origin') !== origin
        || request.headers.get('content-type')?.split(';')[0] !== 'application/json')) {
        throw new HttpError(403, '请从管理后台提交。');
      }
      if (pathname === '/admin/login' && request.method === 'POST') {
        const input = await readJson(request, '请输入管理密码。');
        if (typeof input?.password !== 'string' || !timingSafeEqual(digest(input.password), passwordDigest)) {
          throw new HttpError(401, '管理密码不正确。');
        }
        for (const [token, expiresAt] of sessions) {
          if (expiresAt <= now) sessions.delete(token);
        }
        if (sessions.size >= 128) sessions.delete(sessions.keys().next().value);
        if (signedIn) sessions.delete(session);
        const token = randomBytes(32).toString('hex');
        sessions.set(token, now + SESSION_SECONDS * 1000);
        return json({ ok: true }, 200, { ...HEADERS, 'Set-Cookie': cookie(token, SESSION_SECONDS) });
      }
      if (reading && ['/admin/login', '/admin/login.js', '/admin/admin.css'].includes(pathname)) {
        return signedIn && pathname === '/admin/login' ? redirect('/admin/') : await readAsset();
      }
      if (!signedIn) {
        if (reading && pathname === '/admin/') return redirect('/admin/login');
        throw new HttpError(401, '登录已失效，请重新登录。');
      }
      if (pathname === '/admin/logout' && request.method === 'POST') {
        sessions.delete(session);
        return json({ ok: true }, 200, { ...HEADERS, 'Set-Cookie': cookie('', 0) });
      }
      if (pathname === '/admin/api') {
        const section = url.searchParams.get('section');
        const keys = SECTIONS.get(section);
        if (!keys) throw new HttpError(404, '找不到这个管理分类。');
        if (request.method === 'GET') return json(await readSection(kv, section, keys, dataDir), 200, HEADERS);
        if (request.method !== 'POST') throw new HttpError(405, '不支持此请求方法。');
        const input = await readJson(request, '请输入修改内容。');
        return json(await writeSection(kv, section, keys, dataDir, input), 200, HEADERS);
      }
      if (!ASSETS.has(pathname)) throw new HttpError(404, '没有这个页面。');
      if (!reading) throw new HttpError(405, '不支持此请求方法。');
      return await readAsset();
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message }, error.status, HEADERS);
      console.error('管理后台处理失败', error);
      return json({ error: '读取、备份或写入存档失败，请查看服务器日志。' }, 503, HEADERS);
    }
  };
}
