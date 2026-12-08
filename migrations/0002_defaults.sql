-- First-run defaults (docs/features/v1.md S1). Runs once, like every migration.

INSERT INTO accounts (name, type, currency, opening_cents, icon, color, sort, created_at) VALUES
  ('现金', 'cash', 'SGD', 0, '💵', '#34C759', 1, 0),
  ('银行卡', 'bank', 'SGD', 0, '🏦', '#007AFF', 2, 0),
  ('CPF', 'cpf', 'SGD', 0, '🏛️', '#5856D6', 3, 0);

INSERT INTO categories (kind, name, icon, color, sort, created_at) VALUES
  ('expense', '餐饮', '🍜', '#FF9500', 1, 0),
  ('expense', '交通', '🚇', '#007AFF', 2, 0),
  ('expense', '购物', '🛍️', '#FF2D55', 3, 0),
  ('expense', '日用', '🧴', '#5AC8FA', 4, 0),
  ('expense', '住房', '🏠', '#A2845E', 5, 0),
  ('expense', '水电网', '💡', '#FFCC00', 6, 0),
  ('expense', '娱乐', '🎮', '#AF52DE', 7, 0),
  ('expense', '医疗', '💊', '#FF3B30', 8, 0),
  ('expense', '教育', '📚', '#5856D6', 9, 0),
  ('expense', '人情', '🎁', '#FF6482', 10, 0),
  ('expense', '旅行', '✈️', '#30B0C7', 11, 0),
  ('expense', '其他', '📦', '#8E8E93', 12, 0),
  ('expense', 'CPF', '🏛️', '#5856D6', 13, 0),
  ('income', '工资', '💼', '#34C759', 1, 0),
  ('income', '奖金', '🏆', '#FFCC00', 2, 0),
  ('income', '报销', '🧾', '#5AC8FA', 3, 0),
  ('income', '利息', '📈', '#30B0C7', 4, 0),
  ('income', '其他收入', '💰', '#8E8E93', 5, 0);

INSERT INTO settings (key, value) VALUES
  ('base_currency', 'SGD'),
  ('cpf_rate', '0.2'),
  ('salary_category_id', (SELECT id FROM categories WHERE kind = 'income' AND name = '工资')),
  ('cpf_category_id', (SELECT id FROM categories WHERE kind = 'expense' AND name = 'CPF'));
