// The settings key/value table.

/** @typedef {import('../config.js').D1Database} D1Database */

/** @param {D1Database} db @returns {Promise<Record<string, string>>} */
export async function readSettings(db) {
  const { results } = await db.prepare('SELECT key, value FROM settings').all();
  return Object.fromEntries(results.map((r) => [r.key, r.value]));
}

/** Upserts several keys in one batch. Keys come from core/settings.js, not from input. */
export async function writeSettings(
  /** @type {D1Database} */ db,
  /** @type {Record<string, string>} */ values,
) {
  const sql =
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value';
  const entries = Object.entries(values);
  if (entries.length) await db.batch(entries.map(([k, val]) => db.prepare(sql).bind(k, val)));
}
