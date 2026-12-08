-- Preset sub-categories under the default top categories (docs/features/participants.md part 2).
-- Only where the parent still exists by name; never duplicates an existing sub-category.
WITH preset (parent, name, icon, sort) AS (
  VALUES
    ('餐饮', '早餐', '🥐', 1), ('餐饮', '午餐', '🍱', 2), ('餐饮', '晚餐', '🍲', 3),
    ('餐饮', '零食饮料', '🧋', 4), ('餐饮', '买菜', '🥬', 5),
    ('交通', '地铁公交', '🚇', 1), ('交通', '打车', '🚕', 2), ('交通', '加油', '⛽', 3), ('交通', '停车', '🅿️', 4),
    ('购物', '衣服', '👕', 1), ('购物', '数码', '📱', 2), ('购物', '家居', '🛋️', 3),
    ('日用', '日用品', '🧻', 1), ('日用', '理发', '💇', 2),
    ('住房', '房租', '🔑', 1), ('住房', '物业', '🏢', 2),
    ('娱乐', '电影', '🎬', 1), ('娱乐', '游戏', '🎮', 2), ('娱乐', '运动', '🏸', 3),
    ('医疗', '看病', '🩺', 1), ('医疗', '药品', '💊', 2)
)
INSERT INTO categories (kind, parent_id, name, icon, color, sort, created_at)
SELECT 'expense', p.id, preset.name, preset.icon, p.color, preset.sort, 0
FROM preset
JOIN categories p ON p.kind = 'expense' AND p.parent_id IS NULL AND p.name = preset.parent
WHERE NOT EXISTS (SELECT 1 FROM categories c WHERE c.parent_id = p.id AND c.name = preset.name);
