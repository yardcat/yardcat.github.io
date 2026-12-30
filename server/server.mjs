// 自建服务器入口：一个进程同时提供静态站和 /api/*。
//
// 设计取舍：
//   - 不引框架。接口逻辑在 server/api/ 里，这里只做「Node 的 req/res
//     和 Web 标准 Request/Response 之间的翻译」，外加静态文件。
//   - 静态与接口同源，CORS 问题不存在，也不需要预检。
//   - 自带 gzip：首屏 style.css + garden.js 压完约 1/3，省流量也省时间。
//
// 环境变量：
//   PORT         默认 8080（备案前用非标端口，备案后改成 80）
//   MAHJONG_PORT 可选，为 /mj 单独监听的端口
//   ADMIN_SOCKET 可选，供 SSH 转发的私有 Unix 套接字路径
//   HOST         默认 0.0.0.0
//   ROOT         静态站根目录，默认仓库根
//   DATA_DIR     数据目录，默认 <ROOT>/data
import http from 'node:http';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { onRequest as garden } from './api/garden.js';
import { onRequest as barrage } from './api/garden/barrage.js';
import { onRequest as treasure } from './api/garden/treasure.js';
import { onRequest as mahjong, onFreeRequest as freeMahjong, onRecordsRequest as mahjongRecords } from './api/garden/mahjong.js';
import { onRequest as shashaMatch } from './api/garden/shasha-match.js';
import { onRequest as comments } from './api/comments.js';
import { onRequest as pond, subscribePond } from './api/pond.js';
import { onRequest as teacherRank } from './api/teacher.js';
import { onRequest as survivalRank } from './api/survival.js';
import { onRequest as legendRank, MAX_REPORT_BYTES } from './api/legend.js';
import { createFileKv } from './file-kv.js';
import { createAdminHandler } from './admin/admin.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.env.ROOT || path.join(HERE, '..'));
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const PORT = Number(process.env.PORT || 8080);
const MAHJONG_PORT = Number(process.env.MAHJONG_PORT || 0);
const HOST = process.env.HOST || '0.0.0.0';
const ADMIN_SOCKET = process.env.ADMIN_SOCKET;

const kv = createFileKv(DATA_DIR);

const routes = new Map([
  ['/api/garden', garden],
  ['/api/garden/barrage', barrage],
  ['/api/garden/treasure', treasure],
  ['/api/garden/mahjong', mahjong],
  ['/api/garden/mahjong-records', mahjongRecords],
  ['/api/majiang', freeMahjong],
  ['/api/garden/shasha-match', shashaMatch],
  ['/api/comments', comments],
  ['/api/pond', pond],
  ['/api/teacher/leaderboard', teacherRank],
  ['/api/survival/leaderboard', survivalRank],
  ['/api/legend/leaderboard', legendRank],
]);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

const COMPRESSIBLE = /^(text\/|application\/(json|javascript)|image\/svg|model\/gltf-binary)/;
const gzipCache = new Map(); // 绝对路径 -> { mtimeMs, size, body }

