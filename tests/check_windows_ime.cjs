// The Windows input method, run headless (docs/windows-pime-ime-plan.md, 10.1). A stand-in for
// PIME sends the adapter the messages its text service sends, and applies the replies to a
// stand-in app the way that service does (PIMETextService/PIMEClient.cpp and libIME2): which
// key calls happen, the order a reply is applied in, candidates cut to the number of selection
// keys, a cursor counted in characters, and the callback when a reply ends a composition. It
// also checks that nothing typed is written anywhere, and that the learned-word file is shared
// safely with the desktop Pad.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const tli = path.join(root, 'windows/pime/tli');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const { createTextService } = require('../windows/pime/tli/index.js');
const { LOCK_STALE_MS, createPreferenceStore } = require('../windows/pime/tli/preference-store.js');
const { loadEngine } = require('../windows/pime/tli/engine.js');
const fixture = JSON.parse(read('tests/fixtures/phrase-conversion-cases.json'));
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'tli-windows-ime-'));
const settled = () => new Promise(resolve => setImmediate(resolve));

// ---- A stand-in for PIME and the app behind it ------------------------------------------

const VK = {
  Backspace: 0x08, Tab: 0x09, Enter: 0x0D, Shift: 0x10, Control: 0x11, Alt: 0x12, CapsLock: 0x14,
  Escape: 0x1B, Space: 0x20, PageUp: 0x21, PageDown: 0x22, End: 0x23, Home: 0x24, Left: 0x25,
  Up: 0x26, Right: 0x27, Down: 0x28, Delete: 0x2E, Win: 0x5B, F5: 0x74,
};
const NAMED_CHARS = { Enter: '\r', Tab: '\t', Backspace: '\b', Space: ' ', Escape: '\x1b' };

let clock = 1_000_000;
let preferenceCount = 0;

class Pime {
  constructor(options = {}) {
    this.preferenceFile = options.preferenceFile ||
      path.join(temporary, `preferences-${(preferenceCount += 1)}`, 'candidate-preferences-v1.json');
    this.service = options.service ||
      createTextService({ preferenceFile: this.preferenceFile, now: () => clock, ...options });
    this.sequence = 0;
    this.replies = [];
    Object.assign(this, {
      text: '', composition: '', composing: false, cursor: 0, showing: false, candidates: [], selected: 0,
      selectionKeys: '1234567890', ui: {}, buttons: new Map(), commits: [],
    });
    const request = { method: 'init', seqNum: 0, id: 'tli', isWindows8Above: true };
    this.state = this.service.textReducer(request, { env: {} });
    this.apply(JSON.parse(JSON.stringify(this.service.response(request, this.state))), false);
    this.send('onActivate', { isKeyboardOpen: true });
  }

  // One round trip, applied as Client::updateStatus does: `session` is whether PIME has an
  // edit session, without which it ignores everything about the text and candidates.
  send(method, fields = {}, session = false) {
    const request = { method, seqNum: (this.sequence += 1), ...fields };
    this.state = this.service.textReducer(request, this.state);
    // As JSON, which is how the reply reaches PIME.
    const reply = JSON.parse(JSON.stringify(this.service.response(request, this.state)));
    assert.equal(reply.seqNum, request.seqNum, method);
    assert.equal(reply.success, true, method);
    this.replies.push({ method, reply });
    this.apply(reply, session);
    return reply;
  }

  apply(reply, session) {
    if (typeof reply.setSelKeys === 'string') this.selectionKeys = reply.setSelKeys;
    if (reply.customizeUI) Object.assign(this.ui, reply.customizeUI);
    if (session) {
      if (reply.showCandidates === true) { this.composing = true; this.showing = true; }
      if (reply.showCandidates === false) { this.showing = false; this.candidates = []; }
      if (reply.candidateList) {
        this.candidates = reply.candidateList.slice(0, this.selectionKeys.length);
        this.selected = 0;
        if (reply.showCandidates === false) this.candidates = [];
      }
      if (typeof reply.candidateCursor === 'number' && this.showing) this.selected = reply.candidateCursor;
      if (reply.commitString) {
        this.composing = true;
        this.composition = reply.commitString;
        this.commits.push(reply.commitString);
        this.endComposition();
      }
      let end = false;
      if (typeof reply.compositionString === 'string') {
        if (!reply.compositionString) {
          if (this.composing && !this.showing) { this.composition = ''; end = true; }
        } else {
          this.composing = true;
          this.composition = reply.compositionString;
        }
      }
      if (typeof reply.compositionCursor === 'number' && reply.compositionString !== '') {
        this.composing = true;
        this.cursor = [...this.composition].slice(0, reply.compositionCursor).join('').length;
      }
      if (end) this.endComposition();
    }
    for (const button of reply.addButton || []) this.buttons.set(button.id, { ...button });
    for (const button of reply.changeButton || []) Object.assign(this.buttons.get(button.id), button);
    for (const id of reply.removeButton || []) this.buttons.delete(id);
  }

  // The app's caret stays at the end of its text.
  endComposition() {
    if (!this.composing) return;
    this.text += this.composition;
    this.composition = '';
    this.composing = false;
    this.send('onCompositionTerminated', { forced: false });
  }

  // A click elsewhere or a focus change: the app keeps the composing text.
  terminate(forced = true) {
    this.text += this.composition;
    this.composition = '';
    this.composing = false;
    if (forced) { this.showing = false; this.candidates = []; }
    this.send('onCompositionTerminated', { forced });
  }

  event(name, { shift = false, ctrl = false, alt = false, win = false, caps = false } = {}) {
    const keyStates = new Array(256).fill(0);
    for (const [down, code] of [[shift, VK.Shift], [ctrl, VK.Control], [alt, VK.Alt], [win, VK.Win]]) {
      if (down) keyStates[code] = 0x80;
    }
    if (caps) keyStates[VK.CapsLock] = 1;
    let keyCode = VK[name];
    let char = NAMED_CHARS[name] || '';
    if (keyCode === undefined) {
      char = caps && /^[a-z]$/i.test(name) ? (shift ? name.toLowerCase() : name.toUpperCase()) : name;
      keyCode = /^[a-z0-9]$/i.test(name) ? name.toUpperCase().charCodeAt(0) : 0xBF;
      if (/^[A-Z]$/.test(name) && !caps) keyStates[VK.Shift] = 0x80;
    }
    return { keyCode, charCode: char && !ctrl ? char.charCodeAt(0) : 0, keyStates, repeatCount: 1 };
  }

  // One key press and release. Returns whether the IME kept the key from the app. TSF asks
  // twice about a key the IME wants; some apps ask twice about every key.
  key(name, modifiers = {}, { asksTwice = false } = {}) {
    clock += 100;
    const event = this.event(name, modifiers);
    let eaten = this.send('filterKeyDown', event).return;
    if (eaten || asksTwice) eaten = this.send('filterKeyDown', event).return;
    if (eaten) eaten = this.send('onKeyDown', event, true).return;
    if (!eaten) this.appKey(name, event);
    this.release(event);
    return eaten;
  }

