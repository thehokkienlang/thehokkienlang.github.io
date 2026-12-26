"""Run the shared Web IME with local-only desktop extensions.

The visible interface and IME engine come directly from the GitHub checkout.
HTML export uses a persistent export-only service through a small localhost
bridge. TSV syncing reuses the local Git workflow. Neither needs to construct
the classic editor or fork the shared browser engine.
"""

from __future__ import annotations

import json
import mimetypes
import os
import queue
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import webbrowser
import uuid
from collections import OrderedDict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit, urlencode
from urllib.request import urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from candidate_preferences import FilePreferenceStore, active_ids_from_tsv
from dictionary_editor_service import EditorError

HTML_RESPONSE_TIMEOUT_SECONDS = 30


PREFERENCE_SCRIPT = r"""
(() => {
  let pending = Promise.resolve();
  const session = "__PREFERENCE_SESSION__";
  let selectionIndex = 0;
  async function request(action, payload) {
    const response = await fetch('/desktop-api/candidate-preferences' + action, {
      method: payload ? 'POST' : 'GET', cache: 'no-store',
      keepalive: Boolean(payload),
      headers: { 'Content-Type': 'application/json' },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
    if (!response.ok) throw new Error('Preference storage unavailable');
    return response.json();
  }
  function enqueue(action, payload) {
    pending = pending.catch(() => {}).then(() => request(action, payload));
    return pending;
  }
  window.TangliengimCandidatePreferenceBackend = {
    load: () => request('', null),
    record: (lookupKey, entryId) => enqueue('/record', { lookupKey, entryId, selectionId: `${session}:${++selectionIndex}` }),
    reset: () => enqueue('/reset', {}),
  };
})();
"""


