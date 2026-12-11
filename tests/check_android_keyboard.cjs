// The Android keyboard page, run headless: Space and Enter convert to the first candidate
// (docs/ime-phrase-conversion-plan.md, 5.3), except that a typed tone keeps the text as typed,
// with the tone written as a mark. Keys are pressed as pointer events, and a stand-in
// for the Android host records what reaches the focused app.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const { loadDictionaryData } = require('../tools/dictionary_data.cjs');
const data = loadDictionaryData(path.join(root, 'public/data/hokkien-hanri-dict.json'));
const fixture = JSON.parse(read('tests/fixtures/phrase-conversion-cases.json'));

// A tap on a strip button, in the browser's order: the strip's capturing listeners, the
// button's own, then the strip's bubbling ones.
async function tapCandidate(strip, button) {
  const event = { target: { closest: () => button } };
  for (const listener of strip.captures.click || []) listener(event);
  for (const listener of button.listeners.click || []) listener(event);
  for (const listener of strip.listeners.click || []) listener(event);
  await new Promise(resolve => setImmediate(resolve));
}

// Enough of an element for the keyboard page and the IME's candidate strip.
function element() {
  const classes = new Set();
  const node = {
    value: '', textContent: '', selectionStart: 0, selectionEnd: 0, children: [], dataset: {},
    listeners: {}, captures: {}, parent: null,
    set className(value) { classes.clear(); for (const name of String(value).split(' ')) if (name) classes.add(name); },
    get className() { return [...classes].join(' '); },
    classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name),
      toggle(name, on = !classes.has(name)) { if (on) classes.add(name); else classes.delete(name); },
    },
    setAttribute() {}, focus() {}, setPointerCapture() {}, contains: () => false,
    addEventListener(name, listener, options) {
      const capture = options === true || Boolean(options?.capture);
      ((capture ? node.captures : node.listeners)[name] ||= []).push(listener);
    },
    setSelectionRange(start, end) { node.selectionStart = start; node.selectionEnd = end; },
    replaceChildren(...items) { node.children = []; node.append(...items); },
    append(...items) {
      for (const item of items) { if (typeof item === 'object') item.parent = node; node.children.push(item); }
    },
    after(item) {
      item.parent = node.parent;
      node.parent.children.splice(node.parent.children.indexOf(node) + 1, 0, item);
    },
    cloneNode() {
      const copy = element();
      copy.className = node.className;
      copy.textContent = node.textContent;
      copy.append(...node.children.map(child => (child.cloneNode ? child.cloneNode(true) : child)));
      return copy;
    },
    querySelectorAll(selector) {
      const name = selector.slice(1);
      return node.children.flatMap(child => (child.classList
        ? [...(child.classList.contains(name) ? [child] : []), ...child.querySelectorAll(selector)] : []));
    },
    querySelector(selector) { return node.querySelectorAll(selector)[0] || null; },
  };
  return node;
}

