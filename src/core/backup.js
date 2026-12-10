// Full JSON backup format and its validation. Pure.
// Column specs mirror migrations/: i = integer, I = integer or null, r = number, t = text, T = text or null.

import { ValidationError } from './validate.js';
import { upgradeCpf } from './backup-cpf.js';

export const BACKUP_VERSION = 4;
/** Tables added after version 1; a version-1 file restores them empty. */
const ADDED_IN_V2 = ['participants', 'transaction_participants'];
/** Tables that got preset_key in version 3; older files restore it as null. */
const PRESET_KEY_IN_V3 = ['accounts', 'categories', 'participants'];
export const MAX_ROWS = 200_000;

/** Insert order: parents before children (foreign keys). */
export const TABLES = /** @type {const} */ ({
  settings: { key: 't', value: 't' },
  accounts: {
    id: 'i',
    name: 't',
    type: 't',
    currency: 't',
    opening_cents: 'i',
    icon: 't',
    color: 't',
    sort: 'i',
    archived: 'i',
    created_at: 'i',
    preset_key: 'T',
  },
  categories: {
    id: 'i',
    kind: 't',
    parent_id: 'I',
    name: 't',
    icon: 't',
    color: 't',
    sort: 'i',
    archived: 'i',
    created_at: 'i',
    preset_key: 'T',
  },
  tags: { id: 'i', name: 't', color: 't', archived: 'i', created_at: 'i' },
  participants: {
    id: 'i',
    name: 't',
    icon: 't',
    color: 't',
    sort: 'i',
    archived: 'i',
    created_at: 'i',
    preset_key: 'T',
  },
  transactions: {
    id: 'i',
    kind: 't',
    account_id: 'i',
    amount_cents: 'i',
    currency: 't',
    fx_rate: 'r',
    base_cents: 'i',
    occurred_on: 't',
    category_id: 'I',
    to_account_id: 'I',
    to_amount_cents: 'I',
    note: 't',
    linked_id: 'I',
    created_at: 'i',
    updated_at: 'i',
    deleted_at: 'I',
    account_cents: 'i',
  },
  transaction_tags: { transaction_id: 'i', tag_id: 'i' },
  transaction_participants: { transaction_id: 'i', participant_id: 'i' },
  budgets: { id: 'i', name: 't', amount_cents: 'i', sort: 'i', archived: 'i', created_at: 'i' },
  budget_categories: { budget_id: 'i', category_id: 'i' },
  budget_months: { budget_id: 'i', month: 't', amount_cents: 'i' },
  fx_rates: { date: 't', base: 't', quote: 't', rate: 'r', source: 't' },
});

/** @typedef {keyof typeof TABLES} Table */

const CHECK = {
  i: (/** @type {unknown} */ v) => Number.isSafeInteger(v),
  I: (/** @type {unknown} */ v) => v === null || Number.isSafeInteger(v),
  r: (/** @type {unknown} */ v) => typeof v === 'number' && Number.isFinite(v),
  t: (/** @type {unknown} */ v) => typeof v === 'string' && v.length <= 1000,
  T: (/** @type {unknown} */ v) => v === null || (typeof v === 'string' && v.length <= 1000),
};

/** Throws Error('...') naming the first problem. Returns the tables in insert order. @param {unknown} data */
export function validateBackup(data) {
  const obj = /** @type {Record<string, any>} */ (data && typeof data === 'object' ? data : {});
  if (obj.app !== 'ledger' || ![1, 2, 3, BACKUP_VERSION].includes(obj.version))
    throw new ValidationError('不是这个 App 的备份文件');
  if (!obj.tables || typeof obj.tables !== 'object') throw new ValidationError('缺少数据');
  /** @type {Record<string, Record<string, unknown>[]>} */
  const out = {};
  for (const [table, spec] of Object.entries(TABLES)) {
    const rows = tableRows(obj, table);
    if (!Array.isArray(rows) || rows.length > MAX_ROWS) throw new ValidationError('{table} 不对', { table });
    out[table] = rows.map((row, i) => checkRow(table, spec, row, i));
  }
  // Version 4 (D09): CPF rows are transfers to the CPF account.
  return sortForInsert(obj.version < 4 ? upgradeCpf(out) : out);
}

/** A table's rows; a version-1 file may lack the tables added later. @param {Record<string, any>} obj @param {string} table */
function tableRows(obj, table) {
  if (obj.tables[table] === undefined && obj.version === 1 && ADDED_IN_V2.includes(table)) return [];
  const rows = obj.tables[table];
  if (obj.version < 3 && PRESET_KEY_IN_V3.includes(table) && Array.isArray(rows))
    return rows.map((r) => (r && typeof r === 'object' ? { ...r, preset_key: null } : r));
  return rows;
}

/** @param {string} table @param {Record<string, string>} spec @param {unknown} row @param {number} i */
function checkRow(table, spec, row, i) {
  if (!row || typeof row !== 'object' || Array.isArray(row))
    throw new ValidationError('{table} 第 {row} 行不对', { table, row: i + 1 });
  const r = /** @type {Record<string, unknown>} */ (row);
  const keys = Object.keys(spec);
  if (Object.keys(r).length !== keys.length)
    throw new ValidationError('{table} 第 {row} 行字段数不对', { table, row: i + 1 });
  for (const k of keys) {
    if (!CHECK[/** @type {keyof typeof CHECK} */ (spec[k])](r[k]))
      throw new ValidationError('{table} 第 {row} 行 {field} 不对', { table, row: i + 1, field: k });
  }
  return r;
}

/** Self-references (category parents, CPF twins) must come after the row they point to. */
function sortForInsert(/** @type {Record<string, Record<string, any>[]>} */ t) {
  t.categories.sort((a, b) => Number(a.parent_id !== null) - Number(b.parent_id !== null) || a.id - b.id);
  t.transactions.sort((a, b) => a.id - b.id);
  return t;
}
