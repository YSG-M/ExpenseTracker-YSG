// Translation shared by the page and the Worker. The Chinese text is the key (gettext style);
// English comes from i18n-en.js, and Chinese needs no table. {name} placeholders take params.
import { EN } from './i18n-en.js';

export const LANGS = /** @type {const} */ (['zh', 'en']);
/** @typedef {typeof LANGS[number]} Lang */

/** @param {unknown} x @returns {x is Lang} */
export function isLang(x) {
  return x === 'zh' || x === 'en';
}

/**
 * A param is shown as is, unless it is itself a key (a label such as 分类) or a nested
 * { text, params } message, which are translated too.
 * @typedef {string | number | { text: string, params?: Params }} Param
 * @typedef {Record<string, Param>} Params
 */

/** @param {Lang} lang @param {string} text @param {Params} [params] @returns {string} */
export function translate(lang, text, params) {
  const word = (/** @type {string} */ s) => (lang === 'en' && Object.hasOwn(EN, s) ? EN[s] : s);
  return word(text).replace(/\{(\w+)\}/g, (whole, key) => {
    const p = params?.[key];
    if (p === undefined) return whole;
    if (typeof p === 'object') return translate(lang, p.text, p.params);
    return typeof p === 'string' ? word(p) : String(p);
  });
}
