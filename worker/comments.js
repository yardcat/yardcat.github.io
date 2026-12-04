import { handleBarrage, handleGarden } from './garden.js';
import { handleTreasure } from './treasure.js';

const MAX_BODY_BYTES = 8192;
const GITHUB_PAGES_ORIGIN = 'https://yardcat.github.io';
const gardenRoutes = new Map([
  ['/api/garden/treasure', handleTreasure],
  ['/api/garden', handleGarden],
  ['/api/garden/barrage', handleBarrage],
]);

async function readJson(request, missingMessage) {
  const reader = request.body?.getReader();
  if (!reader) return { error: missingMessage, status: 400 };

  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let body = '';
  let data;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return { error: '提交内容过长。', status: 413 };
      }
      body += decoder.decode(value, { stream: true });
    }
    data = JSON.parse(body + decoder.decode());
  } catch {
    return { error: '无法读取提交内容。', status: 400 };
  } finally {
    reader.releaseLock();
  }

  return { data };
}

function isJson(request) {
  return request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json';
}

async function readComment(request) {
  const result = await readJson(request, '请输入评论内容。');
  if (result.error) return result;
  const { data } = result;
  const name = typeof data?.name === 'string' ? data.name.trim() : '';
  const content = typeof data?.content === 'string' ? data.content.trim() : '';
  if (!name || name.length > 40 || !content || content.length > 1000 || /\u0000/.test(name + content)) {
    return { error: '请输入 1–40 字的昵称和 1–1000 字的评论。', status: 400 };
  }
  return { name, content };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const garden = gardenRoutes.get(url.pathname);
    if (!garden && url.pathname !== '/api/comments') return new Response('Not found', { status: 404 });

    const origin = request.headers.get('Origin');
    const headers = {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Origin',
    };
    if (origin === GITHUB_PAGES_ORIGIN) headers['Access-Control-Allow-Origin'] = origin;
    const json = (data, status = 200, extraHeaders = {}) => Response.json(data, {
      status,
      headers: { ...headers, ...extraHeaders },
    });

    if (origin && origin !== url.origin && origin !== GITHUB_PAGES_ORIGIN) {
      return json({ error: garden ? '请从庭院页面访问。' : '请从评论页面访问。' }, 403);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...headers,
          Allow: 'GET, POST, OPTIONS',
          'Access-Control-Allow-Methods': 'GET, POST',
        'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }

    if (garden) {
      if (request.method !== 'GET' && request.method !== 'POST') {
        return json({ error: '不支持此请求方法。' }, 405, { Allow: 'GET, POST, OPTIONS' });
      }
      return garden(request, env.DB, json, readJson, isJson);
    }

    try {
      if (request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT id, name, content, created_at FROM comments ORDER BY id DESC LIMIT 50',
        ).all();
        return json({ comments: results });
      }

      if (request.method !== 'POST') {
        return json({ error: '不支持此请求方法。' }, 405, { Allow: 'GET, POST, OPTIONS' });
      }

      if (!isJson(request)) {
        return json({ error: '提交内容必须为 JSON。' }, 415);
      }

      const { name, content, error, status } = await readComment(request);
      if (error) return json({ error }, status);

      await env.DB.prepare('INSERT INTO comments (name, content) VALUES (?, ?)')
        .bind(name, content).run();
      return json({ ok: true }, 201);
    } catch (error) {
      console.error('Comments database request failed', error);
      return json({ error: '评论服务暂时无法使用，请稍后重试。' }, 503);
    }
  },
};
