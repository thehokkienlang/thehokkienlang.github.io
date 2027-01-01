// The Translator's and the game's client-side courtesy lock. It is not secure
// server-side authentication. (It once locked the Dictionary too, hence the shared key.)
window.TliAccessGate = (() => {
  "use strict";
  const DIGEST = "05331485ce6bb8b1f8f233be48788c8bb5355cfa1e79362754cd82cbdcb293d9";
  const KEY = "tangliengim.tools.access.v1";
  // Visitors who unlocked one tool before the locks were merged stay unlocked.
  const OLD_KEYS = ["tangliengim.dictionary.access.v1", "tangliengim.translator.access.v1"];
  const text = window.TliSiteLanguage?.text || (value => value);

  const isUnlocked = (digest, keys) => {
    try {
      return keys.some(key => localStorage.getItem(key) === digest);
    } catch {
      return false;
    }
  };

  const remember = (digest, key) => {
    try {
      localStorage.setItem(key, digest);
    } catch {
      // Access still works for this page when browser storage is unavailable.
    }
  };

  // Locking one tool locks them all.
  const lock = () => {
    try {
      [KEY, ...OLD_KEYS].forEach(key => localStorage.removeItem(key));
    } catch {
      // Reloading still restores the lock screen when storage is unavailable.
    }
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
  // A tool with a password of its own gives its SHA-256 digest and the storage key that remembers it.
  const start = ({ open, failureMessage, digest: expected = DIGEST, keys = [KEY, ...OLD_KEYS] }) => {
    const form = document.querySelector("#accessForm");
    const password = document.querySelector("#passwordInput");
    const error = document.querySelector("#accessError");
    const button = document.querySelector("#enterToolButton");
    const show = document.querySelector("#showPasswordInput");
    let opening = false;

    const setShown = shown => {
      show.checked = shown;
      password.type = shown ? "text" : "password";
    };
    show.addEventListener("change", () => setShown(show.checked));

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
      let digest;
      try {
        digest = await digestOf(password.value);
      } catch {
        showError("Unable to check the password. Please reload and try again.");
        return;
      }
      password.value = "";
      if (digest !== expected) {
        password.setAttribute("aria-invalid", "true");
        showError("That password is not correct.");
        return;
      }
      setShown(false);
      remember(expected, keys[0]);
      await openTool();
    });

    password.addEventListener("input", () => {
      password.removeAttribute("aria-invalid");
      error.hidden = true;
    });

    if (isUnlocked(expected, keys)) openTool();
  };

  return { start, lock, digestOf };
})();
