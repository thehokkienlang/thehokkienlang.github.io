// The menu shows its readings in the sandhi the typed run is written in (Haru, 2026-12-01), in the web
// IME and so in the Android keyboard and the Translator. Only Singapore open sandhi (tone 4: 겅4ᄌᆤ4웨5)
// keeps the menu Singapore; Taipei sandhi, no sandhi marks, or a mix of the two (겅1ᄌᆤ4웨5) shows
// the Taipei readings the dictionary stores. Lookup reads the run as Taipei either way, and what a
// Hanri choice writes never changes. The desktop Pad's cases are in tests/test_phrase_conversion.py.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const { loadDictionaryData } = require('../tools/dictionary_data.cjs');
const data = loadDictionaryData(path.join(root, 'public/data/hokkien-hanri-dict.json'));

function element() {
  const listeners = {};
  return {
    value: '', textContent: '', className: '', selectionStart: 0, selectionEnd: 0, children: [], listeners,
    classList: { add() {}, toggle() {} }, setAttribute() {}, focus() {},
    addEventListener(name, fn) { listeners[name] = fn; },
    setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; },
    replaceChildren(...items) { this.children = items; },
    append(...items) { this.children.push(...items); },
  };
}
const storage = new Map();
const context = vm.createContext({
  console,
  document: { addEventListener() {}, createElement: element, createDocumentFragment: element,
    createTextNode: text => ({ textContent: text, children: [] }) },
  localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
});
context.window = context;
for (const file of ['shared/web-hangul-ime.js', 'shared/web-ime-core.js']) vm.runInContext(read(file), context);
const core = context.TangliengimImeCore;
const index = core.createDictionaryIndex(data.entries);
const plain = value => JSON.parse(JSON.stringify(value));

// Type as the IME does: tone digits stay hidden and tell the menu what was typed.
function menuFor(typed) {
  const ime = core.createTextImeController({ control: element(), candidateContainer: element(),
    entries: data.entries, dictionaryIndex: index, candidateLimit: 9 });
  for (const char of typed) ime.insertText(char);
  return { ime, list: ime.activeCandidates };
}
const shown = candidate => candidate.displayReading ?? candidate.entry.reading;
const reading = (typed, kind) => {
  const candidate = menuFor(typed).list.find(item => item.entry.kind === kind);
  assert.ok(candidate, `${kind} candidate for ${typed}`);
  return shown(candidate);
};

// The user's example: only Singapore marks keep the menu Singapore; a mix is all Taipei.
assert.equal(reading('겅4ᄌᆤ4웨5', 'phrase'), '겅4ᄌᆤ4웨5', 'Singapore run stays Singapore');
assert.equal(reading('겅1ᄌᆤ4웨5', 'phrase'), '겅1ᄌᆤ1웨5', 'a mix shows Taipei, in every syllable');
assert.equal(reading('겅1ᄌᆤ1웨5', 'phrase'), '겅1ᄌᆤ1웨5', 'a Taipei run stays Taipei');
assert.equal(reading('겅4ᄌᆤ1웨5', 'phrase'), '겅1ᄌᆤ1웨5', 'a mix the other way shows Taipei');
const unmarked = menuFor('겅ᄌᆤ웨5').list.find(item => item.entry.kind === 'phrase');
assert.equal(unmarked.displayReading, undefined, 'no sandhi marks shows the stored readings');
assert.equal(unmarked.entry.reading, '겅5ᄌᆤ2웨5');

// A word: its stored reading (歹勢 팰1세) is shown as Singapore for a Singapore run, whatever the entry.
const singapore = menuFor('팰4세').list;
assert.ok(singapore.length, 'a menu for a Singapore run');
for (const candidate of singapore) {
  assert.equal(candidate.dialect, 'singapore');
  assert.equal(candidate.displayReading, core.taipeiSandhiToSingapore(candidate.entry.reading),
    `${candidate.entry.hanri} is shown as Singapore`);
}
assert.equal(shown(singapore.find(item => item.entry.hanri === '歹勢')), '팰4세');
// The entries themselves are the shared dictionary rows, which stay in Taipei.
assert.equal(singapore.find(item => item.entry.hanri === '歹勢').entry.reading, '팰1세', 'stored readings are never changed');
for (const candidate of menuFor('팰1세').list) assert.equal(candidate.displayReading, undefined, 'Taipei menus show the stored reading');

// The menu offers the same words in the same order whichever sandhi was typed.
const words = list => plain(list.map(item => [item.entry.id || null, item.entry.hanri, item.start, item.end]));
assert.deepEqual(words(menuFor('팰4세').list), words(menuFor('팰1세').list), 'lookup reads Singapore as Taipei');
assert.deepEqual(words(menuFor('겅4ᄌᆤ4웨5').list), words(menuFor('겅1ᄌᆤ1웨5').list), 'the phrase is found either way');

// A Hangul choice keeps the tones that were typed: Singapore ones stay Singapore. (Tones typed on
// the syllables always survive a choice, so a mixed run keeps its own mix; only the menu's rows
// show it as Taipei.)
for (const [typed, tones] of [['팰4세', ['팰4']], ['팰1세', ['팰1']], ['겅4ᄌᆤ4웨5', ['겅4', 'ᄌᆤ4', '웨5']],
  ['겅1ᄌᆤ4웨5', ['겅1', 'ᄌᆤ4', '웨5']]]) {
  const { ime, list } = menuFor(typed);
  const plainHangul = list.find(item => item.entry.kind === 'hangul_plain');
  ime.applyCandidate(plainHangul, true);
  const kept = plain(ime.getHangulToneReadingsForDisplay(ime.control.value).map(span => span.reading));
  assert.deepEqual(kept, tones, `Hangul choice keeps the tones: ${typed}`);
}

// What a Hanri choice writes is the same in both dialects.
for (const typed of ['팰4세', '팰1세']) {
  const { ime, list } = menuFor(typed);
  ime.applyCandidate(list.find(item => item.entry.hanri === '歹勢'), true);
  assert.equal(ime.control.value, '歹勢', `Hanri written: ${typed}`);
}

console.log('OK: the menu shows readings in the sandhi the typed run is written in.');
