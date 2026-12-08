import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, ratesSource } from '../helpers/api.mjs';
import { updateLatestRates } from '../../src/jobs/fx-update.js';
import worker from '../../src/index.js';

const ok = (body) => () => new Response(JSON.stringify(body), { status: 200 });
const ecb = (date, rates) => ok({ amount: 1, base: 'SGD', date, rates });

beforeEach(() => {
  ratesSource.calls.length = 0;
  ratesSource.respond = () => new Response('{}', { status: 404 });
});

test('#13 daily update stores ECB rates for the base currency', async () => {
  const { db, call } = await createClient();
  ratesSource.respond = ecb('2026-12-07', { CNY: 5.1543, USD: 0.77325, XXX: 3, MYR: 3.2191 });
  const r = await updateLatestRates(db);
  assert.deepEqual(r, { date: '2026-12-07', count: 3 }); // unknown XXX dropped
  assert.match(ratesSource.calls[0], /^https:\/\/api\.frankfurter\.dev\/v1\/latest\?base=SGD$/);
  const page = (await call('GET', '/api/fx/rates')).body;
  assert.equal(page.latest_date, '2026-12-07');
  assert.equal(page.error, '');
  const cny = page.rates.find((x) => x.currency === 'CNY');
  assert.ok(Math.abs(cny.to_base - 1 / 5.1543) < 1e-12);
});

test('#13 a bad response stores nothing and the error is shown', async () => {
  const { db, call } = await createClient();
  for (const bad of [
    () => new Response('<html>', { status: 200 }),
    ecb('2026-12-07', { CNY: -1 }),
    ok({ base: 'USD', date: '2026-12-07', rates: { CNY: 7 } }),
    ecb('yesterday', { CNY: 5 }),
    () => new Response('oops', { status: 500 }),
  ]) {
    ratesSource.respond = bad;
    await assert.rejects(updateLatestRates(db));
  }
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) n FROM fx_rates').get().n, 0);
  const page = (await call('POST', '/api/fx/update')).body;
  assert.match(page.error, /HTTP 500/);
  assert.ok(page.checked_at > 0);
});

test('cron entry runs the update', async () => {
  const { env } = await createClient();
  ratesSource.respond = ecb('2026-12-07', { CNY: 5 });
  const waits = [];
  await worker.scheduled({}, env, { waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
  assert.equal(env.DB.sqlite.prepare("SELECT rate FROM fx_rates WHERE quote = 'CNY'").get().rate, 5);
});

test('a downloaded rate never replaces a manual one for the same day', async () => {
  const { db, call } = await createClient();
  await call('POST', '/api/fx/rates', { currency: 'CNY', date: '2026-12-07', rate: '0.2' });
  ratesSource.respond = ecb('2026-12-07', { CNY: 5.1543, USD: 0.77 });
  await updateLatestRates(db);
  const row = db.sqlite.prepare("SELECT rate, source FROM fx_rates WHERE quote = 'CNY'").get();
  assert.deepEqual({ ...row }, { rate: 5, source: 'manual' });
});

test('an entry on a past date without a rate downloads that day first', async () => {
  const { call } = await createClient();
  ratesSource.respond = ecb('2026-10-30', { CNY: 5.2042 });
  const res = await call('POST', '/api/transactions', {
    kind: 'expense',
    account_id: 1,
    amount: '100',
    currency: 'CNY',
    occurred_on: '2026-11-01',
    category_id: 1,
  });
  assert.equal(res.status, 201);
  assert.match(ratesSource.calls[0], /\/v1\/2026-11-01\?base=SGD$/);
  assert.equal(res.body.entry.base_cents, 1922); // 10000 / 5.2042
});

test('manual rate input is validated', async () => {
  const { call } = await createClient();
  assert.equal(
    (await call('POST', '/api/fx/rates', { currency: 'SGD', date: '2026-12-07', rate: '1' })).status,
    400,
  );
  assert.equal(
    (await call('POST', '/api/fx/rates', { currency: 'CNY', date: '2026-13-07', rate: '1' })).status,
    400,
  );
  assert.equal(
    (await call('POST', '/api/fx/rates', { currency: 'CNY', date: '2026-12-07', rate: 'abc' })).status,
    400,
  );
});
