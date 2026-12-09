import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanSeconds, revealSeconds, DEFAULT_SECONDS } from '../../public/js/ui/reveal.js';

test('R1 the hide-again delay is a whole number of seconds from 1 to 3600', () => {
  assert.equal(cleanSeconds('10'), 10);
  assert.equal(cleanSeconds(' 1 '), 1);
  assert.equal(cleanSeconds('3600'), 3600);
  for (const bad of ['0', '-5', '1.5', '3601', '', 'abc', null, undefined])
    assert.equal(cleanSeconds(bad), null, String(bad));
});

test('R2 without a saved value the delay is 10 seconds', () => {
  assert.equal(DEFAULT_SECONDS, 10);
  assert.equal(typeof revealSeconds(), 'number');
});
