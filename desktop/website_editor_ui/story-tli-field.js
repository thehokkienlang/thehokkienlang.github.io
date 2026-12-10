/* Story paragraphs use the Song Editor's IME, reading row and tone overlay.
   Existing ruby is a visual annotation, never reconstructed authoring text. */
((root) => {
  'use strict';
  const marks = {'1':'ˆ','2':'ˋ','3':'','4':'ˊ','5':'ˉ'};
  const displayReading = value => String(value||'').replace(/([가-힣ᄀ-ᇿꥠ-꥿ힰ-퟿])([1-5])/gu,(_,unit,tone)=>unit+marks[tone]);
  function applyToneToReading(value,caret,tone,core) {
    let index=0,chosen=null,previous=null;
    while(index<value.length) {
      const unit=core.readingUnitAt(value,index);
      if(!unit){const char=String.fromCodePoint(value.codePointAt(index));index+=char.length;continue;}
      if(unit.canCarryTone) {
        if(caret>=unit.start&&caret<=unit.end+1){chosen=unit;break;}
        if(unit.end<=caret)previous=unit;
      }
      index=unit.end;
      if(core.isToneMark(value[index]))index++;
    }
    chosen??=previous;
    if(!chosen)return {value,caret};
    const oldMark=core.isToneMark(value[chosen.end])?value[chosen.end]:'';
    const nextMark=marks[String(tone)]??'';
    const next=value.slice(0,chosen.end)+nextMark+value.slice(chosen.end+oldMark.length);
    return {value:next,caret:chosen.end+nextMark.length};
  }
  function sourcePresentation(source, core) {
    let text='', index=0; const annotations=[];
    while(index<source.length) {
      if(source[index]==='[') {
        const end=source.indexOf(']',index+1),inner=end<0?'':source.slice(index+1,end);
        const match=inner.match(/^([\p{Unified_Ideograph}\u3007]+)(.+)$/u);
        if(match) { const start=text.length;text+=match[1];annotations.push({start,end:text.length,base:match[1],reading:match[2],kind:'hanri'});index=end+1;continue; }
      }
      const unit=core.readingUnitAt(source,index);
      if(!unit){const char=String.fromCodePoint(source.codePointAt(index));text+=char;index+=char.length;continue;}
      const start=text.length;text+=unit.text;index=unit.end;
      if(unit.canCarryTone&&core.isToneMark(source[index])) {
        annotations.push({start,end:text.length,base:unit.text,reading:unit.text+source[index],kind:'hangul'});index++;
      }
    }
    return {text,annotations};
  }
  function serializeSource(text, annotations) {
    let source='',cursor=0;
    for(const span of [...annotations].sort((a,b)=>a.start-b.start||b.end-a.end)) {
      if(span.start<cursor||text.slice(span.start,span.end)!==span.base)continue;
      source+=text.slice(cursor,span.start)+(span.kind==='hanri'?'['+span.base+span.reading+']':span.reading);cursor=span.end;
    }
    return source+text.slice(cursor);
  }
  function readingPresentation(text,annotations) {
    let value='',cursor=0;const segments=[];
    for(const span of [...annotations].sort((a,b)=>a.start-b.start||b.end-a.end)) {
      if(span.start<cursor||text.slice(span.start,span.end)!==span.base)continue;
      value+=text.slice(cursor,span.start);const start=value.length;value+=displayReading(span.reading);
      segments.push({start,end:value.length,span});cursor=span.end;
    }
    return {value:value+text.slice(cursor),segments};
  }
  function changedReading(previous,after) {
    const before=previous.value;if(before===after)return null;
    let start=0,suffix=0;
    while(start<before.length&&start<after.length&&before[start]===after[start])start++;
    while(suffix<before.length-start&&suffix<after.length-start&&before.at(-1-suffix)===after.at(-1-suffix))suffix++;
    const oldEnd=before.length-suffix,newEnd=after.length-suffix;
    const segment=previous.segments.filter(item=>start>=item.start&&oldEnd<=item.end).at(-1);
    if(!segment)return null;
    return {span:segment.span,reading:before.slice(segment.start,start)+after.slice(start,newEnd)+before.slice(oldEnd,segment.end),
      caret:segment.start+(start-segment.start)+(newEnd-start)};
  }
  // A reading's comparison key: tone marks become digits, and a plain tone 3 may be written or left out.
  function readingKey(value) {
    const ime=root.TangliengimHangulIme,text=String(value||'');
    return (ime?ime.normalizeReadingToneKey(text):text.normalize('NFC')).replace(/[\s\-‐‑]/gu,'').replace(/3/g,'');
  }
  const activeLexical=(entry,hanri)=>entry&&entry.hanri===hanri&&entry.active!==false&&!entry.defunct&&
    (entry.entryType??entry.entry_type??'lexical')==='lexical';
  // True when an active word entry spells `hanri` with `reading`, as its citation reading or its
  // listed Taipei-sandhi form. Only Hanri words are checked: a Hangul-only word counts as present.
  function dictionaryHasReading(entries,hanri,reading,kind='hanri') {
    if(kind!=='hanri'||!hanri||!reading)return true;
    const key=readingKey(reading);if(!key)return true;
    return (entries||[]).some(entry=>activeLexical(entry,hanri)&&
      [entry.reading,entry.citationReading,...(entry.readingAliases||[])].some(value=>value&&readingKey(value)===key));
  }
  // Whether the word ending at `end` is in sandhi position, by the site renderer's rule
  // (applyExternalSandhi in shared/web-phonetic-output.js): a syllable, a Hanri word, a Latin word or a
  // joining hyphen follows directly. A space, other punctuation, an apostrophe or the end keeps citation.
  function inSandhiPosition(text,end) {
    const value=String(text||''),code=value.codePointAt(end);
    if(code===undefined)return false;
    const char=String.fromCodePoint(code);
    if(char==='-')return true;
    if(char==='—'||char==='…')return value[end+1]!==char;
    return /[\p{Unified_Ideograph}〇ᄀ-ᇿ㄰-㆏ꥠ-꥿가-힣ힰ-퟿A-Za-z0-9]/u.test(char);
  }
  // Taipei sandhi read backwards (shared/tli-sandhi.json, sandhiToCitation), from the core's one copy
  // of the forward table. Open sandhi tone 3 comes from citation 4 or 5; as in the desktop IME it
  // defaults to 5, the tone on the 1→5→3→2→1 cycle (a tone that is itself some tone's sandhi).
  function sandhiToCitationTone(unit,tone,core) {
    const tables=core.TAIPEI_SANDHI,table=core.isCheckedFinalUnit(unit)?tables.checked:tables.open;
    const sources=Object.keys(table).filter(citation=>table[citation]===tone);
    return {tone:sources.find(citation=>Object.values(table).includes(citation))||sources[0]||null,ambiguous:sources.length>1};
  }
  // A dictionary reading from a story reading heard in sandhi position. Only the word's last syllable
  // differs: inside a word, the dictionary already spells syllables as they sound. Tones are digits;
  // a plain tone 3 is left unmarked, as in the TSV.
  function citationReadingFromStory(reading,core) {
    const ime=root.TangliengimHangulIme,text=String(reading||'');
    const source=ime?ime.normalizeReadingToneKey(text):text;
    let final=null;
    for(let index=0;index<source.length;) {
      const unit=core.readingUnitAt(source,index);
      if(!unit){index+=String.fromCodePoint(source.codePointAt(index)).length;continue;}
      if(unit.canCarryTone)final=unit;
      index=unit.end+(/[1-5]/.test(source[unit.end]||'')?1:0);
    }
    if(!final)return {reading:source,changed:false,ambiguous:false};
    const digit=/[1-5]/.test(source[final.end]||'')?source[final.end]:'';
    const citation=sandhiToCitationTone(final.text,digit||'3',core);
    if(!citation.tone)return {reading:source,changed:false,ambiguous:false};
    return {reading:source.slice(0,final.end)+(citation.tone==='3'?'':citation.tone)+source.slice(final.end+digit.length),
      changed:true,ambiguous:citation.ambiguous};
  }
  // The citation readings the dictionary already gives a headword, for the "not in the dictionary" prompt.
  function dictionaryReadings(entries,hanri) {
    const seen=new Set(),result=[];
    for(const entry of entries||[]) {
      if(!activeLexical(entry,hanri)||entry.autoSandhi)continue;
      const key=readingKey(entry.reading);if(seen.has(key))continue;seen.add(key);result.push(entry.reading);
    }
    return result;
  }
  function create({parent,entries,index,source='',model=null,edits=null,onUpdate=()=>{},onWordApplied=()=>{},label='Paragraph text',multiline=true}) {
    const core=root.TangliengimImeCore, phonetics=root.TangliengimPhoneticOutput;
    const element=(tag,className,text)=>{const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;};
    const wrap=element('div','story-tli-field');parent.append(wrap);
    const header=element('div','story-field-head'),caption=element('strong',null,label),fieldHint=element('span',null,'Reading above · text below');
    header.append(caption,fieldHint);wrap.append(header);
    const readingGroup=element('div','story-pronunciation-editor');
    const readingLabel=element('label','story-reading-label'),rowLabel=element('span','story-row-label','Reading');
    const ruby=element(multiline?'textarea':'input','story-reading-input');ruby.setAttribute('aria-label',label+' readings');ruby.autocomplete='off';ruby.spellcheck=false;
    ruby.placeholder='Edit the reading directly above each word';
    readingLabel.append(rowLabel,ruby);readingGroup.append(readingLabel);wrap.append(readingGroup);
    const mainLabel=element('label','story-main-label'),textWrap=element('span','story-text-wrap');
    mainLabel.append(element('span','visually-hidden',label));
    const input=element(multiline?'textarea':'input','story-text-input');input.setAttribute('aria-label',label);input.autocomplete='off';input.spellcheck=false;
    input.placeholder=multiline?'Type the story here with the TLI keyboard…':'Type the TLI title…';
    const overlay=element('span','story-tone-overlay');overlay.setAttribute('aria-hidden','true');
    const menu=element('span','hanri-candidate-menu');menu.hidden=true;menu.setAttribute('role','listbox');
    textWrap.append(input,overlay,menu);mainLabel.append(textWrap);wrap.append(mainLabel);
    const tools=element('div','story-field-tools'),selectionHint=element('span','story-selection-hint','Select or double-click a word to edit its pronunciation.');
    const detailsButton=element('button','story-word-button','Edit selected word');detailsButton.type='button';detailsButton.disabled=true;
    const toneKey=element('span','story-tone-key','Tones: 1 ˆ · 2 ˋ · 3 plain · 4 ˊ · 5 ˉ');
    tools.append(selectionHint,detailsButton,toneKey);wrap.append(tools);
    const detail=element('div','story-word-details');detail.hidden=true;wrap.append(detail);
    const feedback=element('p','field-help');feedback.setAttribute('role','status');wrap.append(feedback);
    const initial=edits||model||sourcePresentation(source,core);
    const metadata={links:{...(edits?.links||{})},hints:{...(edits?.hints||{})}};
    let loading=true,revision=0,readingView={value:'',segments:[]},selected=null,disposed=false;
    input.value=initial.text;
    const popup=core.createCandidatePopupPositioner({control:input,container:menu,boundary:textWrap});
    let controller;
    const notify=()=>{if(loading||disposed)return;revision++;feedback.textContent='';refresh();onUpdate();};
    controller=core.createTextImeController({control:input,candidateContainer:menu,entries,dictionaryIndex:index,
      onUpdate:notify,onCandidatesChanged:()=>popup.schedule(),enterBehavior:'none',toneInputStyle:'hidden',typoLayout:null});
    const readingIme=core.createTextImeController({control:ruby,candidateContainer:null,entries:[],dictionaryIndex:null,
      enterBehavior:'none',toneInputStyle:'symbols',typoLayout:null,onUpdate:applyReading});
    controller.composer.setText(initial.text,initial.text.length);controller.rememberedTextSnapshot=initial.text;
    function remember(span) {
      const entry={hanri:span.base,reading:span.reading,readingBase:span.reading,kind:'lexical',generatedCandidate:true,
        autoSandhi:true,storyRubyId:span.id||null};
      if(span.kind==='hangul')controller.rememberHangulReading(span.start,span.end,span.reading,entry,input.value,true);
      else controller.rememberHanriReading(span.start,entry,input.value);
    }
    (initial.annotations||[]).forEach(remember);
    const toneRenderer=phonetics.createRenderer({imeCore:core,
      findHanriEntry:(text,position)=>{
        if(controller.findRememberedHangulEntryAt(text,position))return null;
        const found=controller.findRememberedHanriEntry(text,position)||index?.findHanriEntry(text,position,Math.min(controller.nextRememberedHanriStart(text,position),controller.nextRememberedHangulStart(text,position)));
        return found?{...found,autoSandhi:true}:null;
      },
      findHangulOverride:reading=>index?.findHangulOverride(reading),
      findHangulOverrideAt:(text,position)=>{
        const remembered=controller.findRememberedHangulEntryAt(text,position);
        return remembered?{...remembered,preserveTones:true}:index?.findHangulOverrideAt(text,position,controller.nextRememberedHangulStart(text,position));
      },
      findRememberedHangulEntryAt:(text,position)=>controller.findRememberedHangulEntryAt(text,position)});
    function annotations() {
      const text=input.value;
      const result=[...controller.getRememberedHanriReadings(text).map(span=>({...span,base:span.hanri,kind:'hanri',
        id:controller.findRememberedHanriEntry(text,span.start)?.storyRubyId||undefined})),
      ...controller.getRememberedHangulReadings(text).map(span=>({...span,base:span.hangul,kind:'hangul',
        id:controller.findRememberedHangulEntryAt(text,span.start)?.entry?.storyRubyId||undefined}))];
      return result.sort((a,b)=>a.start-b.start||b.end-a.end).filter((span,i,all)=>!i||span.start>=all[i-1].end);
    }
    function syncOverlay() {
      overlay.style.width=input.clientWidth+'px';overlay.style.height=input.clientHeight+'px';
      for(const anchor of overlay.children)anchor.style.transform=`translate(${-input.scrollLeft}px,${-input.scrollTop}px)`;
    }
    // Placing tone marks measures the page layout, so a long story draws them only in the fields near
    // the screen; the others are drawn when they scroll into view.
    let nearScreen=typeof IntersectionObserver!=='function',overlayStale=true,overlayFrame=0;
    function drawOverlay() {
      overlayFrame=0;
      if(disposed||!nearScreen||!overlayStale)return;
      overlayStale=false;
      const text=input.value;
      // In an imported paragraph, only existing and explicitly typed tones are drawn. A dictionary
      // default is not allowed to replace an author's manually chosen reading.
      const typed=model?annotations().filter(item=>item.kind==='hangul'):null;
      const toneSpans=model?controller.getHangulToneReadingsForDisplay(text).filter(span=>
        typed.some(item=>item.start<=span.start&&span.end<=item.end)):
        toneRenderer.resolvedHangulToneSpans(text);
      overlay.replaceChildren(core.renderToneOverlayMarks(text,toneSpans,input));syncOverlay();
    }
    function scheduleOverlay({now=false}={}) {
      overlayStale=true;
      if(!nearScreen)return;
      if(now){cancelAnimationFrame(overlayFrame);drawOverlay();}
      else if(!overlayFrame)overlayFrame=requestAnimationFrame(drawOverlay);
    }
    function refresh({caret=null}={}) {
      const text=input.value;
      scheduleOverlay({now:true});
      readingView=readingPresentation(text,annotations());ruby.value=readingView.value;
      if(caret!==null&&document.activeElement===ruby)ruby.setSelectionRange(caret,caret);
      readingIme.syncComposerFromControl();
    }
    function applyReading() {
      if(loading)return;
      const change=changedReading(readingView,ruby.value);
      if(!change||!change.reading){refresh();feedback.textContent='Edit a word’s reading above its text, or use Word details.';return;}
      remember({...change.span,reading:change.reading});revision++;refresh({caret:change.caret});onUpdate();
    }
    input.addEventListener('scroll',syncOverlay);
    // A new width moves the marks but not the readings, so only the overlay is redrawn.
    const observer=new ResizeObserver(()=>{if(!disposed)scheduleOverlay();});observer.observe(input);
    const visibility=nearScreen?null:new IntersectionObserver(items=>{
      nearScreen=items.at(-1).isIntersecting;
      if(nearScreen&&overlayStale)drawOverlay();
    },{rootMargin:'800px 0px'});
    visibility?.observe(wrap);
    function detailField(name,value,{readonly=false,parent=detail}={}) {
      const label=element('label',null,name),control=element('input');control.value=value;control.readOnly=readonly;label.append(control);parent.append(label);return control;
    }
    let detailIme=null;
    function selectionAtCursor() {
      const start=input.selectionStart,end=input.selectionEnd;
      return annotations().find(span=>span.start<=start&&start<span.end&&(start===end||end<=span.end))||
        (end>start?{start,end,base:input.value.slice(start,end),reading:'',kind:/[\p{Unified_Ideograph}\u3007]/u.test(input.value.slice(start,end))?'hanri':'hangul'}:null);
    }
    function syncSelectedWord() {
      selected=selectionAtCursor();detailsButton.disabled=!selected;
      detailsButton.textContent=selected?`Edit “${selected.base}”`:'Edit selected word';
    }
    function openDetails(){
      const currentSelection=selected||selectionAtCursor();
      detailIme?.destroy?.();detail.replaceChildren();detail.hidden=false;
      selected=currentSelection;
      if(!selected){detail.hidden=true;syncSelectedWord();return;}
      const selectedRevision=revision;
      const detailHead=element('div','story-word-heading');detailHead.append(element('span',null,'Editing word'),element('strong',null,selected.base));detail.append(detailHead);
      const readingBox=element('div','story-word-reading');detail.append(readingBox);
      const reading=detailField('Word reading',displayReading(selected.reading),{parent:readingBox});reading.setAttribute('aria-label','Word reading');
      // Checked: the typed tone is the dictionary tone, even where the story puts the word in sandhi position.
      const dictionaryToneLabel=element('label','story-dictionary-tone'),dictionaryTone=element('input');dictionaryTone.type='checkbox';
      dictionaryToneLabel.append(dictionaryTone,document.createTextNode('Dictionary tone'));readingBox.append(dictionaryToneLabel);
      detailIme=core.createTextImeController({control:reading,candidateContainer:null,entries:[],dictionaryIndex:null,enterBehavior:'none',toneInputStyle:'symbols',typoLayout:null});
      const toneStrip=element('div','story-tone-strip');toneStrip.append(element('span',null,'Set tone'));
      for(const tone of ['1','2','3','4','5']) {
        const toneButton=element('button',null,tone==='3'?'3 · plain':`${tone} · ${marks[tone]}`);toneButton.type='button';
        toneButton.addEventListener('click',()=>{const changed=applyToneToReading(reading.value,reading.selectionStart??reading.value.length,tone,core);reading.value=changed.value;reading.setSelectionRange(changed.caret,changed.caret);reading.focus();});toneStrip.append(toneButton);
      }
      detail.append(toneStrip);
      const original=model?.annotations.find(span=>span.id===selected.id);
      const linkId=original?.linkId,link=linkId?(metadata.links[linkId]||model.links[linkId]):null;
      let hint=null,href=null,gloss=null;
      if(original&&(original.hint||link)) {
        const advanced=element('details','story-word-advanced'),advancedSummary=element('summary',null,'Link and reading hint');advanced.append(advancedSummary);
        hint=detailField('Reading hint',metadata.hints[selected.id]??original.hint,{parent:advanced});
        if(link){href=detailField('Link address',link.href,{parent:advanced});gloss=detailField('Gloss hint',link.title,{parent:advanced});}
        detail.append(advanced);
      }
      const apply=element('button',null,'Apply word details');apply.type='button';detail.append(apply);
      apply.addEventListener('click',()=>{
        if(revision!==selectedRevision){feedback.textContent='The paragraph changed. Select the word again before applying its details.';detail.hidden=true;return;}
        if(!reading.value){feedback.textContent='Enter a reading for the selected word.';return;}
        // If a tone-only Hangul ruby is unchanged, keep its original spelling of the mark.
        const nextReading=displayReading(selected.reading)===reading.value?selected.reading:reading.value;
        remember({...selected,reading:nextReading});
        if(hint&&hint.value!==original.hint)metadata.hints[selected.id]=hint.value;
        if(link)metadata.links[linkId]={href:href.value,title:gloss.value};
        detail.hidden=true;notify();
        onWordApplied({base:selected.base,reading:nextReading,kind:selected.kind,sandhiPosition:inSandhiPosition(input.value,selected.end),dictionaryTone:dictionaryTone.checked});
      });
      const close=element('button',null,'Close word details');close.type='button';close.onclick=()=>detail.hidden=true;detail.append(close);reading.focus();
    }
    detailsButton.addEventListener('mousedown',event=>event.preventDefault());
    detailsButton.addEventListener('click',openDetails);
    for(const eventName of ['mouseup','keyup','select'])input.addEventListener(eventName,syncSelectedWord);
    input.addEventListener('dblclick',()=>{syncSelectedWord();if(selected)openDetails();});
    loading=false;refresh();
    return {control:input,readingControl:ruby,controller,
      source:()=>serializeSource(input.value,annotations()),
      visual:()=>({text:input.value,annotations:annotations().map(({id,start,end,base,reading,kind})=>({id,start,end,base,reading,kind})),...metadata}),
      // New typing and the IME menu use the new dictionary. Remembered readings are kept as they are.
      setDictionary(nextEntries,nextIndex){if(disposed)return;entries=nextEntries;index=nextIndex;controller.setEntries(nextEntries,nextIndex);refresh();},
      destroy(){disposed=true;observer.disconnect();visibility?.disconnect();cancelAnimationFrame(overlayFrame);root.removeEventListener('resize',popup.schedule);
        input.removeEventListener('scroll',popup.schedule);input.removeEventListener('click',popup.schedule);
        controller.destroy?.();readingIme.destroy?.();detailIme?.destroy?.();wrap.remove();}};
  }
  const api={create,sourcePresentation,serializeSource,readingPresentation,changedReading,displayReading,applyToneToReading,
    readingKey,dictionaryHasReading,dictionaryReadings,inSandhiPosition,citationReadingFromStory};
  root.StoryTliField=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
