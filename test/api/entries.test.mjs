import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, insertRate } from '../helpers/api.mjs';

// Default data (migration 0002): accounts 1 现金, 2 银行卡, 3 CPF; category 1 餐饮, 2 交通, 5 住房,
// 13 CPF (expense), 14 工资 (income).
const expense = (o = {}) => ({
  kind: 'expense',
  account_id: 1,
  amount: '12.50',
  currency: 'SGD',
  occurred_on: '2026-12-08',
  category_id: 1,
  ...o,
});
const salary = (o = {}) => expense({ kind: 'income', account_id: 2, amount: '5000', category_id: 14, ...o });
const month = '/api/transactions?from=2026-12-01&to=2026-12-31';

async function balances(call) {
  return (await call('GET', '/api/accounts/balances')).body;
}

test('#2 expense is stored with base and account amounts', async () => {
  const { call } = await createClient();
  const res = await call('POST', '/api/transactions', expense({ note: '午饭' }));
  assert.equal(res.status, 201);
  const e = res.body.entry;
  assert.deepEqual([e.amount_cents, e.base_cents, e.account_cents, e.fx_rate], [1250, 1250, 1250, 1]);
  assert.equal((await balances(call)).balances[1], -1250);
});

test('#3 salary S$5,000 creates a CPF expense of S$1,000; bank balance +4,000', async () => {
  const { call } = await createClient();
  const res = await call('POST', '/api/transactions', salary());
  assert.equal(res.body.cpf_added, true);
  const { entries, totals } = (await call('GET', month)).body;
  const cpf = entries.find((x) => x.linked_id === res.body.entry.id);
  assert.deepEqual([cpf.kind, cpf.amount_cents, cpf.category_id, cpf.account_id], ['expense', 100000, 13, 2]);
  assert.equal((await balances(call)).balances[2], 400000);
  assert.equal(totals.income.cents, 500000);
  assert.equal(totals.expense.cents, 100000);
});

test('#4 editing the salary updates CPF; changing category removes it; deleting removes both', async () => {
  const { call, db } = await createClient();
  const id = (await call('POST', '/api/transactions', salary())).body.entry.id;
  await call('PUT', `/api/transactions/${id}`, salary({ amount: '6000' }));
  const twin = () => db.sqlite.prepare('SELECT * FROM transactions WHERE linked_id = ?').get(id);
  assert.equal(twin().amount_cents, 120000);
  await call('PUT', `/api/transactions/${id}`, salary({ amount: '6000', category_id: 15 }));
  assert.equal(twin(), undefined);
  await call('PUT', `/api/transactions/${id}`, salary());
  assert.equal(twin().amount_cents, 100000);
  assert.equal((await call('DELETE', `/api/transactions/${id}`)).status, 200);
  assert.equal((await call('GET', month)).body.entries.length, 0);
  assert.equal((await balances(call)).balances[2], 0);
  await call('POST', `/api/transactions/${id}/restore`);
  assert.equal((await call('GET', month)).body.entries.length, 2);
});

test('#5 the CPF entry cannot be edited or deleted on its own', async () => {
  const { call } = await createClient();
  const id = (await call('POST', '/api/transactions', salary())).body.entry.id;
  const cpfId = (await call('GET', month)).body.entries.find((x) => x.linked_id === id).id;
  const put = await call('PUT', `/api/transactions/${cpfId}`, expense({ category_id: 13 }));
  assert.equal(put.status, 400);
  assert.match(put.body.error, /CPF 自动记录/);
  assert.equal((await call('DELETE', `/api/transactions/${cpfId}`)).status, 400);
});

test('#6 ¥100 at 1 SGD = 5.1543 CNY stores base S$19.40 and keeps it when rates change', async () => {
  const { call, db } = await createClient();
  insertRate(db, { date: '2026-12-05', quote: 'CNY', rate: 5.1543 });
  const res = await call('POST', '/api/transactions', expense({ amount: '100', currency: 'CNY' }));
  assert.equal(res.status, 201);
  assert.equal(res.body.entry.base_cents, 1940);
  assert.equal(res.body.entry.account_cents, 1940); // SGD cash account pays S$19.40
  insertRate(db, { date: '2026-12-08', quote: 'CNY', rate: 4 });
  const again = (await call('GET', `/api/transactions/${res.body.entry.id}`)).body.entry;
  assert.equal(again.base_cents, 1940);
});

test('#6b missing rate answers 422 with the currency; a manual rate is stored and used', async () => {
  const { call, db } = await createClient();
  const miss = await call('POST', '/api/transactions', expense({ amount: '100', currency: 'MYR' }));
  assert.equal(miss.status, 422);
  assert.equal(miss.body.missing_rate, 'MYR');
  assert.equal(miss.body.error, '缺少 MYR 汇率，请填一个');
  const ok = await call(
    'POST',
    '/api/transactions',
    expense({ amount: '100', currency: 'MYR', manual_rate: { currency: 'MYR', rate: '0.31' } }),
  );
  assert.equal(ok.status, 201);
  assert.equal(ok.body.entry.base_cents, 3100);
  assert.equal(db.sqlite.prepare("SELECT source FROM fx_rates WHERE quote = 'MYR'").get().source, 'manual');
  const r = (await call('GET', '/api/fx/rate?currency=MYR&date=2026-12-09')).body;
  assert.ok(Math.abs(r.to_base - 0.31) < 1e-9);
});

