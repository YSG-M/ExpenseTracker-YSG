// Dump and replace every table. Table and column names come only from core/backup.js TABLES.
import { TABLES } from '../core/backup.js';

/** @typedef {import('../config.js').D1Database} D1Database */

/** @param {D1Database} db */
export async function dumpAll(db) {
  const names = Object.keys(TABLES);
  const results = await db.batch(
    names.map((t) =>
      db.prepare(
        `SELECT ${Object.keys(TABLES[/** @type {keyof typeof TABLES} */ (t)]).join(', ')} FROM ${t}`,
      ),
    ),
  );
  return Object.fromEntries(names.map((t, i) => [t, results[i].results]));
}

/**
 * Replaces all data in one batch: all or nothing.
 * @param {D1Database} db @param {Record<string, Record<string, unknown>[]>} tables validated, in insert order
 */
export async function replaceAll(db, tables) {
  const names = Object.keys(TABLES);
  const deletes = [...names].reverse().map((t) => db.prepare(`DELETE FROM ${t}`));
  const inserts = names.flatMap((t) => {
    const cols = Object.keys(TABLES[/** @type {keyof typeof TABLES} */ (t)]);
    const sql = `INSERT INTO ${t} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
    return tables[t].map((row) => db.prepare(sql).bind(...cols.map((c) => row[c])));
  });
  await db.batch([...deletes, ...inserts]);
}
