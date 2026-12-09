// Transaction (entry) persistence. Writes of an entry, its tags, participants and CPF twin go in one batch.

/** @typedef {import('../config.js').D1Database} D1Database */
/** @typedef {import('../config.js').D1Statement} D1Statement */
/** @typedef {import('../core/entries.js').EntryFilter} EntryFilter */
/** @typedef {{ tag_ids: number[], participant_ids: number[] }} Links */

const COLUMNS = [
  'kind',
  'account_id',
  'amount_cents',
  'currency',
  'fx_rate',
  'base_cents',
  'account_cents',
  'occurred_on',
  'category_id',
  'to_account_id',
  'to_amount_cents',
  'note',
  'linked_id',
];

/** @param {Record<string, any>} row */
const values = (row) => COLUMNS.map((c) => row[c] ?? (c === 'note' ? '' : null));

/** Any entry at all, deleted ones included. @param {D1Database} db */
export async function hasAnyTransaction(db) {
  return (await db.prepare('SELECT 1 AS x FROM transactions LIMIT 1').first()) !== null;
}

/**
 * An entry with its tag and participant ids, deleted ones included.
 * @param {D1Database} db @param {number} id @returns {Promise<Record<string, any> | null>}
 */
export async function getEntry(db, id) {
  const row = await db
    .prepare(`SELECT t.*, ${LINK_COLS} FROM transactions t WHERE t.id = ?`)
    .bind(id)
    .first();
  return row ? withLinks(row) : null;
}

/** The CPF twin of a salary entry. @param {D1Database} db @param {number} id */
export async function findTwin(db, id) {
  return db.prepare('SELECT * FROM transactions WHERE linked_id = ?').bind(id).first();
}

/** @param {D1Database} db */
export async function nextId(db) {
  const row = await db.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS id FROM transactions').first();
  return Number(row?.id);
}

/** @param {D1Database} db @param {number} id @param {Record<string, any>} row @param {number} now */
function insertStatement(db, id, row, now) {
  const sql = `INSERT INTO transactions (id, ${COLUMNS.join(', ')}, created_at, updated_at)
               VALUES (?, ${COLUMNS.map(() => '?').join(', ')}, ?, ?)`;
  return db.prepare(sql).bind(id, ...values(row), now, now);
}

/** @param {D1Database} db @param {number} id @param {Record<string, any>} row @param {number} now */
function updateStatement(db, id, row, now) {
  const sql = `UPDATE transactions SET ${COLUMNS.map((c) => `${c} = ?`).join(', ')}, updated_at = ? WHERE id = ?`;
  return db.prepare(sql).bind(...values(row), now, id);
}

/** Replaces an entry's tags and participants. @param {D1Database} db @param {number} id @param {Links} links */
function linkStatements(db, id, links) {
  return [
    db.prepare('DELETE FROM transaction_tags WHERE transaction_id = ?').bind(id),
    db.prepare('DELETE FROM transaction_participants WHERE transaction_id = ?').bind(id),
    ...links.tag_ids.map((t) =>
      db.prepare('INSERT INTO transaction_tags (transaction_id, tag_id) VALUES (?, ?)').bind(id, t),
    ),
    ...links.participant_ids.map((p) =>
      db
        .prepare('INSERT INTO transaction_participants (transaction_id, participant_id) VALUES (?, ?)')
        .bind(id, p),
    ),
  ];
}

/** The CPF twin has no tags but the same participants as its salary. @param {Links} links @returns {Links} */
const twinLinks = (links) => ({ tag_ids: [], participant_ids: links.participant_ids });

/**
 * Inserts an entry with explicit ids (read just before), its links and its twin in one batch.
 * A concurrent insert makes the batch fail on the primary key, all or nothing.
 * @param {D1Database} db @param {Record<string, any>} row @param {Links} links @param {Record<string, any> | null} twin
 */
export async function insertEntry(db, row, links, twin, now = Date.now()) {
  const id = await nextId(db);
  /** @type {D1Statement[]} */
  const statements = [insertStatement(db, id, row, now), ...linkStatements(db, id, links)];
  if (twin)
    statements.push(
      insertStatement(db, id + 1, { ...twin, linked_id: id }, now),
      ...linkStatements(db, id + 1, twinLinks(links)),
    );
  await db.batch(statements);
  return id;
}

/**
 * Updates an entry, replaces its links, and inserts / updates / removes its twin, in one batch.
 * @param {D1Database} db @param {number} id
 * @param {{ row: Record<string, any>, links: Links, twin: Record<string, any> | null, oldTwin: Record<string, any> | null }} change
 */
export async function updateEntry(db, id, { row, links, twin, oldTwin }, now = Date.now()) {
  /** @type {D1Statement[]} */
  const statements = [updateStatement(db, id, row, now), ...linkStatements(db, id, links)];
  if (twin) {
    const twinId = oldTwin ? oldTwin.id : await nextId(db);
    const write = oldTwin ? updateStatement : insertStatement;
    statements.push(
      write(db, twinId, { ...twin, linked_id: id }, now),
      ...linkStatements(db, twinId, twinLinks(links)),
    );
  } else if (oldTwin) {
    const noLinks = { tag_ids: [], participant_ids: [] };
    statements.push(
      ...linkStatements(db, oldTwin.id, noLinks),
      db.prepare('DELETE FROM transactions WHERE id = ?').bind(oldTwin.id),
    );
  }
  await db.batch(statements);
}

