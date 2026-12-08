-- Ledger schema. See docs/ARCHITECTURE.md §6a.
-- Money: integer cents in the row's currency. Dates: local calendar day 'YYYY-MM-DD'.

-- User settings: base_currency, cpf_rate, salary_category_id, cpf_category_id.
CREATE TABLE settings (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);

CREATE TABLE accounts (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT    NOT NULL,
  type           TEXT    NOT NULL CHECK (type IN ('cash', 'bank', 'credit', 'cpf', 'other')),
  currency       TEXT    NOT NULL,
  opening_cents  INTEGER NOT NULL DEFAULT 0,
  icon           TEXT    NOT NULL DEFAULT '',
  color          TEXT    NOT NULL DEFAULT '',
  sort           INTEGER NOT NULL DEFAULT 0,
  archived       INTEGER NOT NULL DEFAULT 0,
  created_at     INTEGER NOT NULL
);

-- Two levels: parent_id NULL = top level.
CREATE TABLE categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  kind        TEXT    NOT NULL CHECK (kind IN ('expense', 'income')),
  parent_id   INTEGER REFERENCES categories (id),
  name        TEXT    NOT NULL,
  icon        TEXT    NOT NULL DEFAULT '',
  color       TEXT    NOT NULL DEFAULT '',
  sort        INTEGER NOT NULL DEFAULT 0,
  archived    INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL
);
CREATE INDEX idx_categories_parent ON categories (parent_id);

CREATE TABLE tags (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL UNIQUE,
  color       TEXT    NOT NULL DEFAULT '',
  archived    INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL
);

-- fx_rate converts the entry currency to the base currency on occurred_on; base_cents is frozen.
-- Transfers: category_id NULL, to_account_id + to_amount_cents (in the target account's currency).
-- linked_id: the automatic CPF entry points to its salary entry.
CREATE TABLE transactions (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  kind             TEXT    NOT NULL CHECK (kind IN ('expense', 'income', 'transfer')),
  account_id       INTEGER NOT NULL REFERENCES accounts (id),
  amount_cents     INTEGER NOT NULL CHECK (amount_cents > 0),
  currency         TEXT    NOT NULL,
  fx_rate          REAL    NOT NULL,
  base_cents       INTEGER NOT NULL,
  occurred_on      TEXT    NOT NULL,
  category_id      INTEGER REFERENCES categories (id),
  to_account_id    INTEGER REFERENCES accounts (id),
  to_amount_cents  INTEGER,
  note             TEXT    NOT NULL DEFAULT '',
  linked_id        INTEGER REFERENCES transactions (id),
  created_at       INTEGER NOT NULL,
  updated_at       INTEGER NOT NULL,
  deleted_at       INTEGER
);
CREATE INDEX idx_tx_date ON transactions (deleted_at, occurred_on);
CREATE INDEX idx_tx_category ON transactions (category_id, occurred_on);
CREATE INDEX idx_tx_account ON transactions (account_id, occurred_on);
CREATE INDEX idx_tx_to_account ON transactions (to_account_id);
CREATE INDEX idx_tx_linked ON transactions (linked_id);

CREATE TABLE transaction_tags (
  transaction_id  INTEGER NOT NULL REFERENCES transactions (id),
  tag_id          INTEGER NOT NULL REFERENCES tags (id),
  PRIMARY KEY (transaction_id, tag_id)
);
CREATE INDEX idx_tx_tags_tag ON transaction_tags (tag_id);

-- amount_cents in the base currency.
CREATE TABLE budgets (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL,
  amount_cents  INTEGER NOT NULL CHECK (amount_cents > 0),
  sort          INTEGER NOT NULL DEFAULT 0,
  archived      INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL
);

-- A parent category here includes its children.
CREATE TABLE budget_categories (
  budget_id    INTEGER NOT NULL REFERENCES budgets (id),
  category_id  INTEGER NOT NULL REFERENCES categories (id),
  PRIMARY KEY (budget_id, category_id)
);

-- Amount for one month only, overriding budgets.amount_cents.
CREATE TABLE budget_months (
  budget_id     INTEGER NOT NULL REFERENCES budgets (id),
  month         TEXT    NOT NULL,
  amount_cents  INTEGER NOT NULL CHECK (amount_cents > 0),
  PRIMARY KEY (budget_id, month)
);

-- 1 base = rate quote. source: 'ecb' (Frankfurter) or 'manual'.
CREATE TABLE fx_rates (
  date    TEXT NOT NULL,
  base    TEXT NOT NULL,
  quote   TEXT NOT NULL,
  rate    REAL NOT NULL CHECK (rate > 0),
  source  TEXT NOT NULL CHECK (source IN ('ecb', 'manual')),
  PRIMARY KEY (date, base, quote)
);

-- Failed logins, for rate limiting.
CREATE TABLE login_fail (
  ip  TEXT    NOT NULL,
  ts  INTEGER NOT NULL
);
CREATE INDEX idx_login_fail ON login_fail (ip, ts);
