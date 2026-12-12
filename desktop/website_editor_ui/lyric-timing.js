(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stickyHeader = document.querySelector('.timing-sticky-header');
  if (stickyHeader && typeof ResizeObserver !== 'undefined') {
    const updateHeaderHeight = () => document.documentElement.style.setProperty('--timing-header-height', `${stickyHeader.getBoundingClientRect().height}px`);
    new ResizeObserver(updateHeaderHeight).observe(stickyHeader);
    updateHeaderHeight();
  }
  const file = new URLSearchParams(location.search).get('file');
  const token = document.querySelector('meta[name="editor-token"]').content;
  let snapshot, timing, selected = 0, dirty = false, connection, loading = false;
  let autosaveTimer = null, savePromise = null, editGeneration = 0, saveState = '';
  let playbackGeneration = 0;
  let previewIndex = null;
  let scrubbing = false;
  const inputs = [];
  const undoHistory = [];
  let savedState = null;
  const sameTiming = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function remember(before) {
    if (sameTiming(before, timing)) return;
    undoHistory.push({timing: before, selected});
    if (undoHistory.length > 100) undoHistory.shift();
    $('undoTiming').disabled = false;
  }
  let songs = [], visibleSongs = [], activeSongIndex = -1, hangulEnabled = true, dictionaryGeneration = null;
  const searchKey = value => String(value || '').normalize('NFKD').toLocaleLowerCase()
    .replace(/[\u0300-\u036fˆˋˊˉˇꞈˎˏˍ`’'\s-]/gu, '');
  function setSongResultsOpen(open) {
    const menu = $('songResults');
    menu.hidden = !open;
    $('songSearch').setAttribute('aria-expanded', String(open));
  }
  function highlightSong(index) {
    if (!visibleSongs.length) return;
    activeSongIndex = (index + visibleSongs.length) % visibleSongs.length;
    [...$('songResults').children].forEach((item, itemIndex) => {
      item.classList.toggle('active', itemIndex === activeSongIndex);
      item.setAttribute('aria-selected', String(itemIndex === activeSongIndex));
    });
    $('songResults').children[activeSongIndex]?.scrollIntoView?.({block: 'nearest'});
  }
  function renderSongResults(matches, query) {
    visibleSongs = matches;
    activeSongIndex = -1;
    if (!query) {
      $('songResults').replaceChildren();
      setSongResultsOpen(false);
      return;
    }
    if (!matches.length) {
      const empty = document.createElement('div');
      empty.className = 'song-result-empty'; empty.textContent = 'No matching songs';
      $('songResults').replaceChildren(empty);
    } else {
      $('songResults').replaceChildren(...matches.map((song, index) => {
        const option = document.createElement('button');
        option.type = 'button'; option.className = 'song-result'; option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', 'false'); option.textContent = song.title;
        option.onmousedown = event => event.preventDefault();
        option.onclick = () => chooseSong(song.file);
        option.onmousemove = () => highlightSong(index);
        return option;
      }));
    }
    setSongResultsOpen($('songSearchCandidates').hidden);
  }
  function filterSongs() {
    const query = searchKey($('songSearch').value);
    const matches = songs.filter(song => searchKey(song.searchText || song.title).includes(query));
    renderSongResults(matches, query);
    $('songSearchCount').textContent = matches.length + ' songs';
  }
  const candidatePopup = window.TangliengimImeCore.createCandidatePopupPositioner({
    control: $('songSearch'), container: $('songSearchCandidates'), boundary: $('songSearchBox'),
  });
  const searchIme = window.TangliengimImeCore.createTextImeController({
    control: $('songSearch'), entries: [], enabled: () => hangulEnabled,
    candidateContainer: $('songSearchCandidates'), onCandidatesChanged: () => {
      candidatePopup.schedule();
      if (!$('songSearchCandidates').hidden) setSongResultsOpen(false);
      else filterSongs();
    },
    onUpdate: filterSongs, enterBehavior: 'none',
  });
  async function waitForPendingDictionaryJob() {
    const statusResponse = await fetch('/desktop-api/status', {cache:'no-store'});
    const status = await statusResponse.json();
    let identity = status.dictionaryJob;
    while (identity) {
      const response = await fetch('/desktop-api/editor/job', {
        method:'POST', cache:'no-store',
        headers:{'Content-Type':'application/json', 'X-Tangliengim-Editor':token},
        body:JSON.stringify({id:identity}),
      });
      const job = await response.json();
      if (!response.ok || !job.ok || job.status === 'failed') throw new Error(job.message || 'Dictionary refresh failed.');
      if (job.status === 'done') return;
      $('songImeStatus').textContent = job.message || 'Refreshing dictionary...';
      await new Promise(resolve => setTimeout(resolve, 250));
    }
  }
  async function loadSearchCandidates({announce = false} = {}) {
    const button = $('refreshTimingDictionary');
    button.disabled = true;
    $('songImeStatus').textContent = 'Loading TLI candidates...';
    try {
      if (announce) await waitForPendingDictionaryJob();
      const response = await fetch('/public/data/hokkien-hanri-dict.json', {cache: 'no-store'});
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      if (!Array.isArray(data.entries)) throw new Error('Missing dictionary entries.');
      await searchIme.preferences.ready;
      searchIme.setEntries(data.entries, window.TangliengimImeCore.createDictionaryIndex(data.entries));
      $('songImeStatus').textContent = announce ? 'Dictionary refreshed.' : '';
    } catch (error) {
      $('songImeStatus').textContent = 'TLI candidates could not load. Refresh to retry. ' + error.message;
    } finally {
      button.disabled = false;
    }
  }
  async function refreshDictionaryIfChanged() {
    try {
      const response = await fetch('/desktop-api/status', {cache: 'no-store'});
      const status = await response.json();
      if (dictionaryGeneration === null) dictionaryGeneration = status.dictionaryGeneration;
      else if (dictionaryGeneration !== status.dictionaryGeneration) {
        dictionaryGeneration = status.dictionaryGeneration;
        await loadSearchCandidates();
      }
    } catch (_error) { /* Manual refresh remains available. */ }
  }
  $('songSearch').addEventListener('input', filterSongs);
  $('songSearch').addEventListener('focus', filterSongs);
  window.TliShiftShortcut.bind($('songSearch'), () => $('songHangulToggle').click());
  $('songHangulToggle').onclick = () => {
    hangulEnabled = !hangulEnabled;
    $('songHangulToggle').setAttribute('aria-pressed', String(hangulEnabled));
    searchIme.setEnabled(); $('songSearch').focus();
  };
  $('refreshTimingDictionary').onclick = () => loadSearchCandidates({announce: true});
  const tell = (message, error = false) => { $('timingNotice').textContent = message; $('timingNotice').classList.toggle('error', error); };
  async function request(action, payload) {
    const response = await fetch('/desktop-api/website-editor/' + action, { method:'POST', cache:'no-store',
      headers:{'Content-Type':'application/json', 'X-Tangliengim-Editor':token}, body:JSON.stringify(payload) });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || 'Request failed.');
    return data;
  }
  async function loadSongs() {
    try {
      const result = await request('pages', {});
      songs = result.pages.filter(page => page.type === 'songs');
      // A story with a YouTube recording is timed paragraph by paragraph; its languages share one timing file.
      const stories = new Map();
      for (const page of result.pages.filter(page => page.type === 'stories')) {
        if (!stories.has(page.id) || page.language === 'en') stories.set(page.id, {...page, title: page.title + ' (story)'});
      }
      songs.push(...stories.values());
      songs.sort((a, b) => a.title.localeCompare(b.title));
      filterSongs();
    } catch (error) { tell('Could not load the song list: ' + error.message, true); }
  }
  async function chooseSong(next) {
    if (!next || next === file) return;
    if (dirty && !confirm('Discard unsaved timing edits and switch songs?')) return;
    setSongResultsOpen(false);
    try { await connection?.destroy(); }
    catch (error) {
      tell('Could not close the previous YouTube window. ' + error.message, true);
      return;
    }
    dirty = false;
    const url = new URL(location.href);
    url.searchParams.set('file', next);
    location.assign(url);
  }
  $('songSearch').addEventListener('keydown', event => {
    if (!$('songSearchCandidates').hidden || $('songResults').hidden) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); highlightSong(activeSongIndex + 1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); highlightSong(activeSongIndex < 0 ? visibleSongs.length - 1 : activeSongIndex - 1); }
    else if (event.key === 'Enter' && activeSongIndex >= 0) { event.preventDefault(); chooseSong(visibleSongs[activeSongIndex].file); }
    else if (event.key === 'Escape') { event.preventDefault(); setSongResultsOpen(false); }
  });
  document.addEventListener('pointerdown', event => {
    if (!$('songSearchBox').contains(event.target)) setSongResultsOpen(false);
  });
  function progress() {
    $('undoTiming').disabled = !undoHistory.length;
    $('completion').textContent = timing.cues.filter(c => Number.isFinite(c.start) && Number.isFinite(c.end)).length + ' / ' + timing.cues.length + ' timed' + (dirty ? ' · Unsaved' : '') + (saveState ? ' · ' + saveState : '');
  }
  function scheduleAutosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
    if (!snapshot || loading || !dirty) return;
    autosaveTimer = setTimeout(() => {
      autosaveTimer = null;
      saveTimings({autosave: true}).catch(() => {});
    }, 5000);
  }
  const edit = () => {
    editGeneration += 1;
    dirty = savedState === null || !sameTiming(timing, savedState);
    saveState = '';
    progress();
    scheduleAutosave();
  };
  function clock(time) {
    if (!Number.isFinite(time)) return '';
    const milliseconds = Math.round(time * 1000);
    return `${String(Math.floor(milliseconds / 60000)).padStart(2, '0')}:${String(Math.floor(milliseconds / 1000) % 60).padStart(2, '0')}.${String(milliseconds % 1000).padStart(3, '0')}`;
  }
  function parseClock(value) {
    const text = value.trim();
    if (!text) return null;
    const match = /^(\d+):([0-5]\d)(?:\.(\d{1,3}))?$/.exec(text);
    const seconds = match ? Number(match[1]) * 60 + Number(match[2]) + Number('0.' + (match[3] || '0')) :
      /^\d+(?:\.\d{1,3})?$/.test(text) ? Number(text) : NaN;
    return seconds >= 0 && seconds <= 86400 ? seconds : NaN;
  }
  function select(index) {
    selected = index;
    document.querySelectorAll('.cue-row').forEach((row, i) => row.classList.toggle('selected', i === index));
    showPreview(index);
  }
  function showPreview(index, force = false) {
    if (index === previewIndex && !force) return;
    previewIndex = index;
    const parsed = new DOMParser().parseFromString(snapshot.lines[index].html, 'text/html');
    const paragraph = parsed.querySelector('p');
    paragraph.dataset.lyricId = snapshot.lines[index].id;
    paragraph.classList.toggle('lyric-active', $('previewHighlight').checked);
    const source = paragraph.outerHTML;
    $('lyricPreview').srcdoc = '<!doctype html><html><head><meta charset="utf-8"><base href="/"><link rel="stylesheet" href="/preview-assets/site.css"><link rel="stylesheet" href="/shared/web-title-reading.css"></head><body class="content-songs"><article class="imported-content" style="padding:28px 16px">' + source + '</article><script src="/shared/web-ime-core.js"><\/script><script src="/preview-assets/site.js"><\/script></body></html>';
  }
  function render() {
    previewIndex = null;
    inputs.length = 0;
    $('cueRows').replaceChildren(...snapshot.lines.map((line, index) => {
      const row = document.createElement('div'); row.className = 'cue-row';
      const choose = document.createElement('button'); choose.type = 'button';
      const number = document.createElement('small'); number.textContent = String(index+1).padStart(2,'0');
      choose.append(number, document.createTextNode(line.label));
      choose.title = 'Select sentence; double-click to seek to its saved start';
      choose.onclick = () => select(index);
      choose.ondblclick = () => { select(index); seekSelected(); };
      const pair = {};
      let committedStart = timing.cues[index].start;
      for (const key of ['start','end']) {
        let editRecorded = false;
        const input = document.createElement('input'); input.type = 'text'; input.placeholder = 'MM:SS.mmm'; input.spellcheck = false;
        input.setAttribute('aria-label', `${key} of sentence ${index+1}`);
        input.value = clock(timing.cues[index][key]);
        input.onfocus = () => { editRecorded = false; select(index); if (key === 'start') committedStart = timing.cues[index].start; };
        input.oninput = () => {
          const before = editRecorded ? null : structuredClone(timing);
          timing.cues[index][key] = parseClock(input.value);
          if (before && !sameTiming(before, timing)) { remember(before); editRecorded = true; }
          edit();
        };
        input.onchange = () => {
          if (Number.isNaN(timing.cues[index][key])) return tell('Enter a time such as 03:30.379 (MM:SS.mmm).', true);
          if (key === 'start') {
            if (!alignPreviousEnd(index, timing.cues[index].start)) {
              timing.cues[index].start = committedStart; progress();
            } else { repairFollowing(index); committedStart = timing.cues[index].start; }
          }
          fillEmptyEnds();
          input.value = clock(timing.cues[index][key]);
          editRecorded = false;
        };
        pair[key] = input;
      }
      inputs.push(pair); row.append(choose, pair.start, pair.end); return row;
    }));
    select(Math.min(selected, snapshot.lines.length - 1)); progress();
  }
  function fillEmptyEnds() {
    let changed = false;
    for (let i = 0; i + 1 < timing.cues.length; i++) {
      const cue = timing.cues[i], next = timing.cues[i + 1];
      if (cue.end !== null || !Number.isFinite(next.start)) continue;
      const end = Math.round((next.start - 0.1) * 1000) / 1000;
      if (end < 0 || end > 86400 || (Number.isFinite(cue.start) && end <= cue.start)) continue;
      cue.end = end;
      inputs[i].end.value = clock(end);
      changed = true;
    }
    if (changed) edit();
    return changed;
  }
  function alignPreviousEnd(index, start) {
    const previous = timing.cues[index - 1];
    if (!previous || !Number.isFinite(start) || start < 0 || start > 86400 ||
        !Number.isFinite(previous.start) || !Number.isFinite(previous.end)) return true;
    const end = Math.round((start - 0.1) * 1000) / 1000;
    if (end <= previous.start) {
      tell('Leave more than 0.1 seconds after the previous sentence\'s start. Timings were left unchanged.', true);
      return false;
    }
    if (previous.end === end) return true;
    previous.end = end; inputs[index - 1].end.value = clock(end); edit();
    tell('Previous sentence\'s end adjusted to ' + clock(end) + '.');
    return true;
  }
  function repairFollowing(index) {
    const rounded = value => Math.round(value * 1000) / 1000;
    for (let i = index; i < timing.cues.length; i++) {
      const cue = timing.cues[i];
      if (!Number.isFinite(cue.start) || !Number.isFinite(cue.end)) break;
      if (cue.end <= cue.start) {
        cue.end = rounded(cue.start + 0.1); inputs[i].end.value = clock(cue.end); edit();
      }
      const next = timing.cues[i + 1];
      if (!next || !Number.isFinite(next.start) || next.start > cue.end) break;
      next.start = rounded(cue.end + 0.1); inputs[i + 1].start.value = clock(next.start); edit();
    }
  }
  function repairTimeline() {
    let previous = null;
    const rounded = value => Math.round(value * 1000) / 1000;
    timing.cues.forEach((cue, index) => {
      if (!Number.isFinite(cue.start) || !Number.isFinite(cue.end) || cue.start < 0 || cue.end < 0) return;
      const oldStart = cue.start, oldEnd = cue.end;
      if (previous !== null) {
        const prior = timing.cues[previous];
        if (cue.start < rounded(prior.end + 0.1)) {
          // Preserve the authored start where possible; shorten the prior end first.
          if (rounded(cue.start - 0.1) <= prior.start) cue.start = rounded(prior.start + 0.2);
          prior.end = rounded(cue.start - 0.1);
          inputs[previous].end.value = clock(prior.end); edit();
        }
      }
      if (cue.end <= cue.start) cue.end = rounded(cue.start + 0.1);
      if (cue.start !== oldStart || cue.end !== oldEnd) {
        inputs[index].start.value = clock(cue.start); inputs[index].end.value = clock(cue.end); edit();
      }
      previous = index;
    });
  }
  async function markStart() {
    const active = connection, index = selected;
    let time;
    try { time = active?.sample ? await active.sample() : active?.time(); }
    catch (error) { return tell(error.message, true); }
    if (active !== connection || index !== selected) return;
    if (!Number.isFinite(time)) return tell('Wait for the YouTube player to be ready.', true);
    time = Math.max(0, time - 0.2);
    const cue = timing.cues[selected];
    const before = structuredClone(timing);
    if (!alignPreviousEnd(selected, Math.round(time*1000)/1000)) return;
    cue.start = Math.round(time*1000)/1000; inputs[selected].start.value = clock(cue.start); edit();
    repairFollowing(selected);
    fillEmptyEnds();
    remember(before);
    // Adjusting the preceding cue must not leave its sentence in the preview.
    select(index);
    tell('Marked start at ' + clock(time) + '.');
  }
  function seekSelected(key = 'start') {
    const cue = timing?.cues[selected];
    let time = cue?.[key];
    if (!Number.isFinite(time)) return tell('This sentence has no ' + key + ' time yet.');
    if (key === 'end') time = Math.max(0, Number.isFinite(cue.start) ? cue.start : 0, time - 0.5);
    if (!Number.isFinite(connection?.time())) return tell('Connect the YouTube player and wait for any advertisement to finish before seeking.', true);
    connection.seek(time);
  }
  function playerStatus(message) {
    scrubbing = false; $('playbackSeek').disabled = true;
    $('togglePlayback').disabled = true;
    $('playerState').textContent = message;
    $('markStart').disabled = $('seekStart').disabled = $('seekEnd').disabled = true;
    document.querySelectorAll('.cue-row.playing').forEach(row => row.classList.remove('playing'));
  }
  function playerTime(time, state, duration) {
    const slider = $('playbackSeek');
    slider.disabled = !Number.isFinite(duration) || duration <= 0;
    if (!slider.disabled) slider.max = String(duration);
    if (!scrubbing) {
      slider.value = String(time);
      slider.setAttribute('aria-valuetext', clock(time));
    }
    $('togglePlayback').disabled = false;
    $('togglePlayback').textContent = state === 1 ? '\u23f8' : '\u25b6';
    $('togglePlayback').title = state === 1 ? 'Pause video' : 'Play video';
    $('togglePlayback').setAttribute('aria-label', state === 1 ? 'Pause video' : 'Play video');
    if (!scrubbing) $('clock').textContent = clock(time);
    $('markStart').disabled = $('seekStart').disabled = $('seekEnd').disabled = false;
    // While timing, a line counts as soon as it has a start, even before its end is set.
    const cue = Number.isFinite(time) ? timing.cues.findLast(item => Number.isFinite(item.start) && item.start <= time) || null : null;
    document.querySelectorAll('.cue-row').forEach((row, i) => row.classList.toggle('playing', state !== 0 && timing.cues[i] === cue));
    if (cue && state !== 0) showPreview(timing.cues.indexOf(cue));
    $('playerState').textContent = ({0:'Ended',1:'Playing',2:'Paused',3:'Buffering'})[state] || 'Ready';
  }
  async function startPlayback() {
    const generation = ++playbackGeneration;
    await connection?.destroy(); connection = null;
    if (generation !== playbackGeneration) return;
    $('clock').textContent = clock(0);
    $('openYoutube').disabled = !snapshot;
    playerStatus('Waiting for YouTube');
    if (!snapshot) return;
    const onTime = (time, state, duration) => { if (generation === playbackGeneration) playerTime(time, state, duration); };
    const onStatus = message => { if (generation === playbackGeneration) playerStatus(message); };
    const onError = error => { if (generation === playbackGeneration) { playerStatus('Unavailable'); tell(error.message, true); } };
    connection = TliLyricCompanion.connect(snapshot.videoId, onTime, onError, onStatus);
    playerStatus('Open the YouTube window to connect');
  }
  async function load() {
    if (loading || (dirty && !confirm('Discard unsaved timing edits and reload?'))) return;
    if (!file) {
      tell('Choose a song to begin editing lyric timings.');
      $('reloadTiming').disabled = true;
      return;
    }
    loading = true;
    try {
      const result = await request('lyric-timing', {file});
      clearTimeout(autosaveTimer); autosaveTimer = null;
      snapshot = result; timing = structuredClone(result.timing); dirty = Boolean(result.warning);
      savedState = result.warning ? null : structuredClone(timing);
      saveState = ''; editGeneration = 0;
      undoHistory.length = 0;
      $('timingTitle').textContent = result.title; $('timingStatus').value = timing.status;
      $('saveTiming').disabled = false;
      $('markStart').disabled = $('seekStart').disabled = $('seekEnd').disabled = true;
      $('clearCue').disabled = false;
      render();
      const beforeFill = structuredClone(timing);
      if (fillEmptyEnds()) remember(beforeFill);
      tell(result.warning || 'Timings are separate from the lyrics. Save here never commits or pushes.', Boolean(result.warning));
      await startPlayback();
    } catch (error) { tell(error.message, true); }
    finally { loading = false; }
  }
  $('markStart').onclick = markStart;
  document.addEventListener('keydown', event => {
    if (event.key.toLowerCase() !== 'r' || event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || $('markStart').disabled) return;
    if (event.target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"]')) return;
    event.preventDefault();
    return markStart();
  });
  $('togglePlayback').onclick = () => connection?.toggle();
  $('playbackSeek').oninput = () => {
    if ($('playbackSeek').disabled) return;
    scrubbing = true;
    const time = Number($('playbackSeek').value);
    $('clock').textContent = clock(time);
    $('playbackSeek').setAttribute('aria-valuetext', clock(time));
  };
  $('playbackSeek').onchange = () => {
    scrubbing = false;
    if (!$('playbackSeek').disabled) connection?.seek(Number($('playbackSeek').value));
  };
  $('openYoutube').onclick = () => {
    connection?.open().catch(error => tell(error.message, true));
  };
  $('seekStart').onclick = () => seekSelected('start');
  $('seekEnd').onclick = () => seekSelected('end');
  $('undoTiming').onclick = () => {
    const previous = undoHistory.pop();
    if (!previous) return;
    timing = previous.timing; selected = previous.selected;
    $('timingStatus').value = timing.status;
    render(); edit(); tell('Timing edit undone. Save to keep this version.');
  };
  $('clearCue').onclick = () => {
    const before = structuredClone(timing);
    timing.cues[selected].start = timing.cues[selected].end = null;
    inputs[selected].start.value = inputs[selected].end.value = ''; remember(before); edit();
  };
  $('timingStatus').onchange = () => {
    const before = structuredClone(timing);
    timing.status = $('timingStatus').value; remember(before); edit();
  };
  $('reloadTiming').onclick = load;
  $('previewHighlight').onchange = () => { if (snapshot) showPreview(previewIndex ?? selected, true); };
  async function performSave({autosave = false} = {}) {
    if (timing.cues.some(c => c.start !== null && !Number.isFinite(c.start) || c.end !== null && !Number.isFinite(c.end))) {
      throw new Error('Enter valid numbers for the sentence times.');
    }
    const before = structuredClone(timing);
    fillEmptyEnds(); repairTimeline(); remember(before);
    const savedGeneration = editGeneration;
    const savedTiming = structuredClone(timing);
    const payload = { file, sourceRevision:snapshot.sourceRevision, revision:snapshot.revision, timing:savedTiming,
      base:savedState, labels:snapshot.lines.map(line => line.label) };
    saveState = autosave ? 'Autosaving...' : 'Saving...'; progress();
    let response = await fetch('/desktop-api/website-editor/save-lyric-timing', { method:'POST', cache:'no-store',
      headers:{'Content-Type':'application/json', 'X-Tangliengim-Editor':token}, body:JSON.stringify(payload) });
    let result = await response.json();
    if (result.conflict) {
      if (autosave) throw new Error('Autosave paused because the timing file changed elsewhere. Use Save timings locally to review the conflict.');
      if (!confirm(result.error + '\n\nThis cannot be undone from this editor. Continue?')) {
        saveState = ''; progress(); return null;
      }
      payload.overwriteRevision = result.revision;
      response = await fetch('/desktop-api/website-editor/save-lyric-timing', { method:'POST', cache:'no-store',
        headers:{'Content-Type':'application/json', 'X-Tangliengim-Editor':token}, body:JSON.stringify(payload) });
      result = await response.json();
    }
    if (!response.ok || !result.ok) throw new Error(result.error || 'Save failed.');
    snapshot.revision = result.revision; snapshot.sourceRevision = result.sourceRevision || snapshot.sourceRevision;
    snapshot.lines = result.lines || snapshot.lines;
    savedState = structuredClone(result.timing);
    dirty = editGeneration !== savedGeneration || !sameTiming(timing, savedState);
    if (!dirty) {
      timing = structuredClone(result.timing);
      timing.cues.forEach((cue, index) => { inputs[index].start.value = clock(cue.start); inputs[index].end.value = clock(cue.end); });
    }
    saveState = dirty ? '' : (autosave ? 'Autosaved' : 'Saved');
    progress();
    if (!autosave) tell(result.message);
    if (dirty) scheduleAutosave();
    return result;
  }
  async function saveTimings(options = {}) {
    if (savePromise) {
      try { await savePromise; } catch (_error) { /* A newer edit may still save successfully. */ }
      if (!dirty) return null;
    }
    const operation = performSave(options);
    savePromise = operation;
    $('saveTiming').disabled = true;
    try { return await operation; }
    catch (error) {
      saveState = options.autosave ? 'Autosave paused' : '';
      progress(); tell(error.message, true);
      throw error;
    } finally {
      if (savePromise === operation) savePromise = null;
      $('saveTiming').disabled = false;
    }
  }
  $('saveTiming').onclick = () => saveTimings().catch(() => {});
  window.addEventListener('beforeunload', event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });
  window.addEventListener('focus', refreshDictionaryIfChanged);
  window.addEventListener('pagehide', () => connection?.destroy().catch(() => {}));
  loadSongs();
  loadSearchCandidates();
  refreshDictionaryIfChanged();
  load();
})();