// 只暴露站点内容。仓库里还有 server/ tests/ AGENTS.md
// 这些源码与文档，一律不对外，避免把接口实现和运维细节泄露出去。
const PUBLIC_PREFIXES = ['/tree/', '/feed/', '/fireworks/', '/assets/'];
const DOLL_ASSETS = new Set([
  '/doll', '/doll/', '/doll/index.html', '/doll/style.css', '/doll/game.js',
  '/doll/scene.js', '/doll/model.js', '/doll/machine.js', '/doll/dolls.js',
  '/doll/claw.js', '/doll/physics.mjs', '/doll/sound.js', '/doll/arcade.webp',
]);
const TD_ASSETS = new Set([
  '/td', '/td/', '/td/index.html', '/td/style.css', '/td/game.js',
  '/td/rules.mjs', '/td/battle.mjs', '/td/score.mjs', '/td/scene.js', '/td/records.js',
  '/td/riverside.js', '/td/riverside-yard.webp', '/td/riverside-school.webp',
  '/td/guardians.webp', '/td/guardians-2.webp', '/td/ranks.webp', '/td/attack-fx.js', '/td/hero-motion.js',
  '/td/action-dawn.webp', '/td/action-jade.webp', '/td/action-mist.webp', '/td/action-moon.webp',
  '/td/friends.webp', '/td/action-friends.webp', '/td/recess.webp',
  '/td/campus.webp', '/td/campus-route.webp', '/td/towers.webp', '/td/mythic.webp', '/td/supplies.webp',
  '/td/moods.webp', '/td/gestures.webp', '/td/visitors.webp', '/td/parade.webp',
]);
const QUEQUE_ASSETS = new Set([
  '/queque', '/queque/', '/queque/index.html', '/queque/style.css',
  '/queque/rules.js', '/queque/game.js',
  '/queque/mountains.webp', '/queque/title.webp', '/queque/sparrow.webp',
]);
const FARM_ASSETS = new Set([
  '/farm', '/farm/', '/farm/index.html', '/farm/style.css', '/farm/gallery.js',
  '/farm/land.js', '/farm/world.js',
  '/farm/cottage.js', '/farm/art/limewash.webp',
  '/farm/art/sky.webp', '/farm/art/pigments.webp',
  '/farm/paint.js', '/farm/scenery.js', '/farm/sound.js', '/farm/art/cover.webp', '/farm/art/wheat.webp',
]);
const SURVIVAL_ASSETS = new Set([
  '/survival', '/survival/', '/survival/index.html',
  '/survival/style.css', '/survival/data.js', '/survival/icons.js', '/survival/game.js',
  '/survival/icons.svg', '/survival/icons-ui.svg', '/survival/rooms.svg',
  '/survival/bunker.svg', '/survival/bunker-cast.svg', '/survival/event-scenes.svg',
]);
const HOUSE_ASSETS = new Set([
  '/house', '/house/', '/house/index.html', '/house/style.css',
  '/house/core.js', '/house/audio.js', '/house/art.js', '/house/cat.js', '/house/game.js',
  '/house/room.js', '/house/assets/cabin-bedside.webp', '/house/assets/cabin-wide.webp',
  '/house/panorama.js', '/house/assets/cabin-bedside-pan.webp',
  '/house/quilt.js', '/house/assets/cabin-quilt.webp',
  '/house/assets/cabin-reading.webp', '/house/assets/cabin-reading-wide.webp',
  '/house/assets/cabin-door.webp', '/house/assets/cabin-door-wide.webp',
  '/house/assets/cabin-music.webp', '/house/assets/cabin-music-wide.webp',
  '/house/assets/cabin-ceiling.webp', '/house/assets/cabin-duvet.webp',
  '/house/assets/cat-poses.webp', '/house/assets/lake-seasons.webp', '/house/assets/knit.webp',
  '/house/assets/room-shell.webp', '/house/assets/cat-sprites.webp', '/house/assets/blanket-fg.webp',
  '/house/assets/outside-snow.webp', '/house/assets/outside-rain.webp', '/house/assets/outside-morning.webp',
]);
// 配置工坊、草稿、备份和设计文档只在本地使用。
const LEGEND_ASSETS = new Set([
  '/legend', '/legend/', '/legend/index.html', '/legend/style.css', '/legend/game.js',
  '/legend/ui.js', '/legend/scene.js', '/legend/hero-frames.js', '/legend/records.js', '/legend/rules.mjs', '/legend/engine.mjs',
  '/legend/art/attack-shaolin.webp', '/legend/art/attack-wudang.webp', '/legend/art/attack-tang.webp',
  '/legend/art/attack-emei.webp', '/legend/art/attack-beggar.webp', '/legend/art/attack-spear.webp',
  '/legend/art/pass.webp', '/legend/art/title.webp', '/legend/art/court.webp',
  '/legend/art/faces.webp', '/legend/art/heroes.webp', '/legend/art/army.webp', '/legend/art/dawn.webp',
]);
const NEWBEE_ASSETS = new Set([
  '/newbee', '/newbee/', '/newbee/index.html',
  '/newbee/style.css', '/newbee/game.js', '/newbee/rules.mjs',
  '/newbee/world.mjs', '/newbee/world-view.js',
  '/newbee/valley.webp', '/newbee/cast.webp', '/newbee/items.webp',
  '/newbee/arena.js', '/newbee/arena-engine.mjs', '/newbee/arena-art.js',
  '/newbee/arena.css', '/newbee/battlefield.webp',
]);
const POND_ASSETS = new Set([
  '/pond', '/pond/', '/pond/index.html', '/pond/garden.webp',
  '/pond/pond.css', '/pond/pond.js', '/pond/shoal.js', '/pond/koi.js', '/pond/water.js',
  '/pond/progress.mjs', '/pond/fishery.mjs', '/pond/fishing.js', '/pond/fishing.css',
  '/pond/together.js',
  '/pond/fish-world.js', '/pond/fish-models.js', '/pond/fish-coast.js',
  '/pond/fish-rod.js', '/pond/fish-table.js', '/pond/fish-guests.js',
  '/pond/river-bend.webp', '/pond/sea-cove.webp', '/pond/kitchen.webp',
  '/pond/scene.js', '/pond/tide.js', '/pond/rules.mjs', '/pond/garden.glb',
  '/pond/vendor/three-r180.js', '/pond/vendor/LICENSE-three.txt',
]);
const MAHJONG_ASSETS = new Set([
  '/tree/style.css',
  '/tree/mahjong-eye-rest.webp',
  '/tree/mahjong-celadon.webp',
  '/tree/mahjong-celadon.js',
  '/tree/mahjong-winter-lamp.css',
  '/tree/mahjong-winter-lamp.webp',
  '/tree/mahjong-winter-lamp-skin.webp',
  '/tree/mahjong-sakura.webp',
  '/tree/mahjong-sakura-skin.webp',
  '/tree/mahjong-sakura-tile.webp',
  '/tree/mahjong-sakura-atlas.webp',
  '/tree/mahjong-blue-gold.webp',
  '/tree/mahjong-blue-gold-skin.webp',
  '/tree/mahjong-blue-gold-tile.webp',
  '/tree/mahjong-crystal-frame.webp',
  '/tree/mahjong-tile-ivory.webp',
  '/tree/mahjong-tile-crystal.webp',
  '/tree/mahjong-glass-tiles.webp',
  '/tree/mahjong-button-pale.webp',
  '/tree/mahjong-button-rose.webp',
  '/tree/character-limit.js',
  '/tree/shared-garden.js',
  '/tree/mahjong.js',
  '/tree/mahjong-art.js',
  '/tree/mahjong-engine.mjs',
  '/tree/mahjong-rules.mjs',
  '/tree/mahjong-view.js',
  '/tree/mahjong-snow.js',
  '/tree/season-schedule.mjs',
  '/tree/snow-art.js',
]);

