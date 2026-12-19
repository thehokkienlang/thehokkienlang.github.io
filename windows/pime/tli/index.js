'use strict';

// The PIME adapter: PIME's messages become calls on the shared keyboard session, and what the
// session does becomes PIME's replies (docs/windows-pime-ime-plan.md, 4 and 5). PIME's Node
// backend loads this module once and calls textReducer, then response, for every message.
//
// Three things PIME's text service does shape it (plan 9.1):
// - An app may ask filterKeyDown twice about one press, so it only decides. The key is acted
//   on in onKeyDown; a key the app keeps is noted once.
// - Ending a composition from a reply calls onCompositionTerminated back with forced false,
//   the same message a click elsewhere in the document sends.
// - Only a key reply (onKeyDown, onKeyUp) can change the text or the candidate window. TLI's
//   build adds two more that can: onCandidateClicked, a click on a candidate row (PIME patch
//   0005 and libIME2 patch 0003 in windows/pime-fork), and onSwitchKey, Right Alt tapped while
//   composing (PIME patch 0006).
//
// This module sees every key in every app. It writes no typed text anywhere: no logging, and
// nothing to stderr, which the launcher records.

const fs = require('node:fs');
const path = require('node:path');
const { loadEngine } = require('./engine');
const { createNode } = require('./virtual-dom');
const { createPreferenceStore, preferencePath } = require('./preference-store');

const VK = {
  BACK: 0x08, TAB: 0x09, RETURN: 0x0D, SHIFT: 0x10, CONTROL: 0x11, MENU: 0x12, CAPITAL: 0x14,
  ESCAPE: 0x1B, SPACE: 0x20, PRIOR: 0x21, NEXT: 0x22, END: 0x23, HOME: 0x24,
  LEFT: 0x25, UP: 0x26, RIGHT: 0x27, DOWN: 0x28, LWIN: 0x5B, RWIN: 0x5C, NUMLOCK: 0x90,
  SCROLL: 0x91, PROCESSKEY: 0xE5,
};
// Keys that only change what another key means. Alone they do nothing here.
const MODIFIERS = new Set([VK.SHIFT, VK.CONTROL, VK.MENU, VK.CAPITAL, VK.LWIN, VK.RWIN,
  VK.NUMLOCK, VK.SCROLL, VK.PROCESSKEY, 0xA0, 0xA1, 0xA2, 0xA3, 0xA4, 0xA5]);
const CURSOR_KEYS = new Map([[VK.LEFT, 'ArrowLeft'], [VK.RIGHT, 'ArrowRight'],
  [VK.HOME, 'Home'], [VK.END, 'End']]);

const PAGE_SIZE = 9;
// The candidate window shows only as many rows as there are selection keys, and numbers each
// row with its key, as the web menu does. They are labels only: the keys are handled here,
// where digits still type tones.
const SELECTION_KEYS = '123456789'.slice(0, PAGE_SIZE);
// As the web menu (shared/web-ime-menu.css): one choice per row, the highlighted one marked.
// TLI's build of the window (windows/pime-fork, libIME2 patch 0002) draws it in the menu's look,
// sized from the web's 16 px base: 12 points at 100% scaling. It splits each row on the two
// spaces `label` puts between the written form and its reading.
// candFooter is the small line under the rows (libIME2 patch 0004). The window is only ever up in
// TLI's own mode, so it says what Right Alt leads to.
const CANDIDATE_UI = Object.freeze({
  candFontSize: 12, candPerRow: 1, candUseCursor: true, candFooter: 'Right Alt: English',
});

// The window draws with a single GDI font, so the TLI Windows font holds Taiwanese Hanri,
// Hangul that joins old-style syllables, and the tone marks (plan P3, D12).
const TLI_FONT = 'TLI Windows';
const TLI_FONT_FILE = 'tli-windows-v3.ttf';
// Without it: Traditional Chinese shapes, with Hangul through Windows' font linking. Never
// Malgun Gothic, whose own Hanja would give Hanri Korean shapes.
const STAND_IN_FONT = 'Microsoft JhengHei UI';

