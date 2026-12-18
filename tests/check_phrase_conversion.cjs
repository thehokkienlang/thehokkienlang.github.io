// Phrase conversion in the web IME and the Android keyboard's engine
// (docs/ime-phrase-conversion-plan.md). The shared cases also run against the desktop engine in
// tests/test_phrase_conversion.py.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const { loadDictionaryData } = require('../tools/dictionary_data.cjs');
const data = loadDictionaryData(path.join(root, 'public/data/hokkien-hanri-dict.json'));
const { cases, afterApostrophe, twins, corrections } = JSON.parse(read('tests/fixtures/phrase-conversion-cases.json'));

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

function controller(options = {}) {
  return core.createTextImeController({ control: element(), candidateContainer: element(),
    entries: data.entries, dictionaryIndex: index, candidateLimit: 9, ...options });
}
// Type as the IME does: tone digits stay hidden and only pick candidates.
function type(ime, typed) {
  for (const char of typed) ime.insertText(char);
  return ime.activeCandidates;
}
const menu = list => Array.from(list, c => [c.entry.id || null, c.entry.hanri, c.entry.reading, c.start, c.end]);
const keyEvent = key => ({ key, preventDefault() {} });
function units(typed) {
  const result = [];
  for (let at = 0; at < typed.length;) {
    let { end } = core.readingUnitAt(typed, at);
    if (/[1-5]/.test(typed[end] || '')) end += 1;
    result.push(typed.slice(at, end));
    at = end;
  }
  return result;
}

// 1. The shared cases, against the pure engine functions and through the controller's menu.
for (const testCase of cases) {
  // The engine splits only what follows the last apostrophe, as the menu does, and offers no
  // phrase for text a typed apostrophe attaches.
  const typedUnits = units(testCase.typed.split('’').at(-1));
  const lookup = core.phraseSpanLookup(index.candidatesByReading, typedUnits);
  let suffix = 0;
  // The menu's top word spelled as typed; a twin-vowel or corrected word does not count.
  for (let length = typedUnits.length; length > 0 && !suffix; length -= 1) {
    const words = lookup(typedUnits.length - length, typedUnits.length);
    if (words.length && !words.twins && !words.corrections) suffix = length;
  }
  const result = core.followsApostrophe(testCase.typed, testCase.typed.length)
    ? null : core.phraseForRun(typedUnits, lookup, suffix);
  const segments = result && Array.from(result.segments, s => [s.startUnit, s.endUnit, s.entry?.id || null]);
  assert.deepEqual(plain(segments), testCase.phrase, `engine: ${testCase.name}`);

  const ime = controller();
  const list = type(ime, testCase.typed);
  const phrases = list.filter(c => c.entry.kind === 'phrase');
  assert.equal(phrases.length, testCase.phrase ? 1 : 0, `menu: ${testCase.name}`);
  if (testCase.phrase) {
    assert.equal(list[0].entry.kind, 'phrase', `the phrase is first: ${testCase.name}`);
    assert.deepEqual(plain(Array.from(list[0].segments, s => s.entry?.id || null)),
      testCase.phrase.map(([, , id]) => id), `menu words: ${testCase.name}`);
    assert.equal(list[0].entry.hanri, testCase.text, `menu text: ${testCase.name}`);
    assert.equal(list[0].entry.reading, testCase.reading, `menu reading: ${testCase.name}`);
    // The menu shows it in the sandhi that was typed (Haru, 2026-12-01), so a typed open 4 stays a 4.
    const dialect = core.typedSandhiDialect(testCase.typed);
    assert.equal(list[0].displayReading ?? list[0].entry.reading,
      core.readingInSandhiDialect(testCase.reading, dialect), `menu reading as typed: ${testCase.name}`);
    assert.doesNotMatch(list[0].entry.hanri + list[0].entry.reading, /\s/u, `no added space: ${testCase.name}`);
    ime.applyCandidate(list[0]);
    const head = testCase.typed.slice(0, testCase.typed.lastIndexOf('’') + 1);
    assert.equal(ime.control.value, head.replace(/[1-5]/g, '') + testCase.text, `written: ${testCase.name}`);
  }
  // Without phrase conversion the rest of the menu is the same, in the same order.
  const shown = type(controller(), testCase.typed);
  const before = controller();
  before.findPhraseCandidate = () => null;
  const ordinary = menu(type(before, testCase.typed));
  const rest = menu(shown.filter(c => c.entry.kind !== 'phrase'));
  assert.deepEqual(rest, ordinary.slice(0, rest.length), `ordinary candidates unchanged: ${testCase.name}`);
  assert.equal(shown.length, Math.min(9, ordinary.length + phrases.length), `menu length: ${testCase.name}`);
}
assert.deepEqual(plain(controller().preferences.snapshot().selections), {}, 'Showing menus must not learn');

