/* "Add to dictionary" for the Story and Song Editors: when a Hanri word is given a reading the
   dictionary lacks, offer to add it through the Dictionary Editor's compose window. The edit to the
   text is applied whatever the answer; nothing here changes readings or publishes the dictionary.
   The Hangul spells Hokkien, not Korean. */
((root) => {
  'use strict';
  const marks={'1':'ˆ','2':'ˋ','3':'','4':'ˊ','5':'ˉ'};
  const displayReading=value=>String(value||'').replace(/([가-힣ᄀ-ᇿꥠ-꥿ힰ-퟿])([1-5])/gu,(_,unit,tone)=>unit+marks[tone]);
  // A reading's comparison key: tone marks become digits, and a plain tone 3 may be written or left out.
  function readingKey(value) {
    const ime=root.TangliengimHangulIme,text=String(value||'');
    return (ime?ime.normalizeReadingToneKey(text):text.normalize('NFC')).replace(/[\s\-‐‑]/gu,'').replace(/3/g,'');
  }
  const activeLexical=(entry,hanri)=>entry&&entry.hanri===hanri&&entry.active!==false&&!entry.defunct&&
    (entry.entryType??entry.entry_type??'lexical')==='lexical';
  // True when an active word entry spells `hanri` with `reading`. Only Hanri words are checked: a
  // Hangul-only word counts as present. `form` picks which spellings count: 'citation' (the entry's
  // own reading), 'sandhi' (its listed Taipei-sandhi form, heard only before another word) or 'any'.
  // Every word lists its sandhi form, so a citation reading must not match one: 廟 뾰5 lists 뾰3,
  // which is not a citation reading of 廟.
  function dictionaryHasReading(entries,hanri,reading,kind='hanri',form='any') {
    if(kind!=='hanri'||!hanri||!reading)return true;
    const key=readingKey(reading);if(!key)return true;
    return (entries||[]).some(entry=>{
      if(!activeLexical(entry,hanri))return false;
      const values=entry.autoSandhi?(form==='citation'?[entry.citationReading]:form==='sandhi'?[entry.reading,...(entry.readingAliases||[])]:
        [entry.reading,entry.citationReading,...(entry.readingAliases||[])]):form==='sandhi'?[]:[entry.reading,...(entry.readingAliases||[])];
      return values.some(value=>value&&readingKey(value)===key);
    });
  }
  // The citation readings the dictionary already gives a headword, listed in the prompt.
  function dictionaryReadings(entries,hanri) {
    const seen=new Set(),result=[];
    for(const entry of entries||[]) {
      if(!activeLexical(entry,hanri)||entry.autoSandhi)continue;
      const key=readingKey(entry.reading);if(seen.has(key))continue;seen.add(key);result.push(entry.reading);
    }
    return result;
  }
  // Taipei sandhi read backwards (shared/tli-sandhi.json, sandhiToCitation), from the core's one copy
  // of the forward table. Open sandhi tone 3 comes from citation 4 or 5; as in the desktop IME it
  // defaults to 5, the tone on the 1→5→3→2→1 cycle (a tone that is itself some tone's sandhi).
  function sandhiToCitationTone(unit,tone,core) {
    const tables=core.TAIPEI_SANDHI,table=core.isCheckedFinalUnit(unit)?tables.checked:tables.open;
    const sources=Object.keys(table).filter(citation=>table[citation]===tone);
    return {tone:sources.find(citation=>Object.values(table).includes(citation))||sources[0]||null,ambiguous:sources.length>1};
  }
  // A dictionary reading from a reading heard in sandhi position. Only the word's last syllable
  // differs: inside a word, the dictionary already spells syllables as they sound. Tones are digits;
  // a plain tone 3 is left unmarked, as in the TSV.
  function citationReadingFromContext(reading,core) {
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

  /* The prompt, the compose window and the "saved locally but not published" line.
     - getEntries(): the page's current dictionary entries.
     - onDictionaryReloaded(): called once the rebuilt dictionary is ready; the page reloads it.
     - notice(text, error): the page's notice line.
     - context: 'story' or 'song', for the compose window's wording.
     - pendingHost: the element beside the page's publish button that shows the reminder. */
  function createWordPrompt({getEntries,onDictionaryReloaded=()=>{},notice=()=>{},context='story',pendingHost=null}) {
    const token=document.querySelector('meta[name="editor-token"]')?.content||'';
    const element=(tag,className,text)=>{const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;};
    const known=new Set(),declined=new Set(),queue=[];
    const wordKey=(hanri,reading)=>hanri+'\u0000'+readingKey(reading);
    let current=null,composing=null,savedEntries=0,reload=null;

    const ask=element('dialog','word-prompt-dialog');ask.setAttribute('aria-labelledby','wordPromptTitle');
    ask.dataset.closableMessage='dialog';
    const askForm=element('div');
    const title=element('h2');title.id='wordPromptTitle';
    const titleHanri=element('span','word-prompt-hanri'),titleReading=element('span','word-prompt-reading');
    title.append(titleHanri,' ',titleReading,' is not in the dictionary. Add it?');
    const others=element('p','word-prompt-detail'),heardLine=element('p','word-prompt-detail');
    const actions=element('div','word-prompt-actions'),later=element('button',null,'Not now'),add=element('button','primary','Add to dictionary');
    later.type=add.type='button';add.autofocus=true;actions.append(later,add);
    askForm.append(title,others,heardLine,actions);ask.append(askForm);

    const compose=element('dialog','word-prompt-dialog word-prompt-compose');compose.setAttribute('aria-labelledby','wordPromptComposeTitle');
    const composeHead=element('div','word-prompt-heading'),composeTitle=element('h2',null,'Add to dictionary'),close=element('button','editor-message-close');
    composeTitle.id='wordPromptComposeTitle';close.type='button';close.setAttribute('aria-label','Close');close.title='Close';composeHead.append(composeTitle,close);
    const frame=element('iframe');frame.title='New dictionary entry';compose.append(composeHead,frame);
    document.body.append(ask,compose);

    let pendingText=null;
    if(pendingHost) {
      pendingHost.classList.add('dictionary-pending');pendingHost.hidden=true;pendingText=element('span');
      const link=element('a',null,'Open the Dictionary Editor.');link.href='/editor/';link.target='_blank';link.rel='noopener';
      pendingHost.replaceChildren(pendingText,' ',link);
    }

    // Words are asked about one at a time; a row may report several.
    function showNext() {
      if(current||ask.open||compose.open)return;
      while(queue.length) {
        const word=queue.shift();
        if(known.has(word.key)||declined.has(word.key))continue;
        const entries=getEntries();
        if(dictionaryHasReading(entries,word.hanri,word.citation,'hanri','citation')||
          (word.heard&&dictionaryHasReading(entries,word.hanri,word.reading,'hanri','sandhi')))continue;
        current=word;
        titleHanri.textContent=word.hanri;titleReading.textContent=displayReading(word.citation);
        const listed=dictionaryReadings(entries,word.hanri);
        others.textContent=listed.length?'Has: '+listed.map(displayReading).join(', '):'';others.hidden=!listed.length;
        heardLine.textContent=word.changed?`Sandhi in ${context}: ${displayReading(word.reading)}`+(word.ambiguous?' (tone 3: citation 4 or 5)':''):'';
        heardLine.hidden=!word.changed;
        ask.showModal();return;
      }
    }
    // reading: as typed. citation: the reading to offer (defaults to the typed one). exact: the typed
    // tone is already the dictionary tone. ambiguous: a sandhi tone 3 was read back to citation 5.
    // heard: the reading is as heard before another word, so the word's listed sandhi form also counts.
    function askAbout({hanri,reading,citation=reading,exact=false,ambiguous=false,heard=false}) {
      if(!hanri||!reading)return;
      const key=wordKey(hanri,reading);
      if(known.has(key)||declined.has(key)||queue.some(word=>word.key===key)||current?.key===key)return;
      const changed=readingKey(citation)!==readingKey(reading);
      queue.push({key,hanri,reading,citation,changed,heard,exact:exact&&!changed,ambiguous:changed&&ambiguous});
      showNext();
    }
    // The buttons drive the queue directly: Chrome can drop a dialog's close event when the
    // dialog is reopened from that event's own handler.
    function answer(accepted) {
      const word=current;current=null;if(ask.open)ask.close();if(!word)return;
      if(!accepted){declined.add(word.key);setTimeout(showNext);return;}
      composing=word;
      const query=new URLSearchParams({embedded:'1',compose:'1',context,hanri:word.hanri,reading:word.citation});
      if(word.changed){query.set('heard',word.reading);if(word.ambiguous)query.set('ambiguous','1');}
      if(word.exact)query.set('exact','1');
      frame.src='/editor/?'+query.toString();compose.showModal();
    }
    later.addEventListener('click',()=>answer(false));
    add.addEventListener('click',()=>answer(true));
    ask.addEventListener('cancel',event=>{event.preventDefault();answer(false);});
    function closeCompose() {
      const form=frame.contentWindow?.tangliengimCompose;
      if(form&&!form.mayDiscard())return;
      finishCompose();
    }
    function finishCompose() {
      if(compose.open)compose.close();
      composing=null;setTimeout(showNext);
    }
    close.addEventListener('click',closeCompose);
    compose.addEventListener('cancel',event=>{event.preventDefault();closeCompose();});

    async function dictionaryRequest(action,payload={}) {
      const response=await fetch('/desktop-api/editor/'+action,{method:'POST',cache:'no-store',
        headers:{'Content-Type':'application/json','X-Tangliengim-Editor':token},body:JSON.stringify(payload),signal:AbortSignal.timeout(10000)});
      const result=await response.json();
      if(!response.ok||!result.ok)throw new Error(result.error||`HTTP ${response.status}`);
      return result;
    }
    window.addEventListener('message',event=>{
      if(event.origin!==location.origin||event.source!==frame.contentWindow||event.data?.type!=='dictionary-entry-saved')return;
      const {hanri,reading,entryIds,job}=event.data;
      // The entry exists from now on, even while the dictionary JSON is being rebuilt.
      known.add(wordKey(hanri,reading));
      if(composing?.hanri===hanri)known.add(composing.key);
      savedEntries+=entryIds?.length||0;
      finishCompose();
      notice(`Saved ${hanri} ${displayReading(reading)} to the dictionary. The IME menu updates once the dictionary is rebuilt.`);
      updatePending();
      if(job)watchJob(job);
    });
    async function watchJob(identity) {
      try {
        while(true) {
          await new Promise(resolve=>setTimeout(resolve,1200));
          const job=await dictionaryRequest('job',{id:identity});
          if(job.status==='done'){await dictionaryReloaded();return;}
          if(job.status==='failed'){notice(job.message,true);return;}
        }
      }catch(error){notice('The dictionary refresh could not be followed: '+error.message,true);}
    }
    // New typing and the IME menu use the rebuilt dictionary. Readings already in the text never change.
    function dictionaryReloaded() {
      reload??=(async()=>{
        try{await onDictionaryReloaded();updatePending();}
        catch(error){notice(error.message,true);}
        finally{reload=null;}
      })();
      return reload;
    }
    async function updatePending() {
      if(!pendingHost)return;
      try {
        const result=await dictionaryRequest('pending');
        pendingText.textContent=savedEntries?`${savedEntries} dictionary entr${savedEntries===1?'y is':'ies are'} saved locally but not published.`:
          'Dictionary entries are saved locally but not published.';
        pendingHost.hidden=!result.tsvPending;
      }catch{ /* The reminder is optional; the Dictionary Editor still shows the pending state. */ }
    }
    const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('tangliengim-dictionary-updates'):null;
    channel?.addEventListener('message',event=>{if(event.data?.type==='dictionary-updated')dictionaryReloaded();});
    return {ask:askAbout,updatePending};
  }

  const api={displayReading,readingKey,dictionaryHasReading,dictionaryReadings,sandhiToCitationTone,citationReadingFromContext,createWordPrompt};
  root.TangliengimDictionaryWordPrompt=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
