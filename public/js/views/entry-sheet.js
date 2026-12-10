// The add / edit sheet: type, amount pad, category, account, currency, date, note, tags, participants, transfer.
import { call, ApiError } from '../api.js';
import { store, byId } from '../store.js';
import { h } from '../ui/dom.js';
import { openSheet } from '../ui/sheet.js';
import { textField, selectField, segmented, group } from '../ui/fields.js';
import { numpad } from '../ui/numpad.js';
import { toast } from '../ui/toast.js';
import { centsToInput } from '../ui/format.js';
import { CURRENCIES } from '../../shared/currencies.js';
import { localToday } from '../../shared/period.js';
import {
  categoryPicker,
  tagPicker,
  participantPicker,
  defaultParticipantIds,
  accountSelect,
} from './entry-parts.js';
import { rateLine, clearRates } from './entry-rate.js';
import { transferFields } from './entry-transfer.js';
import { t } from '../i18n.js';

/** @typedef {import('./entry-row.js').Entry} Entry */
/** @typedef {{ entry?: Entry, preset?: Partial<Entry>, onChange: () => void }} SheetOptions */

const KINDS = [
  { value: 'expense', label: t('支出') },
  { value: 'income', label: t('收入') },
  { value: 'transfer', label: t('转账') },
];

/** The person an edited transfer went to. @param {Entry | undefined} entry @returns {number | null} */
function transferPerson(entry) {
  return entry?.kind === 'transfer' ? (entry.participant_ids?.[0] ?? null) : null;
}

/** Starting values: the entry being edited, or a preset ("再记一笔"), or defaults. @param {SheetOptions} opts */
function initialState({ entry, preset = {} }) {
  const src = /** @type {Partial<Entry>} */ (entry ?? preset);
  const account = byId(store.accounts, src.account_id) ?? store.accounts.find((a) => !a.archived);
  const defaults = {
    kind: /** @type {Entry['kind']} */ ('expense'),
    currency: account?.currency ?? store.settings.base_currency,
    to_account_id: /** @type {number | null} */ (null),
    to_participant_id: transferPerson(entry),
    category_id: /** @type {number | null} */ (null),
    tag_ids: /** @type {number[]} */ ([]),
    participant_ids: entry ? [] : defaultParticipantIds(),
  };
  const given = Object.fromEntries(
    Object.entries(src).filter(([k, v]) => k in defaults && v !== undefined && v !== null),
  );
  return { ...defaults, ...given, account_id: account?.id ?? null, ...editedValues(entry) };
}

/** Amount, date and note of the entry being edited (or empty for a new one). @param {Entry | undefined} entry */
function editedValues(entry) {
  if (!entry) return { amount: '', to_amount: '', occurred_on: localToday(), note: '' };
  return {
    amount: centsToInput(entry.amount_cents),
    to_amount: entry.to_amount_cents ? centsToInput(entry.to_amount_cents) : '',
    occurred_on: entry.occurred_on,
    note: entry.note,
  };
}

/** @param {SheetOptions} opts */
export function openEntrySheet(opts) {
  if (!opts.entry?.linked_id) return openEditor(opts);
  openSheet({
    title: t('公积金（自动）'),
    body: [
      h(
        'p',
        { class: 'group-footer' },
        t('这是工资自动转到公积金账户的那部分（CPF）。改或删工资那笔，它会跟着变。'),
      ),
    ],
  });
}

