// Tabs whose features come in later stages.
import { h } from '../ui/dom.js';

/** @param {string} title @param {string} stage @returns {import('../ui/nav.js').Page} */
export function placeholderPage(title, stage) {
  return {
    title,
    render(content) {
      content.append(h('p', { class: 'muted' }, `这里的功能在 ${stage} 阶段做。`));
    },
  };
}
