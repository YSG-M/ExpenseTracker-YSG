const names = ['首页', '记一笔', '明细', '报表', '账户', '设置', '分类'];
const paths = [
  'M3 10 12 3l9 7v10H15v-7H9v7H3Z',
  'M5 12h14M12 5v14',
  'M5 3h14v18l-3-2-4 2-4-2-3 2ZM9 8h6M9 13h4',
  'M4 20v-6m6 6V9m6 11V4m5 16H2',
  'M20 8V6H4q0-2 2-2h11M4 6v14h17V9H4m17 3h-6v5h6',
  'M3 6h4m4 0h10M3 17h10m4 0h4M7 4h4v4H7Zm6 11h4v4h-4Z',
  'M4 4h6v6H4Zm10 0h6v6h-6ZM4 14h6v6H4Zm10 0h6v6h-6Z',
  'M2 12Q12-3 22 12Q12 27 2 12ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  'M4 4l16 16M3 10l-1 2q6 9 14 6M8 6q8-3 14 6l-2 3',
  'M5 5l14 14M5 19 19 5',
  'M9 6l6 6-6 6',
  'M15 6l-6 6 6 6',
  'M3 5h10l9 9-8 8L3 11Zm5 4h.5',
  'M9 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8ZM2 20q1-13 14 0m0-16q6 3 0 7m1 3q4 1 5 6',
  'M12 3a9 9 0 1 0 9 9h-9Zm4 0v5h5Z',
  'M3 8h18l-4-4M21 16H3l4 4',
  'M12 15V3m-5 5 5-5 5 5M4 12v9h16v-9',
  'M3 4h13v12H9l-5 4v-4H3ZM7 8h5m-5 4h3m9-4h2v12l-4-2',
];
const icon = (i) =>
  `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[i]}"/></svg>`;
const go = (i, label = names[i]) => `<button data-page="${i}">${label}</button>`;
const box = (html) => `<div class="box">${html}</div>`;
const line = (a, b) => `<div class="line">${a}<span>${b}</span></div>`;
const title = (i, right = '') => line(`<h2>${names[i]}</h2>`, right);
const choices = (items, active, kind) =>
  `<div class="choices">${items.map((x, i) => `<button data-${kind}="${i}" aria-pressed="${active === i}">${x}</button>`).join('')}</div>`;

