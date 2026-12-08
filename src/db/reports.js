// Report queries. All sums are in the base currency (base_cents), live entries only, transfers excluded.

import { TAGS_COL, withTags } from './transactions.js';

/** @typedef {import('../config.js').D1Database} D1Database */

const LIVE = 'deleted_at IS NULL AND occurred_on BETWEEN ? AND ?';
const TOP_LIMIT = 5;

/**
 * Everything the report page needs for one period, in one batch.
 * @param {D1Database} db @param {string} from @param {string} to @param {number} cpfCategoryId
 */
export async function periodReport(db, from, to, cpfCategoryId) {
  const [totals, byCategory, byTag, byAccount, top] = await db.batch([
    db
      .prepare(
        `SELECT kind, SUM(base_cents) AS cents, SUM(CASE WHEN category_id = ? THEN base_cents ELSE 0 END) AS cpf
         FROM transactions WHERE ${LIVE} AND kind IN ('income', 'expense') GROUP BY kind`,
      )
      .bind(cpfCategoryId, from, to),
    db
      .prepare(
        `SELECT category_id, SUM(base_cents) AS cents FROM transactions WHERE ${LIVE} AND kind = 'expense' GROUP BY category_id`,
      )
      .bind(from, to),
    db
      .prepare(
        `SELECT x.tag_id, SUM(t.base_cents) AS cents, COUNT(*) AS n
         FROM transactions t JOIN transaction_tags x ON x.transaction_id = t.id
         WHERE t.deleted_at IS NULL AND t.occurred_on BETWEEN ? AND ? AND t.kind = 'expense'
         GROUP BY x.tag_id ORDER BY cents DESC`,
      )
      .bind(from, to),
    db
      .prepare(
        `SELECT account_id, SUM(base_cents) AS cents FROM transactions WHERE ${LIVE} AND kind = 'expense' GROUP BY account_id ORDER BY cents DESC`,
      )
      .bind(from, to),
    db
      .prepare(
        `SELECT t.*, ${TAGS_COL} FROM transactions t WHERE ${LIVE} AND kind = 'expense' ORDER BY base_cents DESC, id LIMIT ?`,
      )
      .bind(from, to, TOP_LIMIT),
  ]);
  const sum = (/** @type {string} */ kind) => totals.results.find((r) => r.kind === kind);
  return {
    totals: {
      income: Number(sum('income')?.cents ?? 0),
      expense: Number(sum('expense')?.cents ?? 0),
      cpf: Number(sum('expense')?.cpf ?? 0),
    },
    byCategory: byCategory.results.map((r) => ({
      category_id: Number(r.category_id),
      cents: Number(r.cents),
    })),
    byTag: byTag.results.map((r) => ({
      tag_id: Number(r.tag_id),
      cents: Number(r.cents),
      count: Number(r.n),
    })),
    byAccount: byAccount.results.map((r) => ({ account_id: Number(r.account_id), cents: Number(r.cents) })),
    top: top.results.map(withTags),
  };
}

/** Income and expense per month. @param {D1Database} db @param {string} from @param {string} to */
export async function monthlyTotals(db, from, to) {
  const { results } = await db
    .prepare(
      `SELECT substr(occurred_on, 1, 7) AS month, kind, SUM(base_cents) AS cents
       FROM transactions WHERE ${LIVE} AND kind IN ('income', 'expense') GROUP BY month, kind`,
    )
    .bind(from, to)
    .all();
  return results.map((r) => ({ month: String(r.month), kind: String(r.kind), cents: Number(r.cents) }));
}
