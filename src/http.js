// HTTP helpers shared by the entry point and handlers.

import { translate } from '../public/shared/i18n.js';

/**
 * What every handler receives.
 * @typedef {object} Ctx
 * @property {Request} request
 * @property {URL} url
 * @property {import('./config.js').Config} config
 * @property {Record<string, number>} params
 *
 * @typedef {(ctx: Ctx) => Promise<Response>} Handler
 */

/**
 * Error a handler throws to answer with a status and a user-facing message. The message is a
 * Chinese key with {params}, translated into the request's language when the response is built.
 */
export class HttpError extends Error {
  /**
   * @param {number} status @param {string} message @param {Record<string, unknown>} [data] extra JSON fields
   * @param {import('../public/shared/i18n.js').Params} [params]
   */
  constructor(status, message, data = {}, params = undefined) {
    super(translate('zh', message, params));
    this.key = message;
    this.status = status;
    this.data = data;
    this.params = params;
  }
}

/** @param {unknown} body @param {number} [status] @param {Record<string, string>} [headers] */
export function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

export const MAX_BODY_BYTES = 64 * 1024;

/**
 * Reads a JSON object body, refusing anything larger than maxBytes.
 * @param {Request} request @param {number} [maxBytes]
 * @returns {Promise<Record<string, unknown>>}
 */
export async function readJson(request, maxBytes = MAX_BODY_BYTES) {
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) throw new HttpError(413, '内容太大');
  if (!text) return {};
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new HttpError(400, '格式不对');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, '格式不对');
  return value;
}

/**
 * Returns the row, or throws 404 when it is missing.
 * @template T
 * @param {T | null | undefined} row @param {string} label
 * @returns {T}
 */
export function found(row, label) {
  if (!row) throw new HttpError(404, '找不到这个{label}', {}, { label });
  return row;
}

/** Response for deleteIfUnused: 404 unknown, 409 used, else ok. @param {'missing' | 'used' | 'deleted'} outcome @param {string} label */
export function deleted(outcome, label) {
  if (outcome === 'missing') throw new HttpError(404, '找不到这个{label}', {}, { label });
  if (outcome === 'used') throw new HttpError(409, '已经有账用了它，只能停用');
  return json({ ok: true });
}
