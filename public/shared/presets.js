// Names of the built-in rows (migrations 0002, 0004, 0005). A row keeps its preset_key until the
// user renames it; while it has one, its name is shown from here in the current language.
// Keys are stored in the database: never rename one. Migration 0006 maps the seeded names to them.

/** @type {Record<string, { zh: string, en: string }>} */
export const PRESETS = {
  'acct.cash': { zh: '现金', en: 'Cash' },
  'acct.bank': { zh: '银行卡', en: 'Bank card' },
  'acct.cpf': { zh: '公积金', en: 'CPF' },
  'cat.food': { zh: '餐饮', en: 'Food' },
  'cat.transport': { zh: '交通', en: 'Transport' },
  'cat.shopping': { zh: '购物', en: 'Shopping' },
  'cat.daily': { zh: '日用', en: 'Daily needs' },
  'cat.housing': { zh: '住房', en: 'Housing' },
  'cat.utilities': { zh: '水电网', en: 'Utilities' },
  'cat.fun': { zh: '娱乐', en: 'Entertainment' },
  'cat.medical': { zh: '医疗', en: 'Medical' },
  'cat.education': { zh: '教育', en: 'Education' },
  'cat.gifts': { zh: '人情', en: 'Gifts' },
  'cat.travel': { zh: '旅行', en: 'Travel' },
  'cat.other': { zh: '其他', en: 'Other' },
  'cat.cpf': { zh: '公积金', en: 'CPF' },
  'cat.salary': { zh: '工资', en: 'Salary' },
  'cat.bonus': { zh: '奖金', en: 'Bonus' },
  'cat.reimburse': { zh: '报销', en: 'Reimbursement' },
  'cat.interest': { zh: '利息', en: 'Interest' },
  'cat.other_income': { zh: '其他收入', en: 'Other income' },
  'cat.breakfast': { zh: '早餐', en: 'Breakfast' },
  'cat.lunch': { zh: '午餐', en: 'Lunch' },
  'cat.dinner': { zh: '晚餐', en: 'Dinner' },
  'cat.snacks': { zh: '零食饮料', en: 'Snacks & drinks' },
  'cat.groceries': { zh: '买菜', en: 'Groceries' },
  'cat.transit': { zh: '地铁公交', en: 'Public transport' },
  'cat.taxi': { zh: '打车', en: 'Taxi' },
  'cat.fuel': { zh: '加油', en: 'Fuel' },
  'cat.parking': { zh: '停车', en: 'Parking' },
  'cat.clothes': { zh: '衣服', en: 'Clothes' },
  'cat.gadgets': { zh: '数码', en: 'Electronics' },
  'cat.home': { zh: '家居', en: 'Home' },
  'cat.household': { zh: '日用品', en: 'Household items' },
  'cat.haircut': { zh: '理发', en: 'Haircut' },
  'cat.rent': { zh: '房租', en: 'Rent' },
  'cat.property': { zh: '物业', en: 'Property fees' },
  'cat.movies': { zh: '电影', en: 'Movies' },
  'cat.games': { zh: '游戏', en: 'Games' },
  'cat.sports': { zh: '运动', en: 'Sports' },
  'cat.doctor': { zh: '看病', en: 'Doctor' },
  'cat.medicine': { zh: '药品', en: 'Medicine' },
  'person.me': { zh: '我', en: 'Me' },
};

/**
 * The name to show: the preset's name in this language, else the stored name.
 * @param {{ name: string, preset_key?: string | null }} row @param {'zh' | 'en'} lang
 */
export function displayName(row, lang) {
  const preset = row.preset_key ? PRESETS[row.preset_key] : undefined;
  return preset ? preset[lang] : row.name;
}
