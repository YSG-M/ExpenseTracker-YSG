# 记账 Ledger

Personal bookkeeping web app, iOS style, added to the iPhone home screen. Expenses, income (salary with
automatic 20% CPF split), transfers, accounts in several currencies with daily exchange rates, your own
categories and tags, monthly budgets, reports and charts.
Runs on Cloudflare Workers + D1 (free plan), like the Reminder app.

Status: scaffold only (login works). Features are being built; see
[docs/PROGRESS-zh.html](docs/PROGRESS-zh.html). Design: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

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

Base currency, CPF rate and the salary/CPF categories are set inside the app (settings table).

## Deploy to Cloudflare

```powershell
npx wrangler d1 create ledger            # put the printed database_id into wrangler.toml
npm run db:remote
npx wrangler secret put APP_PASSWORD
npx wrangler secret put SESSION_SECRET   # new random value: node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
npm run deploy                           # → https://ledger.<your subdomain>.workers.dev
```

Exchange rates come from api.frankfurter.dev (European Central Bank reference rates), fetched once a
day by the cron in `wrangler.toml`. Only the base currency code is sent.
