// 设置 tab: entry to categories and tags, base currency, CPF rules, log out.
import { call } from '../api.js';
import { store, refresh, categoryName } from '../store.js';
import { h } from '../ui/dom.js';
import { openSheet } from '../ui/sheet.js';
import { textField, selectField, group } from '../ui/fields.js';
import { toast } from '../ui/toast.js';
import { CURRENCIES } from '../../shared/currencies.js';
import { categoriesPage } from './settings-categories.js';
import { tagsPage } from './settings-tags.js';
import { participantsPage } from './settings-participants.js';
import { ratesPage } from './settings-rates.js';
import { budgetsPage } from './settings-budgets.js';
import { backupPage } from './settings-backup.js';

/** @param {string} label @param {string} detail @param {() => void} onclick */
const linkRow = (label, detail, onclick) =>
  h(
    'button',
    { type: 'button', class: 'row cell', onclick },
    h('span', { class: 'cell-main' }, label),
    h('span', { class: 'muted' }, detail),
    h('span', { class: 'chevron' }, '›'),
  );

/** @type {import('../ui/nav.js').Page} */
export const settingsPage = {
  title: '设置',
  async render(content, stack) {
    await refresh('settings', 'categories', 'tags');
    const s = store.settings;
    const activeCats = store.categories.filter((c) => !c.archived).length;
    content.append(
      ...group('', [
        linkRow('分类', `${activeCats} 个`, () => stack.push(categoriesPage)),
        linkRow('标签', `${store.tags.filter((t) => !t.archived).length} 个`, () => stack.push(tagsPage)),
        linkRow('参与者', `${store.participants.filter((p) => !p.archived).length} 人`, () =>
          stack.push(participantsPage),
        ),
        linkRow('预算', '', () => stack.push(budgetsPage)),
        linkRow('导出与备份', 'CSV / JSON', () => stack.push(backupPage)),
      ]),
      ...group('币种', [
        linkRow('主币种', `${s.base_currency} ${CURRENCIES[s.base_currency] ?? ''}`, () => editBase(stack)),
        linkRow('汇率', '自动更新', () => stack.push(ratesPage)),
      ]),
      h('p', { class: 'group-footer' }, '报表和预算都按主币种算。有记录以后就不能再改。'),
      ...group('工资与 CPF', [
        linkRow('CPF 比例', `${Math.round(s.cpf_rate * 10000) / 100}%`, () => editCpf(stack)),
        linkRow('工资分类', categoryName(s.salary_category_id), () => editCpf(stack)),
        linkRow('CPF 分类', categoryName(s.cpf_category_id), () => editCpf(stack)),
      ]),
      h('p', { class: 'group-footer' }, '记工资时填税前金额，系统会自动按比例生成一笔 CPF 支出。'),
      ...group('', [
        h('button', { type: 'button', class: 'row row-button danger', onclick: logout }, '退出登录'),
      ]),
    );
  },
};

/** @param {import('../ui/nav.js').Stack} stack */
function editBase(stack) {
  if (store.baseLocked) {
    toast('已经有记录了，不能再改主币种');
    return;
  }
  const base = selectField(
    '主币种',
    Object.entries(CURRENCIES).map(([value, label]) => ({ value, label: `${value} ${label}` })),
    store.settings.base_currency,
  );
  openSheet({
    title: '主币种',
    body: group('', [base.el]),
    async onSave() {
      await call('PUT', '/api/settings', { base_currency: base.value() });
      toast('已保存');
      stack.refresh();
    },
  });
}

/** @param {'expense' | 'income'} kind */
const categoryOptions = (kind) =>
  store.categories
    .filter((c) => c.kind === kind && !c.archived)
    .map((c) => ({ value: String(c.id), label: `${c.icon} ${c.name}` }));

/** @param {import('../ui/nav.js').Stack} stack */
function editCpf(stack) {
  const s = store.settings;
  const rate = textField('CPF 比例 %', String(Math.round(s.cpf_rate * 10000) / 100), {
    inputmode: 'decimal',
  });
  const salary = selectField('工资分类', categoryOptions('income'), String(s.salary_category_id));
  const cpf = selectField('CPF 分类', categoryOptions('expense'), String(s.cpf_category_id));
  openSheet({
    title: '工资与 CPF',
    body: [
      ...group('', [rate.el, salary.el, cpf.el]),
      h('p', { class: 'group-footer' }, '个人 CPF 缴费比例随年龄变化，55 岁以下一般是 20%。'),
    ],
    async onSave() {
      await call('PUT', '/api/settings', {
        cpf_rate_percent: Number(rate.value()),
        salary_category_id: Number(salary.value()),
        cpf_category_id: Number(cpf.value()),
      });
      toast('已保存');
      stack.refresh();
    },
  });
}

async function logout() {
  await call('POST', '/api/logout');
  location.reload();
}
