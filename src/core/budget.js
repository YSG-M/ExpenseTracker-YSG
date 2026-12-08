// Budget rules (D05): a budget covers chosen expense categories (a parent includes its children)
// and has a monthly amount in the base currency, which one month may override. Pure.
import * as v from './validate.js';
import { daysInMonth } from '../../public/shared/period.js';

export const WARN_AT = 0.8;
const MAX_CATEGORIES = 100;

/**
 * @typedef {{ id: number, name: string, amount_cents: number, category_ids: number[], archived: boolean }} Budget
 * @typedef {{ id: number, kind: string, parent_id: number | null }} CategoryRef
 */

/**
 * @param {Record<string, unknown>} input
 * @param {CategoryRef[]} categories all categories, to check the chosen ones
 */
export function cleanBudget(input, categories) {
  const ids = v.idList(input.category_ids, '分类', MAX_CATEGORIES);
  if (!ids.length) throw new v.ValidationError('至少选一个分类');
  const expense = new Set(categories.filter((c) => c.kind === 'expense').map((c) => c.id));
  if (!ids.every((id) => expense.has(id))) throw new v.ValidationError('只能选支出分类');
  return {
    name: v.text(input.name, '名称', { required: true, max: 20 }),
    amount_cents: v.amount(input.amount, '预算金额'),
    category_ids: ids,
  };
}

/** The chosen ids plus the children of chosen parents. @param {number[]} ids @param {CategoryRef[]} categories */
export function coveredCategories(ids, categories) {
  const chosen = new Set(ids);
  for (const c of categories) if (c.parent_id !== null && chosen.has(c.parent_id)) chosen.add(c.id);
  return chosen;
}

/**
 * Progress of one budget in a month.
 * @param {{ amount_cents: number, spent_cents: number, month: string, today: string }} p
 *   today is the user's local date; "per day" is only given for the current month.
 */
export function budgetProgress({ amount_cents, spent_cents, month, today }) {
  const remaining = amount_cents - spent_cents;
  const ratio = spent_cents / amount_cents;
  const status = ratio >= 1 ? 'over' : ratio >= WARN_AT ? 'warn' : 'ok';
  /** @type {number | null} */
  let daysLeft = null;
  if (today.slice(0, 7) === month) {
    const [y, m] = month.split('-').map(Number);
    daysLeft = daysInMonth(y, m) - Number(today.slice(8)) + 1; // today counts
  }
  return {
    amount_cents,
    spent_cents,
    remaining_cents: remaining,
    percent: Math.round(ratio * 1000) / 10,
    status,
    days_left: daysLeft,
    per_day_cents: daysLeft && remaining > 0 ? Math.floor(remaining / daysLeft) : daysLeft ? 0 : null,
  };
}

/**
 * Progress for every active budget in a month.
 * @param {Budget[]} budgets
 * @param {{ category_id: number, cents: number }[]} spent  expense base cents per category in the month
 * @param {Map<number, number>} overrides  budget id → amount for this month
 * @param {CategoryRef[]} categories
 * @param {{ month: string, today: string }} when
 */
export function monthProgress(budgets, spent, overrides, categories, when) {
  return budgets
    .filter((b) => !b.archived)
    .map((b) => {
      const covered = coveredCategories(b.category_ids, categories);
      const spentCents = spent.filter((s) => covered.has(s.category_id)).reduce((sum, s) => sum + s.cents, 0);
      const amount = overrides.get(b.id) ?? b.amount_cents;
      return {
        id: b.id,
        name: b.name,
        overridden: overrides.has(b.id),
        ...budgetProgress({ amount_cents: amount, spent_cents: spentCents, ...when }),
      };
    });
}
