import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from '../helpers/d1.mjs';
import { PRESETS, displayName } from '../../public/shared/presets.js';

test('L5 migration 0006 gives every seeded row a known preset key', () => {
  const db = createTestDb();
  const rows = db.sqlite
    .prepare(
      `SELECT 'accounts' AS t, name, preset_key FROM accounts UNION ALL
       SELECT 'categories', name, preset_key FROM categories UNION ALL
       SELECT 'participants', name, preset_key FROM participants`,
    )
    .all();
  assert.equal(rows.filter((r) => !r.preset_key).length, 0, 'a fresh database has only seeded rows');
  for (const r of rows) assert.ok(PRESETS[r.preset_key], `${r.t} ${r.name} → ${r.preset_key}`);
  assert.equal(new Set(rows.map((r) => r.preset_key)).size, rows.length, 'keys are unique');
  assert.equal(Object.keys(PRESETS).length, rows.length, 'every preset is seeded');
});

test('L6 display names follow the language; CPF is 公积金 in Chinese', () => {
  assert.equal(displayName({ name: '餐饮', preset_key: 'cat.food' }, 'en'), 'Food');
  assert.equal(displayName({ name: 'CPF', preset_key: 'cat.cpf' }, 'zh'), '公积金');
  assert.equal(displayName({ name: '夜宵', preset_key: null }, 'en'), '夜宵');
});
