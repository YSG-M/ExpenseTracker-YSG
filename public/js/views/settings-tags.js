// 设置 › 标签: list, add, rename, colour, archive / restore.
import { call } from '../api.js';
import { store, refresh } from '../store.js';
import { h } from '../ui/dom.js';
import { openSheet } from '../ui/sheet.js';
import { textField, swatchField, group } from '../ui/fields.js';
import { toast } from '../ui/toast.js';
import { stopOrDeleteRows } from './catalog-actions.js';
import { t } from '../i18n.js';

/** @param {import('../store.js').Tag} tag */
const dot = (tag) => h('span', { class: 'tag-dot', style: { background: tag.color || 'var(--text3)' } });

/** @type {import('../ui/nav.js').Page} */
export const tagsPage = {
  title: t('标签'),
  action: { label: '＋', aria: t('添加标签'), run: (stack) => editTag(null, stack) },
  async render(content, stack) {
    await refresh('tags');
    const active = store.tags.filter((tag) => !tag.archived);
    const archived = store.tags.filter((tag) => tag.archived);
    content.append(
      ...group(
        '',
        active.length
          ? active.map((tag) =>
              h(
                'button',
                { type: 'button', class: 'row cell', onclick: () => editTag(tag, stack) },
                dot(tag),
                tag.name,
              ),
            )
          : [h('p', { class: 'row muted' }, t('还没有标签。标签可以跨分类，比如“旅行-日本”“报销”。'))],
      ),
      ...(archived.length
        ? group(
            t('已停用（点一下恢复）'),
            archived.map((tag) =>
              h(
                'button',
                { type: 'button', class: 'row cell muted', onclick: () => setArchived(tag.id, false, stack) },
                dot(tag),
                tag.name,
              ),
            ),
          )
        : []),
    );
  },
};

/** @param {number} id @param {boolean} archived @param {import('../ui/nav.js').Stack} stack */
async function setArchived(id, archived, stack) {
  await call('POST', `/api/tags/${id}/archive`, { archived });
  toast(archived ? t('已停用') : t('已恢复'));
  stack.refresh();
}

/** @param {import('../store.js').Tag | null} tag @param {import('../ui/nav.js').Stack} stack */
function editTag(tag, stack) {
  const name = textField(t('名称'), tag?.name ?? '', { maxlength: 20 });
  const color = swatchField(tag?.color ?? '');
  const close = openSheet({
    title: tag ? t('编辑标签') : t('新标签'),
    body: [
      ...group('', [name.el]),
      ...group(t('颜色'), [color.el]),
      ...stopOrDeleteRows('/api/tags', tag, () => close(), stack),
    ],
    async onSave() {
      await call(tag ? 'PUT' : 'POST', tag ? `/api/tags/${tag.id}` : '/api/tags', {
        name: name.value(),
        color: color.value(),
      });
      toast('已保存');
      stack.refresh();
    },
  });
}
