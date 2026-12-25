// The Translator spaces its Hokkien by tone group (Learn, Lesson 7), using the role each word plays
// in the English sentence rather than the English spaces or the Hokkien character,
// and translates Hokkien that ends in a dictionary word. Runs the real translator scripts on the
// built dictionary, with stand-ins for the page.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function element() {
  const listeners = {};
  return {
    value: '', textContent: '', checked: false, hidden: false, style: {}, children: [], clientWidth: 0, clientHeight: 0,
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener(type, listener) { listeners[type] = listener; },
    fire(type) { listeners[type]?.({}); },
    append() {}, replaceChildren() {}, focus() {}, click() {}, querySelectorAll: () => [],
  };
}

async function openTranslator() {
  const elements = new Map();
  const querySelector = selector => {
    if (!elements.has(selector)) elements.set(selector, element());
    return elements.get(selector);
  };
  let pending = null, phonetics = null;
  const context = vm.createContext({
    console, URL, URLSearchParams, navigator: { userAgent: '' },
    document: { querySelector, createElement: element, addEventListener() {} },
    location: { href: 'https://example.test/translate/', search: '' },
    history: { state: null, replaceState() {} },
    localStorage: { getItem: () => null, setItem() {} },
    addEventListener() {},
    setTimeout: callback => { pending = callback; return 1; }, clearTimeout: () => { pending = null; },
    ResizeObserver: class { observe() {} },
    fetch: async url => ({ ok: true, json: async () => JSON.parse(read(url.split('?')[0].slice(1))) }),
    TliSandhiPreference: { get: () => 'taipei', onChange() {} },
    TliShiftShortcut: { bind() {} },
    TangliengimPhoneticOutput: {
      createRenderer: options => { phonetics = options; return { renderPreview() {}, resolvedHangulToneSpans: () => [] }; },
      createAudioPlanner: () => ({ plan: () => ({ segments: [] }) }),
    },
    TangliengimWebAudio: { createPlayer: () => ({ isPlaying: () => false, stop() {} }) },
  });
  context.window = context;
  context.globalThis = context;
  for (const file of ['shared/web-hangul-ime.js', 'shared/web-ime-core.js', 'apps/translate/word-choices.js', 'apps/translate/word-roles.js', 'apps/translate/spacing.js']) {
    vm.runInContext(read(file), context, { filename: file });
  }
  const realCore = context.TangliengimImeCore;
  let ready;
  const loaded = new Promise(resolve => { ready = resolve; });
  context.TangliengimImeCore = {
    ...realCore,
    createCandidatePopupPositioner: () => ({ schedule() {} }),
    renderToneOverlayMarks: () => [],
    createTextImeController: ({ control }) => ({
      composer: { setText(text) { control.value = text; } },
      updateControlFromComposer() {}, findRememberedHanriEntry: () => null, nextRememberedHanriStart: text => text.length, getHangulToneReadingsForDisplay: () => [], clear() { control.value = ''; }, setEnabled() {},
      preferences: { ready: Promise.resolve() }, setEntries() { setImmediate(ready); },
    }),
  };
  vm.runInContext(read('apps/translate/translate.js'), context, { filename: 'apps/translate/translate.js' });
  await loaded;
  const translate = (source, target) => text => {
    querySelector(source).value = text;
    querySelector(source).fire('input');
    pending();
    return querySelector(target).value;
  };
  return {
    spacing: context.TliSandhiSpacing,
    toHokkien: translate('#englishText', '#hokkienText'),
    readingAt: (text, index) => phonetics.findHanriEntry(text, index)?.reading,
    toEnglish(text) {
      querySelector('#hokkienText').value = text;
      querySelector('#swapDirection').fire('click');
      const result = querySelector('#englishText').value;
      querySelector('#swapDirection').fire('click');
      return result;
    },
  };
}

