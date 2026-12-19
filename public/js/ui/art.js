import { svg } from '../charts/svg.js';

const paths = {
  home: 'M3 10 12 3l9 7v10H15v-7H9v7H3Z',
  records: 'M5 3h14v18l-3-2-4 2-4-2-3 2ZM9 8h6M9 13h4',
  reports: 'M4 20v-6m6 6V9m6 11V4m5 16H2',
  accounts: 'M20 8V6H4q0-2 2-2h11M4 6v14h17V9H4m17 3h-6v5h6',
  settings: 'M3 6h4m4 0h10M3 17h10m4 0h4M7 4h4v4H7Zm6 11h4v4h-4Z',
  categories: 'M4 4h6v6H4Zm10 0h6v6h-6ZM4 14h6v6H4Zm10 0h6v6h-6Z',
  eye: 'M2 12Q12-3 22 12Q12 27 2 12ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  hidden: 'M4 4l16 16M3 10l-1 2q6 9 14 6M8 6q8-3 14 6l-2 3',
  tags: 'M3 5h10l9 9-8 8L3 11Zm5 4h.5',
  people: 'M9 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8ZM2 20q1-13 14 0m0-16q6 3 0 7m1 3q4 1 5 6',
  budget: 'M12 3a9 9 0 1 0 9 9h-9Zm4 0v5h5Z',
  exchange: 'M3 8h18l-4-4M21 16H3l4 4',
  backup: 'M12 15V3m-5 5 5-5 5 5M4 12v9h16v-9',
  language: 'M3 4h13v12H9l-5 4v-4H3ZM7 8h5m-5 4h3m9-4h2v12l-4-2',
};

/** @param {keyof typeof paths} name */
export function icon(name) {
  const root = svg('svg', {
    width: 22,
    height: 22,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.8,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  });
  root.append(svg('path', { d: paths[name] }));
  return root;
}

export function landscape() {
  const root = svg('svg', { class: 'landscape', viewBox: '0 0 180 138', 'aria-hidden': 'true' });
  root.append(
    svg('circle', { cx: '120', cy: '47', r: '23', fill: '#ffdc95' }),
    svg('circle', { cx: '110', cy: '40', r: '21', fill: '#213e3b', class: 'moon-shadow' }),
    svg('path', { fill: '#99c8af', opacity: '.55', d: 'M0 114Q40 99 69 71T130 68L180 40V138H0Z' }),
    svg('path', { fill: '#80b397', d: 'M0 136L52 101Q84 83 110 83T180 56V138H0' }),
    svg('path', { fill: '#457f6e', d: 'M0 138L60 102Q99 90 132 107L180 78V138Z' }),
    svg('path', { fill: '#193f3b', d: 'M30 138Q130 116 180 90V138Z' }),
    svg('path', {
      stroke: '#fff3cd',
      fill: 'none',
      'stroke-linecap': 'round',
      d: 'M55 51q5-1 8 3q1-5 7-6M75 39q4 0 6 3q1-4 5-5',
    }),
  );
  return root;
}
