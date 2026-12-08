// Shared SQL helpers for the sortable, archivable lists (accounts, categories, tags, participants).
// Table names come only from the constants below, never from input.

/** @typedef {import('../config.js').D1Database} D1Database */

const TABLES = /** @type {const} */ (['accounts', 'categories', 'tags', 'participants']);
/** @typedef {typeof TABLES[number]} Table */

/** @param {Table} table */
function checked(table) {
  if (!TABLES.includes(table)) throw new Error(`unknown table ${table}`);
  return table;
}

/**
 * Turns the 0/1 archived column into a boolean.
 * @param {Record<string, any>} row @returns {Record<string, any>}
 */
export function withBool(row) {
  return { ...row, archived: Boolean(row.archived) };
}

/** @param {D1Database} db @param {Table} table @param {number} id */
export async function getRow(db, table, id) {
  const row = await db
    .prepare(`SELECT * FROM ${checked(table)} WHERE id = ?`)
    .bind(id)
    .first();
  return row ? withBool(row) : null;
}

/** @param {D1Database} db @param {Table} table @param {number} id @param {boolean} archived */
export async function setArchived(db, table, id, archived) {
  await db
    .prepare(`UPDATE ${checked(table)} SET archived = ? WHERE id = ?`)
    .bind(archived ? 1 : 0, id)
    .run();
}

/** Sets sort = position for the given ids, in one batch. @param {D1Database} db @param {'accounts' | 'categories' | 'participants'} table @param {number[]} ids */
export async function reorder(db, table, ids) {
  const sql = `UPDATE ${checked(table)} SET sort = ? WHERE id = ?`;
  await db.batch(ids.map((id, i) => db.prepare(sql).bind(i + 1, id)));
}

/** Inserts a row from a plain object whose keys are trusted column names. */
export async function insertRow(
  /** @type {D1Database} */ db,
  /** @type {Table} */ table,
  /** @type {Record<string, unknown>} */ values,
) {
  const cols = Object.keys(values);
  const sql = `INSERT INTO ${checked(table)} (${cols.join(', ')}, created_at) VALUES (${cols.map(() => '?').join(', ')}, ?) RETURNING *`;
  const row = await db
    .prepare(sql)
    .bind(...Object.values(values), Date.now())
    .first();
  return withBool(/** @type {Record<string, any>} */ (row));
}

/** Updates a row from a plain object whose keys are trusted column names. */
export async function updateRow(
  /** @type {D1Database} */ db,
  /** @type {Table} */ table,
  /** @type {number} */ id,
  /** @type {Record<string, unknown>} */ values,
) {
  const sets = Object.keys(values).map((c) => `${c} = ?`);
  const row = await db
    .prepare(`UPDATE ${checked(table)} SET ${sets.join(', ')} WHERE id = ? RETURNING *`)
    .bind(...Object.values(values), id)
    .first();
  return row ? withBool(row) : null;
}
