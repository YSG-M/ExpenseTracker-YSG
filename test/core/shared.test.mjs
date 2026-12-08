import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, convertCents, formatCents, MAX_CENTS } from '../../public/shared/money.js';
import { isDate, isMonth, monthRange, addMonths, daysInMonth } from '../../public/shared/period.js';

test('parseAmount accepts plain, decimal and grouped input', () => {
  assert.equal(parseAmount('12'), 1200);
  assert.equal(parseAmount('12.3'), 1230);
  assert.equal(parseAmount('1,234.56'), 123456);
  assert.equal(parseAmount(' 0.01 '), 1);
});

test('parseAmount rejects zero, negatives, 3 decimals, text and too large', () => {
  for (const bad of ['0', '-1', '1.234', 'abc', '', null, '1e3', String(MAX_CENTS)]) {
    assert.equal(parseAmount(bad), null, String(bad));
  }
});

test('convertCents rounds half away from zero', () => {
  assert.equal(convertCents(100, 5.1543), 515);
  assert.equal(convertCents(1, 0.5), 1);
  assert.equal(convertCents(-1, 0.5), -1);
});

test('formatCents shows the currency', () => {
  assert.equal(formatCents(123456, 'SGD'), 'S$1,234.56');
  assert.equal(formatCents(-5000, 'SGD'), '-S$50.00');
  assert.equal(formatCents(10000, 'MYR'), 'RM100.00');
  assert.equal(formatCents(10000, 'CNY'), '¥100.00');
  assert.equal(formatCents(150000, 'JPY'), 'JP¥1,500');
});

test('dates and months are checked against the calendar', () => {
  assert.ok(isDate('2028-02-29'));
  assert.ok(!isDate('2026-02-29'));
  assert.ok(!isDate('2026-13-01'));
  assert.ok(isMonth('2026-12'));
  assert.ok(!isMonth('2026-00'));
  assert.equal(daysInMonth(2026, 2), 28);
});

test('monthRange and addMonths cross year ends', () => {
  assert.deepEqual(monthRange('2026-02'), { from: '2026-02-01', to: '2026-02-28' });
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(addMonths('2026-05', -17), '2024-12');
});
