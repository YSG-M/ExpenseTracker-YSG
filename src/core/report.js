// Report shaping: period checks, category roll-up, summary figures, monthly trend. Pure.
import * as v from './validate.js';
import { addMonths, isMonth, monthRange } from '../../public/shared/period.js';

const MAX_YEARS = 20;
const MAX_TREND_MONTHS = 36;
const DAY_MS = 86400000;

/** @param {string} a @param {string} b inclusive day count from a to b */
function daysBetween(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS) + 1;
}

/** from / to / today from the query; at most 20 years. @param {URLSearchParams} p */
export function cleanPeriod(p) {
  const from = v.date(p.get('from'), '开始日期');
  const to = v.date(p.get('to'), '结束日期');
  const today = v.date(p.get('today'), '今天');
  if (from > to) throw new v.ValidationError('开始日期晚于结束日期');
  if (daysBetween(from, to) > MAX_YEARS * 366) throw new v.ValidationError('时间范围最多 20 年');
  return { from, to, today };
}

export const DAY_FILTERS = /** @type {const} */ (['all', 'weekday', 'weekend']);

/** all / weekday / weekend, default all. @param {string | null} value */
export function cleanDays(value) {
  return value ? v.oneOf(value, DAY_FILTERS, '日期筛选') : 'all';
}

/** end month and count for the trend. @param {URLSearchParams} p */
export function cleanTrend(p) {
  const end = p.get('end');
  if (!isMonth(end)) throw new v.ValidationError('月份不对');
  const months = Number(p.get('months') ?? 12);
  if (!Number.isInteger(months) || months < 1 || months > MAX_TREND_MONTHS)
    throw new v.ValidationError('月数不对');
  const start = addMonths(/** @type {string} */ (end), -(months - 1));
  return {
    end: /** @type {string} */ (end),
    months,
    from: monthRange(start).from,
    to: monthRange(/** @type {string} */ (end)).to,
  };
}

/**
 * Income, expense, balance, savings rate and daily average. Days count up to today when the
 * period has not ended yet, so a half-month is not averaged over 31 days.
 * @param {{ income: number, expense: number, cpf: number }} t @param {{ from: string, to: string, today: string }} period
 */
export function summarize(t, { from, to, today }) {
  const last = today < to ? today : to;
  const days = last < from ? 0 : daysBetween(from, last);
  const balance = t.income - t.expense - t.cpf; // CPF is not in hand (D09)
  return {
    income_cents: t.income,
    expense_cents: t.expense,
    balance_cents: balance,
    savings_rate: t.income > 0 ? Math.round((balance / t.income) * 1000) / 10 : null,
    days,
    daily_avg_cents: days > 0 ? Math.round(t.expense / days) : 0,
    cpf_cents: t.cpf,
  };
}

/**
 * Rolls expense per category up to top-level categories, children kept for drill-down.
 * Sorted by amount, percentages of the total.
 * @param {{ category_id: number, cents: number }[]} rows
 * @param {{ id: number, parent_id: number | null }[]} categories
 */
export function rollUp(rows, categories) {
  const parentOf = new Map(categories.map((c) => [c.id, c.parent_id]));
  const total = rows.reduce((s, r) => s + r.cents, 0);
  /** @type {Map<number, { id: number, cents: number, children: { id: number, cents: number }[] }>} */
  const tops = new Map();
  for (const r of rows) {
    const topId = parentOf.get(r.category_id) ?? r.category_id;
    const top = tops.get(topId) ?? { id: topId, cents: 0, children: [] };
    top.cents += r.cents;
    top.children.push({ id: r.category_id, cents: r.cents });
    tops.set(topId, top);
  }
  const pct = (/** @type {number} */ c) => (total > 0 ? Math.round((c / total) * 1000) / 10 : 0);
  return [...tops.values()]
    .map((t) => ({
      id: t.id,
      cents: t.cents,
      percent: pct(t.cents),
      children: t.children.sort((a, b) => b.cents - a.cents).map((c) => ({ ...c, percent: pct(c.cents) })),
    }))
    .sort((a, b) => b.cents - a.cents);
}

/**
 * One row per month from start to end, zeros where nothing was recorded.
 * @param {{ month: string, kind: string, cents: number }[]} rows @param {string} end @param {number} months
 */
export function trend(rows, end, months) {
  return Array.from({ length: months }, (_, i) => {
    const month = addMonths(end, i - (months - 1));
    const get = (/** @type {string} */ kind) =>
      rows.find((r) => r.month === month && r.kind === kind)?.cents ?? 0;
    const income = get('income');
    const expense = get('expense');
    return { month, income_cents: income, expense_cents: expense, net_cents: income - expense - get('cpf') };
  });
}
