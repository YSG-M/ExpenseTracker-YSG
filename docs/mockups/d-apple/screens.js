const icons = {
  首页: 'M3 10 12 3 21 10V20H15V14H9V20H3Z',
  明细: 'M7 5H21M7 12H21M7 19H21M3 5h.2M3 12h.2M3 19h.2',
  报表: 'M4 20V12H7V20ZM11 20V4H14V20ZM18 20V8H21V20Z',
  账户: 'M3 8V6Q3 4 6 4H18V8M3 8H21V20H5Q3 20 3 18ZM21 12H16V16H21',
  设置: 'M3 7H8M13 7H21M3 17H12M17 17H21M13 7a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0M17 17a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0',
  eye: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  plus: 'M12 4V20M4 12H20',
  next: 'M9 6l6 6-6 6',
  close: 'M6 6l12 12M6 18 18 6',
  ok: 'M4 12l5 5L20 6',
  up: 'M5 18 18 5M6 5H18V17',
  down: 'M18 5 5 18M5 6V18H17',
  date: 'M3 6H21V21H3ZM3 10H21M8 3V7M16 3V7',
  tag: 'M3 3H12L22 13 13 22 3 12ZM8 8h.1',
  person: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21Q4 15 12 15T20 21Z',
  cloud: 'M6 18C0 18 1 10 6 10C6 1 19 2 18 10C24 10 23 18 18 18Z',
  grid: 'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
  ring: 'M12 3a9 9 0 1 0 9 9M12 3V12H21Q20 4 12 3',
};
const svg = (key) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
const tabs = Object.keys(icons).slice(0, 5);
const titles = ['首页', '记一笔', '明细', '报表', '账户', '设置'];
const data = [
  ['🍜', '餐饮', '午餐 · DBS', '−8.50'],
  ['🚇', '交通', '地铁 · DBS', '−1.90'],
  ['☕', '餐饮', '咖啡 · 现金', '−4.00'],
  ['💼', '收入', '奖金 · DBS', '+600.00'],
  ['🛒', '购物', '超市 · DBS', '−58.20'],
  ['🏠', '房租', '月租 · DBS', '−1,200.00'],
];
function row([icon, name, detail = '', amount = ''], i) {
  return `<div class="row"><i class="tone${i % 5}">${icons[icon] ? svg(icon) : icon}</i><div><b>${name}</b><small>${detail}</small></div><b class="${amount.startsWith('+') ? 'green' : amount.startsWith('−') ? 'red' : ''}">${amount}</b></div>`;
}
const list = (rows) => `<div class="box">${rows.map(row).join('')}</div>`;
const segment = (labels) =>
  `<div class="segment">${labels
    .split(' ')
    .map((x, i) => `<button class="${i ? '' : 'on'}" data-choice>${x}</button>`)
    .join('')}</div>`;
