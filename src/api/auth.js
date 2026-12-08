// Login / logout / session check endpoints.
import { json, readJson } from '../http.js';
import { checkLogin } from '../auth/login.js';
import { makeSession, sessionCookie, SESSION_DAYS } from '../auth/session.js';

/** @typedef {import('../http.js').Ctx} Ctx */

/** @param {Ctx} ctx */
export async function login({ request, config }) {
  const { password } = await readJson(request);
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  await checkLogin(config, ip, password);
  const token = await makeSession(config.sessionSecret);
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie(request, token, SESSION_DAYS * 86400) });
}

/** @param {Ctx} ctx */
export async function logout({ request }) {
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie(request, '', 0) });
}

/** Cheap call the page uses to learn whether it is logged in. */
export async function me() {
  return json({ ok: true });
}