function isPublic(pathname) {
  if (['/', '/index.html', '/majiang/index.html'].includes(pathname)) return true;
  if (DOLL_ASSETS.has(pathname)) return true;
  if (TD_ASSETS.has(pathname)) return true;
  if (QUEQUE_ASSETS.has(pathname)) return true;
  if (FARM_ASSETS.has(pathname)) return true;
  if (SURVIVAL_ASSETS.has(pathname)) return true;
  if (HOUSE_ASSETS.has(pathname)) return true;
  if (LEGEND_ASSETS.has(pathname)) return true;
  if (NEWBEE_ASSETS.has(pathname)) return true;
  if (POND_ASSETS.has(pathname)) return true;
  if (['/zen', '/zen/', '/zen/index.html'].includes(pathname)) return true;
  const withSlash = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return PUBLIC_PREFIXES.some(prefix => withSlash.startsWith(prefix));
}

function normalizeKey(pathname) {
  const trimmed = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  return trimmed || '/';
}

// 把 Node 的请求体读成 Buffer，再交给 Web 标准 Request。
async function readBody(req, maxBytes = Infinity) {
  const chunks = [];
  let bytes = 0;
  const stream = maxBytes === Infinity ? req : req.iterator({ destroyOnReturn: false });
  for await (const chunk of stream) {
    bytes += chunk.length;
    if (bytes > maxBytes) break;
    chunks.push(chunk);
  }
  if (bytes > maxBytes) {
    req.resume();
    throw new RangeError('请求内容过长。');
  }
  return chunks.length ? Buffer.concat(chunks) : null;
}