// After a typed apostrophe the menu offers only Hangul, whichever way a choice is made.
const isHangul = candidate => ['hangul_override', 'hangul_plain'].includes(candidate.entry.kind);
for (const [typed, written] of afterApostrophe) {
  const list = type(controller(), typed);
  assert.ok(list.length, `a menu is still offered: ${typed}`);
  assert.deepEqual(Array.from(list.filter(c => !isHangul(c)), c => c.entry.hanri), [], `no Hanri: ${typed}`);
  for (let position = 0; position < list.length; position += 1) {
    const ime = controller();
    ime.applyCandidate(type(ime, typed)[position]);
    assert.deepEqual(ime.control.value.match(/\p{Script=Han}/gu), typed.match(/\p{Script=Han}/gu),
      `choice ${position + 1} writes no new Hanri: ${typed}`);
    assert.ok(ime.control.value.includes('’'), `the typed apostrophe stays: ${typed}`);
    if (!position) assert.equal(ime.control.value, written, `first choice: ${typed}`);
  }
}
// Directly after ’ the apostrophe form comes first, with its own reading: ’이 is not 이5.
{
  const ime = controller();
  const list = type(ime, '’이');
  assert.equal(list[0].entry.id, 'U+2019_U+C774_00');
  ime.applyCandidate(list[0]);
  assert.deepEqual(plain(ime.getRememberedHangulReadings().map(s => [s.hangul, s.reading])), [['’이', '’이']]);
}
// Without a typed apostrophe nothing changes, and choices made after ’ are learned apart.
{
  const first = typed => type(controller(), typed)[0].entry.hanri;
  assert.deepEqual([first('에'), first('킈')], ['會', '去']);
  const ime = controller();
  for (let times = 0; times < 5; times += 1) {
    ime.clear();
    type(ime, '꽈’에');
    ime.candidateContainer.children[0].listeners.click();
  }
  assert.deepEqual(Object.keys(ime.preferences.snapshot().selections), ['’에']);
  assert.equal(first('에'), '會', 'Choosing ’에 after an apostrophe does not move it above 會');
  ime.preferences.reset();
}
// Only a space or a line break ends it: what follows converts again.
for (const text of ['꽈’에 킈쟣븡', '꽈’에\n킈쟣븡', '꽈’에　킈쟣븡', '꽈’에, 킈쟣븡']) {
  assert.equal(type(controller(), text)[0].entry.hanri, '去食飯', JSON.stringify(text));
}

// 2. The plan's headline menu: the whole phrase first, the word it used to offer still below.
{
  const list = type(controller(), '킈쟣븡');
  assert.deepEqual(Array.from(list.slice(0, 3), c => c.entry.hanri), ['去食飯', '食飯', '쟣븡']);
  assert.equal(list[0].entry.reading, '킈2쟣븡5', 'Joined words show sandhi tones, with no space added');
  assert.equal(list[1].start, 1, '食飯 still replaces only 쟣븡');
}

