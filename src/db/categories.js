// Category queries beyond the shared catalog helpers.
import { withBool } from './catalog.js';

/** @typedef {import('../config.js').D1Database} D1Database */
/** @typedef {import('../core/categories.js').Category} Category */

/** All categories, archived included, in display order. @param {D1Database} db @returns {Promise<Category[]>} */
export async function listCategories(db) {
  const { results } = await db.prepare('SELECT * FROM categories ORDER BY kind, sort, id').all();
  return /** @type {Category[]} */ (results.map(withBool));
}

/** @param {D1Database} db @param {number} id @param {{ activeOnly?: boolean }} [opts] */
export async function countChildren(db, id, { activeOnly = false } = {}) {
  const sql = `SELECT COUNT(*) AS n FROM categories WHERE parent_id = ?${activeOnly ? ' AND archived = 0' : ''}`;
  const row = await db.prepare(sql).bind(id).first();
  return Number(row?.n ?? 0);
}

/** Next sort value at the end of a kind/parent group. @param {D1Database} db @param {string} kind @param {number | null} parentId */
export async function nextCategorySort(db, kind, parentId) {
  const row = await db
    .prepare('SELECT COALESCE(MAX(sort), 0) + 1 AS s FROM categories WHERE kind = ? AND parent_id IS ?')
    .bind(kind, parentId)
    .first();
  return Number(row?.s ?? 1);
}

/**
 * Moves every entry and budget link of `fromId` to `toId`, then archives `fromId`. One batch, so all or nothing.
 * @param {D1Database} db @param {number} fromId @param {number} toId
 */
export async function mergeCategory(db, fromId, toId) {
  await db.batch([
    db.prepare('UPDATE transactions SET category_id = ? WHERE category_id = ?').bind(toId, fromId),
    db
      .prepare(
        'INSERT OR IGNORE INTO budget_categories (budget_id, category_id) SELECT budget_id, ? FROM budget_categories WHERE category_id = ?',
      )
      .bind(toId, fromId),
    db.prepare('DELETE FROM budget_categories WHERE category_id = ?').bind(fromId),
    db.prepare('UPDATE categories SET archived = 1 WHERE id = ?').bind(fromId),
  ]);
}
