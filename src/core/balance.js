// Account balances and net worth. Pure.
import { convertCents } from '../../public/shared/money.js';

/**
 * @param {{ id: number, opening_cents: number }[]} accounts
 * @param {{ id: number, delta: number }[]} deltas  per-account sums from the DB (may repeat ids)
 * @returns {Record<number, number>} account id → balance in the account's currency
 */
export function balances(accounts, deltas) {
  /** @type {Record<number, number>} */
  const out = Object.fromEntries(accounts.map((a) => [a.id, a.opening_cents]));
  for (const d of deltas) if (d.id in out) out[d.id] += d.delta;
  return out;
}

/**
 * Sum of active account balances in the base currency, at the latest known rates.
 * @param {{ id: number, currency: string, archived: boolean }[]} accounts
 * @param {Record<number, number>} byAccount
 * @param {(currency: string) => number | null} toBase base per 1 unit of currency
 */
export function netWorth(accounts, byAccount, toBase) {
  let total = 0;
  /** @type {string[]} */
  const missing = [];
  for (const a of accounts) {
    if (a.archived) continue;
    const rate = toBase(a.currency);
    if (rate === null) {
      if (!missing.includes(a.currency)) missing.push(a.currency);
      continue;
    }
    total += convertCents(byAccount[a.id] ?? 0, rate);
  }
  return { net_worth_cents: total, missing_rates: missing };
}
