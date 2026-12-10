// Monthly income vs expense: paired columns on one axis, net as a thin line on the same axis
// (same unit, so no second axis). Hover / tap a month for its numbers; a table view sits below.
import { h } from '../ui/dom.js';
import { svg } from './svg.js';
import { attachTip } from './tooltip.js';
import { t } from '../i18n.js';
import { shortMonth } from '../ui/format.js';

/**
 * @typedef {{ month: string, income_cents: number, expense_cents: number, net_cents: number }} TrendMonth
 */

const W = 340;
const H = 180;
const PAD = { top: 10, right: 6, bottom: 22, left: 34 };

/** Compact axis label: 1200 → 1.2k. @param {number} cents */
function compact(cents) {
  const v = cents / 100;
  if (Math.abs(v) >= 1000) return `${Math.round(v / 100) / 10}k`;
  return String(Math.round(v));
}

/** A rounded-top column from y0 (baseline) up to y. */
function column(
  /** @type {number} */ x,
  /** @type {number} */ w,
  /** @type {number} */ y,
  /** @type {number} */ y0,
  /** @type {string} */ cls,
) {
  const r = Math.min(4, w / 2, Math.max(y0 - y, 0));
  const d = `M${x},${y0} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y0} Z`;
  return svg('path', { d, class: cls });
}

let chartCount = 0;

/** Index of the first month with any money, so the net line does not crawl along the axis before it. @param {TrendMonth[]} months */
function firstActive(months) {
  const i = months.findIndex((m) => m.income_cents || m.expense_cents || m.net_cents);
  return i === -1 ? months.length : i;
}

/** Grid lines with labels at max, middle and min, plus the zero axis. */
function axes(
  /** @type {SVGElement} */ root,
  /** @type {number} */ max,
  /** @type {number} */ min,
  /** @type {(v: number) => number} */ y,
) {
  for (const v of [max, (max + min) / 2, min]) {
    root.append(
      svg('line', { x1: PAD.left, x2: W - PAD.right, y1: y(v), y2: y(v), class: 'grid' }),
      svg('text', { x: PAD.left - 6, y: y(v) + 3, 'text-anchor': 'end', class: 'tick' }, compact(v)),
    );
  }
  root.append(svg('line', { x1: PAD.left, x2: W - PAD.right, y1: y(0), y2: y(0), class: 'axis' }));
}

/**
 * The net line from the first active month: soft area to zero, round joins and caps, a dot per
 * month (the last one filled) so the line reads as data points rather than a stray stroke.
 * @param {SVGElement} root @param {[number, number][]} pts @param {number} y0
 */
function netLine(root, pts, y0) {
  if (!pts.length) return;
  const id = `trend-net-${++chartCount}`;
  const gradient = svg('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 });
  gradient.append(
    svg('stop', { offset: '0%', class: 'net-stop-top' }),
    svg('stop', { offset: '100%', class: 'net-stop-bottom' }),
  );
  const defs = svg('defs');
  defs.append(gradient);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
  const [firstX] = pts[0];
  const [lastX] = pts[pts.length - 1];
  root.append(
    defs,
    svg('path', { d: `${line} L${lastX},${y0} L${firstX},${y0} Z`, fill: `url(#${id})`, class: 'net-area' }),
    svg('path', { d: line, class: 'net' }),
    ...pts.map(([x, y], i) =>
      svg('circle', {
        cx: x,
        cy: y,
        r: i === pts.length - 1 ? 3.5 : 2.5,
        class: i === pts.length - 1 ? 'net-dot last' : 'net-dot',
      }),
    ),
  );
}

/**
 * @param {TrendMonth[]} months @param {(cents: number) => string} fmt
 * @returns {HTMLElement}
 */
export function trendChart(months, fmt) {
  const values = months.flatMap((m) => [m.income_cents, m.expense_cents, m.net_cents]);
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const plotH = H - PAD.top - PAD.bottom;
  const y = (/** @type {number} */ v) => PAD.top + ((max - v) / (max - min)) * plotH;
  const slot = (W - PAD.left - PAD.right) / months.length;
  const barW = Math.max(Math.min((slot - 8) / 2, 12), 2);
  const root = svg('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: 'trend',
    role: 'img',
    'aria-label': t('近几个月收入和支出'),
  });
  axes(root, max, min, y);

  const hits = months.map((m, i) => {
    const x0 = PAD.left + i * slot + (slot - (barW * 2 + 2)) / 2;
    root.append(
      column(x0, barW, y(m.income_cents), y(0), 'col income'),
      column(x0 + barW + 2, barW, y(m.expense_cents), y(0), 'col expense'),
    );
    if ((months.length - 1 - i) % 2 === 0 || months.length <= 6) {
      root.append(
        svg(
          'text',
          { x: PAD.left + (i + 0.5) * slot, y: H - 6, 'text-anchor': 'middle', class: 'tick' },
          shortMonth(m.month),
        ),
      );
    }
    const hit = svg('rect', { x: PAD.left + i * slot, y: PAD.top, width: slot, height: plotH, class: 'hit' });
    attachTip(hit, () => [
      m.month,
      t('收入 {amount}', { amount: fmt(m.income_cents) }),
      t('支出 {amount}', { amount: fmt(m.expense_cents) }),
      t('结余 {amount}', { amount: fmt(m.net_cents) }),
    ]);
    return hit;
  });
  const from = firstActive(months);
  netLine(
    root,
    months.slice(from).map((m, i) => [PAD.left + (from + i + 0.5) * slot, y(m.net_cents)]),
    y(0),
  );
  root.append(...hits);

  return h('div', { class: 'trend-wrap' }, legend(), root, table(months, fmt));
}

function legend() {
  const item = (/** @type {string} */ cls, /** @type {string} */ label) =>
    h('span', { class: 'legend-item' }, h('span', { class: `swatch-key ${cls}` }), label);
  return h(
    'div',
    { class: 'legend' },
    item('income', t('收入')),
    item('expense', t('支出')),
    item('net', t('结余')),
  );
}

/** The numbers behind the chart. @param {TrendMonth[]} months @param {(cents: number) => string} fmt */
function table(months, fmt) {
  const row = (/** @type {string[]} */ cells, /** @type {string} */ tag) =>
    h('tr', null, ...cells.map((c) => h(tag, null, c)));
  return h(
    'details',
    { class: 'table-view' },
    h('summary', null, t('查看数字')),
    h(
      'table',
      null,
      h('thead', null, row([t('月份'), t('收入'), t('支出'), t('结余')], 'th')),
      h(
        'tbody',
        null,
        ...[...months]
          .reverse()
          .map((m) => row([m.month, fmt(m.income_cents), fmt(m.expense_cents), fmt(m.net_cents)], 'td')),
      ),
    ),
  );
}
