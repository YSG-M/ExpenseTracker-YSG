// A progress ring (SVG). Built with createElementNS, no markup strings.

const NS = 'http://www.w3.org/2000/svg';

/** @param {string} tag @param {Record<string, string | number>} attrs */
function svg(tag, attrs) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

/**
 * @param {number} percent 0–100+ (capped at 100 for drawing)
 * @param {string} cls colour class: ok | warn | over
 * @param {string} label centre text
 */
export function ring(percent, cls, label, size = 56) {
  const stroke = 6;
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const filled = (Math.min(Math.max(percent, 0), 100) / 100) * length;
  const root = svg('svg', {
    width: size,
    height: size,
    viewBox: `0 0 ${size} ${size}`,
    class: `ring ${cls}`,
    role: 'img',
    'aria-label': label,
  });
  const c = size / 2;
  root.append(
    svg('circle', { cx: c, cy: c, r, class: 'ring-track', 'stroke-width': stroke, fill: 'none' }),
    svg('circle', {
      cx: c,
      cy: c,
      r,
      class: 'ring-fill',
      'stroke-width': stroke,
      fill: 'none',
      'stroke-linecap': 'round',
      'stroke-dasharray': `${filled} ${length}`,
      transform: `rotate(-90 ${c} ${c})`,
    }),
  );
  const text = svg('text', {
    x: c,
    y: c,
    'text-anchor': 'middle',
    'dominant-baseline': 'central',
    class: 'ring-text',
  });
  text.textContent = label;
  root.append(text);
  return root;
}
