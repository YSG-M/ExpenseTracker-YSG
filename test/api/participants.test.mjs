import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '../helpers/api.mjs';
import { createTestDb } from '../helpers/d1.mjs';

const entry = (o) => ({
  kind: 'expense',
  account_id: 1,
  currency: 'SGD',
  occurred_on: '2026-12-05',
  category_id: 1,
  amount: '30',
  ...o,
});

async function twoPeople(call) {
  const people = (await call('GET', '/api/participants')).body.participants;
  const wife = (await call('POST', '/api/participants', { name: '老婆', icon: '👩' })).body.participant;
  return { me: people[0].id, wife: wife.id };
}

test('P1 first run has participant 我; P6 duplicate is 409, archive hides it from the active list', async () => {
  const { call } = await createClient();
  const list = (await call('GET', '/api/participants')).body.participants;
  assert.deepEqual(
    list.map((p) => [p.name, p.archived]),
    [['我', false]],
  );
  const dup = await call('POST', '/api/participants', { name: '我' });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error, '已有这个参与者');
  assert.equal((await call('POST', '/api/participants', { name: '' })).status, 400);
  assert.equal((await call('POST', '/api/participants', { name: 'x'.repeat(21) })).status, 400);
  const kid = (await call('POST', '/api/participants', { name: '孩子' })).body.participant;
  assert.equal(kid.sort, 2);
  await call('POST', `/api/participants/${kid.id}/archive`, { archived: true });
  const after = (await call('GET', '/api/participants')).body.participants;
  assert.deepEqual(
    after.map((p) => [p.name, p.archived]),
    [
      ['我', false],
      ['孩子', true],
    ],
  );
  assert.equal((await call('POST', '/api/participants/sort', { ids: [kid.id, 1] })).status, 200);
  assert.equal((await call('POST', '/api/participants/sort', { ids: [99] })).status, 400);
});

test('P2 entry keeps its participants; editing replaces them; unknown id is refused', async () => {
  const { call } = await createClient();
  const { me, wife } = await twoPeople(call);
  const created = (await call('POST', '/api/transactions', entry({ participant_ids: [me, wife] }))).body
    .entry;
  assert.deepEqual(created.participant_ids.sort(), [me, wife].sort());
  const edited = await call('PUT', `/api/transactions/${created.id}`, entry({ participant_ids: [wife] }));
  assert.deepEqual(edited.body.entry.participant_ids, [wife]);
  const bad = await call('POST', '/api/transactions', entry({ participant_ids: [99] }));
  assert.equal(bad.status, 400);
  assert.equal(bad.body.error, '参与者不对');
  const transfer = await call('POST', '/api/transactions', {
    kind: 'transfer',
    account_id: 1,
    to_account_id: 2,
    amount: '5',
    currency: 'SGD',
    occurred_on: '2026-12-05',
    participant_ids: [me],
  });
  assert.deepEqual(transfer.body.entry.participant_ids, []);
});

test('P3 the CPF entry has the salary participants, also after an edit and gone with the salary', async () => {
  const { call, db } = await createClient();
  const { me, wife } = await twoPeople(call);
  const salary = { kind: 'income', category_id: 14, account_id: 2, amount: '5000', participant_ids: [me] };
  const id = (await call('POST', '/api/transactions', entry(salary))).body.entry.id;
  const twinPeople = () =>
    db.sqlite
      .prepare(
        'SELECT participant_id p FROM transaction_participants x JOIN transactions t ON t.id = x.transaction_id WHERE t.linked_id = ?',
      )
      .all(id)
      .map((r) => r.p);
  assert.deepEqual(twinPeople(), [me]);
  await call('PUT', `/api/transactions/${id}`, entry({ ...salary, participant_ids: [wife] }));
  assert.deepEqual(twinPeople(), [wife]);
  // salary → bonus: the twin and its participant rows go away together
  const res = await call('PUT', `/api/transactions/${id}`, entry({ ...salary, category_id: 15 }));
  assert.equal(res.status, 200);
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) n FROM transactions WHERE linked_id = ?').get(id).n, 0);
});

