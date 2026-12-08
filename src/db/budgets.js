// Budgets, their categories and per-month amounts.
import { withBool } from './catalog.js';

/** @typedef {import('../config.js').D1Database} D1Database */
/** @typedef {import('../core/budget.js').Budget} Budget */

/** All budgets with their chosen category ids. @param {D1Database} db @returns {Promise<Budget[]>} */
export async function listBudgets(db) {
  const [budgets, links] = await db.batch([
    db.prepare('SELECT * FROM budgets ORDER BY archived, sort, id'),
    db.prepare('SELECT budget_id, category_id FROM budget_categories'),
  ]);
  return /** @type {Budget[]} */ (
    budgets.results.map((b) => ({
      ...withBool(b),
      category_ids: links.results.filter((l) => l.budget_id === b.id).map((l) => l.category_id),
    }))
  );
}

/** @param {D1Database} db @param {number} id */
export async function getBudget(db, id) {
  return (await listBudgets(db)).find((b) => b.id === id) ?? null;
}

/** Inserts a budget and its categories in one batch (single writer, so MAX(id) is the new row). */
export async function insertBudget(
  /** @type {D1Database} */ db,
  /** @type {{ name: string, amount_cents: number, category_ids: number[] }} */ b,
) {
  const link = 'INSERT INTO budget_categories (budget_id, category_id) SELECT MAX(id), ? FROM budgets';
  await db.batch([
    db
      .prepare(
        'INSERT INTO budgets (name, amount_cents, sort, created_at) VALUES (?, ?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM budgets), ?)',
      )
      .bind(b.name, b.amount_cents, Date.now()),
    ...b.category_ids.map((c) => db.prepare(link).bind(c)),
  ]);
  const row = await db.prepare('SELECT MAX(id) AS id FROM budgets').first();
  return Number(row?.id);
}

/** Updates name, amount and categories in one batch. */
export async function updateBudget(
  /** @type {D1Database} */ db,
  /** @type {number} */ id,
  /** @type {{ name: string, amount_cents: number, category_ids: number[] }} */ b,
) {
  await db.batch([
    db.prepare('UPDATE budgets SET name = ?, amount_cents = ? WHERE id = ?').bind(b.name, b.amount_cents, id),
    db.prepare('DELETE FROM budget_categories WHERE budget_id = ?').bind(id),
    ...b.category_ids.map((c) =>
      db.prepare('INSERT INTO budget_categories (budget_id, category_id) VALUES (?, ?)').bind(id, c),
    ),
  ]);
}

/** @param {D1Database} db @param {number} id @param {boolean} archived */
export async function setBudgetArchived(db, id, archived) {
  await db
    .prepare('UPDATE budgets SET archived = ? WHERE id = ?')
    .bind(archived ? 1 : 0, id)
    .run();
}

/** Sets (or with null, clears) the amount of one month. */
export async function setMonthAmount(
  /** @type {D1Database} */ db,
  /** @type {number} */ id,
  /** @type {string} */ month,
  /** @type {number | null} */ cents,
) {
  const statement =
    cents === null
      ? db.prepare('DELETE FROM budget_months WHERE budget_id = ? AND month = ?').bind(id, month)
      : db
          .prepare(
            `INSERT INTO budget_months (budget_id, month, amount_cents) VALUES (?, ?, ?)
             ON CONFLICT (budget_id, month) DO UPDATE SET amount_cents = excluded.amount_cents`,
          )
          .bind(id, month, cents);
  await statement.run();
}

/** budget id → amount for that month. @param {D1Database} db @param {string} month */
export async function monthAmounts(db, month) {
  const { results } = await db
    .prepare('SELECT budget_id, amount_cents FROM budget_months WHERE month = ?')
    .bind(month)
    .all();
  return new Map(results.map((r) => [Number(r.budget_id), Number(r.amount_cents)]));
}

/** Fixed SQL per day filter (%w: 0 = Sunday, 6 = Saturday). */
const DAYS_SQL = {
  all: '',
  weekday: "AND strftime('%w', occurred_on) NOT IN ('0', '6')",
  weekend: "AND strftime('%w', occurred_on) IN ('0', '6')",
};

/** Expense base cents per category between two dates (live entries only), optionally weekdays / weekends only. */
export async function expenseByCategory(
  /** @type {D1Database} */ db,
  /** @type {string} */ from,
  /** @type {string} */ to,
  /** @type {'all' | 'weekday' | 'weekend'} */ days = 'all',
) {
  const { results } = await db
    .prepare(
      `SELECT category_id, SUM(base_cents) AS cents FROM transactions
       WHERE deleted_at IS NULL AND kind = 'expense' AND occurred_on BETWEEN ? AND ? ${DAYS_SQL[days]}
       GROUP BY category_id`,
    )
    .bind(from, to)
    .all();
  return results.map((r) => ({ category_id: Number(r.category_id), cents: Number(r.cents) }));
}
