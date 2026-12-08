// Participant queries beyond the shared catalog helpers.
import { withBool } from './catalog.js';

/** @typedef {import('../config.js').D1Database} D1Database */

/** Active first, then by sort: the first active one is pre-selected for new entries. @param {D1Database} db */
export async function listParticipants(db) {
  const { results } = await db.prepare('SELECT * FROM participants ORDER BY archived, sort, id').all();
  return results.map(withBool);
}

/** @param {D1Database} db @param {string} name */
export async function findParticipantByName(db, name) {
  return db.prepare('SELECT id FROM participants WHERE name = ?').bind(name).first();
}

/** Participant ids that exist (any state). @param {D1Database} db */
export async function allParticipantIds(db) {
  const { results } = await db.prepare('SELECT id FROM participants').all();
  return new Set(results.map((r) => /** @type {number} */ (r.id)));
}

/** @param {D1Database} db */
export async function nextParticipantSort(db) {
  const row = await db.prepare('SELECT COALESCE(MAX(sort), 0) + 1 AS s FROM participants').first();
  return Number(row?.s ?? 1);
}