DESKTOP_SCRIPT = r"""
(() => {
  if (document.querySelector("#desktopHtmlButton")) return;
  try { window.resizeTo(920, 800); } catch {}
  const actions = document.querySelector(".toolbar-actions");
  if (!actions) return;
  const editorToken = "__EDITOR_TOKEN__";

  const style = document.createElement("style");
  style.textContent = `
    .toolbar-actions { flex-wrap: wrap; min-width: 0; }
    .ime-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .desktop-html-style,
    .desktop-action-button {
      height: 38px;
      border: 1px solid #bfd0e4;
      border-radius: 6px;
      background: #fff;
      color: #31516f;
      font: 700 0.88rem Calibri, "Segoe UI", sans-serif;
    }
    .desktop-html-style { max-width: 174px; padding: 0 28px 0 9px; }
    .desktop-action-button { padding: 0 11px; cursor: pointer; }
    .desktop-action-button:hover:not(:disabled) { border-color: rgba(15,118,110,.5); color: #0b5f58; }
    .desktop-action-button:disabled { cursor: default; opacity: .48; }
    .desktop-html-confirmation {
      width: min(520px, calc(100vw - 40px)); max-height: calc(100dvh - 40px);
      padding: 20px; border: 1px solid #bfd0e4; border-radius: 8px;
      color: #202124; background: #fff; overflow: auto;
      font: 16px Calibri, "Noto Sans KR", "Segoe UI", sans-serif;
    }
    .desktop-html-confirmation::backdrop { background: rgba(15, 23, 42, .28); }
    .desktop-html-confirmation h2 { margin: 0 0 12px; font-size: 1.05rem; }
    .desktop-html-confirmation p { margin: 0 0 18px; white-space: pre-wrap; overflow-wrap: anywhere; }
    .desktop-html-confirmation-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
    @media (max-width: 650px) {
      .desktop-html-style { max-width: 142px; }
      .desktop-action-button { padding-inline: 8px; }
    }
  `;
  document.head.append(style);

  const htmlButton = document.createElement("button");
  htmlButton.id = "desktopHtmlButton";
  htmlButton.className = "desktop-action-button";
  htmlButton.type = "button";
  htmlButton.textContent = "HTML";
  htmlButton.title = "Copy current text as plain inline HTML";

  const syncButton = document.createElement("button");
  syncButton.id = "desktopSyncButton";
  syncButton.className = "desktop-action-button";
  syncButton.type = "button";
  syncButton.textContent = "Sync TSV";
  syncButton.disabled = true;

  const editorButton = document.createElement("button");
  editorButton.id = "desktopDictionaryEditor";
  editorButton.className = "desktop-action-button";
  editorButton.textContent = "Dictionary editor";
  editorButton.type = "button";
  actions.append(htmlButton, syncButton, editorButton);
  const restartButton = document.createElement("button");
  restartButton.id = "desktopRestartButton";
  restartButton.className = "desktop-action-button";
  restartButton.type = "button";
  restartButton.textContent = "Restart";
  restartButton.title = "Restart with the latest local code";
  const header = document.querySelector(".site-app-header, .ime-header");
  (header || actions).append(restartButton);

  async function request(path, payload = {}, timeoutMs = 0) {
    const abort = new AbortController();
    const timer = timeoutMs ? setTimeout(() => abort.abort(), timeoutMs) : null;
    try {
      const response = await fetch(path, {
        method: "POST", signal: abort.signal,
        headers: { "Content-Type": "application/json", "X-Tangliengim-Editor": editorToken },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || `HTTP ${response.status}`);
      return result;
    } catch (error) {
      if (error.name === "AbortError") throw new Error("HTML converter did not respond. Please try again.");
      throw error;
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  function confirmHtml(prompt) {
    return new Promise((resolve, reject) => {
      const dialog = document.createElement("dialog");
      dialog.className = "desktop-html-confirmation";
      dialog.setAttribute("aria-labelledby", "htmlConfirmationTitle");
      const title = document.createElement("h2");
      title.id = "htmlConfirmationTitle";
      title.textContent = prompt.title;
      const message = document.createElement("p");
      message.textContent = prompt.message;
      const buttons = document.createElement("div");
      buttons.className = "desktop-html-confirmation-actions";
      let answered = false;
      const finish = value => {
        if (answered) return;
        answered = true;
        if (dialog.open) dialog.close();
        dialog.remove();
        resolve(value);
      };
      for (const option of prompt.options) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "desktop-action-button";
        button.textContent = option.label;
        button.addEventListener("click", () => finish(option.value));
        buttons.append(button);
      }
      dialog.addEventListener("cancel", event => { event.preventDefault(); finish(prompt.cancelValue); });
      dialog.addEventListener("close", () => finish(prompt.cancelValue));
      dialog.append(title, message, buttons);
      document.body.append(dialog);
      try { dialog.showModal(); } catch (error) { dialog.remove(); reject(error); }
    });
  }

  async function refreshStatus() {
    try {
      const response = await fetch("/desktop-api/status", { cache: "no-store" });
      const result = await response.json();
      syncButton.disabled = !result.tsvPending;
    } catch {
      syncButton.disabled = true;
    }
  }

  let pendingHtmlConfirmation = null;
  async function refreshDictionaryJob(id) {
    try {
      while (true) {
        const job = await request("/desktop-api/editor/job", { id });
        if (job.status === "failed") throw new Error(job.message);
        if (job.status === "done") { await loadDictionary(); return; }
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
    } catch (error) { showToast("Reading saved; dictionary refresh needs attention: " + error.message); }
  }
  let dictionaryGeneration = null;
  window.addEventListener("focus", async () => {
    try {
      const response = await fetch("/desktop-api/status", { cache: "no-store" });
      const status = await response.json();
      if (dictionaryGeneration !== status.dictionaryGeneration) {
        dictionaryGeneration = status.dictionaryGeneration;
        await loadDictionary();
      }
      await refreshStatus();
    } catch {}
  });
  window.addEventListener("pagehide", () => {
    if (pendingHtmlConfirmation) navigator.sendBeacon("/desktop-api/html-cancel", new Blob([
      JSON.stringify({ id: pendingHtmlConfirmation }),
    ], { type: "application/json" }));
  });

  htmlButton.addEventListener("click", async () => {
    if (!imeText.value.trim()) {
      showToast("No text to copy");
      return;
    }
    htmlButton.disabled = true;
    showToast("Preparing HTML...");
    try {
      let result = await request("/desktop-api/copy-html", {
        text: imeText.value,
        style: "plain",
        rememberedReadings: imeController.getRememberedHanriReadings(imeText.value),
        rememberedHangulReadings: imeController.getRememberedHangulReadings(imeText.value),
      }, 45000);
      while (result.confirmation) {
        showToast("Confirm the reading to finish copying HTML");
        pendingHtmlConfirmation = result.confirmation.id;
        const value = await confirmHtml(result.confirmation);
        pendingHtmlConfirmation = null;
        result = await request("/desktop-api/html-confirmation", {
          id: result.confirmation.id, value,
        }, 45000);
      }
      syncButton.disabled = !result.tsvPending;
      showToast(result.message || "Copied HTML");
      if (result.refreshJob) refreshDictionaryJob(result.refreshJob);
    } catch (error) {
      showToast(`Could not copy HTML: ${error.message}`);
    } finally {
      if (pendingHtmlConfirmation) {
        request("/desktop-api/html-cancel", { id: pendingHtmlConfirmation }, 5000).catch(() => {});
        pendingHtmlConfirmation = null;
      }
      htmlButton.disabled = false;
      imeText.focus();
    }
  });

  editorButton.addEventListener("click", async () => {
    editorButton.disabled = true;
    try {
      await request("/desktop-api/editor/open");
    } catch (error) {
      showToast(`Could not open dictionary editor: ${error.message}`);
    } finally {
      editorButton.disabled = false;
    }
  });

  syncButton.addEventListener("click", async () => {
    syncButton.disabled = true;
    showToast("Syncing TSV...");
    try {
      const result = await request("/desktop-api/sync-tsv");
      await request("/desktop-api/editor/open", { job: result.job });
      showToast("Publishing entries; see dictionary editor for progress");
    } catch (error) {
      showToast(`Could not sync TSV: ${error.message}`);
    } finally {
      await refreshStatus();
      imeText.focus();
    }
  });

  restartButton.addEventListener("click", async () => {
    restartButton.disabled = true;
    try { await window.TangliengimDesktopRestart.restart(); }
    catch (error) { showToast(error.message); }
    finally { restartButton.disabled = false; }
  });
  window.TangliengimDesktopRestart.attach({
    notify: message => showToast(message),
    canRestart: () => htmlButton.disabled ? "Finish copying HTML before restarting." : null,
    capture: () => {
      imeController.syncRememberedReadings(imeText.value);
      return { text: imeText.value, start: imeText.selectionStart, end: imeText.selectionEnd,
        scrollTop: imeText.scrollTop, sandhiMode: state.sandhiMode,
        hanri: imeController.rememberedHanriReadings, hangul: imeController.rememberedHangulReadings };
    },
    restore: async draft => {
      await loadDictionary();
      imeText.value = draft.text;
      imeText.setSelectionRange(draft.start, draft.end);
      imeController.syncComposerFromControl();
      for (const span of draft.hanri || []) imeController.rememberHanriReading(span.start, span.entry, draft.text);
      for (const span of draft.hangul || []) {
        imeController.rememberHangulReading(span.start, span.end, span.reading, span.entry, draft.text, span.explicit);
      }
      setSandhiMode(draft.sandhiMode);
      updateImePresentation();
      imeText.scrollTop = draft.scrollTop;
    },
  }).catch(error => showToast("Could not restore input: " + error.message));
  window.TangliengimDesktopExtensions = { refreshStatus };
  refreshStatus();
})();
""".strip()


