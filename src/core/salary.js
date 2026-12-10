// Salary → CPF rule (D04, D09): a salary entry carries an automatic transfer of rate × gross
// from the salary's account to the CPF account. Pure.
import { convertCents } from '../../public/shared/money.js';
import { crossConvert } from './fx.js';

export const CPF_NOTE = 'CPF（自动）';

/**
 * @typedef {object} StoredFields  what the server computes for a row
 * @property {'expense' | 'income' | 'transfer'} kind
 * @property {number} account_id
 * @property {number} amount_cents
 * @property {string} currency
 * @property {number} fx_rate
 * @property {number} base_cents
 * @property {number} account_cents
 * @property {string} occurred_on
 * @property {number | null} category_id
 */

/**
 * @typedef {object} CpfAccount  the account the CPF part goes to
 * @property {number} id
 * @property {string} currency
 * @property {number} to_base  base per 1 unit of its currency on the entry's day (unused when it is the entry's currency)
 */

/**
 * The CPF twin of an entry, or null when the entry is not a salary (or the rate is 0).
 * @param {StoredFields} entry
 * @param {{ cpf_rate: number, salary_category_id: number }} settings
 * @param {CpfAccount} cpf
 */
export function cpfTwin(entry, settings, cpf) {
  if (!isSalary(entry, settings)) return null;
  const amount = convertCents(entry.amount_cents, settings.cpf_rate);
  if (amount <= 0) return null;
  return {
    kind: /** @type {const} */ ('transfer'),
    account_id: entry.account_id,
    amount_cents: amount,
    currency: entry.currency,
    fx_rate: entry.fx_rate,
    base_cents: convertCents(amount, entry.fx_rate),
    account_cents: convertCents(entry.account_cents, settings.cpf_rate),
    occurred_on: entry.occurred_on,
    category_id: null,
    to_account_id: cpf.id,
    to_amount_cents:
      cpf.currency === entry.currency ? amount : crossConvert(amount, entry.fx_rate, cpf.to_base),
    note: CPF_NOTE,
  };
}

/** @param {{ kind: string, category_id: number | null }} entry @param {{ salary_category_id: number }} settings */
export function isSalary(entry, settings) {
  return entry.kind === 'income' && entry.category_id === settings.salary_category_id;
}
