import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayLabel, monthLabel, shortMonth } from '../../public/js/ui/format.js';
import { setLang } from '../../public/js/i18n.js';

test('L9 dates follow the language', () => {
  setLang('zh');
  assert.equal(dayLabel('2026-12-08'), '12月8日 周二');
  assert.equal(monthLabel('2026-12'), '2026年12月');
  assert.equal(shortMonth('2026-03'), '3月');
  setLang('en');
  assert.equal(dayLabel('2026-12-08'), 'Tue 8 Dec');
  assert.equal(monthLabel('2026-12'), 'Dec 2026');
  assert.equal(shortMonth('2026-03'), 'Mar');
  setLang('zh');
});
