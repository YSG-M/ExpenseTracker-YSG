// Session cache of the lists every screen needs. Views call refresh() after a change.
import { call } from './api.js';
import { lang } from './i18n.js';
import { displayName } from '../shared/presets.js';

/**
 * @typedef {{ id: number, kind: 'expense' | 'income', parent_id: number | null, name: string, icon: string, color: string, sort: number, archived: boolean, used?: boolean, preset_key?: string | null, stored_name?: string }} Category
 * @typedef {{ id: number, name: string, type: string, currency: string, opening_cents: number, icon: string, color: string, sort: number, archived: boolean, used?: boolean, preset_key?: string | null, stored_name?: string }} Account
 * @typedef {{ id: number, name: string, color: string, archived: boolean, used?: boolean }} Tag
 * @typedef {{ id: number, name: string, icon: string, color: string, sort: number, archived: boolean, used?: boolean, preset_key?: string | null, stored_name?: string }} Participant
 * @typedef {{ base_currency: string, cpf_rate: number, salary_category_id: number, cpf_category_id: number }} Settings
 */

export const store = {
  /** @type {Category[]} */ categories: [],
  /** @type {Account[]} */ accounts: [],
  /** @type {Tag[]} */ tags: [],
  /** @type {Participant[]} */ participants: [],
  /** @type {Settings} */ settings: {
    base_currency: 'SGD',
    cpf_rate: 0.2,
    salary_category_id: 0,
    cpf_category_id: 0,
  },
  baseLocked: false,
  /** @type {number[]} most-used categories, recent first */ recentCategoryIds: [],
};

/** @param {...('categories' | 'accounts' | 'tags' | 'participants' | 'settings')} parts none = all */
export async function refresh(...parts) {
  const want = parts.length ? parts : ['categories', 'accounts', 'tags', 'participants', 'settings'];
  await Promise.all(
    want.map(async (part) => {
      const data = await call('GET', `/api/${part}`);
      if (part === 'settings') {
        store.settings = data.settings;
        store.baseLocked = data.base_locked;
      } else {
        store[part] = part === 'tags' ? data[part] : data[part].map(localize);
      }
    }),
  );
}

/**
 * Built-in rows show their name in the chosen language; stored_name keeps what the database has.
 * @template {{ name: string, preset_key?: string | null }} T @param {T} row
 */
function localize(row) {
  return { ...row, stored_name: row.name, name: displayName(row, lang()) };
}

/**
 * The name an editor sends: the stored one when the user left the shown name as it was, so saving
 * a built-in row in the other language does not rename it.
 * @param {{ name: string, stored_name?: string } | null} item @param {string} typed
 */
export function nameToSave(item, typed) {
  return item && typed.trim() === item.name ? (item.stored_name ?? typed) : typed;
}

/** Top-level categories of a kind with their children, in display order. @param {'expense' | 'income'} kind */
export function categoryTree(kind, { archived = false } = {}) {
  const list = store.categories.filter((c) => c.kind === kind && c.archived === archived);
  const byParent = (/** @type {number | null} */ p) => list.filter((c) => c.parent_id === p);
  const tops = archived ? list : byParent(null);
  return tops.map((c) => ({ ...c, children: archived ? [] : byParent(c.id) }));
}

/** @param {number} id */
export function categoryName(id) {
  return store.categories.find((c) => c.id === id)?.name ?? '';
}

/** @template {{ id: number }} T @param {T[]} list @param {number | null | undefined} id @returns {T | undefined} */
export function byId(list, id) {
  return list.find((x) => x.id === id);
}

/** Latest entries for the home page; also refreshes the most-used categories. */
export async function loadRecent() {
  const data = await call('GET', '/api/transactions/recent');
  store.recentCategoryIds = data.recent_category_ids;
  return /** @type {any[]} */ (data.entries);
}
