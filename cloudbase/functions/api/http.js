const MAX_BODY_BYTES = 8192;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function contentType(event) {
  const headers = event.headers || {};
  const raw = headers['content-type'] || headers['Content-Type'] || '';
  return raw.split(';')[0].trim().toLowerCase();
}

// 前端故意用 text/plain 提交 JSON，好让请求落在 CORS 简单请求里、不发 OPTIONS 预检。
// 所以这里只判断「body 是不是 JSON」，不强制 Content-Type 必须是 application/json。
const JSON_BODY_TYPES = new Set(['application/json', 'text/plain']);

function isJson(event) {
  return JSON_BODY_TYPES.has(contentType(event));
}

function rawBody(event) {
  if (!event.body) return '';
  return event.isBase64Encoded
    ? Buffer.from(event.body, 'base64').toString('utf8')
    : event.body;
}

function readJson(event, missingMessage) {
  const body = rawBody(event);
  if (!body) throw new HttpError(400, missingMessage);
  if (Buffer.byteLength(body, 'utf8') > MAX_BODY_BYTES) {
    throw new HttpError(413, '提交内容过长。');
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new HttpError(400, '无法读取提交内容。');
  }
}

function originOf(event) {
  const headers = event.headers || {};
  return headers.origin || headers.Origin || '';
}

function pathOf(event) {
  const path = String(event.path || '/').replace(/\/+$/, '') || '/';
  if (path === '/') return '/api';
  if (path === '/api' || path.startsWith('/api/')) return path;
  return `/api${path}`;
}

module.exports = { HttpError, isJson, readJson, rawBody, originOf, pathOf, MAX_BODY_BYTES };
