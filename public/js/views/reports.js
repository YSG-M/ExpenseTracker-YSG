// 报表 tab: pick a period (month / year / custom), then summary tiles and charts for it.
import { call } from '../api.js';
import { h } from '../ui/dom.js';
import { segmented } from '../ui/fields.js';
import { monthLabel } from '../ui/format.js';
import { trendChart } from '../charts/trend.js';
import { addMonths, monthRange, localToday } from '../../shared/period.js';
import {
  tiles,
  categorySection,
  tagSection,
  participantSection,
  transferSection,
  accountSection,
  topSection,
  fmt,
} from './report-parts.js';
import { budgetCards } from './budget-cards.js';
import { budgetsPage } from './settings-budgets.js';
import { t } from '../i18n.js';

/** @typedef {import('../ui/nav.js').Stack} Stack */

const today = localToday();
const view = {
  mode: /** @type {'month' | 'year' | 'custom'} */ ('month'),
  month: today.slice(0, 7),
  year: Number(today.slice(0, 4)),
  from: `${today.slice(0, 7)}-01`,
  to: today,
};

/** The chosen period as dates plus a label. */
function range() {
  if (view.mode === 'month') return { ...monthRange(view.month), label: monthLabel(view.month) };
  if (view.mode === 'year')
    return {
      from: `${view.year}-01-01`,
      to: `${view.year}-12-31`,
      label: t('{year}年', { year: view.year }),
    };
  return { from: view.from, to: view.to, label: t('{from} 至 {to}', { from: view.from, to: view.to }) };
}

/** @param {Stack} stack */
function periodPicker(stack) {
  const modes = [
    { value: 'month', label: t('月') },
    { value: 'year', label: t('年') },
    { value: 'custom', label: t('自定义') },
  ];
  const tabs = segmented(modes, view.mode, (m) => ((view.mode = /** @type {any} */ (m)), stack.refresh()));
  if (view.mode === 'custom') {
    const date = (/** @type {'from' | 'to'} */ key) => {
      const input = /** @type {HTMLInputElement} */ (
        h('input', { type: 'date', value: view[key], class: 'date-input' })
      );
      input.addEventListener('change', () => input.value && ((view[key] = input.value), stack.refresh()));
      return input;
    };
    return [tabs.el, h('div', { class: 'custom-range' }, date('from'), h('span', null, t('至')), date('to'))];
  }
  const step = (/** @type {number} */ d) => () => {
    if (view.mode === 'month') view.month = addMonths(view.month, d);
    else view.year += d;
    stack.refresh();
  };
  return [
    tabs.el,
    h(
      'div',
      { class: 'month-switch' },
      h('button', { type: 'button', 'aria-label': t('上一个'), onclick: step(-1) }, '‹'),
      h('span', null, range().label),
      h('button', { type: 'button', 'aria-label': t('下一个'), onclick: step(1) }, '›'),
    ),
  ];
}

/** @type {import('../ui/nav.js').Page} */
export const reportsPage = {
  title: t('报表'),
  async render(content, stack) {
    const r = range();
    const endMonth = r.to.slice(0, 7);
    const [data, trend, budgets] = await Promise.all([
      call('GET', `/api/reports/summary?from=${r.from}&to=${r.to}&today=${localToday()}`),
      call('GET', `/api/reports/trend?end=${endMonth}&months=12`),
      view.mode === 'month' ? budgetCards(() => stack.push(budgetsPage), view.month) : Promise.resolve([]),
    ]);
    content.append(
      ...periodPicker(stack),
      tiles(data.summary),
      ...categorySection(data.categories, r, stack),
      ...tagSection(data.tags, r, stack),
      ...participantSection(data.participants, r, stack),
      ...transferSection(data.transfers_to, r, stack),
      ...accountSection(data.accounts, r, stack),
      h('h3', { class: 'group-header' }, t('近 12 个月（到 {month}）', { month: monthLabel(endMonth) })),
      h('div', { class: 'group chart-box' }, trendChart(trend.months, fmt)),
      ...budgets,
      ...topSection(data.top, stack),
    );
  },
};
