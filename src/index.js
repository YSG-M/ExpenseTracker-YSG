// Worker entry: static page, JSON API under /api/*, and the daily cron.
import { loadConfig } from './config.js';
import { HttpError, json } from './http.js';
import { matchRoute } from './routes.js';
import { ValidationError } from './core/validate.js';
import { readSessionCookie, verifySession } from './auth/session.js';

export default {
  /** @param {Request} request @param {import('./config.js').Env} env */
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      return await handleApi(request, env, url);
    } catch (err) {
      if (err instanceof HttpError) return json({ ...err.data, error: err.message }, err.status);
      if (err instanceof ValidationError) return json({ error: err.message }, 400);
      console.error('api error', request.method, url.pathname, err);
      return json({ error: '服务器出错了，请稍后再试' }, 500);
    }
  },

  async scheduled() {
    // Daily jobs (exchange rates) are registered here when they are built.
  },
};

/** @param {Request} request @param {import('./config.js').Env} env @param {URL} url */
async function handleApi(request, env, url) {
  // CSRF guard: state-changing calls must be same-origin JSON.
  if (request.method !== 'GET') {
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) throw new HttpError(403, '不允许的来源');
    if (!(request.headers.get('content-type') || '').includes('application/json')) {
      throw new HttpError(415, '需要 JSON');
    }
  }
  const config = loadConfig(env);
  const match = matchRoute(request.method, url.pathname);
  if (!match) throw new HttpError(404, '没有这个接口');
  if (!match.route.public && !(await verifySession(config.sessionSecret, readSessionCookie(request)))) {
    throw new HttpError(401, '请先登录');
  }
  return match.route.handler({ request, url, config, params: match.params });
}
