// Input rules for API payloads. Pure: returns cleaned values or throws ValidationError.
import { isDate } from '../../public/shared/period.js';
import { parseAmount, parseSignedAmount } from '../../public/shared/money.js';
import { isCurrency } from '../../public/shared/currencies.js';
import { translate } from '../../public/shared/i18n.js';

/**
 * A 400 answer. key is the Chinese text with {params}; message is it filled in (Chinese). The
 * response is translated from key + params into the request's language.
 */
export class ValidationError extends Error {
  /** @param {string} key @param {import('../../public/shared/i18n.js').Params} [params] */
  constructor(key, params) {
    super(translate('zh', key, params));
    this.key = key;
    this.params = params;
  }
}

const MAX_TEXT = 200;

/** @param {unknown} value @param {string} label @param {{ required?: boolean, max?: number }} [opts] */
export function text(value, label, { required = false, max = MAX_TEXT } = {}) {
  const s = value === undefined || value === null ? '' : String(value).trim();
  if (required && !s) throw new ValidationError('{label}不能为空', { label });
  if (s.length > max) throw new ValidationError('{label}太长（最多 {max} 字）', { label, max });
  return s;
}

/** @param {unknown} value @param {string} label */
export function id(value, label) {
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n <= 0)
    throw new ValidationError('{label}不对', { label });
  return n;
}

/** @param {unknown} value @param {string} label */
export function date(value, label) {
  if (!isDate(value)) throw new ValidationError('{label}不对', { label });
  return /** @type {string} */ (value);
}

/** Accepts a decimal string/number ("12.50") and returns cents. @param {unknown} value @param {string} label */
export function amount(value, label) {
  const cents = parseAmount(value);
  if (cents === null) throw new ValidationError('{label}不对', { label });
  return cents;
}

/** Cents that may be 0 or negative. @param {unknown} value @param {string} label */
export function signedAmount(value, label) {
  const cents = parseSignedAmount(value);
  if (cents === null) throw new ValidationError('{label}不对', { label });
  return cents;
}

/** @param {unknown} value @param {string} label */
export function currency(value, label = '币种') {
  if (!isCurrency(value)) throw new ValidationError('{label}不对', { label });
  return /** @type {string} */ (value);
}

/** '#RRGGBB' or empty. @param {unknown} value */
export function color(value) {
  const s = value === undefined || value === null ? '' : String(value).trim();
  if (s && !/^#[0-9A-Fa-f]{6}$/.test(s)) throw new ValidationError('颜色不对');
  return s.toUpperCase();
}

/** A short icon (usually one emoji), may be empty. @param {unknown} value */
export function icon(value) {
  const s = text(value, '图标', { max: 16 });
  if ([...new Intl.Segmenter().segment(s)].length > 2) throw new ValidationError('图标最多 2 个字符');
  return s;
}

/**
 * @template {string} T
 * @param {unknown} value @param {readonly T[]} allowed @param {string} label
 * @returns {T}
 */
export function oneOf(value, allowed, label) {
  if (!allowed.includes(/** @type {T} */ (value))) throw new ValidationError('{label}不对', { label });
  return /** @type {T} */ (value);
}

/** @param {unknown} value @param {string} label */
export function bool(value, label) {
  if (typeof value !== 'boolean') throw new ValidationError('{label}不对', { label });
  return value;
}

/** A list of distinct ids, at most max. @param {unknown} value @param {string} label */
export function idList(value, label, max = 500) {
  if (!Array.isArray(value) || value.length > max) throw new ValidationError('{label}不对', { label });
  const ids = value.map((x) => id(x, label));
  if (new Set(ids).size !== ids.length) throw new ValidationError('{label}有重复', { label });
  return ids;
}
