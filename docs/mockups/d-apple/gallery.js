const gallery = document.querySelector('#gallery');
const renderers = [home, entry, records, reports, accounts, settings];
const statusBar = `<div class="status">9:41<svg viewBox="0 0 74 16"><path fill="currentColor" d="M1 14V10H4V14ZM6 14V7H9V14ZM11 14V4H14V14ZM16 14V1H19V14ZM25 5Q34 -3 43 5L34 15Z M51 4H68V12H51Z"/><path stroke="currentColor" fill="none" d="M49 2H70V14H49ZM72 6V10"/></svg></div>`;
function footer(page) {
  return `<footer><div>${tabs.map((x) => `<button class="${x === page ? 'on' : ''}" data-go="${x}">${svg(x)}${x}</button>`).join('')}</div><button class="add" data-go="记一笔" aria-label="记一笔">${svg('plus')}</button></footer>`;
}
function show(phone, page) {
  const i = titles.indexOf(page);
  if (i === 1) {
    phone.insertAdjacentHTML('beforeend', entry());
    phone.querySelector('.scroll').inert = true;
    phone.querySelector('footer').inert = true;
    return;
  }
  phone.innerHTML =
    statusBar +
    `<div class="scroll"><div class="heading"><h3>${page}</h3>${i < 4 ? '<span>' + svg('date') + '12 月</span>' : ''}</div>${renderers[i]()}</div>` +
    footer(page);
}
document.querySelector('nav').innerHTML = [...titles, '状态', '动效']
  .map((x, i) => `<a href="#${['states', 'motion'][i - 6] || 'p' + i}">${x}</a>`)
  .join('');
titles.forEach((x, i) => {
  gallery.insertAdjacentHTML(
    'beforeend',
    `<section id="p${i}"><h2>0${i + 1}　${x}</h2><div class="pair"><article></article><article class="dark"></article></div></section>`,
  );
  gallery.lastChild.querySelectorAll('article').forEach((p) => {
    show(p, i === 1 ? '首页' : x);
    if (i === 1) show(p, x);
  });
});
const states = [
  `<div class="box empty">${svg('明细')}<b>本月还没有账目</b><small>点按 ＋ 记下第一笔</small></div>`,
  budget(true),
  `<div class="box notice green">${svg('ok')} 已保存</div>`,
  `<div class="box notice red">${svg('cloud')} 网络离线，保存失败</div>`,
];
function both(id, html) {
  document.querySelector(id).innerHTML = ['', 'dark']
    .map((c) => `<div class="tiles ${c}">${html}</div>`)
    .join('');
}
both('#samples', states.join(''));
const clips = [
  '打开面板',
  '关闭面板',
  '切换标签',
  '按下数字键',
  '显示金额',
  '保存成功',
  '预算超支',
  '绘制趋势',
];
both(
  '#movies',
  clips.map((x, i) => `<button class="movie" data-play="${i}">${x}<span>↻</span></button>`).join(''),
);
function play(btn) {
  const i = Number(btn.dataset.play);
  const output = document.createElement('div');
  output.className = 'preview ' + (btn.closest('.dark') ? 'dark' : '');
  output.innerHTML = [
    entry(),
    entry(),
    footer('报表'),
    '<div class="keys"><button>8</button></div>',
    wallet(true),
    states[2],
    states[1],
    chart(),
  ][i];
  output.classList.add('clip' + i);
  output.inert = true;
  output.style.pointerEvents = 'none';
  btn.parentElement.querySelector('.preview')?.remove();
  btn.after(output);
  setTimeout(() => output.remove(), 1500);
}
function choose(btn) {
  btn.parentElement.querySelector('.on')?.classList.remove('on');
  btn.classList.add('on');
  const panel = btn.closest('.sheet');
  if (panel && btn.parentElement.parentElement.matches('.fields')) {
    const type = btn.textContent;
    panel.querySelector('.cats').innerHTML = categories(
      type === '支出'
        ? cats
        : type === '收入'
          ? [
              ['💼', '工资'],
              ['🧧', '奖金'],
            ]
          : [['🏦', 'DBS → CPF']],
    );
    panel.querySelector('.sub').hidden = type !== '支出';
  } else if (!panel) {
    btn.closest('.scroll').querySelector('h4 small').textContent =
      btn.textContent === '本月' ? 'SGD' : '12 月 1–17 日 · SGD';
  }
}
function keypad(btn) {
  const out = btn.closest('.dock').querySelector('b');
  const k = btn.textContent;
  const value = out.textContent;
  const next = k === '⌫' ? value.slice(0, -1) || '0' : (value === '0' && k !== '.' ? '' : value) + k;
  if (/^\d{1,7}(\.\d{0,2})?$/.test(next)) out.textContent = next;
}
function closeSheet(p) {
  const sheet = p.querySelector('.sheet');
  if (sheet.inert) return;
  sheet.inert = true;
  sheet.classList.add('leaving');
  setTimeout(
    () => {
      sheet.remove();
      p.querySelector('.scroll').inert = false;
      p.querySelector('footer').inert = false;
    },
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 210,
  );
}
function settingsDetail(btn, p) {
  const name = btn.childNodes[1].textContent;
  const examples = {
    分类: cats,
    标签: [['tag', '日常']],
    预算: [['ring', '生活费', '', '1,500']],
    参与人: [['person', '自己']],
    汇率: [['报表', 'CNY', '', '0.1852 SGD']],
    备份: [['cloud', '导出备份']],
    语言: [
      ['ok', '简体中文'],
      ['', 'English'],
    ],
  };
  p.querySelector('.scroll').innerHTML =
    `<button class="return" data-go="设置">‹ 设置</button><h3>${name}</h3>${list(examples[name])}`;
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const d = btn.dataset,
    p = btn.closest('article');
  if ('play' in d) play(btn);
  if (d.go) show(p, d.go);
  if ('eye' in d) {
    btn.outerHTML = wallet(btn.getAttribute('aria-pressed') === 'false');
    p.querySelector('.wallet').focus({ preventScroll: true });
  }
  if ('back' in d) closeSheet(p);
  if ('key' in d) keypad(btn);
  if ('choice' in d) choose(btn);
  if ('cat' in d) {
    chooseCategory(btn);
  }
  if ('setting' in d) settingsDetail(btn, p);
  if ('save' in d) {
    closeSheet(p);
    p.insertAdjacentHTML('beforeend', '<div class="toast" role="status">' + states[2] + '</div>');
    setTimeout(() => p.querySelector('.toast')?.remove(), 1300);
  }
  if ('filter' in d) {
    const active = btn.classList.toggle('on');
    btn.innerHTML = svg('设置') + (active ? '餐饮' : '全部分类');
    p.querySelectorAll('section').forEach((s, i) => (s.hidden = active && i > 0));
    p.querySelectorAll('section:first-of-type .row')[1].hidden = active;
    p.querySelector('section small').textContent = active ? '−12.50' : '−14.40';
  }
});
function chooseCategory(btn) {
  const sub = btn.closest('.fields').querySelector('.sub');
  btn.parentElement.querySelector('.on')?.classList.remove('on');
  btn.classList.add('on');
  const labels = [
    '早餐 午餐 晚餐 饮品',
    '地铁 公交 打车',
    '超市 网购',
    '月租',
    '电影',
    '药品',
    '书籍',
    '礼物',
  ][cats.findIndex((x) => btn.textContent.endsWith(x[1]))];
  sub.hidden = !labels;
  if (labels) sub.innerHTML = segment(labels);
}
