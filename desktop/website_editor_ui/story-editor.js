(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const token = document.querySelector('meta[name="editor-token"]').content;
  const state = {snapshot:null, draft:null, slug:'', fingerprints:{}, dirty:false, language:'en',
    entries:[], index:null, titleField:null, blockFields:new Map(), editorModels:new Map(), previews:null, busy:false, generation:0, titleGeneration:0};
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
  function renderStoryList() {
    const parent=$('storyList');parent.replaceChildren();const query=$('storyFilter').value.toLowerCase();
    for(const story of state.snapshot?.stories||[]) {
      const titles=Object.values(story.titles).join(' · ');
      if(!`${story.slug} ${titles}`.toLowerCase().includes(query))continue;
      const item=button(titles||story.slug,()=>openStory(story.slug)); item.setAttribute('aria-current',String(story.slug===state.slug));
      item.append(node('small',story.languages.join(' · ')+(story.hasSource?'':' · Import source first')));parent.append(item);
    }
    if(!parent.children.length)parent.append(node('p','No matching stories.'));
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
  function renderBlocks(focusId=null) {
    const parent=$('blocks');state.blockFields.forEach(editor=>editor.destroy());state.blockFields.clear();parent.replaceChildren();
    const blocks=state.draft.source.blocks;
    const paragraphTotal=blocks.filter(block=>block.kind!=='break').length;$('blockCount').textContent=`${paragraphTotal} paragraph${paragraphTotal===1?'':'s'}`;
    let paragraphNumber=0;
    blocks.forEach((block,index)=>{
      if(block.kind!=='break')paragraphNumber++;
      const card=node('section',undefined,block.kind==='break'?'story-block story-break-block':'story-block');card.dataset.blockId=block.id;parent.append(card);
      openBlock(card,block,index,state.editorModels.get(block.id)||null,paragraphNumber);
    });
    if(focusId)requestAnimationFrame(()=>parent.querySelector(`[data-block-id="${CSS.escape(focusId)}"] .story-text-input`)?.focus());
  }
  function openBlock(card,block,index,model,paragraphNumber) {
    const header=node('div',undefined,'story-block-header'),heading=node('strong',block.kind==='break'?'Section break':`Paragraph ${paragraphNumber}`);
    const tools=node('div',undefined,'block-tools');header.append(heading,tools);card.append(header);
    const wrapper=node('div',undefined,'block-editor');card.append(wrapper);
    const blocks=state.draft.source.blocks;
    const up=button('Move up',()=>moveBlock(index,-1)),down=button('Move down',()=>moveBlock(index,1));
    up.disabled=index===0;down.disabled=index===blocks.length-1;tools.append(up,down,button('Remove',()=>{if(confirm(`Remove this ${block.kind==='break'?'break':'paragraph'}?`)){blocks.splice(index,1);normalizeInitial();markDirty();renderBlocks();}}));
    if(block.kind!=='break') {
      const label=node('label',undefined,'check-label'),check=node('input');check.type='checkbox';check.checked=!!block.initial || (block.kind==='html'&&block.html.includes('class="story-initial"'));
      const first=blocks.findIndex(item=>item.kind!=='break');check.disabled=index!==first || block.kind==='html';
      check.addEventListener('change',()=>{block.initial=check.checked;markDirty();});label.append(check,document.createTextNode('Initial paragraph'));tools.append(label);
    }
    if(block.kind==='tli') {
      // A letter's greeting starts at the margin and its sign-off sits on the right (tools/story_source.py, LAYOUTS).
      const label=node('label',undefined,'check-label'),select=node('select');
      for(const [value,text] of [['paragraph','Paragraph'],['greeting','Letter greeting'],['sign-off','Letter sign-off']]){const option=node('option',text);option.value=value;select.append(option);}
      select.value=block.layout||'paragraph';
      select.addEventListener('change',()=>{if(select.value==='paragraph')delete block.layout;else block.layout=select.value;markDirty();});
      label.append(document.createTextNode('Layout '),select);tools.append(label);
    }
    if(block.kind==='break') {
      const label=node('label','Break style'),select=node('select');
      for(const style of ['plain','dots']){const option=node('option',style);option.value=style;select.append(option);}select.value=block.style||'plain';
      select.addEventListener('change',()=>{block.style=select.value;markDirty();});label.append(select);wrapper.append(label);
    } else {
      const fieldHost=node('div',undefined,'block-field');wrapper.append(fieldHost);
      if(block.kind==='html'&&(!model||typeof model.text!=='string')){fieldHost.append(node('p','Restart Tangliengim Editors to load every paragraph.','notice error'));return;}
      const editor=window.StoryTliField.create({parent:fieldHost,entries:state.entries,index:state.index,
        source:block.text||'',model,edits:block.visualEdit||null,onWordApplied:askToAddWord,
        onUpdate:()=>{if(block.kind==='html')block.visualEdit=editor.visual();else block.text=editor.source();markDirty();}});
      state.blockFields.set(card,editor);
    }
  }
  function normalizeInitial() {
    const first=state.draft.source.blocks.findIndex(block=>block.kind!=='break');
    state.draft.source.blocks.forEach((block,index)=>{if(index!==first)delete block.initial;});
  }
  function moveBlock(index,delta) { const blocks=state.draft.source.blocks,target=blocks[index];[blocks[index],blocks[index+delta]]=[blocks[index+delta],blocks[index]];normalizeInitial();markDirty();renderBlocks(target.id); }
  function addBlock(kind) {
    const block={kind,id:crypto.randomUUID()};
    if(kind==='tli')block.text='';else if(kind==='html')block.html='<p class="indent-2em"></p>';else block.style='dots';
    state.draft.source.blocks.push(block);markDirty();renderBlocks(block.id);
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
    localizedFields();renderLanguages();renderBlocks();renderStoryList();state.dirty=false;state.previews=null;timingButton();
    $('pagePreview').srcdoc=previewDocument('<p class="field-help">Preparing preview…</p>');$('saveState').textContent=state.slug?'Saved locally':'New story';$('previewState').textContent='Preparing…';scheduleTitle();schedulePagePreview(80);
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
    try{const result=await request('story-editor-story',{slug});if(generation===state.generation){loadDraft(result);notice(result.refreshNotice||'');if(result.refreshNotice)markDirty();}}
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
    try {const result=await request('render-story',{draft:state.draft});if(generation!==state.generation)return;state.previews=result.previews;displayPreview();$('previewState').textContent='Up to date';if(!quiet)notice('');}
    catch(error){$('previewState').textContent='Preview needs attention';if(!quiet)notice(error.message,true);}
  }
  function busy(value) { state.busy=value;for(const id of ['save','publish','newStory','preview'])$(id).disabled=value;$('storyForm').inert=value; }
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
    state.snapshot=await request('story-editor-snapshot');loadDraft(result);notice(result.message);return result;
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
  }
  $('storyForm').addEventListener('submit',event=>event.preventDefault());
  for(const id of ['slug','order','recording','coverSrc'])$(id).addEventListener('input',markDirty);
  $('homeEnabled').addEventListener('change',()=>{if(!$('homeEnabled').checked)state.draft.source.home=null;localizedFields();markDirty();});
  document.querySelectorAll('[data-language]').forEach(tab=>tab.addEventListener('click',()=>{state.language=tab.dataset.language;renderLanguages();}));
  $('storyFilter').addEventListener('input',renderStoryList);$('newStory').addEventListener('click',newStory);
  $('addParagraph').addEventListener('click',()=>addBlock('tli'));$('addBreak').addEventListener('click',()=>addBlock('break'));
  $('preview').addEventListener('click',()=>renderPage());$('previewLanguage').addEventListener('change',()=>{displayPreview();if(!state.previews)schedulePagePreview(0);});$('save').addEventListener('click',save);$('publish').addEventListener('click',publish);$('timeParagraphs').addEventListener('click',openTiming);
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
      if(!story)newStory();
      else if(generation===state.generation){loadDraft(story);notice(story.refreshNotice||'');if(story.refreshNotice)markDirty();}
      if(wordPrompt)wordPrompt.updatePending();else notice('Restart Tangliengim Editors to load the “Add to dictionary” prompt.',true);
    }catch(error){notice(error.message,true);}finally{busy(false);}
  }
  init();
})();
