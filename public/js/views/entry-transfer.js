// Transfer fields of the entry sheet: from one of my accounts to a person (participants list) or to another
// of my accounts; the received amount is asked only between accounts of different currencies.
import { store, byId } from '../store.js';
import { errorText } from '../ui/dom.js';
import { textField, selectField, group } from '../ui/fields.js';
import { toast } from '../ui/toast.js';
import { centsToInput } from '../ui/format.js';
import { convertCents } from '../../shared/money.js';
import { accountSelect } from './entry-parts.js';
import { toBase } from './entry-rate.js';
import { t } from '../i18n.js';

/** @typedef {{ account_id: number | null, to_account_id: number | null, to_participant_id: number | null, to_amount: string, amount: string, occurred_on: string }} TransferState */

/** "p:<id>" for a person, "a:<id>" for an account. People first; "我" (the default participant) is not offered. */
function targetOptions(/** @type {TransferState} */ state) {
  const me = store.participants.find((p) => !p.archived)?.id;
  const people = store.participants.filter(
    (p) => (!p.archived && p.id !== me) || p.id === state.to_participant_id,
  );
  const accounts = store.accounts.filter((a) => !a.archived || a.id === state.to_account_id);
  return [
    ...people.map((p) => ({ value: `p:${p.id}`, label: `${p.icon} ${p.name}`.trim() })),
    ...accounts.map((a) => ({
      value: `a:${a.id}`,
      label: t('我的账户 · {name} ({currency})', { name: a.name, currency: a.currency }),
    })),
  ];
}

/** @param {TransferState} state @param {{ value: string }[]} options */
function initialTarget(state, options) {
  if (state.to_account_id) return `a:${state.to_account_id}`;
  if (state.to_participant_id) return `p:${state.to_participant_id}`;
  return options[0]?.value ?? '';
}

/** @param {string} value @returns {{ kind: 'p' | 'a', id: number }} */
const parseTarget = (value) => ({ kind: value.startsWith('p:') ? 'p' : 'a', id: Number(value.slice(2)) });

/**
 * @param {TransferState} state @param {any} currency the currency select of the sheet
 * @param {() => void} refresh redraws the rate line
 */
export function transferFields(state, currency, refresh) {
  const from = accountSelect('转出', state.account_id);
  const options = targetOptions(state);
  const to = selectField(t('转给'), options, initialTarget(state, options));
  const received = textField(t('到账金额'), state.to_amount, { inputmode: 'decimal' });
  /** Between my accounts the currency is the from-account's; to a person it may be any. */
  const sync = async (/** @type {boolean} */ fromChanged) => {
    const a = byId(store.accounts, Number(from.value()));
    const target = parseTarget(to.value());
    const b = target.kind === 'a' ? byId(store.accounts, target.id) : undefined;
    if (a && (b || fromChanged)) currency.select.value = a.currency;
    received.el.hidden = !a || !b || a.currency === b.currency;
    if (!received.el.hidden && a && b && !received.value())
      await prefill(received, a.currency, b.currency, state);
    refresh();
  };
  from.select.addEventListener('change', () => sync(true));
  to.select.addEventListener('change', () => sync(false));
  sync(false).catch((err) => toast(errorText(err)));
  return {
    el: options.length
      ? group('', [from.el, to.el, received.el])
      : group('', [from.el, textField(t('转给'), t('先在 设置 › 参与者 里加人')).el]),
    read: () => {
      const target = parseTarget(to.value());
      if (target.kind === 'p') return { account_id: Number(from.value()), to_participant_id: target.id };
      return {
        account_id: Number(from.value()),
        to_account_id: target.id,
        to_amount: received.el.hidden ? undefined : received.value(),
      };
    },
  };
}

/** Fills the received amount from today's rates when both are known. */
async function prefill(
  /** @type {any} */ received,
  /** @type {string} */ fromCur,
  /** @type {string} */ toCur,
  /** @type {TransferState} */ state,
) {
  const [a, b] = await Promise.all([toBase(fromCur, state.occurred_on), toBase(toCur, state.occurred_on)]);
  const cents = Number(state.amount) * 100;
  if (a && b && cents > 0) received.input.value = centsToInput(convertCents(Math.round(cents), a / b));
}
