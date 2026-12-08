// Account rules: input cleaning and change checks. Pure.
import * as v from './validate.js';

export const ACCOUNT_TYPES = /** @type {const} */ (['cash', 'bank', 'credit', 'cpf', 'other']);

/**
 * @typedef {object} Account
 * @property {number} id
 * @property {string} name
 * @property {typeof ACCOUNT_TYPES[number]} type
 * @property {string} currency
 * @property {number} opening_cents
 * @property {string} icon
 * @property {string} color
 * @property {number} sort
 * @property {boolean} archived
 */

/** @param {Record<string, unknown>} input */
export function cleanAccount(input) {
  return {
    name: v.text(input.name, '名称', { required: true, max: 20 }),
    type: v.oneOf(input.type, ACCOUNT_TYPES, '账户类型'),
    currency: v.currency(input.currency),
    opening_cents: v.signedAmount(input.opening ?? '0', '初始余额'),
    icon: v.icon(input.icon),
    color: v.color(input.color),
  };
}

/** Currency is fixed once entries use the account. @param {Account} before @param {string} currency @param {number} entries */
export function checkAccountEdit(before, currency, entries) {
  if (before.currency !== currency && entries > 0) {
    throw new v.ValidationError('这个账户已经有记录，不能改币种');
  }
}
