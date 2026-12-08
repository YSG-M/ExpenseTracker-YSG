import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pressKey } from '../../public/js/ui/numpad.js';

const type = (keys) => keys.reduce((t, k) => pressKey(t, k), '');

test('number pad keeps a valid amount', () => {
  assert.equal(type(['1', '2', '.', '5']), '12.5');
  assert.equal(type(['.', '5']), '0.5');
  assert.equal(type(['0', '0', '7']), '7');
  assert.equal(type(['1', '.', '.', '2', '3', '4']), '1.23');
  assert.equal(type(['9', '9', '9', '9', '9', '9', '9', '9', '9', '9', '9']), '9999999999');
  assert.equal(type(['1', '2', '⌫']), '1');
  assert.equal(type(['⌫']), '');
});
