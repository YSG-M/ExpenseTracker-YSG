// The app after the language is known: login gate, then the tab bar with one navigation stack per tab.
import { icon } from './ui/art.js';
import { call, ApiError } from './api.js';
import { refresh } from './store.js';
import { h, clear, errorText } from './ui/dom.js';
import { createStack } from './ui/nav.js';
import { toast } from './ui/toast.js';
import { t, lang } from './i18n.js';
import { accountsPage } from './views/accounts.js';
import { settingsPage } from './views/settings.js';
import { homePage } from './views/home.js';
import { recordsPage } from './views/records.js';
import { reportsPage } from './views/reports.js';

const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** Tab registry: add a tab by adding a line here. */
const TABS = [
  { id: 'home', label: t('首页'), icon: icon('home'), page: homePage },
  { id: 'records', label: t('明细'), icon: icon('records'), page: recordsPage() },
  { id: 'reports', label: t('报表'), icon: icon('reports'), page: reportsPage },
  { id: 'accounts', label: t('账户'), icon: icon('accounts'), page: accountsPage },
  { id: 'settings', label: t('设置'), icon: icon('settings'), page: settingsPage },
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
  open(TABS.find((tab) => tab.id === location.hash.slice(1)) ?? TABS[0]);
}

/** Static texts of index.html, in the chosen language. */
function labelPage() {
  document.documentElement.lang = lang() === 'en' ? 'en' : 'zh-CN';
  document.title = t('记账');
  $('login-title').textContent = t('记账');
  $('password').setAttribute('placeholder', t('密码'));
  $('password-label').textContent = t('密码');
  $('login-submit').textContent = t('登录');
  $('tabbar').setAttribute('aria-label', t('主菜单'));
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

/** Called by main.js once the language is set. */
export function start() {
  labelPage();
  boot();
}
