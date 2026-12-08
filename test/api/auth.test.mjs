import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../src/index.js';
import { createTestEnv } from '../helpers/d1.mjs';

const BASE = 'https://ledger.test';

function post(path, body, headers = {}) {
  return new Request(BASE + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: BASE, ...headers },
    body: JSON.stringify(body),
  });
}

test('API needs a session; login with the right password gives one', async () => {
  const env = createTestEnv();
  assert.equal((await worker.fetch(new Request(BASE + '/api/me'), env)).status, 401);

  const res = await worker.fetch(post('/api/login', { password: 'test-password' }), env);
  assert.equal(res.status, 200);
  const cookie = res.headers.get('set-cookie') || '';
  assert.match(cookie, /HttpOnly; SameSite=Strict; Max-Age=\d+; Secure/);

  const me = await worker.fetch(
    new Request(BASE + '/api/me', { headers: { cookie: cookie.split(';')[0] } }),
    env,
  );
  assert.equal(me.status, 200);
});

test('wrong password is refused and a tampered cookie does not work', async () => {
  const env = createTestEnv();
  const res = await worker.fetch(post('/api/login', { password: 'nope' }), env);
  assert.equal(res.status, 401);
  const forged = `ledger_session=${Date.now() + 1e9}.AAAA`;
  assert.equal(
    (await worker.fetch(new Request(BASE + '/api/me', { headers: { cookie: forged } }), env)).status,
    401,
  );
});

test('CSRF guard: cross-origin and non-JSON writes are refused', async () => {
  const env = createTestEnv();
  const cross = await worker.fetch(
    post('/api/login', { password: 'x' }, { origin: 'https://evil.test' }),
    env,
  );
  assert.equal(cross.status, 403);
  const form = new Request(BASE + '/api/login', { method: 'POST', body: 'password=x' });
  assert.equal((await worker.fetch(form, env)).status, 415);
});

test('unknown API path is 404 JSON; other paths go to static assets', async () => {
  const env = createTestEnv();
  assert.equal((await worker.fetch(new Request(BASE + '/api/nope'), env)).status, 404);
  assert.equal(await (await worker.fetch(new Request(BASE + '/'), env)).text(), 'asset');
});

test('missing secrets give a 500 without revealing values', async () => {
  const env = { ...createTestEnv(), SESSION_SECRET: '' };
  const res = await worker.fetch(new Request(BASE + '/api/me'), env);
  assert.equal(res.status, 500);
  assert.doesNotMatch(await res.text(), /test-password/);
});
