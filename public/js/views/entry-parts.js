// Pieces of the entry sheet: category grid (with quick sub-category add), tag / participant chips, account selects.
import { call } from '../api.js';
import { store, categoryTree, refresh } from '../store.js';
import { h, errorText } from '../ui/dom.js';
import { selectField } from '../ui/fields.js';
import { toast } from '../ui/toast.js';
import { t } from '../i18n.js';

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
  let tree = categoryTree(kind);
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
          `${c.icon} ${c.name}`.trim(),
        ),
      ),
      ...(topId === null ? [] : [addChildChip((name) => addChild(topId, name))]),
    );
  }

  /** Creates a sub-category under the chosen parent (its colour) and selects it. @param {number} parentId @param {string} name */
  async function addChild(parentId, name) {
    const color = store.categories.find((c) => c.id === parentId)?.color ?? '';
    const res = await call('POST', '/api/categories', { kind, name, parent_id: parentId, icon: '', color });
    await refresh('categories');
    tree = categoryTree(kind);
    current = res.category.id;
    draw();
  }
  draw();
  return { el: h('div', null, grid, children), value: () => current };
}

/** "＋ 子分类" chip that turns into a name field + 添加. @param {(name: string) => Promise<void>} onAdd */
function addChildChip(onAdd) {
  const chip = h('button', { type: 'button', class: 'chip-btn chip-add' }, t('＋ 子分类'));
  chip.addEventListener('click', () => {
    const input = /** @type {HTMLInputElement} */ (
      h('input', {
        class: 'chip-input',
        maxlength: 20,
        placeholder: t('子分类名称'),
        'aria-label': t('子分类名称'),
      })
    );
    const add = h('button', { type: 'button', class: 'chip-btn' }, t('添加'));
    const submit = () => {
      const name = input.value.trim();
      if (name) onAdd(name).catch((e) => toast(errorText(e)));
    };
    add.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => e.key === 'Enter' && (e.preventDefault(), submit()));
    chip.replaceWith(h('span', { class: 'chip-form' }, input, add));
    input.focus();
  });
  return chip;
}

/**
 * Toggle chips for the active items of a list (archived ones only when already chosen).
 * @template {{ id: number, archived: boolean }} T
 * @param {T[]} items @param {number[]} selected @param {(x: T) => string} label @param {string} empty
 */
function chipPicker(items, selected, label, empty) {
  const chosen = new Set(selected);
  const shown = items.filter((x) => !x.archived || chosen.has(x.id));
  const el = h(
    'div',
    { class: 'chip-row' },
    ...shown.map((x) => {
      const b = h(
        'button',
        { type: 'button', class: 'chip-btn', 'aria-pressed': String(chosen.has(x.id)) },
        label(x),
      );
      b.addEventListener('click', () => {
        if (chosen.has(x.id)) chosen.delete(x.id);
        else chosen.add(x.id);
        b.setAttribute('aria-pressed', String(chosen.has(x.id)));
      });
      return b;
    }),
  );
  return { el: shown.length ? el : h('p', { class: 'muted small' }, empty), value: () => [...chosen] };
}

/** @param {number[]} selected */
export const tagPicker = (selected) =>
  chipPicker(store.tags, selected, (tag) => `#${tag.name}`, t('还没有标签，可以在 设置 › 标签 里加。'));

/** @param {number[]} selected */
export const participantPicker = (selected) =>
  chipPicker(
    store.participants,
    selected,
    (p) => `${p.icon} ${p.name}`.trim(),
    t('还没有参与者，可以在 设置 › 参与者 里加。'),
  );

/** New entries start with the first active participant (initially "我"). */
export const defaultParticipantIds = () => {
  const first = store.participants.find((p) => !p.archived);
  return first ? [first.id] : [];
};

/** Account select: active accounts plus the one already used. @param {string} label @param {number | null} value */
export function accountSelect(label, value) {
  const list = store.accounts.filter((a) => !a.archived || a.id === value);
  return selectField(
    label,
    list.map((a) => ({ value: String(a.id), label: `${a.icon} ${a.name} (${a.currency})` })),
    String(value ?? list[0]?.id ?? ''),
  );
}
