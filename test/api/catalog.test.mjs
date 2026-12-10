import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, insertEntry } from '../helpers/api.mjs';

test('#1 first run has default accounts, categories and settings', async () => {
  const { call } = await createClient();
  const accounts = (await call('GET', '/api/accounts')).body.accounts;
  assert.deepEqual(
    accounts.map((a) => a.name),
    ['现金', '银行卡', 'CPF'],
  );
  const cats = (await call('GET', '/api/categories')).body.categories;
  assert.equal(cats.filter((c) => c.kind === 'expense' && c.parent_id === null).length, 13);
  // 0005 presets: 餐饮 has five sub-categories
  assert.deepEqual(
    cats.filter((c) => c.parent_id === 1).map((c) => c.name),
    ['早餐', '午餐', '晚餐', '零食饮料', '买菜'],
  );
  assert.equal(cats.filter((c) => c.kind === 'income').length, 5);
  const { settings, base_locked } = (await call('GET', '/api/settings')).body;
  assert.equal(settings.base_currency, 'SGD');
  assert.equal(settings.cpf_rate, 0.2);
  assert.equal(cats.find((c) => c.id === settings.salary_category_id).name, '工资');
  assert.equal(accounts.find((a) => a.id === settings.cpf_account_id).name, 'CPF');
  assert.equal(settings.cpf_category_id, undefined);
  assert.equal(base_locked, false);
});

test('categories: create child, reject duplicates and third level, edit, reorder', async () => {
  const { call } = await createClient();
  const child = await call('POST', '/api/categories', {
    kind: 'expense',
    name: '夜宵',
    icon: '🥐',
    parent_id: 1,
  });
  assert.equal(child.status, 201);
  assert.equal(child.body.category.parent_id, 1);
  assert.equal(
    (await call('POST', '/api/categories', { kind: 'expense', name: '夜宵', parent_id: 1 })).status,
    400,
  );
  const third = await call('POST', '/api/categories', {
    kind: 'expense',
    name: '豆浆',
    parent_id: child.body.category.id,
  });
  assert.match(third.body.error, /两级/);
  const edit = await call('PUT', `/api/categories/${child.body.category.id}`, {
    name: '早饭',
    icon: '🍳',
    parent_id: 1,
  });
  assert.equal(edit.body.category.name, '早饭');
  assert.equal((await call('PUT', '/api/categories/999', { name: 'x' })).status, 404);
  assert.equal((await call('POST', '/api/categories/sort', { ids: [2, 1] })).status, 200);
  const cats = (await call('GET', '/api/categories')).body.categories;
  assert.ok(cats.find((c) => c.id === 2).sort < cats.find((c) => c.id === 1).sort);
});

test('#8 merge moves entries and budget links, then archives the source', async () => {
  const { call, db } = await createClient();
  insertEntry(db, { category: 9 });
  insertEntry(db, { category: 9 });
  db.sqlite.exec("INSERT INTO budgets (name, amount_cents, created_at) VALUES ('生活费', 80000, 0)");
  db.sqlite.exec('INSERT INTO budget_categories VALUES (1, 9)');
  const res = await call('POST', '/api/categories/9/merge', { into: 10 });
  assert.equal(res.status, 200);
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) n FROM transactions WHERE category_id = 10').get().n, 2);
  assert.deepEqual(
    db.sqlite
      .prepare('SELECT category_id FROM budget_categories')
      .all()
      .map((r) => r.category_id),
    [10],
  );
  const cats = (await call('GET', '/api/categories')).body.categories;
  assert.equal(cats.find((c) => c.id === 9).archived, true);
});