  // Returns whether the app was kept from seeing the release.
  release(event) {
    let eaten = this.send('filterKeyUp', event).return;
    if (eaten) eaten = this.send('filterKeyUp', event).return;
    if (eaten) eaten = this.send('onKeyUp', event, true).return;
    return Boolean(eaten);
  }

  tapShift({ held = 80, then = null } = {}) {
    clock += 100;
    const event = this.event('Shift', { shift: true });
    this.send('filterKeyDown', event);
    if (then) this.key(then, { shift: true });
    clock += held;
    this.release(this.event('Shift'));
  }

  // Right Alt tapped, as TLI's build reports it (PIME patch 0006): the app's keyboard hook keeps the
  // key from the app and from TSF, and sends one message, in an edit session if there is one.
  switchKey({ canEdit = true } = {}) {
    clock += 100;
    return this.send('onSwitchKey', { canEdit }, canEdit).return;
  }

  // Alt as TSF reports it: VK_MENU, with Right Alt the extended key. AltGr is Ctrl with Right Alt.
  // Returns whether the app was kept from seeing both the press and the release.
  tapAlt({ right = true, held = 80, then = null, ctrl = false } = {}) {
    clock += 100;
    const alt = () => {
      const event = this.event('Alt', { alt: true, ctrl });
      event.keyStates[right ? 0xA5 : 0xA4] = 0x80;
      return { ...event, isExtended: right };
    };
    let down = this.send('filterKeyDown', alt()).return;
    if (down) down = this.send('filterKeyDown', alt()).return;
    if (down) down = this.send('onKeyDown', alt(), true).return;
    if (then) this.key(then, { alt: true, ctrl });
    clock += held;
    const up = this.event('Alt', { ctrl });
    const released = this.release({ ...up, isExtended: right });
    assert.equal(Boolean(down), released, 'the app sees both halves of an Alt press or neither');
    return released;
  }

  appKey(name, event) {
    if (event.keyStates[VK.Control] || event.keyStates[VK.Alt]) return;
    if (name === 'Backspace') this.text = this.text.slice(0, -1);
    else if (name === 'Enter') this.text += '\n';
    else if (event.charCode >= 0x20) this.text += String.fromCharCode(event.charCode);
  }

  type(keys) {
    for (const char of keys) this.key(char === ' ' ? 'Space' : char);
  }

  // A click on row `index` of the candidate window. TLI's PIME sends it in an edit session of its
  // own (PIME patch 0005), so the reply is applied as a key's is.
  click(index) {
    clock += 100;
    return this.send('onCandidateClicked', { index }, true).return;
  }

  get controller() { return this.state.client.session.controller; }
  get shown() { return this.composing ? this.composition : ''; }
  clear() { this.text = ''; this.commits.length = 0; }
  // Drop whatever is composing, as a new field would.
  restart() {
    this.send('onDeactivate');
    Object.assign(this, { composition: '', composing: false, showing: false, candidates: [] });
    this.send('onActivate', { isKeyboardOpen: true });
    this.clear();
  }
}

// ---- Typing the shared fixtures' Hangul on a physical keyboard --------------------------

const engine = loadEngine();
const { hangul } = engine;
const jamoKeys = new Map();
for (const key of 'rRseEfaqQtdwWczxvgGkoijpPuhynbml') {
  const jamo = hangul.keyboardGuideOutput(key);
  if (!jamoKeys.has(jamo)) jamoKeys.set(jamo, key);
}
const SPECIAL_MEDIAL_KEYS = { 'ᅷ': 'kn', 'ᆤ': 'in', 'ힻ': 'mp' };

// The keys that type `text`, or null when a physical keyboard cannot type it: it holds Hanri,
// or a final the composer does not build (뷁). Each answer is checked against the composer.
function keysFor(text) {
  let keys = '';
  for (const char of text) {
    if (/\p{Script=Han}/u.test(char)) return null;
    if (char === '’') { keys += "'"; continue; }
    if (!/[ᄀ-ᇿ㄰-㆏가-힣ힻ]/u.test(char)) { keys += char; continue; }
    if (char === 'ᅟ') continue;
    if (SPECIAL_MEDIAL_KEYS[char]) { keys += SPECIAL_MEDIAL_KEYS[char]; continue; }
    for (const unit of /[가-힣]/u.test(char) ? char.normalize('NFD') : char) {
      if (SPECIAL_MEDIAL_KEYS[unit]) { keys += SPECIAL_MEDIAL_KEYS[unit]; continue; }
      const inputs = hangul.nativeKoreanInputUnits(unit);
      for (const input of inputs) {
        if (!jamoKeys.has(input.text)) return null;
        keys += jamoKeys.get(input.text);
      }
    }
  }
  const composer = new hangul.Composer({ shouldAutocorrectEToYe: () => false });
  for (const char of keys) composer.processChar(char);
  const expected = text.replace(/[1245]/g, '');
  const typed = composer.text().replace(/[ˆˋˊˉ]/g, '');
  return typed.normalize('NFD') === expected.normalize('NFD') ? keys : null;
}

const MARKS = { 1: 'ˆ', 2: 'ˋ', 4: 'ˊ', 5: 'ˉ' };
const marked = typed => typed.replace(/[1245]/g, digit => MARKS[digit]);
const KHI_CHIAH_PNG = 'zmlwigqmd'; // 킈쟣븡

const learned = pime => {
  try { return JSON.parse(fs.readFileSync(pime.preferenceFile, 'utf8')).selections; } catch { return {}; }
};
const hanriRows = pime => pime.controller.activeCandidates.filter(c => !c.entry.kind.startsWith('hangul_'));

// ---- Checks ------------------------------------------------------------------------------