// 3. segmentReadingRun on its own: the tie-breaks of section 4.3.
{
  const entry = (name, order) => ({ id: name, canonicalKey: [order] });
  // A list stands as given (a twin word carries its swaps); a single word becomes a list.
  const table = words => (i, j) => {
    const found = words[`${i}-${j}`];
    return Array.isArray(found) ? found : found ? [found] : [];
  };
  const split = (count, words) => Array.from(core.segmentReadingRun(Array(count).fill('x'), table(words)).segments,
    s => `${s.startUnit}-${s.endUnit}${s.entry ? `:${s.entry.id}` : ''}`);
  assert.deepEqual(split(3, { '0-1': entry('a', 1), '1-3': entry('bc', 2), '1-2': entry('b', 3), '2-3': entry('c', 4) }),
    ['0-1:a', '1-3:bc'], 'Fewest words');
  assert.deepEqual(split(3, { '0-2': entry('ab', 1), '2-3': entry('c', 2), '0-1': entry('a', 3), '1-3': entry('bc', 4) }),
    ['0-1:a', '1-3:bc'], 'Longest last word, although the other split sorts first');
  assert.deepEqual(split(3, { '0-2': entry('ab', 1), '1-3': entry('bc', 0) }),
    ['0-1', '1-3:bc'], 'With a syllable left over, the longest last word still wins');
  // Two splits ending in the same last word: the earlier words decide, left to right.
  const tie = {
    '0-1': entry('p', 5), '1-3': entry('q', 6), '0-2': entry('r', 1), '2-3': entry('s', 9), '3-4': entry('end', 1),
  };
  assert.deepEqual(split(4, tie), ['0-2:r', '2-3:s', '3-4:end'], 'Then canonical order from the left');
  // Cost: syllables left over, twin vowels swapped, words plus corrections, corrections,
  // words, static slots.
  assert.deepEqual(Array.from(core.segmentReadingRun(['x', 'x'], () => []).cost), [2, 0, 0, 0, 0, 0]);
  // A correction costs as much as one extra word: it wins only when it saves two or more.
  const fixed = Object.assign([entry('fixed', 0)], { corrections: 1 });
  assert.deepEqual(split(3, { '0-3': fixed, '0-1': entry('a', 1), '1-2': entry('b', 2), '2-3': entry('c', 3) }),
    ['0-3:fixed'], 'One corrected word before three words');
  assert.deepEqual(split(2, { '0-2': fixed, '0-1': entry('a', 1), '1-2': entry('b', 2) }),
    ['0-1:a', '1-2:b'], 'At the same total, the words as typed');
  assert.deepEqual(split(2, { '0-2': fixed, '0-1': entry('a', 1) }),
    ['0-2:fixed'], 'A corrected word before a syllable left over');
  // A word found only through a twin vowel loses to the spelling as typed, even when it would
  // make fewer words.
  const twinWord = Object.assign([entry('twin', 0)], { twins: 1 });
  assert.deepEqual(split(2, { '0-2': twinWord, '0-1': entry('a', 1), '1-2': entry('b', 2) }),
    ['0-1:a', '1-2:b'], 'Typed spelling before a twin');
  assert.deepEqual(split(2, { '0-2': twinWord, '0-1': entry('a', 1) }),
    ['0-2:twin'], 'A twin word before a syllable left over');
}

// 4. Committing writes every word and remembers each reading, as single choices would.
{
  const ime = controller();
  type(ime, '킈쟣븡');
  ime.handleKeydown(keyEvent('Enter'));
  assert.equal(ime.control.value, '去食飯');
  assert.equal(ime.control.selectionStart, 3);
  assert.deepEqual(plain(ime.getRememberedHanriReadings().map(s => [s.start, s.end, s.hanri, s.reading, s.entryId])),
    [[0, 1, '去', '킈', 'U+53BB_00'], [1, 3, '食飯', '쟣븡5', 'U+98DF_U+98EF_00']]);
  assert.deepEqual(plain(ime.preferences.snapshot().selections), {}, 'A passive phrase commit learns nothing');

  // Backspace removes one character and keeps the other word's reading; retyping restores it.
  ime.backspace();
  assert.equal(ime.control.value, '去食');
  assert.deepEqual(plain(ime.getRememberedHanriReadings().map(s => s.hanri)), ['去']);
  ime.backspace();
  type(ime, '쟣븡');
  assert.equal(ime.activeCandidates[0].entry.hanri, '食飯', 'No phrase for the word typed after 去');
}

// 5. A clicked phrase also learns nothing, so no single-word menu moves.
{
  const ime = controller();
  type(ime, '킈쟣븡');
  ime.candidateContainer.children[0].listeners.click();
  assert.equal(ime.control.value, '去食飯');
  assert.deepEqual(plain(ime.preferences.snapshot().selections), {}, 'A clicked phrase learns nothing');
}

