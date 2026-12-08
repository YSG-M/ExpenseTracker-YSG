// Exchange-rate endpoints: preview lookup for the entry sheet, the rates page, manual rates, update now.
import { json, readJson } from '../http.js';
import * as v from '../core/validate.js';
import { parseSettings } from '../core/settings.js';
import { cleanManualRate } from '../core/fx.js';
import { readSettings } from '../db/settings.js';
import { resolveRate, latestRates, latestEcbDate, saveRateStatement } from '../db/fx.js';
import { tryFetchDate, updateLatestRates } from '../jobs/fx-update.js';

/** @typedef {import('../http.js').Ctx} Ctx */
/** @typedef {import('../config.js').D1Database} D1Database */

/** GET ?currency=CNY&date=2026-12-05 → { to_base: base per 1 CNY | null }. @param {Ctx} ctx */
export async function rate({ url, config }) {
  const currency = v.currency(url.searchParams.get('currency'));
  const date = v.date(url.searchParams.get('date'), '日期');
  const base = parseSettings(await readSettings(config.db)).base_currency;
  let toBase = await resolveRate(config.db, base, currency, date);
  if (toBase === null && (await tryFetchDate(config.db, base, date)))
    toBase = await resolveRate(config.db, base, currency, date);
  return json({ currency, base, date, to_base: toBase });
}

/** @param {D1Database} db */
async function snapshot(db) {
  const raw = await readSettings(db);
  const base = parseSettings(raw).base_currency;
  const rows = await latestRates(db, base);
  return {
    base,
    latest_date: await latestEcbDate(db, base),
    checked_at: raw.fx_checked_at ? Number(raw.fx_checked_at) : null,
    error: raw.fx_error || '',
    rates: rows.map((r) => ({ currency: r.quote, to_base: 1 / r.rate, date: r.date, source: r.source })),
  };
}

/** The rates page: latest rate per currency and the last download status. @param {Ctx} ctx */
export async function list({ config }) {
  return json(await snapshot(config.db));
}

/** Body { currency, date, rate } meaning "1 currency = rate base" on that date. @param {Ctx} ctx */
export async function setManual({ request, config }) {
  const input = await readJson(request);
  const base = parseSettings(await readSettings(config.db)).base_currency;
  const { quote, rate: stored } = cleanManualRate(input, base);
  const date = v.date(input.date, '日期');
  await saveRateStatement(config.db, { date, base, quote, rate: stored, source: 'manual' }).run();
  return json(await snapshot(config.db));
}

/** Download the latest rates now. @param {Ctx} ctx */
export async function updateNow({ config }) {
  try {
    await updateLatestRates(config.db);
  } catch {
    // updateLatestRates stored the error; the snapshot below shows it to the user.
  }
  return json(await snapshot(config.db));
}