function checkActivation(pime) {
  assert.equal(pime.selectionKeys, '123456789', 'nine numbered rows; with no keys there would be no rows');
  assert.deepEqual([pime.ui.candPerRow, pime.ui.candUseCursor], [1, true]);
  // The TLI Windows font once it is installed, and never a Korean font in its place.
  assert.equal(new Pime({ fontInstalled: () => true }).ui.candFontName, 'TLI Windows');
  assert.equal(new Pime({ fontInstalled: () => false }).ui.candFontName, 'Microsoft JhengHei UI');
  // Found where the installer puts it (Windows' font folder) or a development install does.
  const { tliFontInstalled, TLI_FONT_FILE } = require('../windows/pime/tli/index.js');
  const fontRoot = path.join(temporary, 'font-folders');
  const system = path.join(fontRoot, 'Windows');
  const local = path.join(fontRoot, 'Local');
  fs.mkdirSync(path.join(system, 'Fonts'), { recursive: true });
  fs.mkdirSync(path.join(local, 'Microsoft', 'Windows', 'Fonts'), { recursive: true });
  assert.equal(tliFontInstalled({ SystemRoot: system, LOCALAPPDATA: local }), false);
  fs.writeFileSync(path.join(system, 'Fonts', TLI_FONT_FILE), 'x');
  assert.equal(tliFontInstalled({ SystemRoot: system }), true, 'installed for the whole PC');
  assert.equal(tliFontInstalled({ windir: system }), true);
  fs.rmSync(path.join(system, 'Fonts', TLI_FONT_FILE));
  fs.writeFileSync(path.join(local, 'Microsoft', 'Windows', 'Fonts', TLI_FONT_FILE), 'x');
  assert.equal(tliFontInstalled({ SystemRoot: system, LOCALAPPDATA: local }), true, 'installed for one user');
  assert.equal(tliFontInstalled({}), false);
  assert.deepEqual([...pime.buttons.keys()], ['windows-mode-icon', 'switch-mode']);
  for (const button of pime.buttons.values()) assert.ok(fs.statSync(button.icon).size > 0, button.icon);
  const profile = JSON.parse(read('windows/pime/tli/ime.json'));
  assert.equal(profile.name, '東寧音 TLI');
  assert.equal(profile.guid, '{fa4c9bca-f101-45e9-a7ce-1a2b9a2fc55e}', 'Windows keys installed keyboards on it');
  // zh-Hant-TW, the one tried live (docs/windows-installer-plan.md, D14).
  assert.deepEqual([profile.locale, profile.fallbackLocale], ['zh-Hant-TW', 'zh-TW']);
  for (const tag of [profile.locale, profile.fallbackLocale]) assert.doesNotMatch(tag, /^ko/i, 'never Korean');
  assert.ok(fs.existsSync(path.join(tli, `${profile.moduleName}.js`)));
  assert.ok(fs.existsSync(path.join(tli, profile.icon)));
  // TLI's build of PIME swaps each icon for its "-on-dark" sibling on a dark taskbar (pime-fork
  // patch 0004), so every icon the adapter names has one.
  for (const icon of [profile.icon, 'mode-latin.ico']) {
    assert.ok(fs.existsSync(path.join(tli, icon.replace(/\.ico$/, '-on-dark.ico'))), `${icon} has a dark-taskbar variant`);
  }
}

// The spike's exit case, and the same Space and apostrophe expectations as Android and the Pad.
function checkSpaceAndEnter(pime) {
  pime.restart();
  pime.type(KHI_CHIAH_PNG);
  assert.equal(pime.shown, '킈쟣븡');
  assert.equal(pime.cursor, 3);
  assert.ok(pime.showing);
  assert.match(pime.candidates[0], /^去食飯  /, 'a Hanri row shows its Hangul reading after it');
  pime.key('Space');
  assert.equal(pime.text, '去食飯 ');
  assert.deepEqual([pime.composing, pime.showing, pime.commits], [false, false, ['去食飯 ']], 'one commit');

  let typedCases = 0;
  for (const [typed, written] of [...fixture.space, ...fixture.afterApostrophe]) {
    const keys = keysFor(typed);
    if (keys === null) continue;
    typedCases += 1;
    pime.restart();
    pime.type(keys);
    pime.key('Space');
    const expected = /[1245]/.test(typed) ? marked(typed) : written;
    assert.equal(pime.text, `${expected} `, `Space: ${typed} (${keys})`);
  }
  assert.deepEqual(learned(pime), {}, 'Space teaches nothing');
  assert.ok(typedCases >= 30, `only ${typedCases} shared Space cases were typed`);

  for (const [typed] of fixture.afterApostrophe) {
    const keys = keysFor(typed);
    if (keys === null) continue;
    pime.restart();
    pime.type(keys);
    assert.deepEqual(Array.from(hanriRows(pime)), [], `no Hanri after an apostrophe: ${typed}`);
  }

  // Enter finishes the composition with no line break; the next one is the app's.
  pime.restart();
  pime.type(KHI_CHIAH_PNG);
  assert.equal(pime.key('Enter'), true);
  assert.equal(pime.text, '去食飯');
  assert.equal(pime.key('Enter'), false);
  assert.equal(pime.text, '去食飯\n');
  assert.equal(pime.key('Space'), false);
  assert.equal(pime.text, '去食飯\n ');
  // With a typed tone, Space keeps the text as typed but Enter still takes the highlighted
  // candidate (Haru, 2026-12-06: Enter on 박ˆ헝ˆ gave Hangul, not 北風).
  pime.restart();
  pime.type('qkr1gjd1');
  assert.equal(pime.shown, '박ˆ헝ˆ');
  assert.match(pime.candidates[0], /^北風  /);
  pime.key('Enter');
  assert.deepEqual(pime.commits, ['北風']);
  assert.deepEqual(learned(pime), {}, 'Enter without a move teaches nothing');
  return typedCases;
}

// The menu follows the sandhi that was typed (tests/check_typed_sandhi_menu.cjs holds the web
// menu's cases): only Singapore open sandhi keeps its rows Singapore; Taipei, no marks, or a mix
// of the two shows the stored Taipei readings. What reaches the app is not affected.
function checkTypedSandhiMenu() {
  // Its own IME and learning file: the Enter below is a choice, which teaches.
  const pime = new Pime();
  const rowFor = typed => {
    pime.restart();
    pime.type(keysFor(typed));
    const phrase = pime.controller.activeCandidates.findIndex(c => c.entry.kind === 'phrase');
    assert.ok(phrase >= 0 && phrase < pime.candidates.length, `a phrase row for ${typed}`);
    return pime.candidates[phrase];
  };
  assert.match(rowFor('겅4ᄌᆤ4웨5'), /겅ˊᄌᆤˊ웨ˉ$/, 'a Singapore run stays Singapore');
  assert.match(rowFor('겅1ᄌᆤ1웨5'), /겅ˆᄌᆤˆ웨ˉ$/, 'a Taipei run stays Taipei');
  assert.match(rowFor('겅1ᄌᆤ4웨5'), /겅ˆᄌᆤˆ웨ˉ$/, 'a mix of the two shows Taipei');
  assert.match(rowFor('겅4ᄌᆤ1웨5'), /겅ˆᄌᆤˆ웨ˉ$/, 'a mix the other way shows Taipei');
  assert.match(rowFor('겅ᄌᆤ웨5'), /겅ˉᄌᆤˋ웨ˉ$/, 'no sandhi marks shows the stored readings');

  // A word: 歹勢 is stored 팰1세 and shown as Singapore for a Singapore run.
  const wordRow = typed => {
    pime.restart();
    pime.type(keysFor(typed));
    const at = pime.controller.activeCandidates.findIndex(c => c.entry.hanri === '歹勢');
    assert.ok(at >= 0 && at < pime.candidates.length, `歹勢 for ${typed}`);
    return pime.candidates[at];
  };
  assert.match(wordRow('팰4세'), /팰ˊ세$/);
  assert.match(wordRow('팰1세'), /팰ˆ세$/);
  // Space still converts, and what a Hanri writes is the same either way.
  for (const typed of ['팰4세', '팰1세']) {
    pime.restart();
    pime.type(keysFor(typed));
    pime.controller.setCandidateIndex(pime.controller.activeCandidates.findIndex(c => c.entry.hanri === '歹勢'), true);
    pime.key('Enter');
    assert.equal(pime.text, '歹勢', `Hanri written: ${typed}`);
  }
  // A Hangul choice keeps the tones as typed, Singapore ones included.
  pime.restart();
  pime.type(keysFor('팰4세'));
  const hangulRow = pime.controller.activeCandidates.findIndex(c => c.entry.kind === 'hangul_plain');
  assert.match(pime.candidates[hangulRow], /^팰ˊ세$/, 'the Hangul row shows what was typed');
}

