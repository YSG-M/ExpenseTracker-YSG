// Logged-in API client against the real Worker entry and an in-memory DB.
import worker from '../../src/index.js';
import { createTestEnv } from './d1.mjs';

const BASE = 'https://ledger.test';

/** Tests never reach the network: the rate source answers 404 unless a test sets ratesSource.respond. */
export const ratesSource = {
  calls: /** @type {string[]} */ ([]),
  respond: (_url) => new Response('{"message":"not found"}', { status: 404 }),
};
globalThis.fetch = async (url) => {
  ratesSource.calls.push(String(url));
  return ratesSource.respond(String(url));
};

export async function createClient() {
  const env = createTestEnv();
  const login = await worker.fetch(
    new Request(BASE + '/api/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: BASE },
      body: JSON.stringify({ password: env.APP_PASSWORD }),
    }),
    env,
  );
  const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
  /** @returns {Promise<{ status: number, body: any }>} */
  async function call(method, path, body, extra = {}) {
    const headers = { cookie, origin: BASE, ...extra };
    const init = { method, headers };
    if (method !== 'GET') {
      headers['content-type'] = 'application/json';
      init.body = JSON.stringify(body ?? {});
    }
    const res = await worker.fetch(new Request(BASE + path, init), env);
    return { status: res.status, body: await res.json() };
  }
  /** The raw Response, for downloads. */
  const raw = (path, extra = {}) =>
    worker.fetch(new Request(BASE + path, { headers: { cookie, origin: BASE, ...extra } }), env);
  return { env, db: env.DB, call, raw };
}

/** Inserts an entry directly (entries API comes in S2). */
export function insertEntry(
  db,
  { kind = 'expense', account = 1, category = 1, cents = 100, date = '2026-12-01' } = {},
) {
  db.sqlite
    .prepare(
      `INSERT INTO transactions (kind, account_id, amount_cents, currency, fx_rate, base_cents, account_cents, occurred_on, category_id, created_at, updated_at)
       VALUES (?, ?, ?, 'SGD', 1, ?, ?, ?, ?, 0, 0)`,
    )
    .run(kind, account, cents, cents, cents, date, category);
}

/** Stores an ECB-style rate row: 1 base = rate quote. */
export function insertRate(db, { date, base = 'SGD', quote, rate }) {
  db.sqlite
    .prepare("INSERT INTO fx_rates (date, base, quote, rate, source) VALUES (?, ?, ?, ?, 'ecb')")
    .run(date, base, quote, rate);
}