(async () => {
  const { spacing, toHokkien, readingAt, toEnglish } = await openTranslator();

  // Lesson 7's own examples, as [Hokkien, English] words.
  const join = words => spacing.joinPieces(words.flatMap(([text, source, categories], index) => (
    [...(index ? [{ text: ' ' }] : []), { text, source, categories, word: true }])));
  for (const [words, expected] of [
    [[['食', 'eat'], ['飯', 'rice']], '食飯'],
    [[['人', 'person'], ['食', 'eat'], ['飯', 'rice']], '人 食飯'],
    [[['桌', 'table'], ['真', 'very'], ['懸', 'tall']], '桌 真懸'],
    [[['꽈', 'I'], ['去', 'go'], ['睏', 'sleep']], '꽈 去睏'],
    [[['知影', 'know'], ['物件', 'thing']], '知影物件'],
    [[['꽈', 'I'], ['知影', 'know'], ['이', 'he'], ['’에', 'of'], ['名', 'name']], '꽈 知影이’에 名'],
    // Compounds stay together, and place names always close the group.
    [[['咖啡', 'coffee'], ['店', 'shop']], '咖啡店'],
    [[['日本', 'Japan', ['place-names']], ['人', 'person']], '日本 人'],
    // Words that start a new tone group.
    [[['大', 'big'], ['佮', 'and'], ['媠', 'beautiful']], '大 佮媠'],
  ]) assert.equal(join(words), expected);

  // One word, two uses: the sentence decides.
  const role = (sentence, word) => {
    const words = sentence.split(' ');
    return spacing.wordRoles(words)[words.indexOf(word)];
  };
  for (const [noun, other, word] of [
    ['my love is big', 'I love you', 'love'], ['the work is good', 'I work today', 'work'],
    ['drink cold water', 'I water flowers', 'water'], ['my sleep is good', 'I want to sleep', 'sleep'],
    ['the answer is good', 'they answer him', 'answer'], ['in the dark', 'the dark house', 'dark'],
    ['my hope is big', 'we hope he comes', 'hope'], ['he has a dream', 'I dream', 'dream'],
    ['love is beautiful', 'love me', 'love'],
  ]) {
    assert.equal(role(noun, word), 'N', noun);
    assert.notEqual(role(other, word), 'N', other);
  }
  assert.equal(role('my life', 'life'), 'N');
  assert.equal(role('I live here', 'live'), 'V');

  // Only the spaces between two Hokkien words are ours to change.
  assert.equal(spacing.joinPieces([{ text: 'zzz' }, { text: ' ' }, { text: '食', source: 'eat', word: true }, { text: '\n' }, { text: '飯', source: 'rice', word: true }]), 'zzz 食\n飯');

  // A new clause starts a new group, unless the verb takes the clause.
  assert.equal(toHokkien('if you come I cook'), '若릐 來 꽈 煮');
  assert.equal(toHokkien('you hope I come'), '릐 希望꽈 來');

  // The whole translator, English to Hokkien.
  assert.equal(toHokkien('eat rice'), '食飯');
  assert.equal(toHokkien('I eat rice'), '꽈 食飯');
  assert.equal(toHokkien('I   eat   rice'), '꽈 食飯');
  assert.equal(toHokkien('eat rice, eat rice.'), '食飯, 食飯.');
  assert.equal(toHokkien('eat rice\neat rice'), '食飯\n食飯');
  assert.equal(toHokkien('zzz eat rice'), 'zzz 食飯');

  // By Haru's rules, "is" before a quality is 真, "is not" is 𣍐, and nothing is said before a plain
  // state. It is 是 everywhere else.
  assert.equal(toHokkien('table is tall'), '桌 真懸');
  assert.equal(toHokkien('table is not tall'), '桌 𣍐懸');
  assert.equal(toHokkien('table is not very tall'), '桌 𣍐懸');
  assert.equal(toHokkien('door is open'), '門 開');
  assert.equal(toHokkien('the door is open'), '門 開');
  assert.equal(toHokkien('the door is not open'), '門 無開');
  assert.equal(toHokkien('the answer is not correct'), '答 毋是著');
  assert.equal(toHokkien('love is important'), '愛 真重要');
  assert.equal(toHokkien('I am hungry'), '꽈 真枵');
  assert.equal(toHokkien('children are happy'), '囡仔 真歡喜');
  assert.equal(toHokkien('table is very tall'), '桌 真懸');
  assert.equal(toHokkien('table is too tall'), '桌 太懸');
  assert.equal(toHokkien('water is cold, tea is hot'), '水 真寒, 茶 真熱');
  for (const sentence of [
    'he is teacher', 'he is old friend', 'this is red flower', 'this is my friend', 'life is love', 'he is here',
    'is he tall', 'where is he', 'what is good', 'he is Chinese',
    'he is not teacher', 'this is not red flower',
  ]) {
    assert.match(toHokkien(sentence), /是/u, sentence);
    assert.doesNotMatch(toHokkien(sentence), /真/u, sentence);
  }

  // An English word gives its everyday Hokkien word, also from "dogs", "eats", "called" or "went".
  assert.equal(toHokkien('dogs eat rice'), '狗 食飯');
  assert.equal(toHokkien('he eats rice'), '이 食飯');
  assert.equal(toHokkien('he went'), '이 去');
  assert.equal(toHokkien('she called me'), '이 叫’꽈');
  assert.equal(toHokkien('big house'), '大厝');
  assert.equal(toHokkien('can he go'), '會使이 去');

  // "the" and "a" have no Hokkien word (Haru), but a letter on its own stays.
  assert.equal(toHokkien('the dog eats a fish'), '狗 食魚');
  assert.equal(toHokkien('he is a teacher'), '이 是先生');
  assert.equal(toHokkien('plan A'), '拍算 A');

  // Haru picked 上 쥴ˉ for "up", though 上 on its own reads 셩ˉ.
  assert.equal(toHokkien('go up'), '去上');
  assert.equal(readingAt('去上', 1), '쥴5');
  assert.equal(toHokkien('red flower'), '紅花');
  assert.equal(readingAt('紅花', 0), '앙훼1');
  assert.equal(readingAt('上', 0), '셩5');

  // Each choice names a real entry, with its reading. Haru gave 會使, which the dictionary lacks.
  // Hangul-only words are listed without the tone mark they carry in the dictionary (이ˉ).
  const known = new Set(JSON.parse(read('public/data/hokkien-hanri-dict.json')).entries
    .map(entry => `${entry.hanri.replace(/[ˆˋˊˉ]/gu, '')} ${entry.reading}`.normalize('NFC')));
  known.add('會使 에새2');
  const choices = vm.createContext({ window: {} });
  vm.runInContext(read('apps/translate/word-choices.js'), choices);
  for (const [english, word] of Object.entries(choices.window.TliWordChoices)) {
    assert.ok(known.has(word.normalize('NFC')), `${english}: ${word} is not in the dictionary`);
  }

  // Hokkien to English, ending in a dictionary word: this used to throw and leave the old result.
  assert.equal(toEnglish('人食飯'), 'person eat');
  assert.equal(toEnglish('桌 真懸'), 'table true tall');
  assert.equal(toEnglish('食飯, 食飯。'), 'eat, eat。');
  console.log('PASS: the Translator spaces Hokkien by tone group and translates Hokkien that ends in a word.');
})().catch(error => { console.error(error); process.exit(1); });
