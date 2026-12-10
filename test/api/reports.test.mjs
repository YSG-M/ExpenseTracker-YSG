import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '../helpers/api.mjs';

const entry = (o) => ({
  kind: 'expense',
  account_id: 1,
  currency: 'SGD',
  occurred_on: '2026-12-05',
  category_id: 1,
  ...o,
});

test('#11 #12 month report: totals equal the entries, tags count under each tag, transfers excluded', async () => {
  const { call } = await createClient();
  const a = (await call('POST', '/api/tags', { name: '旅行' })).body.tag.id;
  const b = (await call('POST', '/api/tags', { name: '报销' })).body.tag.id;
  const child = (await call('POST', '/api/categories', { kind: 'expense', name: '夜宵', parent_id: 1 })).body
    .category.id;
  await call('POST', '/api/transactions', entry({ amount: '30', tag_ids: [a, b] }));
  await call('POST', '/api/transactions', entry({ amount: '10', category_id: child }));
  await call('POST', '/api/transactions', entry({ amount: '60', category_id: 2, account_id: 2 }));
  await call(
    'POST',
    '/api/transactions',
    entry({ kind: 'income', amount: '5000', category_id: 14, account_id: 2 }),
  );
  await call('POST', '/api/transactions', {
    kind: 'transfer',
    account_id: 2,
    to_account_id: 1,
    amount: '500',
    currency: 'SGD',
    occurred_on: '2026-12-05',
  });
  await call('POST', '/api/transactions', entry({ amount: '999', occurred_on: '2026-11-30' })); // other month
  const r = (await call('GET', '/api/reports/summary?from=2026-12-01&to=2026-12-31&today=2026-12-08')).body;
  assert.equal(r.summary.expense_cents, 3000 + 1000 + 6000); // CPF is a transfer, not an expense (D09)
  assert.equal(r.summary.income_cents, 500000);
  assert.equal(r.summary.cpf_cents, 100000);
  assert.equal(r.summary.balance_cents, 500000 - 10000 - 100000);
  const sumCats = r.categories.reduce((s, c) => s + c.cents, 0);
  assert.equal(sumCats, r.summary.expense_cents);
  assert.ok(Math.abs(r.categories.reduce((s, c) => s + c.percent, 0) - 100) < 0.3);
  const food = r.categories.find((c) => c.id === 1);
  assert.equal(food.cents, 4000);
  assert.deepEqual(
    r.tags.map((t) => [t.tag_id, t.cents]).sort(),
    [
      [a, 3000],
      [b, 3000],
    ].sort(),
  );
  assert.deepEqual(r.accounts.find((x) => x.account_id === 2).cents, 6000);
  assert.equal(r.top[0].amount_cents, 6000);
  assert.equal(r.top.length, 3);
});

test('trend returns 12 months with income and expense', async () => {
  const { call } = await createClient();
  await call('POST', '/api/transactions', entry({ amount: '20', occurred_on: '2026-03-02' }));
  const t = (await call('GET', '/api/reports/trend?end=2026-12&months=12')).body.months;
  assert.equal(t.length, 12);
  assert.equal(t[2].month, '2026-03');
  assert.equal(t[2].expense_cents, 2000);
  assert.equal((await call('GET', '/api/reports/trend?end=bad')).status, 400);
  assert.equal((await call('GET', '/api/reports/summary?from=2026-12-01&to=2026-12-31')).status, 400);
});
