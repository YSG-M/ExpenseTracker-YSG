import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pressKey, padKeyFor } from '../../public/js/ui/numpad.js';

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

test('hardware keys go to the amount unless a field has focus', () => {
  const button = { tagName: 'BUTTON' };
  assert.equal(padKeyFor({ key: '7' }, null), '7');
  assert.equal(padKeyFor({ key: '.' }, button), '.');
  assert.equal(padKeyFor({ key: 'Backspace' }, button), '⌫');
  assert.equal(padKeyFor({ key: 'a' }, null), null);
  assert.equal(padKeyFor({ key: '⌫' }, null), null);
  assert.equal(padKeyFor({ key: '7', ctrlKey: true }, null), null);
  assert.equal(padKeyFor({ key: '7' }, { tagName: 'INPUT' }), null);
  assert.equal(padKeyFor({ key: '7' }, { tagName: 'SELECT' }), null);
  assert.equal(padKeyFor({ key: 'Backspace' }, { tagName: 'TEXTAREA' }), null);
  assert.equal(padKeyFor({ key: '7' }, { tagName: 'DIV', isContentEditable: true }), null);
});
