// The tone sandhi lessons, 6 to 8 (/learn/tone-sandhi/, spaces/ and patterns/; markup in content/guides/tone-sandhi*.lesson.html).
// Each lesson has only some of these parts: the spacing exercise is in 7 and the diagram in 8.
(()=>{
"use strict"
// Recordings by number: the page's data-id and syllableIds point into this list.
const tracks=[
 "/assets/audio/tone-sandhi/tong1.mp3",
 "/assets/audio/tone-sandhi/tong2.mp3",
 "/assets/audio/tone-sandhi/tong3.mp3",
 "/assets/audio/tone-sandhi/tong4.mp3",
 "/assets/audio/tone-sandhi/tong5.mp3",
 "/assets/audio/tone-sandhi/example-5.mp3",
 "/assets/audio/tone-sandhi/example-6.mp3",
 "/assets/audio/tone-sandhi/example-7.mp3",
 "/public/audio/ㄱ/kue2.wav",
 "/public/audio/ㄹ/lang4.wav",
 "/public/audio/ㅁ/mi5.wav",
 "/public/audio/ㅂ/png5.wav",
 "/assets/audio/tone-sandhi/jui2.wav",
 "/public/audio/ㅊ/cheh3.wav",
 "/public/audio/ㄲ/goa2.wav",
 "/public/audio/ㄹ/li2.wav",
 "/public/audio/ㅇ/i5.wav",
 "/assets/audio/tone-sandhi/kong2.wav",
 "/public/audio/ㄹ/lai4.wav",
 "/public/audio/ㄹ/lim1.wav",
 "/public/audio/ㅈ/jiah1.wav",
 "/public/audio/ㅋ/khi3.wav",
 "/assets/audio/tone-sandhi/thial1.wav",
 "/public/audio/ㄷ/toa5.wav",
 "/public/audio/ㅇ/ang4.wav",
 "/public/audio/ㄱ/ka5.wav",
 "/public/audio/ㄷ/ti5.wav",
 "/assets/audio/tone-sandhi/example-27.mp3",
 "/assets/audio/tone-sandhi/example-28.mp3",
 "/assets/audio/tone-sandhi/example-29.mp3",
 "/assets/audio/tone-sandhi/example-30.mp3",
 "/assets/audio/tone-sandhi/example-31.mp3",
 "/assets/audio/tone-sandhi/example-32.mp3",
 [
  {
   "file": "/public/audio/ㅅ/sim5.wav",
   "unit": "심",
   "tone": "5",
   "trimStart": false,
   "trimEnd": true,
   "shortOverlapFinal": false,
   "englishClusterHelper": false,
   "speed": 1.1
  },
  {
   "file": "/public/audio/ㄹ/lai5.wav",
   "unit": "래",
   "tone": "5",
   "trimStart": true,
   "trimEnd": false,
   "shortOverlapFinal": false,
   "englishClusterHelper": false,
   "speed": 1.1
  }
 ],
 "/public/audio/ㅈ/jin1.wav",
 "/assets/audio/tone-sandhi/lang3.mp3",
 "/assets/audio/tone-sandhi/thial5.mp3",
 "/assets/audio/tone-sandhi/kong1.mp3",
 "/assets/audio/tone-sandhi/jiah3.mp3",
 "/assets/audio/tone-sandhi/khi2.mp3",
 "/assets/audio/tone-sandhi/khun3.mp3",
 "/assets/audio/tone-sandhi/li3.mp3",
 "/assets/audio/tone-sandhi/e4.mp3",
 "/assets/audio/tone-sandhi/e3.mp3",
 "/assets/audio/tone-sandhi/loh3.mp3",
 "/assets/audio/tone-sandhi/liau2.mp3",
 "/assets/audio/tone-sandhi/mia4.mp3",
 "/assets/audio/tone-sandhi/ai3.mp3",
 "/assets/audio/tone-sandhi/ai2.mp3",
 "/assets/audio/tone-sandhi/toh3.mp3",
 "/assets/audio/tone-sandhi/toh1.mp3",
 "/assets/audio/tone-sandhi/tieng2.mp3",
 "/assets/audio/tone-sandhi/jin5.mp3",
 "/assets/audio/tone-sandhi/jin3.mp3",
 "/assets/audio/tone-sandhi/koail4.mp3",
 "/assets/audio/tone-sandhi/jin2.mp3",
 "/assets/audio/tone-sandhi/sim1.mp3",
 "/assets/audio/tone-sandhi/sim5.mp3",
 "/assets/audio/tone-sandhi/lai5.mp3",
 "/assets/audio/tone-sandhi/jai1.mp3",
 "/assets/audio/tone-sandhi/jai5.mp3",
 "/assets/audio/tone-sandhi/yal2.mp3",
 "/assets/audio/tone-sandhi/yal1.mp3",
 "/assets/audio/tone-sandhi/in3.mp3",
 "/assets/audio/tone-sandhi/in2.mp3",
 "/assets/audio/tone-sandhi/thak3.mp3",
 "/assets/audio/tone-sandhi/mih1.mp3",
 "/assets/audio/tone-sandhi/mih3.mp3",
 "/assets/audio/tone-sandhi/kial5.mp3",
 "/assets/audio/tone-sandhi/sial1.mp3",
 "/assets/audio/tone-sandhi/jit3.mp3",
 "/assets/audio/tone-sandhi/pun2.mp3",
 "/assets/audio/tone-sandhi/pun1.mp3",
 "/assets/audio/tone-sandhi/koh1.mp3",
 "/assets/audio/tone-sandhi/pai2.mp3",
 "/assets/audio/tone-sandhi/tai3.mp3",
 "/assets/audio/tone-sandhi/oan3.mp3",
 "/assets/audio/tone-sandhi/we5.mp3",
 "/assets/audio/tone-sandhi/hiong2.mp3",
 "/assets/audio/tone-sandhi/jien3.mp3",
 "/assets/audio/tone-sandhi/kial4.mp3",
 "/assets/audio/tone-sandhi/tork1.mp3",
 "/assets/audio/tone-sandhi/tork3.mp3",
 "/public/audio/ㅂ/pun4.wav",
 "/public/audio/ㄱ/kong4.wav",
 "/public/audio/ㅅ/sial4.wav",
 "/public/audio/ㅇ/yal4.wav",
 "/public/audio/ㄲ/goa1.wav",
 "/public/audio/ㄲ/goa4.wav",
 "/public/audio/ㅇ/i3.wav",
 "/public/audio/ㅈ/jai3.wav",
 "/public/audio/ㅇ/yal3.wav",
 "/public/audio/ㅁ/mia3.wav"
]
const syllableIds={"tong1": 0, "tong2": 1, "tong3": 2, "tong4": 3, "tong5": 4, "kue2": 8, "lang4": 9, "mi5": 10, "png5": 11, "jui2": 12, "cheh3": 13, "goa2": 14, "li2": 15, "i5": 16, "kong2": 17, "lai4": 18, "lim1": 19, "jiah1": 20, "khi3": 21, "thial1": 22, "toa5": 23, "ang4": 24, "jin1": 34, "lang3": 35, "thial5": 36, "kong1": 37, "jiah3": 38, "khi2": 39, "khun3": 40, "li3": 41, "e4": 42, "e3": 43, "loh3": 44, "liau2": 45, "mia4": 46, "ai3": 47, "ai2": 48, "toh3": 49, "toh1": 50, "tieng2": 51, "jin5": 52, "jin3": 53, "koail4": 54, "jin2": 55, "sim1": 56, "sim5": 57, "lai5": 58, "jai1": 59, "jai5": 60, "yal2": 61, "yal1": 62, "in3": 63, "in2": 64, "thak3": 65, "mih1": 66, "mih3": 67, "kial5": 68, "sial1": 69, "jit3": 70, "pun2": 71, "pun1": 72, "koh1": 73, "pai2": 74, "tai3": 75, "oan3": 76, "we5": 77, "hiong2": 78, "jien3": 79, "kial4": 80, "tork1": 81, "tork3": 82, "pun4": 83, "kong4": 84, "sial4": 85, "yal4": 86, "goa1": 87, "goa4": 88, "i3": 89, "jai3": 90, "yal3": 91, "mia3": 92}
const {lesson,main,enableSound,play,checkLabel,correct}=window.learnLesson
const stems={
 人:'lang',食:'jiah',飯:'png',聽:'thial',講:'kong',去:'khi',睏:'khun',名:'mia',飲:'lim',水:'jui',
 愛:'ai',桌:'toh',頂:'tieng',真:'jin',懸:'koail',震:'jin',東:'tong',粿:'kue',心:'sim',內:'lai',
 知:'jai',影:'yal',印:'in',冊:'cheh',讀:'thak',物:'mih',件:'kial',啥:'sial',一:'jit',本:'pun',
 黨:'tong',棟:'tong',同:'tong',洞:'tong',꽈:'goa',릐:'li',이:'i',에:'e','ᄅᆤ':'liau'
}
const marks={'ˆ':1,'ˋ':2,'ˊ':4,'ˉ':5,'ꞈ':1,'ˎ':2,'ˏ':4,'ˍ':5}
const upperMarks=['','ˆ','ˋ','','ˊ','ˉ']
const lowerMarks=['','ꞈ','ˎ','','ˏ','ˍ']
const openSandhi={1:5,2:1,3:2,4:3,5:3}
const checkedSandhi={1:3,3:1}
const gapText={
 'zh-Hant':{
  glosses:{桌:'桌子',真:'很',懸:'高',頂:'面',知影:'知道',物件:'東西',影印:'影印',꽈:'我',이:'他',에:'的',名:'名字'},
  labels:['連寫','空格','撇號'], actions:['連寫','加上空格','加上撇號'],
  after:chars=>'請在「'+chars.join('」、「')+'」之後', between:(a,b)=>a+' 和 '+b+' 之間', song:'開啟歌曲 '
 },
 'zh-Hans':{
  glosses:{桌:'桌子',真:'很',懸:'高',頂:'面',知影:'知道',物件:'东西',影印:'影印',꽈:'我',이:'他',에:'的',名:'名字'},
  labels:['连写','空格','撇号'], actions:['连写','加上空格','加上撇号'],
  after:chars=>'请在“'+chars.join('”、“')+'”之后', between:(a,b)=>a+' 和 '+b+' 之间', song:'打开歌曲 '
 }
}[document.documentElement.lang]
const gapHelp=document.getElementById('gap-help')
if(gapHelp)gapHelp.hidden=false
window.learnLesson.gap=function(task,updateNav,advance,advanceLabel){
 const labels=gapText?.labels||['Joined','Space','Apostrophe']
 const spelling=['',' ','’']
 const prompt=task.querySelector('.prompt'), reveal=task.querySelector('details')
 const answer=task.querySelector('.reading').cloneNode(true)
 answer.querySelectorAll('.lesson-rt').forEach(el=>el.remove())
 const syllables=Array.from(prompt.querySelectorAll('.lesson-ruby'))
 const letters=syllables.map(ruby=>ruby.firstChild.textContent)
 const period=prompt.textContent.endsWith('.')
 const target=answer.textContent.replace(/\.$/,'')
 const gaps=[]
 // Leave 知影 for the learner to join in 知影 物件, which would otherwise start solved.
 const prejoined=letters.join('')==='知影物件'?['物件']:['知影','物件']
 const initialMode=i=>prejoined.includes(letters[i]+letters[i+1])?0:1
 // Always derive the reading from the original syllable, never from a prior join.
 const pieces=syllables.map((ruby,i)=>{
   const rt=ruby.querySelector('.lesson-rt')
   const original=rt.textContent
   const citation=marks[original.at(-1)]||3
   const base=citation===3?original:original.slice(0,-1)
   const stem=stems[letters[i]]
   const checked=/[ptkh]$/.test(stem)
   const sandhi=(checked?checkedSandhi:openSandhi)[citation]
   const varies=!checked&&citation===2
   const symbols=ruby.classList.contains('tone-only')?lowerMarks:upperMarks
   ruby.dataset.citationId=syllableIds[stem+citation]
   const updateLabel=enableSound(ruby)
   return (joined,neutral,singapore)=>{
     let tone=citation
     if(neutral)tone=3
     else if(joined)tone=varies&&singapore?4:sandhi
     // Reuse the citation, sandhi and neutral colours from the lesson examples.
     ruby.classList.toggle('c',!joined&&!neutral)
     ruby.classList.toggle('s',joined&&!neutral)
     ruby.classList.toggle('n',neutral)
     rt.textContent=base+symbols[tone]
     ruby.dataset.id=syllableIds[stem+tone]
     updateLabel()
   }
 })
 function updateTones(){
   const singapore=preference.get()==='singapore'
   let neutral=false
   pieces.forEach((render,i)=>{
     const after=gaps[i]?.dataset.mode
     render(after==='0',neutral,singapore)
     // An apostrophe starts a neutral stretch that lasts until the next space.
     if(after!=='0')neutral=after==='2'
   })
 }
 preference.onChange(updateTones)
 // Read the separator after each syllable directly from the answer.
 const expected=Array.from(target.matchAll(/[^ ’]([ ’]?)/gu),match=>match[1])
 const status=task.querySelector('.verdict')
 const summary=reveal.querySelector('summary')
 summary.addEventListener('click',e=>{
   if(!reveal.open)return
   e.preventDefault()
   advance()
 })
 const total=expected.filter(mark=>mark==='’').length
 const tray=document.createElement('span')
 tray.className='apostrophes'
 const tokens=[]
 let selected=null,drag=null,suppressClick=false
 function select(token){
   selected=token
   for(const piece of tokens)piece.setAttribute('aria-pressed',String(piece===token))
   for(const gap of gaps)gap.hidden=!token||gap.dataset.mode==='2'
   prompt.classList.toggle('placing',!!token)
 }
 function slotOf(token){
   return gaps.findIndex(gap=>gap.parentElement===token.parentElement)
 }
 function returnToken(token){
   const i=slotOf(token)
   if(i>=0)change(i,Number(gaps[i].dataset.previous))
 }
 function makeToken(){
   const token=document.createElement('button')
   token.type='button'
   token.className='apostrophe joint'
   token.setAttribute('aria-label',labels[2])
   token.innerHTML=prompt.querySelector('.piece-outline').outerHTML+'<span aria-hidden="true">’</span>'
   let hold,ignoreClick=false
   token.onpointerdown=e=>{
     if(!e.isPrimary||e.button!==0)return
     ignoreClick=false
     token.setPointerCapture(e.pointerId)
     hold={id:e.pointerId,x:e.clientX,y:e.clientY}
   }
   token.onpointermove=e=>{
     if(hold?.id!==e.pointerId)return
     const x=e.clientX-hold.x,y=e.clientY-hold.y
     if(!hold.moved){
       if(Math.hypot(x,y)<6)return
       hold.moved=true
       select(token)
     }
     token.style.transform='translate('+x+'px,'+y+'px)'
     let distance=Infinity
     hold.target=null
     gaps.forEach((gap,i)=>{
       const box=gap.parentElement.getBoundingClientRect()
       const dx=Math.abs(e.clientX-box.left-box.width/2)
       if(gap.dataset.mode==='2'&&gap.parentElement!==token.parentElement)return
       if(e.clientY>=box.top-24&&e.clientY<=box.bottom+26&&dx<Math.min(distance,Math.max(36,box.width/2))){
         distance=dx
         hold.target=i
       }
     })
     gaps.forEach((gap,i)=>gap.classList.toggle('near',i===hold.target))
   }
   token.onpointerup=token.onpointercancel=token.onlostpointercapture=e=>{
     if(hold?.id!==e.pointerId)return
     const drop=hold
     hold=null
     token.style.removeProperty('transform')
     gaps.forEach(gap=>gap.classList.remove('near'))
     if(!drop.moved)return
     ignoreClick=true
     select(null)
     if(e.type!=='pointerup')return
     if(drop.target!=null)change(drop.target,2,token)
     else returnToken(token)
   }
   token.onclick=e=>{
     // A pointer release may also fire a click on the newly placed piece.
     if(ignoreClick&&e.detail)return
     if(tray.contains(token))select(selected===token?null:token)
     else returnToken(token)
   }
   token.onkeydown=e=>{
     if(e.key==='Delete'||e.key==='Backspace'){
       e.preventDefault()
       returnToken(token)
     }
   }
   tray.append(token)
   tokens.push(token)
 }

 function setMode(i,mode,token){
   const button=gaps[i]
   const seam=button.parentElement
   const placed=seam.querySelector('.apostrophe')
   if(placed){
     placed.setAttribute('aria-label',labels[2])
     tray.append(placed)
   }
   if(mode===2){
     seam.append(token)
     token.setAttribute('aria-label',button.title)
   }
   const between=gapText?gapText.between(letters[i],letters[i+1]):letters[i]+' and '+letters[i+1]
   if(mode!==2)button.dataset.previous=mode
   button.dataset.mode=mode
   button.title=labels[2]+' · '+between
   button.setAttribute('aria-pressed',String(mode===2))
   button.setAttribute('aria-label',button.title)
   button.parentElement.dataset.mode=mode
 }
 function change(i,mode,token=selected){
   if(Number(gaps[i].dataset.mode)===mode)return
   if(mode===2&&!token)return
   const focus=document.activeElement
   if(mode===2){
     const from=slotOf(token)
     if(from>=0)setMode(from,Number(gaps[from].dataset.previous))
   }
   setMode(i,mode,token)
   select(null)
   if(focus===gaps[i]&&token)token.focus({preventScroll:true})
   else if(tokens.includes(focus))focus.focus({preventScroll:true})
   updateTones()
   clearFeedback()
   reveal.open=false
   task.removeAttribute('data-checked')
   updateNav()
 }
 // A pull opens the seam behind the moving piece. Sliding towards an
 // existing space closes it first. Never change character order.
 function boundary(index,right){
   let ahead=right?index:index-1
   const behind=right?index-1:index
   if(gaps[ahead]&&gaps[ahead].dataset.mode!=='0')return {index:ahead,mode:0}
   if(gaps[behind]&&gaps[behind].dataset.mode!=='1')return {index:behind,mode:1}
   // Pushing the outer end of a joined group closes the space at its far end.
   while(gaps[ahead]?.dataset.mode==='0')ahead+=right?1:-1
   if(gaps[ahead]?.dataset.mode==='1')return {index:ahead,mode:0}
 }
 function start(e,i){
   if(!e.isPrimary||e.button!==0||drag)return
   suppressClick=false
   e.currentTarget.setPointerCapture(e.pointerId)
   drag={id:e.pointerId,i,x:e.clientX,piece:e.currentTarget.closest('.piece')}
 }
 function move(e){
   if(drag?.id!==e.pointerId)return
   const dx=e.clientX-drag.x
   if(!drag.seam){
     if(Math.abs(dx)<5)return
     suppressClick=true
     const target=boundary(drag.i,dx>0)
     if(!target)return
     drag.index=target.index
     drag.direction=Math.sign(dx)
     drag.mode=target.mode
     drag.seam=gaps[target.index].parentElement
     drag.seam.classList.add('moving')
   }
   const distance=dx*drag.direction
   drag.snap=distance>=12
   const fraction=Math.max(0,Math.min(1,distance/18))
   drag.seam.style.width='calc(var(--separation) * '+(drag.mode?fraction:1-fraction)+')'
   drag.piece.classList.toggle('snap',drag.snap)
 }
 function finish(e){
   if(drag?.id!==e.pointerId)return
   if(e.type==='pointerup')move(e)
   const d=drag
   drag=null
   if(!d.seam)return
   d.piece.classList.remove('snap')
   d.seam.classList.remove('moving')
   d.seam.style.removeProperty('width')
   if(e.type==='pointerup'&&d.snap)change(d.index,d.mode)
 }
 // A drag must not trigger the recording on pointer release.
 prompt.addEventListener('click',e=>{
   if(suppressClick&&e.detail&&e.target.closest('.piece')){
     e.stopPropagation()
     suppressClick=false
   }
 },true)
 prompt.replaceChildren()
 function clearFeedback(){
   for(const gap of gaps)gap.removeAttribute('aria-invalid')
   status.classList.remove('retry')
   status.textContent=''
 }
 function check(){
   clearFeedback()
   if(!reveal.open)return
   const fixes=[[],[],[]]
   gaps.forEach((button,i)=>{
     const want=expected[i]
     if(spelling[button.dataset.mode]===want)return
     button.setAttribute('aria-invalid','true')
     fixes[spelling.indexOf(want)].push(letters[i])
   })
   const hints=[]
   const actions=['Remove the break','Add a space','Add an apostrophe']
   const plural=['Remove the breaks','Add spaces','Add apostrophes']
   const list=new Intl.ListFormat('en')
   fixes.forEach((chars,i)=>{
     if(chars.length)hints.push(gapText?gapText.after(chars)+gapText.actions[i]+'。':(chars.length===1?actions[i]:plural[i])+' after '+list.format(chars)+'.')
   })
   status.classList.toggle('retry',hints.length>0)
   status.textContent=hints.length?hints.join('\n'):correct
 }
 prompt.style.setProperty('--count',letters.length)
 letters.forEach((letter,i)=>{
   const unit=document.createElement('span')
   unit.className='piece'
   const ruby=syllables[i]
   // The left edge retraces the right edge exactly one tile width to the left.
   // Overflow keeps the tab outside the layout width so the two edges coincide.
   ruby.insertAdjacentHTML('beforeend', `<svg class="piece-outline" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
     <path vector-effect="non-scaling-stroke" d="M12 0 H88 Q100 0 100 12 V36
       C100 45 84 31 84 50 C84 69 100 55 100 64
       V88 Q100 100 88 100 H12 Q0 100 0 88 V64
       C0 55 -16 69 -16 50 C-16 31 0 45 0 36
       V12 Q0 0 12 0 Z"/>
   </svg>`.replace(/>\s+</g,'><'))
   // Arrow keys move a focused character just like a horizontal drag.
   ruby.addEventListener('keydown',e=>{
     if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
     e.preventDefault()
     const move=boundary(i,e.key==='ArrowRight')
     if(move)change(move.index,move.mode)
   })
   ruby.onpointerdown=e=>start(e,i)
   ruby.onpointermove=move
   ruby.onpointerup=ruby.onpointercancel=ruby.onlostpointercapture=finish
   unit.append(ruby)
   prompt.append(unit)
   if(i===letters.length-1)return
   const seam=document.createElement('span')
   seam.className='seam'
   const b=document.createElement('button')
   b.type='button'
   b.className='joint slot'
   b.innerHTML='<span aria-hidden="true"></span>'
   b.onclick=()=>{if(selected)change(i,2)}
   b.onkeydown=e=>{
     if(e.key==="'"||e.key==='’')b.click()
   }
   seam.append(b)
   gaps.push(b)
   prompt.append(seam)
   setMode(i,initialMode(i))
 })
 // A two-character gloss follows the centre of its gap, even as the pieces move.
 const glosses=gapText?.glosses||{
   桌:'table',真:'very',懸:'tall',頂:'top',知影:'know',物件:'things',影印:'photocopy',꽈:'I',이에:'his',名:'name'
 }
 for(let i=0;i<letters.length;i++){
   const pair=glosses[letters[i]+letters[i+1]]
   if(!pair&&!glosses[letters[i]])continue
   const gloss=document.createElement('span')
   gloss.className='piece-gloss'
   gloss.textContent=pair||glosses[letters[i]]
   const anchor=pair?gaps[i]:syllables[i]
   anchor.parentElement.append(gloss)
   if(pair)i++
 }
 if(period)prompt.append('.')
 if(total){
   prompt.style.setProperty('--tokens',total)
   prompt.append(tray)
   for(let i=0;i<total;i++)makeToken()
 }
 select(null)
 updateTones()
 task.addEventListener('quiz-reset',()=>{
   gaps.forEach((_,i)=>setMode(i,initialMode(i)))
   updateTones()
   select(null)
   clearFeedback()
   reveal.open=false
   task.removeAttribute('data-checked')
 })
 reveal.addEventListener('toggle',()=>{
   select(null)
   summary.textContent=reveal.open?advanceLabel:checkLabel
   check()
   if(reveal.open)task.setAttribute('data-checked','')
   updateNav()
 })
}
// Match each printed reading, including the tone shown in connected speech.
document.addEventListener('DOMContentLoaded',()=>{
 const plain={
  人:'lang4',去:'khi3',睏:'khun3',에:'e3',名:'mia4',飲:'lim1',롷:'loh3',킈:'khi3',릐:'li3',
  愛:'ai3',桌:'toh3',真:'jin1',懸:'koail4',震:'jin2',東:'tong1',內:'lai5',心:'sim1',
  影:'yal2',知:'jai5',冊:'cheh3',講:'kong2',印:'in3',本:'pun2',食:'jiah3',件:'kial5',이:'i5',
  聽人講:'thial5 lang3 kong2',桌頂:'toh1 tieng2',知影:'jai5 yal2',影印:'yal1 in3',
  物件:'mih3 kial5',啥物:'sial1 mih1',閣愛:'koh1 ai2',一擺:'jit3 pai2',向前行:'hiong2 jien3 kial4',台灣話:'tai3 oan3 we5'
 }
 const sounds=new Map()
 // Every Hanri that plays a recording shows its reading, written from the same key as the recording.
 const hangul={
  lang:'랑',khi:'킈',khun:'쿤',mia:'먀',lim:'림',ai:'애',toh:'돟',jin:'진',koail:'괠',tong:'덩',lai:'래',sim:'심',
  yal:'얄',jai:'재',cheh:'쳏',kong:'겅',in:'인',pun:'분',jiah:'쟣',kial:'걀',thial:'턀',tieng:'뎽',mih:'밓',sial:'샬',
  koh:'곻',jit:'짇',pai:'배',hiong:'형',jien:'졘',tai:'대',oan:'완',we:'웨'
 }
 function withReading(char,key,singaporeKey){
   const ruby=document.createElement('span'),rt=document.createElement('span')
   ruby.className='lesson-ruby'
   rt.className='lesson-rt'
   ruby.append(char,rt)
   const mark=upperMarks[key.at(-1)]
   rt.append(hangul[key.slice(0,-1)])
   if(singaporeKey){
     // The tone that differs by region follows the site-wide choice (shared/web-sandhi-display.js).
     const varying=document.createElement('span')
     varying.className='tli-sandhi-varies'
     varying.dataset.sandhiKind='mark'
     varying.dataset.sandhiTaipei=mark
     varying.dataset.sandhiSingapore=upperMarks[singaporeKey.at(-1)]
     varying.textContent=preference?.get()==='singapore'?varying.dataset.sandhiSingapore:mark
     rt.append(varying)
   }else rt.append(mark)
   return ruby
 }
 const isHanri=char=>/[一-鿿]/u.test(char)
 function bindClip(el,id,label){
   el.dataset.id=id
   enableSound(el,label)
 }
 for(const link of main.querySelectorAll('a[href*="/songs/"]:not(.learn-next a)')){
   const title=document.createElement('span')
   link.before(title)
   title.append(...link.childNodes)
   link.title=(gapText?.song||'Open song ')+title.textContent
   link.setAttribute('aria-label',link.title)
   link.textContent='↗'
 }
 // The Listen button is the only audio control in a recorded example.
 const recordedExample='.example:has(.play)'
 for(const ruby of main.querySelectorAll('.lesson-ruby')){
   if(ruby.closest('.piece,button,#tones,'+recordedExample))continue
   const letter=ruby.firstChild.textContent
   const reading=ruby.querySelector('.lesson-rt')
   const mark=reading.querySelector('[data-sandhi-kind]')
   const key=tone=>stems[letter]+(marks[tone]||3)
   sounds.set(ruby,mark ? [key(mark.dataset.sandhiTaipei),key(mark.dataset.sandhiSingapore)]
                        : [key(reading.textContent.at(-1))])
 }
 // In Chinese prose 本 in 本調 and 名 in 名詞 are not Hokkien examples.
 // Only read Hanri in marked examples. Hangul always spells Hokkien here.
 const chinese=document.documentElement.lang.startsWith('zh')
 // Unmarked prose also plays the connected readings of 影印 and 啥物, and the
 // individual sandhi syllables 講 and 本 singled out by data-sound.
 const proseSingapore={yal1:'yal4',sial1:'sial4',kong1:'kong4',pun1:'pun4'}
 const pattern=new RegExp(Object.keys(plain).sort((a,b)=>b.length-a.length).join('|'),'gu')
 function annotate(node){
   const str=node.data,parts=[]
   let end=0
   for(const match of str.matchAll(pattern)){
     if(chinese && /^[一-鿿]/u.test(match[0]) &&
        !node.parentElement.closest('[lang="nan"],[data-sound]'))continue
     parts.push(str.slice(end,match.index))
     const word=match[0],keys=(node.parentElement.dataset.sound||plain[word]).split(' ')
     Array.from(word).forEach((char,i)=>{
       let span
       if(isHanri(char))span=withReading(char,keys[i],proseSingapore[keys[i]])
       else{
         span=document.createElement('span')
         span.textContent=char
       }
       sounds.set(span,[keys[i],proseSingapore[keys[i]]])
       parts.push(span)
     })
     end=match.index+word.length
   }
   if(end)node.replaceWith(...parts.concat(str.slice(end)).filter(Boolean))
 }
 const walker=document.createTreeWalker(main,NodeFilter.SHOW_TEXT)
 const nodes=[]
 while(walker.nextNode()){
   const node=walker.currentNode
   if(!node.parentElement.closest('.lesson-ruby,button,script,a,style,svg,'+recordedExample))nodes.push(node)
 }
 for(const node of nodes)annotate(node)
 // Combine joined syllables into one Web Audio buffer, keyed by pronunciation.
 const phraseIds=new Map([['thial5 lang3 kong2',32],['sim5 lai5',33]])
 function phraseTrack(keys){
   const signature=keys.join(' ')
   if(!phraseIds.has(signature)){
     const segments=keys.map((key,i)=>({
       file:tracks[syllableIds[key]],tone:key.at(-1),
       trimStart:i>0,trimEnd:i<keys.length-1,
       shortOverlapFinal:/[ptkh]\d$/.test(key)
     }))
     phraseIds.set(signature,tracks.push(segments)-1)
   }
   return phraseIds.get(signature)
 }
 for(const button of main.querySelectorAll('button[data-reading]')){
   button.dataset.id=phraseTrack(button.dataset.reading.split(' '))
 }
 function bindGroup(el,units){
   const readings=units.map(unit=>sounds.get(unit))
   const track=keys=>keys.length===1?syllableIds[keys[0]]:phraseTrack(keys)
   const label=units.length===1?undefined:units.map(unit=>(unit.previousSibling?.textContent==='’'?'’':'')+unit.firstChild.textContent).join('')
   for(const unit of units)sounds.delete(unit)
   bindClip(el,track(readings.map(([taipei])=>taipei)),label)
   if(readings.some(([,singapore])=>singapore)){
     el.dataset.singaporeId=track(readings.map(([taipei,singapore])=>singapore||taipei))
   }
 }
 // In prose and answers, keep spaces, punctuation and quiz gaps as boundaries.
 for(const first of main.querySelectorAll('span')){
   if(!sounds.has(first))continue
   const units=[first]
   let next=first.nextSibling
   while(next){
     if(next.nodeType===3&&next.data==='’')next=next.nextSibling
     if(!sounds.has(next))break
     units.push(next)
     next=next.nextSibling
   }
   if(units.length===1){
     bindGroup(first,units)
     continue
   }
   const wrapper=document.createElement('span')
   first.before(wrapper)
   const last=units.at(-1)
   while(wrapper.lastChild!==last)wrapper.append(wrapper.nextSibling)
   bindGroup(wrapper,units)
 }
 // Feedback refers to the citation readings in the question.
 for(const status of main.querySelectorAll('.verdict')){
   const prompt=status.closest('.exercise').querySelector('.prompt')
   if(!prompt)continue
   new MutationObserver(()=>{
     if(status.childNodes.length!==1||status.firstChild.nodeType!==3)return
     const node=status.firstChild
     const parts=node.data.split(/([一-鿿가-힣])/u)
     if(parts.length===1)return
     node.replaceWith(...parts.map(char=>{
       const source=[...prompt.querySelectorAll('.lesson-ruby')].find(r=>r.firstChild.textContent===char)
       if(!source)return char
       let span
       if(isHanri(char)){
         const id=Number(source.dataset.citationId)
         span=withReading(char,Object.keys(syllableIds).find(key=>syllableIds[key]===id))
       }else{
         span=document.createElement('span')
         span.textContent=char
       }
       bindClip(span,source.dataset.citationId,char)
       span.onclick=playCharacter
       return span
     }))
   }).observe(status,{childList:true})
 }
 const map=main.querySelector('.tone-map')
 const boxes=map?map.querySelectorAll('svg > g[transform] > g > rect'):[]
 const canvas=map?.querySelector('svg').viewBox.baseVal
 const readings={東:'tong1',黨:'tong2',獨:'tork1',洞:'tong5',同:'tong4',棟:'tong3',督:'tork3'}
 for(const box of boxes){
   const label=box.nextElementSibling.textContent.match(/[(](.)[)]/)[1]
   const key=readings[label]
   const hit=document.createElement('button')
   hit.type='button'
   const cx=box.parentElement.transform.baseVal[0].matrix.e
   const top=box.parentElement.parentElement.transform.baseVal[0].matrix.f
   const [width,height,radius]=[box.width,box.height,box.rx].map(size=>size.baseVal.value)
   hit.style.left=100*(cx-canvas.x)/canvas.width+'%'
   hit.style.top=100*(top+height/2-canvas.y)/canvas.height+'%'
   hit.style.width=100*width/canvas.width+'%'
   hit.style.height=100*height/canvas.height+'%'
   hit.style.borderRadius=100*radius/width+'% / '+100*radius/height+'%'
   bindClip(hit,syllableIds[key],label)
   map.append(hit)
 }
for(const button of lesson.querySelectorAll('[data-id]'))button.onclick=playCharacter
})
function playCharacter(){
 const id=preference.get()==='singapore'&&this.dataset.singaporeId||this.dataset.id
 return play(this,tracks[id])
}
// The diagram starts on the reader's tone pattern (the site-wide preference) and follows a change to it.
const patternButtons=[...lesson.querySelectorAll('[data-pattern]')]
const showPattern=name=>patternButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pattern===name)))
for(const button of patternButtons)button.onclick=()=>showPattern(button.dataset.pattern)
const preference=window.TliSandhiPreference
if(preference){
 showPattern(preference.get())
 preference.onChange(showPattern)
}
})()
