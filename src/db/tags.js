// Tag queries beyond the shared catalog helpers.
import { withBool } from './catalog.js';

/** @typedef {import('../config.js').D1Database} D1Database */

/** @param {D1Database} db */
export async function listTags(db) {
  const { results } = await db.prepare('SELECT * FROM tags ORDER BY archived, name').all();
  return results.map(withBool);
}

/** @param {D1Database} db @param {string} name */
export async function findTagByName(db, name) {
  return db.prepare('SELECT id FROM tags WHERE name = ?').bind(name).first();
}

/** Tag ids that exist (any state). @param {D1Database} db */
export async function allTagIds(db) {
  const { results } = await db.prepare('SELECT id FROM tags').all();
  return new Set(results.map((r) => /** @type {number} */ (r.id)));
}
