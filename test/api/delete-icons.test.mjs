import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '../helpers/api.mjs';

const used = async (call, path, key, id) =>
  (await call('GET', path)).body[key].find((x) => x.id === id)?.used;

test('D1 unused tag / participant / account / category is deleted', async () => {
  const { call } = await createClient();
  const cases = [
    ['/api/tags', 'tags', { name: '报销' }, 'tag'],
    ['/api/participants', 'participants', { name: '朋友A' }, 'participant'],
    ['/api/accounts', 'accounts', { name: '旧卡', type: 'bank', currency: 'SGD', opening: '0' }, 'account'],
    ['/api/categories', 'categories', { kind: 'expense', name: '宠物' }, 'category'],
  ];
  for (const [path, key, body, one] of cases) {
    const res = await call('POST', path, body);
    assert.equal(res.status, 201, path);
    const id = res.body[one].id;
    assert.equal(await used(call, path, key, id), false, path);
    assert.equal((await call('DELETE', `${path}/${id}`)).status, 200, path);
    assert.equal(await used(call, path, key, id), undefined, `${path} gone`);
    assert.equal((await call('DELETE', `${path}/${id}`)).status, 404, path);
  }
});

test('D2 used items are refused with 409 and stay', async () => {
  const { call } = await createClient();
  const tag = (await call('POST', '/api/tags', { name: '报销' })).body.tag;
  const me = (await call('GET', '/api/participants')).body.participants[0];
  const entry = await call('POST', '/api/transactions', {
    kind: 'expense',
    account_id: 1,
    currency: 'SGD',
    occurred_on: '2026-12-05',
    category_id: 1,
    amount: '30',
    tag_ids: [tag.id],
    participant_ids: [me.id],
  });
  assert.equal(entry.status, 201);
  for (const [path, key, id] of [
    ['/api/tags', 'tags', tag.id],
    ['/api/participants', 'participants', me.id],
    ['/api/accounts', 'accounts', 1],
    ['/api/categories', 'categories', 1],
  ]) {
    assert.equal(await used(call, path, key, id), true, path);
    const res = await call('DELETE', `${path}/${id}`);
    assert.equal(res.status, 409, path);
    assert.equal(res.body.error, '已经有账用了它，只能停用');
    assert.equal(await used(call, path, key, id), true, `${path} still there`);
  }
});

test('D3 a category with an archived child, in a setting or in the home sum is used', async () => {
  const { call } = await createClient();
  const make = async (name, parent_id = null) =>
    (await call('POST', '/api/categories', { kind: 'expense', name, parent_id })).body.category;
  const top = await make('宠物');
  const child = await make('猫粮', top.id);
  await call('POST', `/api/categories/${child.id}/archive`, { archived: true });
  assert.equal((await call('DELETE', `/api/categories/${top.id}`)).status, 409);
  const solo = await make('杂费');
  await call('PUT', '/api/home-sum', { name: '自选', category_ids: [solo.id] });
  assert.equal((await call('DELETE', `/api/categories/${solo.id}`)).status, 409);
  const settings = (await call('GET', '/api/settings')).body.settings;
  assert.equal((await call('DELETE', `/api/categories/${settings.salary_category_id}`)).status, 409);
  assert.equal((await call('DELETE', `/api/categories/${child.id}`)).status, 200);
});

test('D4 a new sub-category without an icon takes its parent icon', async () => {
  const { call } = await createClient();
  const top = (await call('POST', '/api/categories', { kind: 'expense', name: '宠物', icon: '🐶' })).body
    .category;
  const add = (name, icon) =>
    call('POST', '/api/categories', { kind: 'expense', name, icon, parent_id: top.id });
  assert.equal((await add('猫粮', '')).body.category.icon, '🐶');
  assert.equal((await add('疫苗', '💉')).body.category.icon, '💉');
});
