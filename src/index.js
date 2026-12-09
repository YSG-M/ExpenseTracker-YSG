// Worker entry: static page, JSON API under /api/*, and the daily cron.
import { loadConfig } from './config.js';
import { HttpError, json } from './http.js';
import { matchRoute } from './routes.js';
import { ValidationError } from './core/validate.js';
import { translate } from '../public/shared/i18n.js';
import { updateLatestRates } from './jobs/fx-update.js';
import { readSessionCookie, verifySession } from './auth/session.js';

export default {
  /** @param {Request} request @param {import('./config.js').Env} env */
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      return await handleApi(request, env, url);
    } catch (err) {
      const lang = request.headers.get('x-lang') === 'en' ? 'en' : 'zh';
      if (err instanceof HttpError)
        return json({ ...err.data, error: translate(lang, err.key, err.params) }, err.status);
      if (err instanceof ValidationError) return json({ error: translate(lang, err.key, err.params) }, 400);
      console.error('api error', request.method, url.pathname, err);
      return json({ error: translate(lang, '服务器出错了，请稍后再试') }, 500);
    }
  },

  /** Daily cron (wrangler.toml): download the latest exchange rates. */
  async scheduled(
    /** @type {unknown} */ _event,
    /** @type {import('./config.js').Env} */ env,
    /** @type {{ waitUntil: (p: Promise<unknown>) => void }} */ ctx,
  ) {
    const config = loadConfig(env);
    ctx.waitUntil(
      updateLatestRates(config.db).catch((err) =>
        console.error('daily rate update failed:', err instanceof Error ? err.message : err),
      ),
    );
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
