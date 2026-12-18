// Common controls for paged lessons and scrolling references.
(()=>{
"use strict"
const strings={
 en:['Start','Page {n} of {m}','Previous','Next','First page','Question {n} of {m}','Next question','Try again','Check answer','Hide answer','Correct.','Choose an answer.','Listen','The recording could not be played in this browser.'],
 'zh-Hant':['開始','第 {n} 頁，共 {m} 頁','上一頁','下一頁','第一頁','第 {n} 題，共 {m} 題','下一題','再試一次','檢查答案','隱藏答案','答對了。','請選擇答案。','聆聽','無法播放錄音。'],
 'zh-Hans':['开始','第 {n} 页，共 {m} 页','上一页','下一页','第一页','第 {n} 题，共 {m} 题','下一题','再试一次','检查答案','隐藏答案','答对了。','请选择答案。','收听','无法播放录音。']
}
const [opening,pageCount,previous,forwardLabel,firstPage,questionCount,more,retry,checkLabel,hideLabel,correct,choose,listen,errorMessage]=strings[document.documentElement.lang]||strings.en
const format=(s,n,m)=>s.replace('{n}',n).replace('{m}',m)
const lesson=document.querySelector(".tone-lesson"),main=lesson.querySelector(".lesson-pages")
// A page that moved to another lesson keeps its id there: follow an old link to its new lesson.
const moved=JSON.parse(main.dataset.movedAnchors||'{}')
const followMoved=()=>{
 const target=moved[decodeURIComponent(location.hash.slice(1))]
 if(target)location.replace(target+location.hash)
 return Boolean(target)
}
if(followMoved())return
window.addEventListener('hashchange',followMoved)
const clip=new Audio(),dictionary=window.TangliengimWebAudio.createPlayer()
// ---- Recordings
let current=null
function reset(){
 if(current){current.classList.remove('playing');current.setAttribute('aria-pressed','false')}
 current=null
}
function stop(){clip.pause();dictionary.stop();reset()}
clip.onended=reset
function fail(){stop();document.getElementById('alert').textContent=errorMessage}
clip.onerror=fail

function enableSound(el,label){
 el.title=listen
 el.setAttribute('aria-label',listen+' · '+label)
   el.setAttribute('aria-pressed','false')
   if(el.tagName==='BUTTON')return
   el.classList.add('sound')
   el.setAttribute('role','button')
   el.tabIndex=0
   el.onkeydown=e=>{
     if(e.key==='Enter'||e.key===' '){
       e.preventDefault()
       if(!e.repeat)el.click()
     }
   }
 }

function playCharacter(){
 const singapore=window.TliSandhiPreference?.get()==='singapore'
 const data=singapore&&this.dataset.tliAudioSingapore||this.dataset.tliAudio
 return play(this,this.dataset.clip||JSON.parse(data))
}
async function play(button,track){
 const same=current===button
 stop()
 if(same)return
 current=button
 document.getElementById('alert').textContent=''
 button.classList.add('playing');button.setAttribute('aria-pressed','true')
 try{
 if(typeof track==='string'){clip.src=track;await clip.play()}
 else if(await dictionary.play(track)&&current===button){reset()}
 }catch(error){if(current===button&&error.name!=='AbortError')fail()}
}

for(const el of main.querySelectorAll('[data-clip],[data-tli-audio]')){
 if(el.tagName!=='BUTTON')enableSound(el,el.textContent)
 else el.setAttribute("aria-pressed","false")
 el.onclick=playCharacter
}
function choice(task,updateNav){
 const key=task.querySelector('.solution strong').textContent
 const hint=task.querySelector('.solution span').textContent
 const status=task.querySelector('.verdict')
 const check=task.querySelector('.check')
 task.querySelector('details').hidden=true
 check.hidden=false
 check.textContent=checkLabel
 function clear(){
   task.removeAttribute('data-checked')
   status.textContent=''
   updateNav()
 }
 task.onchange=clear
 task.addEventListener('quiz-reset',()=>{
   task.querySelectorAll('input').forEach(input=>input.checked=false)
   clear()
 })
 check.onclick=()=>{
   const answer=task.querySelector(':checked')?.value
   status.classList.toggle('retry',answer!==key)
   status.textContent=!answer?choose:answer===key?correct+' '+hint:hint
   if(answer===key)task.setAttribute('data-checked','')
   updateNav()
 }
}
// The optional lesson script registers its exercise before DOMContentLoaded.
window.learnLesson={lesson,main,enableSound,play,checkLabel,hideLabel,correct}
document.addEventListener('DOMContentLoaded',()=>{
 if(!document.getElementById('exercises'))return
const questions=Array.from(document.querySelectorAll('#exercises .exercise'))
const progress=document.getElementById('quiz-progress'),bar=progress.querySelector('progress')
const back=document.getElementById('quiz-back'),next=document.getElementById('quiz-next')
back.textContent='← '+previous
let index=0
bar.max=questions.length
function updateNav(){
 const last=index===questions.length-1
 back.hidden=index===0
 next.hidden=!questions[index].hasAttribute('data-checked')
 next.textContent=last?retry+' ↻':more+' →'
}
function showQuestion(n,focus=true){
 if(focus)stop()
 index=n
 questions.forEach((q,i)=>{q.hidden=i!==index})
 progress.querySelector('span').textContent=format(questionCount,index+1,questions.length)
 bar.value=index+1
 updateNav()
 if(focus){
   const heading=questions[index].querySelector('h3')
   heading.tabIndex=-1
   heading.focus({preventScroll:true})
   progress.scrollIntoView({block:'nearest'})
 }
}
back.onclick=()=>showQuestion(index-1)
next.onclick=()=>{
 if(index<questions.length-1)return showQuestion(index+1)
 for(const task of questions)task.dispatchEvent(new Event('quiz-reset'))
 showQuestion(0)
}
for(const task of questions){

 const setup=task.classList.contains('choice')?choice:task.classList.contains('typing-task')?window.learnLesson.typing:window.learnLesson.gap
 setup(task,updateNav)
}
showQuestion(0,false)
progress.hidden=false
document.getElementById('quiz-nav').hidden=false
})
// ---- Pages
;(()=>{
 const pages=[...document.querySelectorAll('.lesson-page')]
 const menu=document.getElementById('book-menu')
 const links=[...menu.querySelectorAll('a')]

 document.addEventListener('click',e=>{
   if(!menu.contains(e.target)||e.target.closest('a'))menu.open=false
 })
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus()}
 })
 if(!document.getElementById('turns'))return
 const prev=document.getElementById('earlier'),forward=document.getElementById('later')
 const count=document.getElementById('counter'),fill=document.querySelector('#page-track i')
 const key=i=>links[i].hash
 let currentPage=-1
 function render(){
   const requested=document.getElementById(location.hash.slice(1))
   // The skip link and other anchors outside the lesson leave the open page as it is.
   if(currentPage!==-1&&requested&&!requested.closest('.lesson-page'))return
   const i=Math.max(0,pages.indexOf(requested?.closest('.lesson-page')))
   const initial=currentPage===-1
   if(!initial)stop()
   menu.open=false
   lesson.style.setProperty('--shift',initial?'0px':i>currentPage?'14px':'-14px')
   lesson.style.setProperty('--tilt',initial?'0deg':i>currentPage?'-2deg':'2deg')
   currentPage=i
   pages.forEach((page,n)=>{
     page.classList.toggle('active',i===n)
     if(i===n)links[n].setAttribute('aria-current','page')
     else links[n].removeAttribute('aria-current')
   })
   prev.href=key(Math.max(i-1,0))
   if(i===0)prev.setAttribute('aria-disabled','true')
   else prev.removeAttribute('aria-disabled')
   const last=i===pages.length-1
   forward.href=key(last?0:i+1)
   forward.textContent=last?firstPage+' ↺':forwardLabel+' →'
   forward.setAttribute('aria-label',last?firstPage:forwardLabel+' · '+pages[i+1].firstElementChild.textContent)
   count.textContent=pages[i].dataset.number+' · '+(i?format(pageCount,i,pages.length-1):opening)
   fill.style.width=(100*i/(pages.length-1))+'%'
   lesson.classList.add('paged')
   if(!initial)pages[i].firstElementChild.focus({preventScroll:true})
   window.scrollTo(0,0)
 }
 function advance(step){
   const n=currentPage+step
   if(n>=0&&n<pages.length)location.hash=key(n)
 }
 window.addEventListener('hashchange',render)
 if('scrollRestoration' in history)history.scrollRestoration='manual'
 document.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||menu.open||e.target.closest('#exercises,select,input,textarea,[contenteditable]'))return
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
     e.preventDefault()
     advance(e.key==='ArrowRight'?1:-1)
   }
 })
 let start=null
 main.addEventListener('touchstart',e=>{
   start=e.touches.length===1&&!e.target.closest('button,a,summary,#exercises,.chart')?e.touches[0]:null
 },{passive:true})
 main.addEventListener('touchcancel',()=>start=null)
 main.addEventListener('touchend',e=>{
   if(!start)return
   const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY
   start=null
   if(Math.abs(dx)>70&&Math.abs(dx)>2*Math.abs(dy)&&!window.getSelection()?.toString())advance(dx<0?1:-1)
 },{passive:true})
 render()
 window.addEventListener('load',()=>window.scrollTo(0,0),{once:true})
})()
})()
