// Boot: login gate, then the tab bar with one navigation stack per tab.
import { call, ApiError } from './api.js';
import { refresh } from './store.js';
import { h, clear, errorText } from './ui/dom.js';
import { createStack } from './ui/nav.js';
import { toast } from './ui/toast.js';
import { accountsPage } from './views/accounts.js';
import { settingsPage } from './views/settings.js';
import { placeholderPage } from './views/placeholder.js';
import { homePage } from './views/home.js';
import { recordsPage } from './views/records.js';

const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** Tab registry: add a tab by adding a line here. */
const TABS = [
  { id: 'home', label: '首页', icon: '◉', page: homePage },
  { id: 'records', label: '明细', icon: '☰', page: recordsPage() },
  { id: 'reports', label: '报表', icon: '◔', page: placeholderPage('报表', 'S5') },
  { id: 'accounts', label: '账户', icon: '▤', page: accountsPage },
  { id: 'settings', label: '设置', icon: '⚙', page: settingsPage },
];

function showLogin() {
  $('app').hidden = true;
  $('login').hidden = false;
  $('password').focus();
}

async function showApp() {
  $('login').hidden = true;
  $('app').hidden = false;
  await refresh();
  const view = $('view');
  const bar = clear($('tabbar'));
  const open = (/** @type {typeof TABS[number]} */ tab) => {
    location.hash = tab.id;
    bar
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-current', String(b.dataset.tab === tab.id)));
    createStack(view, tab.page);
    window.scrollTo(0, 0);
  };
  for (const tab of TABS) {
    bar.append(
      h(
        'button',
        { type: 'button', 'data-tab': tab.id, onclick: () => open(tab) },
        h('span', { class: 'tab-icon', 'aria-hidden': 'true' }, tab.icon),
        tab.label,
      ),
    );
  }
  open(TABS.find((t) => t.id === location.hash.slice(1)) ?? TABS[0]);
}

async function boot() {
  try {
    await call('GET', '/api/me');
    await showApp();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) showLogin();
    else $('login-error').textContent = errorText(err);
  }
}

window.addEventListener('unhandledrejection', (event) => {
  // Actions started from buttons report their errors here instead of failing silently.
  if (event.reason instanceof ApiError && event.reason.status === 401) showLogin();
  else toast(errorText(event.reason));
});

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = /** @type {HTMLInputElement} */ ($('password'));
  $('login-error').textContent = '';
  try {
    await call('POST', '/api/login', { password: input.value });
    input.value = '';
    await showApp();
  } catch (err) {
    $('login-error').textContent = errorText(err);
  }
});

boot();
