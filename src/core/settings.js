// User settings: typed view of the settings table and change rules. Pure.
import * as v from './validate.js';

/**
 * @typedef {object} Settings
 * @property {string} base_currency
 * @property {number} cpf_rate  fraction, 0.2 = 20%
 * @property {number} salary_category_id
 * @property {number} cpf_category_id
 */

export const MAX_CPF_RATE = 0.5;

/** @param {Record<string, string>} raw key → stored text */
export function parseSettings(raw) {
  return {
    base_currency: raw.base_currency || 'SGD',
    cpf_rate: Number(raw.cpf_rate ?? 0.2),
    salary_category_id: Number(raw.salary_category_id),
    cpf_category_id: Number(raw.cpf_category_id),
  };
}

/**
 * Validates a partial settings change. cpf_rate arrives as a percent (20 = 20%).
 * @param {Record<string, unknown>} input
 * @param {{ current: Settings, hasEntries: boolean, categoryKind: (id: number) => string | null }} ctx
 * @returns {Record<string, string>} key → text to store
 */
export function cleanSettingsChange(input, { current, hasEntries, categoryKind }) {
  /** @type {Record<string, string>} */
  const out = {};
  if (input.base_currency !== undefined) {
    const code = v.currency(input.base_currency, '主币种');
    if (code !== current.base_currency && hasEntries)
      throw new v.ValidationError('已经有记录了，不能再改主币种');
    out.base_currency = code;
  }
  if (input.cpf_rate_percent !== undefined) {
    const pct = Number(input.cpf_rate_percent);
    if (!Number.isFinite(pct) || pct < 0 || pct > MAX_CPF_RATE * 100 || Math.round(pct * 100) !== pct * 100) {
      throw new v.ValidationError('公积金比例要在 0–50% 之间，最多两位小数');
    }
    out.cpf_rate = String(pct / 100);
  }
  for (const [key, kind, label] of [
    ['salary_category_id', 'income', '工资分类'],
    ['cpf_category_id', 'expense', '公积金分类'],
  ]) {
    if (input[key] === undefined) continue;
    const id = v.id(input[key], label);
    if (categoryKind(id) !== kind) throw new v.ValidationError('{label}不对', { label });
    out[key] = String(id);
  }
  return out;
}
