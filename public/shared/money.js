// Money rules shared by the browser and the Worker. Pure, no I/O.
// Amounts are integers in hundredths of the currency unit for every currency (also JPY/KRW),
// so one rule fits all; formatting decides how many decimals to show.

export const MAX_CENTS = 100_000_000_000; // 1,000,000,000.00

/**
 * Parses user input like "12", "12.3", "1,234.56" into cents. Returns null when invalid,
 * not positive, more than 2 decimals, or above MAX_CENTS.
 * @param {unknown} input
 * @returns {number | null}
 */
export function parseAmount(input) {
  const text = String(input ?? '')
    .trim()
    .replace(/,/g, '');
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
  return cents > 0 && cents <= MAX_CENTS ? cents : null;
}

/**
 * Like parseAmount but also accepts 0 and a leading minus (opening balances, credit cards).
 * @param {unknown} input
 * @returns {number | null}
 */
export function parseSignedAmount(input) {
  const text = String(input ?? '').trim();
  if (/^-?0+(\.0{1,2})?$/.test(text)) return 0;
  const negative = text.startsWith('-');
  const cents = parseAmount(negative ? text.slice(1) : text);
  return cents === null ? null : negative ? -cents : cents;
}

/** Rounds half away from zero (so 0.5 → 1 and -0.5 → -1). @param {number} x */
export function roundHalfAway(x) {
  return Math.sign(x) * Math.round(Math.abs(x));
}

/**
 * Converts cents with a rate (1 unit of the entry currency = rate units of the target).
 * @param {number} cents @param {number} rate
 */
export function convertCents(cents, rate) {
  return roundHalfAway(cents * rate);
}

/**
 * Formats cents for display, e.g. 123456 + 'SGD' → "S$1,234.56".
 * @param {number} cents @param {string} currency @param {string} [locale]
 */
export function formatCents(cents, currency, locale = 'zh-CN') {
  const fmt = new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'symbol' });
  const digits = fmt.resolvedOptions().maximumFractionDigits ?? 2;
  const value = digits === 0 ? Math.round(cents / 100) : cents / 100;
  return fmt
    .formatToParts(value)
    .map((p) =>
      p.type === 'currency' ? (SYMBOLS[currency] ?? p.value) : p.type === 'literal' ? '' : p.value,
    )
    .join('');
}

/** Symbols that Intl shows as a bare code or an ambiguous "$" in Chinese. */
const SYMBOLS = /** @type {Record<string, string>} */ ({
  SGD: 'S$',
  MYR: 'RM',
  USD: 'US$',
  AUD: 'A$',
  CAD: 'C$',
  NZD: 'NZ$',
});
