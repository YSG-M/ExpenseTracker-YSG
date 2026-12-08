// 首页「自选支出」: read the saved sum for a month, save or clear its definition.
import { json, readJson } from '../http.js';
import * as v from '../core/validate.js';
import { HOME_SUM_KEY, cleanHomeSum, parseHomeSum, homeSumCents } from '../core/home-sum.js';
import { readSettings, writeSettings } from '../db/settings.js';
import { listBudgets, expenseByCategory } from '../db/budgets.js';
import { listCategories } from '../db/categories.js';
import { isMonth, monthRange } from '../../public/shared/period.js';

/** @typedef {import('../http.js').Ctx} Ctx */

/** GET ?month=YYYY-MM → { home_sum, cents } (cents null when not set or its budget is gone). @param {Ctx} ctx */
export async function get({ url, config }) {
  const month = url.searchParams.get('month');
  if (!isMonth(month)) throw new v.ValidationError('月份不对');
  const sum = parseHomeSum((await readSettings(config.db))[HOME_SUM_KEY]);
  if (!sum) return json({ home_sum: null, cents: null });
  const { from, to } = monthRange(/** @type {string} */ (month));
  const [budgets, categories, spent] = await Promise.all([
    listBudgets(config.db),
    listCategories(config.db),
    expenseByCategory(config.db, from, to),
  ]);
  return json({ home_sum: sum, cents: homeSumCents(sum, budgets, categories, spent) });
}

/** PUT { name, budget_id } | { name, category_ids } | { clear: true }. @param {Ctx} ctx */
export async function put({ request, config }) {
  const input = await readJson(request);
  const [budgets, categories] = await Promise.all([listBudgets(config.db), listCategories(config.db)]);
  const sum = cleanHomeSum(input, {
    expenseCategoryIds: new Set(categories.filter((c) => c.kind === 'expense').map((c) => c.id)),
    budgetIds: new Set(budgets.map((b) => b.id)),
  });
  await writeSettings(config.db, { [HOME_SUM_KEY]: sum ? JSON.stringify(sum) : '' });
  return json({ home_sum: sum });
}
