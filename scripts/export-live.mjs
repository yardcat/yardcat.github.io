#!/usr/bin/env node
// 通过后院 API 导出快照，转成服务器读取的 data/*.json。
//
// 用法：
//   node scripts/export-live.mjs                          # 默认 http://8.156.79.45:8080
//   node scripts/export-live.mjs https://example.com --out data
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

const args = process.argv.slice(2);
const base = (args.find(a => /^https?:\/\//.test(a)) || 'http://8.156.79.45:8080').replace(/\/$/, '');
const outIndex = args.indexOf('--out');
const outDir = path.resolve(outIndex >= 0 ? args[outIndex + 1] : 'data');

async function getJson(url, init) {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${url} → ${res.status} ${await res.text().catch(() => '')}`.trim());
  return res.json();
}

console.log(`源站：${base}`);

// 一次 sync 同时带回宝箱、庭院快照和弹幕，线上首屏也是这么拿的。
const treasureRequest = body => getJson(`${base}/api/garden/treasure`, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
  body: JSON.stringify(body),
});
const sync = await treasureRequest({ action: 'sync', withFeed: true, visitorHistory: 'paged' });

const t = sync.treasure;
if (!t) throw new Error('响应里没有 treasure，接口结构变了？');
if (t.growth?.album?.some(entry => entry.type === 'capsule' && !entry.text)) {
  throw new Error('有未开启的共享时间胶囊，公开接口不含寄语。请直接备份服务器存档。');
}
if (sync.mahjongActive) throw new Error('麻将馆有一把未结算，请结算后再导出，或直接备份服务器存档。');
if (sync.shashaMatchActive) throw new Error('沙沙消消乐有未结算的游戏，请结算后再导出，或直接备份服务器存档。');
if (sync.visitSummary) {
  const visitorLog = [];
  let before;
  do {
    const page = await treasureRequest({ action: 'visits', before });
    if (page.revision !== t.revision) throw new Error('导出期间宝箱已更新，请重试。');
    visitorLog.push(...page.visits);
    before = page.nextBefore;
  } while (before !== null);
  t.visitorLog = visitorLog;
}

// 接口返回的是扁平 state + revision，存储要的是 { revision, state }。
const treasure = { revision: Number(t.revision) || 0, state: { ...t } };
delete treasure.state.revision;

const feed = sync.feed;
if (!feed) throw new Error('响应里没有 feed，withFeed 没生效？');

const garden = {
  plantedAt: Number(feed.plantedAt) || Date.now(),
  revision: Number(feed.revision) || 0,
  chimes: feed.chimes || [],
  archive: feed.archive || [],
  // 前端叫 messages，存储里沿用早期的 barrage 字段名。
  barrage: feed.messages || [],
};

let comments = [];
try {
  const res = await getJson(`${base}/api/comments`);
  comments = Array.isArray(res) ? res : res.comments || [];
} catch (error) {
  console.warn(`评论拉取失败（按空处理）：${error.message}`);
}

const files = { 'treasure.json': treasure, 'garden.json': garden, 'comments.json': comments };
if (feed.display) files['garden-display.json'] = feed.display;
for (const [name, payload] of Object.entries(files)) {
  const text = JSON.stringify(payload);
  await writeFile(path.join(outDir, name), text, 'utf8');
  console.log(`  ${name.padEnd(15)} ${String(Buffer.byteLength(text)).padStart(7)} B`);
}

console.log('\n摘要：');
console.log(`  沙币 ${t.coins} · 挖掘 ${t.digs} · 宝箱 revision ${treasure.revision}`);
console.log(`  物品 ${Object.keys(t.items || {}).length} 类 · 道具 ${Object.keys(t.goods || {}).length} 件 · 访客记录 ${(t.visitorLog || []).length}`);
console.log(`  风铃 ${garden.chimes.length} 只 · 归档 ${garden.archive.length} 条 · 弹幕 ${garden.barrage.length} 条`);
console.log(`  庭院 revision ${garden.revision} · 评论 ${comments.length} 条`);
