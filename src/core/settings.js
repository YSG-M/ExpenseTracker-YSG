// User settings: typed view of the settings table and change rules. Pure.
import * as v from './validate.js';

/**
 * @typedef {object} Settings
 * @property {string} base_currency
 * @property {number} cpf_rate  fraction, 0.2 = 20%
 * @property {number} salary_category_id
 * @property {number} cpf_account_id  the CPF part of a salary is transferred here (D09)
 */

export const MAX_CPF_RATE = 0.5;

/** @param {Record<string, string>} raw key → stored text */
export function parseSettings(raw) {
  return {
    base_currency: raw.base_currency || 'SGD',
    cpf_rate: Number(raw.cpf_rate ?? 0.2),
    salary_category_id: Number(raw.salary_category_id),
    cpf_account_id: Number(raw.cpf_account_id),
  };
}

/**
 * Validates a partial settings change. cpf_rate arrives as a percent (20 = 20%).
 * @param {Record<string, unknown>} input
 * @param {{ current: Settings, hasEntries: boolean, categoryKind: (id: number) => string | null, activeAccount: (id: number) => boolean }} ctx
 * @returns {Record<string, string>} key → text to store
 */
export function cleanSettingsChange(input, { current, hasEntries, categoryKind, activeAccount }) {
  /** @type {Record<string, string>} */
  const out = {};
  if (input.base_currency !== undefined) {
    const code = v.currency(input.base_currency, '主币种');
    if (code !== current.base_currency && hasEntries)
      throw new v.ValidationError('已经有记录了，不能再改主币种');
    out.base_currency = code;
  }
  if (input.cpf_rate_percent !== undefined) out.cpf_rate = cleanCpfRate(input.cpf_rate_percent);
  if (input.salary_category_id !== undefined) {
    const id = v.id(input.salary_category_id, '工资分类');
    if (categoryKind(id) !== 'income') throw new v.ValidationError('{label}不对', { label: '工资分类' });
    out.salary_category_id = String(id);
  }
  if (input.cpf_account_id !== undefined) {
    const id = v.id(input.cpf_account_id, '公积金账户');
    if (!activeAccount(id)) throw new v.ValidationError('{label}不对', { label: '公积金账户' });
    out.cpf_account_id = String(id);
  }
  return out;
}

/** A percent (20 = 20%) as the stored fraction text. @param {unknown} percent */
function cleanCpfRate(percent) {
  const pct = Number(percent);
  if (!Number.isFinite(pct) || pct < 0 || pct > MAX_CPF_RATE * 100 || Math.round(pct * 100) !== pct * 100) {
    throw new v.ValidationError('公积金比例要在 0–50% 之间，最多两位小数');
  }
  return String(pct / 100);
}
