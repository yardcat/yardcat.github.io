const { HttpError, originOf, pathOf } = require('./http');
const { listComments, createComment } = require('./comments');
const { garden, barrage } = require('./garden');

const PAGES_ORIGIN = process.env.PAGES_ORIGIN || 'https://yardcat.github.io';

const routes = new Map([
  ['/api/comments', { GET: listComments, POST: createComment, denied: '请从评论页面访问。' }],
  ['/api/garden', { GET: garden, POST: garden, denied: '请从庭院页面访问。' }],
  ['/api/garden/barrage', { GET: barrage, POST: barrage, denied: '请从庭院页面访问。' }],
]);

function respond(status, data, headers = {}) {
  return {
    statusCode: status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
    body: JSON.stringify(data),
  };
}

exports.main = async event => {
  const path = pathOf(event);
  const method = String(event.httpMethod || 'GET').toUpperCase();
  const origin = originOf(event);
  const route = routes.get(path);

  const cors = { Vary: 'Origin' };
  if (origin === PAGES_ORIGIN) cors['Access-Control-Allow-Origin'] = origin;

  if (origin && origin !== PAGES_ORIGIN) {
    return respond(403, { error: route ? route.denied : '请从站点页面访问。' }, cors);
  }

  if (!route) return respond(404, 'Not found', cors);

  if (method === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: {
        ...cors,
        Allow: 'GET, POST, OPTIONS',
        'Access-Control-Allow-Methods': 'GET, POST',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
      body: '',
    };
  }

  const handler = route[method];
  if (!handler) {
    return respond(405, { error: '不支持此请求方法。' }, { ...cors, Allow: 'GET, POST, OPTIONS' });
  }

  try {
    const { status, body } = await handler({ ...event, httpMethod: method });
    return respond(status, body, cors);
  } catch (error) {
    if (error instanceof HttpError) {
      return respond(error.status, { error: error.message }, cors);
    }
    console.error('CloudBase database request failed', error);
    return respond(503, {
      error: path === '/api/comments'
        ? '评论服务暂时无法使用，请稍后重试。'
        : '庭院暂时无法保存或读取，请稍后重试。',
    }, cors);
  }
};