def _edge_candidates() -> list[Path]:
    candidates: list[Path] = []
    resolved = shutil.which("msedge")
    if resolved:
        candidates.append(Path(resolved))
    for variable in ("PROGRAMFILES(X86)", "PROGRAMFILES", "LOCALAPPDATA"):
        root = os.environ.get(variable)
        if root:
            candidates.append(Path(root) / "Microsoft" / "Edge" / "Application" / "msedge.exe")
    return candidates


def find_edge() -> Path | None:
    return next((path for path in _edge_candidates() if path.is_file()), None)


def _edge_app_command(edge: Path, url: str, *, editor: bool = False) -> list[str]:
    if editor:
        # Use the normal Edge profile where the YouTube companion is installed.
        return [str(edge), "--profile-directory=Default", "--new-tab", url]
    profile = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "Tangliengim" / "DesktopProfile"
    profile.mkdir(parents=True, exist_ok=True)
    return [str(edge), f"--app={url}", f"--user-data-dir={profile}",
            "--window-size=920,800",
            "--no-first-run", "--disable-features=msEdgeFirstRunExperience"]


def _safe_repo_file(repo_root: Path, request_path: str) -> Path | None:
    path = unquote(urlsplit(request_path).path)
    if ".." in Path(path).parts:
        return None
    if path in {"", "/"}:
        return None
    if path == "/favicon.ico":
        relative = Path("favicon.ico")
    elif path.startswith("/ime/"):
        suffix = path.removeprefix("/ime/") or "index.html"
        relative = Path("apps") / "ime" / suffix
    elif path.startswith("/dictionary/"):
        suffix = path.removeprefix("/dictionary/") or "index.html"
        relative = Path("apps") / "dictionary" / suffix
    elif path.startswith("/editors/"):
        suffix = path.removeprefix("/editors/") or "index.html"
        if suffix not in {"index.html", "editor-hub.css"}:
            return None
        relative = Path("desktop") / "editor_hub_ui" / suffix
    elif path.startswith("/editor/"):
        suffix = path.removeprefix("/editor/") or "index.html"
        if suffix not in {"index.html", "editor.css", "editor.js"}:
            return None
        relative = Path("desktop") / "dictionary_editor_ui" / suffix
    elif path.startswith("/website-editor/"):
        suffix = path.removeprefix("/website-editor/") or "index.html"
        if suffix not in {"index.html", "website-editor.css", "website-editor.js", "song-editor.html", "song-editor.js", "song-editor.css", "story-editor.html", "story-editor.js", "story-tli-field.js", "story-editor.css", "dictionary-word-prompt.js", "dictionary-word-prompt.css", "vendor/pinyin-pro.js", "lyric-timing.html", "lyric-timing.js", "lyric-timing.css", "lyric-companion.js", "youtube-setup.html"}:
            return None
        relative = Path("desktop") / "website_editor_ui" / suffix
    elif path.startswith("/game-editor/"):
        suffix = path.removeprefix("/game-editor/") or "index.html"
        if suffix not in {"index.html", "editor.css", "editor.js"}:
            return None
        relative = Path("apps") / "pasar" / "editor" / suffix
    elif path.startswith("/preview-assets/"):
        suffix = path.removeprefix("/preview-assets/")
        if suffix not in {"site.css", "site.js"}:
            return None
        relative = Path("apps") / "content-site" / suffix
    elif path.startswith("/preview-site/"):
        suffix = path.removeprefix("/preview-site/") or "index.html"
        if suffix.endswith("/"):
            suffix += "index.html"
        relative = Path("_site") / suffix
    elif path.startswith(("/shared/", "/public/", "/assets/")):
        relative = Path(path.lstrip("/"))
    else:
        return None

    target = (repo_root / relative).resolve()
    try:
        target.relative_to(repo_root.resolve())
    except ValueError:
        return None
    return target if target.is_file() else None


# Close (×) buttons for editor messages, added to every editor page.
EDITOR_MESSAGE_FILES = {
    "/desktop/editor-messages.js": ("desktop/editor_messages.js", "text/javascript; charset=utf-8"),
    "/desktop/editor-messages.css": ("desktop/editor_messages.css", "text/css; charset=utf-8"),
}


