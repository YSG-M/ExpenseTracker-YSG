const main = document.querySelector('main');
const renderers = [home, entry, records, reports, accounts, settings, categories];

function mount(node, start, dark) {
  const s = { dark, design: node.closest('section').className };
  let timer;
  function reset(page) {
    clearTimeout(timer);
    Object.assign(s, {
      page,
      open: false,
      filter: 0,
      type: 0,
      cat: 0,
      sub: 1,
      range: 0,
      amount: '8.50',
      fresh: true,
    });
  }
  function draw(effect = '') {
    node.dataset.effect = effect;
    const sheet = s.page === 1;
    const nav = [0, 2, 3, 4, 5].map((i) => go(i, icon(i) + names[i])).join('');
    node.innerHTML = `<div class="status">9:41<span>▴ ▴ ▴　▰</span></div>
    <article class="p${s.page}">${renderers[s.page](s)}</article>${effect === 'save' ? '<aside role="status">✓　已保存</aside>' : ''}
    ${sheet ? '' : (s.page === 0 ? go(1, icon(1) + '记一笔') : '') + '<nav>' + nav + '</nav>'}`;
    node
      .querySelector(`nav [data-page="${s.page === 6 ? 5 : s.page}"]`)
      ?.setAttribute('aria-current', 'page');
  }
  function key(k) {
    if (k === '完成') return reset(0);
    let v = s.amount;
    if (k === '清空') v = '0';
    else if (k === '⌫') v = v.slice(0, -1) || '0';
    else v = ((s.fresh ? '0' : v) + k).replace(/^0+(?=\d)/, '');
    if (/^\d{1,7}(\.\d{0,2})?$/.test(v)) s.amount = v;
    s.fresh = false;
  }
  node.onclick = (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const [action, v] = Object.entries(button.dataset)[0];
    if (action === 'page' && s.page === 1) return closeSheet();
    if (action === 'page') reset(+v);
    else if (action === 'eye') {
      clearTimeout(timer);
      s.open = !s.open;
      if (s.open)
        timer = setTimeout(() => {
          s.open = false;
          draw();
        }, 10000);
    } else if (action === 'key') key(v);
    else {
      if (action === 'type') s.cat = 0;
      s[action] = +v;
    }
    draw(
      action === 'eye'
        ? 'eye'
        : action === 'page'
          ? s.page === 1
            ? 'sheet'
            : 'tab'
          : v === '完成'
            ? 'save'
            : '',
    );
    if (action === 'key') node.querySelector('[data-key="' + v + '"]')?.classList.add('hit');
    if (action !== 'page') node.querySelector(`[data-${action}="${v}"]`)?.focus({ preventScroll: true });
  };
  node.previousElementSibling.querySelector('button').onclick = () => {
    reset(start);
    draw();
  };
  function closeSheet() {
    const sheet = node.querySelector('article');
    sheet.classList.add('closing');
    const finish = () => {
      if (node.contains(sheet)) {
        reset(0);
        draw();
      }
    };
    if (sheet.getAnimations().length) sheet.onanimationend = finish;
    else finish();
  }
  reset(start);
  draw();
  return (i) => {
    reset([0, 1, 1, 2, 1, 0, 0, 0, 3][i]);
    s.open = i === 5;
    draw(['press', 'sheet', '', 'tab', '', 'eye', 'save', 'warn', 'chart'][i]);
    if (i === 2) closeSheet();
    if (i === 4) node.querySelector('[data-key="8"]').classList.add('hit');
    if (i === 7) node.querySelector('.budget').outerHTML = budget(true);
  };
}

const motions = [
  '按钮按下',
  '打开记账',
  '关闭记账',
  '切换明细',
  '数字键 8',
  '显示金额',
  '保存成功',
  '预算超支',
  '绘制趋势',
];
function example(section, i, dark) {
  const figure = document.createElement('figure');
  figure.innerHTML =
    '<figcaption>' +
    (dark ? '深色' : '浅色') +
    '<button>重置</button></figcaption><div class="phone ' +
    (dark ? 'dark' : '') +
    '"></div>';
  section.append(figure);
  return mount(figure.lastElementChild, i, dark);
}
function scenes(dark) {
  return (
    '<figure><figcaption>' +
    (dark ? '深色' : '浅色') +
    '</figcaption><div class="scene ' +
    (dark ? 'dark' : '') +
    '">' +
    box('<h3>本月还没有记录</h3><p>从今天的第一笔开始。</p>' + go(1, '＋ 记第一笔')) +
    budget(true) +
    box('<b class="in">✓　已保存</b>' + row(days[0][2][0])) +
    box(line('正在读取明细…', '') + '<div class="skeleton"></div>') +
    box(line('<b class="out">保存失败</b>', '请重试') + line('当前离线', '联网后再保存')) +
    '</div></figure>'
  );
}
function direction(id, label, desc) {
  const section = document.createElement('section');
  section.className = section.id = id;
  main.append(section);
  const topics = [...names.slice(0, 6), '状态', '动效'];
  section.innerHTML =
    '<header><a href="#top">↑ 返回对比</a><h1>方案 ' +
    id +
    '　' +
    label +
    '</h1><p>' +
    desc +
    '</p><div class="tokens"></div>' +
    topics.map((t, i) => '<a href="#' + id + i + '">' + t + '</a>').join('') +
    '</header>';
  topics.forEach((t, i) => {
    section.insertAdjacentHTML('beforeend', '<h2 id="' + id + i + '">0' + (i + 1) + '　' + t + '</h2>');
    if (i === 6) {
      section.insertAdjacentHTML('beforeend', scenes(false) + scenes(true));
      section
        .querySelectorAll('.scene button')
        .forEach((btn) => (btn.onclick = () => (location.hash = id + '1')));
      return;
    }
    if (i === 7) {
      const controls = document.createElement('div');
      controls.className = 'controls';
      section.append(controls);
      const replay = example(section, 0, false);
      const night = example(section, 0, true);
      motions.forEach((name, k) => {
        const btn = document.createElement('button');
        btn.textContent = '▷ ' + name;
        btn.onclick = () => {
          replay(k);
          night(k);
        };
        controls.append(btn);
      });
      return;
    }
    example(section, i, false);
    example(section, i, true);
  });
  for (const mode of ['.phone', '.phone.dark']) {
    const style = getComputedStyle(section.querySelector(mode));
    const tokens = ['paper', 'card', 'ink', 'face', 'accent', 'expense', 'income'];
    section.querySelector('.tokens').insertAdjacentHTML(
      'beforeend',
      '<div>' +
        (mode === '.phone' ? '浅' : '深') +
        '　' +
        tokens
          .map((key, i) => {
            const c = style.getPropertyValue('--' + key);
            return (
              '<span><u style="background:' +
              c +
              '"></u>' +
              ['底', '卡', '字', '总额', '主', '支', '收'][i] +
              c +
              '</span>'
            );
          })
          .join('') +
        '</div>',
    );
  }
}
direction(
  'B',
  '蓝印',
  '像一张刚撕下来的车票。钴蓝票面、柠黄记账键，虚线切开收支，分格进度条方便估读。金额用 40 px 等宽字，圆角 6 px。',
);
direction(
  'C',
  '日轮',
  '把本月支出放在橘红日轮旁，预算用圆环显示。无边列表和胶囊按键让视线顺着金额往下走。金额用 44 px 粗体，卡片圆角 28 px。',
);