async function toWebRequest(req, origin, maxBytes) {
  const host = req.headers.host || `localhost:${PORT}`;
  const url = new URL(req.url, origin ?? `http://${host}`);
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) value.forEach(item => headers.append(name, item));
    else headers.set(name, value);
  }
  const method = (req.method || 'GET').toUpperCase();
  const body = method === 'GET' || method === 'HEAD' ? null : await readBody(req, maxBytes);
  return new Request(url, { method, headers, body: body && body.length ? body : undefined });
}

async function sendWebResponse(res, response, headOnly) {
  const headers = {};
  response.headers.forEach((value, name) => {
    if (name !== 'set-cookie') headers[name] = value;
  });
  res.writeHead(response.status, headers);
  if (headOnly) return res.end();
  res.end(Buffer.from(await response.arrayBuffer()));
}

async function serveStatic(req, res, pathname, headOnly) {
  let relative;
  try {
    relative = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400).end('Bad Request');
    return;
  }
  // 短入口的页面通过 <base> 从各自的目录加载相对资源。
  if (relative === '/td' || relative === '/doll') relative += '/';
  if (relative.endsWith('/')) relative += 'index.html';

  const full = path.join(ROOT, relative);
  // 目录穿越防护：规范化之后必须仍在 ROOT 之内。
  if (full !== ROOT && !full.startsWith(ROOT + path.sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  let info;
  try {
    info = await stat(full);
    if (info.isDirectory()) {
      // /tree 这种不带斜杠的目录，补一个斜杠，否则相对路径会算错。
      res.writeHead(301, { Location: `${pathname}/` }).end();
      return;
    }
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404 Not Found');
    return;
  }

  const ext = path.extname(full).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const headers = {
    'Content-Type': type,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    // HTML 不缓存，改了立刻生效；带 ?v= 的资源走长缓存。
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=604800',
  };

  const acceptsGzip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  if (acceptsGzip && COMPRESSIBLE.test(type) && info.size > 1024) {
    let cached = gzipCache.get(full);
    if (!cached || cached.mtimeMs !== info.mtimeMs || cached.size !== info.size) {
      cached = {
        mtimeMs: info.mtimeMs,
        size: info.size,
        body: gzipSync(await readFile(full)),
      };
      gzipCache.set(full, cached);
    }
    headers['Content-Encoding'] = 'gzip';
    headers['Content-Length'] = cached.body.length;
    headers.Vary = 'Accept-Encoding';
    res.writeHead(200, headers);
    return res.end(headOnly ? undefined : cached.body);
  }

  const body = await readFile(full);
  headers['Content-Length'] = body.length;
  res.writeHead(200, headers);
  res.end(headOnly ? undefined : body);
}

async function handleRequest(req, res, mahjongOnly = false) {
  const started = Date.now();
  const headOnly = req.method === 'HEAD';
  let pathname = '/';

  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    pathname = url.pathname;
    const routeKey = normalizeKey(pathname);
    const isMj = routeKey === '/mj';
    const isFreeMahjongApi = routeKey === '/api/majiang';

    if (mahjongOnly ? !isMj && !isFreeMahjongApi && !MAHJONG_ASSETS.has(pathname) : MAHJONG_PORT && isMj) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404 Not Found');
      return;
    }

    const handler = routes.get(routeKey);

    // 事件流要边写边送出，不能经过会一次性读完整个响应体的 sendWebResponse。
    if (routeKey === '/api/pond/live' && req.method === 'GET') {
      return await subscribePond(kv, res, url.searchParams.get('client'));
    }

    if (handler) {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          Allow: 'GET, HEAD, POST, OPTIONS',
          'Access-Control-Allow-Methods': 'GET, HEAD, POST',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '7200',
        });
        return res.end();
      }
      const maxBytes = handler === legendRank ? MAX_REPORT_BYTES : Infinity;
      const request = await toWebRequest(req, undefined, maxBytes);
      const response = await handler({ request, kv });
      return await sendWebResponse(res, response, headOnly);
    }

    if (pathname.startsWith('/api/')) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' }).end(
        JSON.stringify({ error: '没有这个接口。' }),
      );
      return;
    }

    const staticPath = routeKey === '/majiang' || isMj ? '/majiang/index.html' : pathname;
    if (!isPublic(staticPath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404 Not Found');
      return;
    }

    return await serveStatic(req, res, staticPath, headOnly);
  } catch (error) {
    if (error instanceof RangeError && !res.headersSent && pathname.startsWith('/api/legend/')) {
      res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8', Connection: 'close' });
      return res.end(JSON.stringify({ error: '守关记录过长。' }));
    }
    console.error(`${req.method} ${pathname} 失败`, error);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    }
    res.end(JSON.stringify({ error: '服务器内部错误。' }));
  } finally {
    // 只记慢请求和接口调用，避免日志被静态资源刷爆。
    const cost = Date.now() - started;
    if (pathname.startsWith('/api/') || cost > 300) {
      console.log(`${req.method} ${pathname} ${cost}ms`);
    }
  }
}

