// Number pad for amounts: digits, one decimal point, at most 2 decimals and 10 integer digits.
import { h } from './dom.js';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'];

/** Applies one key to the typed text. Pure, exported for tests. @param {string} text @param {string} key */
export function pressKey(text, key) {
  if (key === '⌫') return text.slice(0, -1);
  if (key === '.') return text.includes('.') ? text : (text || '0') + '.';
  const [int, dec] = text.split('.');
  if (dec !== undefined) return dec.length >= 2 ? text : text + key;
  if (int.length >= 10) return text;
  return int === '0' ? key : text + key;
}

/** @param {string} initial @param {(text: string) => void} onChange */
export function numpad(initial, onChange) {
  let text = initial;
  const pad = h(
    'div',
    { class: 'numpad' },
    ...KEYS.map((key) =>
      h(
        'button',
        {
          type: 'button',
          'aria-label': key === '⌫' ? '删除' : key,
          onclick: () => {
            text = pressKey(text, key);
            onChange(text);
          },
        },
        key,
      ),
    ),
  );
  return {
    el: pad,
    value: () => text,
    /** @param {string} t */ set: (t) => {
      text = t;
      onChange(text);
    },
  };
}
