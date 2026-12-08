import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, insertEntry } from '../helpers/api.mjs';

test('home sum: chosen categories (children included), budget follows its changes, clear', async () => {
  const { call, db } = await createClient();
  assert.deepEqual((await call('GET', '/api/home-sum?month=2026-12')).body, { home_sum: null, cents: null });
  insertEntry(db, { category: 1, cents: 1000, date: '2026-12-03' }); // 餐饮
  insertEntry(db, { category: 19, cents: 500, date: '2026-12-04' }); // 餐饮 › 早餐 (0005 preset)
  insertEntry(db, { category: 2, cents: 300, date: '2026-12-05' }); // 交通
  insertEntry(db, { category: 1, cents: 9999, date: '2026-11-30' }); // other month
  const put = await call('PUT', '/api/home-sum', { name: '生活支出', category_ids: [1] });
  assert.equal(put.status, 200);
  assert.equal((await call('GET', '/api/home-sum?month=2026-12')).body.cents, 1500);
  const budget = (await call('POST', '/api/budgets', { name: '生活费', amount: '800', category_ids: [2] }))
    .body.budget;
  await call('PUT', '/api/home-sum', { name: '生活费', budget_id: budget.id });
  assert.equal((await call('GET', '/api/home-sum?month=2026-12')).body.cents, 300);
  await call('PUT', `/api/budgets/${budget.id}`, { name: '生活费', amount: '800', category_ids: [1, 2] });
  assert.equal((await call('GET', '/api/home-sum?month=2026-12')).body.cents, 1800);
  assert.equal((await call('PUT', '/api/home-sum', { name: 'x', category_ids: [] })).status, 400);
  assert.equal((await call('PUT', '/api/home-sum', { name: 'x', category_ids: [14] })).status, 400); // income
  assert.equal((await call('PUT', '/api/home-sum', { name: 'x', budget_id: 99 })).status, 400);
  assert.equal((await call('GET', '/api/home-sum?month=bad')).status, 400);
  await call('PUT', '/api/home-sum', { clear: true });
  assert.equal((await call('GET', '/api/home-sum?month=2026-12')).body.home_sum, null);
});
