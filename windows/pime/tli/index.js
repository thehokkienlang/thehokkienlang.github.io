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
//   build adds one more that can: onCandidateClicked, a click on a candidate row (PIME patch
//   0005 and libIME2 patch 0003 in windows/pime-fork).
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
const CANDIDATE_UI = Object.freeze({ candFontSize: 12, candPerRow: 1, candUseCursor: true });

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
const SHIFT_TAP_MS = 500; // longer is Shift or Right Alt held for something else, such as a Shift-click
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
      shiftDownAt: null, // set while Shift or Right Alt has been pressed alone
      switchKey: null, // which of the two: 'shift' or 'rightAlt'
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
      addButton: ids.map(id => ({ id, icon, commandId: MODE_COMMAND, tooltip: '東寧音 TLI ⇄ English (Shift or Right Alt)' })),
    };
  }

  function toggleMode(client) {
    client.latin = !client.latin;
    return client.buttonsAdded ? modeButtons(client, false) : {};
  }

  // Shift or Right Alt, tapped alone, switches between TLI and English (Haru, 2026-12-06: Right
  // Alt as on Windows' Korean keyboard). TSF reports Alt as VK_MENU; Right Alt is its extended key.
  // Left Alt is the app's: tapped, it opens the menu. Right Alt is TLI's, as on the Korean
  // keyboard: the app sees neither its press nor its release, or a tap would open the app's menu
  // (Word shows its key tips). AltGr (Ctrl with Right Alt) stays the app's.
  const isShift = keyCode => keyCode === VK.SHIFT || keyCode === 0xA0 || keyCode === 0xA1;
  const isRightAlt = ({ keyCode, isExtended, keyStates = [] }) =>
    keyCode === 0xA5 || (keyCode === VK.MENU && (isExtended === true || Boolean(keyStates[0xA5] & 0x80)));
  const switchKeyOf = request => (isShift(request.keyCode) ? 'shift' : isRightAlt(request) ? 'rightAlt' : null);
  // Other modifiers held with it make a shortcut, or AltGr (which Windows sends as Ctrl with
  // Right Alt), not a switch.
  const OTHERS = { shift: [VK.CONTROL, VK.MENU, VK.LWIN, VK.RWIN], rightAlt: [VK.CONTROL, VK.SHIFT, VK.LWIN, VK.RWIN] };
  const switchTapped = (client, key) =>
    key !== null && client.switchKey === key && client.shiftDownAt !== null && now() - client.shiftDownAt <= SHIFT_TAP_MS;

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
      const key = switchKeyOf(request);
      if (key) {
        const alone = !OTHERS[key].some(code => keyStates[code] & 0x80);
        if (!alone) client.shiftDownAt = null;
        else if (client.shiftDownAt === null || client.switchKey !== key) {
          client.shiftDownAt = now(); // a key repeat keeps the first press's time
          client.switchKey = key;
        }
        if (key === 'rightAlt' && !(keyStates[VK.CONTROL] & 0x80)) {
          client.rightAltDown = true;
          return { return: true };
        }
        return { return: false };
      }
      client.shiftDownAt = null;
      // The app is asking about a new key, so any echo of the last reply has arrived.
      client.echoExpected = false;
      const action = decide(client, request);
      if (!action) noteAppKey(client, request);
      return { return: Boolean(action) };
    },
    onKeyDown(client, request) {
      if (switchKeyOf(request) === 'rightAlt') return { return: client.rightAltDown };
      const action = decide(client, request);
      if (!action) return { return: false };
      // Read the Pad's choices as a new composition starts.
      if (!composing(client)) client.session.controller.preferences.reload();
      const eaten = perform(client, action);
      return { return: eaten, ...textReply(client) };
    },
    filterKeyUp(client, request) {
      client.noted = null;
      const key = switchKeyOf(request);
      if (key === 'rightAlt' && client.rightAltDown) return { return: true };
      if (!switchTapped(client, key)) {
        if (key) client.shiftDownAt = null;
        return { return: false };
      }
      // Finishing a composition needs a key reply, so ask for onKeyUp.
      if (composing(client)) return { return: true };
      client.shiftDownAt = null;
      return { return: false, ...toggleMode(client) };
    },
    onKeyUp(client, request) {
      const key = switchKeyOf(request);
      if (key === 'rightAlt' && client.rightAltDown) {
        client.rightAltDown = false;
        if (!switchTapped(client, key)) {
          client.shiftDownAt = null;
          return { return: true };
        }
      }
      if (!key || client.switchKey !== key || client.shiftDownAt === null) return { return: false };
      client.shiftDownAt = null;
      client.session.commitBuffer();
      return { return: key === 'rightAlt', ...textReply(client), ...toggleMode(client) };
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
    if (raw && ['onKeyDown', 'onKeyUp', 'onCandidateClicked'].includes(request.method)) {
      reply.commitString = raw;
      reply.showCandidates = false;
    }
    return reply;
  }

  return {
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

module.exports = { ...createTextService(), createTextService, tliFontInstalled, TLI_FONT_FILE };
