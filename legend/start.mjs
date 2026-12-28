// 仅托管游戏实际使用的本地文件，存档由浏览器保管。
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.webp': 'image/webp' };
const entries = new Set(['index.html', 'style.css', 'engine.mjs', 'hero-frames.js', 'scene.js', 'ui.js', 'game.js']);
const port = Number(process.argv[2] || process.env.PORT || 8787);
const server = createServer(async (request, response) => {
  const path = request.url.split('?')[0];
  const name = path === '/' ? 'index.html' : path.slice(1);
  if (!entries.has(name) && !/^art\/[a-z-]+\.webp$/.test(name)) return response.writeHead(404).end();
  try {
    const bytes = await readFile(new URL(name, import.meta.url));
    response.writeHead(200, { 'Content-Type': types[extname(name)], 'Cache-Control': 'no-cache' }).end(bytes);
  } catch { response.writeHead(404).end(); }
});
server.listen(port, '127.0.0.1', () => console.log(`长明 · 雁回关  http://127.0.0.1:${server.address().port}/`));
