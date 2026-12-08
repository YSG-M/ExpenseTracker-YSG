-- D07: amount in the account's own currency, so entries in any currency move balances correctly.
-- Existing rows were all in their account's currency, so account_cents = amount_cents.
ALTER TABLE transactions ADD COLUMN account_cents INTEGER NOT NULL DEFAULT 0;
UPDATE transactions SET account_cents = amount_cents;
