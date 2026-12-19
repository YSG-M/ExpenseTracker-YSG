// 设置 tab: entry to categories and tags, base currency, CPF rules, log out.
import { icon } from '../ui/art.js';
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
import { t, lang, setLang, LANG_NAMES } from '../i18n.js';
import { revealSeconds, setRevealSeconds, cleanSeconds } from '../ui/reveal.js';
import { accountSelect } from './entry-parts.js';

/** @param {Parameters<typeof icon>[0]} symbol @param {string} label @param {string} detail @param {() => void} onclick */
const linkRow = (symbol, label, detail, onclick) =>
  h(
    'button',
    { type: 'button', class: 'row cell', onclick },
    icon(symbol),
    h('span', { class: 'cell-main' }, label),
    h('span', { class: 'muted' }, detail),
    h('span', { class: 'chevron' }, '›'),
  );

/** @type {import('../ui/nav.js').Page} */
export const settingsPage = {
  title: t('设置'),
  async render(content, stack) {
    await refresh('settings', 'categories', 'tags');
    const s = store.settings;
    const activeCats = store.categories.filter((c) => !c.archived).length;
    content.append(
      ...group(t('账本管理'), [
        linkRow('categories', t('分类'), t('{count} 个', { count: activeCats }), () =>
          stack.push(categoriesPage),
        ),
        linkRow(
          'tags',
          t('标签'),
          t('{count} 个', { count: store.tags.filter((tag) => !tag.archived).length }),
          () => stack.push(tagsPage),
        ),
        linkRow(
          'people',
          t('参与者'),
          t('{count} 人', { count: store.participants.filter((p) => !p.archived).length }),
          () => stack.push(participantsPage),
        ),
        linkRow('budget', t('预算'), '', () => stack.push(budgetsPage)),
        linkRow('backup', t('导出与备份'), 'CSV / JSON', () => stack.push(backupPage)),
      ]),
      ...group(t('币种'), [
        linkRow('accounts', t('主币种'), `${s.base_currency} ${t(CURRENCIES[s.base_currency] ?? '')}`, () =>
          editBase(stack),
        ),
        linkRow('exchange', t('汇率'), t('自动更新'), () => stack.push(ratesPage)),
      ]),
      h('p', { class: 'group-footer' }, t('报表和预算都按主币种算。有记录以后就不能再改。')),
      ...group(t('工资与公积金'), [
        linkRow('budget', t('公积金比例'), `${Math.round(s.cpf_rate * 10000) / 100}%`, () => editCpf(stack)),
        linkRow('reports', t('工资分类'), categoryName(s.salary_category_id), () => editCpf(stack)),
        linkRow(
          'accounts',
          t('公积金账户'),
          store.accounts.find((a) => a.id === s.cpf_account_id)?.name ?? '',
          () => editCpf(stack),
        ),
      ]),
      h(
        'p',
        { class: 'group-footer' },
        t('记工资时填税前金额，系统会自动按比例把公积金（CPF）转到公积金账户，不算支出。'),
      ),
      ...group(t('这台设备'), [
        linkRow('language', t('语言'), LANG_NAMES[lang()], pickLanguage),
        linkRow('eye', t('金额自动隐藏'), t('{n} 秒后', { n: revealSeconds() }), () => editReveal(stack)),
      ]),
      h(
        'p',
        { class: 'group-footer' },
        t('首页金额默认显示成 ****，点一下金额那块就显示，过这么多秒自动隐藏。'),
      ),
      ...group('', [
        h('button', { type: 'button', class: 'row row-button danger', onclick: logout }, t('退出登录')),
      ]),
    );
  },
};

/** How long home amounts stay visible after tapping the eye. @param {import('../ui/nav.js').Stack} stack */
function editReveal(stack) {
  const seconds = textField(t('秒数'), String(revealSeconds()), { inputmode: 'numeric' });
  openSheet({
    title: t('金额自动隐藏'),
    body: [...group('', [seconds.el]), h('p', { class: 'group-footer' }, t('最少 1 秒，最多 3600 秒。'))],
    onSave() {
      const n = cleanSeconds(seconds.value());
      if (n === null) throw new Error(t('请填 1 到 3600 之间的整数'));
      setRevealSeconds(n);
      toast(t('已保存'));
      stack.refresh();
    },
  });
}

/** Switching reloads the page in the new language; the login stays. */
function pickLanguage() {
  const choose = (/** @type {'zh' | 'en'} */ next) => {
    setLang(next);
    location.reload();
  };
  openSheet({
    title: t('语言'),
    body: group(
      '',
      /** @type {const} */ (['zh', 'en']).map((code) =>
        h(
          'button',
          {
            type: 'button',
            class: 'row cell',
            'aria-pressed': String(code === lang()),
            onclick: () => choose(code),
          },
          h('span', { class: 'cell-main' }, LANG_NAMES[code]),
          code === lang() ? h('span', { class: 'muted' }, '✓') : null,
        ),
      ),
    ),
  });
}

/** @param {import('../ui/nav.js').Stack} stack */
function editBase(stack) {
  if (store.baseLocked) {
    toast('已经有记录了，不能再改主币种');
    return;
  }
  const base = selectField(
    t('主币种'),
    Object.entries(CURRENCIES).map(([value, label]) => ({ value, label: `${value} ${t(label)}` })),
    store.settings.base_currency,
  );
  openSheet({
    title: t('主币种'),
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
  const rate = textField(t('公积金比例 %'), String(Math.round(s.cpf_rate * 10000) / 100), {
    inputmode: 'decimal',
  });
  const salary = selectField(t('工资分类'), categoryOptions('income'), String(s.salary_category_id));
  const cpf = accountSelect(t('公积金账户'), s.cpf_account_id);
  openSheet({
    title: t('工资与公积金'),
    body: [
      ...group('', [rate.el, salary.el, cpf.el]),
      h('p', { class: 'group-footer' }, t('个人公积金（CPF）缴费比例随年龄变化，55 岁以下一般是 20%。')),
    ],
    async onSave() {
      await call('PUT', '/api/settings', {
        cpf_rate_percent: Number(rate.value()),
        salary_category_id: Number(salary.value()),
        cpf_account_id: Number(cpf.value()),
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