test('#7 transfer moves money between accounts and is not income or expense', async () => {
  const { call } = await createClient();
  const t = {
    kind: 'transfer',
    account_id: 2,
    to_account_id: 1,
    amount: '50',
    currency: 'SGD',
    occurred_on: '2026-12-08',
  };
  assert.equal((await call('POST', '/api/transactions', t)).status, 201);
  const b = (await balances(call)).balances;
  assert.deepEqual([b[1], b[2]], [5000, -5000]);
  const { totals } = (await call('GET', month)).body;
  assert.equal(totals.expense, undefined);
  assert.equal(totals.income, undefined);
  assert.equal(totals.transfer.count, 1);
});

test('cross-currency transfer needs the received amount', async () => {
  const { call } = await createClient();
  const cny = (await call('POST', '/api/accounts', { name: '支付宝', type: 'other', currency: 'CNY' })).body
    .account;
  const t = {
    kind: 'transfer',
    account_id: 2,
    to_account_id: cny.id,
    amount: '100',
    currency: 'SGD',
    occurred_on: '2026-12-08',
  };
  assert.match((await call('POST', '/api/transactions', t)).body.error, /到账金额/);
  assert.equal((await call('POST', '/api/transactions', { ...t, to_amount: '515.43' })).status, 201);
  assert.equal((await balances(call)).balances[cny.id], 51543);
});

test('list filters: search, category with children, tag, account, kind, amount', async () => {
  const { call } = await createClient();
  const child = (await call('POST', '/api/categories', { kind: 'expense', name: '夜宵', parent_id: 1 })).body
    .category;
  const tag = (await call('POST', '/api/tags', { name: '旅行' })).body.tag;
  await call('POST', '/api/transactions', expense({ note: '50%折扣', amount: '5' }));
  await call('POST', '/api/transactions', expense({ category_id: child.id, tag_ids: [tag.id], amount: '8' }));
  await call('POST', '/api/transactions', expense({ category_id: 2, account_id: 2, amount: '30' }));
  const q = async (extra) => (await call('GET', `${month}&${extra}`)).body.entries.length;
  assert.equal(await q('q=' + encodeURIComponent('50%')), 1);
  assert.equal(await q('q=' + encodeURIComponent('%')), 1);
  assert.equal(await q('category=1'), 2);
  assert.equal(await q(`tag=${tag.id}`), 1);
  assert.equal(await q('account=2'), 1);
  assert.equal(await q('kind=income'), 0);
  assert.equal(await q('min=6&max=10'), 1);
  const listed = (await call('GET', `${month}&tag=${tag.id}`)).body.entries[0];
  assert.deepEqual(listed.tag_ids, [tag.id]);
});

test('recent lists the latest entries and most-used categories', async () => {
  const { call } = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  await call('POST', '/api/transactions', expense({ occurred_on: today, category_id: 2 }));
  await call('POST', '/api/transactions', expense({ occurred_on: today, category_id: 2 }));
  await call('POST', '/api/transactions', expense({ occurred_on: today, category_id: 1 }));
  const r = (await call('GET', '/api/transactions/recent')).body;
  assert.equal(r.entries.length, 3);
  assert.deepEqual(r.recent_category_ids, [2, 1]);
});

test('#16 bad input saves nothing', async () => {
  const { call, db } = await createClient();
  const bad = [
    expense({ amount: '0' }),
    expense({ amount: '-5' }),
    expense({ amount: '1.234' }),
    expense({ amount: '2000000000' }),
    expense({ note: 'x'.repeat(201) }),
    expense({ occurred_on: '2026-02-30' }),
    expense({ category_id: 14 }), // income category on an expense
    expense({ account_id: 99 }),
    expense({ tag_ids: [99] }),
    expense({ currency: 'XXX' }),
  ];
  for (const body of bad)
    assert.equal((await call('POST', '/api/transactions', body)).status, 400, JSON.stringify(body));
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) n FROM transactions').get().n, 0);
  assert.equal((await call('GET', '/api/transactions?from=x&to=y')).status, 400);
});

test('archived account cannot take new entries but old ones stay editable', async () => {
  const { call } = await createClient();
  const id = (await call('POST', '/api/transactions', expense())).body.entry.id;
  await call('POST', '/api/accounts/1/archive', { archived: true });
  assert.match((await call('POST', '/api/transactions', expense())).body.error, /账户已归档/);
  assert.equal((await call('PUT', `/api/transactions/${id}`, expense({ amount: '13' }))).status, 200);
});