class DesktopRequestHandler(BaseHTTPRequestHandler):
    server: "DesktopHttpServer"

    def log_message(self, _format: str, *_args) -> None:
        return

    def _send_bytes(self, data: bytes, content_type: str, status: int = 200) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(data)

    def _redirect(self, location: str) -> None:
        self.send_response(302)
        self.send_header("Location", location)
        self.end_headers()

    def _send_json(self, payload: dict, status: int = 200) -> None:
        self._send_bytes(
            json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            "application/json; charset=utf-8",
            status=status,
        )

    def _read_json(self) -> dict:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError as exc:
            raise ValueError("Invalid request length") from exc
        if length < 0 or length > 4 * 1024 * 1024:
            raise ValueError("Request is too large")
        raw = self.rfile.read(length) if length else b"{}"
        payload = json.loads(raw.decode("utf-8"))
        if not isinstance(payload, dict):
            raise ValueError("Expected a JSON object")
        return payload

    def do_GET(self) -> None:  # noqa: N802 - BaseHTTPRequestHandler API
        path = urlsplit(self.path).path
        if self.headers.get('Host') not in {f'127.0.0.1:{self.server.server_port}', f'localhost:{self.server.server_port}'}:
            self.send_error(403)
            return
        if path == '/desktop-api/candidate-preferences':
            self._send_json(self.server.load_candidate_preferences())
            return
        if path == '/desktop/candidate-preferences.js':
            script = PREFERENCE_SCRIPT.replace('__PREFERENCE_SESSION__', uuid.uuid4().hex)
            self._send_bytes(script.encode('utf-8'), 'text/javascript; charset=utf-8')
            return
        if path in {"", "/"}:
            self._redirect("/ime/?desktop=1")
            return
        if path == "/ime":
            self._redirect("/ime/?desktop=1")
            return
        if path == "/dictionary":
            self._redirect("/dictionary/")
            return
        if path == "/editors":
            self._redirect("/editors/")
            return
        if path == "/editor":
            self._redirect("/editor/")
            return
        if path == "/website-editor":
            self._redirect("/website-editor/")
            return
        if path == "/game-editor":
            self._redirect("/game-editor/")
            return
        if path == "/game-editor/dialogue.json":
            from pasar_editor import current_sections
            with self.server.game_editor_lock:
                try:
                    self._send_json(current_sections())
                except Exception as exc:
                    self._send_json({"ok": False, "error": str(exc)}, status=500)
            return
        if path == "/desktop/desktop-shell.js":
            script = DESKTOP_SCRIPT.replace('__EDITOR_TOKEN__', self.server.editor_token)
            self._send_bytes(script.encode("utf-8"), "text/javascript; charset=utf-8")
            return
        if path == "/desktop/restart.js":
            script = (self.server.repo_root / "desktop/desktop_restart.js").read_text(encoding="utf-8")
            script = script.replace('__EDITOR_TOKEN__', self.server.editor_token).replace('__DESKTOP_INSTANCE__', self.server.instance)
            self._send_bytes(script.encode("utf-8"), "text/javascript; charset=utf-8")
            return
        if path == "/desktop/editor-lifetime.js":
            script = (self.server.repo_root / "desktop/editor_lifetime.js").read_bytes()
            self._send_bytes(script, "text/javascript; charset=utf-8")
            return
        if path in EDITOR_MESSAGE_FILES:
            relative, content_type = EDITOR_MESSAGE_FILES[path]
            self._send_bytes((self.server.repo_root / relative).read_bytes(), content_type)
            return
        if path == "/desktop-api/session":
            age = None if self.server.editor_last_seen is None else time.monotonic() - self.server.editor_last_seen
            self._send_json({"ok": True, "instance": self.server.instance, "editorHeartbeatAge": age})
            return
        if path == "/desktop-api/status":
            self._send_json({"ok": True, "tsvPending": self.server.tsv_sync_pending(),
                             "dictionaryGeneration": self.server.editor.generation,
                             "dictionaryJob": self.server.editor.active_job,
                             "instance": self.server.instance})
            return

        target = _safe_repo_file(self.server.repo_root, self.path)
        if target is None:
            self.send_error(404)
            return
        data = target.read_bytes()
        if target.suffix == '.html' and target.parent in (
            self.server.repo_root / 'desktop/editor_hub_ui',
            self.server.repo_root / 'desktop/dictionary_editor_ui',
            self.server.repo_root / 'desktop/website_editor_ui',
            self.server.repo_root / 'apps/pasar/editor',
        ):
            data = data.replace(b'</head>', b'<script src="/desktop/editor-lifetime.js" defer></script>\n'
                                b'<link rel="stylesheet" href="/desktop/editor-messages.css">\n'
                                b'<script src="/desktop/editor-messages.js" defer></script>\n</head>')
        if target in (self.server.repo_root / 'desktop/dictionary_editor_ui/index.html',
                      self.server.repo_root / 'desktop/website_editor_ui/index.html',
                      self.server.repo_root / 'desktop/website_editor_ui/song-editor.html',
                      self.server.repo_root / 'desktop/website_editor_ui/story-editor.html',
                      self.server.repo_root / 'desktop/website_editor_ui/lyric-timing.html',
                      self.server.repo_root / 'apps/pasar/editor/index.html'):
            data = data.replace(b'__EDITOR_TOKEN__', self.server.editor_token.encode())
        if target in (self.server.repo_root / 'desktop/dictionary_editor_ui/index.html',
                      self.server.repo_root / 'apps/ime/index.html'):
            data = data.replace(b'</head>', b'<script src="/desktop/restart.js"></script>\n</head>')
        if target in [self.server.repo_root / 'apps' / app / 'index.html' for app in ('ime', 'dictionary')]:
            from build_content import navigation_links, site_brand
            route = '/ime/' if target.parent.name == 'ime' else '/dictionary/'
            data = data.decode('utf-8').replace('__SITE_BRAND__', site_brand(self.server.repo_root)).replace(
                '__SITE_NAVIGATION__', navigation_links(route)
            ).encode('utf-8')
            html = data.decode('utf-8').replace(
                '</head>',
                '    <script src="/desktop/candidate-preferences.js"></script>\n  </head>',
            )
            data = html.encode('utf-8')
        if target == self.server.repo_root / "apps" / "ime" / "index.html":
            html = data.decode("utf-8")
            html = html.replace(
                "</body>",
                '    <script src="/desktop/desktop-shell.js"></script>\n  </body>',
            )
            data = html.encode("utf-8")
        content_type = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        if content_type.startswith("text/") or target.suffix in {".js", ".json", ".svg"}:
            content_type += "; charset=utf-8"
        self._send_bytes(data, content_type)

    def do_POST(self) -> None:  # noqa: N802 - BaseHTTPRequestHandler API
        path = urlsplit(self.path).path
        try:
            host = self.headers.get('Host')
            if host not in {f'127.0.0.1:{self.server.server_port}', f'localhost:{self.server.server_port}'}:
                raise EditorError('Invalid local host.', code='forbidden')
            origin = self.headers.get('Origin')
            if (origin and origin != f'http://{host}') or self.headers.get('Sec-Fetch-Site') == 'cross-site':
                raise EditorError('Only the local desktop interface may change the dictionary.', code='forbidden')
            payload = self._read_json()
            if path == '/desktop-api/editor-heartbeat':
                self.server.editor_last_seen = time.monotonic()
                self._send_json({'ok': True})
                return
            if self.server.restarting:
                raise EditorError('Restart in progress. Your input is retained.', code='busy')
            if path.startswith('/desktop-api/editor/'):
                if self.headers.get('X-Tangliengim-Editor') != self.server.editor_token:
                    raise EditorError('Editor session expired. Reload this page.', code='forbidden')
                result = self.server.editor.dispatch(path.removeprefix('/desktop-api/editor/'), payload)
            elif path.startswith('/desktop-api/website-editor/'):
                if self.headers.get('X-Tangliengim-Editor') != self.server.editor_token:
                    raise EditorError('Editor session expired. Reload this page.', code='forbidden')
                result = self.server.website_editor.dispatch(path.removeprefix('/desktop-api/website-editor/'), payload)
            elif path == '/desktop-api/game-editor/save':
                if self.headers.get('X-Tangliengim-Editor') != self.server.editor_token:
                    raise EditorError('Editor session expired. Reload this page.', code='forbidden')
                from pasar_editor import save_changes
                with self.server.game_editor_lock:
                    result = save_changes(payload['changes'], payload.get('choices'))
            elif path == "/desktop-api/copy-html":
                result = self.server.copy_html(payload)
            elif path == "/desktop-api/html-confirmation":
                result = self.server.confirm_html(payload)
            elif path == "/desktop-api/html-cancel":
                result = self.server.cancel_html(payload)
            elif path == '/desktop-api/candidate-preferences/record':
                result = self.server.record_candidate_preference(payload)
            elif path == '/desktop-api/candidate-preferences/reset':
                with self.server.bridge_lock:
                    self.server.candidate_preferences.reset()
                    result = {'ok': True, 'preferences': self.server.candidate_preferences.load()}
            elif path == "/desktop-api/sync-tsv":
                result = self.server.sync_tsv()
            elif path == "/desktop-api/open-classic":
                self.server.open_classic_tools()
                result = {"ok": True}
            else:
                self.send_error(404)
                return
            self._send_json(result)
            if result.get('restarting'):
                self.server.restart_event.set()
        except EditorError as exc:
            self._send_json({"ok": False, "error": str(exc), "code": exc.code, "details": exc.details},
                            status=403 if exc.code == 'forbidden' else 409 if exc.code in {'stale', 'conflict'} else 400)
        except Exception as exc:
            self._send_json({"ok": False, "error": str(exc)}, status=500)


