# 记账 Ledger architecture

Status: approved by the user 2026-12-08 (D01).
Last checked against the code: 2026-12-08 (participants, home sum, budget breakdown built, uncommitted).
Rules this document follows: `~/.claude/rules/code-quality.md`.

## 1. Purpose and scope
A personal bookkeeping web app (iOS look, added to the iPhone home screen like the Reminder app).
The user records expenses, income (salary included) and transfers between their accounts in a few
taps, labels entries with their own **categories** and **tags**, keeps **accounts** in several
**currencies**, sets **monthly budgets** over categories they choose, and sees **reports and charts**
per category, per tag, per account and over time.

Not in scope: bank/card sync, receipt OCR, investments, automatic/recurring entries (user decision),
note encryption (user decision), native app. Family sharing is later, not now (D02).

Expected growth (user, 2026-12-08): one user now, family members later. ~10–30 entries a day,
years of history. Tiny data (see §6b).

### Feature set (from a scan of Money Manager, 鲨鱼记账, 随手记, Spendee, YNAB, MoneyWiz)
**v1**
1. **Quick add**: bottom sheet with a big number pad, type switch (支出 / 收入 / 转账), category
   grid (emoji + colour), account, currency (defaults to the account's), date (today), optional
   note and tags. Amount → category → done in 3 taps. "再记一笔" repeats the last entry.
2. **Records list**: grouped by day with day totals; month switcher; search by note; filter by
   category, tag, account, type, amount range; edit, delete with undo.
3. **Categories**: two levels (餐饮 › 早餐), separate expense and income sets, emoji, colour,
   reorder, archive, merge. A default set is created on first run, including 工资 and CPF.
4. **Tags**: free labels across categories; several per entry.
5. **Accounts**: cash, bank, credit card, CPF, other; each has a currency and opening balance.
   Balances = opening + entries. Transfers between accounts (cross-currency transfers record both
   amounts). Net worth in the base currency.
6. **Currencies**: base currency (setting, default SGD). Any entry can be in another currency; the
   base amount is fixed with that day's rate. Rates update automatically once a day (D03), and can
   be set by hand when the source has none.
7. **Salary and CPF** (D04, D09): salary is entered as the gross amount (before CPF) in the 工资
   category. Saving it automatically creates a linked transfer of 20% of the gross (rate in
   settings) from the salary's account to the CPF account (a setting), same date. CPF is not an
   expense; balance = income − expense − CPF. Editing or deleting the salary updates or removes the
   CPF transfer; it is not edited on its own.
8. **Budgets**: the user creates budgets (name, monthly amount, the categories it covers, e.g.
   "生活费" = 餐饮 + 交通 + 日用). Calendar month from the 1st. A month can override the amount.
   Home shows remaining, % used, "每天还能花", warning at 80% and 100%.
9. **Reports**: month / year / custom range, all in the base currency.
   - Expense by category (donut, drill down to sub-categories, then to the entries)
   - Expense by tag (bars); by account
   - Trend: monthly income and expense for the last 12 months (bars + net line)
   - Budget vs actual per month and per budget
   - Summary: income, expense, balance (after CPF), savings rate, daily average, top 5 entries, CPF total
10. **Export / backup**: CSV export (any range), full JSON backup and restore.
11. **Look and feel**: iOS style, light/dark, PWA (home-screen icon, full screen), Chinese UI.

**Later**: family members (D02), entry templates, CSV import from other apps, printable yearly report.

## 2. System picture
Same platform as `D:\Projects\reminder`: one Cloudflare Worker + one D1 database, free plan.

```
iPhone / PC browser ──HTTPS──> Cloudflare Worker "ledger" (ledger.<subdomain>.workers.dev)
                                 ├─ static assets  public/   (HTML/CSS/JS, served by [assets])
                                 ├─ /api/*          src/     (JSON API, session cookie)
                                 └─ cron daily      src/jobs/fx-update.js
                                          │                      │
                                          ▼                      ▼ HTTPS GET, no user data sent
                                 D1 database "ledger"     api.frankfurter.dev (ECB rates)
```

## 3. Modules
| Module (path) | Owns | Depends on | Must not depend on |
|---|---|---|---|
| `src/index.js` | Worker entry: `fetch` (CSRF guard, auth gate, route dispatch, errors → JSON) and `scheduled` | `routes.js`, `auth/`, `jobs/`, `http.js` | SQL |
| `src/routes.js` | the route table: method + path → handler | `api/` | — |
| `src/http.js` | `json()`, `HttpError`, body reading with size limit | — | — |
| `src/config.js` | read and validate env once (secrets, names) | — | everything else |
| `src/api/` (`transactions`, `categories`, `tags`, `accounts`, `budgets`, `reports`, `fx`, `settings`, `backup`, `auth`) | HTTP handlers: parse + validate, call core/db, shape JSON | `core/`, `db/`, `http.js` | other `api/` files |
| `src/core/` (built: `validate`, `categories`, `accounts`, `tags`, `settings`, `entries`, `salary`, `fx`, `balance`, `budget`, `report`, `csv` (Excel CSV, formula-injection guard), `backup` (backup format + validation, v4; `backup-cpf` upgrades pre-D09 files), `participants`, `home-sum` (首页自选支出: setting + sum)) | pure rules: input checks, category tree/merge/archive rules, CPF transfer, budget progress, currency conversion, report shaping, CSV | `public/shared/` | `api/`, `db/`, `adapters/`, Workers APIs |
| `public/shared/` (`money.js`, `period.js`, `currencies.js`, `i18n.js` + `i18n-en.js`, `presets.js`) | pure code the browser and the Worker both need: cents parse/format, month/range math, supported currency list, translation (Chinese text is the key, English table) and the names of built-in rows per language | nothing | everything |
| `src/db/` (`catalog.js` shared insert/update/archive/reorder for accounts, categories, tags, participants, plus `used` flags and delete-if-unused (what counts as a use is one SQL list there); one repo per table incl. `transactions.js` (entry + tags + CPF twin in one batch, list filters) `fx.js` (rate lookup) `budgets.js` (definitions, month overrides, expense per category) and `reports.js` (period totals, by category / tag / account, top 5, monthly totals), `backup.js` (dump / replace all tables in one batch)) | all SQL, bound parameters (table names only from a fixed list); rows ↔ plain objects | `core/` | `api/` |
| `src/adapters/frankfurter.js` | the exchange-rate HTTP client (timeout, response validation) | — | `api/`, `db/` |
| `src/jobs/fx-update.js` | rate downloads: daily cron, "立即更新", and fetching a missing past date for an entry; records last run / error in settings (`fx_checked_at`, `fx_error`) | `adapters/`, `db/`, `core/` | `api/`, `auth/` |
| `src/auth/` (`session.js`, `login.js`) | HMAC session cookie, password check, login rate limit | `db/`, `config.js` | `api/` |
| `public/js/` | front end, ES modules, no build step (below) | `/api/*`, `public/shared/` | — |
| `migrations/` | D1 schema, numbered SQL | — | — |
| `scripts/` | setup (random secret), local dev runner, icon generator | — | app code |
| `test/` | `node --test`: core, db (against SQLite in memory), API smoke | — | — |

Front end (`public/`), one module per screen so no file holds the whole UI:
| File | Owns |
|---|---|
| `index.html`, `css/base.css`, `css/components.css`, `css/landscape.css` | shell, 山色 tokens (warm paper + pine green, light/dark; chosen 2026-12-17 from the mockups in `docs/mockups/`), tab bar, sheets, lists, home-card mountain art |
| `js/main.js` | boot: asks for the language on the first open of a device, then imports `app.js` |
| `js/app.js` | login gate, tab router, labels of `index.html` |
| `js/i18n.js` | the device's language (localStorage) and `t()` |
| `js/api.js` | the only place that calls `fetch` (JSON, errors, 401 → login) |
| `js/store.js` | cached categories, tags, accounts, settings for the session; built-in rows get their name in the chosen language (`stored_name` keeps the database name) |
| `js/views/home.js` | budget rings, this month's summary, recent entries |
| `js/views/add-sheet.js` | quick-add / edit sheet with number pad |
| `js/views/records.js` | day-grouped list, search, filters |
| `js/views/reports.js` | report page; uses `charts/` |
| `js/views/accounts.js` | accounts tab: list, add/edit/archive/reorder; balances and net worth in S2 |
| `js/views/settings.js` | settings tab: base currency, CPF rate and categories, links to sub-pages, log out |
| `js/views/settings-categories.js`, `settings-tags.js`, `settings-rates.js`, `settings-budgets.js` | category, tag, exchange-rate and budget pages (export follows the same pattern) |
| `js/views/budget-cards.js` | budget progress cards (首页, and 报表 for a chosen month) |
| `js/views/settings-participants.js` | 参与者 list: add, edit, reorder (first = default for new entries), archive |
| `js/views/entry-transfer.js` | transfer fields of the entry sheet: from my account to a person (or to another account) |
| `js/views/catalog-actions.js` | bottom button of the account / category / tag / participant editors: 删除 when unused, else 停用 |
| `js/views/home-sum.js` | 首页「自选支出」 line and its settings sheet |
| `js/views/budget-detail.js` | budget breakdown per category → sub-category, month switch, all / weekday / weekend |
| `js/views/settings-backup.js` | CSV export, JSON backup download, restore with two-tap confirm |
| `js/views/reports.js` + `report-parts.js` | 报表: period picker, tiles, category donut + ranked list with drill-down, tag / account bars, 12-month trend, budgets, top 5 |
| `js/views/home.js` | 首页: month totals, 记一笔 button, latest entries |
| `js/views/records.js` | 明细: month switcher, search, filter sheet, day groups (also used per account) |
| `js/views/entry-sheet.js` + `entry-parts.js`, `entry-rate.js`, `entry-row.js` | add / edit sheet (number pad, category grid, tags, transfer, rate preview / manual rate), list row |
| `js/views/placeholder.js` | tabs not built yet |
| `js/charts/` (`svg.js`, `tooltip.js`, `donut.js`, `hbars.js`, `trend.js`, `ring.js`) | hand-written SVG/HTML charts, no library. Series colours are CSS variables in `base.css` (`--series-income`, `--series-expense`, `--series-bar`), checked with the dataviz palette validator; every chart also shows its numbers as text (list, labels or table) |
| `js/ui/` (`dom.js`, `nav.js`, `sheet.js`, `fields.js`, `reorder.js`, `toast.js`, `numpad.js`, `format.js`, `icon-field.js`, `reveal.js`, `art.js`) | small UI helpers: safe element building, per-tab page stack, bottom sheet (optional fixed bottom dock, used by the entry sheet's amount + pad) + two-tap danger button, form rows, ↑↓ reorder, toasts, number pad (also takes the hardware keyboard), Chinese date labels, emoji icon picker, amounts hidden until the eye or its card is tapped (delay per device), SVG line icons and the home-card landscape (`art.js`, via `charts/svg.js`) |

## 4. Dependency direction
`index.js → routes.js → api/ → core/ → public/shared/`; `api/ → db/ → core/`;
`jobs/ → adapters/, db/, core/`; `api/ → jobs/` only for on-demand rate downloads (`api/transactions.js`, `api/fx.js`). `core/` and `public/shared/` do no I/O. No `api/` file imports
another `api/` file; `core/` never imports `db/`, `api/` or `adapters/`. Front end:
`views/ → api.js, store.js, charts/, ui/, shared/`; `charts/`, `ui/` import only `shared/`.
Checked by dependency-cruiser (`.dependency-cruiser.cjs`) in `npm run check`.

## 5. Where new code goes
| Kind of change | Put it in |
|---|---|
| New business rule | `src/core/<topic>.js` + test; if the browser needs it too, `public/shared/` |
| New report | SQL in `src/db/reports.js`, shaping in `src/core/report.js`, handler in `src/api/reports.js`, view in `public/js/views/reports.js` |
| New table / column | new `migrations/000N_*.sql` + repo in `src/db/` |
| New endpoint | handler in the owning `src/api/*.js` + one line in `src/routes.js` |
| Any text the user sees | Chinese inside `t('…')` (with `{params}` for values) + its English in `public/shared/i18n-en.js`; server messages are Chinese keys, translated in `src/index.js` from `X-Lang`. `test/i18n/` fails on a missing or unused entry |
| New screen | `public/js/views/<name>.js` exporting a `Page`; a tab → one line in `TABS` in `app.js`, a sub-page → `stack.push(page)` |
| New external system | `src/adapters/<name>.js` |
| New scheduled work | `src/jobs/<name>.js` + dispatch in `index.js` `scheduled` + cron in `wrangler.toml` |
| One-off data fix | `scripts/` |
| Configuration value | `src/config.js` + `.dev.vars.example` (name only); user-changeable → `settings` table |

## 6. Data flow
Add an entry: `add-sheet.js` → `api.js POST /api/transactions` → `index.js` (same-origin + JSON,
session) → `api/transactions.js`: validate (`core/validate.js`), find the rate for date+currency
(`db/fx.js`, `core/fx.js`), if the category is the salary category build the CPF twin
(`core/salary.js`) → `db/transactions.js` writes rows + tag links in one `db.batch` → JSON back.

Report: `reports.js` → `GET /api/reports/summary?from=&to=` → `api/reports.js` →
`db/reports.js` (`GROUP BY` category / tag / account / month on `base_cents`, indexed by date) →
`core/report.js` (percentages, sub-category roll-up, budget comparison) → JSON → `charts/*`.

Missing rate: the API answers 422 `{ missing_rate: 'USD' }`; the sheet shows an input "1 USD = ? SGD"
and resends with `manual_rate`, which is stored in `fx_rates` (source `manual`) for that date.

Rates: cron daily 16:30 UTC (after ECB publishes) → `jobs/fx-update.js` → `adapters/frankfurter.js`
`GET /v1/latest?base=<base>` → `core/fx.js` `cleanRatesResponse` (untrusted input) → `db/fx.js` upsert in
one batch. A downloaded rate never overwrites a manual one for the same day. When an entry or the
sheet preview needs a rate that is not stored, the server first downloads that date
(`GET /v1/<date>`, the source answers with the last business day) and only then asks the user. An entry dated a day with no rate (weekend,
holiday, future) uses the latest earlier rate; none at all → the user is asked to type one.

### 6a. Data model (D1 / SQLite)
Money is **integer cents** in the entry's currency. Dates are the local calendar day `YYYY-MM-DD`.
```
settings      key PK, value          -- base_currency, cpf_rate (0.20), salary_category_id, cpf_account_id (D09)
accounts      id, name, type('cash'|'bank'|'credit'|'cpf'|'other'), currency, opening_cents,
              icon, color, sort, archived, created_at
categories    id, kind('expense'|'income'), parent_id NULL, name, icon, color, sort, archived, created_at
tags          id, name UNIQUE, color, archived, created_at
transactions  id, kind('expense'|'income'|'transfer'), account_id, amount_cents >0, currency,
              fx_rate (entry currency → base), base_cents, account_cents (what the account itself
              gained/lost, in the account's currency; D07), occurred_on, category_id NULL (transfer),
              to_account_id NULL, to_amount_cents NULL (transfer only), note,
              linked_id NULL (CPF transfer → its salary), created_at, updated_at, deleted_at NULL
              INDEX (deleted_at, occurred_on), INDEX (category_id, occurred_on),
              INDEX (account_id, occurred_on), INDEX (linked_id)
transaction_tags  transaction_id, tag_id, PK(both), INDEX(tag_id)
budgets       id, name, amount_cents (base currency), sort, archived, created_at
budget_categories  budget_id, category_id, PK(both)   -- a parent category includes its children
budget_months budget_id, month 'YYYY-MM', amount_cents, PK(both)   -- override for one month
fx_rates      date, base, quote, rate, source('ecb'|'manual'), PK(date, base, quote)
login_fail    ip, ts                 -- rate limit, as in Reminder
```

### 6b. Database size (researched 2026-12-08, developers.cloudflare.com/d1/platform/limits + pricing)
Free plan: 10 databases per account, **500 MB per database**, 5 GB per account, 5 M rows read/day,
100 k rows written/day, Time Travel (point-in-time restore) 7 days. Reminder uses 1 of the 10.
Estimate: one entry ≈ 0.4 KB with indexes and tags; 30 entries/day ≈ 11 k rows ≈ 4–5 MB a year;
rates ≈ 30 rows/day ≈ 0.5 MB a year → **500 MB lasts about 100 years**. A full-year report reads
~11 k rows; 100 report views a day ≈ 1.1 M of 5 M reads. Writes ≈ 100/day of 100 k.
Exceeding a daily limit only makes D1 return errors until the next day; nothing is lost.

### 6c. Security model
- **Who can use it**: one password (`APP_PASSWORD` secret) → HMAC-signed session cookie
  (`SESSION_SECRET`), HttpOnly, Secure, SameSite=Strict, 90 days, as in Reminder. Every `/api/*`
  route except `/api/login` requires the session (default deny in `index.js`).
- **Brute force**: failed logins per IP counted in `login_fail`; locked 15 min after 10 failures.
- **CSRF**: non-GET requests must be `application/json` and same-origin (`Origin` check).
- **Input**: every field validated in `core/validate.js` (amount 0.01–1,000,000,000, ISO date,
  currency from the supported list, text ≤ 200 chars, ids are integers that exist). All SQL uses
  bound parameters; table/column names never come from input. Body ≤ 5 MB (backup), else 64 KB.
  Report ranges capped at 20 years.
- **Exchange-rate source is untrusted**: response checked (JSON shape, known currencies, positive
  finite numbers, 5 s timeout). Only the base currency code is sent; no user data leaves.
- **Output**: front end builds DOM with `textContent`, never `innerHTML` with user data.
  `_headers`: CSP `default-src 'self'` (no inline script), `X-Frame-Options: DENY`, nosniff.
- **Secrets**: only Wrangler secrets / `.dev.vars` (git-ignored); names in `.dev.vars.example`.
- **Data at rest**: D1 is encrypted at rest by Cloudflare; no app-level encryption (user, 2026-12-08).
- **Restore**: JSON backup (≤ 5 MB) validated completely first (app/version, every column's type, no extra fields), then replaces data in one batch; a foreign-key or CHECK failure rolls everything back.
- **CSV export**: cells starting with = + - @ get a leading ' so spreadsheets never run them as formulas.
- Errors to the browser carry a Chinese message only, no stack or SQL.

## 7. Cross-cutting conventions
- Plain JavaScript ES modules + JSDoc types checked by `tsc --checkJs --noEmit`; no framework, no
  bundler for the front end (wrangler bundles the Worker).
- Money: always cents integers; conversion `base_cents = round(amount_cents × fx_rate)`, half away
  from zero, in `public/shared/money.js` only.
- Errors: handlers throw `HttpError(status, message)`; `index.js` turns them into JSON.
- UI text Chinese; code, comments, docs English.
- Tests: `test/core/*.test.mjs`, `test/db/*.test.mjs` (`node:sqlite` in memory with the real
  migrations), `test/api/*.test.mjs` (handlers with an in-memory D1 stand-in).
- One command runs every check: **`npm run check`** = prettier --check, eslint (max-lines 500,
  max-lines-per-function 60, max-depth 3, complexity 12, max-params 5), `tsc`, dependency-cruiser,
  jscpd, `node --test`.

## 8. Decisions
### D01 2026-12-08 Architecture approved: platform and stack
Context: user wants the same deployment as Reminder and enough DB space. Approved by the user
("确认架构，开始弄吧") with answers to the open questions (D02–D06).
Choice: Cloudflare Workers + D1 free plan, Worker and DB named `ledger`, plain JS ES modules,
hand-written SVG charts, single-password login. Rejected: React/Vue (build step and deps for ~7
screens), Chart.js/ECharts (300 KB+, three simple chart kinds needed), Supabase/Firebase (second
vendor and deploy), Workers KV (no SQL `GROUP BY` for reports). Consequences: no front-end build;
charts written and tested by us; 500 MB DB cap is enough (§6b). Dev dependencies of §11 approved.

### D02 2026-12-08 One user now, family later
Single password and no `user_id` columns now (nothing to filter on yet). Adding family members
later = migration adding `users` + `user_id`/`book_id` with the existing data assigned to user 1,
and the session carrying the user id. Kept cheap by having all SQL in `src/db/`.

### D03 2026-12-08 Multi-currency with automatic rates from Frankfurter (ECB)
Each entry keeps its own amount and currency plus `fx_rate` and `base_cents` frozen at the entry
date, so old reports never change when rates move. Rates: api.frankfurter.dev (ECB reference
rates, free, no key, ~30 currencies incl. SGD/CNY/USD/MYR; checked 2026-12-08), fetched by a
daily cron. Rejected: keyed providers (a secret to manage), converting at report time (reports
would drift). Currencies outside the ECB list need manual rates.

### D04 2026-12-08 Salary entered gross; CPF 20% split automatically
User rule: salary is recorded before CPF; 20% of it is the employee CPF contribution and goes to
the CPF category. Implemented as a linked expense entry (`linked_id`) created and kept in sync by
the server (`core/salary.js`), so the account balance equals the net pay and reports show gross
salary and CPF separately. Rate is a setting (CPF rates change with age). Not modelled: CPF wage
ceilings and employer contributions.

### D05 2026-12-08 Budgets are user-defined sets of categories
User creates budgets and picks which categories each covers; calendar month from the 1st.

### D06 2026-12-08 No recurring entries, no note encryption, accounts in v1
User decisions. Notes stay plain so search runs in SQL.

### D07 2026-12-08 Entries in any currency on any account: store account_cents
Context: paying ¥100 with an SGD card must lower the card balance by the SGD amount. Choice (user,
2026-12-08): migration 0003 adds `transactions.account_cents`, the amount in the account's currency,
computed at write time from the entry date's rates (entry → base → account). Balances sum
`account_cents` (and `to_amount_cents` for incoming transfers). Rejected: forcing entry currency =
account currency (simpler, but foreign spending would need a foreign-currency account). A transfer's
currency is always the source account's currency.

## 9. Known structural debt
| Where | Problem | Size | Planned? |
|---|---|---|---|
| `src/db/transactions.js` `nextId` | entry ids are read before the batch insert; a concurrent insert fails the batch (no corruption) and the user must retry. Fine for one user; revisit with family logins (D02) | small | with D02 |
| `public/js/ui/art.js` → `charts/svg.js` | breaks the rule "`ui/` imports only `shared/`" (added 2026-12-17 with the 山色 UI); depcruise does not enforce that rule. Fix: move `svg.js` to `ui/` (or allow it here) and add the rule to `.dependency-cruiser.cjs` | small | yes, next UI change |
| `public/js/charts/ring.js` (+ its CSS) | no longer used since budget cards became bars (2026-12-17); delete when the user agrees | tiny | ask user |

## 10. Open questions
None open. Assumption to confirm when the UI is shown: base currency SGD.

## 11. Dev dependencies (approved with D01; runtime has none)
| Package | Why |
|---|---|
| wrangler | local dev, D1 migrations, deploy (same as Reminder) |
| eslint + @eslint/js + globals | lint, size/complexity limits from code-quality §3 |
| prettier | formatting |
| typescript | `tsc --checkJs` type check of JSDoc, no compile output |
| dependency-cruiser | enforce §4 dependency direction |
| jscpd | duplicate-code check |
Tests use Node's built-in `node:test` and `node:sqlite` (Node 24, no dependency).

### D08 2026-12-09 Two languages, Chinese text as the key
- Context: the user wants 中文 and English, chosen per device on first open; built-in data follows the language.
- Choice: gettext style. The Chinese text stays in the code inside `t()` and is the key into one English table shared by the page and the Worker (`public/shared/i18n-en.js`). The server keeps Chinese error keys and translates when it builds the response, using `X-Lang`. Built-in rows carry `preset_key` (migration 0006); a rename clears it. Switching language reloads the page.
- Rejected: symbolic keys such as `home.title` (every string would move to a table, so the diff could not be reviewed); a server-side language setting (the login page could not use it); translating user-typed names.
- Consequences: a new Chinese text without an English entry fails `npm run check`. Text built from pieces must use `{params}`. Backup format v3 carries `preset_key`, and older files still restore.

### D09 2026-12-10 CPF is a transfer to the CPF account, not an expense
- Context: the employer pays CPF straight out of the salary; the money is the user's own savings, not
  spending, and showing it as a cash expense ("CPF（自动）· 现金") was wrong (user, 2026-12-10).
- Choice (user): the automatic CPF row of a salary (D04) is a `transfer` from the salary's account
  to the account in setting `cpf_account_id` (default: the CPF-type account). Reports and home count
  it as CPF, not expense; balance and savings rate are after CPF (user choice "结余不含公积金").
  Migration 0007 converts existing rows and drops `cpf_category_id`; backup format v4, older files are
  upgraded on restore by `core/backup-cpf.js` (twin of 0007). The CPF account cannot be archived or
  deleted while the setting points at it. The old CPF expense category becomes ordinary.
- Rejected: keep the expense and hide the account name (smallest change, but CPF would still count as
  spending and the CPF account balance would stay empty); count income as net pay (hides gross salary).
- Consequences: the CPF account balance shows the CPF saved; budgets that held the CPF category no
  longer see CPF; a twin transfer has no participants or tags.
