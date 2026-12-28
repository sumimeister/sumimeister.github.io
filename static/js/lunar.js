const $ = selector => document.querySelector(selector)
const main = $('main'), nav = $('nav'), rail = $('#rail'), slider = $('input')
const sections = [...main.children], links = [...nav.children]
const mobile = matchMedia('(max-width:900px),(max-height:580px)')
const modal = $('dialog'), language = $('#language')
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
let lang = Number(localStorage.lang || 0), quiet = reducedMotion.matches
let current = 0, positions = [], selected = 0, site
const t = (...values) => values[lang]
let inviteData=null, inviteState='loading'
function renderInvite(){
  $('#atlantis-description').textContent=t('Gawr Gura 非官方粉絲社群','Unofficial Gawr Gura Fan Community','Gawr Gura 非公式ファンコミュニティ')
  $('#online-label').textContent=t('在線','Online','オンライン')
  $('#members-label').textContent=t('位成員','Members','メンバー')
  $('#invite-join-label').textContent=t('加入 Discord','Join Discord','Discord に参加')
  const format=new Intl.NumberFormat(['zh-TW','en','ja'][lang]||'zh-TW')
  const count=value=>Number.isInteger(value) && value>=0?format.format(value):'—'
  $('#server-online').textContent=count(inviteData?.approximate_presence_count)
  $('#server-members').textContent=count(inviteData?.approximate_member_count)
  const status=$('#invite-status')
  status.hidden=inviteState==='ready' && Number.isInteger(inviteData?.approximate_presence_count) && Number.isInteger(inviteData?.approximate_member_count)
  status.textContent=inviteState==='loading'?t('讀取社群資訊中…','Loading server information…','サーバー情報を取得中…')
    :inviteState==='error'?t('暫時無法取得社群資訊，仍可使用邀請連結。','Server information is unavailable. You can still use the invite link.','サーバー情報を取得できませんでした。招待リンクは利用できます。')
    :t('部分人數資訊暫時無法取得。','Some member counts are unavailable.','一部のメンバー数を取得できませんでした。')
}
async function loadInvite(){
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),8000)
  try{
    const response=await fetch('https://discord.com/api/v10/invites/AtlantisCord?with_counts=true',{signal:controller.signal,credentials:'omit'})
    if(!response.ok)throw new Error('Invite API: '+response.status)
    const data=await response.json(), guild=data.guild
    if(!guild?.id || !guild?.name)throw new Error('Missing server information')
    inviteData=data
    inviteState='ready'
    $('#server-name').textContent=guild.name
    function image(selector,path,hash,size){
      if(!hash)return
      const img=$(selector)
      img.onload=()=>{img.hidden=false}
      img.onerror=()=>{img.hidden=true}
      img.src='https://cdn.discordapp.com/'+path+'/'+encodeURIComponent(guild.id)+'/'+encodeURIComponent(hash)+(hash.startsWith('a_')&&!quiet?'.gif':'.png')+'?size='+size
    }
    image('#server-icon','icons',guild.icon,128)
    image('#server-banner',guild.banner?'banners':'splashes',guild.banner||guild.splash,1024)
  }catch{
    inviteState='error'
  }finally{
    clearTimeout(timeout)
    renderInvite()
  }
}
const chapters = [...document.querySelectorAll('.chapter')]
const chapterLinks = [...$('.chapters').children]
$('#lunaria').style.setProperty('--chapter-count',chapters.length)
const lunaIndex = sections.length-1
const stops = [...sections,...chapters.slice(1)]
const markers = stops.map(() => rail.insertBefore(document.createElement('i'),slider))
let mobileChapter=0, wasMobile=mobile.matches
function update(){
  const vertical = mobile.matches
  const end = vertical ? main.scrollHeight-main.clientHeight : main.scrollWidth-main.clientWidth
  const offset = vertical ? main.scrollTop : main.scrollLeft
  positions = sections.map(s=>Math.min(end,vertical?s.offsetTop:s.offsetLeft))
  if(!vertical)chapters.slice(1).forEach((page,i)=>{
    positions.push(Math.min(end,positions[lunaIndex]+(i+1)*main.clientWidth))
  })
  const progress = Math.max(0,(offset-positions[lunaIndex])/main.clientWidth)
  const pageIndex = vertical ? mobileChapter
    : Math.min(chapters.length-1,Math.round(progress))
  const stage = $('.luna-stage')
  if(stage.dataset.page!==String(pageIndex)){
    stage.dataset.page=pageIndex
    chapters[pageIndex].scrollTop=0
  }
  chapters.forEach((page,i)=>{
    page.inert = i!==pageIndex
    page.style.setProperty('--side',Math.sign(i-pageIndex))
    if(i===pageIndex)chapterLinks[i].setAttribute('aria-current','location')
    else chapterLinks[i].removeAttribute('aria-current')
  })
  current = positions.findLastIndex(x=>x<=offset+2)
  current = Math.max(0,current)
  links.forEach((link,i)=>{
    if(i===Math.min(current,lunaIndex)) link.setAttribute('aria-current','location')
    else link.removeAttribute('aria-current')
  })
  markers.forEach((marker,i)=>{
    marker.hidden=vertical && i>lunaIndex
    if(!marker.hidden)marker.style.left = positions[i]/(end||1)*100+'%'
  })
  rail.style.setProperty('--p',offset/(end||1)*100+'%')
  slider.value = offset/(end||1)*1000
  $('#prev').disabled = offset<1
  $('#next').disabled = vertical && current===lunaIndex
    ? mobileChapter===chapters.length-1 : offset>=end-1
  $('#sky').style.transform = quiet?'none':'translateX('+(-offset/(end||1)*5)+'%)'
}
function move(value, smooth=true){
  if(!mobile.matches && main.scrollLeft>=positions[lunaIndex]-2 && value>=positions[lunaIndex])smooth=false
  main.scrollTo({[mobile.matches?'top':'left']:value,behavior:smooth&&!quiet?'smooth':'instant'})
}
function go(i){
  if(!stops[i])return
  if(mobile.matches && i>=lunaIndex){
    mobileChapter=i-lunaIndex
    if(current!==lunaIndex)move(positions[lunaIndex])
    update()
  }else move(positions[i])
  nav.classList.remove('show')
  $('#menu').setAttribute('aria-expanded','false')
}
function jump(){
  go(stops.findIndex(s=>'#'+s.id===location.hash))
}
window.addEventListener('hashchange',jump)
document.querySelectorAll('a[href^="#"]').forEach(a=>a.onclick=e=>{
  e.preventDefault()
  if(location.hash!==a.hash) history.pushState(null,'',a.hash)
  jump()
})
function step(dir){
  if(mobile.matches && current===lunaIndex){
    const next=mobileChapter+dir
    if(next>=0 && next<chapters.length){mobileChapter=next;update()}
    else if(next<0)go(lunaIndex-1)
    return
  }
  if(mobile.matches && dir>0 && current===lunaIndex-1){go(lunaIndex);return}
  const offset=mobile.matches?main.scrollTop:main.scrollLeft
  const next=dir>0?positions.find(x=>x>offset+2):positions.findLast(x=>x<offset-2)
  move(next??(dir>0?(mobile.matches?main.scrollHeight:main.scrollWidth):0))
}
$('#prev').onclick=()=>step(-1)
$('#next').onclick=()=>step(1)
// Horizontal swipes switch cards; vertical gestures still scroll the text/site.
let swipeStart=null
const pages=$('.pages')
pages.addEventListener('touchstart',e=>{
  swipeStart=mobile.matches && e.touches.length===1
    ? {x:e.touches[0].clientX,y:e.touches[0].clientY} : null
},{passive:true})
pages.addEventListener('touchcancel',()=>{swipeStart=null},{passive:true})
pages.addEventListener('touchend',e=>{
  if(!swipeStart)return
  const touch=e.changedTouches[0], dx=touch.clientX-swipeStart.x, dy=touch.clientY-swipeStart.y
  swipeStart=null
  if(e.touches.length || Math.abs(dx)<45 || Math.abs(dx)<Math.abs(dy)*1.4)return
  mobileChapter=Math.max(0,Math.min(chapters.length-1,mobileChapter+(dx<0?1:-1)))
  update()
},{passive:true})
slider.oninput=()=>move(slider.value/1000*(mobile.matches?main.scrollHeight-main.clientHeight:main.scrollWidth-main.clientWidth),false)
$('#menu').onclick=()=>$('#menu').setAttribute('aria-expanded',nav.classList.toggle('show'))
// Auto-hide the mobile header after a deliberate scroll, not tiny touch jitter.
const header=$('header')
let lastHeaderOffset=main.scrollTop, headerDrift=0
function updateHeader(){
  const offset=Math.max(0,main.scrollTop), delta=offset-lastHeaderOffset
  lastHeaderOffset=offset
  if(!mobile.matches || offset<=24 || nav.classList.contains('show')){
    header.classList.remove('nav-hidden')
    headerDrift=0
    return
  }
  if(!delta)return
  headerDrift=Math.sign(delta)===Math.sign(headerDrift)?headerDrift+delta:delta
  if(Math.abs(headerDrift)>=12){
    header.classList.toggle('nav-hidden',headerDrift>0)
    headerDrift=0
  }
}
main.addEventListener('scroll',()=>{update();updateHeader()})
mobile.addEventListener('change',()=>{
  header.classList.remove('nav-hidden')
  lastHeaderOffset=main.scrollTop
  headerDrift=0
})
reducedMotion.addEventListener('change',()=>{
  quiet=reducedMotion.matches
  document.body.classList.toggle('quiet',quiet)
  update()
})
let wheelUntil=0, lastWheel=-Infinity, lastDir=0
main.addEventListener('wheel',e=>{
  if(mobile.matches||e.ctrlKey)return
  const horizontal=Math.abs(e.deltaX)>Math.abs(e.deltaY)
  const delta=horizontal?e.deltaX:e.deltaY
  if(!delta)return
  const dir=Math.sign(delta), now=performance.now()
  const tail=dir===lastDir && (now<wheelUntil || (wheelUntil && now-lastWheel<105))
  lastWheel=now
  if(tail){e.preventDefault();return}
  wheelUntil=0
  const start=positions[lunaIndex]
  const distance=delta*(e.deltaMode===1?30:e.deltaMode===2?innerWidth:1)
  const inside=main.scrollLeft>=start-2
  const entering=!inside && main.scrollLeft+distance>=start
  if(!inside&&!entering&&(horizontal||e.shiftKey))return
  const card=e.target.closest('#lunaria .chapter, #profile .glass')
  if(!horizontal && card && (e.deltaY<0 ? card.scrollTop>0 :
    card.scrollTop+card.clientHeight<card.scrollHeight-1))return
  e.preventDefault()
  if(!inside&&!entering){main.scrollLeft+=distance;return}
  lastDir=dir
  wheelUntil=now+290
  const page=Math.round((main.scrollLeft-start)/main.clientWidth)
  if(entering)move(start,false)
  else if(page===0 && dir<0)go(lunaIndex-1)
  else move(positions[lunaIndex+Math.min(chapters.length-1,page+dir)],false)
},{passive:false})
document.addEventListener('keydown',e=>{
  if(e.target.matches('input,select')||e.altKey||e.metaKey)return
  if(e.key==='Escape')nav.classList.remove('show')
  const dir = {ArrowLeft:-1,ArrowRight:1}[e.key]
  if(!dir)return
  e.preventDefault()
  if(modal.open)showPhoto(selected+dir)
  else if(current>=lunaIndex)step(dir)
  else if(!mobile.matches)move(dir>0?Math.min(main.scrollLeft+innerWidth,positions[current+1]??Infinity):Math.max(0,main.scrollLeft-innerWidth))
})
function stars(){
  const c=$('#sky'), ctx=c.getContext('2d')
  c.width=innerWidth*1.1;c.height=innerHeight;c.style.width='110%'
  let seed=6
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  for(let i=0;i<c.width*c.height/2000;i++){
    ctx.fillStyle='rgba(210,226,255,'+(rand()*.75+.12)+')'
    const r=rand()**5*1.4+.45
    ctx.fillRect(rand()*c.width,rand()*c.height,r,r)
  }
}
window.addEventListener('resize',()=>{
  const i=current, page=Number($('.luna-stage').dataset.page||0)
  const switched=wasMobile!==mobile.matches
  if(switched && i>=lunaIndex)mobileChapter=page
  wasMobile=mobile.matches
  stars();update()
  if(switched || !mobile.matches){
    const target=i>=lunaIndex?(mobile.matches?lunaIndex:lunaIndex+page):i
    move(positions[target],false)
  }
})
new ResizeObserver(update).observe($('#gallery'))
new ResizeObserver(update).observe($('#lunaria'))
stars();update();jump()

