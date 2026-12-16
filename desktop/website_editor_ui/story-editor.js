(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const token = document.querySelector('meta[name="editor-token"]').content;
  const state = {snapshot:null, draft:null, slug:'', fingerprints:{}, dirty:false, language:'en',
    entries:[], index:null, titleField:null, blockFields:new Map(), editorModels:new Map(),
    paragraphClipboard:null, sectionClipboard:null, searchController:null, searchOpen:false, visibleStories:[], activeStory:-1, dictionaryGeneration:null, previews:null, busy:false, generation:0, titleGeneration:0};
  const languages = [['en','English'],['zh-Hant','繁體中文']];
  const clone = value => JSON.parse(JSON.stringify(value));
  function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
  }
  function button(text, action) { const result=node('button',text); result.type='button'; result.addEventListener('click',action); return result; }
  function field(parent, label, value, update, {type='text', multiline=false}={}) {
    const wrapper=node('label',label), input=node(multiline?'textarea':'input');
    if (!multiline) input.type=type;
    input.value=value ?? ''; input.addEventListener('input',()=>{update(input.value); markDirty();});
    wrapper.append(input); parent.append(wrapper); return input;
  }
  function richField(parent,label,html,update) {
    const group=node('div',undefined,'story-rich-field'),caption=node('span',label),toolbar=node('div',undefined,'story-field-tools');
    const input=node('div',undefined,'story-rich-input');input.contentEditable='true';input.setAttribute('role','textbox');
    input.setAttribute('aria-label',label);input.setAttribute('aria-multiline','true');
    const template=document.createElement('template');template.innerHTML=html||'';
    template.content.querySelectorAll('script,style,iframe,object,embed').forEach(element=>element.remove());
    template.content.querySelectorAll('*').forEach(element=>{for(const attribute of [...element.attributes])if(/^on/i.test(attribute.name)||/^(?:javascript|data):/i.test(attribute.value))element.removeAttribute(attribute.name);});
    input.append(template.content);const changed=()=>{update(input.innerHTML);markDirty();};input.addEventListener('input',changed);
    for(const [name,command] of [['Bold','bold'],['Italic','italic'],['Remove formatting','removeFormat']]) {
      const tool=button(name,()=>{document.execCommand(command);changed();});tool.addEventListener('mousedown',event=>{
        if(!input.contains(window.getSelection().anchorNode))input.focus();event.preventDefault();
      });toolbar.append(tool);
    }
    let range=null;
    const linkPanel=node('div',undefined,'story-link-panel');linkPanel.hidden=true;
    const address=node('input');address.type='url';address.placeholder='https://…';address.setAttribute('aria-label',label+' link address');
    toolbar.append(button('Link',()=>{const selection=window.getSelection();range=selection.rangeCount&&input.contains(selection.anchorNode)?selection.getRangeAt(0).cloneRange():null;linkPanel.hidden=false;address.focus();}));
    linkPanel.append(address,button('Apply link',()=>{
      if(!range||!/^https?:\/\//i.test(address.value)){notice('Select text in this field and enter a web address.',true);return;}
      const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);document.execCommand('createLink',false,address.value);changed();linkPanel.hidden=true;
    }));
    group.append(caption,toolbar,input,linkPanel);parent.append(group);return input;
  }
  async function request(action,payload={}) {
    const response=await fetch('/desktop-api/website-editor/'+action,{method:'POST',cache:'no-store',
      headers:{'Content-Type':'application/json','X-Tangliengim-Editor':token},body:JSON.stringify(payload),signal:AbortSignal.timeout(60000)});
    const result=await response.json();
    if (!response.ok || !result.ok) throw Object.assign(new Error(result.error || `HTTP ${response.status}`),result);
    return result;
  }
  function notice(text,error=false) { $('notice').textContent=text; $('notice').hidden=!text; $('notice').classList.toggle('error',error); }
  let pagePreviewTimer;
  function schedulePagePreview(delay=550) { clearTimeout(pagePreviewTimer);if(!state.draft||state.busy)return;pagePreviewTimer=setTimeout(()=>renderPage({quiet:true}),delay); }
  function markDirty() { state.dirty=true; ++state.generation; $('saveState').textContent='Unsaved'; $('previewState').textContent='Updating…'; schedulePagePreview(); }
  function previewDocument(body,title='') {
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><base href="/">'+
      '<link rel="stylesheet" href="/preview-assets/site.css"><link rel="stylesheet" href="/shared/web-title-reading.css">'+
      '<style>body{margin:0;padding:20px}.content-shell{padding:0;max-width:100%}</style></head><body class="content-stories">'+
      '<main class="content-shell content-stories">'+(title?'<h1 class="title-reading">'+title+'</h1>':'')+'<article class="imported-content">'+body+'</article></main>'+
      // The site's own script draws readings as the published page does, removing the "-" sandhi join marks.
      '<script src="/shared/web-ime-core.js"><\/script><script src="/preview-assets/site.js"><\/script></body></html>';
  }
  function syncSettings() {
    const source=state.draft.source;
    state.draft.slug=$('slug').value;
    source.title=state.titleField.source();
    source.order=Number($('order').value);
    source.recording=$('recording').value;
    source.cover=$('coverSrc').value?{...(source.cover||{}),src:$('coverSrc').value}:null;
    if (!$('homeEnabled').checked) source.home=null;
  }
  function localizedFields() {
    const source=state.draft.source, parent=$('localizedSettings'); parent.replaceChildren();
    for (const [language,label] of languages) {
      field(parent,`${label} subtitle`,source.subtitles?.[language],value=>{source.subtitles??={};source.subtitles[language]=value;if(language==='zh-Hant')delete source.subtitles['zh-Hans'];});
      field(parent,`${label} description`,source.description?.[language],value=>{source.description??={};source.description[language]=value;if(language==='zh-Hant')delete source.description['zh-Hans'];},{multiline:true});
    }
    // Cover alt text is stored per language like the subtitles. An older single string fills every language until one is edited.
    const alt=source.cover?.alt;
    for (const [language,label] of languages) field(parent,`${label} cover alt text`,typeof alt==='string'?alt:alt?.[language],value=>{
      source.cover??={src:$('coverSrc').value};
      if (!source.cover.alt||typeof source.cover.alt!=='object') { const old=typeof source.cover.alt==='string'?source.cover.alt:''; source.cover.alt=Object.fromEntries(languages.map(([code])=>[code,old])); }
      source.cover.alt[language]=value;if(language==='zh-Hant')delete source.cover.alt['zh-Hans'];
    });
    const home=$('homeSettings'); home.replaceChildren(); home.hidden=!$('homeEnabled').checked;
    if (!home.hidden) {
      source.home??={kind:{},title:{},note:{}};
      for (const [language,label] of languages) for (const [key,name] of [['kind','Card kind'],['title','Card title'],['note','Card note']]) {
        field(home,`${label} ${name}`,source.home[key]?.[language],value=>{source.home[key]??={};source.home[key][language]=value;if(language==='zh-Hant')delete source.home[key]['zh-Hans'];});
      }
    }
  }
  let titleTimer;
  function scheduleTitle() {
    clearTimeout(titleTimer); const generation=++state.titleGeneration;
    titleTimer=setTimeout(async()=>{
      try {
        const result=await request('render-story',{title:state.titleField.source()});
        if(generation===state.titleGeneration)$('titlePreview').srcdoc=previewDocument('',result.titleHtml);
      } catch(error) { if(generation===state.titleGeneration)$('titlePreview').srcdoc=previewDocument('<p>'+escapeHtml(error.message)+'</p>'); }
    },300);
  }
  function escapeHtml(value) { const element=node('div',value);return element.innerHTML; }
  // Search ignores tone marks, digits, spaces and hyphens, as in the Song Editor.
  const searchKey=value=>String(value||'').normalize('NFKD').toLocaleLowerCase().replace(/[̀-ͯˆˋˊˉˇꞈˎˏˍ`’'\s\-1-5\[\]()]/gu,'');
  // The search box types Hangul, so "egg" arrives as ㄷㅎㅎ. These are the letter keys behind each jamo, so an
  // English title is found without switching the keyboard.
  const jamoKeys=new Map();
  for(const [start,keys] of [[0x1100,'r R s e E f a q Q t T d w W c z x v g'],[0x1161,'k o i O j p u P h hk ho hl y n nj np nl b m ml l'],
    [0x11a8,'r R rt s sw sg e f fr fa fq ft fx fv fg a q qt t T d w c z x v g'],[0x114c,'d'],[0x1177,'kn'],[0x11a4,'in']])
    keys.split(' ').forEach((key,offset)=>jamoKeys.set(String.fromCodePoint(start+offset),key.toLowerCase()));
  const typedLetters=value=>searchKey([...String(value).normalize('NFKD')].map(char=>jamoKeys.get(char)||char).join(''));
  function renderStoryList() {
    const parent=$('storyList'),stories=state.snapshot?.stories||[],query=searchKey($('storyFilter').value),letters=typedLetters($('storyFilter').value);
    state.activeStory=-1;
    state.visibleStories=stories.filter(story=>{
      const text=searchKey([story.slug,story.searchText,...Object.values(story.titles)].join(' '));
      return text.includes(query)||text.includes(letters);
    });
    if(!state.visibleStories.length)parent.replaceChildren(node('div',stories.length?'No matching stories.':'Stories created here will appear in this list.','story-list-empty'));
    else parent.replaceChildren(...state.visibleStories.map((story,index)=>{
      const titles=[...new Set(Object.values(story.titles))].join(' · '),item=button('',()=>chooseStory(index));
      item.classList.toggle('current-story',story.slug===state.slug);item.setAttribute('role','option');item.setAttribute('aria-selected','false');
      // Tone marks on bare Hangul are drawn above it, as on the site (web-title-reading.css).
      const title=node('span',undefined,'title-reading');title.append(window.TangliengimImeCore.renderToneMarkedReading(story.titleText||titles||story.slug));
      item.append(title,node('small',titles),node('small',`/stories/${story.slug}/ · ${story.languages.join(' · ')}${story.hasSource?'':' · Import source first'}`));
      item.addEventListener('mousedown',event=>event.preventDefault());item.addEventListener('mousemove',()=>highlightStory(index));
      return item;
    }));
    showStoryList();
  }
  // The list waits while the TLI candidate menu is open in the same place.
  function showStoryList() {
    const open=state.searchOpen&&$('storyFilterCandidates').hidden;
    $('storyList').hidden=!open;$('storyFilter').setAttribute('aria-expanded',String(open));
  }
  function setSearchOpen(open) { state.searchOpen=open;if(open)renderStoryList();else showStoryList(); }
  function highlightStory(index) {
    const count=state.visibleStories.length;if(!count)return;
    state.activeStory=(index+count)%count;
    [...$('storyList').querySelectorAll('button')].forEach((item,position)=>{
      const active=position===state.activeStory;item.classList.toggle('active',active);item.setAttribute('aria-selected',String(active));
      if(active)item.scrollIntoView({block:'nearest'});
    });
  }
  function chooseStory(index) { const story=state.visibleStories[index];setSearchOpen(false);if(story)openStory(story.slug); }
  function searchKeydown(event) {
    if(!$('storyFilterCandidates').hidden||$('storyList').hidden||event.defaultPrevented||event.isComposing)return;
    const previous=()=>highlightStory(state.activeStory<0?state.visibleStories.length-1:state.activeStory-1);
    if(event.key==='ArrowDown'||event.key==='Tab'&&!event.shiftKey)highlightStory(state.activeStory+1);
    else if(event.key==='ArrowUp'||event.key==='Tab')previous();
    else if(event.key==='Enter'&&state.activeStory>=0)chooseStory(state.activeStory);
    else if(event.key==='Escape')setSearchOpen(false);
    else return;
    event.preventDefault();
  }
  function renderLanguages() {
    const parent=$('languageFields');parent.replaceChildren();parent.setAttribute('aria-labelledby','tab-'+state.language);
    document.querySelectorAll('[data-language]').forEach(tab=>tab.setAttribute('aria-selected',String(tab.dataset.language===state.language)));
    if(state.language==='zh-Hans') {
      parent.append(node('p','Simplified is derived from the Traditional record. Refresh the whole-page preview to inspect it.'));
      return;
    }
    const language=state.language;
    const fields=state.draft.languages[language]??={enabled:false,title:'',originalTitle:'',creditsHtml:'',footnotes:[]};
    const enable=node('label',undefined,'check-label'),check=node('input');check.type='checkbox';check.checked=fields.enabled!==false;
    check.addEventListener('change',()=>{fields.enabled=check.checked;markDirty();renderLanguages();});
    enable.append(check,document.createTextNode('Include this language'));parent.append(enable);
    if(!check.checked)return;
    field(parent,'Page title',fields.title,value=>fields.title=value);
    field(parent,'Original title',fields.originalTitle,value=>fields.originalTitle=value);
    richField(parent,'Credits',fields.creditsHtml,value=>fields.creditsHtml=value);
    parent.append(node('h3','Footnotes'));
    fields.footnotes??=[];
    for(const [index,row] of fields.footnotes.entries()) {
      const wrapper=node('div',undefined,'footnote-row');parent.append(wrapper);
      field(wrapper,'Number',row.number,value=>row.number=Number(value),{type:'number'});
      richField(wrapper,'Footnote term',row.termHtml,value=>row.termHtml=value);
      richField(wrapper,'Footnote note',row.noteHtml,value=>row.noteHtml=value);
      wrapper.append(button('Remove note',()=>{fields.footnotes.splice(index,1);markDirty();renderLanguages();}));
    }
    parent.append(button('Add footnote',()=>{
      const number=Math.max(0,...fields.footnotes.map(row=>row.number))+1;
      fields.footnotes.push({number,termHtml:'',noteHtml:''});markDirty();renderLanguages();
    }));
  }
  // Story text rows. Each card holds its source block (card.block); the page order is the story order.
  // Rows move in place, as in the Song Editor, so an edit to one paragraph never rebuilds the others.
  const cards=()=>[...$('blocks').children];
  const isParagraph=card=>!!card&&card.block.kind!=='break';
  // A paragraph whose field could not load counts as having text, so it is never replaced without asking.
  const hasText=card=>isParagraph(card)&&(state.blockFields.get(card)?.control.value??'?').trim()!=='';
  const plural=(count,name)=>`${count} ${name}${count===1?'':'s'}`;
  function iconButton(label,title,action,className='') {
    const result=button(label,action);result.title=title;result.setAttribute('aria-label',title);if(className)result.className=className;return result;
  }
  function selectCard(card) {
    for(const item of cards()){const selected=item===card;item.classList.toggle('selected',selected);item.setAttribute('aria-selected',String(selected));}
  }
  function renderBlocks() {
    state.blockFields.forEach(editor=>editor.destroy());state.blockFields.clear();$('blocks').replaceChildren();
    for(const block of state.draft.source.blocks)addCard(block);
    refreshCards();
  }
  function refreshCards() {
    const all=cards(),first=all.find(isParagraph);let number=0;
    $('blocks').querySelectorAll('.section-tools').forEach(tools=>tools.remove());
    all.forEach((card,index)=>{
      const previous=all[index-1];
      card.querySelector('.block-up').disabled=index===0;card.querySelector('.block-down').disabled=index===all.length-1;
      if(!isParagraph(card))return;
      card.querySelector('.block-number').textContent=String(++number).padStart(2,'0');
      card.querySelector('.block-break').disabled=!isParagraph(previous);
      const initial=card.querySelector('.block-initial');initial.hidden=card!==first;
      if(card.block.kind==='tli')initial.querySelector('input').checked=!!card.block.initial;
      if(isParagraph(previous))return;
      const tools=node('div',undefined,'section-tools');
      tools.append(iconButton('Copy section','Copy every paragraph of this section',()=>copySection(card)),
        iconButton('Paste section','Replace this section with the copied section',()=>pasteSection(card),'section-paste'));
      card.prepend(tools);
    });
    $('blockCount').textContent=plural(number,'paragraph');updatePasteButtons();
  }
  function updatePasteButtons() {
    $('blocks').querySelectorAll('.block-paste').forEach(item=>{item.disabled=!state.paragraphClipboard;});
    $('blocks').querySelectorAll('.section-paste').forEach(item=>{item.disabled=!state.sectionClipboard;});
  }
  // After rows are added, moved or removed: read the order back from the page.
  function blocksChanged() {
    const source=state.draft.source,before=source.blocks[0],blocks=cards().map(card=>card.block),first=blocks[0];
    // Imported blocks keep the blank lines before them; the first block's spacing stays at the top.
    if(before!==first){const spacing=before.before;before.before=first.before;first.before=spacing;}
    // The large initial belongs to whichever typed paragraph comes first.
    const initial=blocks.some(block=>block.initial),opening=blocks.find(block=>block.kind!=='break');
    for(const block of blocks)delete block.initial;
    if(initial&&opening?.kind==='tli')opening.initial=true;
    source.blocks=blocks;refreshCards();markDirty();
  }
  function addCard(block,before=null) {
    const paragraph=block.kind!=='break',name=paragraph?'paragraph':'section break';
    const card=node('section',undefined,paragraph?'story-block':'story-block story-break-block');
    card.block=block;card.setAttribute('aria-selected','false');$('blocks').insertBefore(card,before);
    card.addEventListener('pointerdown',()=>selectCard(card));card.addEventListener('focusin',()=>selectCard(card));
    card.addEventListener('dragover',event=>dragOver(event,card));card.addEventListener('drop',event=>dropCard(event,card));
    const header=node('div',undefined,'story-block-header'),tools=node('div',undefined,'block-tools');
    const handle=iconButton('⠿',`Drag ${name} to reorder`,()=>{},'block-drag');handle.draggable=true;
    handle.addEventListener('dragstart',event=>{
      draggedCard=card;selectCard(card);card.classList.add('dragging');
      if(event.dataTransfer){event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain','story-block');}
    });
    handle.addEventListener('dragend',clearDrag);
    tools.append(handle,iconButton('↑',`Move ${name} up`,event=>moveCard(card,-1,event.currentTarget),'block-up'),
      iconButton('↓',`Move ${name} down`,event=>moveCard(card,1,event.currentTarget),'block-down'));
    if(paragraph)tools.append(iconButton('⧉','Copy paragraph',()=>copyParagraph(card)),
      iconButton('⇲','Paste copied paragraph over this paragraph',()=>pasteParagraph(card),'block-paste'),
      iconButton('↵','Insert section break above',()=>{addCard({kind:'break',id:crypto.randomUUID(),style:'dots'},card);blocksChanged();},'block-break'));
    tools.append(iconButton('×',`Remove ${name}`,()=>removeCard(card)));
    if(!paragraph) {
      const label=node('label','Section break','check-label'),select=node('select');select.setAttribute('aria-label','Section break style');
      for(const [value,text] of [['plain','Plain line'],['dots','Dots']]){const option=node('option',text);option.value=value;select.append(option);}
      select.value=block.style||'plain';select.addEventListener('change',()=>{block.style=select.value;markDirty();});
      label.append(select);header.append(label,tools);card.append(header);return card;
    }
    const options=node('div',undefined,'block-options');
    if(block.kind==='tli') {
      // A letter's greeting starts at the margin and its sign-off sits on the right (tools/story_source.py, LAYOUTS).
      const select=node('select');select.setAttribute('aria-label','Paragraph layout');
      for(const [value,text] of [['paragraph','Paragraph'],['greeting','Letter greeting'],['sign-off','Letter sign-off']]){const option=node('option',text);option.value=value;select.append(option);}
      select.value=block.layout||'paragraph';
      select.addEventListener('change',()=>{if(select.value==='paragraph')delete block.layout;else block.layout=select.value;markDirty();});
      options.append(select);
    }
    const initial=node('label',undefined,'check-label block-initial'),check=node('input');check.type='checkbox';
    check.checked=!!block.initial||(block.kind==='html'&&block.html.includes('class="story-initial"'));check.disabled=block.kind==='html';
    check.addEventListener('change',()=>{if(check.checked)block.initial=true;else delete block.initial;markDirty();});
    initial.append(check,document.createTextNode('Large initial'));options.append(initial);
    const wordTool=node('div',undefined,'block-word-tool'),fieldHost=node('div',undefined,'block-field');
    header.append(node('span',undefined,'block-number'),options,wordTool,tools);card.append(header,fieldHost);
    const model=state.editorModels.get(block.id)||null;
    if(block.kind==='html'&&typeof model?.text!=='string'){fieldHost.append(node('p','Restart Tangliengim Editors to load every paragraph.','notice error'));return card;}
    const editor=window.StoryTliField.create({parent:fieldHost,entries:state.entries,index:state.index,
      source:block.text||'',model,edits:block.visualEdit||null,onWordApplied:askToAddWord,wordToolHost:wordTool,
      onUpdate:()=>{if(block.kind==='html')block.visualEdit=editor.visual();else block.text=editor.source();markDirty();}});
    state.blockFields.set(card,editor);return card;
  }
  function discardCard(card) { state.blockFields.get(card)?.destroy();state.blockFields.delete(card);card.remove(); }
  function focusCard(card) { selectCard(card);card.querySelector('.story-text-input')?.focus({preventScroll:true});card.scrollIntoView({block:'nearest'}); }
  function moveCard(card,delta,tool) {
    const other=delta<0?card.previousElementSibling:card.nextElementSibling;if(!other)return;
    // The neighbour steps over, so the row in use keeps its focus and selection.
    if(delta<0)card.after(other);else card.before(other);
    blocksChanged();selectCard(card);tool.focus({preventScroll:true});card.scrollIntoView({block:'nearest'});
  }
  let draggedCard=null;
  function clearDrag() { for(const card of cards())card.classList.remove('dragging','drop-before','drop-after');draggedCard=null; }
  function dragOver(event,card) {
    if(!draggedCard||card===draggedCard)return;
    event.preventDefault();const bounds=card.getBoundingClientRect(),after=event.clientY>=bounds.top+bounds.height/2;
    for(const item of cards())item.classList.remove('drop-before','drop-after');
    card.classList.add(after?'drop-after':'drop-before');if(event.dataTransfer)event.dataTransfer.dropEffect='move';
  }
  function dropCard(event,card) {
    if(!draggedCard)return;
    event.preventDefault();const moved=draggedCard,after=card.classList.contains('drop-after');clearDrag();
    if(card===moved)return;
    if(after)card.after(moved);else card.before(moved);
    selectCard(moved);blocksChanged();
  }
  function removeCard(card) {
    if(hasText(card)&&!confirm('Remove this paragraph?'))return;
    const next=card.nextElementSibling||card.previousElementSibling;discardCard(card);
    if(!cards().some(isParagraph))addCard({kind:'tli',id:crypto.randomUUID(),text:''});
    blocksChanged();selectCard(next||cards()[0]);
  }
  function addParagraph() {
    const selected=$('blocks').querySelector('.selected');
    const card=addCard({kind:'tli',id:crypto.randomUUID(),text:''},selected?.nextElementSibling||null);blocksChanged();focusCard(card);
  }
  // A copy keeps readings and layout and, for an imported paragraph, its links and hints: the server copies
  // imported HTML. Footnote references and the large initial stay behind, as a story may hold each only once.
  async function copyCards(list) {
    const sources=list.map(card=>state.blockFields.get(card)?.source()||'');
    navigator.clipboard?.writeText?.(sources.join('\n')).catch(()=>{});
    const imported=list.map(card=>card.block).filter(block=>block.kind==='html');
    const copies=imported.length?(await request('copy-story-paragraphs',{blocks:imported})).paragraphs:[];
    return list.map((card,index)=>{
      if(card.block.kind==='html'){const copy=copies.shift();return {kind:'html',html:copy.html,model:copy.editorModel};}
      return {kind:'tli',text:sources[index].replace(/\[\^[1-9][0-9]*\]/g,''),...(card.block.layout?{layout:card.block.layout}:{})};
    });
  }
  const footnoteNote=list=>list.some(card=>/\[\^[1-9][0-9]*\]/.test(state.blockFields.get(card)?.control.value||''))?' Its footnote references were left out of the copy.':'';
  async function copyParagraph(card) {
    const note=footnoteNote([card]);
    try{state.paragraphClipboard=(await copyCards([card]))[0];updatePasteButtons();
      notice('Paragraph copied. Use Paste (⇲) on the paragraph you want to replace.'+note);}
    catch(error){notice(error.message,true);}
  }
  // The paragraphs between the section breaks around a row.
  function sectionCards(card) {
    let first=card;while(isParagraph(first.previousElementSibling))first=first.previousElementSibling;
    const result=[];for(let item=first;isParagraph(item);item=item.nextElementSibling)result.push(item);return result;
  }
  async function copySection(card) {
    const list=sectionCards(card),note=footnoteNote(list);
    try{state.sectionClipboard=await copyCards(list);updatePasteButtons();
      notice(`Section copied (${plural(list.length,'paragraph')}). Use Paste section on the section you want to replace.`+note);}
    catch(error){notice(error.message,true);}
  }
  function pasteOver(old,items) {
    // A pasted paragraph is a new block; only its place in the story comes from the old one.
    const initial=old.some(card=>card.block.initial),spacing=old[0].block.before;
    const added=items.map(({model,...item},index)=>{
      const block={...item,id:crypto.randomUUID()};if(index===0&&spacing!==undefined)block.before=spacing;
      if(model)state.editorModels.set(block.id,model);
      return addCard(block,old[0]);
    });
    if(initial&&added[0].block.kind==='tli')added[0].block.initial=true;
    old.forEach(discardCard);
    // The first block's spacing has moved already, so blocksChanged must not move it again.
    state.draft.source.blocks=cards().map(card=>card.block);blocksChanged();focusCard(added[0]);
  }
  function pasteParagraph(card) {
    if(!state.paragraphClipboard||hasText(card)&&!confirm('Replace this paragraph with the copied paragraph?'))return;
    pasteOver([card],[state.paragraphClipboard]);notice('Paragraph pasted.');
  }
  function pasteSection(card) {
    const list=sectionCards(card),items=state.sectionClipboard;
    if(!items||list.some(hasText)&&!confirm(`Replace this section (${plural(list.length,'paragraph')}) with the copied section (${plural(items.length,'paragraph')})?`))return;
    pasteOver(list,items);notice(`Section pasted (${plural(items.length,'paragraph')}).`);
  }
  function loadDraft(result) {
    ++state.generation;++state.titleGeneration;state.draft=clone(result.draft);state.slug=result.slug||'';state.fingerprints=result.fingerprints;
    state.editorModels=new Map(Object.entries(result.editorModels||{}));
    const source=state.draft.source;$('slug').value=state.draft.slug;$('slug').readOnly=!!state.slug;
    state.titleField?.destroy();
    state.titleField=window.StoryTliField.create({parent:$('titleField'),entries:state.entries,index:state.index,
      source:source.title||'',label:'TLI title',multiline:false,onWordApplied:askToAddWord,onUpdate:()=>{markDirty();scheduleTitle();}});
    state.titleField.control.id='title';
    $('order').value=source.order||0;$('recording').value=source.recording||'';$('coverSrc').value=source.cover?.src||'';
    $('homeEnabled').checked=!!source.home;
    localizedFields();renderLanguages();renderBlocks();renderStoryList();state.dirty=false;state.previews=null;timingButton();builtPageLink();
    $('pagePreview').srcdoc=previewDocument('<p class="field-help">Preparing preview…</p>');$('saveState').textContent=state.slug?'Saved locally':'New story';$('previewState').textContent='Preparing…';scheduleTitle();schedulePagePreview(80);
  }
  // The page as last built into _site, in the previewed language; later edits need a new build to appear there.
  function builtPageLink() {
    const routes=state.snapshot?.stories.find(story=>story.slug===state.slug)?.routes||{},language=$('previewLanguage').value;
    const route=routes[language]||(language==='zh-Hans'?routes['zh-Hant']?.replace('/zh-hant/','/zh-hans/'):'');
    $('openBuilt').hidden=!route;if(route)$('openBuilt').href='/preview-site'+route;
  }
  // A saved story with a YouTube recording is timed paragraph by paragraph in the Lyric timing editor.
  function timingFile() {
    const source=state.draft?.source,languages=state.draft?.languages||{};
    if(!state.slug||!/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(source?.recording||''))return '';
    return languages.en?.enabled!==false?`content/stories/${state.slug}.json`:`content/zh-hant/stories/${state.slug}.json`;
  }
  function timingButton() { $('timeParagraphs').hidden=!timingFile(); }
  function openTiming() {
    if(state.dirty)return notice('Save the story before timing its paragraphs.',true);
    window.open('/website-editor/lyric-timing.html?file='+encodeURIComponent(timingFile()),'_blank','noopener');
  }
  async function openStory(slug) {
    if(state.busy||state.dirty&&!confirm('Discard the unsaved draft and open this story?'))return;
    const generation=++state.generation;
    try{const result=await request('story-editor-story',{slug});if(generation===state.generation){loadDraft(result);notice([`Loaded ${result.draft.source.titleText||slug}.`,result.refreshNotice].filter(Boolean).join(' '));if(result.refreshNotice)markDirty();}}
    catch(error){notice(error.message,true);}
  }
  function newStory() {
    if(state.busy||state.dirty&&!confirm('Discard the unsaved draft and start a new story?'))return;
    loadDraft({slug:'',fingerprints:clone(state.snapshot.fingerprints),draft:{slug:'',source:{version:1,title:'',titleText:'',subtitles:{},description:{},cover:null,recording:'',home:null,order:0,allowRetype:true,blocks:[{id:crypto.randomUUID(),kind:'tli',text:'',initial:true}]},languages:{en:{enabled:true,title:'',originalTitle:'',creditsHtml:'',footnotes:[]},'zh-Hant':{enabled:true,title:'',originalTitle:'',creditsHtml:'',footnotes:[]}}}});
  }
  function displayPreview() {
    const language=$('previewLanguage').value,preview=state.previews?.[language];
    $('pagePreview').srcdoc=preview?previewDocument(preview.body,preview.titleHtml):previewDocument('<p>This language has no page. Enable its language record first.</p>');
  }
  async function renderPage({quiet=false}={}) {
    if(state.busy)return;syncSettings();const generation=++state.generation;
    try {const result=await request('render-story',{draft:state.draft});if(generation!==state.generation)return;state.previews=result.previews;displayPreview();$('previewState').textContent='Up to date';if(!quiet)notice('Preview refreshed from the current draft.');}
    catch(error){$('previewState').textContent='Preview needs attention';if(!quiet)notice(error.message,true);}
  }
  function busy(value) { state.busy=value;for(const id of ['save','publish','newStory','preview','addParagraph'])$(id).disabled=value;$('storyForm').inert=value; }
  // Files changed since the story was opened (a dictionary refresh, another editor, Git). Offer to save the
  // draft over them: saving renders every typed paragraph again from the draft, with the current dictionary.
  async function saveOverOutsideChanges(error) {
    if(error.code!=='stale')throw error;
    const fresh=state.slug?await request('story-editor-story',{slug:state.slug}):await request('story-editor-snapshot');
    const changed=Object.keys(fresh.fingerprints).filter(path=>fresh.fingerprints[path]!==state.fingerprints[path]);
    if(!changed.length||!confirm(`Changed outside this editor since you opened the story:\n\n${changed.join('\n')}\n\n`+
      'Save your draft over these files? Choose Cancel to keep them and reload the story instead.'))throw error;
    state.fingerprints=fresh.fingerprints;
    return request('save-story',{slug:state.slug,fingerprints:state.fingerprints,draft:state.draft});
  }
  async function saveDraft() {
    syncSettings();
    const result=await request('save-story',{slug:state.slug,fingerprints:state.fingerprints,draft:state.draft}).catch(saveOverOutsideChanges);
    state.snapshot=await request('story-editor-snapshot');
    // Saving reloads the stored story; keep the author's place in it.
    const selected=cards().findIndex(card=>card.classList.contains('selected')),top=window.scrollY;
    loadDraft(result);if(selected>=0)selectCard(cards()[selected]);window.scrollTo(0,top);notice(result.message);return result;
  }
  async function save() { if(state.busy)return;busy(true);try{await saveDraft();}catch(error){notice(error.message,true);}finally{busy(false);} }
  async function publish() {
    if(state.busy)return;busy(true);
    try {
      const saved=await saveDraft();$('publishProgress').hidden=false;$('publishStatus').textContent='Validating the saved story…';
      const result=await request('publish-story',{paths:saved.publishPaths,title:saved.draft.source.titleText});
      while(true) {
        await new Promise(resolve=>setTimeout(resolve,1200));const job=await request('job',{id:result.job});$('publishStatus').textContent=job.message;$('publishLog').textContent=job.log||'';
        if(job.status==='done'){notice(job.result.message);break;}
        if(job.status==='failed')throw new Error(job.message);
      }
    }catch(error){notice(error.message,true);$('publishStatus').textContent=error.message;}finally{busy(false);}
  }
  // A Hanri word applied with a reading the dictionary lacks may be added through the Dictionary Editor
  // (dictionary-word-prompt.js, shared with the Song Editor). The story edit is already applied.
  // Missing until the editor server is restarted after an update; the story editor still works without it.
  const wordPrompt=window.TangliengimDictionaryWordPrompt?.createWordPrompt({getEntries:()=>state.entries,
    onDictionaryReloaded:reloadDictionary,notice,context:'story',pendingHost:$('dictionaryPending')})||null;
  function askToAddWord({base,reading,kind,sandhiPosition=false,dictionaryTone=false}) {
    if(!wordPrompt||kind!=='hanri'||!reading)return;
    // In sandhi position the last syllable was heard with its sandhi tone, so the entry takes its citation
    // tone, unless "Dictionary tone" was ticked under the word's reading: then it is used exactly as typed.
    const citation=sandhiPosition&&!dictionaryTone?
      window.TangliengimDictionaryWordPrompt.citationReadingFromContext(reading,window.TangliengimImeCore):{reading,ambiguous:false};
    wordPrompt.ask({hanri:base,reading,citation:citation.reading,exact:sandhiPosition&&dictionaryTone,ambiguous:citation.ambiguous,
      heard:sandhiPosition&&!dictionaryTone});
  }
  // New typing and the IME menu use the rebuilt dictionary. Readings already in the story never change.
  async function reloadDictionary() {
    const response=await fetch('/public/data/hokkien-hanri-dict.json',{cache:'no-store'});
    if(!response.ok)throw new Error('The TLI dictionary could not load.');
    const dictionary=await response.json();
    state.entries=dictionary.entries;state.index=window.TangliengimImeCore.createDictionaryIndex(state.entries);
    for(const editor of [state.titleField,...state.blockFields.values()])editor?.setDictionary(state.entries,state.index);
    state.searchController?.setEntries(state.entries,state.index);
  }
  async function dictionaryStatus() { return (await fetch('/desktop-api/status',{cache:'no-store'})).json(); }
  async function waitForDictionaryJob() {
    const id=(await dictionaryStatus()).dictionaryJob;
    while(id) {
      const response=await fetch('/desktop-api/editor/job',{method:'POST',cache:'no-store',
        headers:{'Content-Type':'application/json','X-Tangliengim-Editor':token},body:JSON.stringify({id})});
      const job=await response.json();
      if(!response.ok||!job.ok||job.status==='failed')throw new Error(job.message||'Dictionary refresh failed.');
      if(job.status==='done')return;
      notice(job.message||'Refreshing dictionary…');await new Promise(resolve=>setTimeout(resolve,250));
    }
  }
  async function refreshDictionary() {
    $('refreshDictionary').disabled=true;
    try {
      await waitForDictionaryJob();await reloadDictionary();state.dictionaryGeneration=(await dictionaryStatus()).dictionaryGeneration;
      if(state.draft){scheduleTitle();schedulePagePreview(0);}
      notice('Dictionary refreshed for story search, title and paragraphs.');
    }catch(error){notice(error.message,true);}finally{$('refreshDictionary').disabled=false;}
  }
  // Coming back from the Dictionary Editor picks up its rebuilt dictionary.
  async function refreshDictionaryIfChanged() {
    try {
      const {dictionaryGeneration}=await dictionaryStatus(),known=state.dictionaryGeneration;state.dictionaryGeneration=dictionaryGeneration;
      if(known!==null&&known!==dictionaryGeneration){await reloadDictionary();if(state.draft){scheduleTitle();schedulePagePreview(0);}}
    }catch(_error){/* Refresh dictionary remains available. */}
  }
  $('storyForm').addEventListener('submit',event=>event.preventDefault());
  for(const id of ['slug','order','recording','coverSrc'])$(id).addEventListener('input',markDirty);
  $('homeEnabled').addEventListener('change',()=>{if(!$('homeEnabled').checked)state.draft.source.home=null;localizedFields();markDirty();});
  document.querySelectorAll('[data-language]').forEach(tab=>tab.addEventListener('click',()=>{state.language=tab.dataset.language;renderLanguages();}));
  for(const name of ['input','focus','click'])$('storyFilter').addEventListener(name,()=>setSearchOpen(true));
  $('storyFilter').addEventListener('keydown',searchKeydown);
  document.addEventListener('pointerdown',event=>{if(!event.target.closest('.story-browser'))setSearchOpen(false);});
  $('refreshDictionary').addEventListener('click',refreshDictionary);window.addEventListener('focus',refreshDictionaryIfChanged);
  $('newStory').addEventListener('click',newStory);
  $('addParagraph').addEventListener('click',addParagraph);
  $('preview').addEventListener('click',()=>renderPage());$('previewLanguage').addEventListener('change',()=>{displayPreview();builtPageLink();if(!state.previews)schedulePagePreview(0);});$('save').addEventListener('click',save);$('publish').addEventListener('click',publish);$('timeParagraphs').addEventListener('click',openTiming);
  window.addEventListener('beforeunload',event=>{if(state.dirty){event.preventDefault();event.returnValue='';}});
  async function init() {
    busy(true);
    try {
      if(!window.StoryTliField)throw new Error('Restart Tangliengim Editors to load the new typing fields.');
      // The first story is fetched while the dictionary loads; its fields need the dictionary to open.
      const dictionary=fetch('/public/data/hokkien-hanri-dict.json').then(response=>{if(!response.ok)throw new Error('The TLI dictionary could not load.');return response.json();});
      dictionary.catch(()=>{});
      const snapshot=await request('story-editor-snapshot');state.snapshot=snapshot;
      const first=snapshot.stories[0]?.slug,generation=++state.generation;
      const [story,{entries}]=await Promise.all([first?request('story-editor-story',{slug:first}):null,dictionary]);
      state.entries=entries;state.index=window.TangliengimImeCore.createDictionaryIndex(state.entries);busy(false);
      const filter=$('storyFilter'),menu=$('storyFilterCandidates');
      const popup=window.TangliengimImeCore.createCandidatePopupPositioner({control:filter,container:menu,boundary:filter.parentElement});
      state.searchController=window.TliShiftShortcut.createController({control:filter,candidateContainer:menu,entries:state.entries,
        dictionaryIndex:state.index,onUpdate:()=>setSearchOpen(true),onCandidatesChanged:()=>{popup.schedule();showStoryList();},
        enterBehavior:'none',toneInputStyle:'hidden',typoLayout:'physical'});
      refreshDictionaryIfChanged();
      if(!story)newStory();
      else if(generation===state.generation){loadDraft(story);notice(story.refreshNotice||'');if(story.refreshNotice)markDirty();}
      if(wordPrompt)wordPrompt.updatePending();else notice('Restart Tangliengim Editors to load the “Add to dictionary” prompt.',true);
    }catch(error){notice(error.message,true);}finally{busy(false);}
  }
  init();
})();
