// Salary → CPF rule (D04): a salary entry carries an automatic CPF expense of rate × gross. Pure.
import { convertCents } from '../../public/shared/money.js';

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
 * The CPF twin of an entry, or null when the entry is not a salary (or the rate is 0).
 * @param {StoredFields} entry
 * @param {{ cpf_rate: number, salary_category_id: number, cpf_category_id: number }} settings
 */
export function cpfTwin(entry, settings) {
  if (entry.kind !== 'income' || entry.category_id !== settings.salary_category_id) return null;
  const amount = convertCents(entry.amount_cents, settings.cpf_rate);
  if (amount <= 0) return null;
  return {
    kind: /** @type {const} */ ('expense'),
    account_id: entry.account_id,
    amount_cents: amount,
    currency: entry.currency,
    fx_rate: entry.fx_rate,
    base_cents: convertCents(amount, entry.fx_rate),
    account_cents: convertCents(entry.account_cents, settings.cpf_rate),
    occurred_on: entry.occurred_on,
    category_id: settings.cpf_category_id,
    note: CPF_NOTE,
  };
}
