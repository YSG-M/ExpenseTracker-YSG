// Exchange-rate table: rows mean "1 base = rate quote" on a date.
import { rateToBase } from '../core/fx.js';

/** @typedef {import('../config.js').D1Database} D1Database */

/**
 * The latest rate on or before `date` (weekends and holidays use the last published day).
 * @param {D1Database} db @param {string} base @param {string} quote @param {string} date
 * @returns {Promise<{ date: string, rate: number, source: string } | null>}
 */
export async function findRate(db, base, quote, date) {
  return db
    .prepare(
      'SELECT date, rate, source FROM fx_rates WHERE base = ? AND quote = ? AND date <= ? ORDER BY date DESC LIMIT 1',
    )
    .bind(base, quote, date)
    .first();
}

/** @param {D1Database} db @param {{ date: string, base: string, quote: string, rate: number, source: 'ecb' | 'manual' }} row */
export function saveRateStatement(db, row) {
  return db
    .prepare(
      // A downloaded rate never replaces one the user typed for the same day.
      `INSERT INTO fx_rates (date, base, quote, rate, source) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (date, base, quote) DO UPDATE SET rate = excluded.rate, source = excluded.source
       WHERE excluded.source = 'manual' OR fx_rates.source = 'ecb'`,
    )
    .bind(row.date, row.base, row.quote, row.rate, row.source);
}

/** Latest rate per quote currency. @param {D1Database} db @param {string} base */
export async function latestRates(db, base) {
  const { results } = await db
    .prepare(
      `SELECT r.quote, r.rate, r.date, r.source FROM fx_rates r
       JOIN (SELECT quote, MAX(date) AS d FROM fx_rates WHERE base = ? GROUP BY quote) m
         ON m.quote = r.quote AND m.d = r.date
       WHERE r.base = ?`,
    )
    .bind(base, base)
    .all();
  return /** @type {{ quote: string, rate: number, date: string, source: string }[]} */ (results);
}

/**
 * Base units per 1 unit of currency on a date, or null when no rate is known.
 * @param {D1Database} db @param {string} base @param {string} currency @param {string} date
 */
export async function resolveRate(db, base, currency, date) {
  return rateToBase(currency, base, currency === base ? null : await findRate(db, base, currency, date));
}

/** Date of the newest downloaded rate, or null. @param {D1Database} db @param {string} base */
export async function latestEcbDate(db, base) {
  const row = await db
    .prepare("SELECT MAX(date) AS d FROM fx_rates WHERE base = ? AND source = 'ecb'")
    .bind(base)
    .first();
  return /** @type {string | null} */ (row?.d ?? null);
}
