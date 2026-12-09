// 设置 › 预算: monthly budgets over chosen expense categories, with a one-month amount override.
import { call } from '../api.js';
import { store, categoryTree } from '../store.js';
import { h } from '../ui/dom.js';
import { openSheet, dangerButton } from '../ui/sheet.js';
import { textField, checkList, group } from '../ui/fields.js';
import { toast } from '../ui/toast.js';
import { centsToInput, monthLabel } from '../ui/format.js';
import { formatCents } from '../../shared/money.js';
import { localToday } from '../../shared/period.js';
import { budgetDetailPage } from './budget-detail.js';
import { t } from '../i18n.js';

/** @typedef {{ id: number, name: string, amount_cents: number, category_ids: number[], archived: boolean }} Budget */
/** @typedef {import('../ui/nav.js').Stack} Stack */

/** @type {import('../ui/nav.js').Page} */
export const budgetsPage = {
  title: t('预算'),
  action: { label: '＋', aria: t('添加预算'), run: (stack) => editBudget(null, new Map(), stack) },
  async render(content, stack) {
    const today = localToday();
    const [{ budgets }, progress] = await Promise.all([
      call('GET', '/api/budgets'),
      call('GET', `/api/budgets/progress?month=${today.slice(0, 7)}&today=${today}`),
    ]);
    /** @type {Map<number, number>} budget id → this month's amount when overridden */
    const overrides = new Map(
      progress.budgets.filter((p) => p.overridden).map((p) => [p.id, p.amount_cents]),
    );
    const active = budgets.filter((b) => !b.archived);
    const archived = budgets.filter((b) => b.archived);
    content.append(
      ...group(
        '',
        active.length
          ? active.map((b) => budgetRow(b, overrides, stack))
          : [h('p', { class: 'row muted' }, t('还没有预算'))],
      ),
      h(
        'p',
        { class: 'group-footer' },
        t(
          '每个预算按自然月（1 号起）算，只统计你选的支出分类；选了上级分类就包括它的子分类。点预算看各分类花了多少。',
        ),
      ),
      ...(archived.length
        ? group(
            t('已停用（点一下恢复）'),
            archived.map((b) =>
              h(
                'button',
                { type: 'button', class: 'row cell muted', onclick: () => setArchived(b.id, false, stack) },
                b.name,
              ),
            ),
          )
        : []),
    );
  },
};

/** @param {Budget} b @param {Map<number, number>} overrides @param {Stack} stack */
function budgetRow(b, overrides, stack) {
  const names = b.category_ids.map((id) => store.categories.find((c) => c.id === id)?.name).filter(Boolean);
  const base = store.settings.base_currency;
  const amount = overrides.has(b.id)
    ? t('本月 {amount}', { amount: formatCents(/** @type {number} */ (overrides.get(b.id)), base) })
    : formatCents(b.amount_cents, base);
  return h(
    'button',
    {
      type: 'button',
      class: 'row cell',
      onclick: () => stack.push(budgetDetailPage(b, (s) => editBudget(b, overrides, s))),
    },
    h(
      'span',
      { class: 'cell-main' },
      h('span', { class: 'cell-title' }, b.name),
      h('span', { class: 'cell-sub' }, names.join(', ')),
    ),
    h('span', { class: 'amount' }, amount),
  );
}

/** @param {number} id @param {boolean} archived @param {Stack} stack */
async function setArchived(id, archived, stack) {
  await call('POST', `/api/budgets/${id}/archive`, { archived });
  toast(archived ? t('已停用') : t('已恢复'));
  stack.refresh();
}

/** Expense categories as check rows, children indented. */
export function categoryOptions() {
  return categoryTree('expense').flatMap((c) => [
    { value: c.id, label: `${c.icon} ${c.name}` },
    ...c.children.map((x) => ({ value: x.id, label: `${x.icon} ${x.name}`, indent: true })),
  ]);
}

/** @param {Budget | null} b @param {Map<number, number>} overrides @param {Stack} stack */
function editBudget(b, overrides, stack) {
  const month = localToday().slice(0, 7);
  const name = textField(t('名称'), b?.name ?? '', { maxlength: 20, placeholder: t('如 生活费') });
  const amount = textField(
    t('每月 ({currency})', { currency: store.settings.base_currency }),
    b ? centsToInput(b.amount_cents) : '',
    {
      inputmode: 'decimal',
    },
  );
  const thisMonth = textField(
    t('{month}改为', { month: monthLabel(month) }),
    b && overrides.has(b.id) ? centsToInput(/** @type {number} */ (overrides.get(b.id))) : '',
    { inputmode: 'decimal', placeholder: t('不改就留空') },
  );
  const cats = checkList(categoryOptions(), b?.category_ids ?? []);
  const close = openSheet({
    title: b ? t('编辑预算') : t('新预算'),
    body: [
      ...group('', [name.el, amount.el]),
      ...group(t('包括哪些分类'), cats.rows),
      ...(b
        ? [
            ...group(t('只改这个月'), [thisMonth.el]),
            ...group('', [
              dangerButton(t('停用'), async () => (close(), await setArchived(b.id, true, stack))),
            ]),
          ]
        : []),
    ],
    async onSave() {
      const body = { name: name.value(), amount: amount.value(), category_ids: cats.value() };
      const saved = await call(b ? 'PUT' : 'POST', b ? `/api/budgets/${b.id}` : '/api/budgets', body);
      if (b)
        await call('POST', `/api/budgets/${saved.budget.id}/month`, {
          month,
          amount: thisMonth.value().trim() || null,
        });
      toast('已保存');
      stack.refresh();
    },
  });
}
