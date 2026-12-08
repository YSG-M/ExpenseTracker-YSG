// Donut for a part-to-whole split (expense by category). Slices keep their entity colour, 2px
// surface gaps between them; identity is also given by the ranked list the caller shows next to it.
import { svg } from './svg.js';
import { attachTip } from './tooltip.js';

/**
 * @param {{ id: number, value: number, color: string, label: string, detail: string }[]} slices sorted, already folded
 * @param {{ title: string, value: string }} centre
 * @param {(id: number) => void} onSelect
 */
export function donut(slices, centre, onSelect, size = 180) {
  const stroke = 26;
  const r = (size - stroke) / 2;
  const c = size / 2;
  const length = 2 * Math.PI * r;
  const total = slices.reduce((s, x) => s + x.value, 0);
  const gap = slices.length > 1 ? 2 : 0;
  const root = svg('svg', {
    width: size,
    height: size,
    viewBox: `0 0 ${size} ${size}`,
    class: 'donut',
    role: 'img',
    'aria-label': `${centre.title} ${centre.value}`,
  });
  let offset = 0;
  for (const s of slices) {
    const len = (s.value / total) * length;
    const arc = svg('circle', {
      cx: c,
      cy: c,
      r,
      fill: 'none',
      stroke: s.color,
      'stroke-width': stroke,
      'stroke-dasharray': `${Math.max(len - gap, 0.5)} ${length}`,
      'stroke-dashoffset': -offset,
      transform: `rotate(-90 ${c} ${c})`,
      class: 'donut-slice',
    });
    arc.addEventListener('click', () => onSelect(s.id));
    attachTip(arc, () => [s.label, s.detail]);
    root.append(arc);
    offset += len;
  }
  root.append(
    svg('text', { x: c, y: c - 10, 'text-anchor': 'middle', class: 'donut-title' }, centre.title),
    svg('text', { x: c, y: c + 14, 'text-anchor': 'middle', class: 'donut-value' }, centre.value),
  );
  return root;
}
