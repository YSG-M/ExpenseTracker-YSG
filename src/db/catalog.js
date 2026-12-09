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
  const binds = Object.values(values);
  if (table !== 'tags' && 'name' in values) {
    // A renamed built-in row stops following the language (SET sees the old name).
    sets.push('preset_key = CASE WHEN name = ? THEN preset_key ELSE NULL END');
    binds.push(values.name);
  }
  const row = await db
    .prepare(`UPDATE ${checked(table)} SET ${sets.join(', ')} WHERE id = ? RETURNING *`)
    .bind(...binds, id)
    .first();
  return row ? withBool(row) : null;
}

// What makes a row "used": anything that points at it. Fixed SQL; `t` is the row's table.
const USES = {
  accounts: ['SELECT 1 FROM transactions x WHERE x.account_id = t.id OR x.to_account_id = t.id'],
  categories: [
    'SELECT 1 FROM transactions x WHERE x.category_id = t.id',
    'SELECT 1 FROM categories x WHERE x.parent_id = t.id',
    'SELECT 1 FROM budget_categories x WHERE x.category_id = t.id',
  ],
  tags: ['SELECT 1 FROM transaction_tags x WHERE x.tag_id = t.id'],
  participants: ['SELECT 1 FROM transaction_participants x WHERE x.participant_id = t.id'],
};

/** Ids of the rows that something points at. @param {D1Database} db @param {Table} table @returns {Promise<Set<number>>} */
async function usedIds(db, table) {
  const where = USES[checked(table)].map((q) => `EXISTS (${q})`).join(' OR ');
  const { results } = await db.prepare(`SELECT t.id FROM ${table} t WHERE ${where}`).all();
  return new Set(results.map((r) => Number(r.id)));
}

/** Marks each row with used: boolean. @template {Record<string, any>} T @param {T[]} rows @param {Set<number>} used */
function markUsed(rows, used) {
  return rows.map((r) => ({ ...r, used: used.has(r.id) }));
}

/** Deletes a row; callers check usedIds first. @param {D1Database} db @param {Table} table @param {number} id */
async function deleteRow(db, table, id) {
  await db
    .prepare(`DELETE FROM ${checked(table)} WHERE id = ?`)
    .bind(id)
    .run();
}

/** Rows of a list with used: boolean; extraIds are uses outside the tables (settings). @template {Record<string, any>} T @param {D1Database} db @param {Table} table @param {T[]} rows @param {Iterable<number>} [extraIds] */
export async function withUse(db, table, rows, extraIds = []) {
  const used = await usedIds(db, table);
  for (const id of extraIds) used.add(id);
  return markUsed(rows, used);
}

/**
 * Deletes the row only when nothing uses it.
 * @param {D1Database} db @param {Table} table @param {number} id @param {Iterable<number>} [extraIds]
 * @returns {Promise<'missing' | 'used' | 'deleted'>}
 */
export async function deleteIfUnused(db, table, id, extraIds = []) {
  if (!(await getRow(db, table, id))) return 'missing';
  if ((await usedIds(db, table)).has(id) || [...extraIds].includes(id)) return 'used';
  await deleteRow(db, table, id);
  return 'deleted';
}
