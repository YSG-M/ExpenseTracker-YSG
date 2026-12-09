// Exchange-rate line of the entry sheet: preview of the base amount, or an input when no rate exists.
import { call } from '../api.js';
import { store } from '../store.js';
import { h } from '../ui/dom.js';
import { convertCents, formatCents, parseAmount } from '../../shared/money.js';
import { t } from '../i18n.js';

/** @type {Map<string, number | null>} key currency|date → base per unit */
const cache = new Map();

/** Base per 1 unit of currency on date (null = unknown). @param {string} currency @param {string} date */
export async function toBase(currency, date) {
  if (currency === store.settings.base_currency) return 1;
  const key = `${currency}|${date}`;
  if (!cache.has(key))
    cache.set(key, (await call('GET', `/api/fx/rate?currency=${currency}&date=${date}`)).to_base);
  return /** @type {number | null} */ (cache.get(key));
}

/** Forget cached rates (after the user typed one). */
export function clearRates() {
  cache.clear();
}

/** The rate row. update() redraws it; manual() returns a typed rate or null. */
export function rateLine() {
  const base = store.settings.base_currency;
  const input = /** @type {HTMLInputElement} */ (
    h('input', { inputmode: 'decimal', placeholder: t('汇率'), class: 'rate-input' })
  );
  const el = h('div', { class: 'rate-line muted small' });
  let missing = '';

  /** @param {string} currency @param {string} date @param {string} amountText */
  async function update(currency, date, amountText) {
    missing = '';
    if (currency === base) return el.replaceChildren();
    const rate = await toBase(currency, date);
    if (rate === null) return showMissing(currency);
    const cents = parseAmount(amountText);
    const approx = cents ? `≈ ${formatCents(convertCents(cents, rate), base)} · ` : '';
    el.replaceChildren(`${approx}1 ${currency} = ${rate.toFixed(4)} ${base}`);
  }

  /** @param {string} currency */
  function showMissing(currency) {
    missing = currency;
    el.replaceChildren(
      h('label', { class: 'rate-missing' }, t('缺少汇率：1 {currency} =', { currency }), input, base),
    );
  }

  return {
    el,
    update,
    showMissing,
    /** @returns {{ currency: string, rate: string } | null} */
    manual: () => (missing && input.value ? { currency: missing, rate: input.value } : null),
  };
}
