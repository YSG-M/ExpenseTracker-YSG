// A budget's breakdown for a month: expense per category, drill into sub-categories, all / weekday / weekend.
import { call } from '../api.js';
import { store, byId } from '../store.js';
import { h } from '../ui/dom.js';
import { segmented } from '../ui/fields.js';
import { monthLabel } from '../ui/format.js';
import { addMonths, monthRange, localToday } from '../../shared/period.js';
import { rankedRows, fmt } from './report-parts.js';
import { recordsPage } from './records.js';
import { t } from '../i18n.js';

/** @typedef {import('../ui/nav.js').Stack} Stack */
/** @typedef {import('../ui/nav.js').Page} Page */
/** @typedef {{ id: number, cents: number, percent: number, children?: { id: number, cents: number, percent: number }[] }} CatRow */
/** @typedef {{ month: string, days: 'all' | 'weekday' | 'weekend' }} View */

const DAY_OPTIONS = [
  { value: 'all', label: t('全部') },
  { value: 'weekday', label: t('工作日') },
  { value: 'weekend', label: t('周末') },
];

/** Month switcher and day filter, shared by both levels. @param {View} view @param {Stack} stack */
function controls(view, stack) {
  const step = (/** @type {number} */ d) => () => ((view.month = addMonths(view.month, d)), stack.refresh());
  return [
    h(
      'div',
      { class: 'month-switch' },
      h('button', { type: 'button', 'aria-label': t('上个月'), onclick: step(-1) }, '‹'),
      h('span', null, monthLabel(view.month)),
      h('button', { type: 'button', 'aria-label': t('下个月'), onclick: step(1) }, '›'),
    ),
    segmented(DAY_OPTIONS, view.days, (d) => ((view.days = /** @type {any} */ (d)), stack.refresh())).el,
  ];
}

/** @param {number} budgetId @param {View} view @returns {Promise<{ total_cents: number, categories: CatRow[] }>} */
const load = (budgetId, view) =>
  call('GET', `/api/budgets/${budgetId}/breakdown?month=${view.month}&days=${view.days}`);

/** Entries of one category in the month (the list itself is not split by weekday). @param {number} id @param {View} view @param {Stack} stack */
function openEntries(id, view, stack) {
  stack.push(
    recordsPage({
      title: byId(store.categories, id)?.name,
      range: monthRange(view.month),
      filters: { category: String(id) },
    }),
  );
}

/** @param {number} total @param {View} view */
const totalLine = (total, view) =>
  h(
    'p',
    { class: 'muted small breakdown-total' },
    t('{days}合计 {amount}', {
      days: DAY_OPTIONS.find((o) => o.value === view.days)?.label ?? '',
      amount: fmt(total),
    }),
  );

/**
 * @param {{ id: number, name: string }} budget @param {(stack: Stack) => void} onEdit
 * @returns {Page}
 */
export function budgetDetailPage(budget, onEdit) {
  /** @type {View} */
  const view = { month: localToday().slice(0, 7), days: 'all' };
  return {
    title: budget.name,
    action: { label: t('编辑'), run: onEdit },
    async render(content, stack) {
      const data = await load(budget.id, view);
      const open = (/** @type {CatRow} */ row) =>
        (row.children?.length ?? 0) > 1 || row.children?.[0]?.id !== row.id
          ? stack.push(childPage(budget.id, row.id, view))
          : openEntries(row.id, view, stack);
      content.append(
        ...controls(view, stack),
        totalLine(data.total_cents, view),
        data.categories.length
          ? h('div', { class: 'group' }, ...rankedRows(data.categories, open))
          : h('p', { class: 'empty muted' }, t('这段时间没有支出')),
      );
    },
  };
}

/** Sub-categories of one parent, same month and day filter. @param {number} budgetId @param {number} parentId @param {View} view @returns {Page} */
function childPage(budgetId, parentId, view) {
  return {
    title: byId(store.categories, parentId)?.name ?? t('子分类'),
    async render(content, stack) {
      const data = await load(budgetId, view);
      const kids = data.categories.find((c) => c.id === parentId)?.children ?? [];
      const total = kids.reduce((sum, k) => sum + k.cents, 0);
      // percentages within this parent, not within the budget
      const rows = kids.map((k) => ({
        ...k,
        percent: total ? Math.round((k.cents / total) * 1000) / 10 : 0,
      }));
      content.append(
        ...controls(view, stack),
        totalLine(total, view),
        rows.length
          ? h('div', { class: 'group' }, ...rankedRows(rows, (r) => openEntries(r.id, view, stack)))
          : h('p', { class: 'empty muted' }, t('这段时间没有支出')),
        h('p', { class: 'group-footer' }, t('和上级同名的一行是直接记在上级分类、没选子分类的支出。')),
      );
    },
  };
}
