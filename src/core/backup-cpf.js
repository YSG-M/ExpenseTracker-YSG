// Brings a backup from before D09 (version < 4) up to date: the automatic CPF rows become transfers
// to the CPF account and settings point at that account. Pure.
// Twin: migrations/0007_cpf_transfer.sql does the same to a live database; keep the two in step.

/** @typedef {Record<string, Record<string, any>[]>} Tables */

/** Largest value of a column, 0 for none (no spread: a file may hold many rows). @param {Record<string, any>[]} rows @param {string} key */
const highest = (rows, key) => rows.reduce((max, r) => Math.max(max, r[key]), 0);

/** The CPF account the settings will point at, added to the tables when none is active. @param {Tables} t */
function cpfAccount(t) {
  const base = t.settings.find((s) => s.key === 'base_currency')?.value || 'SGD';
  const active = t.accounts
    .filter((a) => a.type === 'cpf' && !a.archived)
    .sort((a, b) => a.sort - b.sort || a.id - b.id);
  if (active.length) return active[0];
  const account = {
    id: highest(t.accounts, 'id') + 1,
    name: 'CPF',
    type: 'cpf',
    currency: base,
    opening_cents: 0,
    icon: '🏛️',
    color: '#5856D6',
    sort: highest(t.accounts, 'sort') + 1,
    archived: 0,
    created_at: 0,
    preset_key: null,
  };
  t.accounts.push(account);
  return account;
}

/**
 * The CPF part in the CPF account's currency: an amount already in that currency, otherwise the
 * base amount at the latest stored rate on or before the day (1 base = rate quote).
 * @param {Record<string, any>} row @param {Record<string, any>} cpf @param {Tables} t @param {string} base
 */
function toAmount(row, cpf, t, base) {
  if (cpf.currency === row.currency) return row.amount_cents;
  if (cpf.currency === base) return row.base_cents;
  if (cpf.currency === t.accounts.find((a) => a.id === row.account_id)?.currency) return row.account_cents;
  const rate = t.fx_rates
    .filter((f) => f.base === base && f.quote === cpf.currency && f.date <= row.occurred_on)
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0]?.rate;
  return rate ? Math.round(row.base_cents * rate) : row.base_cents;
}

/** Rewrites the tables in place. @param {Tables} t @returns {Tables} */
export function upgradeCpf(t) {
  const base = t.settings.find((s) => s.key === 'base_currency')?.value || 'SGD';
  const cpf = cpfAccount(t);
  t.settings = [
    ...t.settings.filter((s) => s.key !== 'cpf_category_id' && s.key !== 'cpf_account_id'),
    { key: 'cpf_account_id', value: String(cpf.id) },
  ];
  const twins = new Set();
  for (const row of t.transactions) {
    if (row.linked_id === null) continue;
    twins.add(row.id);
    Object.assign(row, {
      kind: 'transfer',
      category_id: null,
      to_account_id: cpf.id,
      to_amount_cents: toAmount(row, cpf, t, base),
    });
  }
  t.transaction_participants = t.transaction_participants.filter((x) => !twins.has(x.transaction_id));
  t.transaction_tags = t.transaction_tags.filter((x) => !twins.has(x.transaction_id));
  return t;
}
