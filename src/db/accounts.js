// Account queries beyond the shared catalog helpers.
import { withBool } from './catalog.js';

/** @typedef {import('../config.js').D1Database} D1Database */
/** @typedef {import('../core/accounts.js').Account} Account */

/** @param {D1Database} db @returns {Promise<Account[]>} */
export async function listAccounts(db) {
  const { results } = await db.prepare('SELECT * FROM accounts ORDER BY sort, id').all();
  return /** @type {Account[]} */ (results.map(withBool));
}

/** Entries that use the account on either side, deleted ones included (they can be restored). */
export async function countAccountEntries(/** @type {D1Database} */ db, /** @type {number} */ id) {
  const row = await db
    .prepare('SELECT COUNT(*) AS n FROM transactions WHERE account_id = ? OR to_account_id = ?')
    .bind(id, id)
    .first();
  return Number(row?.n ?? 0);
}

/** @param {D1Database} db */
export async function nextAccountSort(db) {
  const row = await db.prepare('SELECT COALESCE(MAX(sort), 0) + 1 AS s FROM accounts').first();
  return Number(row?.s ?? 1);
}
