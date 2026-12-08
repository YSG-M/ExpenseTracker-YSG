// Settings endpoints: read and change base currency, CPF rate, salary/CPF categories.
import { json, readJson } from '../http.js';
import { parseSettings, cleanSettingsChange } from '../core/settings.js';
import { readSettings, writeSettings } from '../db/settings.js';
import { listCategories } from '../db/categories.js';
import { hasAnyTransaction } from '../db/transactions.js';

/** @typedef {import('../http.js').Ctx} Ctx */

/** @param {import('../config.js').D1Database} db */
async function snapshot(db) {
  return { settings: parseSettings(await readSettings(db)), base_locked: await hasAnyTransaction(db) };
}

/** @param {Ctx} ctx */
export async function get({ config }) {
  return json(await snapshot(config.db));
}

/** @param {Ctx} ctx */
export async function update({ request, config }) {
  const input = await readJson(request);
  const { settings: current, base_locked: hasEntries } = await snapshot(config.db);
  const categories = await listCategories(config.db);
  const categoryKind = (/** @type {number} */ id) => {
    const c = categories.find((x) => x.id === id && !x.archived);
    return c ? c.kind : null;
  };
  await writeSettings(config.db, cleanSettingsChange(input, { current, hasEntries, categoryKind }));
  return json(await snapshot(config.db));
}
