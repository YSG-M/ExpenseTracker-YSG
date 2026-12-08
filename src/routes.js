// The route table: "METHOD /path" → handler. Paths may contain :id (positive integer).
import * as auth from './api/auth.js';
import * as accounts from './api/accounts.js';
import * as categories from './api/categories.js';
import * as tags from './api/tags.js';
import * as settings from './api/settings.js';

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
  { method: 'POST', pattern: '/api/accounts/sort', handler: accounts.sort },
  { method: 'PUT', pattern: '/api/accounts/:id', handler: accounts.update },
  { method: 'POST', pattern: '/api/accounts/:id/archive', handler: accounts.archive },

  { method: 'GET', pattern: '/api/categories', handler: categories.list },
  { method: 'POST', pattern: '/api/categories', handler: categories.create },
  { method: 'POST', pattern: '/api/categories/sort', handler: categories.sort },
  { method: 'PUT', pattern: '/api/categories/:id', handler: categories.update },
  { method: 'POST', pattern: '/api/categories/:id/archive', handler: categories.archive },
  { method: 'POST', pattern: '/api/categories/:id/merge', handler: categories.merge },

  { method: 'GET', pattern: '/api/tags', handler: tags.list },
  { method: 'POST', pattern: '/api/tags', handler: tags.create },
  { method: 'PUT', pattern: '/api/tags/:id', handler: tags.update },
  { method: 'POST', pattern: '/api/tags/:id/archive', handler: tags.archive },

  { method: 'GET', pattern: '/api/settings', handler: settings.get },
  { method: 'PUT', pattern: '/api/settings', handler: settings.update },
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
