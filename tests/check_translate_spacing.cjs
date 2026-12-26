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
  for (const file of ['shared/web-text-link.js', 'shared/web-hangul-ime.js', 'shared/web-ime-core.js', 'apps/translate/word-choices.js', 'apps/translate/word-roles.js', 'apps/translate/spacing.js', 'apps/translate/patterns.js']) {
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
      updateControlFromComposer() {}, findRememberedHanriEntry: () => null, findRememberedHangulEntryAt: () => null, nextRememberedHangulStart: text => text.length, nextRememberedHanriStart: text => text.length, getHangulToneReadingsForDisplay: () => [], clear() { control.value = ''; }, setEnabled() {},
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
    hangulAt: (text, index) => phonetics.findHangulOverrideAt(text, index)?.entry.reading,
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
  const { spacing, toHokkien, readingAt, hangulAt, toEnglish } = await openTranslator();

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
  assert.equal(toHokkien('if you come I cook'), '若릐 來 꽈 煮食');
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
    'he is teacher', 'he is old friend', 'this is red flower', 'this is my friend', 'life is love',
    'what is good', 'he is Chinese', 'is he a teacher', 'who is he',
    'he is not teacher', 'this is not red flower',
  ]) {
    assert.match(toHokkien(sentence), /是/u, sentence);
    assert.doesNotMatch(toHokkien(sentence), /真/u, sentence);
  }

  // The ten sentence patterns, as Haru reviewed them.
  for (const [english, hokkien] of [
    ['I am eating rice', '꽈 咧食飯'],
    ['she is sleeping', '이 咧睏'],
    ['it is raining', '咧落雨'],
    ['I have no money', '꽈 無錢'],
    ['I do not eat meat', '꽈 無食肉'],
    ['he did not come', '이 無來'],
    ['I don’t know', '꽈 毋知'],
    ['I bought a book', '꽈 買冊’ᄅᆤ'],
    ['he has already eaten', '이 已經 食’ᄅᆤ'],
    ['do you like coffee?', '릐 噉佮意咖啡?'],
    ['are you tired?', '릐 噉會𤺪?'],
    ['is the door open?', '門 噉有開?'],
    ['do you have time?', '릐 噉有時間?'],
    ['when do you go home?', '릐 底時 轉厝?'],
    ['where do you live?', '릐 蹛底位?'],
    ['what do you want to eat?', '릐 欲食啥物?'],
    ['I work today', '꽈 今仔日 做工'],
    ['I eat at home', '꽈 佇厝內 食飯'],
    ['she drinks tea every day', '이 每日 飲茶'],
    ['his name', '이’에 名'],
    ['my friend’s house', '꽌朋友’에 厝'],
    ['he is taller than me', '이 比꽈 較懸'],
    ['love is more important than money', '愛 比錢 較重要'],
    ['I have two dogs', '꽈 有兩隻狗'],
    ['three books', '三本冊'],
    ['four friends', '四个朋友'],
    ['don’t go', '毋通去'],
    ['don’t cry', '毋通哭'],
    ['I have bought a book', '꽈 買’ᄅᆤ 冊'],
  ]) assert.equal(toHokkien(english), hokkien, english);

  // "Can't", "won't", "when I …" and counting words, as Haru reviewed them.
  for (const [english, hokkien] of [
    ['I can’t go', '꽈 𣍐當去'],
    ['he can’t come', '이 𣍐當來'],
    ['I can’t swim', '꽈 𣍐曉泅水'],
    ['he can’t sing', '이 𣍐曉唱歌'],
    ['you can’t eat meat', '릐 𣍐使食肉'],
    ['he won’t come', '이 𣍐來'],
    ['I won’t cry', '꽈 𣍐哭'],
    ['it won’t rain', '𣍐落雨'],
    ['when I was small', '꽈 細漢’에 時陣'],
    ['when I eat, I am happy', '꽈 食飯’에 時陣, 꽈 真歡喜'],
    ['when you come, I cook', '릐 來’에 時陣, 꽈 煮食'],
    ['when it rains, I sleep', '落雨’에 時陣, 꽈 睏'],
    ['I am happy when you come', '릐 來’에 時陣 꽈 真歡喜'],
    ['when he went home, I cried', '이 轉厝’에 時陣, 꽈 哭'],
    ['two cars', '兩台車'],
    ['two umbrellas', '兩支雨傘'],
    ['three songs', '三條歌'],
    ['two fish', '兩尾魚'],
    ['two shirts', '兩領衫'],
    ['two pairs of shoes', '兩雙鞋'],
    ['five eggs', '五粒卵'],
    ['three flowers', '三蕊花'],
    ['two trees', '兩欉樹'],
    ['two cups of tea', '兩杯茶'],
    ['two boats', '兩隻船'],
    ['two houses', '兩間厝'],
    ['three tables', '三張桌'],
    ['two letters', '兩張批'],
    ['two mountains', '兩座山'],
    ['this book', '這本冊'],
    ['that shirt', '彼領衫'],
    ['this house', '這間厝'],
  ]) assert.equal(toHokkien(english), hokkien, english);
  assert.equal(readingAt(toHokkien('two houses'), 1), '곙1'); // Haru: not 간ˆ
  assert.equal(readingAt(toHokkien('between houses'), 0), '간1');

  // Haru: Hokkien has no word for the "it" of the weather or the time. An "it" that means a thing stays.
  for (const [english, hokkien] of [
    ['it is raining', '咧落雨'], ['it is cold today', '今仔日 真寒'], ['it\'s not hot', '𣍐熱'], ['is it cold?', '噉會寒?'],
    ['is it raining today?', '今仔日 噉有咧落雨?'], ['it will be cold tomorrow', '明仔載 會寒'], ['it is late', '真晏'],
    ['I think it is cold', '꽈 想真寒'], ['I know it is raining', '꽈 知影咧落雨'], ['when it is cold, I sleep', '寒’에 時陣, 꽈 睏'],
    ['it is a dog', 'it 是狗'], ['it eats fish', 'it 食魚'], ['it is cold water', 'it 是寒水'],
  ]) assert.equal(toHokkien(english), hokkien, english);

  // Digits count things as the words do, and stay as they are everywhere else.
  for (const [english, hokkien] of [
    ['2 dogs', '兩隻狗'], ['I have 1 house', '꽈 有一間厝'], ['2 cups of tea', '兩杯茶'], ['12 eggs', '12 粒卵'],
    ['I buy 2 books, he buys 3 books.', '꽈 買兩本冊, 이 買三本冊.'], ['1. eat rice', '1. 食飯'], ['$2 book', '$2 冊'], ['2 days', '2 日'],
  ]) assert.equal(toHokkien(english), hokkien, english);

  // The same patterns in other sentences. These are drafts.
  for (const [english, hokkien] of [
    ['is he tall', '이 噉會懸'], ['where is he', '이 佇底位'], ['he is here', '이 佇쟈'], ['he is at home', '이 佇厝內'],
    ['did you eat?', '릐 噉有食?'], ['have you eaten?', '릐 噉食’ᄅᆤ?'], ['I have not eaten', '꽈 猶未食'],
    ['is she sleeping?', '이 噉有咧睏?'], ['he is not eating', '이 無咧食'], ['what is this?', '제 是啥物?'],
    ['do dogs eat meat?', '狗 噉食肉?'], ['is he taller than me?', '이 噉比꽈 較懸?'], ['he went home', '이 轉厝’ᄅᆤ'],
    ['they have already gone home', '이 已經 轉厝’ᄅᆤ'], ['two big dogs', '兩隻大狗'],
    ['I know he eats at home', '꽈 知影이 佇厝內 食飯'], ['if it rains I sleep', '若落雨 꽈 睏'],
    ['in the morning I eat rice', '早起 꽈 食飯'], ['I cannot go', '꽈 𣍐當去'], ['you can\'t swim', '릐 𣍐曉泅水'], ['can\'t you swim?', '릐 噉𣍐曉泅水?'],
    ['it will not rain today', '今仔日 𣍐落雨'], ['when I am tired I sleep', '꽈 𤺪’에 時陣 꽈 睏'],
    ['when do you eat?', '릐 底時 食?'], ['I know when he comes', '꽈 知影 底時이 來'],
    ['but I am happy when you come', '但是릐 來’에 時陣 꽈 真歡喜'], ['a cup of tea', '一杯茶'], ['one hundred dogs', '一百隻狗'],
    ['two red cars', '兩台紅車'], ['this big house', '這間大厝'], ['this is my house', '제 是꽌厝'], ['I like to eat', '꽈 佮意食'],
    ['John\'s house', 'John’에 厝'], ['I am not a teacher', '꽈 毋是先生'],
  ]) assert.equal(toHokkien(english), hokkien, english);

  // Unfinished sentences, which the Translator sees while someone types.
  for (const english of ['is it?', 'can\'t', 'I won\'t', 'when he', 'when are you', 'two', 'a cup of', 'this', 'in the', 'have you', 'when I', 'than', 'his', 'what do', 'do not', 'more', 'there is', 'is']) toHokkien(english);

  // An English word gives its everyday Hokkien word, also from "dogs", "eats", "called" or "went".
  assert.equal(toHokkien('dogs eat rice'), '狗 食飯');
  assert.equal(toHokkien('he eats rice'), '이 食飯');
  assert.equal(toHokkien('he went'), '이 去');
  assert.equal(toHokkien('she called me'), '이 叫’꽈');
  assert.equal(toHokkien('big house'), '大厝');

  // "the" and "a" have no Hokkien word (Haru), but a letter on its own stays.
  assert.equal(toHokkien('the dog eats a fish'), '狗 食魚');
  assert.equal(toHokkien('he is a teacher'), '이 是先生');
  assert.equal(toHokkien('plan A'), '拍算 A');

  // Haru picked 上 쥴ˉ for "up", though 上 on its own reads 셩ˉ.
  assert.equal(toHokkien('go up'), '去上');
  assert.equal(readingAt('去上', 1), '쥴5');
  assert.equal(toHokkien('red flower'), '紅花');
  assert.equal(readingAt('紅花', 0), '앙훼1');
  assert.equal(hangulAt(toHokkien('he sees him'), 0), '이5');
  assert.equal(hangulAt('이 看見’이', 4), '’이');
  assert.equal(toHokkien('he can swim'), '이 會使泅水');
  assert.equal(readingAt(toHokkien('is the door open?'), 4), '퀴1');
  assert.equal(readingAt('上', 0), '셩5');

  // Each choice names a real entry, with its reading. Haru gave 會使, which the dictionary lacks.
  // Hangul-only words are listed without the tone mark they carry in the dictionary (이ˉ).
  const known = new Set(JSON.parse(read('public/data/hokkien-hanri-dict.json')).entries
    .map(entry => `${entry.hanri.replace(/[ˆˋˊˉ]/gu, '')} ${entry.reading}`.normalize('NFC')));
  for (const word of ['會使 에새2', '𣍐使 뾔새2', '間 곙1']) known.add(word); // from Haru, and not in the dictionary
  const choices = vm.createContext({ window: {} });
  vm.runInContext(read('apps/translate/word-choices.js'), choices);
  for (const [english, word] of Object.entries(choices.window.TliWordChoices)) {
    assert.ok(known.has(word.normalize('NFC')), `${english}: ${word} is not in the dictionary`);
  }
  for (const [, word] of read('apps/translate/patterns.js').matchAll(/say\("([^"]+)"/gu)) {
    assert.ok(known.has(word.normalize('NFC')), `patterns.js: ${word} is not in the dictionary`);
  }

  // Hokkien to English, ending in a dictionary word: this used to throw and leave the old result.
  assert.equal(toEnglish('人食飯'), 'person eat');
  assert.equal(toEnglish('桌 真懸'), 'table true tall');
  assert.equal(toEnglish('食飯, 食飯。'), 'eat, eat。');
  console.log('PASS: the Translator spaces Hokkien by tone group and translates Hokkien that ends in a word.');
})().catch(error => { console.error(error); process.exit(1); });
