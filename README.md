# 记账 Ledger

Personal bookkeeping web app, iOS style, added to the iPhone home screen. Expenses, income (salary with
automatic 20% CPF split), transfers, accounts in several currencies with daily exchange rates, your own
categories and tags, monthly budgets, reports and charts.
Runs on Cloudflare Workers + D1 (free plan), like the Reminder app.

Status: v1 features S1–S7 built and deployed (2026-12-08). Progress: [docs/PROGRESS-zh.html](docs/PROGRESS-zh.html).
Design: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Feature spec: [docs/features/v1.md](docs/features/v1.md).

## Run locally

Needs Node 24+.

```powershell
npm install
npm run setup     # creates .dev.vars with a random SESSION_SECRET
# edit .dev.vars: set APP_PASSWORD
npm run dev       # applies DB migrations, serves http://127.0.0.1:8788
```

## Checks

```powershell
npm run check     # prettier, eslint (size limits), tsc (JSDoc types), dependency rules, duplicates, tests
npm test          # tests only
npm run format    # fix formatting
```

## Configuration

| Name | Where | What |
|---|---|---|
| `APP_PASSWORD` | `.dev.vars` / `wrangler secret put` | password for the page |
| `SESSION_SECRET` | `.dev.vars` / `wrangler secret put` | signs the login cookie (≥ 32 chars); changing it logs everyone out |

Base currency, CPF rate, the salary category and the CPF account are set inside the app (settings table).

## Deploy to Cloudflare

```powershell
npx wrangler d1 create ledger            # first time only; database_id is already in wrangler.toml
npm run db:remote
npx wrangler secret put APP_PASSWORD
npx wrangler secret put SESSION_SECRET   # new random value: node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
npm run deploy                           # → https://ledger.<your subdomain>.workers.dev
npm run icons                            # only after changing scripts/make-icon.mjs
```

Later updates: `npm run check`, then `npm run db:remote` (if there is a new migration), then `npm run deploy`.
Rollback: `npx wrangler rollback` (previous Worker version); data: D1 Time Travel
(`npx wrangler d1 time-travel restore ledger --timestamp <time>`, last 7 days on the free plan) or a JSON
backup from 设置 › 导出与备份.

Exchange rates come from api.frankfurter.dev (European Central Bank reference rates), fetched once a
day by the cron in `wrangler.toml`. Only the base currency code is sent.