// The installer puts it in Windows' own font folder, for every account
// (docs/windows-installer-plan.md, D13); a development install (install-font.ps1) in the
// user's own.
function tliFontInstalled(env = process.env) {
  const folders = [
    env.SystemRoot || env.windir ? path.join(env.SystemRoot || env.windir, 'Fonts') : null,
    env.LOCALAPPDATA ? path.join(env.LOCALAPPDATA, 'Microsoft', 'Windows', 'Fonts') : null,
  ];
  return folders.some(folder => folder && fs.existsSync(path.join(folder, TLI_FONT_FILE)));
}
const MODE_COMMAND = 1;
const MODE_ICON_ID = 'windows-mode-icon'; // PIME's name for the taskbar's input-mode icon
const MODE_BUTTON_ID = 'switch-mode';
const SWITCH_TAP_MS = 500; // longer is Right Alt held for something else
const REPEATED_ASK_MS = 20; // quicker than any keyboard repeats

// The Hanri in each range come from base Windows 11 fonts (tools/build_windows_font_coverage.py).
function windowsCanDraw() {
  const { ranges } = JSON.parse(fs.readFileSync(path.join(__dirname, 'windows-font-coverage.json'), 'utf8'));
  return char => {
    const code = char.codePointAt(0);
    let low = 0;
    let high = ranges.length - 1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if (code < ranges[middle][0]) high = middle - 1;
      else if (code > ranges[middle][1]) low = middle + 1;
      else return true;
    }
    return false;
  };
}

// Only where the failure happened. An error's message may quote what was being typed.
function reportFailure(method, error) {
  const frames = String(error?.stack || '').split('\n').filter(line => /^\s+at /.test(line)).slice(0, 6);
  process.stderr.write([`TLI: ${method} failed (${error?.name || 'Error'})`, ...frames, ''].join('\n'));
}

