// The Translator's and the game's client-side courtesy lock. It is not secure
// server-side authentication. (It once locked the Dictionary too, hence the shared key.)
window.TliAccessGate = (() => {
  "use strict";
  const DIGEST = "05331485ce6bb8b1f8f233be48788c8bb5355cfa1e79362754cd82cbdcb293d9";
  const KEY = "tangliengim.tools.password.v1";
  // These once opened the tools without asking. They hold only digests, so they can't fill in the password.
  const OLD_KEYS = ["tangliengim.tools.access.v1", "tangliengim.dictionary.access.v1", "tangliengim.translator.access.v1", "tangliengim.game-editor.access.v1"];
  const text = window.TliSiteLanguage?.text || (value => value);

  const remembered = key => {
    try { return localStorage.getItem(key) || ""; } catch { return ""; }
  };

  const remember = (password, key) => {
    try {
      localStorage.setItem(key, password);
    } catch {
      // Access still works for this page when browser storage is unavailable.
    }
  };

  const forget = key => {
    try { localStorage.removeItem(key); } catch { /* nothing was kept */ }
  };

  // Locking a tool forgets the password the tools share.
  const lock = () => {
    forget(KEY);
    // The next person to unlock this tab must not find the text typed in it.
    try { sessionStorage.removeItem("tli-translator-draft"); } catch { /* nothing was kept */ }
    window.TliTextLink?.clear();
    location.reload();
  };

  const digestOf = async password => {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  };

  // open() shows the tool and rejects if it can't; failureMessage is then shown on the lock screen.
  // A tool with a password of its own gives its SHA-256 digest and the storage key for remembering it.
  const start = ({ open, failureMessage, digest: expected = DIGEST, key = KEY }) => {
    const form = document.querySelector("#accessForm");
    const password = document.querySelector("#passwordInput");
    const error = document.querySelector("#accessError");
    const button = document.querySelector("#enterToolButton");
    const show = document.querySelector("#showPasswordInput");
    const keep = document.querySelector("#rememberPasswordInput");
    let opening = false;

    const setShown = shown => {
      show.checked = shown;
      password.type = shown ? "text" : "password";
    };
    show.addEventListener("change", () => setShown(show.checked));
    keep.addEventListener("change", () => { if (!keep.checked) forget(key); });

    const showError = message => {
      error.textContent = text(message);
      error.hidden = false;
      button.disabled = false;
      password.focus();
    };

    const openTool = async () => {
      if (opening) return;
      opening = true;
      button.disabled = true;
      error.hidden = true;
      try {
        await open();
        password.value = "";
      } catch (problem) {
        console.error(problem);
        opening = false;
        showError(failureMessage);
      }
    };

    form.addEventListener("submit", async event => {
      event.preventDefault();
      button.disabled = true;
      error.hidden = true;
      password.removeAttribute("aria-invalid");
      const typed = password.value;
      let digest;
      try {
        digest = await digestOf(typed);
      } catch {
        showError("Unable to check the password. Please reload and try again.");
        return;
      }
      if (digest !== expected) {
        password.value = "";
        password.setAttribute("aria-invalid", "true");
        showError("That password is not correct.");
        return;
      }
      setShown(false);
      if (keep.checked) remember(typed, key);
      await openTool();
    });

    password.addEventListener("input", () => {
      password.removeAttribute("aria-invalid");
      error.hidden = true;
    });

    // A remembered password is only filled in: the visitor still presses Enter.
    OLD_KEYS.forEach(forget);
    const saved = remembered(key);
    if (saved) {
      password.value = saved;
      keep.checked = true;
      password.focus();
    }
  };

  return { start, lock, digestOf };
})();
