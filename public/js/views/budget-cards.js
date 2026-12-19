// Budget progress cards for the home page.
import { call } from '../api.js';
import { store } from '../store.js';
import { h } from '../ui/dom.js';
import { formatCents } from '../../shared/money.js';
import { localToday } from '../../shared/period.js';
import { t } from '../i18n.js';

/**
 * @typedef {{ id: number, name: string, amount_cents: number, spent_cents: number, remaining_cents: number,
 *   percent: number, status: 'ok' | 'warn' | 'over', per_day_cents: number | null, overridden: boolean }} Progress
 */

/** @param {() => void} onManage opens the budget settings @param {string} [month] 'YYYY-MM', default this month */
export async function budgetCards(onManage, month) {
  const today = localToday();
  const m = month ?? today.slice(0, 7);
  /** @type {{ budgets: Progress[] }} */
  const data = await call('GET', `/api/budgets/progress?month=${m}&today=${today}`);
  if (!data.budgets.length) {
    return [
      h(
        'button',
        { type: 'button', class: 'link-btn', onclick: onManage },
        t('＋ 设一个月预算（比如生活费）'),
      ),
    ];
  }
  return [
    h('h3', { class: 'group-header' }, m === today.slice(0, 7) ? t('本月预算') : t('预算')),
    h('div', { class: 'group' }, ...data.budgets.map((b) => card(b, onManage))),
  ];
}

/** @param {Progress} b @param {() => void} onManage */
function card(b, onManage) {
  const base = store.settings.base_currency;
  const fmt = (/** @type {number} */ c) => formatCents(c, base);
  const left =
    b.remaining_cents >= 0
      ? t('剩 {amount}', { amount: fmt(b.remaining_cents) })
      : t('超出 {amount}', { amount: fmt(-b.remaining_cents) });
  const perDay =
    b.per_day_cents !== null && b.remaining_cents > 0
      ? t(' · 每天还能花 {amount}', { amount: fmt(b.per_day_cents) })
      : '';
  return h(
    'button',
    { type: 'button', class: 'row cell budget', onclick: onManage },
    h(
      'span',
      { class: 'cell-main' },
      h(
        'span',
        { class: 'cell-title' },
        h('span', { class: 'budget-percent' }, `${Math.round(b.percent)}%`),
        b.name,
        b.overridden ? h('span', { class: 'chip' }, t('本月调整')) : null,
      ),
      h('span', { class: 'budget-track ' + b.status }, h('span', { style: { width: b.percent + '%' } })),
      h(
        'span',
        { class: 'cell-sub' },
        t('已花 {spent} / {total}', { spent: fmt(b.spent_cents), total: fmt(b.amount_cents) }),
      ),
      h('span', { class: `cell-sub budget-left ${b.status}` }, left + perDay),
    ),
  );
}
