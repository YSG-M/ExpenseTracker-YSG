// The only place the page talks to the server. Throws ApiError with the server's Chinese message.

export class ApiError extends Error {
  /** @param {number} status @param {string} message @param {Record<string, any>} [data] the rest of the error body */
  constructor(status, message, data = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

/**
 * @param {string} method @param {string} path @param {unknown} [body]
 * @returns {Promise<any>}
 */
export async function call(method, path, body) {
  /** @type {RequestInit} */
  const init = { method, headers: {}, credentials: 'same-origin' };
  if (method !== 'GET') {
    init.headers = { 'content-type': 'application/json' };
    init.body = JSON.stringify(body ?? {}); // the CSRF guard wants a JSON body on every non-GET
  }
  let res;
  try {
    res = await fetch(path, init);
  } catch {
    throw new ApiError(0, '连不上服务器，请检查网络');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `出错了（${res.status}）`, data);
  return data;
}