function createTextService({
  root,
  preferenceFile = null,
  now = Date.now,
  canDraw = null,
  // PIME does not yet tell a backend what a field holds (spike S9), so every field corrects.
  fieldCorrects = () => true,
  fontInstalled = tliFontInstalled,
  report = reportFailure,
} = {}) {
  let shared = null;

  // Loaded on first use, once for every app this process serves.
  function resources() {
    if (shared) return shared;
    let store = null;
    const preferenceBackend = {
      load: async () => store.load(),
      record: async (key, id) => {
        store.flush();
        store.record(key, id);
        return { preferences: store.load() };
      },
      reset: async () => {
        store.reset();
        return { preferences: store.load() };
      },
    };
    const engine = loadEngine({ ...(root ? { root } : {}), preferenceBackend });
    store = createPreferenceStore({
      activeIds: engine.activeIds,
      sanitize: engine.engine.sanitizeCandidatePreferences,
      lookupKey: engine.engine.adaptiveLookupKey,
      file: preferenceFile || preferencePath(),
    });
    shared = { ...engine, store, canDraw: canDraw || windowsCanDraw() };
    return shared;
  }

  // One connection from one app thread, with its own buffer and context.
  function createClient(env) {
    const { core, engine, hangul, keyboard, dictionary, canDraw: drawable } = resources();
    const toneMarks = engine.UPPER_HANGUL_TONE_MARKS;
    const client = {
      env,
      latin: false,
      buttonsAdded: false,
      committed: '', // what the session has sent while handling the current message
      menu: { items: [], index: 0 },
      appComposing: false, // whether the app holds a composition of ours
      menuShown: false, // whether the candidate window may be up
      echoExpected: false, // our last reply ends the composition, which PIME will report
      switchDownAt: null, // set while Right Alt has been pressed alone
      rightAltDown: false, // Right Alt is held and was kept from the app
      noted: null, // the last key noted as the app's
    };
    const control = createNode();
    client.session = keyboard.createKeyboardSession({
      core,
      hangul,
      toneMarks,
      control,
      candidateContainer: createNode(),
      // A physical keyboard, so autocorrect uses the physical neighbour table.
      typoLayout: 'physical',
      host: {
        setComposing() {}, // each reply reads the composing text from the session
        commit: text => { client.committed += text; },
        showCandidates: (items, index) => { client.menu = { items, index }; },
        canDraw: drawable,
        fieldCorrects: () => fieldCorrects(client.env),
        // PIME cannot read or replace the text before the cursor, so there is no
        // textBeforeCursor, and no revertLastCommit: Ctrl+Z undoes a correction (plan 5.4).
      },
    });
    client.control = control;
    client.session.controller.setEntries(dictionary.entries, dictionary);

    // In plain text a tone cannot sit above its syllable, so its upper mark follows it.
    const marked = reading => [...hangul.normalizeReadingToneKey(String(reading || ''))]
      .map(char => (/[1-5*]/.test(char) ? toneMarks[char] || '' : char))
      .join('');
    // A row shows the reading in the sandhi the typed run is written in: the shared menu gives a
    // Singapore run's candidates a displayReading, and every other row the stored Taipei one
    // (docs/sandhi-toggle-plan.md, docs/ime-platforms.md).
    client.label = ({ candidate, written }) => {
      const { entry } = candidate;
      const shown = candidate.displayReading ?? entry.reading;
      if (['hangul_override', 'hangul_plain'].includes(entry.kind)) return marked(shown);
      const output = written || entry.hanri;
      const reading = marked(shown);
      return reading && reading !== output ? `${output}  ${reading}` : output;
    };
    return client;
  }

  const composing = client => client.control.value !== '';

  // What to do with a key press, or null to leave the key to the app. Changes nothing.
  function decide(client, request) {
    const { keyCode, charCode = 0, keyStates = [] } = request;
    if (MODIFIERS.has(keyCode)) return null;
    const held = code => Boolean(keyStates[code] & 0x80);
    const char = charCode > 0x20 && charCode !== 0x7F ? String.fromCharCode(charCode) : '';
    const busy = composing(client);
    // The key goes to the app. A composition is first finished as typed.
    const toApp = (note = {}) => (busy ? { type: 'commit', note } : null);
    const typed = char ? { typed: char } : { moved: true };

    if (held(VK.CONTROL) || held(VK.MENU) || held(VK.LWIN) || held(VK.RWIN)) return toApp({ moved: true });
    if (client.latin) return toApp(keyCode === VK.BACK ? { deleted: true } : keyCode === VK.SPACE ? { typed: ' ' } : typed);
    // Caps Lock: letters go to the app as Latin capitals.
    if ((keyStates[VK.CAPITAL] & 1) && /^[A-Za-z]$/.test(char)) return toApp(typed);

    const menu = busy && client.menu.items.length > 0;
    switch (keyCode) {
      case VK.SPACE: return busy ? { type: 'space' } : null;
      case VK.RETURN: return busy ? { type: 'accept' } : null;
      case VK.BACK: return busy ? { type: 'backspace' } : null;
      case VK.ESCAPE: return busy ? { type: 'escape' } : null;
      case VK.UP:
      case VK.DOWN:
        return menu ? { type: 'move', by: keyCode === VK.UP ? -1 : 1 } : toApp({ moved: true });
      case VK.TAB:
        return menu ? { type: 'move', by: held(VK.SHIFT) ? -1 : 1 } : toApp({ moved: true });
      case VK.PRIOR:
      case VK.NEXT:
        return menu ? { type: 'page', by: keyCode === VK.PRIOR ? -1 : 1 } : toApp({ moved: true });
    }
    if (CURSOR_KEYS.has(keyCode)) return busy ? { type: 'cursor', key: CURSOR_KEYS.get(keyCode) } : null;
    if (!char) return toApp({ moved: true });
    if (/^[A-Za-z]$/.test(char)) return { type: 'type', text: char };
    if (char === "'" || char === '’') return { type: 'apostrophe' };
    // Digits (and the tone marks) belong to the composition: a tone after a syllable, and
    // otherwise themselves, as on the web. With nothing composing they are the app's.
    if (/^[0-9]$/.test(char) || resources().engine.inputToneDigit(char)) {
      return busy ? { type: 'type', text: char } : null;
    }
    return busy ? { type: 'punctuation', text: char } : null;
  }

  // What a key the app keeps means for the memory of the text before the cursor (plan 4.4).
  function noteKey(client, { typed, moved, deleted }) {
    if (deleted) client.session.noteDeleted();
    else if (typed) client.session.noteTyped(typed);
    else if (moved) client.session.forgetContext();
  }

  function noteAppKey(client, request) {
    const { keyCode, charCode = 0, keyStates = [] } = request;
    if (MODIFIERS.has(keyCode)) return;
    const at = now();
    const previous = client.noted;
    if (previous && previous.keyCode === keyCode && previous.charCode === charCode &&
      at - previous.at < REPEATED_ASK_MS) return;
    client.noted = { keyCode, charCode, at };
    const shortcut = [VK.CONTROL, VK.MENU, VK.LWIN, VK.RWIN].some(code => keyStates[code] & 0x80);
    if (shortcut) noteKey(client, { moved: true });
    else if (keyCode === VK.BACK) noteKey(client, { deleted: true });
    else if (keyCode === VK.SPACE) noteKey(client, { typed: ' ' });
    else if (charCode > 0x20 && charCode !== 0x7F) noteKey(client, { typed: String.fromCharCode(charCode) });
    else noteKey(client, { moved: true }); // Enter, Escape, arrows and the rest
  }

  function perform(client, action) {
    const { session } = client;
    session.takeUndo(); // an autocorrection is never taken back on Windows
    switch (action.type) {
      case 'type': session.type(action.text); break;
      case 'apostrophe': session.typeApostrophe(); break;
      case 'punctuation': session.punctuate(action.text); break;
      case 'space': session.space(); break;
      case 'accept': session.acceptHighlighted(); break;
      case 'backspace': session.backspace(); break;
      case 'escape': session.escape(); break;
      case 'cursor': session.cursorKey(action.key); break;
      case 'move': session.moveHighlight(action.by); break;
      case 'page': {
        const last = client.menu.items.length - 1;
        session.highlight(Math.min(last, Math.max(0, session.highlightedIndex() + action.by * PAGE_SIZE)));
        break;
      }
      case 'commit':
        session.commitBuffer();
        noteKey(client, action.note);
        return false; // the key goes on to the app
    }
    return true;
  }

  // Everything a key reply says about the text and the candidate window.
  function textReply(client) {
    const reply = {};
    if (client.committed) reply.commitString = client.committed;
    const busy = composing(client);
    if (busy) {
      const { text, cursor } = client.session.composing();
      reply.compositionString = text;
      // PIME counts the cursor in characters, not UTF-16 units.
      reply.compositionCursor = [...text.slice(0, cursor)].length;
    } else if (client.appComposing && !client.committed) {
      reply.compositionString = '';
    }
    const { items } = client.menu;
    if (busy && items.length) {
      const index = client.session.highlightedIndex();
      const first = index - (index % PAGE_SIZE);
      reply.showCandidates = true;
      reply.candidateList = items.slice(first, first + PAGE_SIZE).map(client.label);
      reply.candidateCursor = index - first;
      client.menuShown = true;
    } else if (client.menuShown) {
      reply.showCandidates = false;
      client.menuShown = false;
    }
    client.echoExpected = Boolean(client.committed) || reply.compositionString === '';
    client.appComposing = busy;
    client.committed = '';
    return reply;
  }

  function modeButtons(client, adding) {
    const icon = path.join(__dirname, client.latin ? 'mode-latin.ico' : 'icon.ico');
    const ids = client.env.isWindows8Above === false ? [MODE_BUTTON_ID] : [MODE_ICON_ID, MODE_BUTTON_ID];
    if (!adding) return { changeButton: ids.map(id => ({ id, icon })) };
    return {
      addButton: ids.map(id => ({ id, icon, commandId: MODE_COMMAND, tooltip: '東寧音 TLI ⇄ English (Right Alt)' })),
    };
  }

  function toggleMode(client) {
    client.latin = !client.latin;
    return client.buttonsAdded ? modeButtons(client, false) : {};
  }

  // Right Alt, tapped alone, switches between TLI and English, as on Windows' Korean keyboard
  // (Haru, 2026-12-06). Shift no longer does (Haru, 2026-12-19): on the website it switches the
  // website's own keyboard, and the two must not answer the same key.
  //
  // Chrome keeps a lone Alt from the text framework (TSF); on the Korean layout the key is no Alt
  // at all. So TLI's build watches the app's keyboard messages itself and sends onSwitchKey
  // (PIME patch 0006); neither the app nor TSF then sees the key. Where that watch cannot run, or
  // on an unpatched PIME, the key handlers below do the same with whatever TSF does report: Alt as
  // VK_MENU, Right Alt as its extended key. Left Alt is the app's: tapped, it opens the menu. Right
  // Alt is TLI's: the app sees neither its press nor its release, or a tap would open the app's
  // menu (Word shows its key tips). AltGr (which Windows sends as Ctrl with Right Alt) stays the
  // app's.
  const isRightAlt = ({ keyCode, isExtended, keyStates = [] }) =>
    keyCode === 0xA5 || (keyCode === VK.MENU && (isExtended === true || Boolean(keyStates[0xA5] & 0x80)));
  // Other modifiers held with it make a shortcut, not a switch.
  const OTHER_MODIFIERS = [VK.CONTROL, VK.SHIFT, VK.LWIN, VK.RWIN];
  const switchTapped = client => client.switchDownAt !== null && now() - client.switchDownAt <= SWITCH_TAP_MS;

  // Switch modes, finishing what is being composed as typed. `canEdit` is whether the reply can
  // change text; without it the next key finishes the composition, and finds the mode changed.
  function switchMode(client, canEdit) {
    if (!canEdit || !composing(client)) return toggleMode(client);
    client.session.commitBuffer();
    return { ...textReply(client), ...toggleMode(client) };
  }

  const HANDLERS = {
    onActivate(client) {
      client.session.controller.preferences.reload(); // what the Pad has learned meanwhile
      const adding = !client.buttonsAdded;
      client.buttonsAdded = true;
      const customizeUI = { ...CANDIDATE_UI, candFontName: fontInstalled() ? TLI_FONT : STAND_IN_FONT };
      return { customizeUI, setSelKeys: SELECTION_KEYS, ...modeButtons(client, adding) };
    },
    onDeactivate(client) {
      client.session.reset();
      client.committed = '';
      client.appComposing = false;
      client.menuShown = false;
      client.rightAltDown = false;
      if (!client.buttonsAdded) return {};
      client.buttonsAdded = false;
      return { removeButton: [MODE_ICON_ID, MODE_BUTTON_ID] };
    },
    filterKeyDown(client, request) {
      const { keyStates = [] } = request;
      if (isRightAlt(request)) {
        if (OTHER_MODIFIERS.some(code => keyStates[code] & 0x80)) client.switchDownAt = null;
        else client.switchDownAt ??= now(); // a key repeat keeps the first press's time
        if (keyStates[VK.CONTROL] & 0x80) return { return: false };
        client.rightAltDown = true;
        return { return: true };
      }
      client.switchDownAt = null;
      // The app is asking about a new key, so any echo of the last reply has arrived.
      client.echoExpected = false;
      const action = decide(client, request);
      if (!action) noteAppKey(client, request);
      return { return: Boolean(action) };
    },
    onKeyDown(client, request) {
      if (isRightAlt(request)) return { return: client.rightAltDown };
      const action = decide(client, request);
      if (!action) return { return: false };
      // Read the Pad's choices as a new composition starts.
      if (!composing(client)) client.session.controller.preferences.reload();
      const eaten = perform(client, action);
      return { return: eaten, ...textReply(client) };
    },
    filterKeyUp(client, request) {
      client.noted = null;
      // Ask for onKeyUp, whose reply can finish a composition.
      return { return: isRightAlt(request) && client.rightAltDown };
    },
    onKeyUp(client, request) {
      if (!isRightAlt(request) || !client.rightAltDown) return { return: false };
      client.rightAltDown = false;
      const tapped = switchTapped(client);
      client.switchDownAt = null;
      return { return: true, ...(tapped ? switchMode(client, true) : {}) };
    },
    // Right Alt, tapped alone, from TLI's own watch on the app's keyboard.
    onSwitchKey(client, { canEdit = false }) {
      client.switchDownAt = null;
      client.rightAltDown = false;
      return { return: true, ...switchMode(client, canEdit === true) };
    },
    // A click on a row of the candidate window, counted from the top row shown. It takes that
    // candidate as moving the highlight to it and pressing Enter does: the user's choice, which
    // teaches, as a tapped candidate does on the web and Android.
    onCandidateClicked(client, { index }) {
      const { items } = client.menu;
      if (!composing(client) || !items.length || !Number.isInteger(index) || index < 0 || index >= PAGE_SIZE) {
        return { return: false };
      }
      const highlighted = client.session.highlightedIndex();
      const target = highlighted - (highlighted % PAGE_SIZE) + index;
      if (target >= items.length) return { return: false };
      client.session.takeUndo(); // an autocorrection is never taken back on Windows
      client.session.highlight(target);
      client.session.acceptHighlighted();
      return { return: true, ...textReply(client) };
    },
    onCommand(client, { id }) {
      // A reply to a command cannot change text. A composition left open is finished by the
      // next key, which then finds the mode changed.
      return id === MODE_COMMAND ? { return: true, ...toggleMode(client) } : { return: false };
    },
    onCompositionTerminated(client, { forced }) {
      if (!forced && client.echoExpected) {
        client.echoExpected = false;
        return {};
      }
      // The app ended it and kept the text. Nothing may be committed again.
      client.session.appTookComposition();
      client.committed = '';
      client.appComposing = false;
      return {};
    },
    onKeyboardStatusChanged(client, { opened }) {
      if (opened === false) HANDLERS.onCompositionTerminated(client, { forced: true });
      return {};
    },
  };

  // A failure in one app's handler must not take down the backend that every Node input
  // method shares, or lose what the user had typed.
  function recover(state, request, error) {
    report(String(request.method), error);
    const reply = { success: true, return: false, seqNum: request.seqNum };
    const raw = state?.client?.control.value;
    if (raw && (['onKeyDown', 'onKeyUp', 'onCandidateClicked'].includes(request.method) || request.canEdit === true)) {
      reply.commitString = raw;
      reply.showCandidates = false;
    }
    return reply;
  }

  return {
    // Load everything the first app would otherwise wait for: the engine, the dictionary and the
    // autocorrect index, which is built by the first letter typed. Types into nothing.
    warmUp() {
      const client = createClient({});
      client.session.type('z');
      client.session.reset();
    },
    textReducer(request, previous = {}) {
      const state = { ...previous, env: previous.env || {} };
      try {
        if (request.method === 'init') {
          state.env = { ...state.env, isWindows8Above: request.isWindows8Above };
          state.client = createClient(state.env);
        }
        // A client dropped after a failure starts afresh, in the same mode with the same buttons.
        if (!state.client) {
          state.client = Object.assign(createClient(state.env), state.kept);
          state.kept = null;
        }
        const handle = HANDLERS[request.method];
        state.reply = { success: true, seqNum: request.seqNum, ...(handle ? handle(state.client, request) : {}) };
      } catch (error) {
        state.reply = recover(state, request, error);
        if (state.client) state.kept = { latin: state.client.latin, buttonsAdded: state.client.buttonsAdded };
        state.client = null;
      }
      return state;
    },
    response(request, state) {
      return state?.reply || { success: false, seqNum: request.seqNum };
    },
  };
}

const service = createTextService();

// PIME's Node backend (server.js) is running us: warm up as soon as it is listening, so that a
// switch to TLI finds it ready. TLI's launcher starts the backend at sign-in (PIME patch 0007).
// If this fails, the first app to ask tries again and reports why.
if (path.basename(require.main?.filename || '') === 'server.js') {
  setImmediate(() => { try { service.warmUp(); } catch {} });
}

module.exports = { ...service, createTextService, tliFontInstalled, TLI_FONT_FILE };
