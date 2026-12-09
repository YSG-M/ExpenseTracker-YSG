// Tag endpoints: list, create, edit, archive/restore, delete (unused only).
import { json, readJson, found, HttpError, deleted } from '../http.js';
import * as v from '../core/validate.js';
import { cleanTag } from '../core/tags.js';
import { getRow, insertRow, updateRow, setArchived, withUse, deleteIfUnused } from '../db/catalog.js';
import { listTags, findTagByName } from '../db/tags.js';

/** @typedef {import('../http.js').Ctx} Ctx */

/** @param {import('../config.js').D1Database} db @param {string} name @param {number} [id] */
async function checkUniqueName(db, name, id) {
  const other = await findTagByName(db, name);
  if (other && other.id !== id) throw new HttpError(409, '已有这个标签');
}

/** @param {Ctx} ctx */
export async function list({ config }) {
  return json({ tags: await withUse(config.db, 'tags', await listTags(config.db)) });
}

/** @param {Ctx} ctx */
export async function create({ request, config }) {
  const input = cleanTag(await readJson(request));
  await checkUniqueName(config.db, input.name);
  return json({ tag: await insertRow(config.db, 'tags', input) }, 201);
}

/** @param {Ctx} ctx */
export async function update({ request, config, params }) {
  const before = found(await getRow(config.db, 'tags', params.id), '标签');
  const input = cleanTag(await readJson(request));
  await checkUniqueName(config.db, input.name, before.id);
  return json({ tag: await updateRow(config.db, 'tags', before.id, input) });
}

/** Body { archived: boolean }. @param {Ctx} ctx */
export async function archive({ request, config, params }) {
  const tag = found(await getRow(config.db, 'tags', params.id), '标签');
  await setArchived(config.db, 'tags', tag.id, v.bool((await readJson(request)).archived, '归档'));
  return json({ ok: true });
}

/** @param {Ctx} ctx */
export async function remove({ config, params }) {
  return deleted(await deleteIfUnused(config.db, 'tags', params.id), '标签');
}
