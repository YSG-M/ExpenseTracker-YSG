// Sections of the report page: tiles, category donut + ranked list, tag / account bars, top entries.
import { store, byId } from '../store.js';
import { h, badge } from '../ui/dom.js';
import { group } from '../ui/fields.js';
import { donut } from '../charts/donut.js';
import { hbars } from '../charts/hbars.js';
import { formatCents } from '../../shared/money.js';
import { recordsPage } from './records.js';
import { entryRow } from './entry-row.js';
import { openEntrySheet } from './entry-sheet.js';
import { t } from '../i18n.js';

/** @typedef {import('../ui/nav.js').Stack} Stack */
/** @typedef {{ from: string, to: string, label: string }} Range */
/** @typedef {{ id: number, cents: number, percent: number, children?: { id: number, cents: number, percent: number }[] }} CatRow */

const MAX_SLICES = 6;
const OTHER_ID = 0;

/** Base-currency formatter. */
export const fmt = (/** @type {number} */ cents) => formatCents(cents, store.settings.base_currency);

/** @param {{ income_cents: number, expense_cents: number, balance_cents: number, savings_rate: number | null, daily_avg_cents: number, cpf_cents: number }} s */
export function tiles(s) {
  const tile = (/** @type {string} */ label, /** @type {string} */ value) =>
    h(
      'div',
      { class: 'tile' },
      h('span', { class: 'muted small' }, label),
      h('span', { class: 'tile-value' }, value),
    );
  return h(
    'div',
    { class: 'tiles' },
    tile(t('支出'), fmt(s.expense_cents)),
    tile(t('收入'), fmt(s.income_cents)),
    tile(t('结余'), fmt(s.balance_cents)),
    tile(t('储蓄率'), s.savings_rate === null ? '—' : `${s.savings_rate}%`),
    tile(t('日均支出'), fmt(s.daily_avg_cents)),
    tile(t('公积金'), fmt(s.cpf_cents)),
  );
}

/** Top slices plus one gray "其他" so the donut never needs more than 7 colours. @param {CatRow[]} rows */
function slices(rows) {
  const shown = rows.slice(0, MAX_SLICES).map((r) => {
    const c = byId(store.categories, r.id);
    return {
      id: r.id,
      value: r.cents,
      color: c?.color || '#8E8E93',
      label: c?.name ?? '?',
      detail: `${fmt(r.cents)} · ${r.percent}%`,
    };
  });
  const rest = rows.slice(MAX_SLICES);
  if (rest.length) {
    const cents = rest.reduce((s, r) => s + r.cents, 0);
    const pct = Math.round(rest.reduce((s, r) => s + r.percent, 0) * 10) / 10;
    shown.push({
      id: OTHER_ID,
      value: cents,
      color: '#8E8E93',
      label: t('其他'),
      detail: `${fmt(cents)} · ${pct}%`,
    });
  }
  return shown;
}

/**
 * Category rows ranked by amount: icon, name, share bar, amount and percent. Also used by the budget breakdown.
 * @param {CatRow[]} rows @param {(row: CatRow) => void} onOpen
 */
export function rankedRows(rows, onOpen) {
  return rows.map((r) => {
    const c = byId(store.categories, r.id);
    return h(
      'button',
      { type: 'button', class: 'row cell', onclick: () => onOpen(r) },
      badge(c?.icon ?? '', c?.color ?? ''),
      h(
        'span',
        { class: 'cell-main' },
        h('span', { class: 'cell-title' }, c?.name ?? '?'),
        h(
          'span',
          { class: 'pct-bar' },
          h('span', { style: { width: `${r.percent}%`, background: c?.color || 'var(--text3)' } }),
        ),
      ),
      h(
        'span',
        { class: 'amount-col' },
        h('span', { class: 'amount' }, fmt(r.cents)),
        h('span', { class: 'cell-sub' }, `${r.percent}%`),
      ),
    );
  });
}

