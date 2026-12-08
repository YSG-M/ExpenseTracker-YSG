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

/** @type {import('../ui/nav.js').Page} */
export const homePage = {
  title: '记账',
  action: { label: '＋', aria: '记一笔', run: (stack) => openEntrySheet({ onChange: stack.refresh }) },
  async render(content, stack) {
    const month = localToday().slice(0, 7);
    const { from, to } = monthRange(month);
    const [{ totals }, recent, budgets, sumLine] = await Promise.all([
      call('GET', `/api/transactions?from=${from}&to=${to}`),
      loadRecent(),
      budgetCards(() => stack.push(budgetsPage)),
      homeSumLine(month, stack),
    ]);
    const base = store.settings.base_currency;
    const out = totals.expense?.cents ?? 0;
    const inc = totals.income?.cents ?? 0;
    content.append(
      h(
        'div',
        { class: 'hero group' },
        h('span', { class: 'muted small' }, `${monthLabel(month)} 支出`),
        h('span', { class: 'hero-amount' }, formatCents(out, base)),
        h(
          'span',
          { class: 'muted small' },
          `收入 ${formatCents(inc, base)} · 结余 ${formatCents(inc - out, base)}`,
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
        '＋ 记一笔',
      ),
      ...budgets,
      h('h3', { class: 'group-header' }, '最近'),
      ...dayGroups(recent, (e) => openEntrySheet({ entry: e, onChange: stack.refresh })),
    );
  },
};
