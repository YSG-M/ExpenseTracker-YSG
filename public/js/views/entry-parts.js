// Pieces of the entry sheet: category grid, tag chips, account selects.
import { store, categoryTree } from '../store.js';
import { h } from '../ui/dom.js';
import { selectField } from '../ui/fields.js';

/**
 * Grid of top-level categories (recently used first) and, under it, the chosen parent's children.
 * @param {'expense' | 'income'} kind @param {number | null} selected @param {number[]} recentIds
 */
export function categoryPicker(kind, selected, recentIds) {
  let current = selected;
  const rank = (/** @type {number} */ id) => {
    const i = recentIds.indexOf(id);
    return i === -1 ? 999 : i;
  };
  const tree = categoryTree(kind);
  const tops = [...tree].sort((a, b) => rank(a.id) - rank(b.id) || a.sort - b.sort);
  const grid = h('div', { class: 'cat-grid' });
  const children = h('div', { class: 'chip-row' });
  const parentOf = (/** @type {number | null} */ id) =>
    store.categories.find((c) => c.id === id)?.parent_id ?? id;

  function draw() {
    const topId = parentOf(current);
    grid.replaceChildren(
      ...tops.map((c) =>
        h(
          'button',
          {
            type: 'button',
            class: 'cat',
            'aria-pressed': String(c.id === topId),
            onclick: () => ((current = c.id), draw()),
          },
          h('span', { class: 'cat-icon', style: { background: c.color || 'var(--text3)' } }, c.icon || '•'),
          h('span', { class: 'cat-name' }, c.name),
        ),
      ),
    );
    const kids = tree.find((c) => c.id === topId)?.children ?? [];
    children.replaceChildren(
      ...kids.map((c) =>
        h(
          'button',
          {
            type: 'button',
            class: 'chip-btn',
            'aria-pressed': String(c.id === current),
            onclick: () => ((current = c.id === current ? topId : c.id), draw()),
          },
          `${c.icon} ${c.name}`,
        ),
      ),
    );
  }
  draw();
  return { el: h('div', null, grid, children), value: () => current };
}

/** Toggle chips for active tags. @param {number[]} selected */
export function tagPicker(selected) {
  const chosen = new Set(selected);
  const tags = store.tags.filter((t) => !t.archived || chosen.has(t.id));
  const el = h(
    'div',
    { class: 'chip-row' },
    ...tags.map((t) => {
      const b = h(
        'button',
        { type: 'button', class: 'chip-btn', 'aria-pressed': String(chosen.has(t.id)) },
        `#${t.name}`,
      );
      b.addEventListener('click', () => {
        if (chosen.has(t.id)) chosen.delete(t.id);
        else chosen.add(t.id);
        b.setAttribute('aria-pressed', String(chosen.has(t.id)));
      });
      return b;
    }),
  );
  return {
    el: tags.length ? el : h('p', { class: 'muted small' }, '还没有标签，可以在 设置 › 标签 里加。'),
    value: () => [...chosen],
  };
}

/** Account select: active accounts plus the one already used. @param {string} label @param {number | null} value */
export function accountSelect(label, value) {
  const list = store.accounts.filter((a) => !a.archived || a.id === value);
  return selectField(
    label,
    list.map((a) => ({ value: String(a.id), label: `${a.icon} ${a.name} (${a.currency})` })),
    String(value ?? list[0]?.id ?? ''),
  );
}