/** Donut next to the ranked list (the list carries names and numbers, so colour is never the only key). */
export function categorySection(
  /** @type {CatRow[]} */ rows,
  /** @type {Range} */ range,
  /** @type {Stack} */ stack,
  title = t('支出构成'),
) {
  if (!rows.length) return [h('p', { class: 'empty muted' }, t('这段时间没有支出'))];
  const total = rows.reduce((s, r) => s + r.cents, 0);
  const open = (/** @type {number} */ id) => {
    const row = rows.find((r) => r.id === id);
    if (row) openCategory(row, range, stack);
  };
  const list = rankedRows(rows, (r) => openCategory(r, range, stack));
  return [
    h('h3', { class: 'group-header' }, title),
    h(
      'div',
      { class: 'group donut-box' },
      donut(slices(rows), { title: t('支出'), value: fmt(total) }, open),
    ),
    h('div', { class: 'group' }, ...list),
  ];
}

/** Drill-down: a parent with several children shows them; otherwise its entries. @param {CatRow} row @param {Range} range @param {Stack} stack */
function openCategory(row, range, stack) {
  const c = byId(store.categories, row.id);
  const entries = () =>
    stack.push(recordsPage({ title: c?.name ?? t('明细'), range, filters: { category: String(row.id) } }));
  if (!row.children || row.children.length < 2) return entries();
  stack.push({
    title: c?.name ?? t('分类'),
    action: { label: t('明细'), run: entries },
    render: (content, s) =>
      content.append(
        h('p', { class: 'muted small' }, range.label),
        ...categorySection(row.children ?? [], range, s, t('子分类')),
      ),
  });
}

/**
 * Horizontal bars; tapping a bar opens those entries in the period.
 * @param {string} title @param {{ id: number, label: string, cents: number }[]} items
 * @param {(id: number) => import('./records.js').Filters} filterFor @param {Range} range @param {Stack} stack
 */
function barSection(title, items, filterFor, range, stack) {
  if (!items.length) return [];
  const rows = items.map((x) => ({ id: x.id, label: x.label, value: x.cents, display: fmt(x.cents) }));
  const open = (/** @type {number} */ id) =>
    stack.push(recordsPage({ title: rows.find((r) => r.id === id)?.label, range, filters: filterFor(id) }));
  return [
    h('h3', { class: 'group-header' }, title),
    h('div', { class: 'group chart-box' }, hbars(rows, open)),
  ];
}

/** @param {{ tag_id: number, cents: number }[]} tags @param {Range} range @param {Stack} stack */
export function tagSection(tags, range, stack) {
  const items = tags.map((row) => ({
    id: row.tag_id,
    label: `#${byId(store.tags, row.tag_id)?.name ?? '?'}`,
    cents: row.cents,
  }));
  return barSection(
    t('按标签（一笔有多个标签时每个都算）'),
    items,
    (id) => ({ tag: String(id) }),
    range,
    stack,
  );
}

/** Bar items for participant totals. @param {{ participant_id: number, cents: number }[]} people */
function personItems(people) {
  return people.map((x) => {
    const p = byId(store.participants, x.participant_id);
    return { id: x.participant_id, label: p ? `${p.icon} ${p.name}`.trim() : '?', cents: x.cents };
  });
}

/** @param {{ participant_id: number, cents: number }[]} people @param {Range} range @param {Stack} stack */
export function participantSection(people, range, stack) {
  const items = personItems(people);
  const title = t('按参与者支出（一笔有几个人，每人都算全额）');
  return barSection(title, items, (id) => ({ participant: String(id), kind: 'expense' }), range, stack);
}

/** Transfers from my accounts to people. @param {{ participant_id: number, cents: number }[]} people @param {Range} range @param {Stack} stack */
export function transferSection(people, range, stack) {
  const items = personItems(people);
  const filter = (/** @type {number} */ id) => ({ participant: String(id), kind: 'transfer' });
  return barSection(t('转给别人（不算在支出里）'), items, filter, range, stack);
}

/** @param {{ account_id: number, cents: number }[]} accounts @param {Range} range @param {Stack} stack */
export function accountSection(accounts, range, stack) {
  const items = accounts.map((a) => ({
    id: a.account_id,
    label: byId(store.accounts, a.account_id)?.name ?? '?',
    cents: a.cents,
  }));
  return barSection(t('按账户支出'), items, (id) => ({ account: String(id), kind: 'expense' }), range, stack);
}

/** @param {any[]} top @param {Stack} stack */
export function topSection(top, stack) {
  if (!top.length) return [];
  return group(
    t('最大的 5 笔支出'),
    top.map((e) => entryRow(e, (x) => openEntrySheet({ entry: x, onChange: stack.refresh }))),
  );
}
