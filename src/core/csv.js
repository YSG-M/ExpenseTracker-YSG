// CSV for Excel: UTF-8 with BOM, CRLF, quoted fields. Pure.

const BOM = '﻿';
export const CSV_HEADER = [
  '日期',
  '类型',
  '分类',
  '子分类',
  '账户',
  '金额',
  '币种',
  '主币种金额',
  '标签',
  '参与者',
  '备注',
];
const KIND = { expense: '支出', income: '收入', transfer: '转账' };

/**
 * Quotes a cell. Text starting with = + - @ (or tab / CR) gets a leading ' so a spreadsheet
 * never runs it as a formula (CSV injection). Numbers are written as numbers.
 * @param {string | number} value
 */
export function cell(value) {
  if (typeof value === 'number') return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** @param {(string | number)[][]} rows */
export function toCsv(rows) {
  return BOM + [CSV_HEADER, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/**
 * One CSV row per entry. names maps ids to display names.
 * @param {Record<string, any>} e
 * @param {{ category: (id: number | null) => { parent: string, child: string }, account: (id: number) => string, tags: (ids: number[]) => string, participants: (ids: number[]) => string }} names
 */
export function entryRow(e, names) {
  const { parent, child } = names.category(e.category_id);
  const account =
    e.kind === 'transfer'
      ? `${names.account(e.account_id)} → ${e.to_account_id ? names.account(e.to_account_id) : names.participants(e.participant_ids ?? [])}`
      : names.account(e.account_id);
  const sign = e.kind === 'expense' ? -1 : 1;
  return [
    e.occurred_on,
    KIND[/** @type {'expense' | 'income' | 'transfer'} */ (e.kind)],
    parent,
    child,
    account,
    (sign * e.amount_cents) / 100,
    e.currency,
    e.kind === 'transfer' ? 0 : (sign * e.base_cents) / 100,
    names.tags(e.tag_ids ?? []),
    names.participants(e.participant_ids ?? []),
    e.note ?? '',
  ];
}
