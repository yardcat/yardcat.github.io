import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const configFile = path.join(rootDir, 'config.json');
const host = process.env.HOST || '127.0.0.1';
const basePort = parsePort(process.argv.slice(2), process.env.PORT) || 8130;
const shouldOpen = !process.argv.includes('--no-open');
const MAX_BODY_BYTES = 2 * 1024 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
};

function parsePort(args, envPort) {
  const idx = args.indexOf('--port');
  const raw = idx >= 0 ? args[idx + 1] : envPort;
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 && num < 65536 ? num : null;
}

function resolveSafePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const fullPath = path.resolve(rootDir, relative);
  if (fullPath !== rootDir && !fullPath.startsWith(rootDir + path.sep)) {
    return null;
  }
  return fullPath;
}

function openBrowser(url) {
  try {
    let cmd;
    let args;
    if (process.platform === 'darwin') {
      cmd = 'open';
      args = [url];
    } else if (process.platform === 'win32') {
      cmd = 'cmd';
      args = ['/c', 'start', '', url];
    } else {
      cmd = 'xdg-open';
      args = [url];
    }
    const child = spawn(cmd, args, {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.on('error', () => {
      console.log(`未能自动打开浏览器，请手动访问: ${url}`);
    });
    child.unref();
  } catch {
    console.log(`未能自动打开浏览器，请手动访问: ${url}`);
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('配置体积超过 2MB 上限'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(text));
      } catch {
        reject(new Error('无效的 JSON 格式'));
      }
    });
    req.on('error', reject);
  });
}

function isValidConfigObject(obj) {
  return (
    obj &&
    typeof obj === 'object' &&
    !Array.isArray(obj) &&
    Array.isArray(obj.EVENTS) &&
    Array.isArray(obj.FAMILY) &&
    obj.ITEMS &&
    typeof obj.ITEMS === 'object'
  );
}

function handleConfigApi(req, res) {
  if (req.method === 'GET') {
    fs.stat(configFile, (statErr, stat) => {
      if (statErr) {
        sendJson(res, 200, { exists: false, config: null, updatedAt: null });
        return;
      }
      fs.readFile(configFile, 'utf8', (readErr, text) => {
        if (readErr) {
          sendJson(res, 500, { ok: false, error: '读取 config.json 失败' });
          return;
        }
        try {
          sendJson(res, 200, { exists: true, config: JSON.parse(text), updatedAt: stat.mtimeMs });
        } catch {
          sendJson(res, 500, { ok: false, error: 'config.json 内容损坏，无法解析' });
        }
      });
    });
    return;
  }

  if (req.method === 'PUT' || req.method === 'POST') {
    readJsonBody(req)
      .then((body) => {
        const candidate = body && body.config && typeof body.config === 'object' ? body.config : body;
        if (!isValidConfigObject(candidate)) {
          sendJson(res, 400, { ok: false, error: '配置缺少必需字段（EVENTS / FAMILY / ITEMS）' });
          return;
        }
        const tmpFile = `${configFile}.tmp`;
        fs.writeFile(tmpFile, JSON.stringify(candidate, null, 2) + '\n', 'utf8', (writeErr) => {
          if (writeErr) {
            sendJson(res, 500, { ok: false, error: `写入失败: ${writeErr.message}` });
            return;
          }
          fs.rename(tmpFile, configFile, (renErr) => {
            if (renErr) {
              sendJson(res, 500, { ok: false, error: `保存失败: ${renErr.message}` });
              return;
            }
            sendJson(res, 200, { ok: true, updatedAt: Date.now() });
          });
        });
      })
      .catch((err) => {
        sendJson(res, 400, { ok: false, error: err.message });
      });
    return;
  }

  if (req.method === 'DELETE') {
    fs.unlink(configFile, (err) => {
      if (err && err.code !== 'ENOENT') {
        sendJson(res, 500, { ok: false, error: `删除失败: ${err.message}` });
        return;
      }
      sendJson(res, 200, { ok: true });
    });
    return;
  }

  sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
}

function createStaticServer() {
  return http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    if (reqPath === '/api/config') {
      handleConfigApi(req, res);
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    let filePath;
    try {
      filePath = resolveSafePath(req.url || '/');
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    if (!filePath) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    fs.stat(filePath, (err, stat) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }

      const target = stat.isDirectory() ? path.join(filePath, 'index.html') : filePath;
      fs.readFile(target, (readErr, data) => {
        if (readErr) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not Found');
          return;
        }
        const ext = path.extname(target).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        res.writeHead(200, {
          'Content-Type': contentType,
          'Cache-Control': 'no-store',
        });
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        res.end(data);
      });
    });
  });
}

function listenWithFallback(port, retriesLeft) {
  const server = createStaticServer();

  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && retriesLeft > 0) {
      console.log(`端口 ${port} 已被占用，尝试端口 ${port + 1}...`);
      listenWithFallback(port + 1, retriesLeft - 1);
      return;
    }
    console.error(`启动失败: ${err.message}`);
    process.exit(1);
  });

  server.listen(port, host, () => {
    const displayHost = host === '0.0.0.0' ? '127.0.0.1' : host;
    const url = `http://${displayHost}:${port}/`;
    const adminUrl = `http://${displayHost}:${port}/admin.html`;
    console.log(`本地服务已启动: ${url}`);
    console.log(`配置管理工具:   ${adminUrl}`);
    console.log('按 Ctrl+C 停止本地服务。');
    if (shouldOpen) {
      openBrowser(url);
    }

    const shutdown = () => {
      server.close(() => process.exit(0));
    };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  });
}

console.log('正在启动本地服务...');
listenWithFallback(basePort, 10);
