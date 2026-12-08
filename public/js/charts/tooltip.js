// One floating tooltip for all charts: follows the pointer on desktop, appears on tap on phones.

/** @type {HTMLElement | null} */
let tip = null;

/** @param {number} x @param {number} y viewport coordinates @param {string[]} lines first line is the title */
export function showTip(x, y, lines) {
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'chart-tip';
    tip.setAttribute('role', 'status');
    document.body.append(tip);
  }
  tip.replaceChildren(
    ...lines.map((line, i) => {
      const el = document.createElement(i === 0 ? 'strong' : 'span');
      el.textContent = line;
      return el;
    }),
  );
  tip.hidden = false;
  const box = tip.getBoundingClientRect();
  const left = Math.min(Math.max(8, x - box.width / 2), window.innerWidth - box.width - 8);
  const top = y - box.height - 12 < 8 ? y + 16 : y - box.height - 12;
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}

export function hideTip() {
  if (tip) tip.hidden = true;
}

/** Wires hover (mouse) and tap (touch) on a mark. @param {Element} el @param {() => string[]} lines */
export function attachTip(el, lines) {
  el.addEventListener('pointermove', (e) =>
    showTip(/** @type {PointerEvent} */ (e).clientX, /** @type {PointerEvent} */ (e).clientY, lines()),
  );
  el.addEventListener('pointerleave', hideTip);
}

document.addEventListener('scroll', hideTip, { passive: true });