class DesktopHttpServer(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, repo_root: Path, classic_script: Path, *, port: int = 0):
        super().__init__(("127.0.0.1", port), DesktopRequestHandler)
        self.repo_root = repo_root.resolve()
        self.classic_script = classic_script.resolve()
        self.classic_process: subprocess.Popen | None = None
        self.bridge_lock = threading.RLock()
        self.html_bridge_process = None
        self.html_bridge_responses = None
        self.html_bridge_errors = None
        self.html_confirmation_id = None
        self.candidate_preferences = FilePreferenceStore(active_ids_from_tsv(self.local_tsv_path()))
        self.preference_receipts = OrderedDict()
        from dictionary_editor import DictionaryEditorController
        from website_editor import WebsiteEditorController
        self.game_editor_lock = threading.Lock()
        self.editor_token = uuid.uuid4().hex
        self.instance = uuid.uuid4().hex
        self.editor_last_seen = None
        self.restarting = False
        self.restart_supported = False
        self.restart_event = threading.Event()
        self.editor = DictionaryEditorController(self)
        self.website_editor = WebsiteEditorController(self)

    def load_candidate_preferences(self) -> dict:
        with self.bridge_lock:
            current = active_ids_from_tsv(self.local_tsv_path())
            self.candidate_preferences.active_ids = current
            return self.candidate_preferences.load()

    def record_candidate_preference(self, payload: dict) -> dict:
        key, identity = payload.get('lookupKey'), payload.get('entryId')
        operation = payload.get('selectionId')
        if operation is not None and (not isinstance(operation, str) or not operation or len(operation) > 128):
            raise ValueError('Invalid selection operation')
        with self.bridge_lock:
            self.load_candidate_preferences()
            if operation in self.preference_receipts:
                previous_key, previous_id, count = self.preference_receipts[operation]
                if (key, identity) != (previous_key, previous_id):
                    raise ValueError('Selection operation reused for a different candidate')
            else:
                count = self.candidate_preferences.record(key, identity)
                if operation is not None:
                    self.preference_receipts[operation] = (key, identity, count)
                    # Receipts are temporary event deduplication, not learned history.
                    if len(self.preference_receipts) > 512:
                        self.preference_receipts.popitem(last=False)
            return {'ok': True, 'count': count, 'preferences': self.candidate_preferences.load()}

    def local_tsv_path(self) -> Path:
        return self.repo_root / "data" / "hokkien_hanri_dict.tsv"

    def local_entries_pending(self) -> bool:
        backup = self.editor.service.state / 'last-save-backup.json'
        publication = self.editor.service.state / 'publication.json'
        return backup.is_file() and (not publication.is_file() or backup.stat().st_mtime_ns > publication.stat().st_mtime_ns)

    def tsv_sync_pending(self) -> bool:
        if not (self.repo_root / ".git").exists():
            return False
        from dictionary_editor_service import DATA_FILES
        paths = ["data/" + name for name in DATA_FILES]
        command = ["git", "-c", f"safe.directory={self.repo_root.as_posix()}", "-C", str(self.repo_root)]
        options = {
            "capture_output": True, "text": True, "encoding": "utf-8",
            "errors": "replace", "check": False, "stdin": subprocess.DEVNULL, "timeout": 3,
            "creationflags": getattr(subprocess, "CREATE_NO_WINDOW", 0) if os.name == "nt" else 0,
            "env": {**os.environ, "GIT_OPTIONAL_LOCKS": "0"},
        }
        try:
            status = subprocess.run([*command, "status", "--porcelain", "--", *paths], **options)
            if status.returncode != 0:
                return False
            if status.stdout.strip():
                return True
            ahead = subprocess.run([*command, "diff", "--quiet", "origin/main..HEAD", "--", *paths], **options)
            return ahead.returncode == 1
        except (OSError, subprocess.SubprocessError):
            return self.local_entries_pending()

    def bridge_interpreter(self) -> Path:
        interpreter = Path(sys.executable)
        if interpreter.name.lower() == "pythonw.exe":
            console_python = interpreter.with_name("python.exe")
            if console_python.is_file():
                return console_python
        return interpreter

    def bridge_environment(self) -> dict:
        env = os.environ.copy()
        env["HOKKIEN_GITHUB_REPO_PATH"] = str(self.repo_root)
        env["HOKKIEN_HANRI_DICT_PATH"] = str(self.local_tsv_path())
        env["HOKKIEN_TONE_MARKER_PATH"] = str(self.repo_root / 'desktop/hokkien_tone_marker_gui.py')
        # subprocess encoding controls only the parent; set the child's pipes too.
        env["PYTHONIOENCODING"] = "utf-8"
        return env

    def run_bridge(self, flag: str, payload: dict | None = None) -> dict:
        creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0) if os.name == "nt" else 0
        with self.bridge_lock:
            result = subprocess.run(
                [str(self.bridge_interpreter()), str(self.classic_script), flag],
                input=json.dumps(payload or {}, ensure_ascii=False),
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                cwd=str(self.classic_script.parent),
                env=self.bridge_environment(),
                timeout=3600,
                creationflags=creationflags,
                check=False,
            )
        lines = [line.strip() for line in result.stdout.splitlines() if line.strip()]
        response = None
        for line in reversed(lines):
            try:
                candidate = json.loads(line)
            except json.JSONDecodeError:
                continue
            if isinstance(candidate, dict):
                response = candidate
                break
        if result.returncode != 0 or not response:
            detail = result.stderr.strip() or result.stdout.strip() or f"Bridge exited with {result.returncode}"
            raise RuntimeError(detail)
        if not response.get("ok"):
            raise RuntimeError(str(response.get("error") or "Desktop bridge failed"))
        return response

    def start_html_bridge(self) -> None:
        with self.bridge_lock:
            if self.html_bridge_process is not None and self.html_bridge_process.poll() is None:
                return
            self.close_html_bridge()
            errors = tempfile.TemporaryFile(mode="w+", encoding="utf-8")
            try:
                process = subprocess.Popen(
                    [str(self.bridge_interpreter()), str(self.classic_script), "--desktop-html-worker"],
                    stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=errors,
                    text=True, encoding="utf-8", errors="replace", bufsize=1,
                    cwd=str(self.classic_script.parent), env=self.bridge_environment(),
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0) if os.name == "nt" else 0,
                )
            except Exception:
                errors.close()
                raise
            responses = queue.Queue()
            self.html_bridge_process = process
            self.html_bridge_responses = responses
            self.html_bridge_errors = errors

            def read_responses():
                try:
                    for line in process.stdout:
                        try:
                            response = json.loads(line)
                        except json.JSONDecodeError:
                            continue
                        if isinstance(response, dict):
                            responses.put(response)
                finally:
                    responses.put(None)

            threading.Thread(target=read_responses, name="TangliengimHtmlBridge", daemon=True).start()

    def close_html_bridge(self) -> None:
        self.html_confirmation_id = None
        process = self.html_bridge_process
        self.html_bridge_process = None
        if process is not None:
            try:
                process.stdin.close()
            except OSError:
                pass
            try:
                process.wait(timeout=2)
            except subprocess.TimeoutExpired:
                process.terminate()
                try:
                    process.wait(timeout=2)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()
            process.stdout.close()
        if self.html_bridge_errors is not None:
            self.html_bridge_errors.close()
            self.html_bridge_errors = None
        self.html_bridge_responses = None

    def server_close(self) -> None:
        try:
            self.close_html_bridge()
        finally:
            super().server_close()

    def run_html_bridge(self, payload: dict, *, confirmation_id: str | None = None) -> dict:
        with self.bridge_lock:
            if self.restarting:
                raise EditorError('Restart in progress. Your input is retained.', code='busy')
            self.start_html_bridge()
            if confirmation_id is not None:
                if confirmation_id != self.html_confirmation_id:
                    raise RuntimeError("This HTML confirmation has expired. Please copy again.")
                self.html_confirmation_id = None
            elif self.html_confirmation_id is not None:
                raise RuntimeError("Finish the open HTML confirmation before copying again.")
            try:
                self.html_bridge_process.stdin.write(json.dumps(payload, ensure_ascii=False) + "\n")
                self.html_bridge_process.stdin.flush()
                response = self.html_bridge_responses.get(timeout=HTML_RESPONSE_TIMEOUT_SECONDS)
            except (OSError, queue.Empty) as exc:
                self.close_html_bridge()
                raise RuntimeError("HTML converter stopped or timed out") from exc
            if response is None:
                self.html_bridge_errors.seek(0)
                detail = self.html_bridge_errors.read().strip()
                self.close_html_bridge()
                raise RuntimeError(detail or "HTML converter exited without a response")
            if not response.get("ok"):
                raise RuntimeError(str(response.get("error") or "HTML conversion failed"))
            if response.get("confirmation"):
                self.html_confirmation_id = uuid.uuid4().hex
                response['confirmation']['id'] = self.html_confirmation_id
            return response

    def copy_html(self, payload: dict) -> dict:
        text = str(payload.get("text") or "")
        style = str(payload.get("style") or "plain")
        if not text.strip():
            raise ValueError("No text to copy")
        if style != "plain":
            raise ValueError("This HTML mode is archived. Use Plain inline.")
        response = self.run_html_bridge(payload)
        response["tsvPending"] = self.tsv_sync_pending()
        if not response.get('confirmation'):
            response['refreshJob'] = self.editor.refresh_if_changed()
        return response

    def confirm_html(self, payload: dict) -> dict:
        identity = payload.get('id')
        if not isinstance(identity, str) or not identity:
            raise ValueError('Missing HTML confirmation ID')
        response = self.run_html_bridge({'value': payload.get('value')}, confirmation_id=identity)
        response['tsvPending'] = self.tsv_sync_pending()
        if not response.get('confirmation'):
            response['refreshJob'] = self.editor.refresh_if_changed()
        return response

    def cancel_html(self, payload: dict) -> dict:
        with self.bridge_lock:
            if self.html_confirmation_id and payload.get('id') == self.html_confirmation_id:
                self.close_html_bridge()
        return {'ok': True}

    def sync_tsv(self) -> dict:
        return self.editor.dispatch('publish', {})

    def restart_desktop(self) -> dict:
        with self.editor.lock:
            if not self.restart_supported:
                raise EditorError('Restart is available when launched as a desktop app.')
            if self.editor.active_job:
                raise EditorError('Wait for the dictionary save or publication to finish before restarting.', code='busy')
            if not self.bridge_lock.acquire(blocking=False):
                raise EditorError('Finish copying HTML before restarting.', code='busy')
            try:
                if self.html_confirmation_id:
                    raise EditorError('Finish the HTML confirmation before restarting.', code='busy')
                self.restarting = True
            finally:
                self.bridge_lock.release()
        return {'ok': True, 'restarting': True}

    def open_dictionary_editor(self, job=None) -> dict:
        if job is not None:
            with self.editor.lock:
                if not isinstance(job, str) or job not in self.editor.jobs:
                    raise EditorError('The dictionary operation is no longer available.')
        edge = find_edge()
        if edge is None:
            raise EditorError('Microsoft Edge could not be found to open the editor tab.')
        url = f'http://127.0.0.1:{self.server_port}/editor/'
        if job is not None:
            url += '?' + urlencode({'job': job})
        subprocess.Popen(_edge_app_command(edge, url, editor=True), close_fds=True, stdin=subprocess.DEVNULL,
                         creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        return {'ok': True}

    def open_classic_tools(self) -> None:
        if self.classic_process is not None and self.classic_process.poll() is None:
            return
        interpreter = Path(sys.executable)
        pythonw = interpreter.with_name("pythonw.exe")
        if os.name == "nt" and pythonw.is_file():
            interpreter = pythonw
        env = os.environ.copy()
        env["HOKKIEN_IME_PYTHONW_LAUNCHED"] = "1"
        env["HOKKIEN_GITHUB_REPO_PATH"] = str(self.repo_root)
        env["HOKKIEN_HANRI_DICT_PATH"] = str(self.local_tsv_path())
        self.classic_process = subprocess.Popen(
            [str(interpreter), str(self.classic_script), "--classic-ui"],
            stdin=subprocess.DEVNULL,
            cwd=str(self.classic_script.parent),
            env=env,
            close_fds=True,
        )


def _fallback_browser_host(url: str, *, editor: bool = False) -> None:
    import tkinter as tk

    webbrowser.open_new(url)
    root = tk.Tk()
    root.title("Tangliengim Dictionary Editor" if editor else "Hokkien Tangliengim IME Pad")
    root.geometry("340x92")
    root.resizable(False, False)
    tk.Label(root, text="The dictionary editor is open in your browser." if editor else "The IME is open in your browser.", padx=18, pady=12).pack()
    tk.Button(root, text="Close editor" if editor else "Close IME", command=root.destroy).pack()
    root.mainloop()


def run_desktop_server(repo_root: Path, classic_script: Path, port: int, *, editor: bool = False) -> int:
    """Replacement backend; the original launcher continues to own the app window."""
    server = DesktopHttpServer(repo_root, classic_script, port=port)
    server.restart_supported = True
    if not editor:
        server.start_html_bridge()

    def stop_on_request():
        server.restart_event.wait()
        server.shutdown()

    def stop_on_launcher_exit():
        if os.name == 'nt':
            import ctypes
            import msvcrt
            # A blocking stdin reader can hold Windows stdio locks while HTTP
            # threads launch Git/Python. Only read after the control pipe has data.
            handle = ctypes.c_void_p(msvcrt.get_osfhandle(sys.stdin.fileno()))
            available = ctypes.c_ulong()
            peek = ctypes.windll.kernel32.PeekNamedPipe
            while not server.restart_event.wait(.25):
                if not peek(handle, None, 0, None, ctypes.byref(available), None):
                    break
                if available.value and sys.stdin.readline().strip() == 'stop':
                    break
        else:
            for line in sys.stdin:
                if line.strip() == 'stop':
                    break
        server.restart_event.set()

    threading.Thread(target=stop_on_request, daemon=True).start()
    threading.Thread(target=stop_on_launcher_exit, daemon=True).start()
    try:
        server.serve_forever()
    finally:
        server.server_close()
    return 75 if server.restarting else 0


def _wait_for_editor_windows(url: str) -> None:
    """Edge may delegate to an existing process; page leases own the server lifetime."""
    endpoint = urlsplit(url)._replace(path='/desktop-api/session', query='').geturl()
    deadline = time.monotonic() + 30
    instance = None
    connected = False
    while time.monotonic() < deadline:
        try:
            with urlopen(endpoint, timeout=2) as response:
                status = json.load(response)
            now = time.monotonic()
            if status['instance'] != instance:
                instance = status['instance']
                deadline = now + (180 if connected else 30)
            age = status.get('editorHeartbeatAge')
            if age is not None and age < 180:
                connected = True
                deadline = now + 180 - age
        except (OSError, ValueError, KeyError):
            pass
        time.sleep(1)
    if not connected:
        raise RuntimeError('The editor window did not connect. Close any stalled editor windows and try again.')


def run_desktop_shell(
    repo_root: Path,
    classic_script: Path,
    *,
    editor: bool = False,
    start_path: str | None = None,
) -> None:
    repo_root = repo_root.resolve()
    required = [
        repo_root / "desktop/dictionary_editor_ui/index.html",
        repo_root / "desktop/editor_hub_ui/index.html",
    ] if editor else [
        repo_root / "apps" / "ime" / "index.html",
        repo_root / "shared" / "web-ime-core.js",
        repo_root / "public" / "data" / "hokkien-hanri-dict.json",
        repo_root / "public" / "data" / "hokkien-hanri-dict-runtime.json",
    ]
    missing = [str(path) for path in required if not path.is_file()]
    if missing:
        raise FileNotFoundError("Missing shared web files: " + ", ".join(missing))

    server = DesktopHttpServer(repo_root, classic_script)
    server.restart_supported = True
    if not editor:
        server.start_html_bridge()
    thread = threading.Thread(target=server.serve_forever, name="TangliengimDesktopServer", daemon=True)
    thread.start()
    route = start_path or ("/editor/" if editor else "/ime/?desktop=1")
    if not route.startswith("/"):
        raise ValueError("Desktop start path must begin with '/'")
    url = f"http://127.0.0.1:{server.server_port}{route}"
    stopping = threading.Event()
    replacement = None
    original_closed = False
    server.editor.service.state.mkdir(parents=True, exist_ok=True)
    log = (server.editor.service.state / 'desktop-restart.log').open('ab')

    def supervise_restarts():
        nonlocal replacement, original_closed
        while not stopping.wait(.2):
            if replacement is None:
                if not server.restart_event.is_set():
                    continue
                server.shutdown()
                server.server_close()
                thread.join(timeout=2)
                original_closed = True
            elif replacement.poll() is None:
                continue
            elif replacement.returncode != 75:
                return
            else:
                replacement.stdin.close()
            if stopping.is_set():
                return
            command = [str(server.bridge_interpreter()), str(repo_root / 'desktop/tangliengim_web_shell.py'),
                       '--desktop-server', '--repo', str(repo_root), '--classic-script', str(classic_script),
                       '--port', str(server.server_port)]
            if editor:
                command.append('--editor')
            replacement = subprocess.Popen(command, cwd=str(repo_root), stdin=subprocess.PIPE,
                                           stdout=log, stderr=subprocess.STDOUT,
                                           env={**os.environ, 'PYTHONIOENCODING': 'utf-8'}, close_fds=True,
                                           creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))

    supervisor = threading.Thread(target=supervise_restarts, name='TangliengimRestartSupervisor', daemon=True)
    supervisor.start()
    try:
        edge = find_edge()
        if edge is None:
            if editor:
                raise RuntimeError('Microsoft Edge could not be found to open the editor tab.')
            _fallback_browser_host(url, editor=editor)
            return
        started = time.monotonic()
        process = subprocess.Popen(
            _edge_app_command(edge, url, editor=editor),
            close_fds=True,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        if editor:
            _wait_for_editor_windows(url)
        else:
            process.wait()
        if not editor and time.monotonic() - started < 2:
            _fallback_browser_host(url, editor=editor)
    except (OSError, RuntimeError) as error:
        if not editor:
            raise
        import tkinter as tk
        from tkinter import messagebox
        root = tk.Tk()
        root.withdraw()
        try:
            messagebox.showerror('Tangliengim Editors', str(error), parent=root)
        finally:
            root.destroy()
    finally:
        stopping.set()
        supervisor.join()
        if replacement is not None:
            try:
                if replacement.poll() is None:
                    replacement.stdin.write(b'stop\n')
                    replacement.stdin.flush()
                    replacement.wait(timeout=8)
            except (OSError, subprocess.TimeoutExpired):
                replacement.kill()
                replacement.wait()
            finally:
                replacement.stdin.close()
        if not original_closed:
            server.shutdown()
            server.server_close()
            thread.join(timeout=2)
        log.close()


def main() -> None:
    import argparse
    parser = argparse.ArgumentParser(description='Tangliengim local desktop server')
    parser.add_argument('--desktop-server', action='store_true')
    parser.add_argument('--repo', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--classic-script', type=Path, default=Path(__file__).resolve().with_name('Hokkien Tangliengim IME Pad.py'))
    parser.add_argument('--port', type=int, default=0)
    parser.add_argument('--editor', action='store_true')
    args = parser.parse_args()
    if args.desktop_server:
        raise SystemExit(run_desktop_server(args.repo, args.classic_script, args.port, editor=args.editor))
    repo_root = Path(__file__).resolve().parents[1]
    classic_script = Path(__file__).resolve().with_name("Hokkien Tangliengim IME Pad.py")
    run_desktop_shell(repo_root, classic_script)


if __name__ == "__main__":
    main()
