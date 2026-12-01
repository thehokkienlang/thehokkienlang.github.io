'use strict';

// Candidate learning, in the file the desktop Pad and the local web shell use, so a word
// chosen in Word also moves up in the Pad (docs/candidate-ranking-model.md). This is the Node
// counterpart of FilePreferenceStore in tools/candidate_preferences.py: the same counts, the
// same atomic replacement and the same writer lock. Keep the two in step. It stores counts per
// lookup key and entry ID, and nothing else that is typed.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const MAX_SELECTION_COUNT = 255;
const LOCK_WAIT_MS = 250;
const LOCK_STALE_MS = 10_000;
const BUSY = new Set(['EPERM', 'EACCES', 'EBUSY']);

function preferencePath(env = process.env) {
  if (env.TANGLIENGIM_CANDIDATE_PREFERENCES_PATH) return env.TANGLIENGIM_CANDIDATE_PREFERENCES_PATH;
  const root = env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  return path.join(root, 'Tangliengim', 'candidate-preferences-v1.json');
}

const pause = new Int32Array(new SharedArrayBuffer(4));
const sleep = milliseconds => { Atomics.wait(pause, 0, 0, milliseconds); };

// Math.abs: a clock set back must not make a lock immortal.
const isStale = file => Math.abs(Date.now() - fs.statSync(file).mtimeMs) > LOCK_STALE_MS;

// Remove a lock whose writer died holding it. True if the lock can be retried now.
function clearStaleLock(lock, token) {
  const aside = `${lock}.${token}.stale`;
  try {
    if (!isStale(lock)) return false;
    // Renaming first means only one writer can take any one lock file away.
    fs.renameSync(lock, aside);
  } catch (error) {
    return error.code === 'ENOENT';
  }
  try {
    if (!isStale(aside)) {
      // Another writer had just replaced it: give it back.
      fs.linkSync(aside, lock);
      fs.unlinkSync(aside);
      return false;
    }
    fs.unlinkSync(aside);
  } catch {}
  return true;
}

function releaseLock(lock, token) {
  const deadline = Date.now() + LOCK_WAIT_MS;
  for (;;) {
    try {
      if (fs.readFileSync(lock, 'utf8') === token) fs.unlinkSync(lock);
      return;
    } catch (error) {
      // A waiting writer may be reading it. If it stays busy it expires as stale.
      if (!BUSY.has(error.code) || Date.now() >= deadline) return;
      sleep(5);
    }
  }
}

// Run `action(locked)` holding the writer lock, or with false if another writer kept it.
function withLock(file, action) {
  const lock = `${file}.lock`;
  const token = `${process.pid}-${crypto.randomBytes(8).toString('hex')}`;
  let locked = false;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const deadline = Date.now() + LOCK_WAIT_MS;
    for (;;) {
      try {
        fs.writeFileSync(lock, token, { flag: 'wx' });
        locked = true;
        break;
      } catch (error) {
        // EPERM or EACCES: Windows, while the previous lock file is being deleted.
        if (error.code !== 'EEXIST' && !BUSY.has(error.code)) break;
        if (clearStaleLock(lock, token)) continue;
        if (Date.now() >= deadline) break;
        sleep(5);
      }
    }
  } catch {}
  try {
    return action(locked);
  } finally {
    if (locked) releaseLock(lock, token);
  }
}

// `sanitize` and `lookupKey` are the shared engine's own, so both IMEs keep and rank the same.
function createPreferenceStore({ activeIds, sanitize, lookupKey, file = preferencePath() }) {
  const active = new Set(activeIds);
  const empty = () => ({ version: 1, selections: {} });
  // A plain copy: the engine's maps have no prototype.
  const clean = payload => JSON.parse(JSON.stringify(sanitize(payload, active)));
  let base = empty();
  let pending = {};
  let resetPending = false;
  let observed; // the file's last known text; undefined until it has been read

  function refresh() {
    let raw = null;
    try {
      raw = fs.readFileSync(file, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') return false; // Never overwrite an unreadable file.
    }
    let payload = null;
    try { payload = JSON.parse(raw || 'null'); } catch {}
    const emptied = payload?.version === 1 && payload.selections && typeof payload.selections === 'object' &&
      !Array.isArray(payload.selections) && !Object.keys(payload.selections).length;
    // Another process reset the file: what is still waiting to be saved goes with it.
    if (observed !== undefined && raw !== observed && (raw === null || emptied) && !resetPending) pending = {};
    observed = raw;
    base = clean(payload);
    return true;
  }

  function snapshot() {
    const result = resetPending ? empty() : clean(base);
    for (const [key, values] of Object.entries(pending)) {
      const group = result.selections[key] ||= {};
      for (const [id, count] of Object.entries(values)) {
        if (active.has(id)) group[id] = Math.min(MAX_SELECTION_COUNT, (group[id] || 0) + count);
      }
    }
    return clean(result);
  }

  function save(payload) {
    const temporary = `${file}.${crypto.randomBytes(6).toString('hex')}`;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const raw = JSON.stringify(payload);
      const handle = fs.openSync(temporary, 'wx');
      try {
        fs.writeFileSync(handle, raw);
        fs.fsyncSync(handle);
      } finally {
        fs.closeSync(handle);
      }
      // Windows readers can briefly deny replacement even while we hold the writer lock.
      const deadline = Date.now() + LOCK_WAIT_MS;
      for (;;) {
        try {
          fs.renameSync(temporary, file);
          break;
        } catch (error) {
          if (!BUSY.has(error.code) || Date.now() >= deadline) throw error;
          sleep(5);
        }
      }
      observed = raw;
      return true;
    } catch {
      return false;
    } finally {
      try { fs.rmSync(temporary, { force: true }); } catch {}
    }
  }

  function saved(payload) {
    base = payload;
    pending = {};
    resetPending = false;
  }

  return {
    file,
    load() {
      refresh();
      return snapshot();
    },
    record(key, id) {
      if (typeof key !== 'string' || typeof id !== 'string') return 0;
      const normalized = lookupKey(key);
      if (!normalized || !active.has(id)) return 0;
      return withLock(file, locked => {
        const readable = refresh();
        const count = snapshot().selections[normalized]?.[id] || 0;
        if (count >= MAX_SELECTION_COUNT) {
          if (locked && readable && Object.keys(pending).length) {
            const payload = snapshot();
            if (save(payload)) saved(payload);
          }
          return MAX_SELECTION_COUNT;
        }
        const group = pending[normalized] ||= {};
        group[id] = Math.min(MAX_SELECTION_COUNT, (group[id] || 0) + 1);
        const payload = snapshot();
        if (locked && readable && save(payload)) saved(payload);
        return payload.selections[normalized][id];
      });
    },
    // Save what record() had to defer. True once nothing is left unsaved.
    flush() {
      if (!Object.keys(pending).length && !resetPending) return true;
      return withLock(file, locked => {
        if (!locked || !refresh()) return false;
        const payload = snapshot();
        if (!save(payload)) return false;
        saved(payload);
        return true;
      });
    },
    reset() {
      withLock(file, locked => {
        pending = {};
        base = empty();
        resetPending = true;
        if (locked && save(base)) resetPending = false;
      });
    },
  };
}

module.exports = { LOCK_STALE_MS, createPreferenceStore, preferencePath, withLock };
