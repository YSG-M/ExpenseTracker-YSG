// Failed-login records used for rate limiting.

/** @typedef {import('../config.js').D1Database} D1Database */

/** @param {D1Database} db @param {string} ip @param {number} sinceMs */
export async function countFailures(db, ip, sinceMs) {
  const row = await db
    .prepare('SELECT COUNT(*) AS n FROM login_fail WHERE ip = ? AND ts > ?')
    .bind(ip, sinceMs)
    .first();
  return Number(row?.n ?? 0);
}

/** @param {D1Database} db @param {string} ip @param {number} nowMs */
export async function recordFailure(db, ip, nowMs) {
  await db.prepare('INSERT INTO login_fail (ip, ts) VALUES (?, ?)').bind(ip, nowMs).run();
}

/** @param {D1Database} db @param {number} beforeMs */
export async function pruneFailures(db, beforeMs) {
  await db.prepare('DELETE FROM login_fail WHERE ts < ?').bind(beforeMs).run();
}
