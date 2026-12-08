import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from '../helpers/d1.mjs';
import { countFailures, recordFailure, pruneFailures } from '../../src/db/login-fail.js';

test('migrations create every table of the data model', () => {
  const db = createTestDb();
  const names = db.sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((r) => r.name);
  assert.deepEqual(names, [
    'accounts',
    'budget_categories',
    'budget_months',
    'budgets',
    'categories',
    'fx_rates',
    'login_fail',
    'participants',
    'settings',
    'tags',
    'transaction_participants',
    'transaction_tags',
    'transactions',
  ]);
});

test('schema rejects a non-positive amount', () => {
  const db = createTestDb();
  db.sqlite.exec("INSERT INTO accounts (name, type, currency, created_at) VALUES ('现金', 'cash', 'SGD', 0)");
  assert.throws(() =>
    db.sqlite.exec(
      `INSERT INTO transactions (kind, account_id, amount_cents, currency, fx_rate, base_cents, occurred_on, created_at, updated_at)
       VALUES ('expense', 1, 0, 'SGD', 1, 0, '2026-12-08', 0, 0)`,
    ),
  );
});

test('login failures are counted per IP inside the window and pruned', async () => {
  const db = createTestDb();
  await recordFailure(db, '1.1.1.1', 1000);
  await recordFailure(db, '1.1.1.1', 5000);
  await recordFailure(db, '2.2.2.2', 5000);
  assert.equal(await countFailures(db, '1.1.1.1', 2000), 1);
  await pruneFailures(db, 6000);
  assert.equal(await countFailures(db, '1.1.1.1', 0), 0);
});
