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

function isJson(event) {
  return contentType(event) === 'application/json';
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
