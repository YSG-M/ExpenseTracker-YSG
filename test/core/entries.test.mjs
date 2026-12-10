import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanEntry, checkEntry, cleanFilter } from '../../src/core/entries.js';
import { cpfTwin } from '../../src/core/salary.js';
import { rateToBase, crossConvert, cleanManualRate } from '../../src/core/fx.js';
import { balances, netWorth } from '../../src/core/balance.js';

const acc = (o) => ({
  id: 1,
  name: 'a',
  type: 'bank',
  currency: 'SGD',
  opening_cents: 0,
  icon: '',
  color: '',
  sort: 1,
  archived: false,
  ...o,
});
const cat = (o) => ({
  id: 1,
  kind: 'expense',
  parent_id: null,
  name: 'c',
  icon: '',
  color: '',
  sort: 1,
  archived: false,
  ...o,
});
const settings = { cpf_rate: 0.2, salary_category_id: 14 };

test('cleanEntry: expense needs a category; transfer drops category and tags', () => {
  const e = cleanEntry({
    kind: 'expense',
    account_id: 1,
    amount: '12.50',
    currency: 'SGD',
    occurred_on: '2026-12-08',
    category_id: 1,
    tag_ids: [2],
  });
  assert.equal(e.amount_cents, 1250);
  assert.throws(() => cleanEntry({ ...e, amount: '12.50', category_id: undefined }), /分类不对/);
  const t = cleanEntry({
    kind: 'transfer',
    account_id: 1,
    to_account_id: 2,
    amount: '50',
    currency: 'SGD',
    occurred_on: '2026-12-08',
    category_id: 1,
    tag_ids: [2],
  });
  assert.equal(t.category_id, null);
  assert.deepEqual(t.tag_ids, []);
  assert.throws(
    () =>
      cleanEntry({
        kind: 'expense',
        account_id: 1,
        amount: '0',
        currency: 'SGD',
        occurred_on: '2026-12-08',
        category_id: 1,
      }),
    /金额不对/,
  );
});

test('checkEntry: category kind, archived refs, tags, transfer rules', () => {
  const base = {
    kind: 'expense',
    account_id: 1,
    amount_cents: 100,
    currency: 'SGD',
    occurred_on: '2026-12-08',
    category_id: 1,
    to_account_id: null,
    to_amount_cents: null,
    note: '',
    tag_ids: [],
    participant_ids: [],
  };
  const refs = { account: acc(), toAccount: null, category: cat(), knownTagIds: new Set([5]) };
  assert.doesNotThrow(() => checkEntry(base, refs));
  assert.throws(() => checkEntry(base, { ...refs, category: cat({ kind: 'income' }) }), /不一致/);
  assert.throws(() => checkEntry(base, { ...refs, account: acc({ archived: true }) }), /账户已停用/);
  assert.doesNotThrow(() =>
    checkEntry(base, { ...refs, account: acc({ archived: true }), before: { account_id: 1 } }),
  );
  assert.throws(() => checkEntry({ ...base, tag_ids: [9] }, refs), /标签不存在/);
  const tr = { ...base, kind: 'transfer', category_id: null, to_account_id: 2 };
  assert.equal(checkEntry(tr, { ...refs, toAccount: acc({ id: 2 }) }).to_amount_cents, 100);
  assert.throws(() => checkEntry(tr, { ...refs, toAccount: acc({ id: 1 }) }), /同一个账户/);
  assert.throws(() => checkEntry(tr, { ...refs, toAccount: acc({ id: 2, currency: 'CNY' }) }), /到账金额/);
  assert.throws(
    () => checkEntry({ ...tr, currency: 'CNY' }, { ...refs, toAccount: acc({ id: 2 }) }),
    /转出账户一致/,
  );
});

test('cpfTwin: 20% of gross salary moves to the CPF account, only for the salary category', () => {
  const salary = {
    kind: 'income',
    account_id: 2,
    amount_cents: 500000,
    currency: 'SGD',
    fx_rate: 1,
    base_cents: 500000,
    account_cents: 500000,
    occurred_on: '2026-12-25',
    category_id: 14,
  };
  const cpf = { id: 3, currency: 'SGD', to_base: 1 };
  const twin = cpfTwin(salary, settings, cpf);
  assert.deepEqual(
    [
      twin.kind,
      twin.amount_cents,
      twin.account_id,
      twin.to_account_id,
      twin.to_amount_cents,
      twin.category_id,
    ],
    ['transfer', 100000, 2, 3, 100000, null],
  );
  assert.equal(cpfTwin({ ...salary, category_id: 15 }, settings, cpf), null);
  assert.equal(cpfTwin(salary, { ...settings, cpf_rate: 0 }, cpf), null);
  // A CPF account in another currency gets the amount converted through the base currency.
  const usd = cpfTwin(salary, settings, { id: 4, currency: 'USD', to_base: 1.25 });
  assert.equal(usd.to_amount_cents, 80000);
});

test('rates: base per unit, cross conversion, manual input', () => {
  assert.equal(rateToBase('SGD', 'SGD', null), 1);
  assert.equal(rateToBase('CNY', 'SGD', null), null);
  assert.ok(Math.abs(rateToBase('CNY', 'SGD', { rate: 5.1543 }) - 0.194013) < 1e-6);
  assert.equal(crossConvert(10000, 1 / 5.1543, 1), 1940);
  assert.deepEqual(cleanManualRate({ currency: 'CNY', rate: '0.2' }, 'SGD'), { quote: 'CNY', rate: 5 });
  assert.throws(() => cleanManualRate({ currency: 'SGD', rate: 1 }, 'SGD'), /不需要/);
  assert.throws(() => cleanManualRate({ currency: 'CNY', rate: -1 }, 'SGD'), /汇率不对/);
});

test('balances and net worth', () => {
  const accounts = [
    acc({ id: 1, opening_cents: 1000 }),
    acc({ id: 2, currency: 'CNY' }),
    acc({ id: 3, currency: 'USD' }),
  ];
  const by = balances(accounts, [
    { id: 1, delta: -300 },
    { id: 1, delta: 50 },
    { id: 2, delta: 10000 },
  ]);
  assert.deepEqual(by, { 1: 750, 2: 10000, 3: 0 });
  const nw = netWorth(accounts, by, (c) => (c === 'SGD' ? 1 : c === 'CNY' ? 0.2 : null));
  assert.deepEqual(nw, { net_worth_cents: 2750, missing_rates: ['USD'] });
});

test('cleanFilter: dates required and ordered, search length capped', () => {
  const p = (o) => new URLSearchParams(o);
  assert.equal(cleanFilter(p({ from: '2026-12-01', to: '2026-12-31', category: '3' })).category_id, 3);
  assert.throws(() => cleanFilter(p({ from: '2026-12-31', to: '2026-12-01' })), /晚于/);
  assert.throws(() => cleanFilter(p({ from: '2026-12-01', to: '2026-12-31', q: 'x'.repeat(16) })), /太长/);
  assert.throws(() => cleanFilter(p({ from: '2026-12-01', to: '2026-12-31', q: '午'.repeat(14) })), /太长/);
  assert.equal(cleanFilter(p({ from: '2026-12-01', to: '2026-12-31', q: '午'.repeat(13) })).q.length, 13);
});
