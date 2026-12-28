import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { validateConfig } from './config.mjs';

const args = process.argv.slice(2);
const portIndex = args.indexOf('--port');
const port = Number(portIndex < 0 ? process.env.PORT || 8141 : args[portIndex + 1]);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('端口应为 1 到 65535 之间的整数');
  process.exit(1);
}

const host = '127.0.0.1';
const configPath = fileURLToPath(new URL('./config.json', import.meta.url));
const limit = 512 * 1024;
const files = new Set([
  'index.html', 'game.js', 'rules.mjs', 'world.mjs', 'world-view.js', 'style.css',
  'cast.webp', 'items.webp', 'valley.webp',
  'arena.js', 'arena-engine.mjs', 'arena-art.js', 'arena.css', 'battlefield.webp',
  'admin.html', 'admin.js', 'admin.css', 'config.mjs',
]);
const types = {
  html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', webp: 'image/webp',
  js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8',
};

function json(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function metadata() {
  try {
    const stat = statSync(configPath, { bigint: true });
    return { exists: true, updatedAt: Number(stat.mtimeMs), revision: `${stat.ino}-${stat.mtimeNs}` };
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return { exists: false, updatedAt: null, revision: 'default' };
  }
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= limit) chunks.push(chunk);
  }
  if (size > limit) throw new RangeError();
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function configApi(req, res, raw) {
  if (req.method === 'GET' || req.method === 'HEAD') {
    const meta = metadata();
    let config = null;
    if (meta.exists) {
      try {
        config = JSON.parse(readFileSync(configPath, 'utf8'));
        const [error] = validateConfig(config);
        if (error) return json(res, 422, { ...meta, error });
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        return json(res, 422, { ...meta, error: 'config.json 内容损坏，无法解析' });
      }
    }
    if (raw) return json(res, meta.exists ? 200 : 404, config);
    return json(res, 200, { ...meta, config });
  }
  if (raw || !['PUT', 'POST', 'DELETE'].includes(req.method)) return json(res, 405, { error: '此操作不支持' });
  let config;
  if (req.method !== 'DELETE') {
    if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
      return json(res, 415, { error: '请使用 application/json' });
    }
    let body;
    try {
      body = await readBody(req);
    } catch (error) {
      if (error instanceof RangeError) return json(res, 413, { error: '配置文件不能超过 512 KB' });
      return json(res, 400, { error: 'JSON 格式错误' });
    }
    config = body?.config ?? body;
    const [error] = validateConfig(config);
    if (error) return json(res, 400, { error });
  }

  // 读完请求后再比较版本，比较和替换之间不让另一个编辑窗口插入写入。
  const meta = metadata();
  const expected = req.headers['if-match'];
  if (expected && expected !== '"' + meta.revision + '"') {
    return json(res, 409, { error: '磁盘配置已变化。请先导出当前草稿，再重新载入。' });
  }
  if (req.method === 'DELETE') {
    if (meta.exists) unlinkSync(configPath);
  } else {
    const tmp = `${configPath}.${process.pid}.tmp`;
    try {
      writeFileSync(tmp, JSON.stringify(config, null, 2) + '\n', { flag: 'wx' });
      renameSync(tmp, configPath);
    } catch (error) {
      if (error.code !== 'EEXIST') {
        try { unlinkSync(tmp); } catch { /* 写入失败时临时文件可能尚未创建。 */ }
      }
      throw error;
    }
  }
  json(res, 200, { ok: true, ...metadata() });
}

async function serve(req, res) {
  const localPort = req.socket.localPort;
  const authority = req.headers.host;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  if (![`${host}:${localPort}`, `localhost:${localPort}`].includes(authority) ||
      (req.headers.origin && req.headers.origin !== 'http://' + authority)) {
    return json(res, 403, { error: '仅接受本机同源访问' });
  }
  const pathname = req.url.split('?')[0];
  if (pathname === '/api/config' || pathname === '/config.json') {
    return configApi(req, res, pathname === '/config.json');
  }
  if (!['GET', 'HEAD'].includes(req.method)) return json(res, 405, { error: '只支持读取' });
  const file = pathname === '/' ? 'index.html' : pathname === '/admin' ? 'admin.html' : pathname.slice(1);
  if (!files.has(file)) return json(res, 404, { error: '找不到页面' });
  const data = await readFile(new URL(file, import.meta.url));
  res.writeHead(200, { 'Content-Type': types[file.split('.').pop()], 'Content-Length': data.length });
  res.end(req.method === 'HEAD' ? undefined : data);
}

function openBrowser(url) {
  const [program, ...params] = process.platform === 'darwin' ? ['open', url] :
    process.platform === 'win32' ? ['cmd', '/c', 'start', '', url] : ['xdg-open', url];
  const child = spawn(program, params, { detached: true, stdio: 'ignore', windowsHide: true });
  const fallback = () => console.log('请在浏览器打开 ' + url);
  child.once('error', fallback);
  child.once('exit', code => { if (code) fallback(); });
  child.unref();
}

function ready(base, reused) {
  console.log('本地服务已启动: ' + base);
  console.log('配置管理工具:   ' + base + 'admin.html');
  console.log(reused ? '已复用运行中的 Newbee 服务。' : '按 Ctrl+C 停止本地服务。');
  if (!args.includes('--no-open')) openBrowser(base + (args.includes('--admin') ? 'admin.html' : ''));
}

function listen(candidate) {
  const base = `http://${host}:${candidate}/`;
  const server = http.createServer((req, res) => {
    res.setHeader('X-Newbee-Local', '1');
    serve(req, res).catch(error => {
      console.error(error.message);
      if (!res.headersSent) json(res, 500, { error: '文件读写失败，请检查本地服务的终端输出' });
      else res.destroy();
    });
  });
  server.once('error', async error => {
    if (error.code === 'EADDRINUSE') {
      // 先开游戏、再运行管理任务时复用同一服务，两个页面才能共用端口和配置。
      try {
        const response = await fetch(base, { method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(900) });
        if (response.ok && response.headers.get('x-newbee-local') === '1') return ready(base, true);
      } catch { /* 该端口可能是其他种类的服务。 */ }
      if (!args.includes('--strict-port') && candidate < Math.min(65535, port + 10)) {
        console.log(`端口 ${candidate} 被占用，改用 ${candidate + 1}`);
        return listen(candidate + 1);
      }
    }
    console.error('启动失败 ' + error.message);
    process.exitCode = 1;
  });
  server.listen(candidate, host, () => {
    ready(base, false);
    const stop = () => {
      server.close();
      server.closeIdleConnections?.();
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  });
}

console.log('正在启动本地服务...');
listen(port);