test('protected categories and the CPF account cannot be archived; restore works', async () => {
  const { call } = await createClient();
  const { settings } = (await call('GET', '/api/settings')).body;
  const res = await call('POST', `/api/categories/${settings.salary_category_id}/archive`, {
    archived: true,
  });
  assert.equal(res.status, 400);
  const cpf = `/api/accounts/${settings.cpf_account_id}`;
  assert.match((await call('POST', `${cpf}/archive`, { archived: true })).body.error, /公积金账户/);
  assert.equal((await call('DELETE', cpf)).status, 400);
  assert.equal((await call('POST', '/api/accounts/1/archive', { archived: true })).status, 200);
  assert.equal((await call('POST', '/api/categories/11/archive', { archived: true })).status, 200);
  assert.equal((await call('POST', '/api/categories/11/archive', { archived: false })).status, 200);
});

test('tags: create, duplicate is 409, rename, archive', async () => {
  const { call } = await createClient();
  const t = await call('POST', '/api/tags', { name: '旅行-日本', color: '#30B0C7' });
  assert.equal(t.status, 201);
  const dup = await call('POST', '/api/tags', { name: '旅行-日本' });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error, '已有这个标签');
  assert.equal((await call('PUT', `/api/tags/${t.body.tag.id}`, { name: '日本' })).body.tag.name, '日本');
  assert.equal((await call('POST', `/api/tags/${t.body.tag.id}/archive`, { archived: true })).status, 200);
  assert.equal((await call('GET', '/api/tags')).body.tags[0].archived, true);
});

test('accounts: create in CNY, currency locked after an entry, duplicate names refused', async () => {
  const { call, db } = await createClient();
  const a = await call('POST', '/api/accounts', {
    name: '支付宝',
    type: 'other',
    currency: 'CNY',
    opening: '100',
  });
  assert.equal(a.status, 201);
  assert.equal(a.body.account.opening_cents, 10000);
  assert.equal(
    (await call('POST', '/api/accounts', { name: '现金', type: 'cash', currency: 'SGD' })).status,
    400,
  );
  const id = a.body.account.id;
  const ok = await call('PUT', `/api/accounts/${id}`, {
    name: '支付宝',
    type: 'other',
    currency: 'USD',
    opening: '0',
  });
  assert.equal(ok.body.account.currency, 'USD');
  insertEntry(db, { account: id });
  const locked = await call('PUT', `/api/accounts/${id}`, {
    name: '支付宝',
    type: 'other',
    currency: 'CNY',
    opening: '0',
  });
  assert.match(locked.body.error, /不能改币种/);
});

test('settings: change CPF rate, salary category and CPF account; base currency locked once entries exist', async () => {
  const { call, db } = await createClient();
  const r = await call('PUT', '/api/settings', { cpf_rate_percent: 17, base_currency: 'CNY' });
  assert.equal(r.body.settings.cpf_rate, 0.17);
  assert.equal(r.body.settings.base_currency, 'CNY');
  insertEntry(db);
  const locked = await call('PUT', '/api/settings', { base_currency: 'SGD' });
  assert.equal(locked.status, 400);
  assert.equal((await call('GET', '/api/settings')).body.base_locked, true);
  assert.equal((await call('PUT', '/api/settings', { cpf_account_id: 2 })).status, 200);
  assert.equal((await call('GET', '/api/settings')).body.settings.cpf_account_id, 2);
  assert.equal((await call('PUT', '/api/settings', { cpf_account_id: 99 })).status, 400);
  assert.equal((await call('PUT', '/api/settings', { salary_category_id: 1 })).status, 400);
});

test('bad input: overlong name, bad colour, non-boolean archive, bad ids', async () => {
  const { call } = await createClient();
  assert.equal((await call('POST', '/api/tags', { name: 'x'.repeat(21) })).status, 400);
  assert.equal((await call('POST', '/api/tags', { name: 'a', color: 'javascript:' })).status, 400);
  assert.equal((await call('POST', '/api/tags/1/archive', { archived: 'yes' })).status, 404);
  assert.equal((await call('POST', '/api/accounts/1/archive', { archived: 'yes' })).status, 400);
  assert.equal((await call('POST', '/api/categories/sort', { ids: [1, 1] })).status, 400);
  assert.equal((await call('GET', '/api/categories/abc')).status, 404);
});
