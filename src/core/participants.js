// Participant rules (docs/features/participants.md). Names only, not users. Pure.
import * as v from './validate.js';

/** @param {Record<string, unknown>} input */
export function cleanParticipant(input) {
  return {
    name: v.text(input.name, '名称', { required: true, max: 20 }),
    icon: v.icon(input.icon),
    color: v.color(input.color),
  };
}