/** Soft-deletes (or restores, deletedAt = null) an entry and its twin. */
export async function setDeleted(
  /** @type {D1Database} */ db,
  /** @type {number} */ id,
  /** @type {number | null} */ deletedAt,
) {
  await db
    .prepare('UPDATE transactions SET deleted_at = ? WHERE id = ? OR linked_id = ?')
    .bind(deletedAt, id, id)
    .run();
}

/** WHERE clause and values for a list filter. Only fixed SQL fragments; every value is bound. @param {EntryFilter} f */
function filterSql(f) {
  const where = ['t.deleted_at IS NULL', 't.occurred_on BETWEEN ? AND ?'];
  /** @type {unknown[]} */
  const args = [f.from, f.to];
  const add = (/** @type {string} */ sql, /** @type {unknown[]} */ ...a) => (
    where.push(sql),
    args.push(...a)
  );
  if (f.q) add("t.note LIKE ? ESCAPE '\\'", `%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
  if (f.category_id)
    add(
      't.category_id IN (SELECT id FROM categories WHERE id = ? OR parent_id = ?)',
      f.category_id,
      f.category_id,
    );
  if (f.tag_id)
    add('EXISTS (SELECT 1 FROM transaction_tags x WHERE x.transaction_id = t.id AND x.tag_id = ?)', f.tag_id);
  if (f.participant_id)
    add(
      'EXISTS (SELECT 1 FROM transaction_participants x WHERE x.transaction_id = t.id AND x.participant_id = ?)',
      f.participant_id,
    );
  if (f.account_id) add('(t.account_id = ? OR t.to_account_id = ?)', f.account_id, f.account_id);
  if (f.kind) add('t.kind = ?', f.kind);
  if (f.min_cents) add('t.base_cents >= ?', f.min_cents);
  if (f.max_cents) add('t.base_cents <= ?', f.max_cents);
  return { where: where.join(' AND '), args };
}

/** SELECT columns with the entry's tag and participant ids as "1,2"; turn rows into objects with withLinks(). */
export const LINK_COLS = [
  '(SELECT group_concat(tag_id) FROM transaction_tags x WHERE x.transaction_id = t.id) AS tag_list',
  '(SELECT group_concat(participant_id) FROM transaction_participants x WHERE x.transaction_id = t.id) AS participant_list',
].join(', ');

const ids = (/** @type {unknown} */ list) => (list ? String(list).split(',').map(Number) : []);

/** @param {Record<string, any>} row */
export const withLinks = ({ tag_list, participant_list, ...row }) => ({
  ...row,
  tag_ids: ids(tag_list),
  participant_ids: ids(participant_list),
});

/** Entries matching a filter, newest first, plus base-currency totals. @param {D1Database} db @param {EntryFilter} f @param {number} limit */
export async function listEntries(db, f, limit) {
  const { where, args } = filterSql(f);
  const [list, totals] = await db.batch([
    db
      .prepare(
        `SELECT t.*, ${LINK_COLS} FROM transactions t WHERE ${where} ORDER BY t.occurred_on DESC, t.id DESC LIMIT ?`,
      )
      .bind(...args, limit + 1),
    db
      .prepare(
        `SELECT t.kind, SUM(t.base_cents) AS cents, COUNT(*) AS n FROM transactions t WHERE ${where} GROUP BY t.kind`,
      )
      .bind(...args),
  ]);
  return {
    entries: list.results.slice(0, limit).map(withLinks),
    truncated: list.results.length > limit,
    totals: Object.fromEntries(totals.results.map((r) => [r.kind, { cents: r.cents, count: r.n }])),
  };
}

/** The latest entries and the categories used most in the last 60 days. @param {D1Database} db @param {number} limit @param {string} since */
export async function recentEntries(db, limit, since) {
  const [list, cats] = await db.batch([
    db
      .prepare(
        `SELECT t.*, ${LINK_COLS} FROM transactions t WHERE t.deleted_at IS NULL ORDER BY t.occurred_on DESC, t.id DESC LIMIT ?`,
      )
      .bind(limit),
    db
      .prepare(
        'SELECT category_id FROM transactions WHERE deleted_at IS NULL AND linked_id IS NULL AND category_id IS NOT NULL AND occurred_on >= ? GROUP BY category_id ORDER BY COUNT(*) DESC LIMIT 12',
      )
      .bind(since),
  ]);
  return {
    entries: list.results.map(withLinks),
    recent_category_ids: cats.results.map((r) => r.category_id),
  };
}

/** Per-account balance changes from live entries (an account id may appear twice). @param {D1Database} db */
export async function accountDeltas(db) {
  const { results } = await db
    .prepare(
      `SELECT account_id AS id, SUM(CASE kind WHEN 'income' THEN account_cents ELSE -account_cents END) AS delta
         FROM transactions WHERE deleted_at IS NULL GROUP BY account_id
       UNION ALL
       SELECT to_account_id AS id, SUM(to_amount_cents) AS delta
         FROM transactions WHERE deleted_at IS NULL AND kind = 'transfer' AND to_account_id IS NOT NULL
         GROUP BY to_account_id`,
    )
    .all();
  return /** @type {{ id: number, delta: number }[]} */ (results);
}
