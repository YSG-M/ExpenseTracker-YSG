// The bottom button of an edit sheet for accounts, categories, tags and participants:
// 删除 when no entry or setting uses the item (gone for good), else 停用 (hidden, old entries keep it).
import { call } from '../api.js';
import { dangerButton } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { h } from '../ui/dom.js';
import { group } from '../ui/fields.js';
import { t } from '../i18n.js';

/**
 * @param {string} path  list endpoint, e.g. '/api/tags'
 * @param {{ id: number, used?: boolean }} item
 * @param {() => void} close
 * @param {import('../ui/nav.js').Stack} stack
 */
function stopOrDeleteButton(path, item, close, stack) {
  const run = async (/** @type {() => Promise<unknown>} */ request, /** @type {string} */ done) => {
    await request();
    close();
    toast(done);
    stack.refresh();
  };
  return item.used === false
    ? dangerButton(t('删除'), () => run(() => call('DELETE', `${path}/${item.id}`), t('已删除')))
    : dangerButton(t('停用'), () =>
        run(() => call('POST', `${path}/${item.id}/archive`, { archived: true }), t('已停用')),
      );
}

/** The button and a line saying what it does; nothing for a new item. @param {string} path @param {{ id: number, used?: boolean } | null} item @param {() => void} close @param {import('../ui/nav.js').Stack} stack @returns {Node[]} */
export function stopOrDeleteRows(path, item, close, stack) {
  if (!item) return [];
  const note =
    item.used === false
      ? t('还没有账用过它，可以直接删除。')
      : t('已经有账用过它，只能停用：选的时候不再出现，以前的账照样显示。');
  return [
    ...group('', [stopOrDeleteButton(path, item, close, stack)]),
    h('p', { class: 'group-footer' }, note),
  ];
}
