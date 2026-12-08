import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, insertEntry } from '../helpers/api.mjs';

test('budget CRUD, archive, month override and progress', async () => {
  const { call, db } = await createClient();
  const created = await call('POST', '/api/budgets', { name: '生活费', amount: '800', category_ids: [1, 2] });
  assert.equal(created.status, 201);
  const id = created.body.budget.id;
  assert.deepEqual(created.body.budget.category_ids, [1, 2]);

  insertEntry(db, { category: 1, cents: 30000, date: '2026-12-03' });
  insertEntry(db, { category: 5, cents: 50000, date: '2026-12-03' });
  insertEntry(db, { category: 1, cents: 99999, date: '2026-11-30' }); // other month
  const q = '/api/budgets/progress?month=2026-12&today=2026-12-08';
  let [p] = (await call('GET', q)).body.budgets;
  assert.deepEqual([p.spent_cents, p.amount_cents, p.status], [30000, 80000, 'ok']);

  await call('POST', `/api/budgets/${id}/month`, { month: '2026-12', amount: '350' });
  [p] = (await call('GET', q)).body.budgets;
  assert.deepEqual([p.amount_cents, p.status, p.overridden], [35000, 'warn', true]);
  await call('POST', `/api/budgets/${id}/month`, { month: '2026-12', amount: null });
  [p] = (await call('GET', q)).body.budgets;
  assert.equal(p.amount_cents, 80000);

  const edit = await call('PUT', `/api/budgets/${id}`, {
    name: '生活',
    amount: '1000',
    category_ids: [1, 5],
  });
  assert.deepEqual(edit.body.budget.category_ids, [1, 5]);
  [p] = (await call('GET', q)).body.budgets;
  assert.equal(p.spent_cents, 80000);

  await call('POST', `/api/budgets/${id}/archive`, { archived: true });
  assert.equal((await call('GET', q)).body.budgets.length, 0);
});

test('budget input errors', async () => {
  const { call } = await createClient();
  assert.equal(
    (await call('POST', '/api/budgets', { name: 'x', amount: '800', category_ids: [14] })).status,
    400,
  );
  assert.equal(
    (await call('POST', '/api/budgets', { name: 'x', amount: '800', category_ids: [999] })).status,
    400,
  );
  assert.equal(
    (await call('POST', '/api/budgets', { name: '', amount: '800', category_ids: [1] })).status,
    400,
  );
  assert.equal((await call('GET', '/api/budgets/progress?month=2026-13&today=2026-12-08')).status, 400);
  assert.equal((await call('POST', '/api/budgets/99/month', { month: '2026-12', amount: '1' })).status, 404);
});

test('merging a category moves it inside budgets too', async () => {
  const { call } = await createClient();
  const id = (await call('POST', '/api/budgets', { name: '生活费', amount: '800', category_ids: [9] })).body
    .budget.id;
  await call('POST', '/api/categories/9/merge', { into: 10 });
  assert.deepEqual(
    (await call('GET', '/api/budgets')).body.budgets.find((b) => b.id === id).category_ids,
    [10],
  );
});

test('budget breakdown: per category with children, weekday / weekend filter', async () => {
  const { call, db } = await createClient();
  const id = (await call('POST', '/api/budgets', { name: '生活费', amount: '800', category_ids: [1, 2] }))
    .body.budget.id;
  insertEntry(db, { category: 19, cents: 500, date: '2026-12-05' }); // 早餐, Saturday
  insertEntry(db, { category: 20, cents: 700, date: '2026-12-07' }); // 午餐, Monday
  insertEntry(db, { category: 2, cents: 300, date: '2026-12-08' }); // 交通, Tuesday
  insertEntry(db, { category: 5, cents: 9000, date: '2026-12-08' }); // 住房, not in the budget
  const get = async (days) =>
    (await call('GET', `/api/budgets/${id}/breakdown?month=2026-12&days=${days}`)).body;
  const all = await get('all');
  assert.equal(all.total_cents, 1500);
  assert.deepEqual(
    all.categories.map((c) => [c.id, c.cents, c.children.map((x) => [x.id, x.cents])]),
    [
      [
        1,
        1200,
        [
          [20, 700],
          [19, 500],
        ],
      ],
      [2, 300, [[2, 300]]],
    ],
  );
  assert.equal((await get('weekend')).total_cents, 500);
  assert.equal((await get('weekday')).total_cents, 1000);
  assert.equal((await call('GET', `/api/budgets/${id}/breakdown?month=2026-12&days=x`)).status, 400);
  assert.equal((await call('GET', '/api/budgets/99/breakdown?month=2026-12')).status, 404);
});