function element(tag,parent,text=''){
  const el=document.createElement(tag)
  el.textContent=text; parent.append(el);return el
}
function asset(parent,file,alt,folder='gallery'){
  const img=element('img',parent)
  img.alt=alt
  if(parent.matches('.strip button'))img.loading='lazy'
  img.decoding='async'
  img.src='static/'+folder+'/'+encodeURIComponent(file)
  return img
}
function renderTags(container,tags){
  container.replaceChildren()
  tags.forEach(tag=>element('span',container,tag))
}
function showPhoto(index){
  selected=(index+site.gallery.length)%site.gallery.length
  const file=site.gallery[selected], photo=$('#photo')
  photo.replaceChildren();photo.classList.remove('big')
  $('#zoom').textContent='＋'
  asset(photo,file,t('圖片','Image','画像')+' '+(selected+1))
  $('.viewer span').textContent=(selected+1)+' / '+site.gallery.length
  if(!modal.open)modal.showModal()
}
$('#close').onclick=()=>modal.close()
$('#back').onclick=()=>showPhoto(selected-1)
$('#forward').onclick=()=>showPhoto(selected+1)
$('#zoom').onclick=()=>{
  const box=$('#photo'), big=box.classList.toggle('big')
  $('#zoom').textContent=big?'−':'＋'
  box.scrollTo(box.clientWidth/2,box.clientHeight/2)
}
function labels(){
  language.selectedIndex=lang
  document.documentElement.lang=['zh-Hant','en','ja'][lang]
  renderInvite()
  $('.explore span').textContent=t('探索','Explore','探索する')
  document.body.classList.toggle('quiet',quiet)
  if(!site)return
  const luna=site.lunaria
  $('#lunaria h3').textContent=t(...luna.name)
  $('.portrait img').alt=t(...luna.name)
  site.games.forEach(([name],i)=>{
    $('.accordion').children[i].querySelector('span').firstChild.nodeValue=t(...name)
  })
  $('#lichess').href=luna.lichess
  $('#story').textContent=t(...luna.story)
  chapters[1].replaceChildren()
  for(const line of luna.intro)element('p',chapters[1],t(...line))
  chapters[2].replaceChildren()
  for(const body of luna.behind){
    const paragraph=element('p',chapters[2])
    t(...body).split('~~').forEach((part,i)=>{
      if(i%2)element('s',paragraph,part)
      else paragraph.append(part)
    })
  }
  chapters[3].replaceChildren()
  for(const [heading,body] of luna.chessSystem){
    element('h4',chapters[3],t(...heading))
    element('p',chapters[3],t(...body))
  }
  const flow=element('ol',chapters[3])
  for(const stage of luna.chess)element('li',flow,t(...stage))
  $('#lunaria p').textContent=t(...luna.title)
  $('#lunaria small').textContent=t(...luna.nickname)+' · '+luna.birthday.replaceAll('-', '.')
  const quote=$('#lunaria blockquote')
  quote.textContent=Array.isArray(luna.message)?t(...luna.message):luna.message
  quote.hidden=!quote.textContent
  renderTags($('#lunaria .tags'),site.lunaria.tags.map(tag=>t(...tag)))
  $('.strip').replaceChildren()
  site.gallery.forEach((file,i)=>{
    const btn=element('button',$('.strip'))
    const shape=site.previews?.[file]
    btn.className=shape||'square'
    const img=asset(btn,shape?file.slice(0,16)+'.jpg':file,t('圖片','Image','画像')+' '+(i+1),shape?'previews':'gallery')
    if(shape)img.onerror=()=>{
      img.onerror=null
      img.src='static/gallery/'+encodeURIComponent(file)
    }
    else img.onload=()=>{
      const ratio=img.naturalWidth/img.naturalHeight
      btn.className=ratio>=1.4?'wide':ratio<=1/1.4?'tall':'square'
    }
    btn.onclick=()=>showPhoto(i)
  })
  update()
}
language.onchange=()=>{lang=language.selectedIndex;localStorage.lang=lang;labels()}
labels()
async function init(){
  site=await (await fetch('data/site.json')).json()
  const {profile,games,playlist,lunaria}=site
  $('.person h3').textContent=profile.name
  $('.person small').textContent=profile.alias
  function iconLabel(parent,icon,label){
    const glyph=element('i',parent)
    glyph.className='bi bi-'+icon
    glyph.setAttribute('aria-hidden','true')
    parent.append(label)
  }
  for(const [label,icon,tone] of profile.tags){
    const tag=element('span',$('#profile .tags'))
    tag.dataset.tone=tone
    iconLabel(tag,icon,label)
  }
  const copy=$('#copy'), handle='@'+profile.discord
  const account=$('#copy span')
  account.textContent=handle
  copy.title='Discord · Copy'
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(profile.discord);account.textContent='✓ '+handle}
    catch{account.textContent=handle;getSelection().selectAllChildren(account)}
  }
  for(const [icon,label,href] of profile.links){
    const link=element('a',$('#links'))
    link.href=href
    iconLabel(link,icon,label)
  }
  const cards=$('.accordion')
  cards.style.setProperty('--count',games.length)
  games.forEach(([name,image,id],i)=>{
    const btn=element('button',cards)
    btn.className='game'
    const art=element('img',btn);art.alt='';art.src='static/img/'+image+'.webp'
    element('small',element('span',btn,t(...name)),id)
    function expand(on=true){
      for(const other of cards.children){
        const open=other===btn&&on
        other.classList.toggle('open',open)
        other.setAttribute('aria-expanded',open)
      }
    }
    btn.onpointerenter=e=>{if(e.pointerType==='mouse'&&!mobile.matches)expand()}
    btn.onfocus=()=>{if(btn.matches(':focus-visible'))expand()}
    btn.onclick=()=>expand(!mobile.matches||!btn.classList.contains('open'))
    if(!i)expand()
  })
  $('iframe').src='https://open.spotify.com/embed/playlist/'+playlist+'?theme=0'
  $('#spotify').href='https://open.spotify.com/playlist/'+playlist
  asset($('.portrait'),'a4ee1f4eb3a3256a.jpg',t(...lunaria.name),'img')
  $('#saturn').onclick=()=>showPhoto(site.gallery.indexOf('d507bd4c3ef5e8a8.jpg'))
  labels();jump()
}
init()
loadInvite()
