import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanPeriod, cleanTrend, summarize, rollUp, trend } from '../../src/core/report.js';

const p = (o) => new URLSearchParams(o);

test('period checks', () => {
  assert.deepEqual(cleanPeriod(p({ from: '2026-12-01', to: '2026-12-31', today: '2026-12-08' })), {
    from: '2026-12-01',
    to: '2026-12-31',
    today: '2026-12-08',
  });
  assert.throws(() => cleanPeriod(p({ from: '2000-01-01', to: '2026-12-31', today: '2026-12-08' })), /20 年/);
  assert.throws(() => cleanPeriod(p({ from: '2026-12-31', to: '2026-12-01', today: '2026-12-08' })), /晚于/);
  assert.deepEqual(cleanTrend(p({ end: '2026-12', months: '12' })), {
    end: '2026-12',
    months: 12,
    from: '2026-01-01',
    to: '2026-12-31',
  });
  assert.throws(() => cleanTrend(p({ end: '2026-12', months: '99' })), /月数/);
});

test('summary: savings rate and daily average up to today', () => {
  const s = summarize(
    { income: 500000, expense: 120000, cpf: 100000 },
    { from: '2026-12-01', to: '2026-12-31', today: '2026-12-08' },
  );
  assert.equal(s.balance_cents, 280000); // D09: CPF is not in hand
  assert.equal(s.savings_rate, 56);
  assert.equal(s.days, 8);
  assert.equal(s.daily_avg_cents, 15000);
  const past = summarize(
    { income: 0, expense: 3100, cpf: 0 },
    { from: '2026-11-01', to: '2026-11-30', today: '2026-12-08' },
  );
  assert.deepEqual([past.days, past.daily_avg_cents, past.savings_rate], [30, 103, null]);
  const future = summarize(
    { income: 0, expense: 0, cpf: 0 },
    { from: '2027-01-01', to: '2027-01-31', today: '2026-12-08' },
  );
  assert.equal(future.days, 0);
});

test('#11 roll-up: children under parents, percentages add up to 100', () => {
  const cats = [
    { id: 1, parent_id: null },
    { id: 20, parent_id: 1 },
    { id: 2, parent_id: null },
    { id: 5, parent_id: null },
  ];
  const r = rollUp(
    [
      { category_id: 20, cents: 300 },
      { category_id: 1, cents: 100 },
      { category_id: 2, cents: 333 },
      { category_id: 5, cents: 267 },
    ],
    cats,
  );
  assert.deepEqual(
    r.map((x) => [x.id, x.cents]),
    [
      [1, 400],
      [2, 333],
      [5, 267],
    ],
  );
  assert.deepEqual(
    r[0].children.map((c) => c.id),
    [20, 1],
  );
  assert.ok(Math.abs(r.reduce((s, x) => s + x.percent, 0) - 100) < 0.2);
});

test('trend fills empty months', () => {
  const t = trend(
    [
      { month: '2026-12', kind: 'expense', cents: 500 },
      { month: '2026-11', kind: 'income', cents: 900 },
    ],
    '2026-12',
    3,
  );
  assert.deepEqual(t, [
    { month: '2026-10', income_cents: 0, expense_cents: 0, net_cents: 0 },
    { month: '2026-11', income_cents: 900, expense_cents: 0, net_cents: 900 },
    { month: '2026-12', income_cents: 0, expense_cents: 500, net_cents: -500 },
  ]);
});
