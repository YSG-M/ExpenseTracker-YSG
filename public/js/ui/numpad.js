// Number pad for amounts: digits, one decimal point, at most 2 decimals and 10 integer digits.
import { h } from './dom.js';
import { t } from '../i18n.js';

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

const TYPING_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/**
 * Maps a hardware key to a pad key, or null when the key belongs elsewhere:
 * a modifier is held, or focus is in a field the user is typing into. Pure, exported for tests.
 * @param {{ key: string, ctrlKey?: boolean, metaKey?: boolean, altKey?: boolean }} e
 * @param {{ tagName?: string, isContentEditable?: boolean } | null} focused
 */
export function padKeyFor(e, focused) {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (focused && (TYPING_TAGS.has(focused.tagName ?? '') || focused.isContentEditable)) return null;
  if (e.key === 'Backspace') return '⌫';
  return KEYS.includes(e.key) && e.key !== '⌫' ? e.key : null;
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
          'aria-label': key === '⌫' ? t('删除') : key,
          onclick: () => press(key),
        },
        key,
      ),
    ),
  );
  const press = (/** @type {string} */ key) => {
    text = pressKey(text, key);
    onChange(text);
  };
  // Hardware keyboard types into the amount unless another field has focus.
  // Only the top-most sheet reacts, so a sheet opened on top keeps its own keys.
  const onKey = (/** @type {KeyboardEvent} */ e) => {
    const sheets = document.querySelectorAll('.backdrop');
    if (!sheets[sheets.length - 1]?.contains(pad)) return;
    const key = padKeyFor(e, /** @type {HTMLElement | null} */ (document.activeElement));
    if (!key) return;
    e.preventDefault();
    press(key);
  };
  return {
    el: pad,
    /** Starts listening to the keyboard; returns the function that stops it. */
    listen: () => {
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    },
    value: () => text,
    /** @param {string} next */ set: (next) => {
      text = next;
      onChange(text);
    },
  };
}
