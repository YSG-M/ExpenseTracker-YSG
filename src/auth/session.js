// Signed session cookie: "<expiresMs>.<hmac>". Same scheme as the Reminder app.
const te = new TextEncoder();
const COOKIE = 'ledger_session';
export const SESSION_DAYS = 90;

/** @param {ArrayBuffer} buf */
function b64url(buf) {
  let s = '';
  for (const x of new Uint8Array(buf)) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** @param {string} secret @param {string} msg */
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey(
    'raw',
    te.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return b64url(await crypto.subtle.sign('HMAC', key, te.encode(msg)));
}

/** Compares via SHA-256 digests so neither length nor content leaks through timing. */
export async function safeEqual(/** @type {string} */ a, /** @type {string} */ b) {
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', te.encode(String(a))),
    crypto.subtle.digest('SHA-256', te.encode(String(b))),
  ]);
  const x = new Uint8Array(ha);
  const y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** @param {string} secret @param {number} [now] */
export async function makeSession(secret, now = Date.now()) {
  const expires = String(now + SESSION_DAYS * 86400000);
  return `${expires}.${await hmac(secret, expires)}`;
}

/** @param {string} secret @param {string} token @param {number} [now] */
export async function verifySession(secret, token, now = Date.now()) {
  const [expires, sig] = String(token || '').split('.');
  if (!expires || !sig || !/^\d+$/.test(expires) || Number(expires) < now) return false;
  return safeEqual(sig, await hmac(secret, expires));
}

/** @param {Request} request */
export function readSessionCookie(request) {
  const cookie = request.headers.get('cookie') || '';
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  return match ? match[1] : '';
}

/** @param {Request} request @param {string} value @param {number} maxAgeSeconds */
export function sessionCookie(request, value, maxAgeSeconds) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSeconds}${secure}`;
}
