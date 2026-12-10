# CPF transfer, entry sheet on phones, trend line, tap-to-reveal (2026-12-10)

Status: delivered for review 2026-12-10 (not yet committed or deployed). Spec confirmed by the user
in chat on 2026-12-10 (layout "键盘固定在底部", CPF "改成转到公积金账户", balance "结余不含公积金").

## Goal
Fix four things the user hit on the phone: the number pad of 记一笔 is off screen; the trend chart's
net line looks crude and pokes out; CPF shows as a cash expense although the employer pays it from
the salary; the home amounts should toggle by tapping the card, not only the eye.

## Behaviour
1. Entry sheet: kind switch, category/account/tags/participants, date and note scroll; the amount,
   currency, rate line and number pad stay fixed at the bottom of the sheet. Save errors show there.
2. Trend chart: net line starts at the first month with data, round caps and joins, a dot per month
   (last one filled), a light area under it; dashed grid lines.
3. CPF (D09): saving a salary creates an automatic transfer salary account → CPF account (setting
   「公积金账户」). Not an expense anywhere. Home: "收入 · 结余" with balance after CPF, plus
   "公积金存入 X" when X > 0. Reports: CPF tile = automatic transfers; balance and savings rate after
   CPF; trend net after CPF. Existing rows converted by migration 0007; old backups on restore.
4. Home card: a tap anywhere on the card toggles the amounts; the eye still works; the 自选支出 row
   keeps opening its editor.

## Not included
Employer CPF share, CPF wage ceilings, splitting CPF into OA/SA/MA, changing the old CPF category.

## Edge cases
- No active CPF account: saving a salary says "先在设置里选一个公积金账户"; the migration and the
  backup upgrade create one when none is active.
- CPF account in another currency: amount converted through the base currency at the entry date.
- The CPF account cannot be archived or deleted while the setting points at it.

## Acceptance criteria
1. Salary S$5,000 → transfer S$1,000 bank → CPF; bank +4,000, CPF +1,000; no expense (api test #3).
2. CPF account in USD gets the converted amount (api test #3b).
3. Migration 0007 converts an old CPF expense, drops its participants and the old setting (api test #3c).
4. A v3 backup with CPF expenses restores them as transfers, creating a CPF account if needed (B4).
5. Report: expense excludes CPF, cpf_cents = 1,000, balance = income − expense − CPF (#11, core summary).
6. CPF account archive/delete refused; settings accept only an active account (catalog tests).
7. Entry sheet at 560 px height: pad and amount visible without scrolling (manual, browser).
8. Tapping the home card toggles amounts; the 自选支出 row opens its editor and does not toggle (manual).
9. Trend chart renders round-capped net line with dots (manual, DOM check).
