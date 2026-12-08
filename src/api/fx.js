// Exchange-rate lookups for the entry sheet. (The daily update and the rates page come in S3.)
import { json } from '../http.js';
import * as v from '../core/validate.js';
import { parseSettings } from '../core/settings.js';
import { readSettings } from '../db/settings.js';
import { resolveRate } from '../db/fx.js';

/** @typedef {import('../http.js').Ctx} Ctx */

/** GET ?currency=CNY&date=2026-12-05 → { to_base: base per 1 CNY | null }. @param {Ctx} ctx */
export async function rate({ url, config }) {
  const currency = v.currency(url.searchParams.get('currency'));
  const date = v.date(url.searchParams.get('date'), '日期');
  const base = parseSettings(await readSettings(config.db)).base_currency;
  return json({ currency, base, date, to_base: await resolveRate(config.db, base, currency, date) });
}
