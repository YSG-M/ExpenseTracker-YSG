// The add / edit sheet: type, amount pad, category, account, currency, date, note, tags, participants, transfer.
import { call, ApiError } from '../api.js';
import { store, byId } from '../store.js';
import { h, errorText } from '../ui/dom.js';
import { openSheet } from '../ui/sheet.js';
import { textField, selectField, segmented, group } from '../ui/fields.js';
import { numpad } from '../ui/numpad.js';
import { toast } from '../ui/toast.js';
import { centsToInput } from '../ui/format.js';
import { CURRENCIES } from '../../shared/currencies.js';
import { localToday } from '../../shared/period.js';
import { convertCents } from '../../shared/money.js';
import {
  categoryPicker,
  tagPicker,
  participantPicker,
  defaultParticipantIds,
  accountSelect,
} from './entry-parts.js';
import { rateLine, toBase, clearRates } from './entry-rate.js';

/** @typedef {import('./entry-row.js').Entry} Entry */
/** @typedef {{ entry?: Entry, preset?: Partial<Entry>, onChange: () => void }} SheetOptions */

const KINDS = [
  { value: 'expense', label: '支出' },
  { value: 'income', label: '收入' },
  { value: 'transfer', label: '转账' },
];

/** Starting values: the entry being edited, or a preset ("再记一笔"), or defaults. @param {SheetOptions} opts */
function initialState({ entry, preset = {} }) {
  const src = /** @type {Partial<Entry>} */ (entry ?? preset);
  const account = byId(store.accounts, src.account_id) ?? store.accounts.find((a) => !a.archived);
  const defaults = {
    kind: /** @type {Entry['kind']} */ ('expense'),
    currency: account?.currency ?? store.settings.base_currency,
    to_account_id: /** @type {number | null} */ (null),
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
    title: 'CPF（自动）',
    body: [h('p', { class: 'group-footer' }, '这是工资自动生成的 CPF 记录。改或删工资那笔，它会跟着变。')],
  });
}

/** @param {SheetOptions} opts */
function openEditor(opts) {
  const state = initialState(opts);
  const display = h('div', { class: 'amount-display' });
  const rate = rateLine();
  const currency = selectField(
    '币种',
    Object.keys(CURRENCIES).map((c) => ({ value: c, label: c })),
    state.currency,
  );
  const date = textField('日期', state.occurred_on, { type: 'date' });
  const note = textField('备注', state.note, { maxlength: 200 });
  const kindArea = h('div');
  /** @type {{ el: Node[], read: () => Record<string, unknown> }} */
  let kindFields = { el: [], read: () => ({}) };

  const refresh = () => {
    display.textContent = state.amount || '0';
    rate.update(currency.value(), date.value(), state.amount).catch(() => {});
  };
  const pad = numpad(state.amount, (t) => ((state.amount = t), refresh()));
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
    title: opts.entry ? '编辑' : '记一笔',
    saveLabel: '保存',
    body: [
      kind.el,
      h('div', { class: 'amount-box' }, display, currency.select),
      rate.el,
      kindArea,
      ...group('', [date.el, note.el]),
      pad.el,
      opts.entry ? deleteButton(opts.entry, () => close(), opts.onChange) : null,
    ].filter((x) => x !== null),
    onSave: () => save(opts, payload(), rate),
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
    };
    toast(
      res.cpf_added ? '已保存，并自动记了 CPF' : '已保存',
      opts.entry
        ? {}
        : {
            action: {
              label: '再记一笔',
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
  const account = accountSelect('账户', state.account_id);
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
      h('h3', { class: 'group-header' }, '参与者'),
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

/** Transfer: from, to, and the received amount when currencies differ. */
function transferFields(
  /** @type {ReturnType<typeof initialState>} */ state,
  /** @type {any} */ currency,
  /** @type {() => void} */ refresh,
) {
  const from = accountSelect('转出', state.account_id);
  const to = accountSelect(
    '转入',
    state.to_account_id ?? store.accounts.find((a) => !a.archived && a.id !== state.account_id)?.id ?? null,
  );
  const received = textField('到账金额', state.to_amount, { inputmode: 'decimal' });
  const sync = async () => {
    const a = byId(store.accounts, Number(from.value()));
    const b = byId(store.accounts, Number(to.value()));
    currency.select.value = a?.currency ?? currency.value();
    received.el.hidden = !a || !b || a.currency === b.currency;
    if (!received.el.hidden && a && b && !received.value())
      await prefill(received, a.currency, b.currency, state);
    refresh();
  };
  from.select.addEventListener('change', sync);
  to.select.addEventListener('change', sync);
  sync().catch((err) => toast(errorText(err)));
  return {
    el: group('', [from.el, to.el, received.el]),
    read: () => ({
      account_id: Number(from.value()),
      to_account_id: Number(to.value()),
      to_amount: received.el.hidden ? undefined : received.value(),
    }),
  };
}

/** Fills the received amount from today's rates when both are known. */
async function prefill(
  /** @type {any} */ received,
  /** @type {string} */ fromCur,
  /** @type {string} */ toCur,
  /** @type {any} */ state,
) {
  const [a, b] = await Promise.all([toBase(fromCur, state.occurred_on), toBase(toCur, state.occurred_on)]);
  const cents = Number(state.amount) * 100;
  if (a && b && cents > 0) received.input.value = centsToInput(convertCents(Math.round(cents), a / b));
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
            label: '撤销',
            run: () => call('POST', `/api/transactions/${entry.id}/restore`).then(onChange),
          },
        });
      },
    },
    '删除',
  );
}
