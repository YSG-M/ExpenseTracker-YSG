// Currency conversion rules. Pure.
// fx_rates rows say "1 base = rate quote". An entry stores fx_rate = units of base per 1 unit of
// its own currency, i.e. 1 / row.rate (or 1 for the base currency itself).
import { convertCents } from '../../public/shared/money.js';
import * as v from './validate.js';
import { isDate } from '../../public/shared/period.js';
import { isCurrency } from '../../public/shared/currencies.js';

const MIN_RATE = 1e-9;
const MAX_RATE = 1e9;

/**
 * Base units per 1 unit of `currency`, from the stored row (null = no rate known).
 * @param {string} currency @param {string} base @param {{ rate: number } | null} row
 * @returns {number | null}
 */
export function rateToBase(currency, base, row) {
  if (currency === base) return 1;
  return row && row.rate > 0 ? 1 / row.rate : null;
}

/**
 * Converts cents of one currency into another through the base currency.
 * @param {number} cents @param {number} fromToBase base per 1 unit of the source @param {number} toToBase base per 1 unit of the target
 */
export function crossConvert(cents, fromToBase, toToBase) {
  return convertCents(cents, fromToBase / toToBase);
}

/**
 * A rate the user typed: "1 <currency> = <value> <base>". Returns the row to store (1 base = rate quote).
 * @param {unknown} input { currency, rate }
 * @param {string} base
 */
export function cleanManualRate(input, base) {
  const obj = /** @type {Record<string, unknown>} */ (input && typeof input === 'object' ? input : {});
  const currency = v.currency(obj.currency);
  if (currency === base) throw new v.ValidationError('主币种不需要汇率');
  const value = Number(obj.rate);
  if (!Number.isFinite(value) || value < MIN_RATE || value > MAX_RATE)
    throw new v.ValidationError('汇率不对');
  return { quote: currency, rate: 1 / value };
}

/** Error text when a rate is missing. @param {string} currency */
export function missingRateMessage(currency) {
  return `缺少 ${currency} 汇率，请填一个`;
}

/**
 * Validates a Frankfurter response (untrusted): { base, date, rates: { CNY: 5.15, ... } }.
 * Keeps only supported currencies with positive finite rates. Throws when the shape is wrong.
 * @param {unknown} body @param {string} base
 * @returns {{ date: string, rates: Record<string, number> }}
 */
export function cleanRatesResponse(body, base) {
  const obj = /** @type {Record<string, any>} */ (body && typeof body === 'object' ? body : {});
  if (obj.base !== base) throw new Error('rates response: wrong base');
  if (!isDate(obj.date)) throw new Error('rates response: bad date');
  if (!obj.rates || typeof obj.rates !== 'object' || Array.isArray(obj.rates))
    throw new Error('rates response: no rates');
  const entries = Object.entries(obj.rates).filter(([code]) => isCurrency(code) && code !== base);
  for (const [code, value] of entries) {
    if (!isValidRate(value)) throw new Error(`rates response: bad rate for ${code}`);
  }
  if (!entries.length) throw new Error('rates response: empty');
  return { date: obj.date, rates: Object.fromEntries(entries) };
}

/** @param {unknown} value */
function isValidRate(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= MIN_RATE && value <= MAX_RATE;
}
