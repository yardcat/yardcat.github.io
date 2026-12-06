import { HttpError, json, readJson } from '../_shared/http.js';
import { resolveKv } from '../_shared/kv.js';

const COMMENTS_KEY = 'comments';
const LIMIT = 50;

function normalize(value) {
  return Array.isArray(value) ? value.filter(entry => entry && entry.id) : [];
}

async function readComments(kv) {
  return normalize(await kv.get(COMMENTS_KEY, 'json'));
}

export async function onRequest(context) {
  const { request, env } = context;
  const kv = resolveKv(env);

  try {
    if (request.method === 'GET') {
      return json({ comments: (await readComments(kv)).slice(0, LIMIT) });
    }

    if (request.method !== 'POST') {
      return json({ error: '不支持此请求方法。' }, 405, { Allow: 'GET, POST' });
    }

    const data = await readJson(request, '请输入评论内容。');
    const name = typeof data?.name === 'string' ? data.name.trim() : '';
    const content = typeof data?.content === 'string' ? data.content.trim() : '';
    if (!name || name.length > 40 || !content || content.length > 1000 || /\u0000/.test(name + content)) {
      throw new HttpError(400, '请输入 1–40 字的昵称和 1–1000 字的评论。');
    }

    const entry = {
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
      name,
      content,
      created_at: new Date().toISOString(),
    };
    const comments = [entry, ...(await readComments(kv))].slice(0, LIMIT);
    await kv.put(COMMENTS_KEY, JSON.stringify(comments));
    return json({ ok: true }, 201);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    console.error('comments failed', error);
    return json({ error: '评论服务暂时无法使用，请稍后重试。' }, 503);
  }
}
