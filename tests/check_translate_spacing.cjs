// The Translator spaces its Hokkien by tone group (Learn, Lesson 7), not by the English words,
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
  let pending = null;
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
      createRenderer: () => ({ renderPreview() {}, resolvedHangulToneSpans: () => [] }),
      createAudioPlanner: () => ({ plan: () => ({ segments: [] }) }),
    },
    TangliengimWebAudio: { createPlayer: () => ({ isPlaying: () => false, stop() {} }) },
  });
  context.window = context;
  context.globalThis = context;
  for (const file of ['shared/web-hangul-ime.js', 'shared/web-ime-core.js', 'apps/translate/spacing.js']) {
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
      updateControlFromComposer() {}, getHangulToneReadingsForDisplay: () => [], clear() { control.value = ''; }, setEnabled() {},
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
  const { spacing, toHokkien, toEnglish } = await openTranslator();

  // Lesson 7's own examples, as separate words.
  const join = words => spacing.joinPieces(words.flatMap((text, index) => [...(index ? [{ text: ' ' }] : []), { text, word: true }]));
  for (const [words, expected] of [
    [['食', '飯'], '食飯'], [['人', '食', '飯'], '人 食飯'], [['桌', '真', '懸'], '桌 真懸'], [['꽈', '去', '睏'], '꽈 去睏'],
    [['知影', '物件'], '知影 物件'], [['影印', '物件'], '影印物件'], [['讀冊', '真', '好'], '讀冊 真好'],
    [['꽈', '知影', '이', '’에', '名'], '꽈 知影 이’에 名'], [['物件', '真', '好'], '物件 真好'],
  ]) assert.equal(join(words), expected);

  // Place names close a group whatever their last character is.
  assert.equal(spacing.closesGroup('日本', ['place-names']), true);
  assert.equal(spacing.closesGroup('一本'), false);
  const endings = Object.values(spacing.N_ENDINGS).flatMap(list => list.trim().split(/\s+/u));
  assert.equal(new Set(endings).size, endings.length, 'an ending is listed twice');

  // Only the spaces between two Hokkien words are ours to change.
  assert.equal(spacing.joinPieces([{ text: 'zzz' }, { text: ' ' }, { text: '食', word: true }, { text: '\n' }, { text: '飯', word: true }]), 'zzz 食\n飯');

  // The whole translator, English to Hokkien.
  assert.equal(toHokkien('eat rice'), '食飯');
  assert.equal(toHokkien('I eat rice'), '꽈 食飯');
  assert.equal(toHokkien('I   eat   rice'), '꽈 食飯');
  assert.equal(toHokkien('eat rice, eat rice.'), '食飯, 食飯.');
  assert.equal(toHokkien('eat rice\neat rice'), '食飯\n食飯');
  assert.equal(toHokkien('zzz eat rice'), 'zzz 食飯');

  // Hokkien to English, ending in a dictionary word: this used to throw and leave the old result.
  assert.equal(toEnglish('人食飯'), 'person eat');
  assert.equal(toEnglish('桌 真懸'), 'table true tall');
  assert.equal(toEnglish('食飯, 食飯。'), 'eat, eat。');
  console.log('PASS: the Translator spaces Hokkien by tone group and translates Hokkien that ends in a word.');
})().catch(error => { console.error(error); process.exit(1); });
