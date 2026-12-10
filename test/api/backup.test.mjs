import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../src/index.js';
import { createClient } from '../helpers/api.mjs';
import { cell } from '../../src/core/csv.js';

const BASE = 'https://ledger.test';
const entry = (o) => ({
  kind: 'expense',
  account_id: 1,
  currency: 'SGD',
  occurred_on: '2026-12-05',
  category_id: 1,
  ...o,
});
const report = '/api/reports/summary?from=2026-01-01&to=2026-12-31&today=2026-12-08';

async function seed(call) {
  const tag = (await call('POST', '/api/tags', { name: '旅行' })).body.tag.id;
  const child = (await call('POST', '/api/categories', { kind: 'expense', name: '夜宵', parent_id: 1 })).body
    .category.id;
  await call(
    'POST',
    '/api/transactions',
    entry({ amount: '12.5', note: '=SUM(A1) "quote"', tag_ids: [tag] }),
  );
  await call('POST', '/api/transactions', entry({ amount: '8', category_id: child }));
  await call(
    'POST',
    '/api/transactions',
    entry({ kind: 'income', amount: '5000', category_id: 14, account_id: 2 }),
  );
  await call('POST', '/api/transactions', {
    kind: 'transfer',
    account_id: 2,
    to_account_id: 1,
    amount: '50',
    currency: 'SGD',
    occurred_on: '2026-12-06',
  });
  await call('POST', '/api/fx/rates', { currency: 'CNY', date: '2026-12-01', rate: '0.19' });
  await call('POST', '/api/budgets', { name: '生活费', amount: '800', category_ids: [1, 2] });
}

test('#15 backup → restore into an empty database gives identical reports and balances', async () => {
  const a = await createClient();
  await seed(a.call);
  const res = await worker.fetch(
    new Request(BASE + '/api/backup', { headers: { cookie: await loginCookie(a) } }),
    a.env,
  );
  const file = await res.json();
  assert.match(res.headers.get('content-disposition'), /ledger-backup-/);
  const b = await createClient();
  const r = await b.call('POST', '/api/backup/restore', file);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual((await b.call('GET', report)).body, (await a.call('GET', report)).body);
  assert.deepEqual(
    (await b.call('GET', '/api/accounts/balances')).body,
    (await a.call('GET', '/api/accounts/balances')).body,
  );
  assert.deepEqual((await b.call('GET', '/api/budgets')).body, (await a.call('GET', '/api/budgets')).body);
  // the restored database keeps working: new ids continue after the restored ones
  assert.equal((await b.call('POST', '/api/transactions', entry({ amount: '1' }))).status, 201);
});

async function loginCookie(client) {
  // createClient already logged in; reuse its cookie by calling through a tiny probe
  const res = await worker.fetch(
    new Request(BASE + '/api/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: BASE },
      body: JSON.stringify({ password: client.env.APP_PASSWORD }),
    }),
    client.env,
  );
  return (res.headers.get('set-cookie') || '').split(';')[0];
}

test('a bad backup file is refused and nothing changes', async () => {
  const { call, db } = await createClient();
  await seed(call);
  const before = db.sqlite.prepare('SELECT COUNT(*) n FROM transactions').get().n;
  const good = (await call('GET', '/api/backup')).body;
  const bad = [
    { ...good, app: 'other' },
    { ...good, tables: { ...good.tables, accounts: 'x' } },
    {
      ...good,
      tables: { ...good.tables, transactions: [{ ...good.tables.transactions[0], amount_cents: '1' }] },
    },
    { ...good, tables: { ...good.tables, transactions: [{ ...good.tables.transactions[0], evil: 1 }] } },
    // passes the shape check but breaks a foreign key / CHECK → the whole batch is rolled back
    {
      ...good,
      tables: { ...good.tables, transactions: [{ ...good.tables.transactions[0], account_id: 999 }] },
    },
    {
      ...good,
      tables: { ...good.tables, transactions: [{ ...good.tables.transactions[0], amount_cents: -5 }] },
    },
  ];
  for (const file of bad) {
    const r = await call('POST', '/api/backup/restore', file);
    assert.equal(r.status, 400, JSON.stringify(r.body));
    assert.match(r.body.error, /备份文件不对/);
  }
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) n FROM transactions').get().n, before);
});