// appKeepsText: whether the stand-in app can say what is before its cursor.
async function loadKeyboard({ appKeepsText = false } = {}) {
  const sent = [];
  const app = { text: '' };
  const elements = new Map(['#buffer', '#candidates', '#keys', '#toolbar', '#settings-button', '#clipboard-button',
    '#back-button']
    .map(selector => [selector, element()]));
  const context = vm.createContext({
    console: { log() {} }, setTimeout, clearTimeout, queueMicrotask,
    document: {
      body: element(), addEventListener() {}, createElement: element, createDocumentFragment: element,
      createTextNode: text => ({ textContent: text }), querySelector: selector => elements.get(selector),
    },
    fetch: async () => ({ json: async () => data }),
  });
  context.window = context;
  context.TliHost = {
    setComposing: text => { app.composing = { text, cursor: text.length }; },
    setComposingAt: (text, cursor) => { app.composing = { text, cursor }; },
    enter: () => { sent.push('<enter>'); app.text += '\n'; },
    deleteBackward: () => { sent.push('<delete>'); app.text = app.text.slice(0, -1); },
    commit: text => { sent.push(text); app.text += text; }, showKeyboardPicker() {},
    // As TliKeyboardService does it: only while the app's text still ends with what was sent.
    revertLastCommit: (committed, typed) => {
      if (!app.text.endsWith(committed)) return false;
      sent.push('<revert>');
      app.text = app.text.slice(0, -committed.length);
      app.composing = { text: typed, cursor: typed.length };
      return true;
    },
    ...(appKeepsText ? { textBeforeCursor: () => app.text } : {}),
  };
  for (const file of ['shared/web-hangul-ime.js', 'shared/web-ime-core.js', 'shared/tli-keyboard-session.js']) {
    vm.runInContext(read(file), context);
  }
  let controller;
  const create = context.TangliengimImeCore.createTextImeController;
  context.TangliengimImeCore = { ...context.TangliengimImeCore,
    createTextImeController: options => (controller = create(options)) };
  vm.runInContext(read('android/keyboard/keyboard.js'), context);
  context.TliKeyboard.startField(false, true, false);
  await new Promise(resolve => setImmediate(resolve));

  const keys = elements.get('#keys');
  const tap = key => {
    const button = element();
    button.dataset.key = key;
    const event = { target: { closest: () => button }, preventDefault() {}, stopPropagation() {}, pointerId: 1 };
    for (const type of ['pointerdown', 'pointerup']) for (const listener of keys.listeners[type]) listener(event);
  };
  const strip = elements.get('#candidates');
  return { context, controller, sent, tap, strip, app, buffer: elements.get('#buffer'), elements, keys, host: context.TliHost };
}

// Once an apostrophe is typed, nothing becomes Hanri until a space, even after the keyboard has
// handed part of the text to the app by a tapped candidate or punctuation.
async function checkApostropheAcrossCommits(appKeepsText) {
  const { controller, tap, strip, app, buffer } = await loadKeyboard({ appKeepsText });
  const label = appKeepsText ? 'app text' : 'keyboard memory';
  const keys = text => { for (const key of text) tap(key); };
  const hanri = () => controller.activeCandidates.filter(c => !c.entry.kind.startsWith('hangul_'));
  const choose = async () => {
    await tapCandidate(strip, strip.children[0]);
  };
  const KHI = 'zml';
  keys('’dp'); // ’ then 에
  assert.equal(buffer.value, '’에');
  await choose();
  assert.equal(app.text, '’에', label);
  keys(KHI);
  assert.deepEqual(Array.from(hanri()), [], `after a tapped candidate: ${label}`);
  tap(','); // punctuation hands over the text as typed
  keys(KHI);
  assert.deepEqual(Array.from(hanri()), [], `after punctuation: ${label}`);
  tap('Space');
  assert.equal(app.text, '’에킈,킈 ', `Space keeps the Hangul and ends the stretch: ${label}`);
  keys(KHI);
  assert.equal(controller.activeCandidates[0].entry.hanri, '去', `after a space: ${label}`);
  tap('Space');

  // A line break ends it too: one Enter finishes the word, the next reaches the app.
  keys('’dp'); tap('Enter'); tap('Enter'); keys(KHI);
  assert.ok(app.text.endsWith('’에\n'), `line break sent: ${label}`);
  assert.equal(controller.activeCandidates[0].entry.hanri, '去', `after a line break: ${label}`);
  tap('Space');

  // So does deleting back past the apostrophe.
  keys('’dp'); tap(',');
  tap('Backspace'); tap('Backspace'); tap('Backspace');
  keys(KHI);
  assert.equal(controller.activeCandidates[0].entry.hanri, '去', `after deleting the apostrophe: ${label}`);
}

