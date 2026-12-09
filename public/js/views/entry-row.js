// One entry in a list: icon, category (or "A → B" for transfers), note, tags, participants, signed amount.
import { store, byId } from '../store.js';
import { h, badge } from '../ui/dom.js';
import { formatCents } from '../../shared/money.js';
import { t } from '../i18n.js';

/**
 * @typedef {{ id: number, kind: 'expense' | 'income' | 'transfer', account_id: number, to_account_id: number | null,
 *   amount_cents: number, to_amount_cents: number | null, currency: string, base_cents: number, occurred_on: string,
 *   category_id: number | null, note: string, linked_id: number | null, tag_ids: number[], participant_ids?: number[] }} Entry
 */

/** "银行卡 → 👩 老婆" or "银行卡 → 现金". @param {Entry} e */
function transferTitle(e) {
  const p = e.to_account_id ? null : byId(store.participants, e.participant_ids?.[0]);
  const target = e.to_account_id
    ? byId(store.accounts, e.to_account_id)?.name
    : p && `${p.icon} ${p.name}`.trim();
  return `${byId(store.accounts, e.account_id)?.name ?? '?'} → ${target ?? '?'}`;
}

/** @param {Entry} e */
function title(e) {
  if (e.kind === 'transfer') return transferTitle(e);
  const c = byId(store.categories, e.category_id);
  const parent = c?.parent_id ? byId(store.categories, c.parent_id) : null;
  return parent ? `${parent.name} › ${c?.name}` : (c?.name ?? '?');
}

/** @param {Entry} e */
function subtitle(e) {
  const tags = e.tag_ids.map((id) => byId(store.tags, id)?.name).filter(Boolean);
  const people = (e.kind === 'transfer' ? [] : (e.participant_ids ?? []))
    .map((id) => byId(store.participants, id))
    .filter(Boolean);
  const who = people.map((p) => `${p?.icon} ${p?.name}`.trim()).join(' ');
  const account = e.kind === 'transfer' ? '' : byId(store.accounts, e.account_id)?.name;
  return [e.linked_id ? t(e.note) : e.note, ...tags.map((name) => `#${name}`), who, account]
    .filter(Boolean)
    .join(' · ');
}

/** @param {Entry} e */
export function entryAmount(e) {
  const sign = e.kind === 'expense' ? '-' : e.kind === 'income' ? '+' : '';
  const main = h('span', { class: `amount ${e.kind}` }, sign + formatCents(e.amount_cents, e.currency));
  if (e.currency === store.settings.base_currency || e.kind === 'transfer') return main;
  return h(
    'span',
    { class: 'amount-col' },
    main,
    h('span', { class: 'cell-sub' }, `≈ ${formatCents(e.base_cents, store.settings.base_currency)}`),
  );
}

/** @param {Entry} e @param {(e: Entry) => void} onOpen */
export function entryRow(e, onOpen) {
  const c = byId(store.categories, e.category_id);
  const icon = e.kind === 'transfer' ? badge('⇄', '#8E8E93') : badge(c?.icon ?? '', c?.color ?? '');
  return h(
    'button',
    { type: 'button', class: 'row cell', onclick: () => onOpen(e) },
    icon,
    h(
      'span',
      { class: 'cell-main' },
      h(
        'span',
        { class: 'cell-title' },
        title(e),
        e.linked_id ? h('span', { class: 'chip' }, t('自动')) : null,
      ),
      h('span', { class: 'cell-sub' }, subtitle(e)),
    ),
    entryAmount(e),
  );
}
