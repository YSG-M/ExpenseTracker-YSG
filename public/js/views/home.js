// 首页: this month's totals, a big "记一笔" button, and the latest entries.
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
import { t } from '../i18n.js';

/** @type {import('../ui/nav.js').Page} */
export const homePage = {
  title: t('记账'),
  action: { label: '＋', aria: t('记一笔'), run: (stack) => openEntrySheet({ onChange: stack.refresh }) },
  async render(content, stack) {
    const month = localToday().slice(0, 7);
    const { from, to } = monthRange(month);
    const cpfId = store.settings.cpf_category_id;
    const [{ totals }, cpf, recent, budgets, sumLine] = await Promise.all([
      call('GET', `/api/transactions?from=${from}&to=${to}`),
      call('GET', `/api/transactions?from=${from}&to=${to}&kind=expense&category=${cpfId}`),
      loadRecent(),
      budgetCards(() => stack.push(budgetsPage)),
      homeSumLine(month, stack),
    ]);
    const base = store.settings.base_currency;
    const out = totals.expense?.cents ?? 0;
    const inc = totals.income?.cents ?? 0;
    const cpfOut = cpf.totals.expense?.cents ?? 0;
    content.append(
      h(
        'div',
        { class: 'hero group' },
        h('span', { class: 'muted small' }, t('{month} 支出', { month: monthLabel(month) })),
        h('span', { class: 'hero-amount' }, formatCents(out, base)),
        cpfOut > 0
          ? h(
              'span',
              { class: 'muted small' },
              t('其中公积金 {cpf} · 不含公积金 {rest}', {
                cpf: formatCents(cpfOut, base),
                rest: formatCents(out - cpfOut, base),
              }),
            )
          : null,
        h(
          'span',
          { class: 'muted small' },
          t(cpfOut > 0 ? '收入 {income} · 结余 {balance}（已扣公积金）' : '收入 {income} · 结余 {balance}', {
            income: formatCents(inc, base),
            balance: formatCents(inc - out, base),
          }),
        ),
        sumLine,
      ),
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
