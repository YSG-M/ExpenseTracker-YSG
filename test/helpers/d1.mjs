// In-memory stand-in for Cloudflare D1 on node:sqlite, with the real migrations applied.
// Covers the D1 API the app uses: prepare().bind().first()/all()/run() and batch().
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';

const MIGRATIONS = new URL('../../migrations/', import.meta.url);

export function createTestDb() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON');
  for (const file of readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    sqlite.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
  }
  const statement = (sql, values = []) => ({
    bind: (...v) => statement(sql, v),
    first: async () => sqlite.prepare(sql).get(...values) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...values), meta: {} }),
    run: async () => {
      const r = sqlite.prepare(sql).run(...values);
      return { results: [], meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } };
    },
    returnsRows: /^\s*SELECT\b|\bRETURNING\b/i.test(sql),
  });
  return {
    sqlite,
    prepare: (sql) => statement(sql),
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const out = [];
        // Like D1: statements that return rows give them back; writes give meta.
        for (const s of statements) out.push(s.returnsRows ? await s.all() : await s.run());
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

/** A Worker env for tests: real DB stand-in, fixed secrets, no static assets. */
export function createTestEnv() {
  return {
    DB: createTestDb(),
    ASSETS: { fetch: async () => new Response('asset') },
    APP_PASSWORD: 'test-password',
    SESSION_SECRET: 'x'.repeat(43),
  };
}