function artwork(s) {
  if (s.design === 'B') return '<div class="art barcode"></div>';
  return (
    '<svg class="art" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="4" aria-hidden="true">' +
    Array.from(
      { length: 10 },
      (_, i) => '<ellipse cx="50" cy="50" rx="46" ry="16" transform="rotate(' + 18 * i + ' 50 50)"/>',
    ).join('') +
    '</svg>'
  );
}
function budget(over = false) {
  const pct = over ? 113 : 71;
  return (
    '<div class="box budget ' +
    (over ? 'over' : '') +
    '"><div class="ring">' +
    pct +
    '%</div><div>' +
    line('<b>本月预算</b>', over ? '⚠ 超出 286.50' : '剩余 1,013.50') +
    '<div class="track"><div></div></div><small>已用 ' +
    pct +
    '%　/　预算 ' +
    (over ? '2,200' : '3,500') +
    ' SGD</small></div></div>'
  );
}
function hero(s, account = false) {
  const value = (x) => (s.open ? x : '••••');
  return `<button class="hero" data-eye aria-label="切换金额显示" aria-pressed="${!!s.open}">
  ${artwork(s)}<div>${account ? '净资产' : '12 月支出'} · SGD　${icon(s.open ? 7 : 8)}
  <strong>${value(account ? '36,412.80' : '2,486.50')}</strong>
  ${account ? '' : '<div class="pair">收入 ' + value('5,600.00') + '　 结余 ' + value('1,993.50') + '</div>'}</div>
  ${account ? '' : line('公积金存入 · 已扣除', value('1,120.00')) + line('自选支出 · 餐饮与交通', value('686.50'))}</button>`;
}
const days = [
  [
    '今天 · 12 月 17 日',
    '−18.70',
    [
      ['🍜', '餐饮 · 午餐', '鸡饭 · DBS', '−8.50'],
      ['🚇', '交通 · 地铁', '通勤 · DBS', '−2.20'],
      ['☕', '餐饮 · 饮品', '拿铁 · 现金', '−8.00'],
    ],
  ],
  [
    '昨天 · 12 月 16 日',
    '−76.30',
    [
      ['🛍️', '购物', '日用品 · DBS', '−52.30'],
      ['🍜', '餐饮 · 晚餐', '面馆 · 现金', '−24.00'],
    ],
  ],
  ['12 月 15 日 · 周二', '−32.00', [['🚕', '交通 · 打车', '回家 · DBS', '−32.00']]],
  [
    '12 月 1 日 · 周二',
    '−1,500.00　+5,600.00',
    [
      ['🏠', '房租', 'DBS', '−1,500.00'],
      ['💼', '工资', 'DBS', '+5,600.00'],
    ],
  ],
];
function row([emoji, name, detail, amount]) {
  return line(
    `<i>${emoji}</i><div>${name}<small>${detail}</small></div>`,
    `<b class="${amount.startsWith('+') ? 'in' : 'out'}">${amount}</b>`,
  );
}
function day([date, total, entries]) {
  return `<small>${line(date, total)}</small>` + box(entries.map(row).join(''));
}
function home(s) {
  return (
    title(0, '2026 年 12 月') +
    hero(s) +
    budget() +
    line('<h3>最近记录</h3>', go(2, '全部 ' + icon(10))) +
    day(days[0])
  );
}
function records(s) {
  return (
    title(2, '2026 年 12 月') +
    choices(['全部', '支出', '收入'], s.filter, 'filter') +
    days
      .map(([date, total, entries]) => {
        const rows = entries.filter((r) => !s.filter || r[3][0] === (s.filter === 1 ? '−' : '+'));
        return rows.length ? day([date, total.split('　')[s.filter === 2 ? 1 : 0], rows]) : '';
      })
      .join('')
  );
}
const cats = [
  '🍜餐饮',
  '🚇交通',
  '🏠房租',
  '🛍️购物',
  '🎬娱乐',
  '🩺医疗',
  '📚学习',
  '💡水电',
  '🎁礼物',
  '📦其他',
];
function entry(s) {
  const items = s.type === 1 ? ['💼工资', '🧧红包', '💰其他'] : cats;
  const grid = items
    .map(
      (x, i) =>
        `<button data-cat="${i}" aria-pressed="${s.cat === i}"><em>${Array.from(x)[0]}</em>${Array.from(x).slice(1).join('')}</button>`,
    )
    .join('');
  return (
    line('<h3>记一笔</h3>', go(0, icon(9) + '<span class="sr">关闭</span>')) +
    choices(['支出', '收入', '转账'], s.type, 'type') +
    (s.type === 2
      ? box(line('转出', 'DBS') + line('转入', '现金'))
      : `<div class="grid">${grid}</div>` +
        (!s.type && !s.cat ? choices(['早餐', '午餐', '晚餐', '饮品'], s.sub, 'sub') : '') +
        line('账户', '🏦　DBS')) +
    line('日期', '今天 · 12 月 17 日') +
    line('备注', '添加备注') +
    line('参与者　＋', '标签　＋') +
    `<footer>${line('SGD', '<strong>' + s.amount + '</strong>')}<div class="pad">${['1', '2', '3', '⌫', '4', '5', '6', '清空', '7', '8', '9', '完成', '.', '0', '00'].map((k) => `<button data-key="${k}">${k}</button>`).join('')}</div></footer>`
  );
}
function chart() {
  const curve = (numbers, color) =>
    `<polyline pathLength="1" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" points="${numbers.map((n, i) => [12 + i * 27, 130 - n / 50]).join(' ')}"/>`;
  return `<svg viewBox="0 0 322 158" width="100%" aria-label="近十二个月收支趋势，单位 SGD">
  <path stroke="var(--rule)" d="M0 10H322M0 70H322M0 130H322"/>
  ${curve([4800, 5200, 5000, 5300, 4900, 5800, 5200, 5000, 5600, 5100, 5400, 5600], 'var(--income)')}
  ${curve([2800, 1900, 2300, 2100, 3500, 2400, 2700, 2100, 2600, 3200, 2100, 2486.5], 'var(--expense)')}
  ${[1, 4, 7, 10, 12].map((m) => `<text x="${12 + (m - 1) * 27}" y="152" text-anchor="middle" font-size="12" fill="currentColor">${m}月</text>`).join('')}</svg>`;
}
function reports(s) {
  const data = [
    ['🏠 房租', '1,500.00', 60.3, 'var(--accent)'],
    ['🍜 餐饮', '486.50', 19.6, '#dc9a48'],
    ['🛍️ 购物', '300.00', 12.1, '#8b92ca'],
    ['🚇 交通', '200.00', 8, '#68abbf'],
  ];
  return (
    title(3, 'SGD') +
    choices(['按月', '自选时段'], s.range, 'range') +
    line(s.range ? '12 月 1 日 — 12 月 17 日' : '2026 年 12 月', '') +
    box(line('<b>近 12 个月</b>', '<b class="in">━ 收入</b>　<b class="out">━ 支出</b>') + chart()) +
    box(
      line('<h3>支出构成</h3>', '<b>2,486.50</b>') +
        '<div class="strip">' +
        data.map(([, , p, c]) => `<div style="width:${p}%;background:${c}"></div>`).join('') +
        '</div>' +
        data
          .map(([n, v, p, c]) =>
            line(`<u style="background:${c}"></u>${n}`, `<small>${p}%</small>　<b>${v}</b>`),
          )
          .join(''),
    )
  );
}
function accounts(s) {
  const bank = (e, n, t, v) =>
    line('<i>' + e + '</i><div>' + n + '<small>' + t + '</small></div>', '<b>' + v + '</b>');
  return (
    title(4, '调整顺序') +
    hero(s, true) +
    '<h3>SGD · 新加坡元</h3>' +
    box(
      bank('🏦', 'DBS', '银行卡', '12,400.00') +
        bank('👛', '钱包', '现金', '212.80') +
        bank('💳', 'UOB', '信用卡', '−270.00') +
        bank('🌱', 'CPF', '公积金', '23,800.00'),
    ) +
    '<h3>USD · 美元</h3>' +
    box(bank('🌐', '旅行账户', '银行卡', '200.00'))
  );
}
function settings() {
  const item = (i, n, v = '') => line(icon(i) + n, v + icon(10));
  return (
    title(5) +
    '<h3>账本管理</h3>' +
    box(
      go(6, item(6, '分类', '18 个')) +
        item(12, '标签', '6 个') +
        item(13, '参与者', '3 人') +
        item(14, '预算'),
    ) +
    '<h3>币种与工资</h3>' +
    box(item(4, '主币种', 'SGD') + item(15, '汇率', '自动更新') + item(3, '工资与公积金', '20%')) +
    '<h3>这台设备</h3>' +
    box(
      item(17, '语言', '简体中文') +
        item(7, '金额自动隐藏', '10 秒后') +
        item(16, '导出与备份', 'CSV / JSON'),
    )
  );
}
function categories() {
  return (
    line(go(5, icon(11) + '设置'), '<b>分类</b>') +
    '<h3>支出分类</h3>' +
    box(
      cats
        .map((x, i) =>
          line(x.slice(0, 2) + '　' + x.slice(2), i === 0 ? '早餐 · 午餐 · 晚餐 · 饮品' : icon(10)),
        )
        .join(''),
    )
  );
}
