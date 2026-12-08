// Tag rules. Pure.
import * as v from './validate.js';

/** @param {Record<string, unknown>} input */
export function cleanTag(input) {
  return {
    name: v.text(input.name, '标签名', { required: true, max: 20 }),
    color: v.color(input.color),
  };
}
