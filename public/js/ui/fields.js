// Form rows for sheets: each returns { el, value() }.
import { h } from './dom.js';

export const SWATCHES = [
  '#FF3B30',
  '#FF9500',
  '#FFCC00',
  '#34C759',
  '#30B0C7',
  '#5AC8FA',
  '#007AFF',
  '#5856D6',
  '#AF52DE',
  '#FF2D55',
  '#A2845E',
  '#8E8E93',
];

/** @param {string} label @param {string} value @param {Record<string, any>} [attrs] */
export function textField(label, value, attrs = {}) {
  const input = /** @type {HTMLInputElement} */ (h('input', { value, placeholder: label, ...attrs }));
  return {
    el: h('label', { class: 'row row-field' }, h('span', null, label), input),
    value: () => input.value,
    input,
  };
}

/**
 * @param {string} label @param {{ value: string, label: string }[]} options @param {string} value
 */
export function selectField(label, options, value) {
  const select = /** @type {HTMLSelectElement} */ (
    h(
      'select',
      null,
      ...options.map((o) => h('option', { value: o.value, selected: o.value === value }, o.label)),
    )
  );
  return {
    el: h('label', { class: 'row row-field' }, h('span', null, label), select),
    value: () => select.value,
    select,
  };
}

/** Colour picker row. @param {string} value */
export function swatchField(value) {
  let current = value || SWATCHES[6];
  const buttons = SWATCHES.map((c) =>
    h('button', {
      type: 'button',
      class: 'swatch',
      style: { background: c },
      'aria-label': c,
      'aria-pressed': String(c === current),
      onclick: () => {
        current = c;
        buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('aria-label') === c)));
      },
    }),
  );
  return { el: h('div', { class: 'row swatches' }, ...buttons), value: () => current };
}

/** iOS segmented control. @param {{ value: string, label: string }[]} options @param {string} value @param {(v: string) => void} [onChange] */
export function segmented(options, value, onChange) {
  let current = value;
  const buttons = options.map((o) =>
    h(
      'button',
      {
        type: 'button',
        'aria-selected': String(o.value === current),
        onclick: () => {
          current = o.value;
          buttons.forEach((b, i) => b.setAttribute('aria-selected', String(options[i].value === current)));
          onChange?.(current);
        },
      },
      o.label,
    ),
  );
  return { el: h('div', { class: 'segmented', role: 'tablist' }, ...buttons), value: () => current };
}

/** A group of rows with an optional header. @param {string} header @param {Node[]} rows */
export function group(header, rows) {
  return [
    header ? h('h3', { class: 'group-header' }, header) : null,
    h('div', { class: 'group' }, ...rows),
  ].filter((x) => x !== null);
}

/**
 * Multi-select list of check rows. @param {{ value: number, label: string, indent?: boolean }[]} options
 * @param {number[]} selected
 */
export function checkList(options, selected) {
  const chosen = new Set(selected);
  const rows = options.map((o) => {
    const box = /** @type {HTMLInputElement} */ (
      h('input', { type: 'checkbox', checked: chosen.has(o.value) })
    );
    box.addEventListener('change', () => (box.checked ? chosen.add(o.value) : chosen.delete(o.value)));
    return h(
      'label',
      { class: `row check-row${o.indent ? ' child' : ''}` },
      h('span', { class: 'cell-main' }, o.label),
      box,
    );
  });
  return { rows, value: () => options.map((o) => o.value).filter((v) => chosen.has(v)) };
}
