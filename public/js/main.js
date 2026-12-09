// Boot: ask for the language on the first open of this device, then load the app in it.
// The app is imported only after the choice, so every text is built in the chosen language.
import { hasLang, setLang } from './i18n.js';

async function run() {
  const { start } = await import('./app.js');
  start();
}

if (hasLang()) {
  run();
} else {
  const pick = /** @type {HTMLElement} */ (document.getElementById('lang-pick'));
  pick.hidden = false;
  pick.querySelectorAll('button[data-lang]').forEach((b) =>
    b.addEventListener('click', () => {
      setLang(/** @type {'zh' | 'en'} */ (/** @type {HTMLElement} */ (b).dataset.lang));
      pick.hidden = true;
      run();
    }),
  );
}
