import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile, mkdir, rename, copyFile, unlink } from 'node:fs/promises';
import { randomUUID, createHash } from 'node:crypto';
import { createFileKv } from '../server/file-kv.js';
import { json, HttpError, fail, readJson } from '../server/_shared/http.js';
import { validate } from './config.mjs?v=1.4.0';
import { DEFAULTS } from './rules.mjs?v=1.4.0';
import { onRequest as leaderboard, MAX_REPORT_BYTES } from '../server/api/legend.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const configFile = path.join(root, 'config.json');
const kv = createFileKv(path.join(root, '.local'));
const portIndex = process.argv.indexOf('--port');
const startPort = Number(portIndex < 0 ? process.env.PORT || 8150 : process.argv[portIndex + 1]);
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp',
};
const assets = new Set([
  'index.html', 'style.css', 'game.js', 'ui.js', 'scene.js', 'hero-frames.js', 'records.js', 'engine.mjs', 'rules.mjs',
  'art/attack-shaolin.webp', 'art/attack-wudang.webp', 'art/attack-tang.webp',
  'art/attack-emei.webp', 'art/attack-beggar.webp', 'art/attack-spear.webp',
  'art/army.webp', 'art/heroes.webp', 'art/court.webp', 'art/faces.webp', 'art/pass.webp', 'art/title.webp', 'art/dawn.webp',
  'admin.html', 'admin.css', 'admin.js', 'config.mjs',
]);
let configQueue = Promise.resolve();

async function snapshot() {
  let text;
  try { text = await readFile(configFile, 'utf8'); }
  catch (err) {
    if (err.code !== 'ENOENT') throw err;
    return { game: 'legend', revision: 'default', config: null };
  }
  // 无效配置不进入游戏，仍保留文件修订号，供工坊确认备份和替换。
  const file = { game: 'legend', revision: createHash('sha256').update(text).digest('hex') };
  let config;
  try { config = JSON.parse(text); }
  catch { return { ...file, error: 'config.json 不是有效的 JSON。' }; }
  const [issue] = validate(config);
  return issue ? { ...file, error: issue.message } : { ...file, config };
}

async function configure(request) {
  if (request.method === 'GET') {
    const file = await snapshot();
    return json(file, file.error ? 422 : 200);
  }
  if (!['PUT', 'DELETE'].includes(request.method)) throw new HttpError(405, '方法不支持');
  const body = await readJson(request, '配置不能为空', 512 * 1024);
  const update = configQueue.then(async () => {
    const current = await snapshot();
    if (body?.revision !== current.revision) throw new HttpError(409, '其他窗口已保存。请先导出草稿，再刷新并合并。');
    if (request.method === 'PUT') {
      const errors = validate(body.config, current.config || DEFAULTS);
      if (errors.length) throw new HttpError(400, errors[0].message);
    }
    const exists = current.revision !== 'default';
    if (exists) {
      const dir = path.join(root, '.backups');
      await mkdir(dir, { recursive: true });
      await copyFile(configFile, path.join(dir, Date.now() + '-' + randomUUID() + '.json'));
    }
    if (request.method === 'PUT') {
      const tmp = configFile + '.' + randomUUID() + '.tmp';
      await writeFile(tmp, JSON.stringify(body.config, null, 2) + '\n', 'utf8');
      await rename(tmp, configFile);
    } else if (exists) await unlink(configFile);
    return json(await snapshot());
  });
  configQueue = update.catch(() => {});
  return update;
}

async function serve(req) {
  const host = req.headers.host;
  if (host !== '127.0.0.1:' + req.socket.localPort && host !== 'localhost:' + req.socket.localPort) {
    throw new HttpError(403, '仅限本机访问');
  }
  const origin = 'http://' + host;
  const url = new URL(req.url, origin);
  if (url.origin !== origin || (req.headers.origin && req.headers.origin !== origin)) throw new HttpError(403, '仅限同源请求');
  const { pathname } = url;
  if (pathname.startsWith('/api/')) {
    const max = pathname === '/api/config' ? 512 * 1024 : MAX_REPORT_BYTES;
    let bytes = 0;
    const chunks = [];
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      bytes += chunk.length;
      if (bytes > max) {
        req.resume();
        throw new HttpError(413, '内容过长');
      }
      chunks.push(chunk);
    }
    const request = new Request(url, { method: req.method, headers: req.headers, body: bytes ? Buffer.concat(chunks) : undefined });
    if (pathname === '/api/config') return configure(request);
    if (pathname === '/api/legend/leaderboard') return leaderboard({ request, kv });
    throw new HttpError(404, '接口不存在');
  }
  if (!['HEAD', 'GET'].includes(req.method)) throw new HttpError(405, '方法不支持');
  const file = pathname === '/' ? 'index.html' : pathname.slice(1);
  if (!assets.has(file)) return new Response('Not found', { status: 404 });
  return new Response(await readFile(path.join(root, file)), { headers: { 'Content-Type': mime[path.extname(file)] } });
}

const server = http.createServer(async (req, res) => {
  const response = await serve(req).catch(err => fail(err, '无法读写本地文件，请检查配置。'));
  res.writeHead(response.status, {
    ...Object.fromEntries(response.headers), 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
  });
  if (req.method === 'HEAD') res.end();
  else res.end(Buffer.from(await response.arrayBuffer()));
});

if (!Number.isInteger(startPort) || startPort < 1 || startPort > 65535) throw new Error('端口应在 1–65535 之间');
let port = startPort;
server.on('error', error => {
  if (error.code === 'EADDRINUSE' && port < Math.min(65535, startPort + 10)) server.listen(++port, '127.0.0.1');
  else throw error;
});
server.once('listening', () => {
  const base = 'http://127.0.0.1:' + port + '/';
  console.log('群侠守关录　' + base + '\n配置工坊　　' + base + 'admin.html\n按 Ctrl+C 关闭本机服务。');
  if (process.argv.includes('--no-open')) return;
  const url = base + (process.argv.includes('--admin') ? 'admin.html' : '');
  const [cmd, ...args] = process.platform === 'darwin' ? ['open', url] :
    process.platform === 'win32' ? ['cmd', '/c', 'start', '', url] : ['xdg-open', url];
  const child = spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true });
  child.on('error', () => console.log('请在浏览器打开 ' + url));
  child.unref();
});
server.listen(port, '127.0.0.1');
