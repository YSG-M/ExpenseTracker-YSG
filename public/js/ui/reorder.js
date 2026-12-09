// "调整顺序" mode for a list: ↑ / ↓ buttons per row, saved as the new id order.
import { h } from './dom.js';
import { t } from '../i18n.js';

/**
 * Up/down buttons for row `index` of `ids`. onSave receives the new order.
 * @param {number[]} ids @param {number} index @param {(ids: number[]) => Promise<void>} onSave
 */
export function moveButtons(ids, index, onSave) {
  const move = (/** @type {number} */ delta) => async (/** @type {Event} */ e) => {
    e.stopPropagation();
    const next = [...ids];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    await onSave(next);
  };
  return h(
    'span',
    { class: 'move' },
    h('button', { type: 'button', 'aria-label': t('上移'), disabled: index === 0, onclick: move(-1) }, '↑'),
    h(
      'button',
      { type: 'button', 'aria-label': t('下移'), disabled: index === ids.length - 1, onclick: move(1) },
      '↓',
    ),
  );
}
