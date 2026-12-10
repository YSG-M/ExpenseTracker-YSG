// iOS-style bottom sheet with 取消 / title / 完成 header.
import { h, errorText } from './dom.js';
import { t } from '../i18n.js';

/**
 * Opens a sheet. onSave may throw; its message is shown and the sheet stays open.
 * onClose runs once when the sheet closes (e.g. to remove a keyboard listener).
 * dock: nodes kept at the bottom of the sheet while the body scrolls (e.g. a number pad).
 * @param {{ title: string, body: Node[], dock?: Node[], saveLabel?: string, onSave?: () => Promise<void> | void, onClose?: () => void }} opts
 * @returns {() => void} close
 */
export function openSheet({ title, body, dock, saveLabel = t('完成'), onSave, onClose }) {
  const error = h('p', { class: 'error-text', role: 'alert' });
  const save = h('button', { type: 'button', class: 'sheet-save' }, saveLabel);
  const panel = h(
    'div',
    { class: dock ? 'sheet docked' : 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h(
      'header',
      { class: 'sheet-head' },
      h('button', { type: 'button', class: 'sheet-cancel', onclick: () => close() }, t('取消')),
      h('h2', null, title),
      onSave ? save : h('span'),
    ),
    h('div', { class: 'sheet-body' }, ...body, dock ? null : error),
    dock ? h('div', { class: 'sheet-dock' }, error, ...dock) : null,
  );
  const backdrop = h(
    'div',
    { class: 'backdrop', onclick: (/** @type {Event} */ e) => e.target === backdrop && close() },
    panel,
  );
  save.addEventListener('click', async () => {
    error.textContent = '';
    save.setAttribute('disabled', '');
    try {
      await onSave?.();
      close();
    } catch (err) {
      error.textContent = errorText(err);
    } finally {
      save.removeAttribute('disabled');
    }
  });
  const onKey = (/** @type {KeyboardEvent} */ e) => e.key === 'Escape' && close();
  document.addEventListener('keydown', onKey);
  document.body.append(backdrop);
  requestAnimationFrame(() => backdrop.classList.add('open'));
  function close() {
    document.removeEventListener('keydown', onKey);
    backdrop.remove();
    onClose?.();
  }
  return close;
}

/**
 * Two-step confirm inside a sheet: shows a destructive button that needs a second tap.
 * @param {string} label @param {() => Promise<void>} run
 */
export function dangerButton(label, run) {
  let armed = false;
  const btn = h('button', { type: 'button', class: 'row row-button danger' }, label);
  btn.addEventListener('click', async () => {
    if (!armed) {
      armed = true;
      btn.textContent = t('再点一次确认{label}', { label });
      return;
    }
    await run();
  });
  return btn;
}