function checkKeys(pime) {
  // With nothing composing, everything but letters and the apostrophe is the app's.
  pime.restart();
  for (const name of ['1', '4', ',', '.', '?', 'Backspace', 'Enter', 'Escape', 'Left', 'Up', 'Down', 'Tab',
    'PageDown', 'Home', 'End', 'Delete', 'Space']) {
    assert.equal(pime.key(name), false, `${name} is the app's`);
  }
  assert.equal(pime.composing, false);
  assert.equal(pime.key("'"), true);
  assert.equal(pime.shown, '’');

  // ㄴ + ㅎ make the final ㄶ, alone or after a vowel. Space or Enter take the
  // word, and 않 is now 按 (as in 按呢, 按怎).
  for (const [keys, end, text] of [['sg', 'Enter', 'ㄶ'], ['dksg', 'Space', '按 ']]) {
    pime.restart();
    pime.clear();
    pime.type(keys);
    pime.key(end);
    assert.equal(pime.text, text, keys);
  }

  // Shift gives the doubled consonants, as on the web.
  pime.restart();
  pime.type('Rk');
  assert.equal(pime.shown, '까');

  // A tone after a syllable is hidden in the text, shown as a mark, and kept by Space.
  pime.restart();
  pime.type('fkd4');
  assert.equal(pime.shown, '랑ˊ');
  assert.equal(pime.cursor, 2);
  pime.key('Space');
  assert.equal(pime.text, '랑ˊ ');

  // The rows are numbered, but a digit is still a tone: it takes no row.
  pime.restart();
  pime.type('fkd');
  assert.ok(pime.showing && pime.candidates.length >= 2, 'a menu with a second row');
  pime.key('2');
  assert.deepEqual([pime.commits, pime.shown], [[], '랑ˋ']);

  // Punctuation finishes the composition as Space does, converted to the first candidate, and
  // both reach the app in one commit (Haru, 2026-12-05: 심밓? gave 싷밓?, not 什物?).
  pime.restart();
  pime.type(`${KHI_CHIAH_PNG},`);
  assert.deepEqual(pime.commits, ['去食飯,']);
  pime.restart();
  pime.type('tlgalg?'); // 싷밓, then Shift+/
  assert.deepEqual([pime.commits, pime.composing, pime.showing], [['什物?'], false, false]);
  for (const [typed, written] of fixture.space) {
    const keys = keysFor(typed);
    if (keys === null) continue;
    pime.restart();
    pime.type(`${keys}?`);
    const expected = /[1245]/.test(typed) ? marked(typed) : written;
    assert.equal(pime.text, `${expected}?`, `?: ${typed} (${keys})`);
  }
  assert.deepEqual(learned(pime), {}, 'punctuation teaches nothing');

  // Backspace deletes inside the composition; deleting everything ends it with nothing sent.
  pime.restart();
  pime.type('fkdzml'); // 랑킈
  const composer = new hangul.Composer({ shouldAutocorrectEToYe: () => false });
  composer.setText('랑킈', 2);
  composer.backspace();
  pime.key('Backspace');
  assert.equal(pime.shown, composer.text(), 'what the web composer deletes');
  assert.ok(pime.composing);
  while (pime.composing) pime.key('Backspace');
  assert.deepEqual([pime.composing, pime.showing, pime.text], [false, false, '']);
  assert.equal(pime.key('Backspace'), false);

  // Esc closes the menu; a second Esc cancels the composition.
  pime.restart();
  pime.type(KHI_CHIAH_PNG);
  assert.equal(pime.key('Escape'), true);
  assert.deepEqual([pime.showing, pime.shown], [false, '킈쟣븡']);
  assert.equal(pime.key('Escape'), true);
  assert.deepEqual([pime.composing, pime.text], [false, '']);

  // With the menu closed, Space commits the text as typed.
  pime.type(KHI_CHIAH_PNG);
  pime.key('Escape');
  pime.key('Space');
  assert.equal(pime.text, '킈쟣븡 ');

  // Shortcuts and other keys that leave the composition finish it as typed, then pass.
  for (const [name, modifiers] of [['a', { ctrl: true }], ['f', { alt: true }], ['d', { win: true }],
    ['Delete', {}], ['F5', {}]]) {
    pime.restart();
    pime.type(KHI_CHIAH_PNG);
    assert.equal(pime.key(name, modifiers), false, `${name} passes`);
    assert.deepEqual(pime.commits, ['킈쟣븡'], `${name} commits as typed`);
    assert.equal(pime.composing, false);
  }
  // A modifier alone does nothing.
  pime.restart();
  pime.type(KHI_CHIAH_PNG);
  pime.key('Control', { ctrl: true });
  pime.key('Alt', { alt: true });
  assert.deepEqual([pime.commits, pime.shown], [[], '킈쟣븡']);
}

async function checkMenuAndLearning() {
  const pime = new Pime();
  // The reading with the most choices, so there is more than one page of them.
  const [reading] = [...engine.dictionary.candidatesByReading]
    .map(([key, list]) => [key.normalize('NFC'), list]) // the keys are decomposed
    .filter(([key]) => [...key].length === 1 && keysFor(key))
    .sort((left, right) => right[1].length - left[1].length)[0];
  const many = keysFor(reading);
  pime.type(many);
  const total = pime.controller.activeCandidates.length;
  assert.ok(total > 9, 'a second page to test');
  assert.deepEqual([pime.candidates.length, pime.selected], [9, 0]);
  const first = [...pime.candidates];
  pime.key('Down');
  assert.equal(pime.selected, 1);
  pime.key('Up');
  pime.key('Up');
  assert.equal(pime.selected, (total - 1) % 9, 'Up from the first wraps to the last');
  pime.key('Down');
  assert.deepEqual([pime.selected, pime.candidates], [0, first]);
  pime.key('Tab');
  assert.equal(pime.selected, 1);
  pime.key('Tab', { shift: true });
  assert.equal(pime.selected, 0);
  pime.key('PageDown');
  assert.notDeepEqual(pime.candidates, first);
  assert.equal(pime.selected, 0);
  pime.key('PageUp');
  assert.deepEqual(pime.candidates, first);
  assert.equal(pime.shown, reading, 'moving the highlight leaves the text alone');

  // Moving and then pressing Space still converts to the first candidate, and teaches nothing.
  pime.key('Down');
  const firstHanri = pime.controller.activeCandidates[0].entry.hanri;
  pime.key('Space');
  assert.equal(pime.text, `${firstHanri} `);
  await settled();
  assert.deepEqual(learned(pime), {});

  // Enter after a move takes the highlighted candidate, which teaches.
  pime.restart();
  pime.type(many);
  pime.key('Down');
  const chosen = pime.controller.activeCandidates[1];
  pime.key('Enter');
  assert.equal(pime.text, chosen.entry.kind.startsWith('hangul_') ? chosen.entry.readingBase : chosen.entry.hanri);
  await settled();
  assert.equal(Object.values(learned(pime)).reduce((sum, group) => sum + Object.keys(group).length, 0), 1);
  // The learned word moves up in this IME, and the file is the Pad's format.
  const saved = JSON.parse(fs.readFileSync(pime.preferenceFile, 'utf8'));
  assert.equal(saved.version, 1);
  const other = new Pime({ preferenceFile: pime.preferenceFile });
  await settled();
  for (let times = 0; times < 3; times += 1) {
    pime.restart();
    await settled();
    pime.type(many);
    const at = pime.controller.activeCandidates.findIndex(c => c.entry.id === chosen.entry.id);
    for (let step = 0; step < at; step += 1) pime.key('Down');
    if (!at) { pime.key('Down'); pime.key('Up'); }
    pime.key('Enter');
    await settled();
  }
  other.restart();
  await settled();
  other.type(many);
  assert.equal(other.controller.activeCandidates[0].entry.id, chosen.entry.id, 'another app sees what was learned');
}

