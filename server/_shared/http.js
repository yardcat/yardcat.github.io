// Edge Functions 只有 Web 标准 API，没有 Buffer / process。这里提供最小的响应与错误工具。
export const MAX_BODY_BYTES = 8192;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const encoder = new TextEncoder();

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extra,
    },
  });
}

export async function readJson(request, missingMessage, maxBodyBytes = MAX_BODY_BYTES) {
  const body = await request.text();
  if (!body) throw new HttpError(400, missingMessage);
  if (encoder.encode(body).length > maxBodyBytes) {
    throw new HttpError(413, '提交内容过长。');
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new HttpError(400, '无法读取提交内容。');
  }
}

// 统一兜底：HttpError 原样返回，其余按 503 处理，避免把内部堆栈暴露给前端。
export function fail(error, fallbackMessage) {
  if (error instanceof HttpError) return json({ error: error.message }, error.status);
  console.error('edge function failed', error);
  return json({ error: fallbackMessage }, 503);
}
