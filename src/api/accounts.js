// Account endpoints: list, create, edit, archive/restore, reorder, delete (unused only).
import { json, readJson, found, deleted } from '../http.js';
import * as v from '../core/validate.js';
import { cleanAccount, checkAccountEdit } from '../core/accounts.js';
import {
  getRow,
  insertRow,
  updateRow,
  setArchived,
  reorder,
  withUse,
  deleteIfUnused,
} from '../db/catalog.js';
import { listAccounts, countAccountEntries, nextAccountSort } from '../db/accounts.js';
import { balances as computeBalances, netWorth } from '../core/balance.js';
import { rateToBase } from '../core/fx.js';
import { parseSettings } from '../core/settings.js';
import { accountDeltas } from '../db/transactions.js';
import { latestRates } from '../db/fx.js';
import { readSettings } from '../db/settings.js';

/** @typedef {import('../http.js').Ctx} Ctx */
/** @typedef {import('../core/accounts.js').Account} Account */

/** @param {Account[]} all @param {string} name @param {number} [id] */
function checkUniqueName(all, name, id) {
  if (all.some((a) => a.id !== id && a.name === name && !a.archived))
    throw new v.ValidationError('已有同名账户');
}

/** @param {Ctx} ctx */
export async function list({ config }) {
  return json({ accounts: await withUse(config.db, 'accounts', await listAccounts(config.db)) });
}

/** @param {Ctx} ctx */
export async function create({ request, config }) {
  const input = cleanAccount(await readJson(request));
  checkUniqueName(await listAccounts(config.db), input.name);
  const sort = await nextAccountSort(config.db);
  return json({ account: await insertRow(config.db, 'accounts', { ...input, sort }) }, 201);
}

/** @param {Ctx} ctx */
export async function update({ request, config, params }) {
  const before = /** @type {Account} */ (found(await getRow(config.db, 'accounts', params.id), '账户'));
  const input = cleanAccount(await readJson(request));
  checkAccountEdit(before, input.currency, await countAccountEntries(config.db, before.id));
  checkUniqueName(await listAccounts(config.db), input.name, before.id);
  return json({ account: await updateRow(config.db, 'accounts', before.id, input) });
}

/** Salaries transfer their CPF part to this account, so it must stay usable. @param {import('../config.js').D1Database} db @param {number} id */
async function refuseIfCpfAccount(db, id) {
  if (parseSettings(await readSettings(db)).cpf_account_id === id)
    throw new v.ValidationError('公积金账户不能停用或删除，先在设置里换一个');
}

/** Body { archived: boolean }. @param {Ctx} ctx */
export async function archive({ request, config, params }) {
  const account = found(await getRow(config.db, 'accounts', params.id), '账户');
  const archived = v.bool((await readJson(request)).archived, '归档');
  if (archived) await refuseIfCpfAccount(config.db, account.id);
  await setArchived(config.db, 'accounts', account.id, archived);
  return json({ ok: true });
}

/** Body { ids: number[] } in the new order. @param {Ctx} ctx */
export async function sort({ request, config }) {
  const ids = v.idList((await readJson(request)).ids, '排序');
  const known = new Set((await listAccounts(config.db)).map((a) => a.id));
  if (!ids.every((id) => known.has(id))) throw new v.ValidationError('排序里有不存在的账户');
  await reorder(config.db, 'accounts', ids);
  return json({ ok: true });
}

/** Balances in each account's currency and net worth in the base currency (latest rates). @param {Ctx} ctx */
export async function balances({ config }) {
  const accounts = await listAccounts(config.db);
  const byAccount = computeBalances(accounts, await accountDeltas(config.db));
  const base = parseSettings(await readSettings(config.db)).base_currency;
  const rates = new Map((await latestRates(config.db, base)).map((r) => [r.quote, r]));
  const toBase = (/** @type {string} */ c) => rateToBase(c, base, rates.get(c) ?? null);
  return json({ balances: byAccount, base_currency: base, ...netWorth(accounts, byAccount, toBase) });
}

/** @param {Ctx} ctx */
export async function remove({ config, params }) {
  await refuseIfCpfAccount(config.db, params.id);
  return deleted(await deleteIfUnused(config.db, 'accounts', params.id), '账户');
}
