import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '../helpers/api.mjs';

const EN = { 'x-lang': 'en' };

test('L4 server errors come in the language of X-Lang', async () => {
  const { call } = await createClient();
  await call('POST', '/api/tags', { name: '报销' });
  const zh = await call('POST', '/api/tags', { name: '报销' });
  const en = await call('POST', '/api/tags', { name: '报销' }, EN);
  assert.equal(zh.body.error, '已有这个标签');
  assert.equal(en.body.error, 'This tag already exists');
  const empty = await call('POST', '/api/tags', { name: '' }, EN);
  assert.equal(empty.body.error, 'Tag name is required');
  const missing = await call('PUT', '/api/categories/9999', { name: 'x' }, EN);
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error, 'Category not found');
  const rate = await call(
    'POST',
    '/api/transactions',
    {
      kind: 'expense',
      account_id: 1,
      currency: 'USD',
      occurred_on: '2026-12-05',
      category_id: 1,
      amount: '5',
    },
    EN,
  );
  assert.equal(rate.status, 422);
  assert.equal(rate.body.error, 'No USD exchange rate. Please enter one');
  assert.equal(rate.body.missing_rate, 'USD');
});

test('L6 L7 built-in rows carry a preset key; a rename drops it, an unchanged save keeps it', async () => {
  const { call } = await createClient();
  const cats = (await call('GET', '/api/categories')).body.categories;
  const food = cats.find((c) => c.preset_key === 'cat.food');
  assert.equal(food.name, '餐饮');
  const keep = await call('PUT', `/api/categories/${food.id}`, {
    name: '餐饮',
    icon: food.icon,
    color: food.color,
    parent_id: null,
  });
  assert.equal(keep.status, 200);
  assert.equal(keep.body.category.preset_key, 'cat.food');
  const renamed = await call('PUT', `/api/categories/${food.id}`, {
    name: 'Meals',
    icon: food.icon,
    color: food.color,
    parent_id: null,
  });
  assert.equal(renamed.body.category.name, 'Meals');
  assert.equal(renamed.body.category.preset_key, null);
  const me = (await call('GET', '/api/participants')).body.participants[0];
  assert.equal(me.preset_key, 'person.me');
  const acct = (await call('GET', '/api/accounts')).body.accounts.find((a) => a.preset_key === 'acct.cpf');
  assert.equal(acct.name, 'CPF');
});

test('L8 CSV in English: header, kind and built-in names', async () => {
  const { call, raw } = await createClient();
  await call('POST', '/api/transactions', {
    kind: 'expense',
    account_id: 1,
    currency: 'SGD',
    occurred_on: '2026-12-05',
    category_id: 1,
    amount: '12',
    participant_ids: [1],
  });
  const en = await (await raw('/api/export/csv?from=2026-12-01&to=2026-12-31', EN)).text();
  const [header, row] = en.replace(/^\uFEFF/, '').split('\r\n');
  assert.equal(header.split(',')[0], '"Date"');
  assert.match(header, /"Base amount"/);
  assert.match(row, /"Expense","Food","","Cash"/);
  assert.match(row, /"Me"/);
  const zh = await (await raw('/api/export/csv?from=2026-12-01&to=2026-12-31')).text();
  assert.match(zh, /"支出","餐饮","","现金"/);
});
