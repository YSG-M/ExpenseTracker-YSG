// 设置 › 导出与备份: CSV for a period, full JSON backup, restore from a backup file.
import { call, ApiError } from '../api.js';
import { refresh } from '../store.js';
import { h, errorText } from '../ui/dom.js';
import { textField, group } from '../ui/fields.js';
import { dangerButton } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { localToday } from '../../shared/period.js';
import { t, lang } from '../i18n.js';

const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** Downloads a GET endpoint as a file (keeps the session cookie, no new window). @param {string} path */
async function download(path) {
  const res = await fetch(path, { credentials: 'same-origin', headers: { 'x-lang': lang() } });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data.error || t('下载失败（{status}）', { status: res.status }), data);
  }
  const name =
    /filename="([^"]+)"/.exec(res.headers.get('content-disposition') || '')?.[1] ?? 'ledger-download';
  const url = URL.createObjectURL(await res.blob());
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** @type {import('../ui/nav.js').Page} */
export const backupPage = {
  title: t('导出与备份'),
  render(content, stack) {
    const today = localToday();
    const from = textField(t('从'), `${today.slice(0, 4)}-01-01`, { type: 'date' });
    const to = textField(t('到'), today, { type: 'date' });
    const csvBtn = h('button', { type: 'button', class: 'row row-button' }, t('导出 CSV'));
    csvBtn.addEventListener('click', () =>
      download(`/api/export/csv?from=${from.value()}&to=${to.value()}`).catch((e) => toast(errorText(e))),
    );
    const backupBtn = h('button', { type: 'button', class: 'row row-button' }, t('下载完整备份（JSON）'));
    backupBtn.addEventListener('click', () => download('/api/backup').catch((e) => toast(errorText(e))));
    content.append(
      ...group(t('导出 CSV（Excel 可直接打开）'), [from.el, to.el, csvBtn]),
      ...group(t('备份'), [backupBtn]),
      h(
        'p',
        { class: 'group-footer' },
        t('备份包含所有记录、分类、标签、账户、预算和汇率。建议每月下载一次，存到云盘。'),
      ),
      ...restoreGroup(stack),
    );
  },
};

/** File picker + two-tap confirm. @param {import('../ui/nav.js').Stack} stack */
function restoreGroup(stack) {
  const status = h('p', { class: 'group-footer' }, t('恢复会用备份里的数据替换现在的全部数据。'));
  const input = /** @type {HTMLInputElement} */ (
    h('input', { type: 'file', accept: '.json,application/json', class: 'file-input' })
  );
  /** @type {unknown} */
  let parsed = null;
  const confirm = dangerButton(t('用这个备份替换全部数据'), async () => {
    if (!parsed) return toast('先选一个备份文件');
    const res = await call('POST', '/api/backup/restore', parsed);
    await refresh();
    toast(t('已恢复 {count} 条记录', { count: res.counts.transactions }));
    stack.refresh();
  });
  confirm.hidden = true;
  input.addEventListener('change', async () => {
    parsed = null;
    confirm.hidden = true;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return void (status.textContent = t('文件太大（最多 5 MB）'));
    try {
      parsed = JSON.parse(await file.text());
      status.textContent = t('已选：{file}。再点下面的按钮两次确认恢复。', { file: file.name });
      confirm.hidden = false;
    } catch {
      status.textContent = t('这不是一个有效的备份文件');
    }
  });
  return [...group(t('从备份恢复'), [h('label', { class: 'row' }, input), confirm]), status];
}
