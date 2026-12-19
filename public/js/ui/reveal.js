// Amounts that stay hidden (****) until the eye (or its area) is tapped, and hide again after a number of
// seconds set in Settings. The number is kept per device, like the language.
import { icon } from './art.js';
import { h } from './dom.js';
import { t } from '../i18n.js';

const KEY = 'reveal_seconds';
export const DEFAULT_SECONDS = 10;
export const MIN_SECONDS = 1;
export const MAX_SECONDS = 3600;
export const MASK = '****';

/** Whole seconds within the limits, or null. Pure. @param {unknown} value */
export function cleanSeconds(value) {
  const n = Number(String(value ?? '').trim());
  return String(value ?? '').trim() !== '' && Number.isInteger(n) && n >= MIN_SECONDS && n <= MAX_SECONDS
    ? n
    : null;
}

/** The device's setting, or the default when unset, invalid or storage is blocked. */
export function revealSeconds() {
  try {
    return cleanSeconds(localStorage.getItem(KEY)) ?? DEFAULT_SECONDS;
  } catch {
    return DEFAULT_SECONDS;
  }
}

/** @param {number} seconds already checked with cleanSeconds */
export function setRevealSeconds(seconds) {
  try {
    localStorage.setItem(KEY, String(seconds));
  } catch {
    // storage blocked: the default stays
  }
}

/**
 * One eye button for a group of texts. text(cls, build) makes a span whose content is
 * build(show), where show(amount) returns the amount while revealed and MASK otherwise.
 */
export function revealer() {
  let shown = false;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  /** @type {{ el: HTMLElement, build: (show: (amount: string) => string) => string }[]} */
  const parts = [];
  const show = (/** @type {string} */ amount) => (shown ? amount : MASK);
  const button = h('button', { type: 'button', class: 'reveal-btn' }, icon('hidden'), icon('eye'));
  const draw = () => {
    for (const p of parts) p.el.textContent = p.build(show);
    button.setAttribute('aria-label', shown ? t('隐藏金额') : t('显示金额'));
    button.setAttribute('aria-pressed', String(shown));
  };
  const hide = () => {
    clearTimeout(timer);
    shown = false;
    draw();
  };
  const toggle = () => {
    if (shown) return hide();
    shown = true;
    draw();
    timer = setTimeout(hide, revealSeconds() * 1000);
  };
  button.addEventListener('click', toggle);
  draw();
  return {
    button,
    /**
     * Makes a whole area toggle the amounts. Taps on buttons inside it (the eye, links) keep
     * their own action.
     * @param {HTMLElement} area
     */
    area(area) {
      area.classList.add('reveal-area');
      area.addEventListener('click', (e) => {
        if (!(/** @type {Element} */ (e.target).closest('button, a'))) toggle();
      });
      return area;
    },
    /** @param {string} cls @param {(show: (amount: string) => string) => string} build */
    text(cls, build) {
      const el = h('span', { class: cls }, build(show));
      parts.push({ el, build });
      return el;
    },
  };
}
