// Category endpoints: list, create, edit, archive/restore, reorder, merge, delete (unused only).
import { json, readJson, found, deleted } from '../http.js';
import * as v from '../core/validate.js';
import {
  cleanNewCategory,
  cleanCategoryEdit,
  checkParent,
  checkArchive,
  checkMerge,
  isDuplicateName,
} from '../core/categories.js';
import { parseSettings } from '../core/settings.js';
import {
  getRow,
  insertRow,
  updateRow,
  setArchived,
  reorder,
  withUse,
  deleteIfUnused,
} from '../db/catalog.js';
import { listCategories, countChildren, nextCategorySort, mergeCategory } from '../db/categories.js';
import { readSettings } from '../db/settings.js';
import { HOME_SUM_KEY, parseHomeSum } from '../core/home-sum.js';

/** @typedef {import('../http.js').Ctx} Ctx */
/** @typedef {import('../core/categories.js').Category} Category */

/** @param {Ctx} ctx */
export async function list({ config }) {
  return json({
    categories: await withUse(
      config.db,
      'categories',
      await listCategories(config.db),
      await settingRefs(config.db),
    ),
  });
}

/** Categories the settings point at: salary, CPF and the home sum. @param {import('../config.js').D1Database} db */
async function settingRefs(db) {
  const raw = await readSettings(db);
  const s = parseSettings(raw);
  return [s.salary_category_id, s.cpf_category_id, ...(parseHomeSum(raw[HOME_SUM_KEY])?.category_ids ?? [])];
}

/** @param {import('../config.js').D1Database} db @param {number} id */
async function getCategory(db, id) {
  return /** @type {Category} */ (found(await getRow(db, 'categories', id), '分类'));
}

/** @param {Ctx} ctx */
export async function create({ request, config }) {
  const input = cleanNewCategory(await readJson(request));
  if (input.parent_id !== null) {
    const parent = /** @type {Category | null} */ (await getRow(config.db, 'categories', input.parent_id));
    checkParent(null, parent, input.kind, 0);
    if (!input.icon && parent) input.icon = parent.icon; // a new sub-category looks like its parent
  }
  if (isDuplicateName(await listCategories(config.db), input))
    throw new v.ValidationError('这里已有同名分类');
  const sort = await nextCategorySort(config.db, input.kind, input.parent_id);
  return json({ category: await insertRow(config.db, 'categories', { ...input, sort }) }, 201);
}

/** @param {Ctx} ctx */
export async function update({ request, config, params }) {
  const before = await getCategory(config.db, params.id);
  const input = cleanCategoryEdit(await readJson(request));
  if (input.parent_id !== null) {
    const parent = /** @type {Category | null} */ (await getRow(config.db, 'categories', input.parent_id));
    checkParent(before, parent, before.kind, await countChildren(config.db, before.id));
  }
  if (isDuplicateName(await listCategories(config.db), { ...input, id: before.id, kind: before.kind })) {
    throw new v.ValidationError('这里已有同名分类');
  }
  return json({ category: await updateRow(config.db, 'categories', before.id, input) });
}

/** Body { archived: boolean }. @param {Ctx} ctx */
export async function archive({ request, config, params }) {
  const category = await getCategory(config.db, params.id);
  const archived = v.bool((await readJson(request)).archived, '归档');
  if (archived) {
    const settings = parseSettings(await readSettings(config.db));
    checkArchive(category, settings, await countChildren(config.db, category.id, { activeOnly: true }));
  } else if (category.parent_id !== null) {
    const parent = await getCategory(config.db, category.parent_id);
    if (parent.archived) throw new v.ValidationError('先恢复它的上级分类');
  }
  await setArchived(config.db, 'categories', category.id, archived);
  return json({ ok: true });
}

/** Body { ids: number[] } in the new order. @param {Ctx} ctx */
export async function sort({ request, config }) {
  const ids = v.idList((await readJson(request)).ids, '排序');
  const known = new Set((await listCategories(config.db)).map((c) => c.id));
  if (!ids.every((id) => known.has(id))) throw new v.ValidationError('排序里有不存在的分类');
  await reorder(config.db, 'categories', ids);
  return json({ ok: true });
}

/** Body { into: id }. @param {Ctx} ctx */
export async function merge({ request, config, params }) {
  const source = await getCategory(config.db, params.id);
  const target = await getCategory(config.db, v.id((await readJson(request)).into, '目标分类'));
  const settings = parseSettings(await readSettings(config.db));
  checkMerge(source, target, settings, await countChildren(config.db, source.id, { activeOnly: true }));
  await mergeCategory(config.db, source.id, target.id);
  return json({ ok: true });
}

/** @param {Ctx} ctx */
export async function remove({ config, params }) {
  return deleted(
    await deleteIfUnused(config.db, 'categories', params.id, await settingRefs(config.db)),
    '分类',
  );
}
