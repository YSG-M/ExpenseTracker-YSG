// The route table: "METHOD /path" → handler. Paths may contain :id (positive integer).
import * as auth from './api/auth.js';
import * as accounts from './api/accounts.js';
import * as categories from './api/categories.js';
import * as tags from './api/tags.js';
import * as participants from './api/participants.js';
import * as settings from './api/settings.js';
import * as homeSum from './api/home-sum.js';
import * as transactions from './api/transactions.js';
import * as fx from './api/fx.js';
import * as budgets from './api/budgets.js';
import * as reports from './api/reports.js';
import * as backup from './api/backup.js';

/**
 * @typedef {import('./http.js').Handler} Handler
 * @typedef {{ method: string, pattern: string, handler: Handler, public?: boolean }} Route
 */

/** @type {Route[]} */
export const routes = [
  { method: 'POST', pattern: '/api/login', handler: auth.login, public: true },
  { method: 'POST', pattern: '/api/logout', handler: auth.logout, public: true },
  { method: 'GET', pattern: '/api/me', handler: auth.me },

  { method: 'GET', pattern: '/api/accounts', handler: accounts.list },
  { method: 'POST', pattern: '/api/accounts', handler: accounts.create },
  { method: 'GET', pattern: '/api/accounts/balances', handler: accounts.balances },
  { method: 'POST', pattern: '/api/accounts/sort', handler: accounts.sort },
  { method: 'PUT', pattern: '/api/accounts/:id', handler: accounts.update },
  { method: 'POST', pattern: '/api/accounts/:id/archive', handler: accounts.archive },
  { method: 'DELETE', pattern: '/api/accounts/:id', handler: accounts.remove },

  { method: 'GET', pattern: '/api/categories', handler: categories.list },
  { method: 'POST', pattern: '/api/categories', handler: categories.create },
  { method: 'POST', pattern: '/api/categories/sort', handler: categories.sort },
  { method: 'PUT', pattern: '/api/categories/:id', handler: categories.update },
  { method: 'POST', pattern: '/api/categories/:id/archive', handler: categories.archive },
  { method: 'DELETE', pattern: '/api/categories/:id', handler: categories.remove },
  { method: 'POST', pattern: '/api/categories/:id/merge', handler: categories.merge },

  { method: 'GET', pattern: '/api/tags', handler: tags.list },
  { method: 'POST', pattern: '/api/tags', handler: tags.create },
  { method: 'PUT', pattern: '/api/tags/:id', handler: tags.update },
  { method: 'POST', pattern: '/api/tags/:id/archive', handler: tags.archive },
  { method: 'DELETE', pattern: '/api/tags/:id', handler: tags.remove },

  { method: 'GET', pattern: '/api/participants', handler: participants.list },
  { method: 'POST', pattern: '/api/participants', handler: participants.create },
  { method: 'POST', pattern: '/api/participants/sort', handler: participants.sort },
  { method: 'PUT', pattern: '/api/participants/:id', handler: participants.update },
  { method: 'POST', pattern: '/api/participants/:id/archive', handler: participants.archive },
  { method: 'DELETE', pattern: '/api/participants/:id', handler: participants.remove },

  { method: 'GET', pattern: '/api/settings', handler: settings.get },
  { method: 'PUT', pattern: '/api/settings', handler: settings.update },
  { method: 'GET', pattern: '/api/home-sum', handler: homeSum.get },
  { method: 'PUT', pattern: '/api/home-sum', handler: homeSum.put },

  { method: 'GET', pattern: '/api/transactions', handler: transactions.list },
  { method: 'GET', pattern: '/api/transactions/recent', handler: transactions.recent },
  { method: 'POST', pattern: '/api/transactions', handler: transactions.create },
  { method: 'GET', pattern: '/api/transactions/:id', handler: transactions.get },
  { method: 'PUT', pattern: '/api/transactions/:id', handler: transactions.update },
  { method: 'DELETE', pattern: '/api/transactions/:id', handler: transactions.remove },
  { method: 'POST', pattern: '/api/transactions/:id/restore', handler: transactions.restore },

  { method: 'GET', pattern: '/api/fx/rate', handler: fx.rate },
  { method: 'GET', pattern: '/api/fx/rates', handler: fx.list },
  { method: 'POST', pattern: '/api/fx/rates', handler: fx.setManual },
  { method: 'POST', pattern: '/api/fx/update', handler: fx.updateNow },

  { method: 'GET', pattern: '/api/budgets', handler: budgets.list },
  { method: 'POST', pattern: '/api/budgets', handler: budgets.create },
  { method: 'GET', pattern: '/api/budgets/progress', handler: budgets.progress },
  { method: 'PUT', pattern: '/api/budgets/:id', handler: budgets.update },
  { method: 'POST', pattern: '/api/budgets/:id/archive', handler: budgets.archive },
  { method: 'POST', pattern: '/api/budgets/:id/month', handler: budgets.setMonth },
  { method: 'GET', pattern: '/api/budgets/:id/breakdown', handler: budgets.breakdown },

  { method: 'GET', pattern: '/api/reports/summary', handler: reports.summary },
  { method: 'GET', pattern: '/api/reports/trend', handler: reports.trend },

  { method: 'GET', pattern: '/api/export/csv', handler: backup.csv },
  { method: 'GET', pattern: '/api/backup', handler: backup.backup },
  { method: 'POST', pattern: '/api/backup/restore', handler: backup.restore },
];

/**
 * @param {string} method @param {string} path
 * @returns {{ route: Route, params: Record<string, number> } | null}
 */
export function matchRoute(method, path) {
  const parts = path.split('/');
  for (const route of routes) {
    if (route.method !== method) continue;
    const params = matchPattern(route.pattern.split('/'), parts);
    if (params) return { route, params };
  }
  return null;
}

/** @param {string[]} pattern @param {string[]} parts */
function matchPattern(pattern, parts) {
  if (pattern.length !== parts.length) return null;
  /** @type {Record<string, number>} */
  const params = {};
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i].startsWith(':')) {
      if (!/^[1-9]\d{0,15}$/.test(parts[i])) return null;
      params[pattern[i].slice(1)] = Number(parts[i]);
    } else if (pattern[i] !== parts[i]) {
      return null;
    }
  }
  return params;
}