test('P4 filter by participant; P5 report counts an entry under each participant', async () => {
  const { call } = await createClient();
  const { me, wife } = await twoPeople(call);
  await call('POST', '/api/transactions', entry({ participant_ids: [me, wife] }));
  await call('POST', '/api/transactions', entry({ amount: '10', participant_ids: [me] }));
  await call('POST', '/api/transactions', entry({ amount: '7' }));
  const q = (p) => `/api/transactions?from=2026-12-01&to=2026-12-31&participant=${p}`;
  assert.deepEqual(
    (await call('GET', q(wife))).body.entries.map((e) => e.amount_cents),
    [3000],
  );
  assert.equal((await call('GET', q(me))).body.entries.length, 2);
  const report = (await call('GET', '/api/reports/summary?from=2026-12-01&to=2026-12-31&today=2026-12-08'))
    .body;
  assert.deepEqual(report.participants, [
    { participant_id: me, cents: 4000, count: 2 },
    { participant_id: wife, cents: 3000, count: 1 },
  ]);
});

test('P7 backup v2 keeps participants; a version-1 backup still restores', async () => {
  const a = await createClient();
  const { wife } = await twoPeople(a.call);
  await a.call('POST', '/api/transactions', entry({ participant_ids: [wife] }));
  const file = (await a.call('GET', '/api/backup')).body;
  assert.equal(file.version, 2);
  const b = await createClient();
  assert.equal((await b.call('POST', '/api/backup/restore', file)).status, 200);
  const list = (await b.call('GET', '/api/transactions?from=2026-12-01&to=2026-12-31')).body.entries;
  assert.deepEqual(list[0].participant_ids, [wife]);
  const { participants: _p, transaction_participants: _tp, ...v1tables } = file.tables;
  const c = await createClient();
  const r = await c.call('POST', '/api/backup/restore', { ...file, version: 1, tables: v1tables });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual((await c.call('GET', '/api/participants')).body.participants, []);
  const v2missing = await c.call('POST', '/api/backup/restore', { ...file, tables: v1tables });
  assert.equal(v2missing.status, 400);
});

test('C2 migration 0005 never duplicates an existing sub-category', () => {
  const db = createTestDb();
  const names = db.sqlite
    .prepare('SELECT name FROM categories WHERE parent_id = 1 ORDER BY sort')
    .all()
    .map((r) => r.name);
  assert.deepEqual(names, ['早餐', '午餐', '晚餐', '零食饮料', '买菜']);
  const dupes = db.sqlite
    .prepare(
      'SELECT COUNT(*) n FROM (SELECT parent_id, name FROM categories GROUP BY parent_id, name HAVING COUNT(*) > 1)',
    )
    .get().n;
  assert.equal(dupes, 0);
});

test('T1 transfer to a person: lowers the balance, not an expense, in the report and filter; bad targets refused', async () => {
  const { call } = await createClient();
  const { wife } = await twoPeople(call);
  const t = { kind: 'transfer', account_id: 2, currency: 'SGD', occurred_on: '2026-12-05', amount: '200' };
  const res = await call('POST', '/api/transactions', { ...t, to_participant_id: wife });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.deepEqual([res.body.entry.to_account_id, res.body.entry.participant_ids], [null, [wife]]);
  const bal = (await call('GET', '/api/accounts/balances')).body.balances;
  assert.equal(bal[2], -20000);
  const report = (await call('GET', '/api/reports/summary?from=2026-12-01&to=2026-12-31&today=2026-12-08'))
    .body;
  assert.equal(report.summary.expense_cents, 0);
  assert.deepEqual(report.participants, []);
  assert.deepEqual(report.transfers_to, [{ participant_id: wife, cents: 20000, count: 1 }]);
  const listed = (
    await call('GET', `/api/transactions?from=2026-12-01&to=2026-12-31&participant=${wife}&kind=transfer`)
  ).body;
  assert.equal(listed.entries.length, 1);
  // a foreign currency is fine for a person
  const usd = await call('POST', '/api/transactions', {
    ...t,
    currency: 'USD',
    to_participant_id: wife,
    manual_rate: { currency: 'USD', rate: '1.3' },
  });
  assert.equal(usd.status, 201, JSON.stringify(usd.body));
  assert.equal((await call('POST', '/api/transactions', t)).body.error, '请选转给谁');
  assert.equal(
    (await call('POST', '/api/transactions', { ...t, to_participant_id: wife, to_account_id: 1 })).body.error,
    '请选转给谁',
  );
  assert.equal((await call('POST', '/api/transactions', { ...t, to_participant_id: 99 })).status, 400);
  // between my own accounts still works
  assert.equal((await call('POST', '/api/transactions', { ...t, to_account_id: 1 })).status, 201);
});
