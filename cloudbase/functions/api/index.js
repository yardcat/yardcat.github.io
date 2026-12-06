const { HttpError, originOf, pathOf } = require('./http');
const { listComments, createComment } = require('./comments');
const { garden, barrage } = require('./garden');
const { treasure } = require('./treasure');

const PAGES_ORIGIN = process.env.PAGES_ORIGIN || 'https://yardcat.github.io';

const routes = new Map([
  ['/api/garden/treasure', { POST: treasure, denied: '请从庭院页面访问。' }],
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

// CBF 环境的 HTTP 请求信息在 context.httpContext，event 只是解析后的 JSON body。
// 还原成统一的 API 网关风格 event，使 http.js 的 pathOf/originOf/readJson 可直接复用。
function normalizeEvent(rawEvent, context) {
  const source = rawEvent && typeof rawEvent === 'object' ? rawEvent : {};
  const http = context?.httpContext;
  if (!http) return source;
  let path = '/';
  let query = {};
  try {
    const url = new URL(http.url);
    path = url.pathname;
    query = Object.fromEntries(url.searchParams);
  } catch {
    path = String(http.url || '/').split('?')[0];
  }
  return {
    ...source,
    path,
    httpMethod: http.httpMethod || 'GET',
    headers: http.headers || {},
    queryStringParameters: { ...(source.queryStringParameters || {}), ...query },
    // CBF 只按 Content-Type 决定要不要把 body 解析成对象。前端故意用 text/plain 躲开
    // CORS 预检，这时 rawEvent 是原始字符串，直接透传给 readJson 自己解析。
    body: typeof rawEvent === 'string'
      ? rawEvent
      : (Object.keys(source).length ? JSON.stringify(source) : ''),
    isBase64Encoded: false,
  };
}

exports.main = async function (rawEvent, context) {
  const event = normalizeEvent(rawEvent, context);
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
        // 浏览器默认只缓存 5 秒预检，等于每次 POST 都重发一次 OPTIONS（一次云函数调用）。
        // 这里拉到 Chrome 允许的上限，老页面或别的客户端也能少发。
        'Access-Control-Max-Age': '7200',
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