// 6. Hanri already written is never split again or changed.
{
  const ime = controller();
  type(ime, '킈쟣븡');
  ime.applyCandidate(ime.activeCandidates[0]);
  const kept = plain(ime.getRememberedHanriReadings());
  const list = type(ime, '킈감샤');
  assert.equal(list[0].entry.hanri, '去感謝');
  assert.equal(list[0].start, 3, 'The phrase starts after the written Hanri');
  ime.applyCandidate(list[0]);
  assert.equal(ime.control.value, '去食飯去感謝');
  assert.deepEqual(plain(ime.getRememberedHanriReadings()).slice(0, 2), kept);
}

// 7. A word already chosen in Hangul is not split again either.
{
  const ime = controller();
  const list = type(ime, '쟣븡');
  ime.applyCandidate(list.find(c => c.entry.kind === 'hangul_plain'));
  assert.equal(ime.control.value, '쟣븡');
  const next = type(ime, '킈');
  assert.ok(!next.some(c => c.entry.kind === 'phrase'), 'Chosen Hangul ends the stretch');
}

// 8. Text after the cursor stays; Hangul words and unknown syllables keep their typed tones.
{
  const ime = controller();
  ime.control.value = '。';
  ime.control.setSelectionRange(0, 0);
  const list = type(ime, '꽈킈뷁2쟣븡');
  assert.equal(list[0].entry.hanri, '꽈去뷁食飯');
  ime.applyCandidate(list[0]);
  assert.equal(ime.control.value, '꽈去뷁食飯。');
  assert.equal(ime.control.selectionStart, 5);
  assert.deepEqual(plain(ime.getRememberedHangulReadings().map(s => [s.start, s.end, s.hangul, s.reading, s.explicit])),
    [[0, 1, '꽈', '꽈2', false], [2, 3, '뷁', '뷁2', true]]);
  assert.deepEqual(plain(ime.getRememberedHanriReadings().map(s => [s.start, s.hanri, s.reading])),
    [[1, '去', '킈'], [3, '食飯', '쟣븡5']]);
  const tones = ime.getHangulToneReadingsForDisplay().map(s => [s.start, s.reading]);
  assert.deepEqual(plain(tones), [[0, '꽈2'], [2, '뷁2']], 'Tone marks follow the words to their new places');
}

// 9. With visible tone marks (the dictionary editor's style) the marks leave with their words.
{
  const ime = controller();
  ime.toneInputStyle = 'digits';
  const list = type(ime, '킈쟣븡5');
  assert.equal(list[0].entry.hanri, '去食飯');
  ime.applyCandidate(list[0]);
  assert.equal(ime.control.value, '去食飯');
}

// 10. The reading shown for an unknown syllable is what was typed.
assert.equal(type(controller(), '킈뷁쟣븡')[0].entry.reading, '킈2뷁쟣븡5');

// 11. The spacing rule at the edge of a phrase: more text straight after it joins the last word,
// while punctuation, a space or an apostrophe leaves that word its citation tone.
for (const [after, reading] of [
  ['', '킈2감1샤5'], ['。', '킈2감1샤5'], [' 食', '킈2감1샤5'], ['’에', '킈2감1샤5'],
  ['食', '킈2감1샤'], ['-', '킈2감1샤'],
]) {
  const ime = controller();
  ime.control.value = after;
  ime.control.setSelectionRange(0, 0);
  assert.equal(type(ime, '킈감샤')[0].entry.reading, reading, `before ${JSON.stringify(after)}`);
}

