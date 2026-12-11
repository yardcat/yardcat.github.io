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
//   ADMIN_ORIGIN 可选，独立 HTTPS 管理入口，端口从完整 URL 读取
//   ADMIN_TLS_CERT / ADMIN_TLS_KEY / ADMIN_PASSWORD_FILE 启用管理入口时必填
//   HOST         默认 0.0.0.0
//   ROOT         静态站根目录，默认仓库根
//   DATA_DIR     数据目录，默认 <ROOT>/data
import http from 'node:http';
import https from 'node:https';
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
import { createFileKv } from './file-kv.js';
import { createAdminHandler } from './admin/admin.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.env.ROOT || path.join(HERE, '..'));
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const PORT = Number(process.env.PORT || 8080);
const MAHJONG_PORT = Number(process.env.MAHJONG_PORT || 0);
const HOST = process.env.HOST || '0.0.0.0';
const configuredAdminOrigin = process.env.ADMIN_ORIGIN;
const adminOrigin = configuredAdminOrigin ? new URL(configuredAdminOrigin) : null;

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
]);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
};

const COMPRESSIBLE = /^(text\/|application\/(json|javascript)|image\/svg)/;
const gzipCache = new Map(); // 绝对路径 -> { mtimeMs, size, body }

// 只暴露站点内容。仓库里还有 server/ tests/ AGENTS.md
// 这些源码与文档，一律不对外，避免把接口实现和运维细节泄露出去。
const PUBLIC_PREFIXES = ['/tree/', '/feed/', '/fireworks/', '/assets/'];
const MAHJONG_ASSETS = new Set([
  '/tree/style.css',
  '/tree/mahjong-sakura.webp',
  '/tree/mahjong-crystal-frame.webp',
  '/tree/character-limit.js',
  '/tree/shared-garden.js',
  '/tree/mahjong.js',
  '/tree/mahjong-art.js',
  '/tree/mahjong-engine.mjs',
  '/tree/mahjong-rules.mjs',
  '/tree/mahjong-view.js',
]);

function isPublic(pathname) {
  if (['/', '/index.html', '/majiang/index.html'].includes(pathname)) return true;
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

async function sendWebResponse(res, response, headOnly, allowCookie = false) {
  const headers = {};
  response.headers.forEach((value, name) => {
    if (allowCookie || name !== 'set-cookie') headers[name] = value;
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

    if (!mahjongOnly && adminOrigin && routeKey === '/admin' && ['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(302, { Location: `${adminOrigin.origin}/admin/`, 'Cache-Control': 'no-store' }).end();
      return;
    }

    if (mahjongOnly ? !isMj && !isFreeMahjongApi && !MAHJONG_ASSETS.has(pathname) : MAHJONG_PORT && isMj) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404 Not Found');
      return;
    }

    const handler = routes.get(routeKey);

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
      const request = await toWebRequest(req);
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
  const port = Number(adminOrigin.port || 443);
  if (adminOrigin.protocol !== 'https:' || adminOrigin.href !== `${adminOrigin.origin}/`
    || [PORT, MAHJONG_PORT].includes(port)) {
    throw new Error('ADMIN_ORIGIN 必须是使用独立端口的 HTTPS 站点地址。');
  }
  const { ADMIN_TLS_CERT, ADMIN_TLS_KEY, ADMIN_PASSWORD_FILE } = process.env;
  if (!ADMIN_TLS_CERT || !ADMIN_TLS_KEY || !ADMIN_PASSWORD_FILE) {
    throw new Error('管理后台需要配置证书、私钥和密码文件。');
  }
  const [cert, key, password] = await Promise.all([
    readFile(ADMIN_TLS_CERT), readFile(ADMIN_TLS_KEY), readFile(ADMIN_PASSWORD_FILE, 'utf8'),
  ]);
  const adminHandler = createAdminHandler(kv, DATA_DIR, adminOrigin.origin, password.trim());
  const listener = https.createServer({ cert, key, minVersion: 'TLSv1.2' }, async (req, res) => {
    try {
      if (req.headers.host !== adminOrigin.host) {
        res.writeHead(421).end();
        return;
      }
      const response = await adminHandler(await toWebRequest(req, adminOrigin.origin, 8192));
      await sendWebResponse(res, response, req.method === 'HEAD', true);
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
  return { listener, port };
}

const admin = adminOrigin ? await createAdminServer() : null;
const server = http.createServer(handleRequest);
server.listen(PORT, HOST, () => {
  console.log(`沙沙的后院已启动：http://${HOST}:${PORT}/tree/`);
  console.log(`静态根目录：${ROOT}`);
  console.log(`数据目录：${DATA_DIR}`);
});

const servers = [server];
if (admin) {
  servers.push(admin.listener);
  admin.listener.listen(admin.port, HOST, () => console.log(`管理入口：${adminOrigin.origin}/admin/`));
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
