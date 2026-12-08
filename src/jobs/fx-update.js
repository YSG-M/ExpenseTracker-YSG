// Exchange-rate download: the daily cron, the "立即更新" button, and filling a missing past date.
import { fetchRates } from '../adapters/frankfurter.js';
import { cleanRatesResponse } from '../core/fx.js';
import { parseSettings } from '../core/settings.js';
import { readSettings, writeSettings } from '../db/settings.js';
import { saveRateStatement } from '../db/fx.js';

/** @typedef {import('../config.js').D1Database} D1Database */

/**
 * Downloads the rates of `date` (null = latest) for `base` and stores them in one batch.
 * @param {D1Database} db @param {string} base @param {string | null} date @param {typeof fetch} [fetchFn]
 * @returns {Promise<{ date: string, count: number }>}
 */
export async function fetchAndStore(db, base, date, fetchFn) {
  const { date: rateDate, rates } = cleanRatesResponse(await fetchRates(base, date, fetchFn), base);
  const rows = Object.entries(rates).map(([quote, rate]) => ({
    date: rateDate,
    base,
    quote,
    rate,
    source: /** @type {const} */ ('ecb'),
  }));
  await db.batch(rows.map((row) => saveRateStatement(db, row)));
  return { date: rateDate, count: rows.length };
}

/**
 * Latest rates for the base currency; records when it ran and the error, if any, in settings.
 * @param {D1Database} db @param {typeof fetch} [fetchFn]
 */
export async function updateLatestRates(db, fetchFn) {
  const base = parseSettings(await readSettings(db)).base_currency;
  try {
    const result = await fetchAndStore(db, base, null, fetchFn);
    await writeSettings(db, { fx_checked_at: String(Date.now()), fx_error: '' });
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await writeSettings(db, { fx_checked_at: String(Date.now()), fx_error: message.slice(0, 200) });
    throw err;
  }
}

/**
 * Tries to download the rates of a past date when an entry needs one. Never throws: a failure
 * just means the user is asked to type the rate.
 * @param {D1Database} db @param {string} base @param {string} date @param {typeof fetch} [fetchFn]
 */
export async function tryFetchDate(db, base, date, fetchFn) {
  const today = new Date().toISOString().slice(0, 10);
  try {
    await fetchAndStore(db, base, date > today ? null : date, fetchFn);
    return true;
  } catch (err) {
    console.warn('rate download for', date, 'failed:', err instanceof Error ? err.message : err);
    return false;
  }
}
