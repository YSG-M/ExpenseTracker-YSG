# Feature spec: participants (参与者), quick sub-categories, home sum, budget breakdown

Status: done. Committed e5f89ba, deployed 2026-12-08, checked on the phone by the user. Confirmed by the user 2026-12-08
(Q1: the first participant, initially "我", is pre-selected; Q2: report section wanted). Parts 2–4 added at the user's
request the same day.

## Goal
Record who took part in an expense or income (e.g. 我, 老婆, 孩子, 朋友A), so the user can later see and
filter "what did we spend with / for whom". Record only: participants are names, not users; nobody logs in
and amounts are not split between people.

## Behaviour
1. **Settings › 参与者**: list of people, add / rename / emoji / colour / reorder / archive (same as tags).
   First run of this feature creates one participant "我".
2. **Entry sheet** (支出 and 收入, not 转账): a row of participant chips under the tags; tap to select
   several. New entries start with the default selection (see Q1). Editing keeps what was saved.
3. **List row**: selected participants shown after the note, e.g. `午饭 · 👩 老婆 · 👦 孩子`.
4. **明细 filter**: new "参与者" choice (entries where that person took part).
5. **报表**: new section "按参与者" (horizontal bars, like tags): for each person the total of the entries
   they took part in. An entry with 2 people counts fully under both (stated under the chart, same as tags).
   Tap a bar → those entries.
6. **CSV**: new column 参与者 (names separated by spaces). **Backup / restore**: new tables included;
   backup version 2, version-1 files still restore (with no participants).

## Data
Migration `0004_participants.sql`: `participants` (id, name UNIQUE, icon, color, sort, archived,
created_at) + `transaction_participants` (transaction_id, participant_id, PK both) + seed "我".
The automatic CPF entry copies the salary's participants.

## Not included
Multi-user logins; splitting an amount between people (AA, who owes whom); per-person budgets;
participants on transfers.

## Edge cases and errors
- Empty name / over 20 chars / duplicate name → "名称不能为空" / "名称太长" / "已有这个参与者"; nothing saved.
- More than 20 participants on one entry, unknown id → 400 "参与者不对".
- Archived participant: hidden from the chips for new entries, still shown on old ones and in reports.
- Deleting is archive only (old entries keep the name).

## Acceptance criteria
| # | Check | How verified |
|---|---|---|
| P1 | First run after the migration has participant "我" | db test |
| P2 | Entry saved with 我 + 老婆 shows both; editing to only 老婆 keeps only 老婆 | api test + UI |
| P3 | Salary with participants → its CPF entry has the same participants | api test |
| P4 | 明细 filter by 老婆 shows only entries with 老婆 | api test + UI |
| P5 | Report: entry S$30 with 我+老婆 → 我 S$30, 老婆 S$30 | api test |
| P6 | Duplicate name refused (409), archived person not offered for new entries | api test + UI |
| P7 | CSV has a 参与者 column; backup v2 → restore keeps participants; a v1 backup still restores | api tests |
| P8 | `npm run check` passes; deployed and checked live | command + live smoke |

## Part 2: sub-categories in the entry sheet
Two-level categories already exist (S1). Added now:
1. In the entry sheet, after choosing a top category, its sub-category chips end with "＋ 子分类": it turns into
   a small name field + 添加; the new sub-category is created under that parent (same kind) and selected.
2. Migration `0005_default_subcategories.sql` adds preset sub-categories under default top categories that
   still exist by name (skips any that already exist): 餐饮: 早餐 午餐 晚餐 零食饮料 买菜; 交通: 地铁公交 打车
   加油 停车; 购物: 衣服 数码 家居; 日用: 日用品 理发; 住房: 房租 物业; 娱乐: 电影 游戏 运动; 医疗: 看病 药品.
   Unwanted ones can be archived in 设置 › 分类.

| # | Check | How verified |
|---|---|---|
| C1 | Adding "夜宵" from the sheet under 餐饮 creates 餐饮 › 夜宵 and selects it; duplicate name shows "这里已有同名分类" | UI + existing api tests |
| C2 | After migration 0005, 餐饮 has 早餐/午餐/晚餐/零食饮料/买菜; running against a DB that already has 餐饮 › 早餐 adds no duplicate | db test |

## Part 3: home sum (首页「自选支出」)
User's answers 2026-12-08: remembered and always shown; only one; when built from a budget it follows the budget.
- Under the month's expense on 首页 one line "<name> S$x ›" (or "＋ 自选支出合计" when unset). Tap → sheet: name
  (max 12), 选分类 (expense categories, a parent includes its children) or 用预算 (one budget), 不在首页显示.
- Stored as JSON in settings key `home_sum` (so it is in the backup). `GET /api/home-sum?month=`, `PUT /api/home-sum`.
- A budget that no longer exists shows "预算已不存在，点这里重选".

## Part 4: budget breakdown (预算明细)
- 设置 › 预算 (also reached from the budget cards): tap a budget → its expense per top category for a month
  (‹ › month switch), tap a category → its sub-categories; both levels have 全部 / 工作日 / 周末.
  "编辑" in the nav bar opens the old edit sheet. Tapping a sub-category lists the month's entries (not split by day type).
- `GET /api/budgets/:id/breakdown?month=&days=all|weekday|weekend`; weekend = Saturday and Sunday.

| # | Check | How verified |
|---|---|---|
| H1 | Home sum of categories counts children; from a budget it follows budget edits; bad input 400; clear removes it | api test home-sum.test.mjs + UI |
| B1 | Breakdown: per category with children; weekend / weekday totals split correctly; unknown budget 404 | api test + UI |

## Part 5: transfers go to a person (2026-12-08, user: "从我这边转给其他人", deploy without waiting)
- 转账 = from one of my accounts to a person from the same participants list (settings › 参与者). The "转给"
  select lists people first (not the default "我"), then "我的账户 · …" so own-account transfers still work.
- Stored without a schema change: kind 'transfer', to_account_id NULL, the person as the entry's one participant
  (API field `to_participant_id`). Any currency, priced like an expense; lowers the account balance.
- Not counted as 支出 (transfers never are); 报表 shows "转给别人" bars per person; 明细 filter 参与者 + 类型 转账.

| # | Check | How verified |
|---|---|---|
| T1 | Transfer of S$200 to 老婆: balance −200, expense 0, report transfers_to 老婆 200; no target / both targets → "请选转给谁" | api test + UI |

## Decisions
- Default participant = first active participant by sort order (no extra setting).
