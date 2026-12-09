// Report endpoints: one period (summary, categories, tags, participants, accounts, top entries) and the monthly trend.
import { json } from '../http.js';
import { cleanPeriod, cleanTrend, summarize, rollUp, trend as trendRows } from '../core/report.js';
import { parseSettings } from '../core/settings.js';
import { readSettings } from '../db/settings.js';
import { listCategories } from '../db/categories.js';
import { periodReport, monthlyTotals } from '../db/reports.js';

/** @typedef {import('../http.js').Ctx} Ctx */

/** GET ?from=&to=&today= @param {Ctx} ctx */
export async function summary({ url, config }) {
  const period = cleanPeriod(url.searchParams);
  const settings = parseSettings(await readSettings(config.db));
  const [data, categories] = await Promise.all([
    periodReport(config.db, period.from, period.to, settings.cpf_category_id),
    listCategories(config.db),
  ]);
  return json({
    ...period,
    base_currency: settings.base_currency,
    summary: summarize(data.totals, period),
    categories: rollUp(data.byCategory, categories),
    tags: data.byTag,
    participants: data.byParticipant,
    transfers_to: data.transfersTo,
    accounts: data.byAccount,
    top: data.top,
  });
}

/** GET ?end=YYYY-MM&months=12 @param {Ctx} ctx */
export async function trend({ url, config }) {
  const t = cleanTrend(url.searchParams);
  return json({ months: trendRows(await monthlyTotals(config.db, t.from, t.to), t.end, t.months) });
}
