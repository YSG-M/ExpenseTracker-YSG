import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanNewCategory,
  checkParent,
  checkArchive,
  checkMerge,
  isDuplicateName,
  subtreeIds,
} from '../../src/core/categories.js';
import { cleanAccount, checkAccountEdit } from '../../src/core/accounts.js';
import { cleanTag } from '../../src/core/tags.js';
import { parseSettings, cleanSettingsChange } from '../../src/core/settings.js';
import { color, icon } from '../../src/core/validate.js';

const cat = (o) => ({
  id: 1,
  kind: 'expense',
  parent_id: null,
  name: 'x',
  icon: '',
  color: '',
  sort: 0,
  archived: false,
  ...o,
});
const prot = { salary_category_id: 14 };

test('cleanNewCategory validates kind, name, parent', () => {
  assert.deepEqual(
    cleanNewCategory({ kind: 'expense', name: ' 早餐 ', icon: '🥐', color: '#ff9500', parent_id: 1 }),
    {
      kind: 'expense',
      name: '早餐',
      icon: '🥐',
      color: '#FF9500',
      parent_id: 1,
    },
  );
  assert.throws(() => cleanNewCategory({ kind: 'transfer', name: 'a' }), /类型不对/);
  assert.throws(() => cleanNewCategory({ kind: 'expense', name: '' }), /名称不能为空/);
});

test('checkParent allows two levels only, same kind, not self', () => {
  const parent = cat({ id: 2 });
  assert.doesNotThrow(() => checkParent(null, parent, 'expense', 0));
  assert.throws(() => checkParent(null, null, 'expense', 0), /不存在/);
  assert.throws(() => checkParent(cat({ id: 2 }), parent, 'expense', 0), /自己/);
  assert.throws(() => checkParent(null, cat({ id: 3, parent_id: 2 }), 'expense', 0), /两级/);
  assert.throws(() => checkParent(null, cat({ id: 3, kind: 'income' }), 'expense', 0), /类型不同/);
  assert.throws(() => checkParent(cat({ id: 5 }), parent, 'expense', 2), /子分类/);
});

test('the salary category cannot be archived or merged away; the old CPF category can (D09)', () => {
  assert.throws(() => checkArchive(cat({ id: 14, kind: 'income' }), prot, 0), /不能停用/);
  assert.doesNotThrow(() => checkArchive(cat({ id: 13 }), prot, 0));
  assert.throws(() => checkArchive(cat({ id: 3 }), prot, 1), /子分类/);
  assert.throws(
    () => checkMerge(cat({ id: 14, kind: 'income' }), cat({ id: 15, kind: 'income' }), prot, 0),
    /不能合并/,
  );
  assert.throws(() => checkMerge(cat({ id: 3 }), cat({ id: 3 }), prot, 0), /自己/);
  assert.throws(() => checkMerge(cat({ id: 3 }), cat({ id: 4, kind: 'income' }), prot, 0), /不能合并/);
  assert.doesNotThrow(() => checkMerge(cat({ id: 3 }), cat({ id: 4 }), prot, 0));
});

test('duplicate names count only active siblings', () => {
  const all = [
    cat({ id: 1, name: '餐饮' }),
    cat({ id: 2, name: '早餐', parent_id: 1 }),
    cat({ id: 3, name: '旧', archived: true }),
  ];
  assert.ok(isDuplicateName(all, { kind: 'expense', parent_id: null, name: '餐饮' }));
  assert.ok(!isDuplicateName(all, { kind: 'expense', parent_id: 1, name: '餐饮' }));
  assert.ok(!isDuplicateName(all, { kind: 'expense', parent_id: null, name: '旧' }));
  assert.ok(!isDuplicateName(all, { id: 1, kind: 'expense', parent_id: null, name: '餐饮' }));
  assert.deepEqual(subtreeIds(all, 1), [1, 2]);
});

test('accounts: opening balance may be negative; currency locked once used', () => {
  const a = cleanAccount({ name: '信用卡', type: 'credit', currency: 'SGD', opening: '-120.50' });
  assert.equal(a.opening_cents, -12050);
  assert.throws(() => cleanAccount({ name: 'x', type: 'bank', currency: 'XXX' }), /币种/);
  const before = { ...a, id: 1, sort: 1, archived: false };
  assert.throws(() => checkAccountEdit(before, 'CNY', 3), /不能改币种/);
  assert.doesNotThrow(() => checkAccountEdit(before, 'CNY', 0));
});

test('tags, colours and icons', () => {
  assert.deepEqual(cleanTag({ name: '旅行-日本', color: '' }), { name: '旅行-日本', color: '' });
  assert.throws(() => color('red'));
  assert.equal(icon('👨‍👩‍👧'), '👨‍👩‍👧');
  assert.throws(() => icon('abc'), /最多 2/);
});

test('settings: CPF percent, base currency lock, category kinds', () => {
  const current = parseSettings({
    base_currency: 'SGD',
    cpf_rate: '0.2',
    salary_category_id: '14',
    cpf_category_id: '13',
  });
  assert.equal(current.cpf_rate, 0.2);
  const kinds = { 13: 'expense', 14: 'income' };
  const ctx = (hasEntries) => ({ current, hasEntries, categoryKind: (id) => kinds[id] ?? null });
  assert.deepEqual(cleanSettingsChange({ cpf_rate_percent: 17 }, ctx(false)), { cpf_rate: '0.17' });
  assert.throws(() => cleanSettingsChange({ cpf_rate_percent: 60 }, ctx(false)), /0–50%/);
  assert.throws(() => cleanSettingsChange({ base_currency: 'CNY' }, ctx(true)), /不能再改主币种/);
  assert.deepEqual(cleanSettingsChange({ base_currency: 'SGD' }, ctx(true)), { base_currency: 'SGD' });
  assert.throws(() => cleanSettingsChange({ salary_category_id: 13 }, ctx(false)), /工资分类不对/);
});
