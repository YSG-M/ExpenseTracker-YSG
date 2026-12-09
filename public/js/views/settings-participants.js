// 设置 › 参与者: who took part in an entry (names only, not logins). Add, edit, reorder, delete or stop / restore.
import { call } from '../api.js';
import { store, refresh, nameToSave } from '../store.js';
import { h, badge } from '../ui/dom.js';
import { openSheet } from '../ui/sheet.js';
import { textField, swatchField, group } from '../ui/fields.js';
import { moveButtons } from '../ui/reorder.js';
import { toast } from '../ui/toast.js';
import { stopOrDeleteRows } from './catalog-actions.js';
import { iconField } from '../ui/icon-field.js';
import { t } from '../i18n.js';

/** @typedef {import('../store.js').Participant} Participant */
/** @typedef {import('../ui/nav.js').Stack} Stack */

/** @param {Participant} p */
const avatar = (p) => badge(p.icon || p.name.slice(0, 1), p.color);

/** @type {import('../ui/nav.js').Page} */
export const participantsPage = {
  title: t('参与者'),
  action: { label: '＋', aria: t('添加参与者'), run: (stack) => editParticipant(null, stack) },
  async render(content, stack) {
    await refresh('participants');
    const active = store.participants.filter((p) => !p.archived);
    const archived = store.participants.filter((p) => p.archived);
    const ids = active.map((p) => p.id);
    const rows = active.map((p, i) =>
      h(
        'button',
        { type: 'button', class: 'row cell', onclick: () => editParticipant(p, stack) },
        avatar(p),
        h('span', { class: 'cell-main' }, p.name, i === 0 ? h('span', { class: 'chip' }, t('默认')) : null),
        moveButtons(ids, i, (next) => saveOrder(next, stack)),
      ),
    );
    content.append(
      ...group('', rows.length ? rows : [h('p', { class: 'row muted' }, t('还没有参与者'))]),
      h(
        'p',
        { class: 'group-footer' },
        t('记一笔时默认选中排第一的人。只是记录，不会分摊金额，也不需要登录。'),
      ),
      ...(archived.length
        ? group(
            t('已停用（点一下恢复）'),
            archived.map((p) =>
              h(
                'button',
                { type: 'button', class: 'row cell muted', onclick: () => setArchived(p.id, false, stack) },
                avatar(p),
                p.name,
              ),
            ),
          )
        : []),
    );
  },
};

/** @param {number[]} ids @param {Stack} stack */
async function saveOrder(ids, stack) {
  await call('POST', '/api/participants/sort', { ids });
  stack.refresh();
}

/** @param {number} id @param {boolean} archived @param {Stack} stack */
async function setArchived(id, archived, stack) {
  await call('POST', `/api/participants/${id}/archive`, { archived });
  toast(archived ? t('已停用') : t('已恢复'));
  stack.refresh();
}

/** @param {Participant | null} p @param {Stack} stack */
function editParticipant(p, stack) {
  const name = textField(t('名称'), p?.name ?? '', { maxlength: 20, placeholder: t('如 老婆、孩子、朋友A') });
  const icon = iconField(p?.icon ?? '', t('一个表情，如 👩'));
  const color = swatchField(p?.color ?? '');
  const close = openSheet({
    title: p ? t('编辑参与者') : t('新参与者'),
    body: [
      ...group('', [name.el, icon.el]),
      ...group(t('选个图标'), [icon.picker]),
      ...group(t('颜色'), [color.el]),
      ...stopOrDeleteRows('/api/participants', p, () => close(), stack),
    ],
    async onSave() {
      await call(p ? 'PUT' : 'POST', p ? `/api/participants/${p.id}` : '/api/participants', {
        name: nameToSave(p, name.value()),
        icon: icon.value(),
        color: color.value(),
      });
      toast('已保存');
      stack.refresh();
    },
  });
}
