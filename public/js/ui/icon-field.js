// Icon row for edit sheets: a text field for any emoji, plus a grid of common ones to tap.
import { h } from './dom.js';
import { textField, segmented } from './fields.js';
import { t } from '../i18n.js';

const SETS = [
  { value: 'food', label: t('吃喝'), icons: '🍜 🍚 🍱 🥐 🍔 🍕 🍣 🥗 ☕ 🧋 🍺 🍷 🍰 🍎 🛒 🥛' },
  { value: 'home', label: t('生活'), icons: '🏠 🔑 💡 💧 📱 💻 🧴 🧻 👕 👟 💊 🏥 💇 🐶 🎁 🧺' },
  { value: 'go', label: t('出行'), icons: '🚕 🚇 🚌 🚗 ⛽ 🅿️ ✈️ 🚄 🏨 🧳 🚲 🛵 🗺️ 🎫 🚢 ⛱️' },
  { value: 'people', label: t('人物'), icons: '🙂 👩 👨 👧 👦 👶 👴 👵 🧑 👫 👪 💑 🐱 🤝 😎 🥳' },
  { value: 'more', label: t('其他'), icons: '💰 💼 💳 🏦 💵 📈 🎮 🎬 📚 🎓 🏋️ 🎵 ⭐ 📦 ❤️ 🛡️' },
];

/** @param {string} value @param {string} placeholder */
export function iconField(value, placeholder) {
  const field = textField(t('图标'), value, { maxlength: 16, placeholder });
  const grid = h('div', { class: 'icon-grid' });
  const mark = () =>
    grid
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === field.input.value)));
  const show = (/** @type {string} */ set) => {
    const icons = (SETS.find((s) => s.value === set) ?? SETS[0]).icons.split(' ');
    grid.replaceChildren(
      ...icons.map((icon) =>
        h(
          'button',
          { type: 'button', 'aria-label': icon, onclick: () => ((field.input.value = icon), mark()) },
          icon,
        ),
      ),
    );
    mark();
  };
  const start = SETS.find((s) => s.icons.split(' ').includes(value))?.value ?? SETS[0].value;
  const tabs = segmented(SETS, start, show);
  field.input.addEventListener('input', mark);
  show(start);
  return { el: field.el, picker: h('div', { class: 'row icon-picker' }, tabs.el, grid), value: field.value };
}
