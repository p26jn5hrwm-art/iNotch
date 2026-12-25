const $=selector=>document.querySelector(selector)
const journey=$('#journey'),stage=$('.stage'),screenBox=$('.screen'),photo=$('#visual')
const articles=Array.from(document.querySelectorAll('article'))
const intro=$('.intro'),steps=$('.steps'),cue=$('.cue'),meter=$('.meter')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const names=['Overview',...articles.map(a=>a.dataset.name)]
const ids=['home',...articles.map(a=>a.id)]
const max=articles.length, clamp=x=>Math.min(1,Math.max(0,x)), smooth=x=>clamp(x)**2*(3-2*clamp(x))
const times=[3,...articles.map(a=>Number(a.dataset.time))]
let motion=false,current=-1,pos=0,goal=0,frame=0,previous=0,run=1,W,H
const track=$('.track')
const dots=names.map((name,i)=>{
 const btn=document.createElement('button')
 btn.setAttribute('aria-label',name)
 btn.onclick=()=>go(i)
 track.append(btn)
 return btn
})
$('.prev').onclick=()=>go(current-1)
$('.next').onclick=()=>current===max?$('#faq').scrollIntoView({behavior:'smooth'}):go(current+1)
function go(i,instant=false){
 const y=i*run/max
 window.scrollTo({top:y,behavior:instant?'instant':'smooth'})
}
function followLink(e){
 if(!motion||e.metaKey||e.ctrlKey||e.shiftKey)return
 const i=ids.indexOf(this.hash.slice(1))
 if(i<0)return
 e.preventDefault()
 history.pushState(null,'',this.hash)
 go(i)
}
document.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',followLink))
function locate(){
 if(!motion)return
 const i=ids.indexOf(location.hash.slice(1))
 if(i>=0)go(i,true)
 else if(['#faq','#download'].includes(location.hash))$(location.hash).scrollIntoView({behavior:'instant'})
}
window.addEventListener('hashchange',locate)
// Keep a small decoded window. Requests in flight finish before any more are queued.
const cache=new Map(), pending=new Set()
let wanted=0,shown=0,direction=1,folder='',lookahead=0
function path(n){return (n===0?'scroll':folder)+'/'+String(n).padStart(3,'0')+'.webp'}
function swap(n){
 if(n===shown)return
 photo.src=path(n)
 shown=n
}
function pump(){
 if(!motion)return
 const order=[wanted]
 for(let j=1;j<=lookahead;j++){
  order.push(wanted+j*direction)
  if(j<=2)order.push(wanted-j*direction)
 }
 for(const n of order){
  if(pending.size>=5)break
  if(n<0||n>602||cache.has(n))continue
  const im=new Image()
  cache.set(n,im)
  pending.add(im)
  im.fetchPriority=n===wanted?'high':'low'
  im.src=path(n)
  im.decode().then(()=>{
   if(motion&&cache.get(n)===im&&Math.abs(n-wanted)<Math.abs(shown-wanted))swap(n)
  }).catch(()=>{
   if(cache.get(n)===im)cache.set(n,null)
  }).finally(()=>{pending.delete(im);pump()})
 }
}
function display(n){
 const nextFolder=W<=700?'small':'scroll'
 if(nextFolder!==folder){
  folder=nextFolder
  cache.clear()
  if(n===shown&&n!==0)photo.src=path(n)
 }
 if(n!==wanted)direction=Math.sign(n-wanted)
 const stride=Math.min(4,Math.max(1,Math.abs(n-wanted)))
 wanted=n
 if(!n&&pos===0){swap(0);lookahead=0;cache.clear();return}
 lookahead=stride>2?1:5
 for(const k of cache.keys())if(Math.abs(k-n)>9)cache.delete(k)
 let best=shown
 for(const [k,im] of cache)if(im&&!pending.has(im)&&Math.abs(k-n)<Math.abs(best-n))best=k
 swap(best)
 pump()
}
function visibility(el,v){
 el.style.opacity=v
 el.inert=v<.2
}
function draw(){
 const i=Math.min(max-1,Math.floor(pos)),f=pos-i
 // Let the action slow down as each chapter settles.
 const phase=i===0?f:(.24*f+.76*smooth((f-.14)/.72))
 const time=times[i]+(times[i+1]-times[i])*phase
 display(Math.round((time-3)*24))
 const mobile=W<701
 const a=smooth((pos-.04)/.61),b=smooth((pos-max+.54)/.54)
 const heroW=Math.min(W*(mobile?1.16:1),H*(mobile?1.01:.89))
 const fullW=Math.min(W*1.18,H*1.78)
 const width=heroW+(fullW-heroW)*a*(1-b)
 const startTop=mobile?Math.max(H*.39,(H-heroW*9/16)*.65):H*.355
 const demoTop=mobile?Math.max(7,(H*.53-fullW*9/16)*.56):0
 const y=startTop+(demoTop-startTop)*a+(H*.30-width*.28125-demoTop)*b
 screenBox.style.width=fullW+'px'
 screenBox.style.transform='translate3d(-50%,'+y+'px,0) scale('+(width/fullW)+')'
 const fade=a*(1-b)
 screenBox.style.maskImage='linear-gradient(black '+(99-47*fade)+'%,transparent 100%)'
 intro.style.transform='translate3d(0,'+(-H*.115*a)+'px,0)'
 visibility(intro,1-smooth(pos/.34))
 visibility(cue,1-smooth(pos/.16))
 visibility(steps,smooth((pos-.33)/.3))
 meter.style.transform='scaleX('+pos/max+')'
 articles.forEach((el,k)=>{
  const distance=pos-k-1
  const v= Math.abs(distance)<=.5 && Math.round(pos)===k+1 ? 1:0
  el.classList.toggle('active',!!v)
  el.style.transform='translate3d(0,'+(-Math.max(-1,Math.min(1,distance))*38)+'px,0)'
 })
 const active=Math.round(pos)
 if(current!==active){
  current=active
  dots.forEach((btn,k)=>btn.setAttribute('aria-current',String(k===active)))
  steps.style.setProperty('--accent',articles[current-1]?.style.getPropertyValue('--tint')||'#fff')
  $('.next').setAttribute('aria-label',current===max?'Go to FAQ':'Next chapter')
 }
}
function animate(now){
 frame=0
 if(!motion)return
 const dt=Math.min(45,now-previous)
 previous=now
 pos+=(goal-pos)*(1-Math.exp(-dt/67))
 if(Math.abs(pos-goal)<.0007)pos=goal
 draw()
 if(pos!==goal)frame=requestAnimationFrame(animate)
}
function scrollUpdate(){
 if(!motion)return
 const next=max*clamp(scrollY/run)
 if(next===goal)return
 goal=next
 if(!frame){previous=performance.now();frame=requestAnimationFrame(animate)}
}
function layout(){
 motion=!reduce.matches&&innerHeight>500&&!navigator.connection?.saveData
 document.documentElement.classList.toggle('play',motion)
 if(!motion){
  for(const item of articles){item.style.opacity="";item.style.transform=""} for(const el of [intro,steps,cue,screenBox,meter]){el.removeAttribute('style');el.inert=false}
  cache.clear();photo.src=path(0);shown=wanted=0;current=-1
  return
 }
 W=stage.clientWidth;H=stage.clientHeight
 run=journey.offsetHeight-H
 goal=pos=max*clamp(scrollY/run)
 draw()
}
addEventListener('keydown',e=>{
 if(!motion||document.querySelector('dialog[open]')||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||scrollY>run+1)return
 if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
 const next=Math.round(goal)+(e.key==='ArrowLeft'?-1:1)
 if(next<0||next>max)return
 e.preventDefault()
 go(next)
})
addEventListener('scroll',scrollUpdate,{passive:true})
addEventListener('resize',layout)
reduce.addEventListener('change',layout)
layout()
if(location.hash)requestAnimationFrame(locate)
const dialog=document.querySelector('dialog'),video=dialog.querySelector('video');
document.querySelectorAll('.film').forEach(b=>b.onclick=()=>{
 video.src=matchMedia('(orientation: portrait) and (max-width: 800px)').matches?'media/vertical.mp4':'media/film.mp4';
 dialog.showModal();video.play().catch(()=>{video.controls=true})});
dialog.querySelector('button').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
dialog.onclose=()=>{video.pause();video.removeAttribute('src');video.load()};

function installation(){
 if(location.hash==='#install'){
  const guide=document.getElementById('install')
  guide.open=true
  guide.scrollIntoView({block:'start'})
 }
}
addEventListener('hashchange',installation)
document.querySelector('a[href="#install"]').addEventListener('click',()=>document.getElementById('install').open=true)
installation()
