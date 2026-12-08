// Display helpers for dates and months (Chinese labels).

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/** '2026-12-08' → '12月8日 周二' @param {string} date */
export function dayLabel(date) {
  const [y, m, d] = date.split('-').map(Number);
  return `${m}月${d}日 ${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}`;
}

/** '2026-12' → '2026年12月' @param {string} month */
export function monthLabel(month) {
  const [y, m] = month.split('-').map(Number);
  return `${y}年${m}月`;
}

/** Cents → '12.50' for editing. @param {number} cents */
export function centsToInput(cents) {
  return (cents / 100).toFixed(2).replace(/\.00$/, '');
}
