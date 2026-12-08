// Exchange-rate source: api.frankfurter.dev (ECB reference rates, free, no key). Only the base
// currency code and a date are sent. The response is untrusted and validated by core/fx.js.

const ORIGIN = 'https://api.frankfurter.dev/v1';
const TIMEOUT_MS = 5000;

/**
 * Fetches all rates for `base`, either the latest or those of a past date (the source answers
 * with the last business day on or before it).
 * @param {string} base 3-letter code, already validated
 * @param {string | null} date 'YYYY-MM-DD' already validated, or null for latest
 * @param {typeof fetch} [fetchFn]
 * @returns {Promise<unknown>} parsed JSON
 */
export async function fetchRates(base, date, fetchFn = fetch) {
  const url = `${ORIGIN}/${date ?? 'latest'}?base=${encodeURIComponent(base)}`;
  const res = await fetchFn(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`rates source answered HTTP ${res.status}`);
  return res.json();
}
