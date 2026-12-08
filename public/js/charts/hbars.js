// Horizontal bars for one measure (expense by tag / account): one hue, value written at each bar,
// bars start at a shared zero, rounded at the data end only.
import { h } from '../ui/dom.js';

/**
 * @param {{ id: number, label: string, value: number, display: string }[]} rows sorted, largest first
 * @param {(id: number) => void} [onSelect]
 */
export function hbars(rows, onSelect) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return h(
    'div',
    { class: 'hbars', role: 'list' },
    ...rows.map((r) =>
      h(
        'button',
        {
          type: 'button',
          class: 'hbar',
          role: 'listitem',
          onclick: onSelect ? () => onSelect(r.id) : null,
          disabled: !onSelect,
        },
        h('span', { class: 'hbar-label' }, r.label),
        h(
          'span',
          { class: 'hbar-track' },
          h('span', { class: 'hbar-fill', style: { width: `${Math.max((r.value / max) * 100, 1)}%` } }),
        ),
        h('span', { class: 'hbar-value amount' }, r.display),
      ),
    ),
  );
}
