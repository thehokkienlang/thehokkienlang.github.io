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
 "/public/audio/ㄱ/ka3.wav",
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
 "/public/audio/ㅇ/yal4.wav"
]
const syllableIds={"tong1": 0, "tong2": 1, "tong3": 2, "tong4": 3, "tong5": 4, "kue2": 8, "lang4": 9, "mi5": 10, "png5": 11, "jui2": 12, "cheh3": 13, "goa2": 14, "li2": 15, "i5": 16, "kong2": 17, "lai4": 18, "lim1": 19, "jiah1": 20, "khi3": 21, "thial1": 22, "toa5": 23, "ang4": 24, "jin1": 34, "lang3": 35, "thial5": 36, "kong1": 37, "jiah3": 38, "khi2": 39, "khun3": 40, "li3": 41, "e4": 42, "e3": 43, "loh3": 44, "liau2": 45, "mia4": 46, "ai3": 47, "ai2": 48, "toh3": 49, "toh1": 50, "tieng2": 51, "jin5": 52, "jin3": 53, "koail4": 54, "jin2": 55, "sim1": 56, "sim5": 57, "lai5": 58, "jai1": 59, "jai5": 60, "yal2": 61, "yal1": 62, "in3": 63, "in2": 64, "thak3": 65, "mih1": 66, "mih3": 67, "kial5": 68, "sial1": 69, "jit3": 70, "pun2": 71, "pun1": 72, "koh1": 73, "pai2": 74, "tai3": 75, "oan3": 76, "we5": 77, "hiong2": 78, "jien3": 79, "kial4": 80, "tork1": 81, "tork3": 82, "pun4": 83, "kong4": 84, "sial4": 85, "yal4": 86}
const {lesson,main,enableSound,play,checkLabel,hideLabel,correct}=window.learnLesson
const gapText={
 'zh-Hant':{
  labels:['空白處','空格','撇號'], remove:'點一下或拖出即可移除', drag:'請拖到兩字之間，或用 ← → 選擇位置，再按 Enter。',
  choose:'用 ← → 選擇位置，再按 Enter。', place:'。按 Enter 放入符號。', actions:['移除符號','加上空格','加上撇號'],
  after:chars=>'請在「'+chars.join('」、「')+'」之後', between:(a,b)=>a+' 和 '+b+' 之間', clear:'移除', song:'開啟歌曲 '
 },
 'zh-Hans':{
  labels:['空白处','空格','撇号'], remove:'点一下或拖出即可移除', drag:'请拖到两字之间，或用 ← → 选择位置，再按 Enter。',
  choose:'用 ← → 选择位置，再按 Enter。', place:'。按 Enter 放入符号。', actions:['移除符号','加上空格','加上撇号'],
  after:chars=>'请在“'+chars.join('”、“')+'”之后', between:(a,b)=>a+' 和 '+b+' 之间', clear:'移除', song:'打开歌曲 '
 }
}[document.documentElement.lang]
const gapHelp=document.getElementById('gap-help')
if(gapHelp)gapHelp.hidden=false
window.learnLesson.gap=function(task,updateNav){
const symbols=['','␣','’'], labels=gapText?.labels||['empty','space','apostrophe'], spelling=['',' ','’']
 const prompt=task.querySelector('.prompt'), reveal=task.querySelector('details')
 const answer=task.querySelector('.reading').cloneNode(true)
 answer.querySelectorAll('.lesson-rt').forEach(el=>el.remove())
 const syllables=Array.from(prompt.querySelectorAll('.lesson-ruby'))
 const letters=syllables.map(ruby=>ruby.firstChild.textContent)
 const period=prompt.textContent.endsWith('.')
 const target=answer.textContent.replace(/\.$/,'')
 const gaps=[]
 // Read the separator after each syllable directly from the answer.
 const expected=Array.from(target.matchAll(/[^ ’]([ ’]?)/gu),match=>match[1])
 const status=task.querySelector('.verdict')
 const tray=document.createElement('div'),hint=document.createElement('div')
 tray.className='markers'
 hint.className='hint'
 hint.setAttribute('role','status')
 prompt.before(tray)
 reveal.after(hint)
 let position=-1,drag=null
 hint.setAttribute('role','status')
 function clearChoice(){
   gaps[position]?.classList.remove('over')
   position=-1
   hint.textContent=''
 }
 function place(gap,mode){
   clearFeedback()
   reveal.open=false
   task.removeAttribute('data-checked')
   updateNav()
   const i=gaps.indexOf(gap)
   gap.dataset.mode=mode
   gap.disabled=mode===0
   gap.textContent=symbols[mode]
   gap.title=mode?(gapText?.remove||'Click or drag out to remove'):''
   gap.setAttribute('aria-label',gapText?gapText.between(letters[i],letters[i+1])+'，'+(mode?gapText.clear:'')+labels[mode]:(mode?'Remove '+labels[mode]+' between ':'Empty gap between ')+letters[i]+' and '+letters[i+1])
   clearChoice()
 }
 function draggable(b){
   let suppressClick=false
   b.onpointerdown=e=>{
     suppressClick=false
     if(!e.isPrimary||e.button!==0||!Number(b.dataset.mode)||drag)return
     b.setPointerCapture(e.pointerId)
     drag={id:e.pointerId,source:b,x:e.clientX,y:e.clientY,mode:Number(b.dataset.mode)}
   }
   b.onpointermove=e=>{
     if(drag?.id!==e.pointerId||drag.source!==b)return
     if(!drag.icon){
       if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return
       drag.icon=document.createElement('span')
       drag.icon.className='floating-mark'
       drag.icon.dataset.mode=drag.mode
       drag.icon.textContent=symbols[drag.mode]
       drag.icon.setAttribute('aria-hidden','true')
       lesson.append(drag.icon)
       b.classList.add('moving')
       clearChoice()
     }
     drag.icon.style.left=e.clientX+'px'
     drag.icon.style.top=(e.clientY-(e.pointerType==='touch'?36:0))+'px'
     drag.over?.classList.remove('over')
     drag.over=hit(e)
     drag.over?.classList.add('over')
   }
   function hit(e){
     return gaps.find(g=>{
       const r=g.getBoundingClientRect()
       return e.clientX>=r.left-5&&e.clientX<=r.right+5&&e.clientY>=r.top-10&&e.clientY<=r.bottom+10
     })
   }
   b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{
     if(drag?.id!==e.pointerId||drag.source!==b)return
     const d=drag
     drag=null
     if(!d.icon)return
     suppressClick=true
     d.icon.remove()
     b.classList.remove('moving')
     d.over?.classList.remove('over')
     if(e.type!=='pointerup')return
     const dest=hit(e)
     if(dest===b)return
     if(gaps.includes(b))place(b,0)
     if(dest)place(dest,d.mode)
   }
   b.onclick=e=>{
     if(suppressClick&&e.detail){suppressClick=false;return}
     const mode=Number(b.dataset.mode)
     if(!tray.contains(b)){if(mode)place(b,0);return}
     if(position>=0)place(gaps[position],mode)
     else hint.textContent=gapText?.drag||'Drag to a gap or use ← → and Enter.'
   }
 }
 for(const mode of [1,2]){
   const b=document.createElement('button')
   b.type='button'
   b.className='marker'
   b.dataset.mode=mode
   b.innerHTML='<span aria-hidden="true">'+symbols[mode]+'</span>'+(gapText?labels[mode]:mode===1?'Space':'Apostrophe')
   draggable(b)
   b.onfocus=()=>{if(b.matches(':focus-visible'))hint.textContent=gapText?.choose||'Choose a gap with ← → and press Enter.'}
   b.onblur=clearChoice
   b.onkeydown=e=>{
     if(e.key==='Escape'){clearChoice();return}
     if(!['ArrowLeft','ArrowRight'].includes(e.key)||drag)return
     e.preventDefault()
     const step=e.key==='ArrowRight'?1:-1
     const next=position<0?(step===1?0:gaps.length-1):(position+step+gaps.length)%gaps.length
     clearChoice()
     position=next
     gaps[position].classList.add('over')
     hint.textContent=gaps[position].getAttribute('aria-label')+(gapText?.place||'. Press Enter to place the marker.')
   }
   tray.append(b)
 }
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
   const actions=['Remove the marker','Add a space','Add an apostrophe']
   const plural=['Remove markers','Add spaces','Add apostrophes']
   const list=new Intl.ListFormat('en')
   fixes.forEach((chars,i)=>{
     if(chars.length)hints.push(gapText?gapText.after(chars)+gapText.actions[i]+'。':(chars.length===1?actions[i]:plural[i])+' after '+list.format(chars)+'.')
   })
   status.classList.toggle('retry',hints.length>0)
   status.textContent=hints.length?hints.join('\n'):correct
 }
 letters.forEach((letter,i)=>{
   const unit=document.createElement('span')
   unit.append(syllables[i])
   prompt.append(unit)
   if(i===letters.length-1)return
   const b=document.createElement('button')
   b.type='button'
   b.className='gap'
   b.onkeydown=e=>{
     if(e.key==='Delete'||e.key==='Backspace'){
       e.preventDefault()
       const marker=tray.children[Number(b.dataset.mode)-1]
       place(b,0)
       marker.focus()
     }
   }
   b.disabled=true
   b.dataset.mode=0
   b.setAttribute('aria-label',gapText?gapText.between(letter,letters[i+1])+'，'+labels[0]:'Between '+letter+' and '+letters[i+1]+', empty')
   draggable(b)
   gaps.push(b)
   prompt.append(b)
 })
 if(period)prompt.append('.')
 task.addEventListener('quiz-reset',()=>{
   for(const gap of gaps)place(gap,0)
 })
 reveal.addEventListener('toggle',()=>{
   reveal.querySelector('summary').textContent=reveal.open?hideLabel:checkLabel
   check()
   if(reveal.open)task.setAttribute('data-checked','')
   updateNav()
 })
}
// Match each printed reading, including the tone shown in connected speech.
document.addEventListener('DOMContentLoaded',()=>{
 const stems={
  人:'lang',食:'jiah',飯:'png',聽:'thial',講:'kong',去:'khi',睏:'khun',名:'mia',飲:'lim',水:'jui',
  愛:'ai',桌:'toh',頂:'tieng',真:'jin',懸:'koail',震:'jin',東:'tong',粿:'kue',心:'sim',內:'lai',
  知:'jai',影:'yal',印:'in',冊:'cheh',讀:'thak',物:'mih',件:'kial',啥:'sial',一:'jit',本:'pun',
  黨:'tong',棟:'tong',同:'tong',洞:'tong',꽈:'goa',릐:'li',이:'i',에:'e','ᄅᆤ':'liau'
 }
 const marks={'ˆ':1,'ˋ':2,'ˊ':4,'ˉ':5,'ꞈ':1,'ˎ':2,'ˏ':4,'ˍ':5}
 const plain={
  人:'lang4',去:'khi3',睏:'khun3',에:'e3',名:'mia4',飲:'lim1',롷:'loh3',킈:'khi3',릐:'li3',
  愛:'ai3',桌:'toh3',真:'jin1',懸:'koail4',震:'jin2',東:'tong1',內:'lai5',心:'sim1',
  影:'yal2',知:'jai5',冊:'cheh3',講:'kong2',印:'in3',本:'pun2',食:'jiah3',件:'kial5',이:'i5',
  聽人講:'thial5 lang3 kong2',桌頂:'toh1 tieng2',知影:'jai5 yal2',影印:'yal1 in3',
  物件:'mih3 kial5',啥物:'sial1 mih1',閣愛:'koh1 ai2',一擺:'jit3 pai2',向前行:'hiong2 jien3 kial4',台灣話:'tai3 oan3 we5'
 }
 const sounds=new Map()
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
   if(ruby.closest('button,#tones,'+recordedExample))continue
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
       const span=document.createElement('span')
       span.textContent=char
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
       const span=document.createElement('span')
       span.textContent=char
       bindClip(span,source.dataset.id,char)
       span.onclick=playCharacter
       return span
     }))
   }).observe(status,{childList:true})
 }
 const map=main.querySelector('.tone-map')
 const boxes=map?map.querySelectorAll('svg > g[transform] > g > rect'):[]
 const readings={東:'tong1',黨:'tong2',獨:'tork1',洞:'tong5',同:'tong4',棟:'tong3',督:'tork3'}
 for(const box of boxes){
   const label=box.nextElementSibling.textContent.match(/[(](.)[)]/)[1]
   const key=readings[label]
   const hit=document.createElement('button')
   hit.type='button'
   const cx=box.parentElement.transform.baseVal[0].matrix.e
   const top=box.parentElement.parentElement.transform.baseVal[0].matrix.f
   hit.style.left=100*cx/1414+'%'
   hit.style.top=100*(top+113)/980+'%'
   hit.style.width=100*box.width.baseVal.value/1414+'%'
   hit.style.height=100*226/980+'%'
   hit.style.borderRadius='19% / 19%'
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
