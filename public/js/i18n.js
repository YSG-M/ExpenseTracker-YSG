// The page's language: chosen once per device (localStorage), asked on first open. t() translates.
import { translate, isLang } from '../shared/i18n.js';

const KEY = 'lang';

function stored() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // storage blocked (private mode): ask again next time
  }
}

/** @type {import('../shared/i18n.js').Lang | null} */
let current = (() => {
  const s = stored();
  return isLang(s) ? s : null;
})();

/** @returns {import('../shared/i18n.js').Lang} */
export const lang = () => current ?? 'zh';

/** True once a language was chosen on this device. */
export const hasLang = () => current !== null;

/** @param {import('../shared/i18n.js').Lang} next */
export function setLang(next) {
  current = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // kept for this visit only
  }
}

/** Each language in its own words, for the switch in Settings. */
export const LANG_NAMES = { zh: '中文', en: 'English' };

/** @param {string} text Chinese source text @param {import('../shared/i18n.js').Params} [params] */
export const t = (text, params) => translate(lang(), text, params);
