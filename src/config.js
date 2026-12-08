// The one place that reads the Worker environment. Secrets come from Wrangler secrets / .dev.vars.

/**
 * @typedef {object} D1Result
 * @property {Record<string, any>[]} results
 * @property {{ last_row_id?: number, changes?: number }} meta
 *
 * @typedef {object} D1Statement
 * @property {(...values: unknown[]) => D1Statement} bind
 * @property {<T = Record<string, any>>() => Promise<T | null>} first
 * @property {() => Promise<D1Result>} all
 * @property {() => Promise<D1Result>} run
 *
 * @typedef {object} D1Database
 * @property {(sql: string) => D1Statement} prepare
 * @property {(statements: D1Statement[]) => Promise<D1Result[]>} batch
 *
 * @typedef {object} Env
 * @property {D1Database} DB
 * @property {{ fetch: (request: Request) => Promise<Response> }} ASSETS
 * @property {string} [APP_PASSWORD]
 * @property {string} [SESSION_SECRET]
 *
 * @typedef {object} Config
 * @property {D1Database} db
 * @property {string} appPassword
 * @property {string} sessionSecret
 */

const MIN_SECRET_LENGTH = 32;

/**
 * Validates the environment. Throws with the names of missing values only, never their content.
 * @param {Env} env
 * @returns {Config}
 */
export function loadConfig(env) {
  const missing = [];
  if (!env.DB) missing.push('DB binding');
  if (!env.APP_PASSWORD) missing.push('APP_PASSWORD');
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < MIN_SECRET_LENGTH) missing.push('SESSION_SECRET');
  if (missing.length) throw new Error(`Server not configured: ${missing.join(', ')}`);
  return {
    db: env.DB,
    appPassword: /** @type {string} */ (env.APP_PASSWORD),
    sessionSecret: /** @type {string} */ (env.SESSION_SECRET),
  };
}
