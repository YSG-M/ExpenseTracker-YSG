-- D09: the automatic CPF part of a salary is a transfer from the salary's account to the CPF
-- account, no longer an expense. Settings point at that account (cpf_account_id) instead of a
-- CPF expense category; the old category stays as an ordinary one.
-- Twin: src/core/backup-cpf.js does the same to an older backup file; keep the two in step.

-- A CPF account to transfer into (the default set has one; make one if it was archived or removed).
INSERT INTO accounts (name, type, currency, opening_cents, icon, color, sort, created_at)
SELECT 'CPF', 'cpf', COALESCE((SELECT value FROM settings WHERE key = 'base_currency'), 'SGD'), 0, '🏛️', '#5856D6',
       COALESCE((SELECT MAX(sort) FROM accounts), 0) + 1, 0
WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE type = 'cpf' AND archived = 0);

INSERT OR REPLACE INTO settings (key, value)
SELECT 'cpf_account_id', CAST(id AS TEXT) FROM accounts
WHERE type = 'cpf' AND archived = 0 ORDER BY sort, id LIMIT 1;

-- Existing automatic CPF rows become transfers. to_amount_cents is in the CPF account's currency:
-- the entry, base or account amount when one of those is already in it, otherwise the base amount
-- at the latest stored rate on or before the day (1 base = rate quote).
UPDATE transactions
SET kind = 'transfer',
    category_id = NULL,
    to_account_id = (SELECT CAST(value AS INTEGER) FROM settings WHERE key = 'cpf_account_id'),
    to_amount_cents = (
      SELECT CASE
        WHEN c.currency = transactions.currency THEN transactions.amount_cents
        WHEN c.currency = (SELECT value FROM settings WHERE key = 'base_currency') THEN transactions.base_cents
        WHEN c.currency = a.currency THEN transactions.account_cents
        ELSE COALESCE(
          (SELECT CAST(ROUND(transactions.base_cents * f.rate) AS INTEGER) FROM fx_rates f
           WHERE f.base = (SELECT value FROM settings WHERE key = 'base_currency') AND f.quote = c.currency
             AND f.date <= transactions.occurred_on
           ORDER BY f.date DESC LIMIT 1),
          transactions.base_cents)
      END
      FROM accounts c, accounts a
      WHERE c.id = (SELECT CAST(value AS INTEGER) FROM settings WHERE key = 'cpf_account_id')
        AND a.id = transactions.account_id
    )
WHERE linked_id IS NOT NULL;

-- A transfer's participant means "given to that person"; the CPF transfer goes to my own account.
DELETE FROM transaction_participants
WHERE transaction_id IN (SELECT id FROM transactions WHERE linked_id IS NOT NULL);
DELETE FROM transaction_tags
WHERE transaction_id IN (SELECT id FROM transactions WHERE linked_id IS NOT NULL);

DELETE FROM settings WHERE key = 'cpf_category_id';
