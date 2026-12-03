const { pool } = require('./db');
const { HttpError, isJson, readJson } = require('./http');

const CREATED_AT = `to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;

async function listComments() {
  const { rows } = await pool.query(
    `SELECT id, name, content, ${CREATED_AT} AS created_at
     FROM comments ORDER BY id DESC LIMIT 50`,
  );
  return { status: 200, body: { comments: rows } };
}

async function createComment(event) {
  if (!isJson(event)) throw new HttpError(415, '提交内容必须为 JSON。');

  const data = readJson(event, '请输入评论内容。');
  const name = typeof data?.name === 'string' ? data.name.trim() : '';
  const content = typeof data?.content === 'string' ? data.content.trim() : '';
  if (!name || name.length > 40 || !content || content.length > 1000 || /\u0000/.test(name + content)) {
    throw new HttpError(400, '请输入 1–40 字的昵称和 1–1000 字的评论。');
  }

  await pool.query('INSERT INTO comments (name, content) VALUES ($1, $2)', [name, content]);
  return { status: 201, body: { ok: true } };
}

module.exports = { listComments, createComment };