// Twin vowels (section 11): ㅚ/ㅞ and ㅣ/ㅢ also find each other's words, after the words spelled
// as typed unless they cover more of the text, and learning never moves a twin word past them.
{
  for (const [typed, covers, ids] of twins) {
    // Check all twin matches, including those beyond the first nine visible choices.
    const ime = controller({ candidateLimit: data.entries.length });
    const list = type(ime, typed);
    assert.deepEqual(menu(type(controller(), typed)), menu(list.slice(0, 9)), 'first page for ' + typed);
    const found = list.filter(c => c.twin);
    assert.deepEqual(plain(found.map(c => c.entry.id)), ids, `twin words: ${typed}`);
    if (covers) assert.equal(ime.control.value.slice(found[0].start, found[0].end), covers, `twin span: ${typed}`);
    // Longer choices first; at the same length the spelling as typed first (Haru, 2026-12-01).
    const words = list.filter(c => c.entry.kind !== 'phrase' && !c.entry.generatedCandidate && !c.correction);
    for (let at = 1; at < words.length; at += 1) {
      const [a, b] = [words[at - 1], words[at]];
      assert.ok(a.length > b.length || (a.length === b.length && (!a.twin || b.twin)),
        `longer first, then as typed: ${typed}`);
    }
  }
  assert.deepEqual(plain(core.twinForms('외리')), [
    { form: '웨리', swaps: 1 }, { form: '외릐', swaps: 1 }, { form: '웨릐', swaps: 2 },
  ].map(plain), 'Twin spellings, fewest swaps first');
  assert.deepEqual(plain(core.twinForms('가')), [], 'No twin vowel, no twin spelling');
  // 킈ᄉᆤ: the phrase, then 起痟 (two syllables, through ㅢ/ㅣ), then the one-syllable words.
  assert.deepEqual(plain(type(controller(), '킈ᄉᆤ').slice(0, 6).map(c => c.entry.hanri)),
    ['去銷', '起痟', '銷', '消', '痟', '數'], 'longer first');

  // Picking 話 under 외 again and again never puts it above 矮 and 鞋.
  const ime = controller();
  for (let round = 0; round < 6; round += 1) {
    const list = type(ime, '외');
    ime.applyCandidate(list.find(c => c.entry.hanri === '話'), true);
    ime.control.value = '';
    ime.control.setSelectionRange(0, 0);
    ime.syncComposerFromControl();
  }
  assert.notDeepEqual(plain(ime.preferences.snapshot().selections), {}, 'The twin pick was learned');
  const learned = type(ime, '외').map(c => c.entry.hanri);
  assert.ok(learned.indexOf('話') > learned.indexOf('矮') && learned.indexOf('話') > learned.indexOf('鞋'),
    `a learned twin stays below: ${learned.join(' ')}`);
}

// Autocorrect for typing slips (docs/ime-autocorrect-plan.md).

