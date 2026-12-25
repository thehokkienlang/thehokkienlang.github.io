// Runs the real Translator script on a stand-in page: where its typed text is kept, what its links
// open, and what locking forgets.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

function element() {
  const handlers = {};
  return {
    value: '', textContent: '', selectionStart: 0, selectionEnd: 0, checked: true, style: {}, children: [], dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener(type, handler) { (handlers[type] ||= []).push(handler); },
    fire(type) { return Promise.all((handlers[type] || []).map(handler => handler({ target: this, preventDefault() {} }))); },
    dispatchEvent() {}, setAttribute() {}, removeAttribute() {}, focus() {}, append() {}, replaceChildren() {},
    querySelector: () => element(), querySelectorAll: () => [], contains: () => false, closest: () => null, matches: () => true,
    setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; },
  };
}

function storage(items = {}) {
  return { items, getItem: key => items[key] ?? null, setItem(key, value) { items[key] = String(value); }, removeItem(key) { delete items[key]; } };
}

// tab: the tab's storage, or null where storage is turned off.
function open(address, tab) {
  const elements = new Map();
  const handlers = {};
  const written = [];
  const location = { reloads: 0, reload() { this.reloads += 1; } };
  const go = url => { const { href, pathname, search, hash } = new URL(url, location.href); Object.assign(location, { href, pathname, search, hash }); };
  go(`https://hokkienlang.org${address}`);
  const clipboard = { text: '', async writeText(text) { this.text = text; } };
  const context = vm.createContext({
    console, URL, URLSearchParams, Event, setTimeout: () => 0, clearTimeout() {}, location, localStorage: storage(),
    navigator: { userAgent: '', clipboard }, history: { state: null, replaceState(state, title, url) { written.push(url); go(url); } },
    ResizeObserver: class { observe() {} },
    TliShiftShortcut: { bind() {} },
    addEventListener(type, handler) { (handlers[type] ||= []).push(handler); },
    fetch: () => new Promise(() => {}), // the dictionary never arrives, so no translation is written
    document: {
      documentElement: { lang: 'en' }, addEventListener() {}, createElement: element, createDocumentFragment: element,
      createTextNode: text => ({ textContent: text }), querySelectorAll: () => [],
      querySelector(selector) { if (!elements.has(selector)) elements.set(selector, element()); return elements.get(selector); },
    },
  });
  if (tab) context.sessionStorage = tab;
  context.window = context;
  for (const file of ['shared/web-sandhi-preference.js', 'shared/web-hangul-ime.js', 'shared/web-ime-core.js', 'shared/web-phonetic-output.js',
    'shared/web-audio-player.js', 'shared/web-text-link.js', 'shared/web-access-gate.js', 'apps/translate/word-choices.js',
    'apps/translate/word-roles.js', 'apps/translate/spacing.js', 'apps/translate/patterns.js', 'apps/translate/translate.js']) {
    vm.runInContext(read(file), context, { filename: file });
  }
  const $ = selector => context.document.querySelector(selector);
  return {
    context, location, written, clipboard, $,
    english: () => $('#englishText').value, hokkien: () => $('#hokkienText').value,
    type(text) { $('#englishText').value = text; return $('#englishText').fire('input'); },
    follow(url) { go(url); for (const handler of handlers.hashchange || []) handler(); },
  };
}

(async () => {
  const tab = storage();
  const page = open('/translate/', tab);
  await page.type('good morning');
  assert.deepEqual(page.written, [], 'Typing must never write the address');
  assert.equal(open('/translate/?lang=zh-Hant', tab).english(), 'good morning', 'The tab keeps the text');

  // Swapping turns the translation into the source; the two are kept together.
  page.$('#hokkienText').value = '學生';
  await page.$('#swapDirection').fire('click');
  assert.equal(page.location.search, '?direction=hok-en');
  const swapped = open('/translate/?direction=hok-en', tab);
  assert.equal(swapped.hokkien(), '學生');
  assert.equal(swapped.english(), '');
  assert.equal(open('/translate/', tab).location.search, '?direction=hok-en', 'The plain page opens as the tab left it');

  // Copy link, in both directions, and opening what it copied.
  await swapped.$('#copyLinkButton').fire('click');
  assert.equal(swapped.clipboard.text, 'https://hokkienlang.org/translate/?direction=hok-en#text=%E5%AD%B8%E7%94%9F');
  const received = open('/translate/?direction=hok-en#text=%E5%AD%B8%E7%94%9F', storage());
  assert.equal(received.hokkien(), '學生');
  assert.equal(received.location.href, 'https://hokkienlang.org/translate/?direction=hok-en', 'The text must leave the address');
  const other = open('/translate/#text=thank%20you%2E', tab);
  assert.equal(other.english(), 'thank you.', 'A link comes before the text kept');
  await other.$('#copyLinkButton').fire('click');
  assert.equal(other.clipboard.text, 'https://hokkienlang.org/translate/#text=thank%20you%2E');
  other.follow('https://hokkienlang.org/translate/#text=water');
  assert.equal(other.english(), 'water', 'A link must open in a tab that already shows the page');
  assert.equal(other.location.hash, '');

  // Links made before the change.
  const old = open('/translate/?direction=hok-en&text=%E4%BA%BA', storage());
  assert.equal(old.hokkien(), '人');
  assert.equal(old.location.search, '?direction=hok-en');

  // An address that asks for a direction does not open text kept in the other language.
  assert.equal(open('/translate/?direction=hok-en', storage({ 'tli-translator-draft': '{"direction":"en-hok","text":"water"}' })).hokkien(), '');
  assert.equal(open('/translate/', storage({ 'tli-translator-draft': 'not json' })).english(), '');

  // Clearing and locking both forget the text.
  await other.$('#clearEnglish').fire('click');
  assert.deepEqual(tab.items, {});
  await other.type('secret');
  other.context.TliAccessGate.lock();
  assert.deepEqual(tab.items, {}, 'Locking must forget the text');
  assert.equal(other.location.reloads, 1);

  // With storage turned off the page works, a link keeps its address, and a language link carries the text.
  const unstored = open('/translate/#text=water', null);
  assert.equal(unstored.english(), 'water');
  assert.equal(unstored.location.hash, '#text=water');
  await unstored.type('tea');
  assert.equal(unstored.context.TliTextLink.unsavedHash(), '#text=tea');
  console.log('PASS: the Translator keeps its text for the tab, and shares it only through copied links.');
})().catch(error => { console.error(error); process.exitCode = 1; });
