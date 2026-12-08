// Short message at the bottom, with an optional action (e.g. 撤销).
import { h } from './dom.js';

let current = /** @type {HTMLElement | null} */ (null);

/**
 * @param {string} message
 * @param {{ action?: { label: string, run: () => void }, ms?: number }} [opts]
 */
export function toast(message, { action, ms = 3000 } = {}) {
  current?.remove();
  const el = h(
    'div',
    { class: 'toast', role: 'status' },
    h('span', null, message),
    action &&
      h(
        'button',
        {
          type: 'button',
          onclick: () => {
            el.remove();
            action.run();
          },
        },
        action.label,
      ),
  );
  document.body.append(el);
  current = el;
  setTimeout(() => el.remove(), ms);
}
