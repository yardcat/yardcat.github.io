// CloudBase PostgreSQL 数据访问层。
// 走官方 PG HTTP API（PostgREST 风格），用环境级 API Key 鉴权，
// 不依赖 pg TCP 客户端，也就不需要 PGHOST/PGUSER/PGPASSWORD 和 VPC 绑定。
// 文档：https://docs.cloudbase.net/api-reference/webv3/postgresql/fetch

const ENV_ID = process.env.PG_ENV_ID || 'cssly-d1gmi4ctxa813545e';
const BASE = (process.env.PG_REST_BASE || `https://${ENV_ID}.api.tcloudbasegateway.com/v1/rdb/rest`).replace(/\/+$/, '');
const API_KEY = process.env.CLOUDBASE_API_KEY || '';
const TIMEOUT = Number(process.env.PG_REST_TIMEOUT_MS || 8000);

class RestError extends Error {
  constructor(status, code, message, path) {
    super(message);
    this.name = 'RestError';
    this.status = status;
    this.code = code;
    this.path = path;
  }
}

async function rest(path, options = {}) {
  if (!API_KEY) {
    throw new RestError(0, 'MISSING_API_KEY', 'CLOUDBASE_API_KEY 未配置，无法访问 CloudBase PostgreSQL', path);
  }

  const { method = 'GET', body, prefer } = options;
  const headers = {
    Authorization: `Bearer ${API_KEY}`,
    Accept: 'application/json',
  };
  if (prefer) headers.Prefer = prefer;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT),
    });
  } catch (error) {
    throw new RestError(0, 'NETWORK', `PostgreSQL 网关不可达：${error.message}`, path);
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    const detail = (data && (data.message || data.error_description || data.error || data.hint)) || `HTTP ${response.status}`;
    throw new RestError(response.status, data && data.code, detail, path);
  }

  return data;
}

module.exports = { rest, RestError, BASE };