function wallet(shown = false) {
  return `<button class="wallet" data-eye aria-pressed="${shown}" aria-label="显示或隐藏收支">
<span>本月支出 · SGD ${svg('eye')}</span>
<strong>${shown ? '2,184.60' : '••••••'}</strong>
<span><span>本月收入<b>${shown ? '6,800.00' : '••••'}</b></span><span>转入 CPF<b>${shown ? '1,240.00' : '••••'}</b></span></span></button>`;
}
function budget(over = false) {
  return `<div class="box budget ${over ? 'over' : ''}"><div class="dial"><b>${over ? '108' : '72'}%</b></div>
<div><b>生活费</b><small>${over ? '1,620' : '1,080'} / 1,500 SGD</small></div><b>${over ? '超出 120' : '剩余 420'}</b></div>`;
}
function home() {
  return `${wallet()}<div class="box sum">${svg('grid')} 餐饮与交通<b>564.60</b></div>
<h4>本月预算</h4>${budget()}
<h4>最近账目<button data-go="明细">全部 ${svg('next')}</button></h4>${list(data.slice(0, 3))}`;
}
function records() {
  return (
    `<div class="filters"><button data-filter>${svg('设置')} 全部分类</button><span>SGD</span></div>` +
    ['今天 · 17 日', '昨天 · 16 日', '12 月 1 日']
      .map(
        (x, i) =>
          `<section><h4>${x}<small>${['−14.40', '+541.80', '−1,200.00'][i]}</small></h4>${list([data.slice(0, 3), data.slice(3, 5), data.slice(5)][i])}</section>`,
      )
      .join('')
  );
}
const cats = [
  ['🍜', '餐饮'],
  ['🚇', '交通'],
  ['🛒', '购物'],
  ['🏠', '房租'],
  ['🍿', '娱乐'],
  ['💊', '医疗'],
  ['📚', '学习'],
  ['🎁', '人情'],
];
function categories(items) {
  return items
    .map(([e, t], i) => `<button class="${i ? '' : 'on'}" data-cat><span>${e}</span>${t}</button>`)
    .join('');
}
function entry() {
  return `<div class="sheet"><div class="fields"><h4><button data-back aria-label="关闭">${svg('close')}</button>记一笔</h4>
${segment('支出 收入 转账')}<div class="cats">${categories(cats)}</div>
<div class="sub">${segment('早餐 午餐 晚餐 饮品')}</div>
${list([
  ['账户', '账户', '', 'DBS'],
  ['date', '日期', '', '今天'],
  ['明细', '备注', '', '添加备注'],
  ['person', '参与人', '', '自己'],
  ['tag', '标签', '', '日常'],
])}</div>
<div class="dock"><div class="amount">SGD <b>0</b></div>
<div class="keys">${'123456789.0⌫'
    .split('')
    .map((k) => `<button data-key>${k}</button>`)
    .join('')}<button data-save>保存</button></div></div></div>`;
}
function chart() {
  return `<svg class="chart" viewBox="0 0 320 155" role="img" aria-label="收入与支出趋势，单位新元">
<path d="M0 20H285M0 75H285M0 130H285" stroke="currentColor" opacity=".18" stroke-dasharray="3 3"/>
<g fill="currentColor" font-size="12"><text x="292" y="24">8千</text><text x="292" y="79">4千</text><text x="292" y="134">0</text></g>
<path class="green" pathLength="1" d="M4 54 Q34 52 60 46 T116 58 T172 39 T228 51 T282 36"/>
<path class="red" pathLength="1" d="M4 90 Q34 85 60 96 T116 81 T172 101 T228 89 T282 100"/>
<circle cx="282" cy="36" r="4" fill="var(--green)"/><circle cx="282" cy="100" r="4" fill="var(--red)"/></svg>`;
}
function reports() {
  return `${segment('本月 自定范围')}<h4>支出分类<small>SGD</small></h4><div class="box breakdown"><small>总支出</small><strong>2,184.60</strong>
<div class="bar"></div>${['房租', '餐饮', '交通', '其他'].map((x, i) => `<div class="line"><em></em>${x}<b>${['1,200.00', '428.60', '136.00', '420.00'][i]}</b></div>`).join('')}</div>
<h4>收支趋势<small>近六个月</small></h4><div class="box plot"><b class="green">● 收入</b>　<b class="red">● 支出</b>${chart()}<small>7月　 8月　 9月　 10月　 11月　 12月</small></div>`;
}
function accounts() {
  return `<div class="wallet"><span>净资产 · SGD</span><strong>48,630.80</strong></div>
<h4>新加坡元<small>SGD</small></h4>${list([
    ['账户', 'DBS', '储蓄', '12,430.80'],
    ['账户', '现金', '', '200.00'],
    ['ring', 'CPF', '公积金', '34,000.00'],
  ])}
<h4>人民币<small>CNY</small></h4>${list([['账户', '人民币账户', '≈ S$2,000.00', '10,800.00']])}`;
}
function settings() {
  return [
    ['分类', '标签', '预算', '参与人'],
    ['汇率', '备份', '语言'],
  ]
    .map(
      (group, j) =>
        `<h4>${j ? '通用' : '账本'}</h4><div class="box">${group
          .map(
            (x, i) =>
              `<button class="setting" data-setting><i class="tone${i + j}">${svg(
                [
                  ['grid', 'tag', 'ring', 'person'],
                  ['报表', 'cloud', '设置'],
                ][j][i],
              )}</i>${x}<small>${x === '语言' ? '简体中文' : ''}</small>${svg('next')}</button>`,
          )
          .join('')}</div>`,
    )
    .join('');
}