// Autocorrect (docs/ime-autocorrect-plan.md): Space and Enter apply a certain correction that
// comes first, and Backspace as the next key takes it back.
async function checkAutocorrect() {
  const { controller, tap, sent, app, buffer, strip, context } = await loadKeyboard();
  const sentAfter = action => { sent.length = 0; action(); return [...sent]; };
  // Typed on the keyboard's own keys; a capital is Shift then the key.
  const keys = text => {
    for (const key of text) {
      if (key === key.toLowerCase()) tap(key);
      else { tap('Shift'); tap(key.toLowerCase()); }
    }
  };
  const SLIP = 'rlsdlEle'; // 긴이띧, a slip for 긴아띧 今仔日
  const clearApp = () => { app.text = ''; };

  for (const [key, committed] of [['Space', '今仔日 '], ['Enter', '今仔日']]) {
    context.TliKeyboard.reset();
    clearApp();
    keys(SLIP);
    assert.equal(buffer.value, '긴이띧');
    assert.deepEqual(sentAfter(() => tap(key)), [committed], `${key} autocorrects`);
    assert.deepEqual(sentAfter(() => tap('Backspace')), ['<revert>'], `${key}: Backspace takes it back`);
    assert.equal(app.text, '', 'the correction and what came with it are removed');
    assert.equal(buffer.value, '긴이띧', 'the typed text is composing again');
    assert.deepEqual(app.composing, { text: '긴이띧', cursor: 3 });
    assert.ok(controller.activeCandidates.some(c => c.entry.hanri === '今仔日'), 'still offered');
    sent.length = 0;
    tap(key);
    assert.equal(sent.length, 1);
    assert.ok(!sent[0].includes('今仔日'), `the next ${key} does not autocorrect it again: ${sent[0]}`);
    // That commit is no autocorrection: Backspace is ordinary again.
    assert.deepEqual(sentAfter(() => tap('Backspace')), ['<delete>']);
  }

  // The same text typed again is corrected again, and a second Backspace deletes in the buffer.
  context.TliKeyboard.reset();
  clearApp();
  keys(SLIP);
  assert.deepEqual(sentAfter(() => tap('Space')), ['今仔日 ']);
  tap('Backspace');
  tap('Backspace');
  assert.ok(buffer.value.startsWith('긴이') && buffer.value !== '긴이띧', buffer.value);

  // Any other key forgets the autocorrection.
  for (const other of ['Space', ',', 'Shift', 'Symbols']) {
    context.TliKeyboard.reset();
    clearApp();
    keys(SLIP);
    tap('Space');
    tap(other);
    assert.ok(!sentAfter(() => tap('Backspace')).includes('<revert>'), `forgotten after ${other}`);
    if (other === 'Symbols') tap('Letters');
  }

  // If the app's text no longer ends with what was sent, Backspace deletes as usual.
  context.TliKeyboard.reset();
  clearApp();
  keys(SLIP);
  tap('Space');
  app.text += '!';
  assert.deepEqual(sentAfter(() => tap('Backspace')), ['<delete>']);
  assert.equal(buffer.value, '');

  assert.equal(JSON.stringify(controller.preferences.snapshot().selections), '{}', 'Autocorrect teaches nothing');

  // A tapped correction is a choice: Backspace after it deletes as usual.
  context.TliKeyboard.reset();
  clearApp();
  keys(SLIP);
  await tapCandidate(strip, strip.children[0]);
  assert.equal(app.text, '今仔日');
  assert.deepEqual(sentAfter(() => tap('Backspace')), ['<delete>']);

  // This keyboard's own neighbours: ’ is beside ㅣ here, so ’ typed for ㅣ is a slip.
  context.TliKeyboard.reset();
  clearApp();
  keys('r');
  tap('’');
  keys('sdkEle');
  assert.equal(buffer.value, 'ㄱ’ㄴ아띧');
  assert.deepEqual(sentAfter(() => tap('Space')), ['今仔日 ']);
  assert.deepEqual(sentAfter(() => tap('Backspace')), ['<revert>']);
  assert.equal(buffer.value, 'ㄱ’ㄴ아띧');
  tap('Space');
  controller.preferences.reset(); // the tap above was learned
}