// The neighbour tables are generated from the keyboard rows; the examples are section 3.2's.
{
  const near = (layout, key) => [...core.TYPO_LAYOUTS[layout][key]].sort();
  const keys = text => [...text].sort();
  assert.deepEqual(near('touch', 'k'), keys('jlinm'), 'ㅏ: ㅓ ㅣ ㅑ ㅜ ㅡ');
  assert.deepEqual(near('physical', 'k'), keys('jliom'));
  assert.deepEqual(near('touch', 'l'), keys('k’om'), 'ㅣ: ㅏ ’ ㅐ ㅡ');
  assert.deepEqual(near('physical', 'l'), keys('kop'), 'ㅣ: ㅏ ㅐ ㅔ');
  assert.deepEqual(near('touch', '’'), keys('lp'));
  assert.deepEqual(near('physical', '’'), []);
  const touch = Object.keys(core.TYPO_LAYOUTS.touch);
  assert.equal(touch.length, 27, 'The keys that type Hangul or ’');
  assert.equal(touch.filter(key => near('touch', key).join() !== near('physical', key).join()).length, 26);
  for (const layout of ['touch', 'physical']) {
    for (const key of touch) {
      for (const other of core.TYPO_LAYOUTS[layout][key]) {
        assert.ok(core.TYPO_LAYOUTS[layout][other].includes(key), `${layout}: ${key} and ${other} touch`);
      }
    }
  }
  const hangul = context.TangliengimHangulIme;
  assert.deepEqual(touch.filter(key => key !== '’').sort(), Object.keys(hangul.KEY_TO_JAMO)
    .filter(key => key === key.toLowerCase()).sort(), 'Every unshifted Hangul key takes part');
  assert.equal(hangul.readingKeys('긴아띧'), 'rlsdkEle');
  assert.equal(hangul.readingKeys('긴이띧'), 'rlsdlEle');
  assert.equal(hangul.readingKeys('ᄀᅷᅌᅡ’'), 'rknDk’', 'Special jamo split into their keys');
  const typed = keys => {
    const composer = new hangul.Composer();
    for (const key of keys) composer.processChar(key);
    return composer.text();
  };
  assert.equal(typed('dksgsp'), '않네');
  assert.equal(typed('ansghk'), '문화', 'A vowel moves the ㅎ to the next syllable');
  assert.equal(hangul.readingKeys('않네'), 'dksgsp');
  assert.equal(typed('D'), 'ㆁ', 'Shift+D types yesieung');
  assert.equal(typed('Dk'), 'ᅌᅡ');
  assert.equal(typed('d'), 'ㅇ');
  assert.equal(typed('G'), 'ㅎ', 'Shift+G is its plain letter');
  assert.equal(typed('A'), 'ㅁ', 'Shift+A is unchanged');
  // ㄴ + ㅎ make the final ㄶ, as ㄹ + ㅎ make ㅀ; a vowel after it takes the ㅎ back.
  assert.equal(typed('sg'), 'ㄶ');
  assert.equal(typed('dksg'), '않');
  assert.equal(typed('dksgk'), '안하');
  assert.equal(typed('fg'), 'ㅀ');
  assert.equal(typed('dkfg'), '앓');
  {
    const composer = new hangul.Composer();
    for (const key of 'dksg') composer.processChar(key);
    composer.backspace();
    assert.equal(composer.text(), '안', 'Backspace takes ㅎ off ㄶ');
  }
  assert.equal(hangul.readingKeys('ㄶ'), 'sg');
  assert.equal(hangul.readingKeys('않'), 'dksg');
  // The letters yesieung replaced are still read, and only the new ones are written.
  assert.equal(hangul.readingKeys('\u1159ᅡ'), 'Dk');
  assert.equal(hangul.normalizeReadingBase('\u1159ᅡ1\u3186'), 'ᅌᅡㆁ');
  assert.equal(hangul.readingKeys('걔'), null, 'This layout has no key for ㅒ');
  assert.equal(hangul.readingKeys('A'), null);
  const variants = Array.from(core.slipVariants('Rk', 'physical'));
  assert.ok(variants.includes('rk') && variants.includes('kR') && variants.includes('Ek'),
    'A missed Shift, a swap, and a neighbour with Shift still held');
  assert.equal(new Set(variants).size, variants.length);
  assert.ok(!variants.includes('Rk'));
  assert.ok(Array.from(core.slipVariants('y', 'physical')).every(next => next !== 'Y'), 'Shift on ㅛ is a tone');
}