// A click on a row of the candidate window takes that candidate, as a tap does on the web and
// Android: the user's choice, which teaches.
async function checkCandidateClick() {
  const pime = new Pime();
  const [reading] = [...engine.dictionary.candidatesByReading]
    .map(([key, list]) => [key.normalize('NFC'), list])
    .filter(([key]) => [...key].length === 1 && keysFor(key))
    .sort((left, right) => right[1].length - left[1].length)[0];
  const many = keysFor(reading);
  const written = candidate => (candidate.entry.kind.startsWith('hangul_') ? candidate.entry.readingBase : candidate.entry.hanri);
  const learnedCount = () => Object.values(learned(pime)).reduce((sum, group) => sum + Object.keys(group).length, 0);

  // Nothing is composing: the click is not the IME's.
  assert.equal(pime.click(0), false);
  assert.deepEqual([pime.text, pime.commits], ['', []]);

  pime.type(many);
  const third = pime.controller.activeCandidates[2];
  assert.equal(pime.click(2), true);
  assert.deepEqual([pime.text, pime.shown, pime.showing], [written(third), '', false], 'the clicked row is written');
  await settled();
  assert.equal(learnedCount(), 1, 'a click teaches');

  // Rows count from the top of the page shown.
  pime.restart();
  pime.type(many);
  pime.key('PageDown');
  const tenth = pime.controller.activeCandidates[9];
  assert.equal(pime.click(0), true);
  assert.equal(pime.text, written(tenth));

  // A row that is not there, or a row number PIME should never send, changes nothing.
  pime.restart();
  pime.type(many);
  const total = pime.controller.activeCandidates.length;
  pime.key('Up'); // wraps to the last, on the last page
  const rows = pime.candidates.length;
  assert.equal(pime.selected, (total - 1) % 9);
  for (const index of [rows, 9, -1, 1.5, '1', undefined]) {
    assert.equal(pime.click(index), false, `row ${index}`);
  }
  assert.deepEqual([pime.text, pime.shown], ['', reading], 'still composing');
  pime.key('Escape');

  // The first row clicked with nothing moved still counts as a choice, unlike Enter.
  pime.restart();
  pime.type(many);
  const top = pime.controller.activeCandidates[0];
  pime.click(0);
  assert.equal(pime.text, written(top));

  // An autocorrection is taken as written, with nothing to take back.
  pime.restart();
  pime.type(keysFor('긴이띧'));
  const at = pime.controller.activeCandidates.findIndex(c => c.entry.hanri === '今仔日');
  assert.ok(at >= 0 && at < 9, 'the correction is on the first page');
  pime.click(at);
  assert.equal(pime.text, '今仔日');
  assert.equal(pime.key('Backspace'), false, 'Backspace is the app\'s');
  await settled(); // the learned words are saved before the next check watches the disk
}

function checkCursor(pime) {
  // The cursor moves inside the composition and the menu follows it.
  pime.restart();
  pime.type(keysFor('당롕걱')); // begins 東寧
  assert.equal(pime.shown, '당롕걱');
  pime.key('Left');
  assert.equal(pime.cursor, 2);
  assert.equal(pime.controller.activeCandidates[0].entry.hanri, '東寧');
  pime.key('Home');
  assert.deepEqual([pime.cursor, pime.showing], [0, false]);
  pime.key('End');
  assert.deepEqual([pime.cursor, pime.showing], [3, true]);
  pime.key('Left');
  pime.key('Left');
  assert.equal(pime.cursor, 1);
  pime.key('Right');
  assert.equal(pime.cursor, 2);
  assert.deepEqual(pime.commits, []);
  // Enter takes the candidate before the cursor and ends the composition (plan 5.1).
  pime.key('Enter');
  assert.deepEqual(pime.commits, ['東寧걱']);
}

// PIME counts the cursor in characters, so a Hanri beyond the BMP counts once.
function checkCursorBeyondBmp() {
  const pime = new Pime();
  pime.type('zml');
  const { session } = pime.state.client;
  pime.state.client.control.value = '𦤾킈';
  pime.state.client.control.setSelectionRange(4, 4);
  const reply = pime.send('onKeyDown', pime.event('Left'), true);
  assert.equal(reply.compositionString, '𦤾킈');
  assert.equal(reply.compositionCursor, 1);
  assert.equal(session.composing().cursor, 2);
}

// Autocorrect, with the cases Android and the web are held to, on the physical neighbour table.
function checkAutocorrect(pime) {
  let typedCases = 0;
  for (const [typed, , ids, certain, only] of fixture.corrections) {
    const keys = keysFor(typed);
    if (keys === null) continue;
    pime.restart();
    pime.type(keys);
    const found = Array.from(pime.controller.activeCandidates.filter(c => c.correction), c => c.entry.id);
    if (only === 'touch') continue;
    typedCases += 1;
    assert.deepEqual(found, ids, `corrections: ${typed} (${keys})`);
    assert.ok(pime.controller.activeCandidates.every(c => !c.correction || c.certain === certain),
      `certainty: ${typed}`);
  }
  assert.ok(typedCases >= 5, `only ${typedCases} autocorrect cases were typed`);

  pime.restart();
  const slip = keysFor('긴이띧');
  pime.type(slip);
  pime.key('Space');
  assert.equal(pime.text, '今仔日 ');
  // No take-back at first (plan 5.4): Backspace is the app's, and Ctrl+Z is the app's undo.
  assert.equal(pime.key('Backspace'), false);
  assert.equal(pime.text, '今仔日');
  assert.deepEqual(learned(pime), {}, 'Autocorrect teaches nothing');
  return typedCases;
}

// A field that does not want new spellings gets no autocorrect (plan 5.2). PIME cannot yet say
// what a field holds, so the adapter takes the answer from fieldCorrects.
function checkFieldWithoutAutocorrect() {
  let corrects = false;
  const pime = new Pime({ fieldCorrects: () => corrects });
  const slip = keysFor('긴이띧');
  pime.type(slip);
  assert.ok(!pime.controller.activeCandidates.some(c => c.correction || c.segments?.some(s => s.correction)));
  pime.key('Space');
  assert.ok(!pime.text.includes('今仔日'), pime.text);
  corrects = true;
  pime.restart();
  pime.type(slip);
  pime.key('Space');
  assert.equal(pime.text, '今仔日 ', 'asked again as each composition starts');
}

