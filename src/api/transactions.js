// Entry endpoints: list (filters + totals), recent, get, create, edit, delete / restore.
import { json, readJson, found, HttpError } from '../http.js';
import * as v from '../core/validate.js';
import { cleanEntry, checkEntry, cleanFilter, MAX_LIST } from '../core/entries.js';
import { crossConvert, cleanManualRate, MISSING_RATE } from '../core/fx.js';
import { cpfTwin, isSalary } from '../core/salary.js';
import { parseSettings } from '../core/settings.js';
import { convertCents } from '../../public/shared/money.js';
import { getRow } from '../db/catalog.js';
import { readSettings } from '../db/settings.js';
import { allTagIds } from '../db/tags.js';
import { allParticipantIds } from '../db/participants.js';
import { resolveRate, saveRateStatement } from '../db/fx.js';
import { tryFetchDate } from '../jobs/fx-update.js';
import * as repo from '../db/transactions.js';

/** @typedef {import('../http.js').Ctx} Ctx */
/** @typedef {import('../config.js').D1Database} D1Database */
/** @typedef {import('../core/entries.js').EntryInput} EntryInput */
/** @typedef {import('../core/accounts.js').Account} Account */
/** @typedef {import('../core/settings.js').Settings} Settings */

const RECENT_LIMIT = 10;
const RECENT_DAYS = 60;

/** @param {D1Database} db @param {string} base @param {string} currency @param {string} date */
async function requireRate(db, base, currency, date) {
  let rate = await resolveRate(db, base, currency, date);
  if (rate === null && (await tryFetchDate(db, base, date)))
    rate = await resolveRate(db, base, currency, date);
  if (rate === null) throw new HttpError(422, MISSING_RATE, { missing_rate: currency }, { currency });
  return rate;
}

/**
 * Adds the computed money fields: fx_rate and base_cents (entry → base), account_cents (entry → account).
 * @param {D1Database} db @param {Settings} settings @param {EntryInput} e @param {Account} account
 */
async function price(db, settings, e, account) {
  const base = settings.base_currency;
  const fxRate = await requireRate(db, base, e.currency, e.occurred_on);
  const accountRate =
    account.currency === e.currency ? fxRate : await requireRate(db, base, account.currency, e.occurred_on);
  const { tag_ids: _tags, participant_ids: _people, ...fields } = e;
  return {
    ...fields,
    fx_rate: fxRate,
    base_cents: convertCents(e.amount_cents, fxRate),
    account_cents:
      account.currency === e.currency ? e.amount_cents : crossConvert(e.amount_cents, fxRate, accountRate),
  };
}

/**
 * Cleans and checks a payload, stores a manual rate if one was sent, and prices the entry.
 * @param {D1Database} db @param {Record<string, unknown>} input @param {Record<string, any> | null} before
 */
async function prepare(db, input, before) {
  const settings = parseSettings(await readSettings(db));
  const raw = cleanEntry(input);
  const account = /** @type {Account | null} */ (await getRow(db, 'accounts', raw.account_id));
  const e = checkEntry(raw, {
    account,
    toAccount: raw.to_account_id
      ? /** @type {Account | null} */ (await getRow(db, 'accounts', raw.to_account_id))
      : null,
    category: raw.category_id ? /** @type {any} */ (await getRow(db, 'categories', raw.category_id)) : null,
    knownTagIds: await allTagIds(db),
    knownParticipantIds: await allParticipantIds(db),
    before,
  });
  if (input.manual_rate) {
    const { quote, rate } = cleanManualRate(input.manual_rate, settings.base_currency);
    const row = {
      date: e.occurred_on,
      base: settings.base_currency,
      quote,
      rate,
      source: /** @type {const} */ ('manual'),
    };
    await saveRateStatement(db, row).run();
  }
  const row = await price(db, settings, e, /** @type {Account} */ (account));
  const links = { tag_ids: e.tag_ids, participant_ids: e.participant_ids };
  return {
    row,
    links,
    twin: isSalary(row, settings) ? cpfTwin(row, settings, await cpfAccount(db, settings, row)) : null,
  };
}

/**
 * The CPF account with its rate on the entry's day (needed only when its currency differs).
 * @param {D1Database} db @param {Settings} settings @param {{ currency: string, occurred_on: string }} row
 */
async function cpfAccount(db, settings, row) {
  const account = /** @type {Account | null} */ (await getRow(db, 'accounts', settings.cpf_account_id));
  if (!account || account.archived) throw new v.ValidationError('先在设置里选一个公积金账户');
  const toBase =
    account.currency === row.currency
      ? 1
      : await requireRate(db, settings.base_currency, account.currency, row.occurred_on);
  return { id: account.id, currency: account.currency, to_base: toBase };
}

/** @param {D1Database} db @param {number} id */
async function editableEntry(db, id) {
  const before = found(await repo.getEntry(db, id), '记录');
  if (before.linked_id) throw new v.ValidationError('公积金自动记录跟着工资走，请改那笔工资');
  if (before.deleted_at) throw new v.ValidationError('这条记录已删除');
  return before;
}

/** @param {Ctx} ctx */
export async function list({ url, config }) {
  return json(await repo.listEntries(config.db, cleanFilter(url.searchParams), MAX_LIST));
}

/** @param {Ctx} ctx */
export async function recent({ config }) {
  const since = new Date(Date.now() - RECENT_DAYS * 86400000).toISOString().slice(0, 10);
  return json(await repo.recentEntries(config.db, RECENT_LIMIT, since));
}

/** @param {Ctx} ctx */
export async function get({ config, params }) {
  return json({ entry: found(await repo.getEntry(config.db, params.id), '记录') });
}

/** @param {Ctx} ctx */
export async function create({ request, config }) {
  const { row, links, twin } = await prepare(config.db, await readJson(request), null);
  const id = await repo.insertEntry(config.db, row, links, twin);
  return json({ entry: await repo.getEntry(config.db, id), cpf_added: Boolean(twin) }, 201);
}

/** @param {Ctx} ctx */
export async function update({ request, config, params }) {
  const before = await editableEntry(config.db, params.id);
  const { row, links, twin } = await prepare(config.db, await readJson(request), before);
  const oldTwin = await repo.findTwin(config.db, before.id);
  await repo.updateEntry(config.db, before.id, { row, links, twin, oldTwin });
  return json({ entry: await repo.getEntry(config.db, before.id), cpf_added: Boolean(twin) });
}

/** Soft delete; the CPF twin goes with its salary. @param {Ctx} ctx */
export async function remove({ config, params }) {
  const before = await editableEntry(config.db, params.id);
  await repo.setDeleted(config.db, before.id, Date.now());
  return json({ ok: true });
}

/** Undo a delete. @param {Ctx} ctx */
export async function restore({ config, params }) {
  const before = found(await repo.getEntry(config.db, params.id), '记录');
  if (before.linked_id) throw new v.ValidationError('公积金自动记录跟着工资走，请恢复那笔工资');
  await repo.setDeleted(config.db, before.id, null);
  return json({ entry: await repo.getEntry(config.db, before.id) });
}
