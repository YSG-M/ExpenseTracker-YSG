// Password login with a per-IP failure limit.
import { HttpError } from '../http.js';
import { countFailures, recordFailure } from '../db/login-fail.js';
import { safeEqual } from './session.js';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;
const FAIL_DELAY_MS = 600;

/**
 * Throws HttpError 429 when locked out, 401 on a wrong password.
 * @param {import('../config.js').Config} config @param {string} ip @param {unknown} password
 */
export async function checkLogin(config, ip, password, now = Date.now()) {
  if ((await countFailures(config.db, ip, now - WINDOW_MS)) >= MAX_FAILURES) {
    throw new HttpError(429, '密码错误次数太多，请 15 分钟后再试');
  }
  if (typeof password !== 'string' || !(await safeEqual(password, config.appPassword))) {
    await recordFailure(config.db, ip, now);
    await new Promise((resolve) => setTimeout(resolve, FAIL_DELAY_MS));
    throw new HttpError(401, '密码不对');
  }
}