// Whatever was already handed to the app still counts for the apostrophe rule, until the
// cursor may have moved (plan 4.4).
function checkApostropheAcrossCommits(pime) {
  const afterApostrophe = () => {
    pime.type('zml');
    const hanri = hanriRows(pime).length;
    pime.key('Escape');
    pime.key('Escape');
    return hanri === 0;
  };
  for (const asksTwice of [false, true]) {
    pime.restart();
    pime.type("'dp,");
    assert.equal(pime.text, '’에,');
    assert.ok(afterApostrophe(), 'still Hangul after punctuation');
    // Keys the app keeps are noted once each, however often the app asks about them.
    pime.key('1', {}, { asksTwice });
    pime.key('Backspace', {}, { asksTwice });
    assert.ok(afterApostrophe(), `still Hangul after a digit and a Backspace, asked twice: ${asksTwice}`);
    pime.key('Backspace', {}, { asksTwice });
    pime.key('Backspace', {}, { asksTwice });
    assert.ok(afterApostrophe(), 'the apostrophe is still there');
    pime.key('Backspace', {}, { asksTwice });
    assert.ok(!afterApostrophe(), 'deleted past the apostrophe');
    pime.restart();
    pime.type("'dp,");
    pime.key('Space', {}, { asksTwice });
    assert.ok(!afterApostrophe(), 'a space ends the stretch');
    for (const [name, modifiers] of [['Enter', {}], ['Left', {}], ['Home', {}], ['End', {}], ['Escape', {}],
      ['v', { ctrl: true }]]) {
      pime.restart();
      pime.type("'dp,");
      pime.key(name, modifiers, { asksTwice });
      assert.ok(!afterApostrophe(), `${name} resets what was sent`);
    }
  }
}

function checkModes(pime) {
  const icons = () => [...pime.buttons.values()].map(button => path.basename(button.icon));
  const TLI = ['icon.ico', 'icon.ico'];
  const ENGLISH = ['mode-latin.ico', 'mode-latin.ico'];

  // Right Alt, tapped alone, switches. It reaches TLI as one message from the hook in TLI's build
  // or, where that cannot run, as the key events TSF reports: both do the same.
  for (const [how, tap] of [['hook', () => pime.switchKey()], ['TSF', () => pime.tapAlt()]]) {
    pime.restart();
    assert.deepEqual(icons(), TLI, how);
    assert.equal(tap(), true, `${how}: the app does not see Right Alt, or a tap would open its menu`);
    assert.deepEqual(icons(), ENGLISH, how);
    assert.equal(pime.key('z'), false);
    assert.equal(pime.key("'"), false);
    assert.equal(pime.key('Space'), false);
    assert.equal(pime.text, "z' ", `${how}: English mode types into the app as typed`);
    tap();
    assert.deepEqual(icons(), TLI, how);
    assert.equal(pime.key('z'), true);

    // Tapped while composing, it finishes the composition as typed, once.
    pime.restart();
    pime.type(KHI_CHIAH_PNG);
    tap();
    assert.deepEqual([pime.commits, pime.composing, icons()], [['킈쟣븡'], false, ENGLISH], how);
    assert.equal(pime.key('a'), false);
    tap();
  }

  // No edit session was granted: the mode changes, and the next key finishes the composition.
  pime.restart();
  pime.type('zml');
  pime.switchKey({ canEdit: false });
  assert.deepEqual([pime.commits, pime.composing, icons()], [[], true, ENGLISH]);
  assert.equal(pime.key('a'), false);
  assert.deepEqual([pime.commits, pime.text], [['킈'], '킈a']);
  pime.switchKey();

  // Held, or used with another key, it does nothing. Left Alt and AltGr (Ctrl with Right Alt) are
  // the app's.
  for (const tap of [{ right: false }, { ctrl: true }, { held: 900 }, { then: 'F5' }]) {
    pime.restart();
    const tlis = !tap.ctrl && tap.right !== false;
    assert.equal(pime.tapAlt(tap), tlis, `whose key: ${JSON.stringify(tap)}`);
    assert.deepEqual(icons(), TLI, JSON.stringify(tap));
  }

  // Shift never switches: on the website it switches the website's own keyboard.
  pime.restart();
  pime.tapShift();
  assert.deepEqual(icons(), TLI);
  pime.type('zml');
  pime.tapShift();
  assert.deepEqual([icons(), pime.commits, pime.shown], [TLI, [], '킈']);
  pime.restart();
  pime.tapShift({ then: 'R' });
  assert.equal(pime.key('k'), true);
  assert.equal(pime.shown, '까');

  // The hint says so, on the taskbar button and under the candidates.
  for (const button of pime.buttons.values()) {
    assert.match(button.tooltip, /\(Right Alt\)/);
    assert.doesNotMatch(button.tooltip, /Shift/);
  }
  assert.equal(pime.ui.candFooter, 'Right Alt: English');

  // The mode button. A command reply cannot change text, so the next key finishes it.
  pime.restart();
  pime.type('zml');
  pime.send('onCommand', { id: 1, type: 0 });
  assert.deepEqual(icons(), ['mode-latin.ico', 'mode-latin.ico']);
  assert.equal(pime.key('a'), false);
  assert.deepEqual([pime.commits, pime.text], [['킈'], '킈a']);
  pime.send('onCommand', { id: 1, type: 0 });

  // Caps Lock: letters go to the app as Latin capitals.
  pime.restart();
  pime.type('zml');
  assert.equal(pime.key('a', { caps: true }), false);
  assert.equal(pime.text, '킈A');
  assert.equal(pime.key('b', { caps: true }), false);
  assert.equal(pime.key('b'), true);

  pime.send('onDeactivate');
  assert.equal(pime.buttons.size, 0);
  pime.send('onActivate', { isKeyboardOpen: true });
  assert.equal(pime.buttons.size, 2);
  pime.send('onActivate', { isKeyboardOpen: true });
  assert.ok(!pime.replies.at(-1).reply.addButton, 'buttons are added once');
}

// When the app ends the composition it already has the text: nothing is committed again.
function checkTermination(pime) {
  for (const how of ['forced', 'click', 'closed']) {
    pime.restart();
    pime.type("'dp");
    if (how === 'closed') {
      pime.send('onKeyboardStatusChanged', { opened: false });
      pime.terminate(false);
    } else pime.terminate(how === 'forced');
    assert.equal(pime.text, '’에', how);
    assert.equal(pime.state.client.control.value, '', `${how}: the session is clear`);
    pime.type('zml');
    assert.equal(pime.shown, '킈', `${how}: a clean composition`);
    assert.deepEqual(Array.from(hanriRows(pime)), [], `${how}: what the app kept counts as sent`);
    assert.deepEqual(pime.commits, [], how);
  }
  // A click leaves PIME's candidate window up; the next key reply closes it.
  pime.restart();
  pime.type('zml');
  pime.terminate(false);
  assert.ok(pime.showing);
  pime.key("'");
  pime.key('Escape');
  assert.equal(pime.showing, false);
}

