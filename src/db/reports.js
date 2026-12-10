// Report queries. All sums are in the base currency (base_cents), live entries only, transfers excluded.

import { LINK_COLS, withLinks } from './transactions.js';

/** @typedef {import('../config.js').D1Database} D1Database */

const LIVE = 'deleted_at IS NULL AND occurred_on BETWEEN ? AND ?';
const TOP_LIMIT = 5;

/**
 * Expense (or transfers) per tag or participant: an entry counts fully under each of its links.
 * @param {D1Database} db @param {'transaction_tags' | 'transaction_participants'} table @param {'tag_id' | 'participant_id'} col @param {'expense' | 'transfer'} [kind]
 */
function linkTotals(db, table, col, kind = 'expense') {
  return db.prepare(
    `SELECT x.${col} AS id, SUM(t.base_cents) AS cents, COUNT(*) AS n
     FROM transactions t JOIN ${table} x ON x.transaction_id = t.id
     WHERE t.deleted_at IS NULL AND t.occurred_on BETWEEN ? AND ? AND t.kind = '${kind === 'transfer' ? 'transfer' : 'expense'}'
     GROUP BY x.${col} ORDER BY cents DESC`,
  );
}

const linkRow =
  (/** @type {'tag_id' | 'participant_id'} */ key) => (/** @type {Record<string, any>} */ r) => ({
    [key]: Number(r.id),
    cents: Number(r.cents),
    count: Number(r.n),
  });

// Rows that count in income / expense / CPF totals: automatic CPF transfers are reported as 'cpf'.
const MONEY_ROWS = "(kind IN ('income', 'expense') OR linked_id IS NOT NULL)";
const KIND_OR_CPF = "CASE WHEN linked_id IS NOT NULL THEN 'cpf' ELSE kind END";

/**
 * Everything the report page needs for one period, in one batch.
 * The CPF total is the automatic transfers of salaries (linked rows, D09).
 * @param {D1Database} db @param {string} from @param {string} to
 */
export async function periodReport(db, from, to) {
  const [totals, byCategory, byTag, byAccount, top, byPerson, toPerson] = await db.batch([
    db
      .prepare(
        `SELECT ${KIND_OR_CPF} AS kind, SUM(base_cents) AS cents
         FROM transactions WHERE ${LIVE} AND ${MONEY_ROWS} GROUP BY 1`,
      )
      .bind(from, to),
    db
      .prepare(
        `SELECT category_id, SUM(base_cents) AS cents FROM transactions WHERE ${LIVE} AND kind = 'expense' GROUP BY category_id`,
      )
      .bind(from, to),
    linkTotals(db, 'transaction_tags', 'tag_id').bind(from, to),
    db
      .prepare(
        `SELECT account_id, SUM(base_cents) AS cents FROM transactions WHERE ${LIVE} AND kind = 'expense' GROUP BY account_id ORDER BY cents DESC`,
      )
      .bind(from, to),
    db
      .prepare(
        `SELECT t.*, ${LINK_COLS} FROM transactions t WHERE ${LIVE} AND kind = 'expense' ORDER BY base_cents DESC, id LIMIT ?`,
      )
      .bind(from, to, TOP_LIMIT),
    linkTotals(db, 'transaction_participants', 'participant_id').bind(from, to),
    linkTotals(db, 'transaction_participants', 'participant_id', 'transfer').bind(from, to),
  ]);
  const sum = (/** @type {string} */ kind) => totals.results.find((r) => r.kind === kind);
  return {
    totals: {
      income: Number(sum('income')?.cents ?? 0),
      expense: Number(sum('expense')?.cents ?? 0),
      cpf: Number(sum('cpf')?.cents ?? 0),
    },
    byCategory: byCategory.results.map((r) => ({
      category_id: Number(r.category_id),
      cents: Number(r.cents),
    })),
    byTag: byTag.results.map(linkRow('tag_id')),
    byAccount: byAccount.results.map((r) => ({ account_id: Number(r.account_id), cents: Number(r.cents) })),
    top: top.results.map(withLinks),
    byParticipant: byPerson.results.map(linkRow('participant_id')),
    transfersTo: toPerson.results.map(linkRow('participant_id')),
  };
}

/** Income and expense per month. @param {D1Database} db @param {string} from @param {string} to */
export async function monthlyTotals(db, from, to) {
  const { results } = await db
    .prepare(
      `SELECT substr(occurred_on, 1, 7) AS month, ${KIND_OR_CPF} AS kind, SUM(base_cents) AS cents
       FROM transactions WHERE ${LIVE} AND ${MONEY_ROWS} GROUP BY 1, 2`,
    )
    .bind(from, to)
    .all();
  return results.map((r) => ({ month: String(r.month), kind: String(r.kind), cents: Number(r.cents) }));
}
