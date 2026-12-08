// Budget endpoints: definitions (list, create, edit, archive, one-month amount), monthly progress, breakdown.
import { json, readJson, found } from '../http.js';
import * as v from '../core/validate.js';
import { cleanBudget, monthProgress, coveredCategories } from '../core/budget.js';
import { cleanDays, rollUp } from '../core/report.js';
import { isMonth, monthRange } from '../../public/shared/period.js';
import { listCategories } from '../db/categories.js';
import * as repo from '../db/budgets.js';

/** @typedef {import('../http.js').Ctx} Ctx */

/** @param {unknown} value */
function month(value) {
  if (!isMonth(value)) throw new v.ValidationError('月份不对');
  return /** @type {string} */ (value);
}

/** @param {Ctx} ctx */
export async function list({ config }) {
  return json({ budgets: await repo.listBudgets(config.db) });
}

/** @param {Ctx} ctx */
export async function create({ request, config }) {
  const input = cleanBudget(await readJson(request), await listCategories(config.db));
  const id = await repo.insertBudget(config.db, input);
  return json({ budget: await repo.getBudget(config.db, id) }, 201);
}

/** @param {Ctx} ctx */
export async function update({ request, config, params }) {
  const before = found(await repo.getBudget(config.db, params.id), '预算');
  const input = cleanBudget(await readJson(request), await listCategories(config.db));
  await repo.updateBudget(config.db, before.id, input);
  return json({ budget: await repo.getBudget(config.db, before.id) });
}

/** Body { archived: boolean }. @param {Ctx} ctx */
export async function archive({ request, config, params }) {
  const budget = found(await repo.getBudget(config.db, params.id), '预算');
  await repo.setBudgetArchived(config.db, budget.id, v.bool((await readJson(request)).archived, '归档'));
  return json({ ok: true });
}

/** Body { month: 'YYYY-MM', amount: '500' | null } — null goes back to the normal amount. @param {Ctx} ctx */
export async function setMonth({ request, config, params }) {
  const budget = found(await repo.getBudget(config.db, params.id), '预算');
  const input = await readJson(request);
  const cents = input.amount === null || input.amount === '' ? null : v.amount(input.amount, '本月金额');
  await repo.setMonthAmount(config.db, budget.id, month(input.month), cents);
  return json({ ok: true });
}

/** GET ?month=YYYY-MM&today=YYYY-MM-DD (the user's local date, for "per day"). @param {Ctx} ctx */
export async function progress({ url, config }) {
  const m = month(url.searchParams.get('month'));
  const today = v.date(url.searchParams.get('today'), '今天');
  const { from, to } = monthRange(m);
  const [budgets, categories, spent, overrides] = await Promise.all([
    repo.listBudgets(config.db),
    listCategories(config.db),
    repo.expenseByCategory(config.db, from, to),
    repo.monthAmounts(config.db, m),
  ]);
  return json({
    month: m,
    budgets: monthProgress(budgets, spent, overrides, categories, { month: m, today }),
  });
}

/**
 * GET /api/budgets/:id/breakdown?month=YYYY-MM&days=all|weekday|weekend → the budget's expense per category
 * (top level, children for drill-down) in that month.
 * @param {Ctx} ctx
 */
export async function breakdown({ url, config, params }) {
  const budget = found(await repo.getBudget(config.db, params.id), '预算');
  const m = month(url.searchParams.get('month'));
  const days = cleanDays(url.searchParams.get('days'));
  const { from, to } = monthRange(m);
  const [categories, spent] = await Promise.all([
    listCategories(config.db),
    repo.expenseByCategory(config.db, from, to, days),
  ]);
  const covered = coveredCategories(budget.category_ids, categories);
  const rows = spent.filter((s) => covered.has(s.category_id));
  return json({
    month: m,
    days,
    total_cents: rows.reduce((t, r) => t + r.cents, 0),
    categories: rollUp(rows, categories),
  });
}
