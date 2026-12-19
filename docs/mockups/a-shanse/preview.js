const main=document.querySelector('main')
const renderers=[home,entry,records,reports,accounts,settings,categories]

function mount(node,start,dark){
  const s={dark}
  let timer
  function reset(page){
    clearTimeout(timer)
    Object.assign(s,{page,open:false,filter:0,type:0,cat:0,sub:1,range:0,amount:'8.50',fresh:true})
  }
  function draw(){
    const sheet=s.page===1
    const nav=[0,2,3,4,5].map(i=>go(i,icon(i)+names[i])).join('')
    node.innerHTML=`<div class="status">9:41<span>▴ ▴ ▴　▰</span></div>
    <article class="p${s.page}">${renderers[s.page](s)}</article>
    ${sheet?'':(s.page===0?go(1,icon(1)+'记一笔'):'')+'<nav>'+nav+'</nav>'}`
    node.querySelector(`nav [data-page="${s.page===6?5:s.page}"]`)?.setAttribute('aria-current','page')
  }
  function key(k){
    if(k==='完成')return reset(0)
    let v=s.amount
    if(k==='清空')v='0'
    else if(k==='⌫')v=v.slice(0,-1)||'0'
    else v=((s.fresh?'0':v)+k).replace(/^0+(?=\d)/,'')
    if(/^\d{1,7}(\.\d{0,2})?$/.test(v))s.amount=v
    s.fresh=false
  }
  node.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    const [action,v]=Object.entries(button.dataset)[0]
    if(action==='page')reset(+v)
    else if(action==='eye'){
      clearTimeout(timer)
      s.open=!s.open
      if(s.open)timer=setTimeout(()=>{s.open=false;draw()},10000)
    }else if(action==='key')key(v)
    else{
      if(action==='type')s.cat=0
      s[action]=+v
    }
    draw()
    if(action!=='page')node.querySelector(`[data-${action}="${v}"]`)?.focus({preventScroll:true})
  }
  node.previousElementSibling.querySelector('button').onclick=()=>{reset(start);draw()}
  reset(start)
  draw()
}
names.forEach((n,i)=>{
  document.querySelector('#links').insertAdjacentHTML('beforeend',`<a href="#s${i}">${n}</a>`)
  const section=document.createElement('section')
  section.id='s'+i
  section.innerHTML=`<h2>0${i+1}　${n}</h2>`
  main.append(section)
  for(const dark of [false,true]){
    const figure=document.createElement('figure')
    figure.innerHTML=`<figcaption>${dark?'深色':'浅色'}<button>重置</button></figcaption><div class="phone ${dark?'dark':''}"></div>`
    section.append(figure)
    mount(figure.lastElementChild,i,dark)
  }
})
for(const theme of ['',' dark']){
  const style=getComputedStyle(document.querySelector(theme?'.dark':'.phone'))
  const colors=['paper','card','ink','accent','expense','income'].map(t=>style.getPropertyValue('--'+t))
  document.querySelector('#tokens').insertAdjacentHTML('beforeend',`<div>${theme?'深色':'浅色'}　${colors.map((c,i)=>`<span><u style="background:${c}"></u>${['底色','卡片','文字','主色','支出','收入'][i]} ${c}</span>`).join('')}</div>`)
}
