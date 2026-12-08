import { test } from 'node:test';
import assert from 'node:assert/strict';
import { text, id, date, amount, ValidationError } from '../../src/core/validate.js';

test('text trims, enforces required and length', () => {
  assert.equal(text('  午饭 ', '备注'), '午饭');
  assert.equal(text(undefined, '备注'), '');
  assert.throws(() => text('', '名称', { required: true }), ValidationError);
  assert.throws(() => text('x'.repeat(201), '备注'), /太长/);
});

test('id accepts positive safe integers only', () => {
  assert.equal(id(5, '分类'), 5);
  assert.equal(id('7', '分类'), 7);
  for (const bad of [0, -1, 1.5, 'a', null, '1; DROP TABLE x']) assert.throws(() => id(bad, '分类'));
});

test('date and amount delegate to the shared rules', () => {
  assert.equal(date('2026-12-08', '日期'), '2026-12-08');
  assert.throws(() => date('2026-12-32', '日期'));
  assert.equal(amount('3.50', '金额'), 350);
  assert.throws(() => amount('0', '金额'));
});
