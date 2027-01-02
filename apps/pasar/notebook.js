// The player's notebook: a real book that fills the screen, with the words they have met, the facts they have come across
// and lined pages to write on. Facts and notes stay in this browser, apart from the save files, so that a new game or an
// older file never loses them. game.js passes in its tools as `t`.
const PASAR_NOTEBOOK = (() => {
  "use strict";
  const STORE = "tli-game-notebook";
  const ink = (body, more = "") => `<svg viewBox="0 0 160 100" aria-hidden="true"><g fill="none" stroke="#3b3350" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" ${more}>${body}</g></svg>`;

  // Each fact is written in once the player comes across it: `when` looks at the game, `who` is someone they have talked to.
  // `say` lists what can be heard, as [label, a word of story.json or a line of dialogue.txt]. Haru checks every fact.
  const FACTS = {
    eaten: { title: "Have you eaten?", where: "Ā-mà's flat", when: state => state.met.includes("食飽’쀄"), say: [["", "食飽’쀄"]],
      text: ["This asks whether you've eaten, but it's also a way of saying hello.", "So ā-mà isn't only thinking about lunch."],
      art: ink('<path d="M38 50h84c0 26-18 38-42 38S38 76 38 50z" fill="#f2b8a0"/><path d="M44 50q12-20 24-8 12-16 24 0 14-10 24 8" fill="#fff"/><path d="M96 38L132 8M104 42L142 16M62 28q-6-8 0-16M80 26q-6-8 0-16"/>') },
    auntie: { title: "An English word in disguise", where: "Hawker Centre", when: state => state.met.includes("安娣"), say: [["Singapore", "安娣"]],
      text: ["Say it aloud: it's the English word “auntie”.", "In Singapore you can use it for a woman about your mother's age, even one you've only just met."],
      art: ink('<circle cx="80" cy="36" r="17" fill="#f6d3b5"/><path d="M62 34q-2-24 18-24t18 24q-6-12-18-12T62 34z" fill="#5a4a63"/><path d="M50 92q0-34 30-34t30 34z" fill="#e8b84a"/><path d="M68 62v30M92 62v30M74 42q6 6 12 0"/>') },
    coffee: { title: "Two ways to order coffee", where: "Hawker Centre", when: state => Boolean(state.drink), say: [["Singapore", "咖啡"], ["Taiwan", "factTw.coffee"]],
      text: ["The Hanri are the same, but the first vowel isn't.", "The Singapore one is the “kopi” you see on menus there."],
      art: ink('<path d="M44 38h62v24q0 24-31 24T44 62z" fill="#fff"/><path d="M106 44q20 0 20 13t-22 13M34 92h84" /><path d="M50 46h50" stroke="#7a4a2e" stroke-width="7"/><path d="M62 28q-6-8 0-18M80 28q-6-8 0-18"/>') },
    carrot: { title: "The carrot cake with no carrot", where: "Hawker Centre", when: state => Boolean(state.food), say: [["", "菜頭粿"]],
      text: ["It's made with white radish and rice flour. A carrot can be called a “red radish” in Chinese, which is probably how the English name got muddled.", "In Singapore it's fried with egg, black or white. In Taiwan you usually get slices of radish cake."],
      art: ink('<path d="M44 78Q28 60 52 42 84 20 104 30 112 52 88 70 62 88 44 78z" fill="#fff"/><path d="M44 78L26 92M58 50l10 8M78 38l10 10M62 72l8 6"/><path d="M104 30q4-20 20-22M104 30q18-12 32-4M104 30q18 4 26 18" stroke="#3f8a4d" stroke-width="4"/>') },
    pasar: { title: "A word that travelled", where: "Wet Market", when: state => state.scene === "wet", say: [["Singapore", "巴剎"], ["Taiwan", "菜市仔"]],
      text: ["It began as the Persian word “bazaar”. Malay made it “pasar”, and Hokkien in Singapore borrowed that.", "Taiwan has its own word, which starts with chai, vegetables."],
      art: ink('<path d="M30 40l10-22h80l10 22z" fill="#e58a78"/><path d="M56 18l-6 22M80 18v22M104 18l6 22M38 40v50M122 40v50M34 66h92v24H34z" /><circle cx="54" cy="60" r="7" fill="#f0a02c"/><circle cx="70" cy="60" r="7" fill="#f0a02c"/><circle cx="94" cy="60" r="7" fill="#7fb069"/><circle cx="109" cy="60" r="7" fill="#7fb069"/>') },
    driver: { title: "In charge of the machine", where: "Any bus", who: who => who.startsWith("bus"), say: [["", "fact.driver"]],
      text: ["Take the word for driver apart, and you get “be in charge of” and “machine”.", "You'll meet kî again in puē-kî, a plane, and kī-tiṵ́, an airport."],
      art: ink('<rect x="22" y="22" width="116" height="56" rx="9" fill="#9cc7d8"/><path d="M34 32h22v20H34zM64 32h22v20H64zM94 32h32v20H94z" fill="#fff"/><path d="M22 62h116"/><circle cx="50" cy="80" r="11" fill="#fff"/><circle cx="110" cy="80" r="11" fill="#fff"/>') },
    tones: { title: "Same word, two tunes", where: "High-speed rail ticket counter", who: who => who === "hsr", say: [["Singapore", "me.three"], ["Taipei", "factTw.three"]],
      text: ["Listen to the middle syllable, tiàm. In Singapore it rises. In Taipei it stays high.", "The clerk's tone and yours are both right."],
      art: ink('<circle cx="80" cy="50" r="36" fill="#fff"/><path d="M80 50V26M80 50h22M80 18v4M80 78v4M48 50h4M108 50h4"/><path d="M20 34q8-10 0-20M10 40q14-20 0-34M140 34q-8-10 0-20M150 40q-14-20 0-34" stroke="#b8372b"/>') },
    station: { title: "The head of the train", where: "Taipei Station", when: state => state.scene === "taipeiStation", say: [["", "車頭"], ["vehicle", "車"], ["head", "頭"]],
      text: ["Take the word for station apart, and you get “vehicle” and “head”."],
      art: ink('<path d="M18 78h124M28 78V46q0-24 26-24h50q30 0 34 56" fill="#f3e3c0"/><path d="M104 32q16 2 22 24h-22zM42 34h20v18H42zM72 34h20v18H72z" fill="#9cc7d8"/><path d="M18 88h124M34 88v6M66 88v6M98 88v6M130 88v6"/>') },
    where: { title: "Where is “where”?", where: "Ask the way in Singapore and in Taiwan", when: state => state.met.includes("底落") && state.met.includes("底位"), say: [["Singapore", "底落"], ["Taiwan", "底位"]],
      text: ["Both mean “where”. In this game people in Singapore say the first, and people in Taiwan the second.", "They share tôh, so you can catch the question either way."],
      art: ink('<path d="M80 92Q48 58 48 38a32 32 0 0 1 64 0q0 20-32 54z" fill="#e58a78"/><path d="M70 32q0-10 10-10t10 9q0 7-10 11v6M80 57v1" stroke="#fff" stroke-width="5"/>') },
    lucky: { title: "Vegetables that sound clever", where: "Shuanglian Morning Market, Taipei", when: state => Boolean(state.lucky?.done), say: [["spring onion", "蔥"], ["clever", "聰明"], ["radish", "菜頭"], ["luck", "彩頭"]],
      text: ["People bring these to the temple before an exam, because the names sound like good wishes.", "Spring onion sounds like “clever”, and white radish like “good luck”."],
      art: ink('<path d="M44 24q12-8 24 0 2 34-12 62-14-28-12-62z" fill="#fff"/><path d="M48 20q-8-8-6-14M56 18V4M64 20q8-8 6-14" stroke="#3f8a4d" stroke-width="4"/><path d="M96 92L90 26M104 92V16M112 92L118 26" stroke="#4d9a3f" stroke-width="6"/><path d="M96 92l-3-26M104 92V64M112 92l3-26" stroke="#fff" stroke-width="5"/><path d="M92 74h24" stroke="#d9452f" stroke-width="4"/>') },
    stage: { title: "The gods have the best seats", where: "Hai'an Road, Tainan", when: state => state.opera === "done", say: [["opera", "歌仔戲"], ["god", "神"]],
      text: ["Operas in the street like this one are put on to thank the gods, at festivals and on their birthdays.", "Before the play itself, the troupe performs a short piece to pay its respects to them."],
      art: ink('<path d="M22 30l12-20h92l12 20z" fill="#e58a2c"/><path d="M30 30h100v44H30z" fill="#b8455a"/><path d="M30 30h22q-4 26-22 42zM130 30h-22q4 26 22 42z" fill="#e58a78"/><path d="M22 74h116v16H22z" fill="#6f8fc4"/><circle cx="80" cy="46" r="8" fill="#fff"/><path d="M68 74q0-20 12-20t12 20z" fill="#f2c95a"/>') },
    doors: { title: "In like a dragon", where: "Temple, Tainan", who: who => who === "uncle", say: [["right", "正手"], ["left", "倒手"]],
      text: ["Facing a temple, go in by the door on the right, the dragon side. Come out by the one on the left, the tiger side.", "The middle door is for the gods."],
      art: ink('<path d="M14 34q20-2 26-16h80q6 14 26 16-14 10-30 6H44q-16 4-30-6z" fill="#e58a2c"/><path d="M28 42v50M132 42v50M36 92V54h22v38M69 92V48h22v44M102 92V54h22v38M20 92h120"/><path d="M106 84l7-12 7 12M54 72l-7 12-7-12" stroke="#b8372b" stroke-width="3.4"/>') },
  };

  let store = { name: "", facts: {}, notes: [] }, kept = true;
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    if (saved && saved.facts && Array.isArray(saved.notes)) store = { name: String(saved.name || ""), facts: saved.facts, notes: saved.notes.filter(note => note && typeof note.text === "string") };
  } catch { /* an empty notebook */ }
  function keep() { try { localStorage.setItem(STORE, JSON.stringify(store)); kept = true; } catch { kept = false; } }

  // The facts just come across, which are written in as this is called.
  function discover(state, who = "") {
    const found = Object.keys(FACTS).filter(key => !store.facts[key] && (FACTS[key].when?.(state) || (who && FACTS[key].who?.(who))));
    for (const key of found) store.facts[key] = Date.now();
    if (found.length) keep();
    return found;
  }

  function create({ el, hokkien, listen, data, state, place }) {
    const dialog = document.getElementById("notebook"), still = matchMedia("(prefers-reduced-motion: reduce)");
    const TABS = { words: "Words", facts: "Facts", notes: "My notes" };
    let pages = [], at = 0, wide = true, rows = 6, book, controls, turning = null;
    const button = (label, onclick, more = {}) => el("button", { type: "button", onclick, ...more }, label);
    const entryOf = id => data().words[id] || data().lines[id];
    const heading = (text, note) => el("header", {}, el("h2", {}, text), note ? el("small", {}, note) : null);

    // ---- What is on the pages: each is { tab, draw }, and draw fills a sheet of paper
    function contents() {
      const count = Object.keys(store.facts).length, notes = store.notes.length;
      const list = el("ul", { class: "nb-contents" }, ...[["words", `${state().met.length} met`], ["facts", `${count} of ${Object.keys(FACTS).length} found`], ["notes", notes ? `${notes} page${notes === 1 ? "" : "s"}` : "Nothing yet"]].map(([tab, about]) => {
        const entry = button("", () => openAt(tab), { class: "nb-entry" });
        entry.append(el("span", {}, TABS[tab]), el("i", {}), el("span", {}, about));
        return el("li", {}, entry);
      }));
      return [el("div", { class: "nb-title" }, el("small", {}, "Singapore · Taipei · Tainan"), el("h2", {}, "My Hokkien notebook"), wide ? null : owner()), list,
        el("p", { class: "nb-small" }, "What you write stays on this device. Clearing the browser's data empties the notebook.")];
    }
    // The player's name, on the label inside the cover, or on the first page of a narrow book.
    const owner = () => el("label", { class: "nb-owner" }, "This notebook belongs to", el("input", { type: "text", value: store.name, maxLength: 24, placeholder: "your name", autocomplete: "off", spellcheck: false, oninput: event => { store.name = event.target.value; keep(); } }));
    function wordPages() {
      const met = state().met.filter(key => data().words[key]), out = [];
      for (let i = 0; i < Math.max(1, met.length); i += rows) {
        const some = met.slice(i, i + rows);
        out.push({ tab: "words", draw: () => [heading("Words"), some.length ? el("ul", { class: "nb-words" }, ...some.map(key => {
          const word = data().words[key];
          return el("li", {}, listen(word), hokkien(word), el("span", { class: "nb-meaning" }, word.en), button("✎", () => write(`${key}: `), { class: "nb-pen", "aria-label": `Write a note about ${key}`, title: "Write a note" }));
        })) : el("p", { class: "nb-empty" }, "The words you hear, say and read are written in here.")] });
      }
      return out;
    }
    function factPage(key) {
      const { title, where, text, say, art } = FACTS[key];
      if (!store.facts[key]) return [el("div", { class: "nb-locked" }, el("b", {}, "?"), el("p", {}, "Not found yet"), el("small", {}, where))];
      const drawing = el("div", { class: "nb-art" }); drawing.innerHTML = art;
      return [heading(title), drawing, el("ul", { class: "nb-say" }, ...say.map(([label, id]) => el("li", {}, listen(entryOf(id)), hokkien(entryOf(id)), label ? el("small", {}, label) : null))),
        ...text.map(words => el("p", {}, words)), button("✎ Write about this", () => write(`${title}\n`), { class: "nb-link" })];
    }
    const day = time => new Date(time).toLocaleDateString([], { dateStyle: "medium" });
    function notePage(note, start = "") {
      const head = () => heading(note ? day(note.at) : "A new page", note ? note.place : "");
      const top = el("div", {}, head()), foot = el("footer", {});
      const area = el("textarea", { class: "nb-lines", value: note?.text ?? start, maxLength: 3000, placeholder: "Write your ideas here…", "aria-label": "Your note", spellcheck: false });
      const status = el("small", { role: "status" });
      function drawFoot() {
        const copy = store.notes.length ? button("Copy all notes", async () => {
          const all = store.notes.map(each => `${day(each.at)} · ${each.place}\n${each.text}`).join("\n\n");
          try { await navigator.clipboard.writeText(all); status.textContent = "Copied"; } catch { status.textContent = "This browser didn't allow copying."; }
        }, { class: "nb-link" }) : null;
        foot.replaceChildren(...[note ? button("Tear out this page", () => {
          const keepIt = button("Keep it", drawFoot, { class: "nb-link" });
          foot.replaceChildren(el("span", {}, "Tear it out for good?"), keepIt, button("Tear it out", () => { store.notes = store.notes.filter(each => each !== note); keep(); tear(); }, { class: "nb-link nb-danger" }));
          keepIt.focus();
        }, { class: "nb-link" }) : null, copy, status].filter(Boolean));
      }
      const changed = () => {
        if (!note && area.value.trim()) { note = { at: Date.now(), place: place(), text: "" }; store.notes.push(note); top.replaceChildren(head()); drawFoot(); }
        if (note) { note.text = area.value; keep(); }
        if (!kept) status.textContent = "This browser didn't allow the note to be kept.";
        drawControls();
      };
      area.addEventListener("input", changed);
      drawFoot();
      return [top, area, foot];
    }
    let draft = ""; // what a new page starts with
    function build() {
      store.notes = store.notes.filter(note => note.text.trim()); // a page rubbed clean is a blank page
      pages = [{ tab: "", draw: contents }, ...wordPages(), ...Object.keys(FACTS).map(key => ({ tab: "facts", key, draw: () => factPage(key) })),
        ...store.notes.map(note => ({ tab: "notes", draw: () => notePage(note) })), { tab: "notes", blank: true, draw: () => { const start = draft; draft = ""; return notePage(null, start); } }];
    }

    // ---- The paper
    // Side by side, an even page is on the left. The contents are page 1, on the right, facing the inside of the cover.
    const sheet = (index, side) => {
      const page = pages[index], paper = el("section", { class: `nb-page ${side} ${page ? page.tab || "contents" : "inside"}` });
      if (page) { paper.append(el("div", { class: "nb-body" }, ...page.draw()), el("span", { class: "nb-number" }, String(index + 1))); paper.setAttribute("aria-label", `Page ${index + 1}`); }
      else if (index < 0) paper.append(el("div", { class: "nb-plate" }, owner()));
      return paper;
    };
    const spread = index => wide ? index % 2 ? index : index - 1 : index; // the page on the left, or the only one
    const last = () => spread(pages.length - 1);
    const step = () => wide ? 2 : 1;
    function lay(left) {
      at = left;
      book.querySelectorAll(".nb-page, .nb-leaf").forEach(node => node.remove());
      if (wide) book.append(sheet(left, "left"), sheet(left + 1, "right")); else book.append(sheet(left, "right"));
      drawControls();
    }
    function drawControls() {
      if (!controls) return;
      const tab = pages[wide ? at + 1 : at]?.tab || pages[at]?.tab;
      controls.back.disabled = at <= spread(0);
      // A blank last page that now has writing on it can be turned, for the next one.
      controls.on.disabled = at >= last() && !(pages.at(-1)?.blank && store.notes.length > pages.filter(page => page.tab === "notes" && !page.blank).length);
      for (const [key, node] of Object.entries(controls.tabs)) node.setAttribute("aria-pressed", String(key === tab));
    }
    // Turn a leaf over: its front is a right-hand page and its back the next left-hand one.
    async function turn(to, cover = false) {
      turning?.finish();
      const from = at, on = cover || to > from;
      if (!cover && to === from) return lay(to);
      if (still.matches) return lay(to);
      const front = cover ? el("section", { class: "nb-page right nb-front" }, el("b", {}, "Hokkien"), el("span", {}, "Notebook")) : sheet((on ? from : to) + (wide ? 1 : 0), "right");
      const rear = wide ? sheet(on ? to : from, "left") : el("section", { class: "nb-page left inside" });
      const under = wide ? [cover ? null : sheet(on ? from : to, "left"), sheet((on ? to : from) + 1, "right")] : [sheet(on ? to : from, "right")];
      book.querySelectorAll(".nb-page, .nb-leaf").forEach(node => node.remove());
      const leaf = el("div", { class: "nb-leaf" }, front, rear);
      leaf.inert = true;
      book.append(...under.filter(Boolean), leaf);
      if (cover) book.classList.add("closed");
      const flat = "rotateY(0deg)", over = "rotateY(-180deg)";
      turning = leaf.animate([{ transform: on ? flat : over }, { transform: on ? over : flat }], { duration: cover ? 900 : 560, easing: "cubic-bezier(.4,.1,.3,1)", fill: "forwards" });
      const mine = turning;
      if (cover) requestAnimationFrame(() => book.classList.remove("closed"));
      at = to; drawControls();
      await mine.finished.catch(() => {});
      if (turning === mine) { turning = null; if (dialog.open) lay(to); }
    }
    function move(way) {
      const keepAt = pages[at];
      build();
      const to = Math.max(spread(0), Math.min(last(), at + way * step()));
      if (keepAt || at < 0) turn(to);
    }
    function openAt(tab) { build(); turn(spread(pages.findIndex(page => page.tab === tab))); }
    async function write(start) {
      build(); draft = start;
      const to = last();
      await turn(to);
      if (!dialog.open) return;
      draft = start; lay(to);
      const area = [...book.querySelectorAll("textarea")].at(-1);
      area.focus(); area.setSelectionRange(area.value.length, area.value.length);
    }
    async function tear() {
      const page = [...book.querySelectorAll(".nb-page.notes")].find(node => node.contains(document.activeElement)) || book.querySelector(".nb-page.notes");
      if (page && !still.matches) await page.animate([{ transform: "none", opacity: 1 }, { transform: "translate(30px, -60px) rotate(9deg)", opacity: 0 }], { duration: 320, easing: "ease-in", fill: "forwards" }).finished.catch(() => {});
      build(); lay(Math.min(at, last()));
      controls.back.focus();
    }

    // ---- The size of the book: two pages side by side, or one on a narrow screen
    function fit() {
      const w = innerWidth, h = innerHeight;
      wide = w >= 640 && w > h * .95;
      const height = Math.round(wide ? Math.min(h - (h < 460 ? 58 : 116), 720) : Math.min(h - 150, 760));
      const width = Math.round(wide ? Math.min((w - 176) / 2, height * (height < 420 ? 1.3 : .8)) : Math.min(w - 40, 480));
      book.style.setProperty("--page", `${width}px`); book.style.setProperty("--tall", `${height}px`);
      book.classList.toggle("wide", wide); dialog.classList.toggle("nb-low", height < 420);
      rows = Math.max(2, Math.floor((height - (height < 420 ? 78 : 112)) / (height < 420 ? 50 : 58)));
    }
    let resized = 0;
    function refit() {
      if (!dialog.open || document.activeElement?.matches("textarea, input")) return; // a phone's keyboard changes the height too
      clearTimeout(resized);
      resized = setTimeout(() => { if (!dialog.open) return; const page = pages[Math.max(0, at)]; fit(); build(); const same = pages.findIndex(each => each.tab === page.tab && each.key === page.key); lay(spread(Math.max(0, same))); }, 120);
    }

    function open(key = "") {
      const tabs = Object.fromEntries(Object.entries(TABS).map(([tab, label]) => [tab, button(label, () => openAt(tab), { class: `nb-tab ${tab}` })]));
      controls = { tabs, back: button("‹", () => move(-1), { class: "nb-turn", "aria-label": "Turn back a page", title: "Back" }), on: button("›", () => move(1), { class: "nb-turn", "aria-label": "Turn the page", title: "Next" }) };
      book = el("div", { class: "nb-book" }, el("div", { class: "nb-board" }), el("div", { class: "nb-tabs", role: "group", "aria-label": "Parts of the notebook" }, ...Object.values(tabs)));
      const shut = button("✕", () => dialog.close(), { class: "nb-shut", "aria-label": "Close the notebook", title: "Close" });
      dialog.replaceChildren(shut, controls.back, book, controls.on);
      dialog.showModal();
      fit(); build();
      const index = key ? pages.findIndex(page => page.key === key) : 0;
      at = spread(0);
      turn(spread(Math.max(0, index)), true);
      if (still.matches) lay(spread(Math.max(0, index)));
      controls.on.focus();
    }

    dialog.addEventListener("keydown", event => {
      if (event.target.matches("textarea, input")) return;
      const way = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[event.key];
      if (way) { event.preventDefault(); if (!controls[way > 0 ? "on" : "back"].disabled) move(way); }
    });
    // A swipe turns the page.
    let from = null;
    dialog.addEventListener("pointerdown", event => { from = event.pointerType === "mouse" || event.target.matches("textarea, input") ? null : [event.clientX, event.clientY]; });
    dialog.addEventListener("pointerup", event => {
      if (!from) return;
      const dx = event.clientX - from[0], dy = event.clientY - from[1];
      from = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.6 && !controls[dx < 0 ? "on" : "back"].disabled) move(dx < 0 ? 1 : -1);
    });
    dialog.addEventListener("pointercancel", () => { from = null; });
    dialog.addEventListener("close", () => { turning?.cancel(); turning = null; dialog.replaceChildren(); });
    addEventListener("resize", refit);
    return { open };
  }
  // The name inside the cover, which a new game fills in too.
  function name(value) {
    if (value) { store.name = value; keep(); }
    return store.name;
  }
  return { FACTS, discover, name, create };
})();