// A rare Hanri the app's fonts cannot draw gets a Hangul twin right after it.
function checkRareHanri() {
  const real = new Pime();
  const rare = engine.dictionary.entries.find(e => e.active && !e.autoSandhi && e.kind === 'plain_hanri' &&
    [...e.hanri].length > 1 && [...e.hanri].some(c => c.codePointAt(0) > 0xFFFF) && keysFor(e.readingBase));
  assert.ok(rare, 'Missing a rare-Hanri word to test');
  real.type(`zml${keysFor(rare.readingBase)}`);
  assert.equal(real.state.client.session.items().length, real.controller.activeCandidates.length,
    'base Windows 11 fonts draw every Hanri here, so no twin is offered (spike S8)');

  const pime = new Pime({ canDraw: char => char.codePointAt(0) <= 0xFFFF });
  pime.type(`zml${keysFor(rare.readingBase)}`);
  const items = pime.state.client.session.items();
  assert.equal(items.length, pime.controller.activeCandidates.length +
    items.filter(item => item.written).length);
  assert.ok(items[1].written?.startsWith('去'), 'the twin follows its phrase');
  assert.ok(![...items[1].written].some(c => c.codePointAt(0) > 0xFFFF));
  assert.ok(pime.candidates[1].startsWith(items[1].written));
  pime.key('Down');
  assert.equal(pime.selected, 1, 'the twin can be highlighted');
  pime.key('Down');
  assert.equal(pime.selected, 2, 'and the highlight moves past it');
  pime.key('Up');
  pime.key('Enter');
  assert.equal(pime.text, items[1].written);

  const { ranges } = JSON.parse(read('windows/pime/tli/windows-font-coverage.json'));
  const covered = code => ranges.some(([from, to]) => code >= from && code <= to);
  assert.ok(covered('去'.codePointAt(0)) && !covered(0x10FFFD));
  ranges.forEach(([from, to], index) => assert.ok(from <= to && (!index || from > ranges[index - 1][1] + 1)));
}

function checkFailure() {
  const reports = [];
  const pime = new Pime({ report: (method, error) => reports.push([method, error.message]) });
  pime.type(KHI_CHIAH_PNG);
  pime.state.client.session.type = () => { throw new Error('boom'); };
  pime.key('a');
  assert.deepEqual(pime.commits, ['킈쟣븡'], 'what was typed reaches the app');
  assert.equal(reports[0][0], 'onKeyDown');
  pime.clear();
  pime.type(KHI_CHIAH_PNG);
  assert.equal(pime.shown, '킈쟣븡', 'and the next key starts afresh');
  pime.key('Space');
  pime.switchKey();
  assert.equal(path.basename(pime.buttons.get('switch-mode').icon), 'mode-latin.ico', 'the button still follows');

  // A failure while Right Alt finishes a composition keeps the text too.
  const switching = new Pime({ report: () => {} });
  switching.type('zml');
  switching.state.client.session.commitBuffer = () => { throw new Error('boom'); };
  switching.switchKey();
  assert.deepEqual(switching.commits, ['킈']);

  // The real report names the failure without anything that could quote typed text.
  const noisy = new Pime();
  noisy.type('zml');
  noisy.state.client.session.type = () => { throw new TypeError('cannot read 킈쟣븡'); };
  const written = [];
  const stderr = process.stderr.write;
  process.stderr.write = chunk => { written.push(String(chunk)); return true; };
  try { noisy.key('a'); } finally { process.stderr.write = stderr; }
  assert.match(written.join(''), /TLI: onKeyDown failed \(TypeError\)/);
  assert.doesNotMatch(written.join(''), /[ᄀ-ᇿ㄰-㆏가-힣]|cannot read/u);
}

