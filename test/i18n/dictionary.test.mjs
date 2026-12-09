import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EN } from '../../public/shared/i18n-en.js';
import { translate } from '../../public/shared/i18n.js';
import { chineseLiterals } from '../helpers/cjk.mjs';

const ROOTS = ['public/js', 'public/shared', 'src'];
// The only file allowed to build Chinese text from pieces: date formats (zh branch of dayLabel / monthLabel).
const TEMPLATE_OK = ['public/js/ui/format.js'];
// Not translated on purpose: the dictionary itself, preset names (both languages there) and the
// language names, which are always shown in their own language.
const OWN_TEXT = ['public/shared/i18n-en.js', 'public/shared/presets.js', 'public/js/i18n.js'];
const literals = chineseLiterals(ROOTS).filter((l) => !OWN_TEXT.includes(l.file));
const placeholders = (/** @type {string} */ s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('L3 every Chinese text in the code has an English entry', () => {
  const missing = literals.filter((l) => !l.template && !Object.hasOwn(EN, l.value));
  assert.deepEqual(
    missing.map((l) => `${l.file}:${l.line} ${l.value}`),
    [],
  );
});

test('L3 Chinese text is never glued together from pieces (use t() with {params})', () => {
  const glued = literals.filter((l) => l.template && !TEMPLATE_OK.includes(l.file));
  assert.deepEqual(
    glued.map((l) => `${l.file}:${l.line} ${l.value}`),
    [],
  );
});

test('L3 every English entry is used and keeps the same placeholders', () => {
  const used = new Set(literals.map((l) => l.value));
  assert.deepEqual(
    Object.keys(EN).filter((k) => !used.has(k)),
    [],
  );
  const wrong = Object.entries(EN).filter(([zh, en]) => placeholders(zh).join() !== placeholders(en).join());
  assert.deepEqual(wrong, []);
  assert.deepEqual(
    Object.entries(EN).filter(([, en]) => !en.trim() || /[\u4e00-\u9fff]/.test(en)),
    [],
  );
});

test('translate fills params, translates labels and nested messages, keeps Chinese as is', () => {
  assert.equal(translate('zh', '{label}不能为空', { label: '名称' }), '名称不能为空');
  assert.equal(translate('en', '{label}不能为空', { label: '名称' }), 'Name is required');
  assert.equal(translate('en', '收入 {amount}', { amount: 'S$1.00' }), 'Income S$1.00');
  assert.equal(
    translate('en', '备份文件不对：{detail}', {
      detail: { text: '{table} 第 {row} 行不对', params: { table: 'tags', row: 3 } },
    }),
    'The backup file is not valid: tags row 3 is not valid',
  );
  assert.equal(translate('en', '没有这句'), '没有这句');
});
