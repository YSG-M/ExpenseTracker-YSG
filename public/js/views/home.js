// 首页: this month's totals, a big "记一笔" button, and the latest entries.
import { landscape } from '../ui/art.js';
import { call } from '../api.js';
import { store, loadRecent } from '../store.js';
import { h } from '../ui/dom.js';
import { monthLabel } from '../ui/format.js';
import { formatCents } from '../../shared/money.js';
import { monthRange, localToday } from '../../shared/period.js';
import { dayGroups } from './records.js';
import { openEntrySheet } from './entry-sheet.js';
import { budgetCards } from './budget-cards.js';
import { budgetsPage } from './settings-budgets.js';
import { homeSumLine } from './home-sum.js';
import { revealer } from '../ui/reveal.js';
import { t } from '../i18n.js';

/**
 * @typedef {{ income_cents: number, expense_cents: number, balance_cents: number, cpf_cents: number }} MonthSummary
 */

/**
 * The month card: expense, income and balance (after CPF, D09), the CPF put away, the saved sum.
 * Tapping the card shows or hides the amounts.
 * @param {string} month @param {MonthSummary} sum @param {ReturnType<typeof revealer>} reveal @param {Node} sumLine
 */
function heroCard(month, sum, reveal, sumLine) {
  const money = (/** @type {number} */ cents) => formatCents(cents, store.settings.base_currency);
  return reveal.area(
    h(
      'div',
      { class: 'hero group' },
      landscape(),
      h(
        'div',
        { class: 'hero-head' },
        h(
          'span',
          { class: 'muted small' },
          t('{month} 支出', { month: monthLabel(month) }) + ' · ' + store.settings.base_currency,
        ),
        reveal.button,
      ),
      reveal.text('hero-amount', (show) => show(money(sum.expense_cents))),
      reveal.text('hero-pair', (show) =>
        t('收入 {income} · 结余 {balance}', {
          income: show(money(sum.income_cents)),
          balance: show(money(sum.balance_cents)),
        }),
      ),
      sum.cpf_cents > 0
        ? reveal.text('muted small', (show) =>
            t('公积金存入 {cpf}（不算支出，结余已扣）', { cpf: show(money(sum.cpf_cents)) }),
          )
        : null,
      sumLine,
    ),
  );
}

/** @type {import('../ui/nav.js').Page} */
export const homePage = {
  title: t('首页'),
  action: { label: '＋', aria: t('记一笔'), run: (stack) => openEntrySheet({ onChange: stack.refresh }) },
  async render(content, stack) {
    const today = localToday();
    const month = today.slice(0, 7);
    const { from, to } = monthRange(month);
    const reveal = revealer();
    const [report, recent, budgets, sumLine] = await Promise.all([
      call('GET', `/api/reports/summary?from=${from}&to=${to}&today=${today}`),
      loadRecent(),
      budgetCards(() => stack.push(budgetsPage)),
      homeSumLine(month, stack, reveal),
    ]);
    content.append(
      heroCard(month, report.summary, reveal, sumLine),
      h(
        'button',
        {
          type: 'button',
          class: 'btn-primary add-big',
          onclick: () => openEntrySheet({ onChange: stack.refresh }),
        },
        t('＋ 记一笔'),
      ),
      ...budgets,
      h('h3', { class: 'group-header' }, t('最近')),
      ...dayGroups(recent, (e) => openEntrySheet({ entry: e, onChange: stack.refresh })),
    );
  },
};
