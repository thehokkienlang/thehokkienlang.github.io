// The game's dialogue editor. Opened from Tangliengim Editors, it saves into the game's source
// (tools/pasar_editor.py). On the website it keeps the changes in this browser, to be copied out.
(() => {
  "use strict";
  const DIGEST = "0728b30529c2557a0e1c1befa1f1770a3ce8cff9e9e04145f9025b5819dd86f1";
  const STORE = "tli-game-dialogue-changes";
  const token = document.querySelector('meta[name="tli-editor-token"]').content;
  const local = !token.startsWith("__"); // the local server puts its token there
  const $ = id => document.getElementById(id);
  const FIELDS = ["Hokkien", "Reading", "English", "Note"];
  const LOW = { "ꞈ": "ˆ", "ˎ": "ˋ", "ˏ": "ˊ", "ˍ": "ˉ" };
  const player = TangliengimWebAudio.createPlayer();
  let scenes = [], lines = new Map(), shown = 0, saving = false;
  let changes = {};  // id: { was: {field: value}, now: {field: value} }, only the fields that differ
  const problems = {}, choices = {};

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key === "class") node.className = value;
      else if (key in node) node[key] = value;
      else node.setAttribute(key, value);
    }
    node.append(...children.filter(child => child != null));
    return node;
  }
  const count = (number, noun) => `${number} ${noun}${number === 1 ? "" : "s"}`;

  // ---- Changes, kept in this browser until they are saved or sent
  function keep() {
    try { localStorage.setItem(STORE, JSON.stringify(changes)); } catch { $("status").textContent = "This browser can’t keep your changes. Don’t close the page before saving."; }
  }
  function recall() {
    try { changes = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { changes = {}; }
  }
  // Drop changes the game already has, and point out lines that were changed in the game since.
  function settle() {
    for (const [id, change] of Object.entries(changes)) {
      const line = lines.get(id);
      if (!line) { problems[id] = { message: "This line is no longer in the game." }; continue; }
      for (const name of Object.keys(change.now)) {
        if (change.now[name] === line[name]) { delete change.now[name]; delete change.was[name]; }
        else if (change.was[name] !== line[name]) {
          problems[id] = { message: `The game’s ${name} has changed since you edited it. It is now: ${line[name] || "(empty)"}` };
          change.was[name] = line[name];
        }
      }
      if (!Object.keys(change.now).length) delete changes[id];
    }
    keep();
  }
  function edit(line, name, value) {
    const change = changes[line.id] || (changes[line.id] = { was: {}, now: {} });
    if (value === line[name]) { delete change.now[name]; delete change.was[name]; }
    else { change.now[name] = value; change.was[name] = line[name]; }
    if (!Object.keys(change.now).length) delete changes[line.id];
    delete problems[line.id];
    keep(); showBar();
  }

  // ---- Lines
  // The saved line with its readings above it, as in the game.
  function ruby(line) {
    const row = el("p", { class: "ruby", lang: "nan" });
    const add = (base, mark) => row.append(mark ? el("ruby", {}, base, el("rt", {}, mark)) : base);
    line.g.forEach((group, at) => {
      if (at) row.append(" ");
      for (const word of group.w) {
        add(word.b, LOW[word.r[0]] ? LOW[word.r[0]] + word.r.slice(1) : word.r);
        if (word.t) { const [, base, mark] = /^(.*?)([ˆˋˊˉ]?)$/.exec(word.t); add(base, mark); }
      }
      row.append(group.p);
    });
    return row;
  }
  function field(line, name, label, props = {}) {
    const value = changes[line.id]?.now[name] ?? line[name], id = `${name}-${line.id}`;
    const input = el(name === "Note" ? "textarea" : "input", { id, value, autocomplete: "off", spellcheck: name === "English" || name === "Note", ...(name === "Note" ? { rows: 1 } : { type: "text" }), ...props });
    if (name === "Hokkien" || name === "Reading") input.lang = "nan";
    return [el("label", { htmlFor: id }, label), input];
  }
  function problem(line) {
    const { message, details } = problems[line.id] || {};
    if (!message) return null;
    const box = el("div", { class: "problem", role: "alert" }, el("p", {}, message));
    if (details?.options) box.append(el("div", { class: "options" }, ...details.options.map(option => el("button", { type: "button", onclick: () => { choices[details.word] = option.reading; save(); } }, el("b", { lang: "nan" }, option.reading), ` ${option.english}`))));
    return box;
  }
  function card(line, where) {
    const node = el("article", { class: "line", id: `line-${line.id}` });
    const draw = focus => {
      const changed = changes[line.id]?.now || {}, isWord = line.id.startsWith("word.");
      const stale = el("p", { class: "stale", hidden: !("Hokkien" in changed) }, local ? "The reading and sound are worked out when you save." : "The reading and sound are worked out when this is added to the game.");
      const undo = el("button", { type: "button", hidden: !changes[line.id], onclick: () => { delete changes[line.id]; delete problems[line.id]; keep(); draw(); showBar(); } }, "Undo");
      node.replaceChildren(
        el("div", { class: "top" }, el("strong", {}, line.who), el("span", { class: "id" }, where || line.id),
          line.a.length ? el("button", { type: "button", "aria-label": "Listen", onclick: () => player.play(line.a).catch(() => { problems[line.id] = { message: "The recording could not be played." }; draw(); }) }, "🔊") : el("span", { class: "id" }, "No recording"), undo),
        ruby(line), stale,
        el("div", { class: "fields" }, ...field(line, "Hokkien", "Hokkien"), ...(isWord ? field(line, "Reading", "Reading") : []),
          ...field(line, "English", "English"), ...field(line, "Note", "Note")),
        problem(line) || "");
      node.classList.toggle("changed", Boolean(changes[line.id]));
      node.oninput = event => {
        const name = event.target.id.split("-")[0];
        if (!FIELDS.includes(name)) return;
        edit(line, name, event.target.value);
        node.querySelector(".problem")?.remove();
        node.classList.toggle("changed", Boolean(changes[line.id]));
        undo.hidden = !changes[line.id];
        stale.hidden = !("Hokkien" in (changes[line.id]?.now || {}));
      };
      if (focus) node.querySelector("input").focus();
    };
    draw();
    return node;
  }

  // ---- Scenes and search
  const plain = text => text.normalize("NFC").toLowerCase();
  function showLines() {
    const words = plain($("search").value.trim());
    if (words) {
      const found = scenes.flatMap(scene => scene.lines.filter(line => FIELDS.some(name => plain(line[name]).includes(words) || plain(changes[line.id]?.now[name] || "").includes(words)) || line.id.toLowerCase().includes(words)).map(line => card(line, scene.title)));
      $("lines").replaceChildren(el("h2", {}, `${count(found.length, "line")} with “${$("search").value.trim()}”`), ...found);
    } else {
      const scene = scenes[shown];
      $("lines").replaceChildren(el("h2", {}, scene.title), ...(scene.draft || scene.words ? [el("p", { class: "draft" }, scene.words ? "Not in the dictionary yet." : "Draft: not in the game yet.")] : []), ...(scene.about ? [el("p", { class: "about" }, scene.about)] : []), ...scene.lines.map(line => card(line)));
    }
    showScenes();
  }
  function showScenes() {
    const searching = Boolean($("search").value.trim());
    const label = scene => { const edited = scene.lines.filter(line => changes[line.id]).length; return `${scene.title}${edited ? ` (${edited} changed)` : ""}`; };
    const parts = [["To check", true], ["In the game", false]].map(([title, check]) => [title, scenes.map((scene, at) => [scene, at]).filter(([scene]) => (scene.draft || scene.words) === check)]).filter(([, list]) => list.length);
    $("scenes").replaceChildren(...parts.flatMap(([title, list]) => [el("h3", {}, title), ...list.map(([scene, at]) => el("button", { type: "button", "aria-current": String(!searching && at === shown), onclick: () => go(at) }, label(scene)))]));
    $("pick").replaceChildren(...parts.map(([title, list]) => el("optgroup", { label: title }, ...list.map(([scene, at]) => el("option", { value: String(at), selected: at === shown }, label(scene))))));
  }
  function go(at) { shown = at; $("search").value = ""; showLines(); scrollTo(0, 0); }

  // ---- Saving, or copying the changes out
  function showBar(message) {
    const ids = Object.keys(changes), stuck = ids.filter(id => problems[id]).length;
    $("status").textContent = message || (saving ? "Saving…" : ids.length ? `${count(ids.length, "changed line")}${stuck ? `, ${stuck} with a problem` : ""}. ${local ? "Not saved yet." : "Only in this browser until you copy them and send them over."}`
      : local ? "Changes are saved into the game on this computer. They reach the website when it is next published." : "Changes stay in this browser until you copy them and send them over.");
    $("send").textContent = local ? "Save to the game" : "Copy changes";
    $("send").disabled = $("discard").disabled = saving || !ids.length;
    showScenes();
  }
  const written = () => Object.entries(changes).map(([id, { was, now }]) => [`[${id}]  ${lines.get(id)?.who || ""}`, ...Object.keys(now).flatMap(name => [`${name}: ${now[name]}`, `  was: ${was[name]}`])].join("\n")).join("\n\n");
  async function copy() {
    const text = `Game dialogue changes\n\n${written()}\n`;
    try { await navigator.clipboard.writeText(text); showBar(`Copied ${count(Object.keys(changes).length, "changed line")}. Paste them into a message.`); }
    catch {
      const box = el("textarea", { value: text, readOnly: true, rows: 12, "aria-label": "Your changes" });
      $("lines").prepend(box); box.select(); scrollTo(0, 0);
      showBar("Copy the selected text below.");
    }
  }
  async function save() {
    if (saving) return;
    const sent = structuredClone(changes);
    saving = true; showBar(); $("editor").inert = true;
    let message;
    try {
      const response = await fetch("/desktop-api/game-editor/save", { method: "POST", headers: { "Content-Type": "application/json", "X-Tangliengim-Editor": token },
        body: JSON.stringify({ changes: Object.entries(sent).map(([id, change]) => ({ id, ...change })), choices }) });
      const result = await response.json();
      if (!result.ok) throw new Error(result.error);
      result.saved.forEach(id => { delete changes[id]; delete problems[id]; });
      Object.assign(problems, result.problems);
      read(result.sections); keep();
      const left = Object.keys(changes);
      message = `${count(result.saved.length, "line")} saved.${left.length ? ` ${left.length} not saved: see the message on ${left.length === 1 ? "the line" : "each line"}.` : ""}`;
      if (left.length && !left.some(id => document.getElementById(`line-${id}`))) { $("search").value = ""; shown = scenes.findIndex(scene => scene.lines.some(line => line.id === left[0])); if (shown < 0) shown = 0; }
    } catch (error) {
      console.error(error);
      message = `Nothing was saved. ${error instanceof TypeError ? "The editor program isn’t answering. Is Tangliengim Editors still open?" : error.message}`;
    }
    saving = false; $("editor").inert = false;
    const at = scrollY; showLines(); scrollTo(0, at); showBar(message);
    document.querySelector(".problem")?.scrollIntoView({ block: "center" });
  }

  function read(data) {
    scenes = data;
    lines = new Map(scenes.flatMap(scene => scene.lines.map(line => [line.id, line])));
  }
  async function open() {
    const response = await fetch("dialogue.json", { cache: "no-cache" });
    if (!response.ok) throw new Error(`dialogue.json: HTTP ${response.status}`);
    read(await response.json());
    recall(); settle();
    shown = Math.max(0, scenes.findIndex(scene => scene.words || scene.draft));
    $("search").oninput = showLines;
    $("pick").onchange = event => go(Number(event.target.value));
    $("send").onclick = local ? save : copy;
    $("discard").onclick = () => { if (!confirm(`Discard ${count(Object.keys(changes).length, "changed line")}?`)) return; changes = {}; for (const id in problems) delete problems[id]; keep(); showLines(); showBar(); };
    showLines(); showBar();
    $("lockScreen").hidden = true;
    document.body.classList.remove("access-locked");
    $("editor").hidden = false;
  }
  if (local) document.querySelectorAll("[data-game]").forEach(link => { link.href = "/preview-site/game/"; });
  TliAccessGate.start({ open, failureMessage: "The editor could not be opened. Please try again.", digest: DIGEST, keys: ["tangliengim.game-editor.access.v1"] });
})();
