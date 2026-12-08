// Supported currencies: the ones the ECB / Frankfurter publishes rates for (checked 2026-12-08).
// Pure data shared by the browser and the Worker.

/** @type {Record<string, string>} code → Chinese name */
export const CURRENCIES = {
  SGD: '新加坡元',
  CNY: '人民币',
  USD: '美元',
  MYR: '马来西亚林吉特',
  HKD: '港币',
  EUR: '欧元',
  GBP: '英镑',
  JPY: '日元',
  KRW: '韩元',
  AUD: '澳元',
  NZD: '新西兰元',
  CAD: '加元',
  CHF: '瑞士法郎',
  THB: '泰铢',
  IDR: '印尼盾',
  PHP: '菲律宾比索',
  INR: '印度卢比',
  SEK: '瑞典克朗',
  NOK: '挪威克朗',
  DKK: '丹麦克朗',
  PLN: '波兰兹罗提',
  CZK: '捷克克朗',
  HUF: '匈牙利福林',
  RON: '罗马尼亚列伊',
  ISK: '冰岛克朗',
  TRY: '土耳其里拉',
  ILS: '以色列谢克尔',
  ZAR: '南非兰特',
  BRL: '巴西雷亚尔',
  MXN: '墨西哥比索',
};

/** @param {unknown} code */
export function isCurrency(code) {
  return typeof code === 'string' && Object.hasOwn(CURRENCIES, code);
}
