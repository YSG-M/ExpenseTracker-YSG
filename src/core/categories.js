// Category rules: input cleaning, two-level tree, archive and merge checks. Pure.
import * as v from './validate.js';

export const CATEGORY_KINDS = /** @type {const} */ (['expense', 'income']);

/**
 * @typedef {object} Category
 * @property {number} id
 * @property {'expense' | 'income'} kind
 * @property {number | null} parent_id
 * @property {string} name
 * @property {string} icon
 * @property {string} color
 * @property {number} sort
 * @property {boolean} archived
 *
 * @typedef {{ salary_category_id: number, cpf_category_id: number }} ProtectedIds
 */

/** Cleans a create payload. @param {Record<string, unknown>} input */
export function cleanNewCategory(input) {
  return {
    kind: v.oneOf(input.kind, CATEGORY_KINDS, '类型'),
    name: v.text(input.name, '名称', { required: true, max: 20 }),
    icon: v.icon(input.icon),
    color: v.color(input.color),
    parent_id:
      input.parent_id === null || input.parent_id === undefined ? null : v.id(input.parent_id, '上级分类'),
  };
}

/** Cleans an edit payload (kind cannot change). @param {Record<string, unknown>} input */
export function cleanCategoryEdit(input) {
  const { name, icon, color, parent_id } = cleanNewCategory({ ...input, kind: 'expense' });
  return { name, icon, color, parent_id };
}

/**
 * Checks that `parent` may hold `child`: same kind, top level, not itself, and the child has no
 * children of its own (only two levels). child is null for a new category.
 * @param {Category | null} child @param {Category | null} parent
 * @param {'expense' | 'income'} kind @param {number} childChildren
 */
export function checkParent(child, parent, kind, childChildren) {
  if (!parent) throw new v.ValidationError('上级分类不存在');
  if (child && child.id === parent.id) throw new v.ValidationError('不能把分类放在自己下面');
  if (parent.kind !== kind) throw new v.ValidationError('上级分类类型不同');
  if (parent.parent_id !== null) throw new v.ValidationError('只能有两级分类');
  if (parent.archived) throw new v.ValidationError('上级分类已归档');
  if (childChildren > 0) throw new v.ValidationError('这个分类下面还有子分类，不能再放到别的分类下面');
}

/** True when another category with the same name exists under the same parent and kind. */
export function isDuplicateName(
  /** @type {Category[]} */ all,
  /** @type {{ id?: number, kind: string, parent_id: number | null, name: string }} */ c,
) {
  return all.some(
    (x) =>
      x.id !== c.id && x.kind === c.kind && x.parent_id === c.parent_id && x.name === c.name && !x.archived,
  );
}

/** @param {Category} category @param {ProtectedIds} protectedIds */
function isProtected(category, protectedIds) {
  return category.id === protectedIds.salary_category_id || category.id === protectedIds.cpf_category_id;
}

/** @param {Category} category @param {ProtectedIds} protectedIds @param {number} activeChildren */
export function checkArchive(category, protectedIds, activeChildren) {
  if (isProtected(category, protectedIds))
    throw new v.ValidationError('工资 / CPF 分类不能归档，先在设置里换一个');
  if (activeChildren > 0) throw new v.ValidationError('先归档或移走它的子分类');
}

/**
 * Merge moves every entry of source into target, then archives source.
 * @param {Category} source @param {Category} target @param {ProtectedIds} protectedIds @param {number} activeChildren
 */
export function checkMerge(source, target, protectedIds, activeChildren) {
  if (source.id === target.id) throw new v.ValidationError('不能合并到自己');
  if (source.kind !== target.kind) throw new v.ValidationError('支出和收入分类不能合并');
  if (target.archived) throw new v.ValidationError('目标分类已归档');
  if (isProtected(source, protectedIds)) throw new v.ValidationError('工资 / CPF 分类不能合并掉');
  if (activeChildren > 0) throw new v.ValidationError('先处理它的子分类');
}

/** All ids in the subtree of a category (itself + children). @param {Category[]} all @param {number} id */
export function subtreeIds(all, id) {
  return [id, ...all.filter((c) => c.parent_id === id).map((c) => c.id)];
}
