// Safe element building: text always goes through textContent, never innerHTML.

/**
 * h('div', { class: 'row', onclick: fn, 'aria-label': 'x' }, 'text', child)
 * @param {string} tag
 * @param {Record<string, any> | null} [props]
 * @param {...(Node | string | number | null | undefined | false)} children
 * @returns {HTMLElement}
 */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value !== undefined && value !== null && value !== false) setProp(el, key, value);
  }
  for (const child of children.flat()) {
    if (child !== null && child !== undefined && child !== false)
      el.append(child instanceof Node ? child : String(child));
  }
  return el;
}

/** @param {HTMLElement} el @param {string} key @param {any} value */
function setProp(el, key, value) {
  if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2), value);
  else if (key === 'class') el.className = value;
  else if (key === 'style' && typeof value === 'object') Object.assign(el.style, value);
  else if (key in el && typeof value !== 'string') /** @type {any} */ (el)[key] = value;
  else el.setAttribute(key, value === true ? '' : String(value));
}

/** @param {Element} el */
export function clear(el) {
  el.replaceChildren();
  return el;
}

/** An emoji on a softly tinted tile. @param {string} icon @param {string} color */
export function badge(icon, color) {
  const tile = h('span', { class: 'badge' }, icon || '•');
  tile.style.setProperty('--badge-color', color || 'var(--text3)');
  return tile;
}

/** @param {unknown} err */
export function errorText(err) {
  return err instanceof Error ? err.message : String(err);
}
