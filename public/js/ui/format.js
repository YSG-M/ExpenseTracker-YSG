// Display helpers for dates and months, in the chosen language.
import { t, lang } from '../i18n.js';

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2026-12-08' → '12月8日 周二' / 'Tue 8 Dec' @param {string} date */
export function dayLabel(date) {
  const [y, m, d] = date.split('-').map(Number);
  const weekday = t(WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]);
  return lang() === 'en' ? `${weekday} ${d} ${MONTHS_EN[m - 1]}` : `${m}月${d}日 ${weekday}`;
}

/** '2026-12' → '2026年12月' / 'Dec 2026' @param {string} month */
export function monthLabel(month) {
  const [y, m] = month.split('-').map(Number);
  return lang() === 'en' ? `${MONTHS_EN[m - 1]} ${y}` : `${y}年${m}月`;
}

/** '2026-12' → '12月' / 'Dec', for chart ticks. @param {string} month */
export function shortMonth(month) {
  const m = Number(month.slice(5));
  return lang() === 'en' ? MONTHS_EN[m - 1] : `${m}月`;
}

/** Cents → '12.50' for editing. @param {number} cents */
export function centsToInput(cents) {
  return (cents / 100).toFixed(2).replace(/\.00$/, '');
}
