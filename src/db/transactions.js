// Transaction queries. (Entries are built in S2; S1 only needs the count.)

/** @typedef {import('../config.js').D1Database} D1Database */

/** Any entry at all, deleted ones included. @param {D1Database} db */
export async function hasAnyTransaction(db) {
  return (await db.prepare('SELECT 1 AS x FROM transactions LIMIT 1').first()) !== null;
}
