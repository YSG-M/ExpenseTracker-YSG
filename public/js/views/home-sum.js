// 首页「自选支出」: one saved sum under the month's expense, of chosen categories or of a budget's categories.
import { call } from '../api.js';
import { store } from '../store.js';
import { h } from '../ui/dom.js';
import { openSheet, dangerButton } from '../ui/sheet.js';
import { textField, selectField, segmented, checkList, group } from '../ui/fields.js';
import { toast } from '../ui/toast.js';
import { formatCents } from '../../shared/money.js';
import { categoryOptions } from './settings-budgets.js';
import { t } from '../i18n.js';

/** @typedef {{ name: string, budget_id: number | null, category_ids: number[] }} HomeSum */
/** @typedef {import('../ui/nav.js').Stack} Stack */

/**
 * The line under the hero amount: the saved sum (hidden with the others), or a link to set one up.
 * @param {string} month @param {Stack} stack @param {ReturnType<typeof import("../ui/reveal.js").revealer>} reveal
 */
export async function homeSumLine(month, stack, reveal) {
  /** @type {{ home_sum: HomeSum | null, cents: number | null }} */
  const data = await call('GET', `/api/home-sum?month=${month}`);
  const open = () => editHomeSum(data.home_sum, stack);
  if (!data.home_sum)
    return h(
      'button',
      { type: 'button', class: 'link-btn home-sum-add', onclick: open },
      t('＋ 自选支出合计'),
    );
  const cents = data.cents;
  const value =
    cents === null
      ? h('span', { class: 'home-sum-value' }, t('预算已不存在，点这里重选'), ' ›')
      : reveal.text(
          'home-sum-value',
          (show) => `${show(formatCents(cents, store.settings.base_currency))} ›`,
        );
  return h(
    'button',
    { type: 'button', class: 'home-sum', onclick: open },
    h('span', { class: 'muted small' }, data.home_sum.name),
    value,
  );
}

/** @param {HomeSum | null} current @param {Stack} stack */
async function editHomeSum(current, stack) {
  const { budgets } = await call('GET', '/api/budgets');
  const active = budgets.filter((/** @type {any} */ b) => !b.archived);
  let source = current?.budget_id ? 'budget' : 'categories';
  const name = textField(t('名称'), current?.name ?? t('生活支出'), { maxlength: 12 });
  const cats = checkList(categoryOptions(), current?.category_ids ?? []);
  const budget = selectField(
    t('预算'),
    active.map((/** @type {any} */ b) => ({ value: String(b.id), label: b.name })),
    String(current?.budget_id ?? active[0]?.id ?? ''),
  );
  const area = h('div');
  const draw = () =>
    area.replaceChildren(
      ...(source === 'budget'
        ? group('', [active.length ? budget.el : h('p', { class: 'row muted' }, t('还没有预算'))])
        : group(t('选上级分类就包括它的子分类'), cats.rows)),
    );
  const tabs = segmented(
    [
      { value: 'categories', label: t('选分类') },
      { value: 'budget', label: t('用预算') },
    ],
    source,
    (s) => ((source = s), draw()),
  );
  draw();
  const close = openSheet({
    title: t('自选支出合计'),
    body: [
      ...group('', [name.el]),
      tabs.el,
      area,
      h('p', { class: 'group-footer' }, t('用预算时，以后改了预算包含的分类，这里跟着变。')),
      ...(current
        ? group('', [
            dangerButton(t('不在首页显示'), async () => (close(), await save({ clear: true }, stack))),
          ])
        : []),
    ],
    async onSave() {
      const body =
        source === 'budget'
          ? { name: name.value(), budget_id: Number(budget.value()) || null }
          : { name: name.value(), category_ids: cats.value() };
      await save(body, stack);
    },
  });
}

/** @param {Record<string, unknown>} body @param {Stack} stack */
async function save(body, stack) {
  await call('PUT', '/api/home-sum', body);
  toast('已保存');
  stack.refresh();
}
