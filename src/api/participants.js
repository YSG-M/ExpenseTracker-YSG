// Participant endpoints: list, create, edit, reorder, archive/restore, delete (unused only).
import { json, readJson, found, HttpError, deleted } from '../http.js';
import * as v from '../core/validate.js';
import { cleanParticipant } from '../core/participants.js';
import {
  getRow,
  insertRow,
  updateRow,
  setArchived,
  reorder,
  withUse,
  deleteIfUnused,
} from '../db/catalog.js';
import {
  listParticipants,
  findParticipantByName,
  allParticipantIds,
  nextParticipantSort,
} from '../db/participants.js';

/** @typedef {import('../http.js').Ctx} Ctx */

const LABEL = '参与者';

/** @param {import('../config.js').D1Database} db @param {string} name @param {number} [id] */
async function checkUniqueName(db, name, id) {
  const other = await findParticipantByName(db, name);
  if (other && other.id !== id) throw new HttpError(409, '已有这个参与者');
}

/** @param {Ctx} ctx */
export async function list({ config }) {
  return json({ participants: await withUse(config.db, 'participants', await listParticipants(config.db)) });
}

/** @param {Ctx} ctx */
export async function create({ request, config }) {
  const input = cleanParticipant(await readJson(request));
  await checkUniqueName(config.db, input.name);
  const sort = await nextParticipantSort(config.db);
  return json({ participant: await insertRow(config.db, 'participants', { ...input, sort }) }, 201);
}

/** @param {Ctx} ctx */
export async function update({ request, config, params }) {
  const before = found(await getRow(config.db, 'participants', params.id), LABEL);
  const input = cleanParticipant(await readJson(request));
  await checkUniqueName(config.db, input.name, before.id);
  return json({ participant: await updateRow(config.db, 'participants', before.id, input) });
}

/** Body { ids: number[] } in the new order. @param {Ctx} ctx */
export async function sort({ request, config }) {
  const ids = v.idList((await readJson(request)).ids, '排序');
  const known = await allParticipantIds(config.db);
  if (!ids.every((id) => known.has(id))) throw new v.ValidationError('排序里有不存在的参与者');
  await reorder(config.db, 'participants', ids);
  return json({ ok: true });
}

/** Body { archived: boolean }. @param {Ctx} ctx */
export async function archive({ request, config, params }) {
  const p = found(await getRow(config.db, 'participants', params.id), LABEL);
  await setArchived(config.db, 'participants', p.id, v.bool((await readJson(request)).archived, '归档'));
  return json({ ok: true });
}

/** @param {Ctx} ctx */
export async function remove({ config, params }) {
  return deleted(await deleteIfUnused(config.db, 'participants', params.id), LABEL);
}
