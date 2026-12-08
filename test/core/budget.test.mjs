import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanBudget, coveredCategories, budgetProgress, monthProgress } from '../../src/core/budget.js';

const cats = [
  { id: 1, kind: 'expense', parent_id: null }, // 餐饮
  { id: 2, kind: 'expense', parent_id: null }, // 交通
  { id: 5, kind: 'expense', parent_id: null }, // 住房
  { id: 20, kind: 'expense', parent_id: 1 }, // 餐饮 › 早餐
  { id: 14, kind: 'income', parent_id: null }, // 工资
];

test('cleanBudget: name, amount, expense categories only', () => {
  assert.deepEqual(cleanBudget({ name: '生活费', amount: '800', category_ids: [1, 2] }, cats), {
    name: '生活费',
    amount_cents: 80000,
    category_ids: [1, 2],
  });
  assert.throws(() => cleanBudget({ name: 'x', amount: '800', category_ids: [] }, cats), /至少选一个/);
  assert.throws(() => cleanBudget({ name: 'x', amount: '800', category_ids: [14] }, cats), /支出分类/);
  assert.throws(() => cleanBudget({ name: 'x', amount: '0', category_ids: [1] }, cats), /预算金额/);
});

test('a parent covers its children', () => {
  assert.deepEqual([...coveredCategories([1], cats)].sort(), [1, 20]);
});

test('#9 生活费 = 餐饮+交通 S$800; 300 餐饮 + 100 交通 + 500 住房 → 50% used, S$400 left', () => {
  const spent = [
    { category_id: 20, cents: 30000 }, // 早餐 counts under 餐饮
    { category_id: 2, cents: 10000 },
    { category_id: 5, cents: 50000 },
  ];
  const budgets = [{ id: 1, name: '生活费', amount_cents: 80000, category_ids: [1, 2], archived: false }];
  const [p] = monthProgress(budgets, spent, new Map(), cats, { month: '2026-12', today: '2026-12-08' });
  assert.equal(p.spent_cents, 40000);
  assert.equal(p.percent, 50);
  assert.equal(p.remaining_cents, 40000);
  assert.equal(p.status, 'ok');
  assert.equal(p.days_left, 24); // 8th to 31st, today included
  assert.equal(p.per_day_cents, 1666);
});

test('#10 a one-month override changes only that month', () => {
  const budgets = [{ id: 1, name: '生活费', amount_cents: 80000, category_ids: [1], archived: false }];
  const dec = monthProgress(budgets, [], new Map([[1, 100000]]), cats, {
    month: '2026-12',
    today: '2026-12-08',
  });
  const jan = monthProgress(budgets, [], new Map(), cats, { month: '2027-01', today: '2026-12-08' });
  assert.equal(dec[0].amount_cents, 100000);
  assert.equal(dec[0].overridden, true);
  assert.equal(jan[0].amount_cents, 80000);
});

test('status colours and per-day only for the current month', () => {
  const p = (spent, month = '2026-12') =>
    budgetProgress({ amount_cents: 1000, spent_cents: spent, month, today: '2026-12-31' });
  assert.equal(p(799).status, 'ok');
  assert.equal(p(800).status, 'warn');
  assert.equal(p(1000).status, 'over');
  assert.equal(p(1200).per_day_cents, 0);
  assert.equal(p(500).per_day_cents, 500); // last day: all of it
  assert.equal(p(500, '2026-11').per_day_cents, null);
});