(async () => {
  {
    const { context, controller, tap, strip, app, keys } = await loadKeyboard();
    const field = (...mode) => context.TliKeyboard.startField(...mode);
    const typeKhi = () => { for (const key of 'zml') tap(key); };
    const learned = () => JSON.stringify(controller.preferences.snapshot().selections);
    field(true, false, false);
    typeKhi();
    assert.ok(context.document.body.classList.contains('password-field'));
    assert.equal(controller.activeCandidates.length, 0);
    tap('Space');
    assert.equal(app.text, '킈 ');
    field(true, false, true);
    assert.equal(keys.dataset.layer, 'symbols');
    tap('1'); tap('2'); tap('Backspace');
    assert.ok(app.text.endsWith('1'));
    field(false, false, false);
    typeKhi();
    await tapCandidate(strip, strip.children[0]);
    assert.equal(learned(), '{}');
    assert.ok(app.text.endsWith('去'));
    field(false, true, false);
    typeKhi();
    await tapCandidate(strip, strip.children[0]);
    assert.notEqual(learned(), '{}');
  }
  await checkApostropheAcrossCommits(true);
  await checkApostropheAcrossCommits(false);
  const { context, controller, sent, tap, strip, buffer, app } = await loadKeyboard();
  const sentAfter = action => { sent.length = 0; action(); return [...sent]; };
  const typeText = text => controller.insertText(text);
  const learned = () => JSON.stringify(controller.preferences.snapshot().selections);

  // The plan's case, typed on the keyboard's own keys: 킈쟣븡 then Space sends 去食飯.
  assert.deepEqual(sentAfter(() => {
    for (const key of 'zmlwigqmd') tap(key);
    assert.equal(buffer.value, '킈쟣븡');
    tap('Space');
  }), ['去食飯 ']);
  assert.equal(buffer.value, '', 'The strip is empty after Space');

  // The desktop Pad's Space is held to the same list in tests/test_phrase_conversion.py.
  // A typed tone keeps the text as typed, its mark written after the syllable (see below); the
  // Pad has its own tone output and keeps the fixture's conversions.
  const MARKS = { 1: 'ˆ', 2: 'ˋ', 4: 'ˊ', 5: 'ˉ' };
  const marked = typed => typed.replace(/[1245]/g, digit => MARKS[digit]);
  for (const [typed, written] of [...fixture.space, ...fixture.afterApostrophe]) {
    const expected = /[1245]/.test(typed) ? marked(typed) : written;
    assert.deepEqual(sentAfter(() => { typeText(typed); tap('Space'); }), [`${expected} `], `Space: ${typed}`);
  }
  assert.equal(learned(), '{}', 'Space teaches nothing');

  // After a typed apostrophe the strip itself offers no Hanri.
  for (const [typed] of fixture.afterApostrophe) {
    typeText(typed);
    assert.deepEqual(Array.from(controller.activeCandidates.filter(c => !c.entry.kind.startsWith('hangul_'))), [],
      `strip: ${typed}`);
    sentAfter(() => tap('Space'));
  }

  // Enter converts too, then finishes the composition. With an empty strip it reaches the app.
  assert.deepEqual(sentAfter(() => { typeText('킈쟣븡'); tap('Enter'); }), ['去食飯']);
  assert.deepEqual(sentAfter(() => tap('Enter')), ['<enter>']);
  assert.deepEqual(sentAfter(() => tap('Space')), [' ']);
  assert.equal(learned(), '{}', 'Enter teaches nothing');

  // An empty strip commits the raw text.
  assert.deepEqual(sentAfter(() => {
    typeText('킈쟣븡');
    controller.dismissCandidates();
    tap('Space');
  }), ['킈쟣븡 ']);

  // Tapping the Hangul candidate keeps the Hangul.
  sent.length = 0;
  typeText('쟣븡');
  const hangulButton = strip.children[controller.activeCandidates.findIndex(c => c.entry.kind === 'hangul_plain')];
  await tapCandidate(strip, hangulButton);
  tap('Space');
  assert.deepEqual(sent, ['쟣븡', ' ']);

  // A typed tone always reaches the app: Space and Enter keep the syllable as typed with its mark,
  // while the strip still offers Hanri, and a tapped Hanri replaces the syllable and its tone.
  assert.deepEqual(sentAfter(() => { typeText('랑4'); tap('Space'); }), ['랑ˊ ']);
  assert.deepEqual(sentAfter(() => { typeText('랑4'); tap('Enter'); }), ['랑ˊ']);
  assert.equal(learned(), '{}', 'Space and Enter on typed tones teach nothing');
  const tapAfterTyping = async (typed, pick) => {
    sent.length = 0;
    typeText(typed);
    assert.ok(controller.activeCandidates.length, `strip for ${typed}`);
    const index = controller.activeCandidates.findIndex(pick);
    assert.ok(index >= 0, `candidate for ${typed}`);
    const button = strip.children.filter(child => !child.classList.contains('candidate-written'))[index];
    await tapCandidate(strip, button);
    return [...sent];
  };
  assert.deepEqual(await tapAfterTyping('랑4', c => c.entry.hanri === '人'), ['人']);
  assert.deepEqual(await tapAfterTyping('랑4', c => c.entry.kind.startsWith('hangul_')), ['랑ˊ']);
  // In a phrase, the toned syllable keeps its mark only while it stays Hangul.
  assert.deepEqual(await tapAfterTyping('과2랑', c => c.entry.kind === 'phrase'), ['掛人']);
  assert.deepEqual(await tapAfterTyping('과2랑', c => c.entry.hanri === '人'), ['과ˋ人']);

  // A phrase with a Hanri the phone may not draw also offers that word in Hangul.
  sent.length = 0;
  const rare = data.entries.find(e => e.active && !e.autoSandhi && e.kind === 'plain_hanri' &&
    [...e.hanri].length > 1 && [...e.hanri].some(c => c.codePointAt(0) > 0xFFFF));
  assert.ok(rare, 'Missing a rare-Hanri word to test');
  typeText(`킈${rare.readingBase}`);
  assert.equal(controller.activeCandidates[0].entry.kind, 'phrase');
  const written = strip.children.find(child => child.classList.contains('candidate-written'));
  assert.equal(written, strip.children[1], 'The Hangul alternative follows the phrase');
  assert.ok(written.dataset.written.startsWith('去'));
  assert.ok(![...written.dataset.written].some(c => c.codePointAt(0) > 0xFFFF));
  await tapCandidate(strip, written);
  assert.deepEqual(sent, [written.dataset.written]);

  // Moving the cursor back before Space or Enter: the strip offers the text before the cursor,
  // and a pick there keeps composing, stepping one syllable on (당롕|걱 → 東寧걱|, offering 걱).
  sent.length = 0;
  typeText('당롕걱');
  assert.equal(context.TliKeyboard.moveCursor(1, 99), false, 'A report about other text is ignored');
  assert.equal(context.TliKeyboard.moveCursor(2, 3), true);
  assert.equal(buffer.selectionStart, 2);
  assert.equal(controller.activeCandidates[0].entry.hanri, '東寧', 'menu for the text before the cursor');
  assert.equal(controller.activeCandidates[0].end, 2);
  await tapCandidate(strip, strip.children[0]);
  assert.deepEqual(sent, [], 'a pick with text after it sends nothing yet');
  assert.equal(buffer.value, '東寧걱');
  assert.equal(buffer.selectionStart, 3, 'the cursor steps one syllable on, here to the end');
  assert.deepEqual(app.composing, { text: '東寧걱', cursor: 3 });
  const rest = controller.activeCandidates[0];
  assert.ok(rest && rest.start === 2 && rest.end === 3, 'menu for what is left');
  tap('Space');
  assert.equal(sent.length, 1);
  assert.ok(sent[0].startsWith('東寧') && sent[0].endsWith(' ') && !sent[0].includes('걱'), sent[0]);

  // At 당|롕걱 the strip offers 당 alone. Each pick then steps one syllable on and offers that
  // syllable alone: 東롕|걱 offers 롕, then 東寧걱| offers 걱.
  sent.length = 0;
  typeText('당롕걱');
  assert.equal(context.TliKeyboard.moveCursor(1, 3), true);
  const tapHanri = hanri => tapCandidate(strip,
    strip.children.filter(child => !child.classList.contains('candidate-written'))[
      controller.activeCandidates.findIndex(c => c.entry.hanri === hanri)]);
  const offersOnly = (start, end, label) => assert.ok(controller.activeCandidates.length &&
    controller.activeCandidates.every(c => c.start === start && c.end === end), label);
  offersOnly(0, 1, 'menu for 당 alone');
  await tapHanri('東');
  assert.deepEqual(sent, []);
  assert.equal(buffer.value, '東롕걱');
  assert.equal(buffer.selectionStart, 2, 'one syllable on');
  offersOnly(1, 2, 'menu for 롕 alone, not 롕걱');
  await tapHanri('寧');
  assert.equal(buffer.value, '東寧걱');
  assert.equal(buffer.selectionStart, 3);
  offersOnly(2, 3, 'menu for 걱');
  tap('Space');
  assert.equal(sent.length, 1);
  assert.ok(sent[0].startsWith('東寧') && !/[롕걱]/.test(sent[0]), sent[0]);

  // Text typed after moving back goes in the middle, and the app's cursor stays with it.
  sent.length = 0;
  typeText('당걱');
  context.TliKeyboard.moveCursor(1, 2);
  for (const key of 'fPd') tap(key);
  assert.equal(buffer.value, '당롕걱');
  assert.deepEqual(app.composing, { text: '당롕걱', cursor: 2 });
  // A typed tone in the middle is written there, and the cursor counts its mark.
  tap('Shift'); tap('i');
  assert.deepEqual(app.composing, { text: '당롕ˊ걱', cursor: 3 });
  assert.equal(context.TliKeyboard.moveCursor(1, 4), true);
  assert.equal(buffer.selectionStart, 1);
  tap('Space');
  assert.deepEqual(sent, ['당롕ˊ걱 '], 'a typed tone keeps the text as typed');

  // The toolbar (nothing being typed): settings opens the phone's keyboard settings, and the
  // clipboard panel lists copied texts, newest first; tapping one types it.
  {
    const { elements, keys, host, sent: typed } = await loadKeyboard();
    const calls = [];
    let history = ['둏’에', '東寧'];
    Object.assign(host, {
      openSettings: () => calls.push('settings'),
      clipboardItems: () => JSON.stringify(history),
      clearClipboardHistory: () => { calls.push('clear'); history = []; },
    });
    const click = (element, target = element) => {
      for (const listener of element.listeners.click || []) listener({ target: { closest: () => target } });
    };
    click(elements.get('#settings-button'));
    assert.deepEqual(calls, ['settings']);
    click(elements.get('#clipboard-button'));
    const [panel] = keys.children;
    assert.ok(panel.classList.contains('clipboard-panel'), 'the panel replaces the keys');
    const clips = panel.children.filter(child => child.classList.contains('clip'));
    assert.deepEqual(clips.map(clip => clip.dataset.clip), history, 'newest first');
    keys.listeners.click.forEach(listener => listener({ target: { closest: selector => (selector === '.clip' ? clips[1] : null) } }));
    assert.deepEqual(typed, ['東寧'], 'a tapped clip is typed');
    assert.ok(!keys.children[0].classList.contains('clipboard-panel'), 'then the letters return');
    click(elements.get('#clipboard-button'));
    keys.listeners.click.forEach(listener => listener({ target: { closest: selector => (selector === '.clipboard-clear' ? {} : null) } }));
    assert.deepEqual(calls, ['settings', 'clear']);
    assert.ok(keys.children[0].children.some(child => child.classList.contains('clipboard-empty')), 'cleared');
    // The back button shows only while the panel is open, and returns to the letters.
    const back = elements.get('#back-button');
    assert.equal(back.hidden, false, 'back is offered in the clipboard');
    click(back);
    assert.equal(keys.dataset.layer, 'tli');
    assert.ok(!keys.children[0].classList.contains('clipboard-panel'), 'back to the keyboard');
    assert.equal(back.hidden, true, 'and the back button goes');
  }

  await checkAutocorrect();

  // The setup screen's reset request clears what the keyboard has learned.
  controller.preferences.record('킈', 'U+53BB_00');
  assert.notEqual(learned(), '{}');
  assert.equal(context.TliKeyboard.resetLearned(), true);
  assert.equal(learned(), '{}');

  console.log(`OK: Android keyboard; Space and Enter convert, typed tones are kept, the menu follows the cursor, toolbar and clipboard, autocorrect and its undo, ${fixture.space.length} shared Space cases.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