// An input method sees every key in every app: it may write only the learned-word file.
async function checkNoTextWritten() {
  for (const file of fs.readdirSync(tli).filter(name => name.endsWith('.js'))) {
    const source = read(`windows/pime/tli/${file}`);
    assert.doesNotMatch(source, /console\.(log|info|warn|error|debug|trace)\(/, `${file} prints nothing`);
    assert.doesNotMatch(source, /require\(\s*['"](node:)?(http|https|http2|net|dns|tls|dgram|child_process)['"]\s*\)|\bfetch\(|WebSocket/,
      `${file} stays offline`);
  }
  const pime = new Pime();
  pime.type('zml');
  const writes = [];
  const restore = [];
  const spy = (target, name, describe) => {
    const original = target[name];
    restore.push(() => { target[name] = original; });
    target[name] = function spied(...args) {
      const destination = describe(...args);
      if (destination !== null) writes.push(`${name}: ${destination}`);
      return original.apply(this, args);
    };
  };
  const writing = flags => typeof flags === 'string' && /[wa+]/.test(flags);
  for (const name of ['writeFileSync', 'writeFile', 'appendFileSync', 'appendFile']) {
    spy(fs, name, target => (typeof target === 'number' ? null : String(target)));
  }
  spy(fs, 'openSync', (target, flags) => (writing(flags) ? String(target) : null));
  spy(fs, 'createWriteStream', target => String(target));
  spy(fs, 'renameSync', (from, to) => String(to));
  spy(process.stdout, 'write', () => 'stdout');
  spy(process.stderr, 'write', () => 'stderr');
  try {
    pime.key('Space');
    pime.type(`${KHI_CHIAH_PNG} 'dp, ${keysFor('긴이띧')} `);
    pime.type('zml');
    pime.key('Down');
    pime.key('Enter');
    await settled();
  } finally {
    restore.forEach(undo => undo());
  }
  assert.ok(writes.length, 'the choice was saved');
  const folder = path.dirname(pime.preferenceFile);
  for (const entry of writes) {
    const target = entry.slice(entry.indexOf(': ') + 2);
    assert.equal(path.dirname(target), folder, entry);
    assert.ok(path.basename(target).startsWith('candidate-preferences-v1.json'), entry);
  }
  assert.deepEqual(fs.readdirSync(folder), ['candidate-preferences-v1.json'], 'no lock or temporary file is left');
  const saved = JSON.parse(fs.readFileSync(pime.preferenceFile, 'utf8'));
  assert.deepEqual(Object.keys(saved), ['version', 'selections']);
  assert.equal(Object.keys(saved.selections).length, 1, 'only the chosen word is recorded');
}

// The same behaviour as FilePreferenceStore (tools/check_adaptive_safeguards.py and
// tests/test_dictionary_preference_writes.py).
function checkPreferenceStore() {
  const cases = JSON.parse(read('tests/fixtures/adaptive-safeguard-cases.json'));
  const file = path.join(temporary, 'store', 'nested', 'preferences.json');
  const open = () => createPreferenceStore({
    activeIds: cases.ids, sanitize: engine.engine.sanitizeCandidatePreferences,
    lookupKey: engine.engine.adaptiveLookupKey, file,
  });
  const store = open();
  const lock = `${file}.lock`;
  const onDisk = () => JSON.parse(fs.readFileSync(file, 'utf8')).selections;
  assert.deepEqual(store.load().selections, {});
  assert.ok(!fs.existsSync(file));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  for (const raw of ['', '{broken', 'null', '[]', '42', '{"version":999}']) {
    fs.writeFileSync(file, raw);
    assert.deepEqual(open().load(), { version: 1, selections: {} }, raw);
  }
  fs.writeFileSync(file, JSON.stringify(cases.mixed));
  assert.deepEqual(open().load(), cases.sanitized);
  store.reset();
  for (const context of cases.contexts) assert.equal(store.record(context, 'A'), 1, context);
  assert.equal(store.record('', 'A'), 0);
  assert.equal(store.record('unknown', 'stale'), 0);
  assert.equal(store.record('unknown', []), 0);

  // Counts from two stores add up; a reset by one clears the other.
  store.reset();
  const other = open();
  store.record('x', 'A');
  other.record('x', 'B');
  assert.equal(store.record('x', 'B'), 2);
  assert.deepEqual(other.load().selections.x, { A: 1, B: 2 });
  other.reset();
  assert.deepEqual(store.load().selections, {});
  for (let times = 0; times < 300; times += 1) store.record('x', 'E');
  assert.equal(other.load().selections.x.E, 255);

  // Another writer's fresh lock defers the write without losing it.
  store.reset();
  fs.writeFileSync(lock, 'someone-else');
  const before = fs.readFileSync(file, 'utf8');
  assert.equal(store.record('x', 'A'), 1);
  assert.equal(fs.readFileSync(file, 'utf8'), before, 'never an unlocked write');
  assert.equal(store.flush(), false);
  assert.equal(fs.readFileSync(lock, 'utf8'), 'someone-else', 'its owner keeps it');
  fs.unlinkSync(lock);
  assert.equal(store.flush(), true);
  assert.equal(onDisk().x.A, 1);

  // A dead writer's lock expires, as does the .lock file earlier Pad versions never removed,
  // whichever way the clock has moved since.
  for (const age of [LOCK_STALE_MS + 1000, -(LOCK_STALE_MS + 60_000)]) {
    fs.writeFileSync(lock, '\0');
    const then = new Date(Date.now() - age);
    fs.utimesSync(lock, then, then);
    const count = onDisk().x.A;
    assert.equal(store.record('x', 'A'), count + 1);
    assert.equal(onDisk().x.A, count + 1);
    assert.deepEqual(fs.readdirSync(path.dirname(file)), ['preferences.json']);
  }
}

// Both runtimes writing the same file at once: every count survives.
async function checkSharedWithPython() {
  const python = [process.env.PYTHON, 'python', 'python3'].filter(Boolean)
    .find(command => spawnSync(command, ['--version']).status === 0);
  assert.ok(python, 'Python is needed to check the lock the Pad takes');
  const file = path.join(temporary, 'shared', 'preferences.json');
  const times = 40;
  const pythonWorker = [
    '-X', 'utf8', '-B', '-c',
    'import sys; sys.path.insert(0, sys.argv[1]); from pathlib import Path\n' +
    'from candidate_preferences import FilePreferenceStore\n' +
    'store = FilePreferenceStore({"A"}, Path(sys.argv[2]))\n' +
    `for _ in range(${times}): store.record("x", "A")\n` +
    'assert store.flush(30)',
    path.join(root, 'tools'), file,
  ];
  const nodeWorker = ['-e',
    'const { createPreferenceStore } = require(process.argv[1]);\n' +
    'const store = createPreferenceStore({ activeIds: ["A"], file: process.argv[2],\n' +
    '  lookupKey: key => key, sanitize: payload => (payload?.version === 1 ? payload : { version: 1, selections: {} }) });\n' +
    `for (let i = 0; i < ${times}; i += 1) store.record("x", "A");\n` +
    'const until = Date.now() + 30000;\n' +
    'while (!store.flush()) if (Date.now() > until) process.exit(1);',
    path.join(tli, 'preference-store.js'), file,
  ];
  const run = (command, args) => new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let errors = '';
    child.stderr.on('data', chunk => { errors += chunk; });
    child.on('error', reject);
    child.on('close', code => (code === 0 ? resolve() : reject(new Error(`${command} failed: ${errors}`))));
  });
  await Promise.all([run(python, pythonWorker), run(process.execPath, nodeWorker),
    run(python, pythonWorker), run(process.execPath, nodeWorker)]);
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).selections.x.A, times * 4);
  assert.deepEqual(fs.readdirSync(path.dirname(file)), ['preferences.json']);
}

// The backend as TLI's launcher runs it: PIME's server.js loads the module, which then warms up by
// itself, so that the first app waits for nothing. A stand-in server.js reports what that cost.
function checkWarmStart() {
  const folder = path.join(temporary, 'backend');
  fs.mkdirSync(folder);
  const file = path.join(folder, 'preferences.json');
  fs.writeFileSync(path.join(folder, 'server.js'), `
    const service = require(${JSON.stringify(path.join(tli, 'index.js'))});
    const listening = performance.now();
    setImmediate(() => {
      const ready = performance.now();
      let state = service.textReducer({ method: 'init', seqNum: 1, isWindows8Above: true }, { env: {} });
      const key = { keyCode: 0x5A, charCode: 0x7A, keyStates: new Array(256).fill(0) };
      state = service.textReducer({ method: 'onKeyDown', seqNum: 2, ...key }, state);
      const { compositionString } = service.response({ seqNum: 2 }, state);
      console.log(JSON.stringify({ warm: ready - listening, first: performance.now() - ready, compositionString }));
    });`);
  const result = spawnSync(process.execPath, ['server.js'], {
    cwd: folder, encoding: 'utf8', env: { ...process.env, TANGLIENGIM_CANDIDATE_PREFERENCES_PATH: file },
  });
  assert.equal(result.stderr, '');
  const { warm, first, compositionString } = JSON.parse(result.stdout);
  assert.equal(compositionString, 'ㅋ', 'warming up leaves nothing behind');
  // A ratio, not a time, so a slow machine cannot fail it: unwarmed, `first` is nearly all of it.
  assert.ok(first < warm / 4, `the first app waited ${first.toFixed(0)} ms after a ${warm.toFixed(0)} ms warm-up`);
  assert.ok(!fs.existsSync(file), 'warming up teaches nothing');
}

(async () => {
  const pime = new Pime();
  checkActivation(pime);
  const spaceCases = checkSpaceAndEnter(pime);
  checkKeys(pime);
  checkTypedSandhiMenu();
  await checkMenuAndLearning();
  await checkCandidateClick();
  checkCursor(pime);
  checkCursorBeyondBmp();
  const correctionCases = checkAutocorrect(pime);
  checkFieldWithoutAutocorrect();
  checkApostropheAcrossCommits(pime);
  checkModes(pime);
  checkTermination(pime);
  checkRareHanri();
  checkFailure();
  checkWarmStart();
  await checkNoTextWritten();
  checkPreferenceStore();
  await checkSharedWithPython();
  console.log(`OK: Windows input method; keys, menu, clicks, modes, learning shared with Python, no typed text written, ${spaceCases} shared Space cases and ${correctionCases} autocorrect cases typed as keys.`);
})().catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => fs.rmSync(temporary, { recursive: true, force: true }));
