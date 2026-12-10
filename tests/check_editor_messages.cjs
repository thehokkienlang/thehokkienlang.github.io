/* Every local editor message has a close (×) button (desktop/editor_messages.js). */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {REPEAT_MS, afterChange} = require('../desktop/editor_messages.js');

const root = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');

// A closed line stays closed while a job keeps re-sending the same text, and shows the next message.
const closed = {text: 'Refreshing dictionary...', at: 1000};
assert.deepEqual(afterChange(null, {text: 'Saved.', resent: true, now: 1100}), {dismissed: null, action: null});
assert.deepEqual(afterChange(closed, {text: 'Refreshing dictionary...', resent: true, now: 1500}),
  {dismissed: {text: 'Refreshing dictionary...', at: 1500}, action: 'hide'});
assert.deepEqual(afterChange(closed, {text: 'Dictionary refreshed.', resent: true, now: 1500}), {dismissed: null, action: 'show'});
assert.deepEqual(afterChange(closed, {text: 'Refreshing dictionary...', resent: true, now: 1000 + REPEAT_MS}),
  {dismissed: null, action: 'show'});
// The page cleared the line: the next message shows, even with the same text.
assert.deepEqual(afterChange(closed, {text: '', resent: false, now: 1200}), {dismissed: null, action: null});
// The page changed something else (its class or the × itself): the line stays closed.
assert.deepEqual(afterChange(closed, {text: 'Refreshing dictionary...', resent: false, now: 1200}), {dismissed: closed, action: null});

// Message elements in each editor page opt in.
const pages = {
  'desktop/dictionary_editor_ui/index.html': ['notice', 'saveFeedback'],
  'desktop/website_editor_ui/index.html': ['notice'],
  'desktop/website_editor_ui/song-editor.html': ['songNotice', 'publishProgress', 'dictionaryPending'],
  'desktop/website_editor_ui/story-editor.html': ['notice', 'publishProgress', 'dictionaryPending'],
  'desktop/website_editor_ui/lyric-timing.html': ['timingNotice'],
};
for (const [page, ids] of Object.entries(pages)) {
  const html = read(page);
  for (const id of ids) {
    const tag = html.match(new RegExp(`<[a-z]+ [^>]*id="${id}"[^>]*>`));
    assert.ok(tag, `${page}: #${id} is missing`);
    assert.match(tag[0], /data-closable-message/, `${page}: #${id} has no close button`);
  }
  // Every dialog gets a × from the helper or already has one.
  for (const dialog of html.matchAll(/<dialog\b[^>]*>[\s\S]*?<\/dialog>/g)) {
    assert.ok(/^<dialog[^>]*data-closable-message="dialog"/.test(dialog[0]) || /class="editor-message-close"/.test(dialog[0]),
      `${page}: a dialog has no close button: ${dialog[0].slice(0, 80)}`);
  }
}
// The "Add to dictionary" prompt and its compose window are built in script.
const prompt = read('desktop/website_editor_ui/dictionary-word-prompt.js');
assert.match(prompt, /ask\.dataset\.closableMessage='dialog'/, 'The "Add to dictionary" prompt has no close button');
assert.match(prompt, /element\('button','editor-message-close'\)/, 'The compose window has no close button');

// The editor server adds the helper to every editor page.
const shell = read('desktop/tangliengim_web_shell.py');
assert.match(shell, /editor-messages\.css/);
assert.match(shell, /editor-messages\.js/);
console.log('Editor message close buttons: OK');