// The shared cases, through each keyboard's menu.
const toneless = text => text.replace(/[1-5]/g, '');
for (const [typed, covers, ids, certain, only] of corrections) {
  for (const typoLayout of only ? [only] : ['touch', 'physical']) {
    const label = `${typoLayout}: ${typed}`;
    // Uncertain corrections can fall beyond the first page when a syllable has many readings.
    const ime = controller({ typoLayout, candidateLimit: data.entries.length });
    const list = type(ime, typed);
    assert.deepEqual(menu(type(controller({ typoLayout }), typed)), menu(list.slice(0, 9)), 'first page for ' + label);
    const found = list.filter(c => c.correction);
    assert.deepEqual(plain(found.map(c => c.entry.id)), ids, `corrections: ${label}`);
    // Without corrections, no phrase uses one and the rest of the menu is the same, but for
    // the typed Hangul a correction brings forward.
    const without = type(controller({ typoLayout: null, candidateLimit: data.entries.length }), typed);
    assert.ok(!without.some(c => c.correction || c.segments?.some(s => s.correction)), `off: ${label}`);
    const kept = menu(list.filter(c => !c.correction && c.entry.kind !== 'phrase')).map(JSON.stringify);
    for (const item of menu(without.filter(c => c.entry.kind !== 'phrase')).slice(0, kept.length)) {
      assert.ok(kept.includes(JSON.stringify(item)), `nothing replaced: ${label}`);
    }
    if (!ids.length) continue;
    assert.ok(found.every(c => c.certain === certain), `certainty: ${label}`);
    assert.equal(toneless(ime.control.value.slice(found[0].start, found[0].end)), covers, `span: ${label}`);
    const ordinary = list.filter(c => c.entry.kind !== 'phrase');
    const first = ordinary.indexOf(found[0]);
    if (certain) {
      if (first === 0) {
        assert.equal(ordinary[1].entry.kind, 'hangul_plain', `the typed Hangul is second: ${label}`);
        assert.equal(ordinary[1].start, found[0].start, label);
      }
    } else {
      assert.ok(first > 0, `an uncertain correction is never first: ${label}`);
      assert.ok(ordinary.slice(0, first).every(c => !c.correction), label);
      assert.ok(ordinary.slice(first + found.length).every(c => c.entry.generatedCandidate),
        `uncertain corrections follow every other word: ${label}`);
    }
    assert.ok(list.some(c => c.entry.kind === 'hangul_plain' && c.start === found[0].start && c.end === found[0].end),
      `what was typed stays a choice: ${label}`);
    const shown = ime.candidateContainer.children[list.indexOf(found[0])];
    assert.match(shown.className, /ime-candidate-correction/, `styling hook: ${label}`);
  }
}
{
  const list = type(controller(), '긴이띧');
  assert.deepEqual(Array.from(list.slice(0, 2), c => c.entry.hanri), ['今仔日', '긴이띧']);
  assert.equal(list[0].entry.reading, '긴5아1띧1', 'A correction shows the right spelling');
  // A slip never changes a typed tone, and one syllable is never corrected, although words
  // are one slip away from it.
  assert.ok(core.typoWordsFor('긷', 'physical', core.typoIndexFor(index.candidatesByReading)).length);
}
// A correctly spelled word with a ’ is never corrected, although ordinary lookup stops at
// the ’ and another word may be one slip away (메4’시 is not 미4’시).
{
  const spelled = new Set(data.entries.filter(e => e.active && !e.autoSandhi && !e.correctedFrom &&
    e.reading.includes('’')).map(e => e.reading));
  assert.ok(spelled.has('메4’시'));
  for (const typoLayout of ['touch', 'physical']) {
    for (const reading of spelled) {
      const ime = controller({ typoLayout });
      ime.control.value = reading;
      ime.control.setSelectionRange(reading.length, reading.length);
      const found = ime.findCandidates();
      assert.ok(!(found[0]?.correction && found[0].certain), `${typoLayout}: ${reading} is spelled right`);
    }
  }
}
// With nothing spelled as typed, uncertain corrections follow the typed Hangul.
assert.deepEqual(Array.from(type(controller(), '귀셔ㅅ'), c => [c.entry.hanri, Boolean(c.correction)]),
  [['귀셔ㅅ', false], ['歸屬', true], ['歸宿', true]]);

// A Hangul word already chosen is left alone.
{
  const ime = controller({ candidateLimit: 24 });
  const list = type(ime, '긴이');
  ime.applyCandidate(list.find(c => c.entry.kind === 'hangul_plain'), true);
  assert.equal(ime.getRememberedHangulReadings().length, 1, '이 is chosen in Hangul');
  assert.ok(!type(ime, '띧').some(c => c.correction), 'No correction across chosen Hangul');
}

