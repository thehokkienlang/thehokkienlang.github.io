(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const token = document.querySelector('meta[name="editor-token"]').content;
  const state = {
    snapshot: null, dictionary: [], dictionaryIndex: null, controllers: [], titleController: null,
    displayTitleController: null, searchController: null,
    file: '', revision: '', route: '', dirty: false, previewTimer: null, renderGeneration: 0,
    publishPaths: [], job: null, legacyTitle: null, renderingRows: false, dictionaryGeneration: null,
    lineClipboard: null, verseClipboard: null, simplifiedTitleTimer: null, simplifiedTitleGeneration: 0,
    simplifiedAlternativeTimer: null, simplifiedAlternativeGeneration: 0, titlePinyinManual: false,
    visibleSongs: [], activeSongIndex: -1,
  };

  async function request(action, payload = {}) {
    const response = await fetch('/desktop-api/website-editor/' + action, {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(60000),
      headers: {'Content-Type': 'application/json', 'X-Tangliengim-Editor': token},
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) throw Object.assign(new Error(result.error || `HTTP ${response.status}`), result);
    return result;
  }
  function notice(message, error = false) {
    const node = $('songNotice'); node.textContent = message; node.hidden = !message;
    node.classList.toggle('error', error);
  }
  // A Hanri word given a reading the dictionary lacks may be added through the Dictionary Editor
  // (dictionary-word-prompt.js, shared with the Story Editor). The lyric edit is already applied.
  const wordPrompt = window.TangliengimDictionaryWordPrompt?.createWordPrompt({
    getEntries: () => state.dictionary, onDictionaryReloaded: () => loadDictionary(), notice,
    context: 'song', pendingHost: $('dictionaryPending'),
  }) || null;
  function markDirty() {
    if (state.renderingRows) return;
    state.dirty = true; $('songState').textContent = 'Unsaved';
  }
  function scheduleSimplifiedMandarinTitle() {
    clearTimeout(state.simplifiedTitleTimer);
    const generation = ++state.simplifiedTitleGeneration;
    const title = $('songMandarinTitle').value.trim();
    if (!title) {
      $('songMandarinSimplifiedTitle').value = '';
      return;
    }
    state.simplifiedTitleTimer = setTimeout(async () => {
      try {
        const result = await request('simplify-song-title', {title});
        if (generation !== state.simplifiedTitleGeneration) return;
        $('songMandarinSimplifiedTitle').value = result.title;
        markDirty();
      } catch (error) { notice(error.message, true); }
    }, 250);
  }
  function scheduleSimplifiedMandarinAlternativeTitle() {
    clearTimeout(state.simplifiedAlternativeTimer);
    const generation = ++state.simplifiedAlternativeGeneration;
    const title = $('songMandarinAlternativeTitle').value.trim();
    if (!title) {
      $('songMandarinAlternativeSimplifiedTitle').value = '';
      return;
    }
    state.simplifiedAlternativeTimer = setTimeout(async () => {
      try {
        const result = await request('simplify-song-title', {title});
        if (generation !== state.simplifiedAlternativeGeneration) return;
        $('songMandarinAlternativeSimplifiedTitle').value = result.title;
        markDirty();
      } catch (error) { notice(error.message, true); }
    }, 250);
  }
  function mandarinPinyin(value) {
    if (!window.pinyinPro?.pinyin) return '';
    return window.pinyinPro.pinyin(String(value || ''), {
      toneType: 'symbol', type: 'string', separator: ' ', traditional: true, nonZh: 'spaced',
    }).replace(/\s+([,.;:!?，。！？：；、])/gu, '$1').replace(/\s+/gu, ' ').trim();
  }
  function updateTitlePinyin({force = false} = {}) {
    if (!force && state.titlePinyinManual) return;
    $('songTitlePinyin').value = mandarinPinyin($('songTitle').value);
  }
  function updateTitleSystem({dirty = true} = {}) {
    const zhuyin = $('songTitleSystem').value === 'zhuyin';
    document.querySelectorAll('.tli-title-field').forEach(node => { node.hidden = zhuyin; });
    document.querySelectorAll('.zhuyin-title-field').forEach(node => { node.hidden = !zhuyin; });
    $('songTitleSource').required = !zhuyin;
    $('songTitle').required = zhuyin;
    $('songTitleZhuyin').required = zhuyin;
    $('songTitlePinyin').required = zhuyin;
    if (zhuyin) updateTitlePinyin();
    if (dirty) { state.legacyTitle = null; markDirty(); }
  }
  function setControllerText(controller, value) {
    controller.composer.setText(value, value.length);
    controller.updateControlFromComposer({allowCandidateMenu: false});
    controller.dismissCandidates(false);
  }
  function sourceToLyricPresentation(value) {
    const source = String(value || '');
    const hanri = [], hangul = [];
    let text = '', index = 0;
    while (index < source.length) {
      if (source[index] === '[') {
        const close = source.indexOf(']', index + 1);
        const inner = close >= 0 ? source.slice(index + 1, close) : '';
        const match = inner.match(/^([\p{Unified_Ideograph}\u3007]+)(.+)$/u);
        if (match) {
          const start = text.length;
          text += match[1];
          hanri.push({start, end: text.length, hanri: match[1], reading: match[2]});
          index = close + 1;
          continue;
        }
      }
      const unit = window.TangliengimImeCore.readingUnitAt(source, index);
      if (!unit) break;
      const start = text.length;
      text += unit.text;
      const tone = source[unit.end];
      if (unit.canCarryTone && window.TangliengimImeCore.isToneMark(tone)) {
        hangul.push({start, end: text.length, reading: `${unit.text}${tone}`});
        index = unit.end + 1;
      } else {
        index = unit.end;
      }
    }
    return {text, hanri, hangul};
  }
  function setLyricControllerSource(controller, source, {resolvedHanri = false} = {}) {
    const parsed = sourceToLyricPresentation(source);
    controller.rememberedHanriReadings = [];
    controller.rememberedHangulReadings = [];
    controller.composer.setText(parsed.text, parsed.text.length);
    controller.internalUpdate = true;
    controller.control.value = parsed.text;
    controller.control.setSelectionRange(parsed.text.length, parsed.text.length);
    controller.internalUpdate = false;
    controller.rememberedTextSnapshot = parsed.text;
    parsed.hanri.forEach(span => controller.rememberHanriReading(span.start, {
      hanri: span.hanri, reading: span.reading, readingBase: span.reading,
      kind: 'lexical', generatedCandidate: true, autoSandhi: resolvedHanri,
    }, parsed.text));
    parsed.hangul.forEach(span => controller.rememberHangulReading(
      span.start, span.end, span.reading, null, parsed.text, true
    ));
    controller.dismissCandidates(false);
  }
  function lyricControllerSource(controller) {
    const text = controller.control.value;
    const spans = [
      ...controller.getRememberedHanriReadings(text).map(span => ({...span, kind: 'hanri'})),
      ...controller.getRememberedHangulReadings(text).map(span => ({...span, kind: 'hangul'})),
    ].sort((left, right) => left.start - right.start || right.end - left.end);
    let source = '', cursor = 0;
    for (const span of spans) {
      if (span.start < cursor || span.end <= span.start || text.slice(span.start, span.end) !== (span.hanri || span.hangul)) continue;
      source += text.slice(cursor, span.start);
      source += span.kind === 'hanri' ? `[${span.hanri}${span.reading}]` : span.reading;
      cursor = span.end;
    }
    return source + text.slice(cursor);
  }
  function hasFollowingLyricUnit(text, index) {
    if (index >= text.length) return false;
    return !/[\s,.!?:;，。！？：；、’'“”()「」『』…‧~]/u.test(text[index]);
  }
  function resolvedRubyReading(reading) {
    // An unmarked syllable before a trailing hyphen (older songs: 믕-) is already the sandhied
    // tone 3. A mark before the hyphen (재ˉ-) is a citation tone and still takes sandhi.
    if (/-$/u.test(reading) && !/[1-5ˆˋˊˉꞈˎˏˍ`]-$/u.test(reading)) return reading;
    return window.TangliengimImeCore.citationReadingToTaipeiSandhi(reading);
  }
  // The ruby row always shows tone marks (ˆ ˋ ˊ ˉ, tone 3 unmarked), never tone digits.
  // Readings may be stored either way; the renderer reads both the same.
  const RUBY_TONE_MARKS = {1: 'ˆ', 2: 'ˋ', 3: '', 4: 'ˊ', 5: 'ˉ'};  // as in web-ime-core
  function toneMarksForDisplay(reading) {
    const marks = RUBY_TONE_MARKS;
    return String(reading || '').replace(
      /([가-힣ᄀ-ᇿꥠ-꥿ힰ-퟿])([1-5])/gu,
      (_match, unit, tone) => unit + (marks[tone] ?? tone),
    );
  }
  function lyricRubyPresentation(controller, {resolveSandhi = true} = {}) {
    const text = controller.control.value;
    const spans = controller.getRememberedHanriReadings(text)
      .sort((left, right) => left.start - right.start || left.end - right.end);
    const segments = [];
    // Bare Hangul shows its tone too (릐ˋ), the same tone the mark drawn above it in the lyric box
    // shows, so Hangul and Hanri readings look alike in this row. Only Hanri readings are edited here.
    const hangulTones = new Map((controller.lyricToneRenderer?.resolvedHangulToneSpans(text) || [])
      .map(span => [span.start, span]));
    const plain = (from, to) => {
      let out = '';
      for (let index = from; index < to;) {
        const span = hangulTones.get(index);
        if (span && span.end <= to) { out += toneMarksForDisplay(span.reading); index = span.end; continue; }
        out += text[index]; index += 1;
      }
      return out;
    };
    let value = '', cursor = 0;
    for (const span of spans) {
      if (span.start < cursor || span.end <= span.start || text.slice(span.start, span.end) !== span.hanri) continue;
      value += plain(cursor, span.start);
      const start = value.length;
      const preserveTone = controller === state.titleController && span.autoSandhi;
      value += toneMarksForDisplay(resolveSandhi && !preserveTone && hasFollowingLyricUnit(text, span.end)
        ? resolvedRubyReading(span.reading)
        : span.reading);
      segments.push({start, end: value.length, span});
      cursor = span.end;
    }
    return {value: value + plain(cursor, text.length), segments};
  }
  function hangulReadingUnits(reading) {
    const source = String(reading || '').trim();
    const units = [];
    let index = 0;
    while (index < source.length) {
      if (/\s/u.test(source[index])) { index += 1; continue; }
      const unit = window.TangliengimImeCore.readingUnitAt(source, index);
      if (!unit?.canCarryTone) return [];
      let end = unit.end;
      if (window.TangliengimImeCore.isToneMark(source[end])) end += 1;
      units.push(source.slice(index, end));
      index = end;
    }
    return units;
  }
  function titleRubyFromController(controller, {resolveSandhi = true} = {}) {
    const text = controller.control.value;
    const readings = [];
    const spans = controller.getRememberedHanriReadings(text)
      .sort((left, right) => left.start - right.start || left.end - right.end);
    for (const span of spans) {
      const characters = [...span.hanri];
      const units = hangulReadingUnits(span.reading);
      if (units.length !== characters.length) return '';
      // Dictionary words already carry their internal sandhi. Only their final syllable
      // can take sandhi when the next unit is joined to the word.
      if (resolveSandhi && !span.autoSandhi && hasFollowingLyricUnit(text, span.end)) {
        units[units.length - 1] = resolvedRubyReading(units.at(-1));
      }
      readings.push(...units.map(toneMarksForDisplay));
    }
    return readings.join(' ');
  }
  function syncTitleTliRuby({resolveSandhi = true} = {}) {
    if (!state.titleController) return;
    $('songTitleTliRuby').value = titleRubyFromController(state.titleController, {resolveSandhi});
  }
  // The TLI title is one field laid out like a lyric line (song-editor.html): tone marks are drawn
  // above bare Hangul and the Hanri readings are edited in the row above. The plain title and the
  // per-character title ruby are filled from it.
  function refreshTitleField() {
    const controller = state.titleController;
    if (!controller) return;
    renderLyricAnnotations(controller);
    syncLyricRubyInput(controller);
    syncTitleTliRuby();
    if ($('songTitleSystem').value === 'tli') $('songTitle').value = titleTextFromController(controller);
  }
  // A bare Hangul syllable keeps the tone the editor shows for it, written into the title source,
  // so the site's title heading draws the same mark above it as the editor does.
  function fixTitleHangulTones(controller) {
    const text = controller.control.value;
    const remembered = controller.getRememberedHangulReadings(text);
    for (const span of controller.lyricToneRenderer?.resolvedHangulToneSpans(text) || []) {
      if (remembered.some(item => item.start <= span.start && span.end <= item.end)) continue;
      if (/3$/u.test(span.reading)) continue; // tone 3 is unmarked
      controller.rememberHangulReading(span.start, span.end, span.reading, null, text, true);
    }
  }
  // What a draft stores for the title. With a TLI title, each bare Hangul syllable keeps the tone
  // shown for it, in both the source and the plain title (the server checks the two agree).
  function titleForDraft() {
    if ($('songTitleSystem').value !== 'tli' || !state.titleController) return $('songTitle').value;
    fixTitleHangulTones(state.titleController);
    return ($('songTitle').value = titleTextFromController(state.titleController));
  }
  function titleSourceForDraft() {
    if ($('songTitleSystem').value === 'tli' && state.titleController) fixTitleHangulTones(state.titleController);
    return lyricControllerSource(state.titleController);
  }
  // The plain title as stored: the title text, with each bare Hangul syllable's tone as a mark
  // after it (릐ˋ), as older song titles are written. Tone 3 is unmarked.
  function titleTextFromController(controller) {
    const text = controller.control.value;
    const spans = controller.getRememberedHangulReadings(text)
      .sort((left, right) => left.start - right.start || right.end - left.end);
    const upper = {'ꞈ': 'ˆ', 'ˎ': 'ˋ', 'ˏ': 'ˊ', 'ˍ': 'ˉ'};
    let title = '', cursor = 0;
    for (const span of spans) {
      if (span.start < cursor || text.slice(span.start, span.end) !== span.hangul) continue;
      title += text.slice(cursor, span.start) +
        toneMarksForDisplay(span.reading).replace(/[ꞈˎˏˍ]/gu, mark => upper[mark]);
      cursor = span.end;
    }
    return title + text.slice(cursor);
  }
  function syncLyricRubyInput(controller, selection = null) {
    const rubyInput = controller.control.closest('.lyric-input-wrap')?.querySelector('.lyric-ruby-input');
    if (!rubyInput) return;
    const presentation = lyricRubyPresentation(controller, {
      resolveSandhi: controller === state.titleController || document.activeElement !== rubyInput,
    });
    rubyInput.value = presentation.value;
    rubyInput.rubyPresentation = presentation;
    if (selection && document.activeElement === rubyInput) {
      const caret = Math.max(0, Math.min(presentation.value.length, selection.start));
      rubyInput.setSelectionRange(caret, caret);
    }
    rubyInput.imeController?.syncComposerFromControl();
  }
  function applyLyricRubyEdit(controller, rubyInput) {
    const previous = rubyInput.rubyPresentation || lyricRubyPresentation(controller);
    const before = previous.value;
    const after = rubyInput.value;
    if (before === after) return;

    let prefix = 0;
    while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix += 1;
    let suffix = 0;
    while (suffix < before.length - prefix && suffix < after.length - prefix &&
      before[before.length - 1 - suffix] === after[after.length - 1 - suffix]) suffix += 1;
    const oldEnd = before.length - suffix;
    const newEnd = after.length - suffix;
    const matchingSegments = previous.segments.filter(item => prefix >= item.start && oldEnd <= item.end);
    // A caret between adjacent ruby spans belongs to the span on its right.
    const segment = matchingSegments[matchingSegments.length - 1];
    if (!segment) {
      syncLyricRubyInput(controller);
      return;
    }

    const oldReading = before.slice(segment.start, segment.end);
    const replacement = after.slice(prefix, newEnd);
    const nextReading = oldReading.slice(0, prefix - segment.start) + replacement +
      oldReading.slice(oldEnd - segment.start);
    const text = controller.control.value;
    // Asked about when the row loses focus, not on every keystroke.
    rubyInput.editedSpans ??= new Map();
    if (nextReading) rubyInput.editedSpans.set(segment.span.start, {hanri: segment.span.hanri, start: segment.span.start, reading: nextReading});
    else rubyInput.editedSpans.delete(segment.span.start);
    if (nextReading) {
      controller.rememberHanriReading(segment.span.start, {
        ...(segment.span.entry || {}),
        hanri: segment.span.hanri,
        reading: nextReading,
        readingBase: nextReading,
        kind: segment.span.entry?.kind || 'lexical',
        generatedCandidate: true,
        autoSandhi: controller === state.titleController || segment.span.autoSandhi,
      }, text);
    } else {
      controller.rememberedHanriReadings = controller.rememberedHanriReadings.filter(item =>
        item.start !== segment.span.start || item.end !== segment.span.end
      );
      controller.rememberedTextSnapshot = text;
    }
    renderLyricAnnotations(controller);
    syncLyricRubyInput(controller, {start: segment.start + nextReading.length});
    markDirty();
  }
  // After a reading row loses focus, offer to add each edited word whose reading the dictionary lacks.
  // Lyric readings are stored as citation readings (the focused row shows them as stored) and the site
  // applies sandhi when it builds the page (auto_sandhi_song_source), so the typed reading is the
  // dictionary reading. The title is built without automatic sandhi and stores readings as heard, so
  // a title word followed by another unit is read back to its citation tone.
  function askAboutEditedReadings(controller, rubyInput) {
    const edited = rubyInput.editedSpans;
    if (!wordPrompt || !edited?.size) return;
    rubyInput.editedSpans = new Map();
    const text = controller.control.value;
    for (const span of [...edited.values()].sort((left, right) => left.start - right.start)) {
      const remembered = controller.findRememberedHanriEntry(text, span.start);
      if (!remembered || remembered.hanri !== span.hanri || remembered.reading !== span.reading) continue;
      const end = span.start + span.hanri.length;
      if (controller === state.titleController && hasFollowingLyricUnit(text, end)) {
        const citation = window.TangliengimDictionaryWordPrompt.citationReadingFromContext(span.reading, window.TangliengimImeCore);
        wordPrompt.ask({hanri: span.hanri, reading: span.reading, citation: citation.reading, ambiguous: citation.ambiguous, heard: true});
      } else {
        wordPrompt.ask({hanri: span.hanri, reading: span.reading, exact: controller !== state.titleController});
      }
    }
  }
  function syncLyricOverlayViewport(controller) {
    const overlay = controller.control.closest('.lyric-text-wrap')?.querySelector('.lyric-annotation-overlay');
    if (!overlay) return;
    overlay.style.width = `${controller.control.clientWidth}px`;
    overlay.style.height = `${controller.control.clientHeight}px`;
    const offset = `translate(${-controller.control.scrollLeft}px, ${-controller.control.scrollTop}px)`;
    for (const anchor of overlay.children) anchor.style.transform = offset;
  }
  function renderLyricAnnotations(controller) {
    const overlay = controller.control.closest('.lyric-text-wrap')?.querySelector('.lyric-annotation-overlay');
    if (!overlay) return;
    const text = controller.control.value;
    const tonesByStart = new Map(
      controller.getHangulToneReadingsForDisplay(text).map(span => [span.start, span])
    );
    for (const span of controller.lyricToneRenderer?.resolvedHangulToneSpans(text) || []) {
      tonesByStart.set(span.start, span);
    }
    overlay.replaceChildren(
      window.TangliengimImeCore.renderToneOverlayMarks(
        text, [...tonesByStart.values()], controller.control
      )
    );
    syncLyricOverlayViewport(controller);
  }
  function attachIme(control, menu, onUpdate = markDirty, options = {}) {
    const popup = window.TangliengimImeCore.createCandidatePopupPositioner({
      control, container: menu, boundary: control.parentElement,
    });
    const controller = window.TangliengimImeCore.createTextImeController({
      control, candidateContainer: menu, entries: state.dictionary,
      dictionaryIndex: state.dictionaryIndex, onUpdate, onCandidatesChanged: () => {
        popup.schedule();
        options.onCandidatesChanged?.();
      },
      enterBehavior: 'none', toneInputStyle: options.toneInputStyle || 'hidden',
      // Autocorrect is off where song text is entered, where a spelling the dictionary lacks is
      // not a slip. Only a search box asks for it.
      typoLayout: options.typoLayout || null,
    });
    state.controllers.push(controller);
    return controller;
  }
  function createLyricToneRenderer(controller) {
    const rememberedHangulAt = (text, index) => {
      const match = controller.findRememberedHangulEntryAt(text, index);
      if (!match) return null;
      return {...match, preserveTones: Boolean(match.entry?.autoSandhi)};
    };
    return window.TangliengimPhoneticOutput.createRenderer({
      imeCore: window.TangliengimImeCore,
      findHanriEntry: (text, index) => {
        if (controller.findRememberedHangulEntryAt(text, index)) return null;
        return controller.findRememberedHanriEntry(text, index) || state.dictionaryIndex?.findHanriEntry(
          text,
          index,
          Math.min(controller.nextRememberedHanriStart(text, index), controller.nextRememberedHangulStart(text, index))
        );
      },
      findHangulOverride: reading => state.dictionaryIndex?.findHangulOverride(reading),
      findHangulOverrideAt: (text, index) => rememberedHangulAt(text, index) ||
        state.dictionaryIndex?.findHangulOverrideAt(text, index, controller.nextRememberedHangulStart(text, index)),
      findRememberedHangulEntryAt: (text, index) => controller.findRememberedHangulEntryAt(text, index),
    });
  }
  function attachRubyIme(control, onUpdate) {
    const controller = window.TangliengimImeCore.createTextImeController({
      control,
      candidateContainer: null,
      entries: [],
      dictionaryIndex: null,
      onUpdate,
      enterBehavior: 'none',
      toneInputStyle: 'symbols',
    });
    state.controllers.push(controller);
    return controller;
  }
  function destroyLineControllers() {
    const retained = new Set([state.titleController, state.searchController].filter(Boolean));
    state.controllers.filter(controller => !retained.has(controller)).forEach(controller => controller.destroy?.());
    state.controllers = state.controllers.filter(controller => retained.has(controller));
  }

  function lineDrafts() {
    return [...$('lyricRows').children].map(row => row.dataset.kind === 'break'
      ? {kind: 'break'}
      : {
          kind: 'line',
          text: lyricControllerSource(row.querySelector('.lyric-input').imeController),
          grey: row.querySelector('.grey-input').checked,
          ...(row.querySelector('.lyric-reading-mode').value === 'pinyin'
            ? {pinyin: row.querySelector('.lyric-reading-input').value.trim()}
            : row.querySelector('.lyric-reading-mode').value === 'custom-lomari'
              ? {lomari: row.querySelector('.lyric-reading-input').value.trim()}
              : {}),
        });
  }
  function currentDraft() {
    return {
      version: 1,
      title: titleForDraft(),
      mandarinTitle: $('songMandarinTitle').value,
      mandarinSimplifiedTitle: $('songMandarinSimplifiedTitle').value,
      mandarinAlternativeTitle: $('songMandarinAlternativeTitle').value,
      mandarinAlternativeSimplifiedTitle: $('songMandarinAlternativeSimplifiedTitle').value,
      titleAnnotationSystem: $('songTitleSystem').value,
      titleSource: titleSourceForDraft(),
      titleTliRuby: $('songTitleTliRuby').value,
      titleZhuyin: $('songTitleZhuyin').value,
      titlePinyin: $('songTitlePinyin').value,
      videoUrl: $('songVideo').value,
      sound: $('songSound').value,
      moods: [$('songMood').value, $('songMood2').value].filter(Boolean),
      dialect: $('songDialect').value,
      singer: $('songSinger').value,
      lyrics: lineDrafts(),
    };
  }
  function newButton(label, title, action) {
    const button = document.createElement('button'); button.type = 'button'; button.textContent = label; button.title = title;
    button.setAttribute('aria-label', title); button.onclick = action; return button;
  }
  function moveRow(row, direction) {
    const sibling = direction < 0 ? row.previousElementSibling : row.nextElementSibling;
    if (!sibling) return;
    if (direction < 0) row.parentElement.insertBefore(row, sibling);
    else row.parentElement.insertBefore(sibling, row);
    renumberRows(); markDirty();
  }
  let draggedLine = null;
  function clearDragState() {
    $('lyricRows').querySelectorAll('.lyric-row').forEach(row => {
      row.classList.remove('dragging', 'drop-before', 'drop-after');
    });
    draggedLine = null;
  }
  function dragLineOver(event, row) {
    if (!draggedLine || row === draggedLine) return;
    event.preventDefault();
    const bounds = row.getBoundingClientRect();
    const after = event.clientY >= bounds.top + bounds.height / 2;
    $('lyricRows').querySelectorAll('.lyric-row').forEach(item => item.classList.remove('drop-before', 'drop-after'));
    row.classList.add(after ? 'drop-after' : 'drop-before');
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  }
  function dropLine(event, row) {
    if (!draggedLine || row === draggedLine) return clearDragState();
    event.preventDefault();
    const after = row.classList.contains('drop-after');
    $('lyricRows').insertBefore(draggedLine, after ? row.nextElementSibling : row);
    const moved = draggedLine;
    clearDragState();
    selectLineRow(moved);
    renumberRows();
    markDirty();
  }
  function selectLineRow(row) {
    $('lyricRows').querySelectorAll('.lyric-row.selected').forEach(item => {
      item.classList.remove('selected');
      item.setAttribute('aria-selected', 'false');
    });
    if (!row?.isConnected) return;
    row.classList.add('selected');
    row.setAttribute('aria-selected', 'true');
  }
  function removeRow(row) {
    row.remove();
    if (!$('lyricRows').querySelector('.lyric-row')) addLineRow({kind: 'line', text: '', grey: false});
    renumberRows(); markDirty();
  }
  function updateLinePasteButtons() {
    $('lyricRows').querySelectorAll('.line-paste-button').forEach(button => {
      button.disabled = !state.lineClipboard;
    });
  }
  // One lyric row as draft data: its TLI source (readings and tones), grey-out and reading mode.
  function lineItem(row) {
    const readingMode = row.querySelector('.lyric-reading-mode').value;
    const reading = row.querySelector('.lyric-reading-input').value;
    return {
      kind: 'line',
      text: lyricControllerSource(row.querySelector('.lyric-input').imeController),
      grey: row.querySelector('.grey-input').checked,
      ...(readingMode === 'pinyin' ? {pinyin: reading}
        : readingMode === 'custom-lomari' ? {lomari: reading} : {}),
    };
  }
  // The lyric rows of the verse a row belongs to: the lines between the verse breaks around it.
  function verseRows(row) {
    let first = row;
    while (first.previousElementSibling?.dataset.kind === 'line') first = first.previousElementSibling;
    const rows = [];
    for (let item = first; item?.dataset.kind === 'line'; item = item.nextElementSibling) rows.push(item);
    return rows;
  }
  function updateVersePasteButtons() {
    document.querySelectorAll('.verse-paste-button').forEach(button => {
      button.disabled = !state.verseClipboard;
    });
  }
  function copyVerse(row) {
    const rows = verseRows(row);
    state.verseClipboard = rows.map(lineItem);
    updateVersePasteButtons();
    notice(`Verse copied (${rows.length} ${rows.length === 1 ? 'line' : 'lines'}). Use Paste verse on the verse you want to replace.`);
    const systemClipboardWrite = navigator.clipboard?.writeText?.(state.verseClipboard.map(item => item.text).join('\n'));
    systemClipboardWrite?.catch(() => {});
  }
  // Paste the copied verse over a verse, as Paste line does over a line: its lines are replaced.
  function pasteVerse(row) {
    if (!state.verseClipboard?.length) return;
    const old = verseRows(row);
    const before = old[old.length - 1].nextElementSibling;
    old.forEach(item => item.remove());
    const rows = state.verseClipboard.map(item => addLineRow({...item}, before));
    updateLinePasteButtons();
    renumberRows();
    selectLineRow(rows[0]);
    rows[0].scrollIntoView({block: 'nearest'});
    markDirty();
    notice(`Verse pasted (${rows.length} ${rows.length === 1 ? 'line' : 'lines'}).`);
  }
  // Copy verse and Paste verse sit at the top right of each verse (on its first line), and move
  // with it when lines or verse breaks change.
  function updateVerseTools() {
    const container = $('lyricRows');
    container.querySelectorAll('.verse-tools').forEach(tools => tools.remove());
    container.querySelectorAll('.lyric-row.verse-start').forEach(row => row.classList.remove('verse-start'));
    [...container.children].forEach(row => {
      if (row.dataset.kind !== 'line' || row.previousElementSibling?.dataset.kind === 'line') return;
      row.classList.add('verse-start');
      const tools = document.createElement('span'); tools.className = 'verse-tools';
      const copy = newButton('Copy verse', 'Copy every line of this verse', () => copyVerse(row));
      const paste = newButton('Paste verse', 'Replace this verse with the copied verse', () => pasteVerse(row));
      paste.className = 'verse-paste-button';
      paste.disabled = !state.verseClipboard;
      tools.append(copy, paste);
      row.append(tools);
    });
  }
  function copyRow(row) {
    state.lineClipboard = lineItem(row);
    updateLinePasteButtons();
    notice('Line copied. Use Paste on the line you want to replace.');
    const systemClipboardWrite = navigator.clipboard?.writeText?.(state.lineClipboard.text);
    systemClipboardWrite?.catch(() => {});
  }
  function pasteRow(row) {
    if (!state.lineClipboard) return;
    const input = row.querySelector('.lyric-input');
    const controller = input.imeController;
    setLyricControllerSource(controller, state.lineClipboard.text);
    row.querySelector('.grey-input').checked = state.lineClipboard.grey;
    const readingMode = row.querySelector('.lyric-reading-mode');
    readingMode.value = Object.hasOwn(state.lineClipboard, 'pinyin')
      ? 'pinyin'
      : Object.hasOwn(state.lineClipboard, 'lomari') ? 'custom-lomari' : 'auto-lomari';
    row.readingValues = {
      pinyin: state.lineClipboard.pinyin || '',
      customLomari: state.lineClipboard.lomari || '',
    };
    row.pinyinAuto = !state.lineClipboard.pinyin;
    updateLineReadingMode(row);
    renderLyricAnnotations(controller);
    syncLyricRubyInput(controller);
    selectLineRow(row);
    markDirty();
    input.focus();
  }
  function updateLineReadingMode(row) {
    const mode = row.querySelector('.lyric-reading-mode').value;
    const pinyinMode = mode === 'pinyin';
    const manualMode = pinyinMode || mode === 'custom-lomari';
    row.classList.toggle('pinyin-line', pinyinMode);
    row.querySelector('.lyric-ruby-input').hidden = pinyinMode;
    const readingInput = row.querySelector('.lyric-reading-input');
    readingInput.hidden = !manualMode;
    readingInput.placeholder = pinyinMode ? 'Pinyin' : 'Custom Lomari / mixed romanisation';
    readingInput.setAttribute('aria-label', pinyinMode ? 'Mandarin Pinyin' : 'Custom Lomari or mixed romanisation');
    const input = row.querySelector('.lyric-input');
    input.setAttribute('aria-label', pinyinMode ? 'Mandarin lyric line' : 'TLI lyric line');
    if (mode === 'custom-lomari' && !row.readingValues.customLomari && input.imeController?.lyricToneRenderer) {
      row.readingValues.customLomari = input.imeController.lyricToneRenderer.render(input.value);
    }
    if (pinyinMode && !row.readingValues.pinyin) {
      row.readingValues.pinyin = mandarinPinyin(input.value);
      row.pinyinAuto = true;
    }
    readingInput.value = pinyinMode ? row.readingValues.pinyin : row.readingValues.customLomari;
  }
  function addLineRow(item = {kind: 'line', text: '', grey: false}, before = null) {
    const row = document.createElement('div'); row.className = 'lyric-row'; row.dataset.kind = 'line';
    row.readingValues = {pinyin: item.pinyin || '', customLomari: item.lomari || ''};
    row.pinyinAuto = !item.pinyin;
    row.setAttribute('aria-selected', 'false');
    row.addEventListener('pointerdown', () => selectLineRow(row));
    row.addEventListener('focusin', () => selectLineRow(row));
    row.addEventListener('dragover', event => dragLineOver(event, row));
    row.addEventListener('drop', event => dropLine(event, row));
    const number = document.createElement('span'); number.className = 'lyric-row-number';
    const wrap = document.createElement('span'); wrap.className = 'lyric-input-wrap';
    const rubyInput = document.createElement('input'); rubyInput.className = 'lyric-ruby-input'; rubyInput.type = 'text';
    rubyInput.autocomplete = 'off'; rubyInput.spellcheck = false; rubyInput.setAttribute('aria-label', 'Editable ruby readings');
    rubyInput.placeholder = 'Ruby readings (editable)';
    rubyInput.title = 'Edit the Hangul readings above their matching lyric text';
    const readingInput = document.createElement('input'); readingInput.className = 'lyric-reading-input'; readingInput.type = 'text';
    readingInput.autocomplete = 'off'; readingInput.spellcheck = false;
    readingInput.oninput = () => {
      if (readingMode.value === 'pinyin') {
        row.readingValues.pinyin = readingInput.value;
        row.pinyinAuto = false;
      }
      else if (readingMode.value === 'custom-lomari') row.readingValues.customLomari = readingInput.value;
      markDirty();
    };
    const textWrap = document.createElement('span'); textWrap.className = 'lyric-text-wrap';
    const input = document.createElement('input'); input.className = 'lyric-input'; input.type = 'text';
    input.autocomplete = 'off'; input.spellcheck = false; input.setAttribute('aria-label', 'TLI lyric line');
    const menu = document.createElement('span'); menu.className = 'hanri-candidate-menu'; menu.role = 'listbox'; menu.hidden = true;
    const overlay = document.createElement('span'); overlay.className = 'lyric-annotation-overlay'; overlay.setAttribute('aria-hidden', 'true');
    textWrap.append(input, overlay, menu);
    wrap.append(rubyInput, readingInput, textWrap);
    const readingMode = document.createElement('select');
    readingMode.className = 'lyric-reading-mode';
    readingMode.setAttribute('aria-label', 'Lyric reading system');
    readingMode.append(
      new Option('TLI (automatic Lomari)', 'auto-lomari'),
      new Option('TLI (custom Lomari)', 'custom-lomari'),
      new Option('Mandarin (Pinyin)', 'pinyin'),
    );
    readingMode.value = Object.hasOwn(item, 'pinyin')
      ? 'pinyin'
      : Object.hasOwn(item, 'lomari') ? 'custom-lomari' : 'auto-lomari';
    readingMode.onchange = () => { updateLineReadingMode(row); markDirty(); };
    const grey = document.createElement('label'); grey.className = 'grey-toggle';
    const check = document.createElement('input'); check.type = 'checkbox'; check.className = 'grey-input'; check.checked = Boolean(item.grey);
    check.onchange = markDirty; grey.append(check, document.createTextNode('Grey out'));
    const tools = document.createElement('span'); tools.className = 'line-tools';
    const dragHandle = newButton('⠿', 'Drag line to reorder', () => {});
    dragHandle.className = 'line-drag-handle'; dragHandle.draggable = true;
    dragHandle.addEventListener('dragstart', event => {
      draggedLine = row;
      selectLineRow(row);
      row.classList.add('dragging');
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', 'lyric-line');
      }
    });
    dragHandle.addEventListener('dragend', clearDragState);
    const pasteButton = newButton('⇲', 'Paste copied line over this line', () => pasteRow(row));
    pasteButton.className = 'line-paste-button';
    pasteButton.disabled = !state.lineClipboard;
    tools.append(
      dragHandle,
      newButton('↑', 'Move line up', () => moveRow(row, -1)),
      newButton('↓', 'Move line down', () => moveRow(row, 1)),
      newButton('⧉', 'Copy line', () => copyRow(row)),
      pasteButton,
      newButton('↵', 'Insert verse break above', () => addBreakRow(row)),
      newButton('×', 'Remove line', () => removeRow(row)),
    );
    const options = document.createElement('span'); options.className = 'line-options';
    options.append(readingMode, grey);
    row.append(number, wrap, options, tools);
    if (before) $('lyricRows').insertBefore(row, before); else $('lyricRows').append(row);
    let controller;
    controller = attachIme(input, menu, () => {
      renderLyricAnnotations(controller);
      syncLyricRubyInput(controller);
      if (readingMode.value === 'pinyin' && row.pinyinAuto) {
        row.readingValues.pinyin = mandarinPinyin(input.value);
        readingInput.value = row.readingValues.pinyin;
      }
      markDirty();
    });
    controller.lyricToneRenderer = createLyricToneRenderer(controller);
    input.imeController = controller;
    const rubyController = attachRubyIme(rubyInput, () => applyLyricRubyEdit(controller, rubyInput));
    rubyInput.imeController = rubyController;
    rubyInput.addEventListener('focus', () => syncLyricRubyInput(controller));
    rubyInput.addEventListener('blur', () => { syncLyricRubyInput(controller); askAboutEditedReadings(controller, rubyInput); });
    setLyricControllerSource(controller, item.text || '');
    renderLyricAnnotations(controller);
    syncLyricRubyInput(controller);
    input.addEventListener('scroll', () => syncLyricOverlayViewport(controller));
    updateLineReadingMode(row);
    renumberRows();
    return row;
  }
  function addBreakRow(before = null) {
    const row = document.createElement('div'); row.className = 'verse-break'; row.dataset.kind = 'break';
    row.append(document.createTextNode('Verse break'), newButton('×', 'Remove verse break', () => removeRow(row)));
    if (before) $('lyricRows').insertBefore(row, before); else $('lyricRows').append(row);
    updateVerseTools();
    markDirty();
  }
  function renumberRows() {
    updateVerseTools();
    let line = 0;
    [...$('lyricRows').children].forEach(row => {
      if (row.dataset.kind === 'line') row.querySelector('.lyric-row-number').textContent = String(++line).padStart(2, '0');
    });
    $('lineCount').textContent = `${line} ${line === 1 ? 'line' : 'lines'}`;
  }
  function renderRows(lyrics) {
    destroyLineControllers(); $('lyricRows').replaceChildren();
    state.renderingRows = true;
    try {
      (lyrics?.length ? lyrics : [{kind: 'line', text: '', grey: false}]).forEach(item => {
        if (item.kind === 'break') addBreakRow(); else addLineRow(item);
      });
    } finally {
      state.renderingRows = false;
    }
    state.dirty = false; $('songState').textContent = state.file ? 'Saved source loaded' : 'New song';
  }

  function previewDocument(body, titleHtml) {
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><base href="/"><link rel="stylesheet" href="/shared/web-title-reading.css"><link rel="stylesheet" href="/preview-assets/site.css"></head><body class="content-songs"><main class="content-shell content-songs"><h1 class="title-reading">${titleHtml}</h1><article class="imported-content">${body}</article></main><script src="/shared/web-ime-core.js"><\/script><script src="/preview-assets/site.js"><\/script></body></html>`;
  }
  async function renderPreview({loud = false} = {}) {
    const generation = ++state.renderGeneration;
    try {
      const result = await request('render-song', {
        draft: currentDraft(), route: state.route, followsOriginal: state.followsOriginal,
      });
      if (generation !== state.renderGeneration) return null;
      $('songPreview').srcdoc = previewDocument(result.previewBody, result.titleHtml);
      $('songRoute').value = result.route;
      if (loud) notice('Preview refreshed from structured song data.');
      return result;
    } catch (error) {
      if (generation !== state.renderGeneration) return null;
      if (loud) notice(error.message, true);
      return null;
    }
  }
  function schedulePreview() {
    clearTimeout(state.previewTimer);
    state.previewTimer = setTimeout(() => renderPreview(), 450);
  }
  // A version tab follows its original's sound, moods and dialect: only its singer is its own.
  function setFollowsOriginal(follows) {
    state.followsOriginal = Boolean(follows);
    for (const id of ['songSound', 'songMood', 'songMood2', 'songDialect']) $(id).disabled = state.followsOriginal;
    $('songFollowsNote').hidden = !state.followsOriginal;
  }
  function fillClassificationSelects(snapshot) {
    const fill = (id, rows, placeholder) => $(id).replaceChildren(
      new Option(placeholder, ''), ...rows.map(row => new Option(row.label, row.id)));
    fill('songSound', snapshot.sounds, 'Choose a sound');
    fill('songMood', snapshot.moods, 'Choose a mood');
    fill('songMood2', snapshot.moods, 'None');
  }
  function setDraft(draft, {file = '', revision = '', route = '', followsOriginal = false} = {}) {
    state.file = file; state.revision = revision; state.route = route; state.publishPaths = [];
    setFollowsOriginal(followsOriginal);
    state.legacyTitle = draft.legacyTitle || null;
    setControllerText(state.displayTitleController, draft.title || '');
    $('songMandarinTitle').value = draft.mandarinTitle || '';
    $('songMandarinSimplifiedTitle').value = draft.mandarinSimplifiedTitle || '';
    $('songMandarinAlternativeTitle').value = draft.mandarinAlternativeTitle || '';
    $('songMandarinAlternativeSimplifiedTitle').value = draft.mandarinAlternativeSimplifiedTitle || '';
    // The saved title source stores the tones shown in the title, not citation tones.
    setLyricControllerSource(state.titleController, draft.titleSource || draft.title || '', {resolvedHanri: true});
    $('songTitleTliRuby').value = draft.titleTliRuby || titleRubyFromController(
      state.titleController, {resolveSandhi: false}
    );
    renderLyricAnnotations(state.titleController);
    syncLyricRubyInput(state.titleController);
    $('songTitleSystem').value = draft.titleAnnotationSystem ||
      (draft.legacyTitle?.segments?.some(segment => segment.system === 'bopomofo') ? 'zhuyin' : 'tli');
    $('songTitleZhuyin').value = draft.titleZhuyin || (draft.legacyTitle?.segments || [])
      .filter(segment => segment.system === 'bopomofo').map(segment => segment.reading).join(' ');
    $('songTitlePinyin').value = draft.titlePinyin || '';
    state.titlePinyinManual = Boolean(draft.titlePinyin);
    updateTitleSystem({dirty: false});
    $('songVideo').value = draft.videoUrl || '';
    $('songSound').value = draft.sound || '';
    $('songMood').value = (draft.moods || [])[0] || '';
    $('songMood2').value = (draft.moods || [])[1] || '';
    $('songDialect').value = draft.dialect || '';
    $('songSinger').value = draft.singer || '';
    $('songRoute').value = route || '';
    renderRows(draft.lyrics);
    $('openSong').hidden = !route; $('openSong').href = route ? '/preview-site' + route : '';
    renderSongList(); schedulePreview();
  }
  function newSong() {
    if (state.dirty && !confirm('Discard this unsaved song draft?')) return;
    setDraft({title: '', mandarinTitle: '', mandarinSimplifiedTitle: '', mandarinAlternativeTitle: '',
      mandarinAlternativeSimplifiedTitle: '', titleAnnotationSystem: 'tli', titleSource: '', titleZhuyin: '',
      titleTliRuby: '', titlePinyin: '', videoUrl: '', sound: '', moods: [], dialect: '', singer: '',
      lyrics: [{kind:'line', text:'', grey:false}]});
    ($('songTitleSystem').value === 'zhuyin' ? $('songTitle') : $('songTitleSource')).focus();
  }
  async function openSong(file) {
    if (state.dirty && !confirm('Discard this unsaved song draft?')) return;
    try {
      const result = await request('song-editor-song', {file});
      setDraft(result.draft, result);
      const converted = result.convertedReadings
        ? ` ${result.convertedReadings} older hyphenated reading${result.convertedReadings === 1 ? ' was' : 's were'} given ${result.convertedReadings === 1 ? 'its' : 'their'} dictionary tone; save to keep.`
        : '';
      notice((result.imported
        ? `Loaded ${result.draft.title}. Existing ruby lyrics were imported and are now editable.`
        : `Loaded ${result.draft.title}.`) + converted);
    } catch (error) { notice(error.message, true); }
  }
  function renderSongList() {
    const searchKey = value => String(value || '').normalize('NFKD').toLocaleLowerCase()
      .replace(/[\u0300-\u036fˆˋˊˉˇꞈˎˏˍ`’'\s\-1-5\[\]()]/gu, '');
    const query = searchKey($('songFilter').value);
    const songs = state.snapshot.songs.filter(song => !query || searchKey(song.searchText || `${song.title} ${song.route}`).includes(query));
    state.visibleSongs = songs;
    state.activeSongIndex = -1;
    if (!query) {
      $('songList').replaceChildren();
      setSongListOpen(false);
      return;
    }
    if (!songs.length) {
      const empty = document.createElement('div'); empty.className = 'song-list-empty';
      empty.textContent = state.snapshot.songs.length ? 'No matching songs.' : 'Songs created here will appear in this list.';
      $('songList').replaceChildren(empty);
      setSongListOpen($('songFilterCandidates').hidden);
      return;
    }
    $('songList').replaceChildren(...songs.map((song, index) => {
      const button = document.createElement('button'); button.type = 'button';
      button.classList.toggle('current-song', song.file === state.file);
      button.setAttribute('role', 'option'); button.setAttribute('aria-selected', 'false');
      // Tone marks on bare Hangul are drawn above it, as on the site (web-title-reading.css).
      const title = document.createElement('span'); title.className = 'title-reading';
      title.append(window.TangliengimImeCore.renderToneMarkedReading(song.title));
      const route = document.createElement('small'); route.textContent = song.route;
      const mode = document.createElement('small'); mode.className = 'song-record-kind';
      mode.textContent = song.editable ? 'Editable song' : 'Existing song';
      button.append(title, route, mode);
      button.onmousedown = event => event.preventDefault();
      button.onmousemove = () => highlightSong(index);
      button.onclick = () => { setSongListOpen(false); openSong(song.file); };
      return button;
    }));
    setSongListOpen($('songFilterCandidates').hidden);
  }
  function setSongListOpen(open) {
    $('songList').hidden = !open;
    $('songFilter').setAttribute('aria-expanded', String(open));
  }
  function highlightSong(index) {
    if (!state.visibleSongs.length) return;
    state.activeSongIndex = (index + state.visibleSongs.length) % state.visibleSongs.length;
    [...$('songList').querySelectorAll('button')].forEach((item, itemIndex) => {
      const active = itemIndex === state.activeSongIndex;
      item.classList.toggle('active', active);
      item.setAttribute('aria-selected', String(active));
    });
    $('songList').querySelectorAll('button')[state.activeSongIndex]?.scrollIntoView?.({block: 'nearest'});
  }
  async function refreshSnapshot() {
    state.snapshot = await request('song-editor-snapshot');
    const chosen = ['songSound', 'songMood', 'songMood2'].map(id => $(id).value);
    fillClassificationSelects(state.snapshot);
    ['songSound', 'songMood', 'songMood2'].forEach((id, index) => { $(id).value = chosen[index]; });
    renderSongList();
  }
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
      notice(job.message || 'Refreshing dictionary...');
      await new Promise(resolve => setTimeout(resolve, 250));
    }
  }
  async function loadDictionary({announce = false} = {}) {
    const button = $('refreshSongDictionary');
    button.disabled = true;
    try {
      if (announce) await waitForPendingDictionaryJob();
      const response = await fetch('/public/data/hokkien-hanri-dict.json', {cache:'no-store'});
      if (!response.ok) throw new Error('Dictionary could not load.');
      const dictionary = await response.json();
      state.dictionary = dictionary.entries || [];
      state.dictionaryIndex = window.TangliengimImeCore.createDictionaryIndex(state.dictionary);
      state.controllers.forEach(controller => controller.setEntries(state.dictionary, state.dictionaryIndex));
      state.controllers.forEach(controller => {
        if (controller.control.classList.contains('lyric-input')) renderLyricAnnotations(controller);
      });
      if (announce) notice('Dictionary refreshed for song search, title, and lyrics.');
    } catch (error) {
      notice(error.message, true);
      throw error;
    } finally {
      button.disabled = false;
    }
  }
  async function refreshDictionaryIfChanged() {
    try {
      const response = await fetch('/desktop-api/status', {cache:'no-store'});
      const status = await response.json();
      if (state.dictionaryGeneration === null) state.dictionaryGeneration = status.dictionaryGeneration;
      else if (state.dictionaryGeneration !== status.dictionaryGeneration) {
        state.dictionaryGeneration = status.dictionaryGeneration;
        await loadDictionary();
      }
    } catch (_error) { /* Manual refresh remains available. */ }
  }
  async function saveSong({quiet = false} = {}) {
    const preview = await renderPreview({loud: !quiet});
    if (!preview) throw new Error('Fix the song fields before saving.');
    const result = await request('save-song', {
      file: state.file, revision: state.revision,
      urlRevision: state.snapshot.urlRevision,
      manifestRevision: state.snapshot.manifestRevision,
      draft: currentDraft(),
    });
    state.file = result.file; state.revision = result.revision; state.route = result.route;
    state.publishPaths = result.publishPaths; state.dirty = false;
    state.snapshot.urlRevision = result.urlRevision;
    state.snapshot.manifestRevision = result.manifestRevision;
    const listed = state.snapshot.songs.find(song => song.file === result.file);
    if (listed) Object.assign(listed, {
      title: result.draft.title, route: result.route, revision: result.revision, editable: true,
      searchText: `${result.draft.title} ${result.draft.mandarinTitle} ${result.draft.mandarinSimplifiedTitle} ${result.draft.mandarinAlternativeTitle || ''} ${result.draft.mandarinAlternativeSimplifiedTitle || ''} ${result.route} ${result.draft.titleSource}`,
    });
    else state.snapshot.songs.unshift({
      file: result.file, title: result.draft.title, route: result.route, revision: result.revision,
      editable: true, searchText: `${result.draft.title} ${result.draft.mandarinTitle} ${result.draft.mandarinSimplifiedTitle} ${result.draft.mandarinAlternativeTitle || ''} ${result.draft.mandarinAlternativeSimplifiedTitle || ''} ${result.route} ${result.draft.titleSource}`,
    });
    $('songState').textContent = 'Saved locally';
    $('openSong').hidden = false; $('openSong').href = '/preview-site' + result.route;
    renderSongList();
    if (!quiet) notice(result.message);
    return result;
  }
  async function watchJob(identity) {
    $('publishProgress').hidden = false;
    while (state.job === identity) {
      const job = await request('job', {id: identity});
      $('publishStatus').textContent = job.message; $('publishLog').textContent = job.log || '';
      if (job.status === 'running') { await new Promise(resolve => setTimeout(resolve, 1200)); continue; }
      state.job = null;
      if (job.status === 'failed') throw new Error(job.message);
      notice(job.result.message); $('songState').textContent = 'Published'; return;
    }
  }
  async function publishSong() {
    if (state.job) return;
    try {
      const saved = await saveSong({quiet: true});
      const result = await request('publish-song', {paths: saved.publishPaths, title: saved.draft.title});
      state.job = result.job; await watchJob(result.job);
    } catch (error) { state.job = null; notice(error.message, true); $('publishStatus').textContent = error.message; }
  }

  async function init() {
    try {
      const [snapshot, dictionary] = await Promise.all([
        request('song-editor-snapshot'),
        fetch('/public/data/hokkien-hanri-dict.json', {cache:'no-cache'}).then(response => {
          if (!response.ok) throw new Error('Dictionary could not load.'); return response.json();
        }),
      ]);
      state.snapshot = snapshot; state.dictionary = dictionary.entries;
      state.dictionaryIndex = window.TangliengimImeCore.createDictionaryIndex(state.dictionary);
      fillClassificationSelects(snapshot);
      state.searchController = attachIme($('songFilter'), $('songFilterCandidates'), renderSongList, {
        typoLayout: 'physical',
        onCandidatesChanged: () => {
          if (!$('songFilterCandidates').hidden) setSongListOpen(false);
          else renderSongList();
        },
      });
      // The plain Song title box is shown only for Zhuyin titles. A TLI title is typed in the one TLI
      // title field, which fills this box; the box never writes back into it (doing so after a
      // song loads would replace the TLI title, readings and spacing with this plain copy).
      state.displayTitleController = attachIme($('songTitle'), $('songTitleCandidates'), () => {
        if ($('songTitleSystem').value === 'tli') return;
        state.legacyTitle = null;
        updateTitlePinyin();
        markDirty();
      }, {toneInputStyle: 'symbols'});
      // The TLI title works like a lyric line: tones typed after Hangul are kept out of the text and
      // drawn above it, and the readings row above edits the Hanri readings.
      state.titleController = attachIme($('songTitleSource'), $('titleCandidates'), () => {
        state.legacyTitle = null; refreshTitleField(); markDirty();
      });
      state.titleController.lyricToneRenderer = createLyricToneRenderer(state.titleController);
      $('songTitleSource').imeController = state.titleController;
      const titleRubyRow = $('songTitleRubyRow');
      titleRubyRow.imeController = attachRubyIme(titleRubyRow, () => {
        state.legacyTitle = null;
        applyLyricRubyEdit(state.titleController, titleRubyRow);
        syncTitleTliRuby();
        $('songTitle').value = titleTextFromController(state.titleController);
      });
      titleRubyRow.addEventListener('focus', () => syncLyricRubyInput(state.titleController));
      titleRubyRow.addEventListener('blur', () => {
        syncLyricRubyInput(state.titleController); askAboutEditedReadings(state.titleController, titleRubyRow);
      });
      $('songTitleSource').addEventListener('scroll', () => syncLyricOverlayViewport(state.titleController));
      await Promise.all([state.searchController.preferences.ready, state.displayTitleController.preferences.ready,
        state.titleController.preferences.ready]);
      newSong(); renderSongList();
      refreshDictionaryIfChanged();
      if (wordPrompt) wordPrompt.updatePending();
      else notice('Restart Tangliengim Editors to load the “Add to dictionary” prompt.', true);
    } catch (error) { notice(error.message, true); }
  }

  $('newSong').onclick = newSong;
  $('refreshSongDictionary').onclick = () => loadDictionary({announce: true}).catch(() => {});
  $('songFilter').addEventListener('input', renderSongList);
  $('songFilter').addEventListener('focus', renderSongList);
  // Match the Lyrics Timing Editor: keep focus in search while moving the active result.
  $('songFilter').addEventListener('keydown', event => {
    if (!$('songFilterCandidates').hidden || $('songList').hidden || event.defaultPrevented || event.isComposing) return;
    if (event.key === 'Tab') {
      event.preventDefault();
      highlightSong(state.activeSongIndex + (event.shiftKey ? -1 : 1));
    } else if (event.key === 'ArrowDown') {
      event.preventDefault(); highlightSong(state.activeSongIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      highlightSong(state.activeSongIndex < 0 ? state.visibleSongs.length - 1 : state.activeSongIndex - 1);
    } else if (event.key === 'Enter' && state.activeSongIndex >= 0) {
      event.preventDefault(); openSong(state.visibleSongs[state.activeSongIndex].file);
    } else if (event.key === 'Escape') {
      event.preventDefault(); setSongListOpen(false);
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!event.target.closest('.song-browser')) setSongListOpen(false);
  });
  $('addLine').onclick = () => {
    const selected = $('lyricRows').querySelector('.lyric-row.selected');
    const row = addLineRow(
      {kind: 'line', text: '', grey: false},
      selected?.nextElementSibling || null,
    );
    selectLineRow(row);
    markDirty();
    row.querySelector('.lyric-input').focus();
  };
  $('previewSong').onclick = () => renderPreview({loud:true});
  $('saveSong').onclick = () => saveSong().catch(error => notice(error.message, true));
  $('publishSong').onclick = publishSong;
  $('songMandarinTitle').oninput = () => { markDirty(); scheduleSimplifiedMandarinTitle(); };
  $('songMandarinSimplifiedTitle').oninput = markDirty;
  $('songMandarinAlternativeTitle').oninput = () => { markDirty(); scheduleSimplifiedMandarinAlternativeTitle(); };
  $('songMandarinAlternativeSimplifiedTitle').oninput = markDirty;
  $('regenerateMandarinSimplified').onclick = async () => {
    try {
      clearTimeout(state.simplifiedTitleTimer);
      const generation = ++state.simplifiedTitleGeneration;
      const result = await request('simplify-song-title', {title: $('songMandarinTitle').value});
      if (generation !== state.simplifiedTitleGeneration) return;
      $('songMandarinSimplifiedTitle').value = result.title;
      markDirty();
    } catch (error) { notice(error.message, true); }
  };
  $('regenerateMandarinAlternativeSimplified').onclick = async () => {
    try {
      clearTimeout(state.simplifiedAlternativeTimer);
      const generation = ++state.simplifiedAlternativeGeneration;
      const title = $('songMandarinAlternativeTitle').value.trim();
      if (!title) {
        $('songMandarinAlternativeSimplifiedTitle').value = '';
        markDirty();
        return;
      }
      const result = await request('simplify-song-title', {title});
      if (generation !== state.simplifiedAlternativeGeneration) return;
      $('songMandarinAlternativeSimplifiedTitle').value = result.title;
      markDirty();
    } catch (error) { notice(error.message, true); }
  };
  $('songTitleSystem').onchange = () => updateTitleSystem();
  $('songTitleTliRuby').oninput = () => { state.legacyTitle = null; markDirty(); };
  $('songTitleZhuyin').oninput = () => { state.legacyTitle = null; markDirty(); };
  $('songTitlePinyin').oninput = () => { state.titlePinyinManual = true; state.legacyTitle = null; markDirty(); };
  $('songVideo').oninput = markDirty;
  for (const id of ['songSound', 'songMood', 'songMood2', 'songDialect']) $(id).onchange = markDirty;
  $('songSinger').oninput = markDirty;
  window.addEventListener('resize', () => state.controllers.forEach(controller => {
    if (controller.control.classList.contains('lyric-input')) renderLyricAnnotations(controller);
  }));
  window.addEventListener('focus', refreshDictionaryIfChanged);
  window.addEventListener('beforeunload', event => { if (state.dirty || state.job) { event.preventDefault(); event.returnValue = ''; } });
  init();
})();
