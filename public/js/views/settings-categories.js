// 设置 › 分类: expense / income trees, add, edit, move under a parent, merge, archive, reorder.
import { call } from '../api.js';
import { store, refresh, categoryTree, nameToSave } from '../store.js';
import { h, badge } from '../ui/dom.js';
import { openSheet, dangerButton } from '../ui/sheet.js';
import { textField, selectField, swatchField, segmented, group } from '../ui/fields.js';
import { moveButtons } from '../ui/reorder.js';
import { toast } from '../ui/toast.js';
import { stopOrDeleteRows } from './catalog-actions.js';
import { iconField } from '../ui/icon-field.js';
import { t } from '../i18n.js';

/** @typedef {import('../store.js').Category} Category */
/** @typedef {import('../ui/nav.js').Stack} Stack */

const view = { kind: /** @type {'expense' | 'income'} */ ('expense'), reordering: false };

/** @type {import('../ui/nav.js').Page} */
export const categoriesPage = {
  title: t('分类'),
  action: { label: '＋', aria: t('添加分类'), run: (stack) => editCategory(null, stack) },
  async render(content, stack) {
    await refresh('categories', 'settings');
    const kinds = [
      { value: 'expense', label: t('支出') },
      { value: 'income', label: t('收入') },
    ];
    const tabs = segmented(kinds, view.kind, (k) => {
      view.kind = /** @type {'expense' | 'income'} */ (k);
      stack.refresh();
    });
    const tree = categoryTree(view.kind);
    const topIds = tree.map((c) => c.id);
    const rows = tree.flatMap((c, i) => [
      categoryRow(c, stack, view.reordering ? moveButtons(topIds, i, (ids) => saveOrder(ids, stack)) : null),
      ...c.children.map((child, j) =>
        categoryRow(
          child,
          stack,
          view.reordering
            ? moveButtons(
                c.children.map((x) => x.id),
                j,
                (ids) => saveOrder(ids, stack),
              )
            : null,
          true,
        ),
      ),
    ]);
    const archived = categoryTree(view.kind, { archived: true });
    content.append(
      tabs.el,
      ...group('', rows),
      h(
        'button',
        {
          type: 'button',
          class: 'link-btn',
          onclick: () => ((view.reordering = !view.reordering), stack.refresh()),
        },
        view.reordering ? t('完成排序') : t('调整顺序'),
      ),
      ...(archived.length
        ? group(
            t('已停用（点一下恢复）'),
            archived.map((c) =>
              h(
                'button',
                { type: 'button', class: 'row cell muted', onclick: () => restore(c, stack) },
                badge(c.icon, c.color),
                c.name,
              ),
            ),
          )
        : []),
    );
  },
};

/** @param {Category} c @param {Stack} stack @param {Node | null} trailing @param {boolean} [child] */
function categoryRow(c, stack, trailing, child = false) {
  const special =
    c.id === store.settings.salary_category_id
      ? t('工资')
      : c.id === store.settings.cpf_category_id
        ? t('公积金 自动')
        : '';
  return h(
    'button',
    { type: 'button', class: `row cell${child ? ' child' : ''}`, onclick: () => editCategory(c, stack) },
    badge(c.icon, c.color),
    h('span', { class: 'cell-main' }, c.name),
    special && h('span', { class: 'chip' }, special),
    trailing ?? h('span', { class: 'chevron' }, '›'),
  );
}

/** @param {number[]} ids @param {Stack} stack */
async function saveOrder(ids, stack) {
  await call('POST', '/api/categories/sort', { ids });
  stack.refresh();
}

/** @param {Category} c @param {Stack} stack */
async function restore(c, stack) {
  await call('POST', `/api/categories/${c.id}/archive`, { archived: false });
  toast('已恢复');
  stack.refresh();
}

/** Parent choices: active top-level categories of the same kind, except the category itself. @param {Category | null} c */
function parentOptions(c) {
  const tops = store.categories.filter(
    (x) => x.kind === view.kind && x.parent_id === null && !x.archived && x.id !== c?.id,
  );
  return [
    { value: '', label: t('无（一级分类）') },
    ...tops.map((x) => ({ value: String(x.id), label: `${x.icon} ${x.name}` })),
  ];
}

/** @param {Category} c @param {() => void} close @param {Stack} stack */
function manageRows(c, close, stack) {
  const targets = store.categories.filter((x) => x.kind === c.kind && !x.archived && x.id !== c.id);
  const into = selectField(
    t('合并到'),
    targets.map((x) => ({ value: String(x.id), label: `${x.icon} ${x.name}` })),
    '',
  );
  const run = async (/** @type {string} */ path, /** @type {object} */ body, /** @type {string} */ done) => {
    await call('POST', `/api/categories/${c.id}/${path}`, body);
    close();
    toast(done);
    stack.refresh();
  };
  return [
    ...group(t('合并'), [
      into.el,
      dangerButton(t('合并'), () => run('merge', { into: Number(into.value()) }, t('已合并'))),
    ]),
    h('p', { class: 'group-footer' }, t('合并会把这个分类的所有记录移到目标分类，然后停用这个分类。')),
    ...stopOrDeleteRows('/api/categories', c, close, stack),
  ];
}

/** @param {Category | null} c @param {Stack} stack */
function editCategory(c, stack) {
  const name = textField(t('名称'), c?.name ?? '', { maxlength: 20 });
  const icon = iconField(c?.icon ?? '', t('一个表情；子分类不填就用上级的'));
  const parent = selectField(t('上级分类'), parentOptions(c), c?.parent_id ? String(c.parent_id) : '');
  const color = swatchField(c?.color ?? '');
  /** @type {() => void} */
  let close = () => {};
  close = openSheet({
    title: c ? t('编辑分类') : view.kind === 'expense' ? t('新支出分类') : t('新收入分类'),
    body: [
      ...group('', [name.el, icon.el, parent.el]),
      ...group(t('选个图标'), [icon.picker]),
      ...group(t('颜色'), [color.el]),
      ...(c ? manageRows(c, () => close(), stack) : []),
    ],
    async onSave() {
      const body = {
        kind: view.kind,
        name: nameToSave(c, name.value()),
        icon: icon.value(),
        color: color.value(),
        parent_id: parent.value() ? Number(parent.value()) : null,
      };
      await call(c ? 'PUT' : 'POST', c ? `/api/categories/${c.id}` : '/api/categories', body);
      toast('已保存');
      stack.refresh();
    },
  });
}