async function createAdminServer() {
  if (!path.isAbsolute(ADMIN_SOCKET)) throw new Error('管理套接字必须使用绝对路径。');
  const directory = await stat(path.dirname(ADMIN_SOCKET));
  if (!directory.isDirectory() || directory.uid !== process.getuid?.() || (directory.mode & 0o077)) {
    throw new Error('管理套接字必须放在仅 garden 服务用户可访问的目录。');
  }
  const adminHandler = createAdminHandler(kv, DATA_DIR);
  return http.createServer(async (req, res) => {
    try {
      const host = req.headers.host ?? '';
      if (!/^127\.0\.0\.1:[1-9]\d{0,4}$/.test(host) || Number(host.split(':')[1]) > 65535) {
        res.writeHead(421).end();
        return;
      }
      const origin = new URL(`http://${host}`).origin;
      const response = await adminHandler(await toWebRequest(req, origin, 8192), origin);
      await sendWebResponse(res, response, req.method === 'HEAD');
    } catch (error) {
      if (error instanceof RangeError && !res.headersSent) {
        res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8', Connection: 'close' })
          .end(JSON.stringify({ error: '提交内容过长。' }));
        return;
      }
      console.error('管理后台请求失败', error);
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('管理后台请求失败。');
    }
  });
}

const admin = ADMIN_SOCKET ? await createAdminServer() : null;
const server = http.createServer(handleRequest);
server.listen(PORT, HOST, () => {
  console.log(`沙沙的后院已启动：http://${HOST}:${PORT}/tree/`);
  console.log(`静态根目录：${ROOT}`);
  console.log(`数据目录：${DATA_DIR}`);
});

const servers = [server];
if (admin) {
  servers.push(admin);
  admin.listen(ADMIN_SOCKET, () => console.log(`管理套接字已启动：${ADMIN_SOCKET}`));
}
if (MAHJONG_PORT) {
  // 两个端口共用同一个进程和 KV 写入队列，避免并发结算覆盖同一份存档。
  const mahjongServer = http.createServer((req, res) => handleRequest(req, res, true));
  servers.push(mahjongServer);
  mahjongServer.listen(MAHJONG_PORT, HOST, () => {
    console.log(`麻将入口已启动：http://${HOST}:${MAHJONG_PORT}/mj`);
  });
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    console.log(`收到 ${signal}，正在关闭…`);
    Promise.all(servers.map(server => new Promise(resolve => server.close(resolve))))
      .then(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  });
}