/** @param {SheetOptions} opts */
function openEditor(opts) {
  const state = initialState(opts);
  const display = h('div', { class: 'amount-display' });
  const rate = rateLine();
  const currency = selectField(
    t('币种'),
    Object.keys(CURRENCIES).map((c) => ({ value: c, label: c })),
    state.currency,
  );
  const date = textField(t('日期'), state.occurred_on, { type: 'date' });
  const note = textField(t('备注'), state.note, { maxlength: 200 });
  const kindArea = h('div');
  /** @type {{ el: Node[], read: () => Record<string, unknown> }} */
  let kindFields = { el: [], read: () => ({}) };

  const refresh = () => {
    display.textContent = state.amount || '0';
    rate.update(currency.value(), date.value(), state.amount).catch(() => {});
  };
  const pad = numpad(state.amount, (typed) => ((state.amount = typed), refresh()));
  const drawKind = () => {
    kindFields =
      state.kind === 'transfer'
        ? transferFields(state, currency, refresh)
        : categoryFields(state, currency, refresh);
    kindArea.replaceChildren(...kindFields.el);
  };
  const kind = segmented(KINDS, state.kind, (k) => ((state.kind = /** @type {any} */ (k)), drawKind()));
  currency.select.addEventListener('change', refresh);
  date.input.addEventListener('change', refresh);
  drawKind();
  refresh();

  const payload = () => ({
    kind: state.kind,
    amount: state.amount.replace(/\.$/, ''),
    currency: currency.value(),
    occurred_on: date.value(),
    note: note.value(),
    ...kindFields.read(),
    ...(rate.manual() ? { manual_rate: rate.manual() } : {}),
  });

  const close = openSheet({
    title: opts.entry ? t('编辑') : t('记一笔'),
    saveLabel: t('保存'),
    body: [
      kind.el,
      kindArea,
      ...group('', [date.el, note.el]),
      opts.entry ? deleteButton(opts.entry, () => close(), opts.onChange) : null,
    ].filter((x) => x !== null),
    // Amount and pad stay at the bottom, so a short phone screen never hides them.
    dock: [h('div', { class: 'amount-box' }, display, currency.select), rate.el, pad.el],
    onSave: () => save(opts, payload(), rate),
    onClose: pad.listen(),
  });
}

/** @param {SheetOptions} opts @param {Record<string, any>} body @param {ReturnType<typeof rateLine>} rate */
async function save(opts, body, rate) {
  try {
    const path = opts.entry ? `/api/transactions/${opts.entry.id}` : '/api/transactions';
    const res = await call(opts.entry ? 'PUT' : 'POST', path, body);
    if (body.manual_rate) clearRates();
    opts.onChange();
    const again = {
      kind: body.kind,
      account_id: body.account_id,
      category_id: body.category_id,
      currency: body.currency,
      to_account_id: body.to_account_id,
      to_participant_id: body.to_participant_id,
    };
    toast(
      res.cpf_added ? t('已保存，并自动记了公积金') : t('已保存'),
      opts.entry
        ? {}
        : {
            action: {
              label: t('再记一笔'),
              run: () => openEntrySheet({ preset: again, onChange: opts.onChange }),
            },
            ms: 5000,
          },
    );
  } catch (err) {
    if (err instanceof ApiError && err.data.missing_rate) rate.showMissing(err.data.missing_rate);
    throw err;
  }
}

/** Expense / income: category grid, account, tags, participants. */
function categoryFields(
  /** @type {ReturnType<typeof initialState>} */ state,
  /** @type {any} */ currency,
  /** @type {() => void} */ refresh,
) {
  const kind = /** @type {'expense' | 'income'} */ (state.kind);
  const picker = categoryPicker(
    kind,
    byId(store.categories, state.category_id)?.kind === kind ? state.category_id : null,
    store.recentCategoryIds,
  );
  const account = accountSelect(t('账户'), state.account_id);
  const tags = tagPicker(state.tag_ids);
  const people = participantPicker(state.participant_ids);
  account.select.addEventListener('change', () => {
    state.account_id = Number(account.value());
    currency.select.value = byId(store.accounts, state.account_id)?.currency ?? currency.value();
    refresh();
  });
  return {
    el: [
      picker.el,
      ...group('', [account.el]),
      tags.el,
      h('h3', { class: 'group-header' }, t('参与者')),
      people.el,
    ],
    read: () => (
      (state.category_id = picker.value()),
      {
        category_id: picker.value(),
        account_id: Number(account.value()),
        tag_ids: tags.value(),
        participant_ids: people.value(),
      }
    ),
  };
}

/** Delete with 5 s undo (the CPF twin of a salary goes with it). */
function deleteButton(
  /** @type {Entry} */ entry,
  /** @type {() => void} */ close,
  /** @type {() => void} */ onChange,
) {
  return h(
    'button',
    {
      type: 'button',
      class: 'row row-button danger delete-entry',
      onclick: async () => {
        await call('DELETE', `/api/transactions/${entry.id}`);
        close();
        onChange();
        toast('已删除', {
          ms: 5000,
          action: {
            label: t('撤销'),
            run: () => call('POST', `/api/transactions/${entry.id}/restore`).then(onChange),
          },
        });
      },
    },
    t('删除'),
  );
}
