// 设置 › 标签: list, add, rename, colour, archive / restore.
import { call } from '../api.js';
import { store, refresh } from '../store.js';
import { h } from '../ui/dom.js';
import { openSheet, dangerButton } from '../ui/sheet.js';
import { textField, swatchField, group } from '../ui/fields.js';
import { toast } from '../ui/toast.js';

/** @param {import('../store.js').Tag} tag */
const dot = (tag) => h('span', { class: 'tag-dot', style: { background: tag.color || 'var(--text3)' } });

/** @type {import('../ui/nav.js').Page} */
export const tagsPage = {
  title: '标签',
  action: { label: '＋', aria: '添加标签', run: (stack) => editTag(null, stack) },
  async render(content, stack) {
    await refresh('tags');
    const active = store.tags.filter((t) => !t.archived);
    const archived = store.tags.filter((t) => t.archived);
    content.append(
      ...group(
        '',
        active.length
          ? active.map((t) =>
              h(
                'button',
                { type: 'button', class: 'row cell', onclick: () => editTag(t, stack) },
                dot(t),
                t.name,
              ),
            )
          : [h('p', { class: 'row muted' }, '还没有标签。标签可以跨分类，比如“旅行-日本”“报销”。')],
      ),
      ...(archived.length
        ? group(
            '已归档（点一下恢复）',
            archived.map((t) =>
              h(
                'button',
                { type: 'button', class: 'row cell muted', onclick: () => setArchived(t.id, false, stack) },
                dot(t),
                t.name,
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
  toast(archived ? '已归档' : '已恢复');
  stack.refresh();
}

/** @param {import('../store.js').Tag | null} tag @param {import('../ui/nav.js').Stack} stack */
function editTag(tag, stack) {
  const name = textField('名称', tag?.name ?? '', { maxlength: 20 });
  const color = swatchField(tag?.color ?? '');
  const close = openSheet({
    title: tag ? '编辑标签' : '新标签',
    body: [
      ...group('', [name.el]),
      ...group('颜色', [color.el]),
      ...(tag
        ? group('', [dangerButton('归档', async () => (close(), await setArchived(tag.id, true, stack)))])
        : []),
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
