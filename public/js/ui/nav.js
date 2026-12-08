// A navigation stack per tab: large title, back button, optional right-side action.
import { h, clear, errorText } from './dom.js';

/**
 * @typedef {object} Page
 * @property {string} title
 * @property {(content: HTMLElement, stack: Stack) => Promise<void> | void} render
 * @property {{ label: string, aria?: string, run: (stack: Stack) => void }} [action]
 *
 * @typedef {{ push: (p: Page) => void, pop: () => void, refresh: () => void, reset: () => void }} Stack
 */

/** @param {HTMLElement} root @param {Page} rootPage @returns {Stack} */
export function createStack(root, rootPage) {
  /** @type {Page[]} */
  const pages = [rootPage];
  /** @type {Stack} */
  const stack = {
    push: (p) => {
      pages.push(p);
      draw();
    },
    pop: () => {
      if (pages.length > 1) pages.pop();
      draw();
    },
    refresh: () => draw(),
    reset: () => {
      pages.length = 1;
      draw();
    },
  };

  async function draw() {
    const page = pages[pages.length - 1];
    const back = pages.length > 1 ? pages[pages.length - 2].title : '';
    const content = h('section', { class: 'content' });
    clear(root).append(
      h(
        'header',
        { class: 'nav' },
        h(
          'div',
          { class: 'nav-bar' },
          back
            ? h('button', { type: 'button', class: 'back-btn', onclick: stack.pop }, `‹ ${back}`)
            : h('span'),
          page.action
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'nav-action',
                  'aria-label': page.action.aria,
                  onclick: () => page.action?.run(stack),
                },
                page.action.label,
              )
            : h('span'),
        ),
        h('h1', { class: 'large-title' }, page.title),
      ),
      content,
    );
    try {
      await page.render(content, stack);
    } catch (err) {
      content.append(h('p', { class: 'error-text' }, errorText(err)));
    }
  }
  draw();
  return stack;
}
