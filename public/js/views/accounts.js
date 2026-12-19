// 账户 tab: accounts with opening balances (real balances arrive with entries in S2), add / edit / archive / reorder.
import { landscape } from '../ui/art.js';
import { call } from '../api.js';
import { store, refresh, nameToSave } from '../store.js';
import { h, badge } from '../ui/dom.js';
import { openSheet } from '../ui/sheet.js';
import { textField, selectField, swatchField, group } from '../ui/fields.js';
import { moveButtons } from '../ui/reorder.js';
import { toast } from '../ui/toast.js';
import { formatCents } from '../../shared/money.js';
import { CURRENCIES } from '../../shared/currencies.js';
import { recordsPage } from './records.js';
import { stopOrDeleteRows } from './catalog-actions.js';
import { iconField } from '../ui/icon-field.js';
import { t } from '../i18n.js';

const ACCOUNT_TYPES = {
  cash: t('现金'),
  bank: t('银行卡'),
  credit: t('信用卡'),
  cpf: t('公积金'),
  other: t('其他'),
};
let reordering = false;

/** @type {import('../ui/nav.js').Page} */
export const accountsPage = {
  title: t('账户'),
  action: { label: '＋', aria: t('添加账户'), run: (stack) => editAccount(null, stack) },
  async render(content, stack) {
    const [, bal] = await Promise.all([refresh('accounts'), call('GET', '/api/accounts/balances')]);
    const active = store.accounts.filter((a) => !a.archived);
    const ids = active.map((a) => a.id);
    const rows = active.map((a, i) =>
      h(
        'button',
        { type: 'button', class: 'row cell', onclick: () => openAccount(a, stack) },
        badge(a.icon, a.color),
        h(
          'span',
          { class: 'cell-main' },
          h('span', { class: 'cell-title' }, a.name),
          h('span', { class: 'cell-sub' }, `${ACCOUNT_TYPES[a.type]} · ${a.currency}`),
        ),
        reordering
          ? moveButtons(ids, i, (next) => saveOrder(next, stack))
          : h('span', { class: 'amount' }, formatCents(bal.balances[a.id] ?? 0, a.currency)),
      ),
    );
    content.append(
      netWorthCard(bal),
      ...group('', rows.length ? rows : [h('p', { class: 'row muted' }, t('还没有账户'))]),
      h(
        'button',
        { type: 'button', class: 'link-btn', onclick: () => ((reordering = !reordering), stack.refresh()) },
        reordering ? t('完成排序') : t('调整顺序'),
      ),
      h('p', { class: 'group-footer' }, t('点账户看它的明细，在明细页右上角可以编辑账户。')),
      ...archivedGroup(stack),
    );
  },
};

/** @param {{ net_worth_cents: number, base_currency: string, missing_rates: string[] }} bal */
function netWorthCard(bal) {
  return h(
    'div',
    { class: 'hero group' },
    landscape(),
    h('span', { class: 'muted small' }, t('净资产')),
    h('span', { class: 'hero-amount' }, formatCents(bal.net_worth_cents, bal.base_currency)),
    bal.missing_rates.length
      ? h(
          'span',
          { class: 'muted small' },
          t('不含 {list}（缺汇率）', { list: bal.missing_rates.join(', ') }),
        )
      : null,
  );
}

/** Opens the account's entries; its nav button edits the account. @param {import('../store.js').Account} a @param {import('../ui/nav.js').Stack} stack */
function openAccount(a, stack) {
  const page = recordsPage({ title: a.name, filters: { account: String(a.id) } });
  stack.push({ ...page, action: { label: t('编辑'), run: (s) => editAccount(a, s) } });
}

/** @param {number[]} ids @param {import('../ui/nav.js').Stack} stack */
async function saveOrder(ids, stack) {
  await call('POST', '/api/accounts/sort', { ids });
  stack.refresh();
}

/** @param {import('../ui/nav.js').Stack} stack */
function archivedGroup(stack) {
  const archived = store.accounts.filter((a) => a.archived);
  if (!archived.length) return [];
  return group(
    t('已停用（点一下恢复）'),
    archived.map((a) =>
      h(
        'button',
        { type: 'button', class: 'row cell muted', onclick: () => setArchived(a.id, false, stack) },
        badge(a.icon, a.color),
        a.name,
      ),
    ),
  );
}

/** @param {number} id @param {boolean} archived @param {import('../ui/nav.js').Stack} stack */
async function setArchived(id, archived, stack) {
  await call('POST', `/api/accounts/${id}/archive`, { archived });
  toast(archived ? t('已停用') : t('已恢复'));
  stack.refresh();
}

/** Form values for an existing account, or the defaults for a new one. @param {import('../store.js').Account | null} account */
function formValues(account) {
  if (!account)
    return {
      name: '',
      icon: '',
      type: 'bank',
      currency: store.settings.base_currency,
      opening: '0',
      color: '',
    };
  return { ...account, opening: (account.opening_cents / 100).toFixed(2) };
}

/** @param {import('../store.js').Account | null} account @param {import('../ui/nav.js').Stack} stack */
function editAccount(account, stack) {
  const values = formValues(account);
  const name = textField(t('名称'), values.name, { maxlength: 20 });
  const icon = iconField(values.icon, t('一个表情，如 🏦'));
  const type = selectField(
    t('类型'),
    Object.entries(ACCOUNT_TYPES).map(([value, label]) => ({ value, label })),
    values.type,
  );
  const currency = selectField(
    t('币种'),
    Object.entries(CURRENCIES).map(([value, label]) => ({ value, label: `${value} ${t(label)}` })),
    values.currency,
  );
  const opening = textField(t('初始余额'), values.opening, {
    inputmode: 'decimal',
  });
  const color = swatchField(values.color);
  const close = openSheet({
    title: account ? t('编辑账户') : t('新账户'),
    body: [
      ...group('', [name.el, icon.el, type.el, currency.el, opening.el]),
      ...group(t('选个图标'), [icon.picker]),
      ...group(t('颜色'), [color.el]),
      h('p', { class: 'group-footer' }, t('信用卡欠款可填负数，如 -300。账户有记录后不能再改币种。')),
      ...stopOrDeleteRows('/api/accounts', account, () => close(), stack),
    ],
    async onSave() {
      const body = {
        name: nameToSave(account, name.value()),
        icon: icon.value(),
        type: type.value(),
        currency: currency.value(),
        opening: opening.value(),
        color: color.value(),
      };
      await call(account ? 'PUT' : 'POST', account ? `/api/accounts/${account.id}` : '/api/accounts', body);
      toast('已保存');
      stack.refresh();
    },
  });
}