// Backspace straight after an autocorrecting Enter restores what was typed (3.7).
{
  const pressEnter = ime => ime.handleKeydown(keyEvent('Enter'));
  const ways = {
    keydown: ime => ime.handleKeydown(keyEvent('Backspace')),
    beforeinput: ime => ime.handleBeforeInput({ inputType: 'deleteContentBackward', cancelable: true, preventDefault() {} }),
    method: ime => ime.backspace(),
  };
  for (const [name, backspace] of Object.entries(ways)) {
    const ime = controller();
    ime.control.value = '。';
    ime.control.setSelectionRange(0, 0);
    type(ime, '킈긴5이띧');
    pressEnter(ime);
    assert.equal(ime.control.value, '去今仔日。', name);
    backspace(ime);
    assert.equal(ime.control.value, '킈긴이띧。', `restored: ${name}`);
    assert.equal(ime.control.selectionStart, 4, name);
    assert.deepEqual(plain(ime.getRememberedHanriReadings()), [], name);
    assert.deepEqual(plain(ime.getRememberedHangulReadings().map(s => [s.reading, s.explicit])), [['긴5', true]],
      `typed tones come back: ${name}`);
    // The menu reopens, offers the correction, and no longer applies one by itself.
    assert.ok(ime.activeCandidates.some(c => c.entry.hanri === '今仔日'), name);
    assert.ok(ime.activeCandidates.some(c => c.entry.kind === 'hangul_plain' && c.entry.hanri === '긴이띧'),
      `the text as typed is still a choice: ${name}`);
    assert.ok(!ime.activeCandidates[0].correction, name);
    assert.ok(!ime.activeCandidates.some(c => c.segments?.some(s => s.correction)), name);
    pressEnter(ime);
    assert.ok(!ime.control.value.includes('今仔日'), `not corrected again: ${name}`);
    backspace(ime);
    assert.ok(!ime.control.value.includes('긴이띧'), `an ordinary Backspace now deletes: ${name}`);
  }

  // Typing anything else ends the exemption, and only the next key can undo.
  const ime = controller();
  type(ime, '긴이띧');
  pressEnter(ime);
  ime.handleKeydown(keyEvent('Backspace'));
  // Spared from autocorrection, not from conversion: the first choice is what it would be
  // without corrections.
  assert.equal(ime.activeCandidates[0].entry.hanri, '今이日', 'spared: the uncorrected phrase');
  assert.equal(type(controller({ typoLayout: null }), '긴이띧')[0].entry.hanri, '今이日');
  type(ime, 'ㄱ');
  ime.backspace();
  assert.equal(ime.activeCandidates[0].entry.hanri, '今仔日', 'typing something else ends the exemption');
  pressEnter(ime);
  type(ime, 'ㄱ');
  ime.backspace();
  assert.equal(ime.control.value, '今仔日', 'only the next key undoes');
  // A modifier alone is not the next key.
  ime.clear();
  type(ime, '긴이띧');
  pressEnter(ime);
  ime.handleKeydown(keyEvent('Shift'));
  ime.handleKeydown(keyEvent('Backspace'));
  assert.equal(ime.control.value, '긴이띧');

  // A correction the user picks is a choice: Backspace then deletes as usual.
  for (const pick of [
    chosen => chosen.candidateContainer.children[0].listeners.click(),
    chosen => { chosen.setCandidateIndex(0, true); pressEnter(chosen); },
  ]) {
    const chosen = controller();
    type(chosen, '긴이띧');
    pick(chosen);
    assert.equal(chosen.control.value, '今仔日');
    chosen.handleKeydown(keyEvent('Backspace'));
    assert.equal(chosen.control.value, '今仔');
  }
  ime.preferences.reset();
}

// Picking a correction again and again never lifts it above a choice spelled as typed.
for (const [typed, pick] of [['귀셔ㅅ', '歸宿'], ['감샤', null], ['긴이띧', '今仔日']]) {
  const ime = controller();
  const before = type(controller(), typed);
  const target = pick || before.find(c => c.correction)?.entry.hanri;
  if (!target) continue;
  for (let round = 0; round < 8; round += 1) {
    const list = type(ime, typed);
    ime.applyCandidate(list.find(c => c.correction && c.entry.hanri === target), true);
    ime.control.value = '';
    ime.control.setSelectionRange(0, 0);
    ime.syncComposerFromControl();
  }
  const after = type(ime, typed);
  const typedChoices = list => Array.from(list.filter(c => !c.correction), c => c.entry.hanri);
  assert.deepEqual(typedChoices(after), typedChoices(before), `choices spelled as typed do not move: ${typed}`);
  assert.equal(after.findIndex(c => c.correction), before.findIndex(c => c.correction), typed);
  if (typed === '귀셔ㅅ') {
    assert.equal(after.find(c => c.correction).entry.hanri, '歸宿', 'Learning reorders corrections among themselves');
  }
  ime.preferences.reset();
}

console.log(`OK: phrase conversion; ${cases.length} shared cases, ${twins.length} twin cases, ${corrections.length} correction cases, tie-breaks, undo and controller commits.`);
