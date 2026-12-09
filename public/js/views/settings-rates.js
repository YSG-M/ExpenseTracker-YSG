// 设置 › 汇率: last download, update now, latest rate per currency, add a manual rate.
import { call } from '../api.js';
import { store } from '../store.js';
import { h } from '../ui/dom.js';
import { openSheet } from '../ui/sheet.js';
import { textField, selectField, group } from '../ui/fields.js';
import { toast } from '../ui/toast.js';
import { dayLabel } from '../ui/format.js';
import { CURRENCIES } from '../../shared/currencies.js';
import { localToday } from '../../shared/period.js';
import { clearRates } from './entry-rate.js';
import { t } from '../i18n.js';

/**
 * @typedef {{ base: string, latest_date: string | null, checked_at: number | null, error: string,
 *   rates: { currency: string, to_base: number, date: string, source: string }[] }} RatesPage
 */

/** @type {import('../ui/nav.js').Page} */
export const ratesPage = {
  title: t('汇率'),
  action: { label: '＋', aria: t('手填汇率'), run: (stack) => addManual(stack) },
  async render(content, stack) {
    /** @type {RatesPage} */
    const data = await call('GET', '/api/fx/rates');
    content.append(...status(data, stack), ...rateList(data));
  },
};

/** @param {RatesPage} data @param {import('../ui/nav.js').Stack} stack */
function status(data, stack) {
  const checked = data.checked_at
    ? new Date(data.checked_at).toLocaleString('zh-CN', { hour12: false })
    : t('还没有');
  const update = h('button', { type: 'button', class: 'row row-button' }, t('立即更新'));
  update.addEventListener('click', async () => {
    update.setAttribute('disabled', '');
    update.textContent = t('正在更新…');
    const result = await call('POST', '/api/fx/update');
    clearRates();
    toast(result.error ? t('更新失败') : t('已更新'));
    stack.refresh();
  });
  return [
    ...group(t('自动更新'), [
      h(
        'div',
        { class: 'row' },
        h('span', { class: 'cell-main' }, t('最新汇率日期')),
        h('span', { class: 'muted' }, data.latest_date ? dayLabel(data.latest_date) : '—'),
      ),
      h(
        'div',
        { class: 'row' },
        h('span', { class: 'cell-main' }, t('上次检查')),
        h('span', { class: 'muted' }, checked),
      ),
      ...(data.error
        ? [h('div', { class: 'row danger small' }, t('上次失败：{error}', { error: data.error }))]
        : []),
      update,
    ]),
    h(
      'p',
      { class: 'group-footer' },
      t('每天自动从欧洲央行（Frankfurter）取一次，周末和假日用前一个工作日的汇率。手填的汇率不会被覆盖。'),
    ),
  ];
}

/** @param {RatesPage} data */
function rateList(data) {
  if (!data.rates.length) return [h('p', { class: 'empty muted' }, t('还没有汇率'))];
  const rows = data.rates
    .sort((a, b) => a.currency.localeCompare(b.currency))
    .map((r) =>
      h(
        'div',
        { class: 'row' },
        h(
          'span',
          { class: 'cell-main' },
          h('span', { class: 'cell-title' }, `${r.currency} ${t(CURRENCIES[r.currency] ?? '')}`),
          h(
            'span',
            { class: 'cell-sub' },
            [r.date, r.source === 'manual' ? t('手填') : t('央行')].join(' · '),
          ),
        ),
        h('span', { class: 'amount' }, `1 ${r.currency} = ${r.to_base.toPrecision(5)} ${data.base}`),
      ),
    );
  return group(t('最新汇率（对 {base}）', { base: data.base }), rows);
}

/** @param {import('../ui/nav.js').Stack} stack */
function addManual(stack) {
  const base = store.settings.base_currency;
  const options = Object.entries(CURRENCIES)
    .filter(([code]) => code !== base)
    .map(([value, label]) => ({ value, label: `${value} ${t(label)}` }));
  const currency = selectField(t('币种'), options, 'CNY');
  const date = textField(t('日期'), localToday(), { type: 'date' });
  const rate = textField(t('1 单位 = ? {base}', { base }), '', { inputmode: 'decimal' });
  openSheet({
    title: t('手填汇率'),
    body: [
      ...group('', [currency.el, date.el, rate.el]),
      h(
        'p',
        { class: 'group-footer' },
        t('例如 1 CNY = 0.19 {base}。只影响之后保存的记录，已保存的不变。', { base }),
      ),
    ],
    async onSave() {
      await call('POST', '/api/fx/rates', {
        currency: currency.value(),
        date: date.value(),
        rate: rate.value(),
      });
      clearRates();
      toast('已保存');
      stack.refresh();
    },
  });
}
