# Delete unused items, icon picker

Status: confirmed 2026-12-09 (user's answers in chat); built 2026-12-09, D1–D4 by test/api/delete-icons.test.mjs, D5 in the browser. Not deployed yet.

## Goal
"归档" confused the user: they expected "删除". Items that no entry ever used can simply be deleted.
Choosing an icon meant typing an emoji, which is awkward; a picker is wanted.

## Behaviour
1. **Delete or stop** (accounts, categories, tags, participants):
   - Lists from the API carry `used: boolean`.
   - The edit sheet shows **删除** (two taps) when `used` is false. It calls `DELETE /api/<kind>/:id`, and the row is gone for good.
   - When `used` is true it shows **停用** (two taps). This is the old archive: the item is hidden from pickers, and old entries still show its name.
   - Lists say "已停用（点一下恢复）". Budgets keep their behaviour, with the word 停用 in place of 归档.
2. **What counts as used**:
   - account: an entry's account or to-account.
   - category: an entry, any sub-category (archived ones too), a budget link, the salary or CPF setting, or the home sum's category list.
   - tag: an entry's tags.
   - participant: an entry's participants.
3. **Icon picker** (categories, sub-categories, participants, accounts):
   - The edit sheet shows the icon text field. Below it is a grid of about 80 common emoji, grouped as 吃喝 / 生活 / 出行 / 人物 / 其他.
   - Tapping one fills the field and marks it. Typing your own emoji still works.
4. **Sub-category default icon**: a new sub-category saved without an icon gets its parent's icon. This is done on the server, so the "＋ 子分类" button in the entry sheet gets it too.

## Not in scope
- Deleting used items, including their entries.
- Deleting budgets.
- Image or uploaded icons.

## Edge cases
- If something starts using the item between opening the sheet and pressing 删除, the delete is refused: 409 "已经有账用了它，只能停用". Nothing is deleted.
- Deleting an unknown id returns 404.
- Deleting a top category that has any sub-category returns 409.
- Deleting the salary or CPF category returns 409.

## Acceptance criteria
| # | Check | How |
|---|---|---|
| D1 | An unused tag / participant / account / category is deleted, and the list no longer has it | api test |
| D2 | A used item (one per kind) gets 409 and is still there; its list row has used=true | api test |
| D3 | A category with only an archived child, or one named in the home sum, is used | api test |
| D4 | A new sub-category without an icon gets its parent's icon; with an icon it keeps its own | api test |
| D5 | The edit sheet shows 删除 for an unused item and 停用 for a used one; tapping an emoji fills the field | browser |
