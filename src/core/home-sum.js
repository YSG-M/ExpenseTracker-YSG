// 首页「自选支出」: one saved sum of chosen expense categories, or of a budget's categories (follows the
// budget when it changes). Stored as JSON in the settings key home_sum. Pure.
import * as v from './validate.js';
import { coveredCategories } from './budget.js';

export const HOME_SUM_KEY = 'home_sum';

/** @typedef {{ name: string, budget_id: number | null, category_ids: number[] }} HomeSum */

/**
 * Validates the setting; { clear: true } removes it (returns null).
 * @param {Record<string, unknown>} input
 * @param {{ expenseCategoryIds: Set<number>, budgetIds: Set<number> }} known
 * @returns {HomeSum | null}
 */
export function cleanHomeSum(input, { expenseCategoryIds, budgetIds }) {
  if (input.clear === true) return null;
  const name = v.text(input.name, '名称', { required: true, max: 12 });
  if (input.budget_id !== undefined && input.budget_id !== null) {
    const budgetId = v.id(input.budget_id, '预算');
    if (!budgetIds.has(budgetId)) throw new v.ValidationError('预算不存在');
    return { name, budget_id: budgetId, category_ids: [] };
  }
  const ids = v.idList(input.category_ids, '分类');
  if (!ids.length) throw new v.ValidationError('至少选一个分类');
  if (ids.some((id) => !expenseCategoryIds.has(id))) throw new v.ValidationError('分类不对');
  return { name, budget_id: null, category_ids: ids };
}

/** The stored setting, or null when unset or unreadable. @param {string | undefined} text @returns {HomeSum | null} */
export function parseHomeSum(text) {
  if (!text) return null;
  try {
    const x = JSON.parse(text);
    return x && typeof x.name === 'string' ? x : null;
  } catch {
    return null; // a damaged value just hides the line; saving again repairs it
  }
}

/**
 * Sum of the month's expense over the covered categories (children of a chosen parent included).
 * A budget that no longer exists gives null.
 * @param {HomeSum} sum @param {{ id: number, category_ids: number[] }[]} budgets
 * @param {import('./budget.js').CategoryRef[]} categories @param {{ category_id: number, cents: number }[]} spent
 */
export function homeSumCents(sum, budgets, categories, spent) {
  const ids =
    sum.budget_id === null ? sum.category_ids : budgets.find((b) => b.id === sum.budget_id)?.category_ids;
  if (!ids) return null;
  const covered = coveredCategories(ids, categories);
  return spent.filter((s) => covered.has(s.category_id)).reduce((t, s) => t + s.cents, 0);
}
