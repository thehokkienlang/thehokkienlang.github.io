'use strict';

// Loads the shared web IME unchanged. build.ps1 copies the shared files and the dictionary
// beside this folder; in the repository (the tests) they are read from where they live. The
// scripts run together inside one function, so their globals never reach the Node process
// that PIME's other Node input methods share. (A vm context would isolate them too, but built-ins
// are so slow to reach from one that loading the dictionary took six times as long.)

const fs = require('node:fs');
const path = require('node:path');
const { createDocument } = require('./virtual-dom');

const SCRIPTS = ['shared/web-hangul-ime.js', 'shared/web-ime-core.js', 'shared/tli-keyboard-session.js'];
const EXPORTS = ['TangliengimImeCore', 'TangliengimEngine', 'TangliengimHangulIme', 'TangliengimKeyboardSession'];
const DICTIONARY = 'public/data/hokkien-hanri-dict.json';

function resourceRoot() {
  return fs.existsSync(path.join(__dirname, 'shared')) ? __dirname : path.resolve(__dirname, '..', '..', '..');
}

function loadScripts(root, preferenceBackend) {
  const source = SCRIPTS.map(file => fs.readFileSync(path.join(root, file), 'utf8')).join('\n;\n');
  const silent = () => {};
  const window = { TangliengimCandidatePreferenceBackend: preferenceBackend };
  // The engine sees every key typed in every app, so it gets nowhere to print.
  const console = { log: silent, info: silent, warn: silent, error: silent, debug: silent };
  const run = new Function('window', 'document', 'console',
    `${source}\n;return { ${EXPORTS.join(', ')} };`);
  return run(window, createDocument(), console);
}

function loadEngine({ root = resourceRoot(), preferenceBackend = null } = {}) {
  const {
    TangliengimImeCore: core, TangliengimEngine: engine, TangliengimHangulIme: hangul,
    TangliengimKeyboardSession: keyboard,
  } = loadScripts(root, preferenceBackend);
  const data = JSON.parse(fs.readFileSync(path.join(root, DICTIONARY), 'utf8'));
  const dictionary = core.createDictionaryIndex(data.entries || []);
  const activeIds = dictionary.entries.map(engine.sourceEntryId);
  return { core, engine, hangul, keyboard, dictionary, activeIds };
}

module.exports = { loadEngine, resourceRoot };
