const { rest } = require('./db');
const { HttpError, isJson, readJson } = require('./http');

function toComment(row) {
  return {
    id: row.id,
    name: row.name,
    content: row.content,
    created_at: new Date(row.created_at).toISOString(),
  };
}

async function listComments() {
  const rows = await rest('/comments?select=id,name,content,created_at&order=id.desc&limit=50');
  return { status: 200, body: { comments: (Array.isArray(rows) ? rows : []).map(toComment) } };
}

async function createComment(event) {
  if (!isJson(event)) throw new HttpError(415, '提交内容必须为 JSON。');

  const data = readJson(event, '请输入评论内容。');
  const name = typeof data?.name === 'string' ? data.name.trim() : '';
  const content = typeof data?.content === 'string' ? data.content.trim() : '';
  if (!name || name.length > 40 || !content || content.length > 1000 || /\u0000/.test(name + content)) {
    throw new HttpError(400, '请输入 1–40 字的昵称和 1–1000 字的评论。');
  }

  await rest('/comments', {
    method: 'POST',
    body: { name, content },
    prefer: 'return=minimal',
  });
  return { status: 201, body: { ok: true } };
}

module.exports = { listComments, createComment };
