// 明细: entries of a month grouped by day, with search and filters.
import { call } from '../api.js';
import { store } from '../store.js';
import { h } from '../ui/dom.js';
import { openSheet } from '../ui/sheet.js';
import { textField, selectField, group } from '../ui/fields.js';
import { dayLabel, monthLabel } from '../ui/format.js';
import { formatCents } from '../../shared/money.js';
import { addMonths, monthRange, localToday } from '../../shared/period.js';
import { entryRow } from './entry-row.js';
import { openEntrySheet } from './entry-sheet.js';
import { t } from '../i18n.js';

/** @typedef {import('./entry-row.js').Entry} Entry */
/** @typedef {{ category?: string, tag?: string, participant?: string, account?: string, kind?: string, min?: string, max?: string }} Filters */

/** range: a fixed from–to (report drill-down) instead of the month switcher. @param {{ title?: string, filters?: Filters, range?: { from: string, to: string } }} [preset] @returns {import('../ui/nav.js').Page} */
export function recordsPage(preset = {}) {
  const view = {
    month: localToday().slice(0, 7),
    q: '',
    filters: /** @type {Filters} */ ({ ...preset.filters }),
  };
  return {
    title: preset.title ?? t('明细'),
    action: { label: '＋', aria: t('记一笔'), run: (stack) => openEntrySheet({ onChange: stack.refresh }) },
    async render(content, stack) {
      const { from, to } = preset.range ?? monthRange(view.month);
      const params = new URLSearchParams({
        from,
        to,
        ...(view.q ? { q: view.q } : {}),
        ...clean(view.filters),
      });
      const data = await call('GET', `/api/transactions?${params}`);
      content.append(
        ...(preset.range ? [] : [monthSwitcher(view, stack)]),
        searchBar(view, stack),
        summary(data.totals),
        ...dayGroups(data.entries, (e) => openEntrySheet({ entry: e, onChange: stack.refresh })),
        ...(data.truncated
          ? [h('p', { class: 'group-footer' }, t('只显示了前 2000 条，请用筛选缩小范围。'))]
          : []),
      );
    },
  };
}

/** Drops empty filter values. @param {Filters} f */
const clean = (f) => Object.fromEntries(Object.entries(f).filter(([, v]) => v));

/** @param {{ month: string }} view @param {import('../ui/nav.js').Stack} stack */
function monthSwitcher(view, stack) {
  const go = (/** @type {number} */ d) => () => ((view.month = addMonths(view.month, d)), stack.refresh());
  return h(
    'div',
    { class: 'month-switch' },
    h('button', { type: 'button', 'aria-label': t('上个月'), onclick: go(-1) }, '‹'),
    h('span', null, monthLabel(view.month)),
    h('button', { type: 'button', 'aria-label': t('下个月'), onclick: go(1) }, '›'),
  );
}

/** @param {{ q: string, filters: Filters }} view @param {import('../ui/nav.js').Stack} stack */
function searchBar(view, stack) {
  const input = /** @type {HTMLInputElement} */ (
    h('input', {
      type: 'search',
      value: view.q,
      placeholder: t('搜索备注'),
      maxlength: 15,
      enterkeyhint: 'search',
    })
  );
  input.addEventListener('change', () => ((view.q = input.value.trim()), stack.refresh()));
  const count = Object.keys(clean(view.filters)).length;
  return h(
    'div',
    { class: 'search-bar' },
    input,
    h(
      'button',
      { type: 'button', class: 'filter-btn', onclick: () => openFilters(view, stack) },
      count ? t('筛选 ({count})', { count }) : t('筛选'),
    ),
  );
}

/** @param {Record<string, { cents: number }>} totals */
function summary(totals) {
  const base = store.settings.base_currency;
  const out = totals.expense?.cents ?? 0;
  const inc = totals.income?.cents ?? 0;
  const cell = (/** @type {string} */ label, /** @type {number} */ cents, /** @type {string} */ cls) =>
    h(
      'div',
      null,
      h('span', { class: 'muted small' }, label),
      h('span', { class: `amount ${cls}` }, formatCents(cents, base)),
    );
  return h(
    'div',
    { class: 'summary group' },
    cell(t('支出'), out, 'expense'),
    cell(t('收入'), inc, 'income'),
    cell(t('结余'), inc - out, ''),
  );
}

/** @param {Entry[]} entries @param {(e: Entry) => void} onOpen */
export function dayGroups(entries, onOpen) {
  if (!entries.length) return [h('p', { class: 'empty muted' }, t('这段时间没有记录'))];
  /** @type {Map<string, Entry[]>} */
  const days = new Map();
  for (const e of entries) days.set(e.occurred_on, [...(days.get(e.occurred_on) ?? []), e]);
  const base = store.settings.base_currency;
  return [...days].flatMap(([day, list]) => {
    const sum = (/** @type {string} */ k) =>
      list.filter((e) => e.kind === k).reduce((s, e) => s + e.base_cents, 0);
    const totals = [
      sum('expense') && t('支出 {amount}', { amount: formatCents(sum('expense'), base) }),
      sum('income') && t('收入 {amount}', { amount: formatCents(sum('income'), base) }),
    ]
      .filter(Boolean)
      .join('  ');
    return [
      h('h3', { class: 'group-header day-header' }, h('span', null, dayLabel(day)), h('span', null, totals)),
      h('div', { class: 'group' }, ...list.map((e) => entryRow(e, onOpen))),
    ];
  });
}

/** Filter sheet. @param {{ filters: Filters }} view @param {import('../ui/nav.js').Stack} stack */
function openFilters(view, stack) {
  const f = view.filters;
  const opt = (/** @type {{ id: number, name: string, icon?: string }[]} */ list) => [
    { value: '', label: t('全部') },
    ...list.map((x) => ({ value: String(x.id), label: `${x.icon ?? ''} ${x.name}`.trim() })),
  ];
  const category = selectField(t('分类'), opt(store.categories.filter((c) => !c.archived)), f.category ?? '');
  const tag = selectField(t('标签'), opt(store.tags), f.tag ?? '');
  const participant = selectField(t('参与者'), opt(store.participants), f.participant ?? '');
  const account = selectField(t('账户'), opt(store.accounts), f.account ?? '');
  const kind = selectField(
    t('类型'),
    [
      { value: '', label: t('全部') },
      { value: 'expense', label: t('支出') },
      { value: 'income', label: t('收入') },
      { value: 'transfer', label: t('转账') },
    ],
    f.kind ?? '',
  );
  const min = textField(t('最小金额 ({currency})', { currency: store.settings.base_currency }), f.min ?? '', {
    inputmode: 'decimal',
  });
  const max = textField(t('最大金额 ({currency})', { currency: store.settings.base_currency }), f.max ?? '', {
    inputmode: 'decimal',
  });
  const close = openSheet({
    title: t('筛选'),
    body: [
      ...group('', [category.el, tag.el, participant.el, account.el, kind.el, min.el, max.el]),
      h(
        'button',
        {
          type: 'button',
          class: 'row row-button',
          onclick: () => ((view.filters = {}), close(), stack.refresh()),
        },
        t('清除筛选'),
      ),
    ],
    async onSave() {
      view.filters = {
        category: category.value(),
        tag: tag.value(),
        participant: participant.value(),
        account: account.value(),
        kind: kind.value(),
        min: min.value(),
        max: max.value(),
      };
      stack.refresh();
    },
  });
}
