-- Two languages (docs/features/i18n.md): built-in rows get a preset_key so their names can be shown
-- in the chosen language. Only seeded rows (created_at = 0) whose name was never changed get a key.
-- Keys must match public/shared/presets.js (checked by test/db/preset-keys.test.mjs).
ALTER TABLE accounts ADD COLUMN preset_key TEXT;
ALTER TABLE categories ADD COLUMN preset_key TEXT;
ALTER TABLE participants ADD COLUMN preset_key TEXT;

UPDATE accounts SET preset_key = CASE name
    WHEN '现金' THEN 'acct.cash' WHEN '银行卡' THEN 'acct.bank' WHEN 'CPF' THEN 'acct.cpf' END
  WHERE created_at = 0;

UPDATE participants SET preset_key = 'person.me' WHERE created_at = 0 AND name = '我';

UPDATE categories SET preset_key = CASE name
    WHEN '餐饮' THEN 'cat.food' WHEN '交通' THEN 'cat.transport' WHEN '购物' THEN 'cat.shopping'
    WHEN '日用' THEN 'cat.daily' WHEN '住房' THEN 'cat.housing' WHEN '水电网' THEN 'cat.utilities'
    WHEN '娱乐' THEN 'cat.fun' WHEN '医疗' THEN 'cat.medical' WHEN '教育' THEN 'cat.education'
    WHEN '人情' THEN 'cat.gifts' WHEN '旅行' THEN 'cat.travel' WHEN '其他' THEN 'cat.other'
    WHEN 'CPF' THEN 'cat.cpf' END
  WHERE created_at = 0 AND kind = 'expense' AND parent_id IS NULL;

UPDATE categories SET preset_key = CASE name
    WHEN '工资' THEN 'cat.salary' WHEN '奖金' THEN 'cat.bonus' WHEN '报销' THEN 'cat.reimburse'
    WHEN '利息' THEN 'cat.interest' WHEN '其他收入' THEN 'cat.other_income' END
  WHERE created_at = 0 AND kind = 'income' AND parent_id IS NULL;

UPDATE categories SET preset_key = CASE name
    WHEN '早餐' THEN 'cat.breakfast' WHEN '午餐' THEN 'cat.lunch' WHEN '晚餐' THEN 'cat.dinner'
    WHEN '零食饮料' THEN 'cat.snacks' WHEN '买菜' THEN 'cat.groceries' WHEN '地铁公交' THEN 'cat.transit'
    WHEN '打车' THEN 'cat.taxi' WHEN '加油' THEN 'cat.fuel' WHEN '停车' THEN 'cat.parking'
    WHEN '衣服' THEN 'cat.clothes' WHEN '数码' THEN 'cat.gadgets' WHEN '家居' THEN 'cat.home'
    WHEN '日用品' THEN 'cat.household' WHEN '理发' THEN 'cat.haircut' WHEN '房租' THEN 'cat.rent'
    WHEN '物业' THEN 'cat.property' WHEN '电影' THEN 'cat.movies' WHEN '游戏' THEN 'cat.games'
    WHEN '运动' THEN 'cat.sports' WHEN '看病' THEN 'cat.doctor' WHEN '药品' THEN 'cat.medicine' END
  WHERE created_at = 0 AND kind = 'expense' AND parent_id IS NOT NULL;
