// Entry (transaction) rules: payload cleaning, reference checks, list filters. Pure.
import * as v from './validate.js';

export const ENTRY_KINDS = /** @type {const} */ (['expense', 'income', 'transfer']);
const MAX_TAGS = 10;
const MAX_PARTICIPANTS = 20;
const MAX_SEARCH = 15;
// D1 limits LIKE patterns to 50 bytes: the pattern adds two % and escapes, so the text gets 40.
const MAX_SEARCH_BYTES = 40;
export const MAX_LIST = 2000;

/**
 * @typedef {object} EntryInput
 * @property {'expense' | 'income' | 'transfer'} kind
 * @property {number} account_id
 * @property {number} amount_cents
 * @property {string} currency
 * @property {string} occurred_on
 * @property {number | null} category_id
 * @property {number | null} to_account_id
 * @property {number | null} to_amount_cents
 * @property {string} note
 * @property {number[]} tag_ids
 * @property {number[]} participant_ids
 *
 * @typedef {import('./accounts.js').Account} Account
 * @typedef {import('./categories.js').Category} Category
 */

/** @param {Record<string, unknown>} input @returns {EntryInput} */
export function cleanEntry(input) {
  const kind = v.oneOf(input.kind, ENTRY_KINDS, '类型');
  const transfer = kind === 'transfer';
  const tagIds = input.tag_ids === undefined ? [] : v.idList(input.tag_ids, '标签', MAX_TAGS);
  const people =
    input.participant_ids === undefined ? [] : v.idList(input.participant_ids, '参与者', MAX_PARTICIPANTS);
  const target = transfer ? transferTarget(input) : { to_account_id: null, person: null };
  return {
    kind,
    account_id: v.id(input.account_id, '账户'),
    amount_cents: v.amount(input.amount, '金额'),
    currency: v.currency(input.currency),
    occurred_on: v.date(input.occurred_on, '日期'),
    category_id: transfer ? null : v.id(input.category_id, '分类'),
    to_account_id: target.to_account_id,
    to_amount_cents: target.to_account_id && input.to_amount ? v.amount(input.to_amount, '到账金额') : null,
    note: v.text(input.note, '备注'),
    tag_ids: transfer ? [] : tagIds,
    participant_ids: transfer ? (target.person ? [target.person] : []) : people,
  };
}

/**
 * A transfer goes to a person (to_participant_id, stored as its one participant) or to one of my accounts.
 * @param {Record<string, unknown>} input
 */
function transferTarget(input) {
  const hasPerson = input.to_participant_id !== undefined && input.to_participant_id !== null;
  const hasAccount = input.to_account_id !== undefined && input.to_account_id !== null;
  if (hasPerson === hasAccount) throw new v.ValidationError('请选转给谁');
  return hasPerson
    ? { to_account_id: null, person: v.id(input.to_participant_id, '转给谁') }
    : { to_account_id: v.id(input.to_account_id, '转入账户'), person: null };
}

/**
 * Checks the entry against the accounts, category and tags it points to. `before` is the stored
 * entry when editing; references it already had may be archived, new ones may not.
 * @param {EntryInput} e
 * @param {{ account: Account | null, toAccount: Account | null, category: Category | null, knownTagIds: Set<number>, knownParticipantIds?: Set<number>, before?: Record<string, any> | null }} refs
 * @returns {EntryInput} the entry with to_amount_cents settled for transfers
 */
export function checkEntry(
  e,
  { account, toAccount, category, knownTagIds, knownParticipantIds = new Set(), before = null },
) {
  checkUsable(account, before?.account_id, '账户');
  if (e.tag_ids.some((id) => !knownTagIds.has(id))) throw new v.ValidationError('标签不存在');
  if (e.participant_ids.some((id) => !knownParticipantIds.has(id))) throw new v.ValidationError('参与者不对');
  if (e.kind !== 'transfer') {
    checkUsable(category, before?.category_id, '分类');
    if (category?.kind !== e.kind) throw new v.ValidationError('分类和类型不一致');
    return e;
  }
  if (e.to_account_id === null) return e; // to a person: any currency, priced like an expense
  checkUsable(toAccount, before?.to_account_id, '转入账户');
  return checkTransfer(e, /** @type {Account} */ (account), /** @type {Account} */ (toAccount));
}

/** @param {EntryInput} e @param {Account} from @param {Account} to @returns {EntryInput} */
function checkTransfer(e, from, to) {
  if (from.id === to.id) throw new v.ValidationError('转出和转入不能是同一个账户');
  if (e.currency !== from.currency) throw new v.ValidationError('转账币种要和转出账户一致');
  if (to.currency === from.currency) return { ...e, to_amount_cents: e.amount_cents };
  if (e.to_amount_cents === null) throw new v.ValidationError('请填到账金额');
  return e;
}

/** @param {{ id: number, archived: boolean } | null} row @param {number | undefined} beforeId @param {string} label */
function checkUsable(row, beforeId, label) {
  if (!row) throw new v.ValidationError('{label}不存在', { label });
  if (row.archived && row.id !== beforeId) throw new v.ValidationError('{label}已停用', { label });
}

/**
 * @typedef {object} EntryFilter
 * @property {string} from
 * @property {string} to
 * @property {string} q
 * @property {number | null} category_id
 * @property {number | null} tag_id
 * @property {number | null} participant_id
 * @property {number | null} account_id
 * @property {'expense' | 'income' | 'transfer' | null} kind
 * @property {number | null} min_cents  base currency
 * @property {number | null} max_cents
 */

/** @param {URLSearchParams} p @returns {EntryFilter} */
export function cleanFilter(p) {
  const opt = (/** @type {string} */ key, /** @type {(x: string) => any} */ fn) =>
    p.get(key) ? fn(/** @type {string} */ (p.get(key))) : null;
  const filter = {
    from: v.date(p.get('from'), '开始日期'),
    to: v.date(p.get('to'), '结束日期'),
    q: v.text(p.get('q'), '搜索词', { max: MAX_SEARCH }),
    category_id: opt('category', (x) => v.id(x, '分类')),
    tag_id: opt('tag', (x) => v.id(x, '标签')),
    participant_id: opt('participant', (x) => v.id(x, '参与者')),
    account_id: opt('account', (x) => v.id(x, '账户')),
    kind: opt('kind', (x) => v.oneOf(x, ENTRY_KINDS, '类型')),
    min_cents: opt('min', (x) => v.amount(x, '最小金额')),
    max_cents: opt('max', (x) => v.amount(x, '最大金额')),
  };
  if (filter.from > filter.to) throw new v.ValidationError('开始日期晚于结束日期');
  const escapedBytes = new TextEncoder().encode(filter.q.replace(/[\\%_]/g, (c) => `\\${c}`)).length;
  if (escapedBytes > MAX_SEARCH_BYTES) {
    throw new v.ValidationError('搜索词太长');
  }
  return filter;
}
