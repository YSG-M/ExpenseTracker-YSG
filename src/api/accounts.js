// Account endpoints: list, create, edit, archive/restore, reorder.
import { json, readJson, found } from '../http.js';
import * as v from '../core/validate.js';
import { cleanAccount, checkAccountEdit } from '../core/accounts.js';
import { getRow, insertRow, updateRow, setArchived, reorder } from '../db/catalog.js';
import { listAccounts, countAccountEntries, nextAccountSort } from '../db/accounts.js';

/** @typedef {import('../http.js').Ctx} Ctx */
/** @typedef {import('../core/accounts.js').Account} Account */

/** @param {Account[]} all @param {string} name @param {number} [id] */
function checkUniqueName(all, name, id) {
  if (all.some((a) => a.id !== id && a.name === name && !a.archived))
    throw new v.ValidationError('已有同名账户');
}

/** @param {Ctx} ctx */
export async function list({ config }) {
  return json({ accounts: await listAccounts(config.db) });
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

/** Body { archived: boolean }. @param {Ctx} ctx */
export async function archive({ request, config, params }) {
  const account = found(await getRow(config.db, 'accounts', params.id), '账户');
  await setArchived(config.db, 'accounts', account.id, v.bool((await readJson(request)).archived, '归档'));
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
