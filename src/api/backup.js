// CSV export, full JSON backup and restore.
import { json, readJson, HttpError } from '../http.js';
import { cleanFilter } from '../core/entries.js';
import { toCsv, entryRow } from '../core/csv.js';
import { BACKUP_VERSION, validateBackup } from '../core/backup.js';
import { listEntries } from '../db/transactions.js';
import { listCategories } from '../db/categories.js';
import { listAccounts } from '../db/accounts.js';
import { listTags } from '../db/tags.js';
import { listParticipants } from '../db/participants.js';
import { dumpAll, replaceAll } from '../db/backup.js';
import { ValidationError } from '../core/validate.js';
import { displayName } from '../../public/shared/presets.js';

/** @typedef {import('../http.js').Ctx} Ctx */

const MAX_CSV_ROWS = 100_000;
const MAX_RESTORE_BYTES = 5 * 1024 * 1024;

/** GET ?from=&to= → CSV file. @param {Ctx} ctx */
export async function csv({ request, url, config }) {
  const filter = cleanFilter(url.searchParams);
  const lang = request.headers.get('x-lang') === 'en' ? 'en' : 'zh';
  const [{ entries }, categories, accounts, tags, people] = await Promise.all([
    listEntries(config.db, filter, MAX_CSV_ROWS),
    listCategories(config.db),
    listAccounts(config.db),
    listTags(config.db),
    listParticipants(config.db),
  ]);
  const name = (/** @type {{ id: number, name: string }[]} */ list, /** @type {number | null} */ id) => {
    const row = list.find((x) => x.id === id);
    return row ? displayName(row, lang) : '';
  };
  const names = {
    category: (/** @type {number | null} */ id) => {
      const c = categories.find((x) => x.id === id);
      if (!c) return { parent: '', child: '' };
      return c.parent_id
        ? { parent: name(categories, c.parent_id), child: displayName(c, lang) }
        : { parent: displayName(c, lang), child: '' };
    },
    account: (/** @type {number} */ id) => name(accounts, id),
    tags: (/** @type {number[]} */ ids) => ids.map((id) => name(/** @type {any} */ (tags), id)).join(' '),
    participants: (/** @type {number[]} */ ids) =>
      ids.map((id) => name(/** @type {any} */ (people), id)).join(' '),
  };
  const rows = [...entries].reverse().map((e) => entryRow(e, names, lang));
  return new Response(toCsv(rows, lang), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="ledger-${filter.from}-${filter.to}.csv"`,
      'cache-control': 'no-store',
    },
  });
}

/** GET → the whole database as JSON. @param {Ctx} ctx */
export async function backup({ config }) {
  const body = {
    app: 'ledger',
    version: BACKUP_VERSION,
    exported_at: new Date().toISOString(),
    tables: await dumpAll(config.db),
  };
  return json(body, 200, {
    'content-disposition': `attachment; filename="ledger-backup-${body.exported_at.slice(0, 10)}.json"`,
  });
}

/** POST a backup → validate everything first, then replace all data in one batch. @param {Ctx} ctx */
export async function restore({ request, config }) {
  let tables;
  try {
    tables = validateBackup(await readJson(request, MAX_RESTORE_BYTES));
  } catch (err) {
    if (err instanceof HttpError) throw err;
    const detail =
      err instanceof ValidationError ? { text: err.key, params: err.params } : { text: String(err) };
    throw new HttpError(400, '备份文件不对：{detail}', {}, { detail });
  }
  try {
    await replaceAll(config.db, tables);
  } catch (err) {
    console.error('restore failed', err);
    throw new HttpError(400, '备份文件不对：数据之间对不上，什么都没改');
  }
  return json({
    ok: true,
    counts: Object.fromEntries(Object.entries(tables).map(([t, rows]) => [t, rows.length])),
  });
}
