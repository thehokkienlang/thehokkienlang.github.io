// The text typed in the IME and the Translator: kept for this tab, so that a reload or a change of
// language finds it again, and put in a link only when the visitor copies one. Typed text never goes
// into the address by itself, which the browser's history and the web server would both see.
// A link holds its text after the #, a part that browsers do not send to the server, so a long text
// opens too. The older ?text= links still open.
window.TliTextLink = (() => {
  "use strict";
  const SITE = "https://hokkienlang.org"; // the desktop app shows the IME at an address of its own
  const LIMIT = 12000;
  let unsaved = null; // the text of the last save that storage refused

  // Encodes punctuation too: chat apps leave a full stop or bracket at the end out of a link.
  const encode = text => encodeURIComponent(text.replace(/\p{Surrogate}/gu, ""))
    .replace(/[!'()*._~-]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
  const hashText = () => new URLSearchParams((window.location.hash || "").slice(1)).get("text");

  // The text that the address opens the page with.
  const read = () => (hashText() || new URLSearchParams(window.location.search || "").get("text") || "").slice(0, LIMIT);

  // Takes the text out of the address, and nothing else.
  function clear() {
    const url = new URL(window.location.href);
    const linked = hashText() !== null;
    if (!linked && !url.searchParams.has("text")) return;
    if (linked) url.hash = "";
    url.searchParams.delete("text");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }

  const link = (path, text) => `${SITE}${path}#text=${encode(text)}`;

  function readDraft(key) {
    try {
      return window.sessionStorage.getItem(key) || "";
    } catch {
      return ""; // storage can be turned off
    }
  }

  // Keeps value under key, or forgets it when empty. text is what a language link must carry if
  // storage refuses the value.
  function saveDraft(key, value, text = value) {
    unsaved = null;
    try {
      if (value) window.sessionStorage.setItem(key, value);
      else window.sessionStorage.removeItem(key);
      return true;
    } catch {
      unsaved = text;
      try { window.sessionStorage.removeItem(key); } catch { /* an older text must not come back */ }
      return false;
    }
  }

  // The # that takes unsaved text to the same page in another language; null when the tab keeps it.
  const unsavedHash = () => (unsaved === null ? null : unsaved ? `#text=${encode(unsaved.slice(0, LIMIT))}` : "");

  // A # link opened in a tab that already shows its page does not reload it.
  function onLink(open) {
    window.addEventListener?.("hashchange", () => { if (read()) open(); });
  }

  return { LIMIT, clear, link, onLink, read, readDraft, saveDraft, unsavedHash };
})();