test('#14 CSV: BOM, Chinese header, formula injection neutralised, transfers marked', async () => {
  const { env, call } = await createClient();
  await seed(call);
  const cookie = await loginCookie({ env });
  const res = await worker.fetch(
    new Request(BASE + '/api/export/csv?from=2026-12-01&to=2026-12-31', { headers: { cookie } }),
    env,
  );
  assert.equal(res.headers.get('content-type'), 'text/csv; charset=utf-8');
  const bytes = new Uint8Array(await res.clone().arrayBuffer());
  assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf]);
  const text = await res.text();
  const lines = text
    .replace(/^\uFEFF/, '')
    .trim()
    .split('\r\n');
  assert.equal(
    lines[0],
    '"日期","类型","分类","子分类","账户","金额","币种","主币种金额","标签","参与者","备注"',
  );
  assert.ok(lines.some((l) => l.includes(`"'=SUM(A1) ""quote"""`)));
  assert.ok(lines.some((l) => l.includes('"餐饮","夜宵"')));
  assert.ok(lines.some((l) => l.includes('"转账"') && l.includes('银行卡 → 现金')));
  // D09: the CPF part is a transfer to the CPF account, not an expense
  assert.ok(
    lines.some(
      (l) => l.includes('"转账"') && l.includes('银行卡 → 公积金",1000,') && l.includes('CPF（自动）'),
    ),
  );
  assert.equal(lines.length, 1 + 5); // 2 expenses, salary, CPF, transfer
});

test('csv cell quoting', () => {
  assert.equal(cell('a"b'), '"a""b"');
  assert.equal(cell('+1'), `"'+1"`);
  assert.equal(cell('@x'), `"'@x"`);
  assert.equal(cell(-12.5), '-12.5');
});

test('B4 a version-3 backup with CPF expenses restores them as transfers to the CPF account (D09)', async () => {
  const a = await createClient();
  const salary = {
    kind: 'income',
    account_id: 2,
    amount: '5000',
    currency: 'SGD',
    occurred_on: '2026-12-05',
  };
  const id = (await a.call('POST', '/api/transactions', { ...salary, category_id: 14 })).body.entry.id;
  const file = (await a.call('GET', '/api/backup')).body;
  // Rewrite the file the way version 3 stored it, and drop the CPF account to test that one is made.
  const old = (row) =>
    row.linked_id === id
      ? { ...row, kind: 'expense', category_id: 13, to_account_id: null, to_amount_cents: null }
      : row;
  const tables = {
    ...file.tables,
    settings: [
      ...file.tables.settings.filter((s) => s.key !== 'cpf_account_id'),
      { key: 'cpf_category_id', value: '13' },
    ],
    accounts: file.tables.accounts.filter((x) => x.type !== 'cpf'),
    transactions: file.tables.transactions.map(old),
  };
  const b = await createClient();
  const r = await b.call('POST', '/api/backup/restore', { ...file, version: 3, tables });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const { settings } = (await b.call('GET', '/api/settings')).body;
  const cpf = (await b.call('GET', '/api/accounts')).body.accounts.find(
    (x) => x.id === settings.cpf_account_id,
  );
  assert.deepEqual([cpf.type, cpf.currency], ['cpf', 'SGD']);
  const twin = b.db.sqlite.prepare('SELECT * FROM transactions WHERE linked_id = ?').get(id);
  assert.deepEqual(
    [twin.kind, twin.category_id, twin.to_account_id, twin.to_amount_cents],
    ['transfer', null, cpf.id, 100000],
  );
});
