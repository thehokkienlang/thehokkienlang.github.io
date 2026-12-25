const DATA_URL = "/public/data/hokkien-hanri-dict.json";
// Audio and Lomari maps; only the IME and translator need them.
const RUNTIME_URL = "/public/data/hokkien-hanri-dict-runtime.json";
// Filled with content hashes by tools/build_site.py; unbuilt checkouts revalidate.
const DATA_VERSIONS = {};

async function fetchDictionaryJson(url) {
  const version = DATA_VERSIONS[url];
  const response = await (version ? fetch(`${url}?v=${version}`) : fetch(url, { cache: "no-cache" }));
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json();
}
const siteText = window.TliSiteLanguage?.text || (value => value);

// The text in the pad is kept for this tab only, so that a reload or a change of language finds it
// again. It never goes into the address, which the browser's history and the web server both see.
// shared/web-site-language.js reads the same key.
const DRAFT_KEY = "tli-ime-draft";
let draftReady = false; // set once the page has read the text it opens with
function readDraft() {
  try {
    return window.sessionStorage.getItem(DRAFT_KEY) || "";
  } catch {
    return ""; // storage can be turned off
  }
}
function saveDraft(text) {
  if (!draftReady) return false;
  try {
    if (text) window.sessionStorage.setItem(DRAFT_KEY, text);
    else window.sessionStorage.removeItem(DRAFT_KEY);
    return true;
  } catch {
    return false;
  }
}

const imeText = document.querySelector("#imeText");
const clearButton = document.querySelector("#clearButton");
const copyButton = document.querySelector("#copyButton");
const audioButton = document.querySelector("#audioButton");
const candidateBar = document.querySelector("#candidateBar");
const imeToneOverlay = document.querySelector("#imeToneOverlay");
const lomariPreview = document.querySelector("#lomariPreview");
const statusLine = document.querySelector("#statusLine");
const toast = document.querySelector("#toast");
const resetLearnedButton = document.querySelector("#resetLearnedButton");
const textWrap = document.querySelector(".text-wrap");
const keyboardGuideButton = document.querySelector("#keyboardGuideButton");
const keyboardGuide = document.querySelector("#keyboardGuide");
const keyboardLayout = document.querySelector("#keyboardLayout");
const keyboardGuideOptions = document.querySelector("#keyboardGuideOptions");
const keyboardRomanisationHints = document.querySelector("#keyboardRomanisationHints");
const pad = document.querySelector(".pad");

const browserNavigator = typeof navigator === "undefined" ? {} : navigator;
const isMobileWebIme = Boolean(
  browserNavigator.userAgentData?.mobile ||
  /Android|iPhone|iPad|iPod/i.test(browserNavigator.userAgent || "") ||
  (browserNavigator.platform === "MacIntel" && browserNavigator.maxTouchPoints > 1)
);
if (isMobileWebIme) document.documentElement.classList.add("mobile-web-ime");

const imeCore = window.TangliengimImeCore;
const phoneticCore = window.TangliengimPhoneticOutput;
const webAudio = window.TangliengimWebAudio;
let dictionaryIndex = imeCore.createDictionaryIndex([]);
const candidatePopup = imeCore.createCandidatePopupPositioner({
  control: imeText,
  container: candidateBar,
  boundary: textWrap,
  placement: "caret",
});
const imeController = imeCore.createTextImeController({
  control: imeText,
  candidateContainer: candidateBar,
  normalizationContainer: document.querySelector("#normalizationSuggestions"),
  onUpdate: updateImePresentation,
  onCandidatesChanged: candidatePopup.schedule,
  enterBehavior: "newline",
  recomposeNativeKoreanInput: isMobileWebIme,
});

const state = {
  entries: [],
  unitRoman: new Map(),
  rawHangulAudio: new Map(),
  jamoLomari: new Map(),
  jamoAudio: new Map(),
};
// Taipei or Singapore sandhi: the one site-wide preference (shared/web-sandhi-preference.js). The
// buttons in the page and in the header menu all read and write it, so this page keeps no copy.
const sandhiPreference = window.TliSandhiPreference;
const lomariRenderer = phoneticCore.createRenderer({
  imeCore,
  findHanriEntry,
  findHangulOverride,
  findHangulOverrideAt,
  findRememberedHangulEntryAt: (text, index) => imeController.findRememberedHangulEntryAt(text, index),
  findUnitRoman: (unit) => state.unitRoman.get(unit) || "",
  findJamoLomari: (unit) => state.jamoLomari.get(unit) || "",
  getSandhiMode: () => sandhiPreference.get(),
});
const audioPlanner = phoneticCore.createAudioPlanner({
  imeCore,
  getSandhiMode: () => sandhiPreference.get(),
  findHanriEntry,
  findReadingEntry,
  findHangulOverrideAt,
  findRememberedHangulEntryAt: (text, index) => imeController.findRememberedHangulEntryAt(text, index),
  findJamoAudio: (unit) => state.jamoAudio.get(unit),
  findRawHangulAudio: (key) => state.rawHangulAudio.get(key),
  normalizeReadingToneKey: TangliengimHangulIme.normalizeReadingToneKey,
});
const audioPlayer = webAudio.createPlayer();
const guideButtons = new Map();
let guideShifted = false;
let guideHintsRestoreFocus = false;

const GUIDE_ROWS = [
  ["1", "2", "4", "5", "Backspace"],
  [..."qwertyuiop"],
  [..."asdfghjkl"],
  ["Shift", ..."zxcvbnm", "’"],
  ["Space"],
];

const GUIDE_CONTROL_LABELS = Object.freeze({
  Shift: "⇧",
  Backspace: "⌫",
});

function guideInputForKey(key) {
  if (key === "Space") return " ";
  if (key === "’") return "’";
  if (key.length === 1 && /[a-z]/i.test(key)) {
    return guideShifted ? key.toUpperCase() : key.toLowerCase();
  }
  return key;
}

function guideOutputForKey(key) {
  if (["Shift", "Space", "’", "Backspace"].includes(key)) return "";
  return TangliengimHangulIme.keyboardGuideOutput(guideInputForKey(key));
}

function refreshGuideKey(key) {
  const button = guideButtons.get(key);
  if (!button) return;
  button.classList.toggle("modifier-active", key === "Shift" && guideShifted);
  const input = button.querySelector?.(".key-input");
  const output = button.querySelector?.(".key-output");
  const romanisation = button.querySelector?.(".key-romanisation");
  if (input && key.length === 1 && /[a-z]/i.test(key)) {
    input.textContent = guideInputForKey(key);
  }
  if (output) output.textContent = guideOutputForKey(key);
  if (romanisation) romanisation.textContent = phoneticCore.keyboardGuideRomanisation(guideOutputForKey(key));
}

function refreshGuideShiftState() {
  for (const row of GUIDE_ROWS) {
    for (const key of row) refreshGuideKey(key);
  }
}

function setGuidePressed(key, pressed) {
  guideButtons.get(key)?.classList.toggle("pressed", pressed);
}

function activateGuideKey(key) {
  if (key === "Shift") {
    guideShifted = !guideShifted;
    refreshGuideShiftState();
    return;
  }
  if (key === "Backspace") {
    imeController.backspace();
  } else {
    imeController.insertText(guideInputForKey(key));
  }
  if (guideShifted) {
    guideShifted = false;
    refreshGuideShiftState();
  }
}

function makeGuideKey(key) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "keyboard-key";
  button.setAttribute("data-key", key);
  if ("1245".includes(key)) button.classList.add("tone-key");
  if (["Shift", "Space", "Backspace"].includes(key)) {
    button.classList.add("control-key", `key-${key.toLowerCase()}`);
    button.textContent = GUIDE_CONTROL_LABELS[key] || key;
    button.setAttribute("aria-label", key);
    button.title = key;
  } else if (key === "’") {
    button.classList.add("control-key", "key-apostrophe");
    button.textContent = key;
    button.setAttribute("aria-label", "Apostrophe");
    button.title = "Apostrophe";
  } else {
    const input = document.createElement("span");
    input.className = "key-input";
    input.textContent = key;
    const output = document.createElement("span");
    output.className = "key-output";
    output.textContent = guideOutputForKey(key);
    button.append(input, output);
    if (/^[a-z]$/i.test(key)) {
      const romanisation = document.createElement("span");
      romanisation.className = "key-romanisation";
      romanisation.setAttribute("aria-hidden", "true");
      romanisation.textContent = phoneticCore.keyboardGuideRomanisation(guideOutputForKey(key));
      button.append(romanisation);
    }
  }
  button.addEventListener("mousedown", (event) => event.preventDefault());
  button.addEventListener("pointerdown", () => setGuidePressed(key, true));
  button.addEventListener("pointerleave", () => setGuidePressed(key, false));
  button.addEventListener("pointerup", () => setGuidePressed(key, false));
  button.addEventListener("click", () => activateGuideKey(key));
  guideButtons.set(key, button);
  return button;
}

function renderKeyboardGuide() {
  keyboardLayout.replaceChildren();
  for (const keys of GUIDE_ROWS) {
    const row = document.createElement("div");
    row.className = "keyboard-row";
    if (keys.includes("Backspace")) row.classList.add("keyboard-row-top-controls");
    if (keys.includes("Shift")) row.classList.add("keyboard-row-bottom");
    if (keys.includes("Space")) row.classList.add("keyboard-row-space");
    for (const key of keys) row.append(makeGuideKey(key));
    if (keys.includes("Space")) row.append(keyboardGuideOptions);
    keyboardLayout.append(row);
  }
}

function physicalGuideKey(event) {
  if (event.key === "Shift") return "Shift";
  if (event.key === "Backspace") return "Backspace";
  if (event.key === " " || event.code === "Space") return "Space";
  if (["'", "’"].includes(event.key)) return "’";
  const key = String(event.key || "").toLowerCase();
  return guideButtons.has(key) ? key : null;
}

function copyText(text) {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text);
  }

  const scratch = document.createElement("textarea");
  scratch.value = text;
  scratch.setAttribute("readonly", "");
  scratch.style.position = "fixed";
  scratch.style.opacity = "0";
  document.body.append(scratch);
  scratch.select();
  document.execCommand("copy");
  scratch.remove();
  return Promise.resolve();
}

function showToast(message) {
  toast.textContent = siteText(message);
  toast.classList.add("visible");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("visible"), 1500);
}

function setEntries(entries) {
  dictionaryIndex = imeCore.createDictionaryIndex(entries);
  state.entries = dictionaryIndex.entries;
}

function findHanriEntry(text, index) {
  if (imeController.findRememberedHangulEntryAt(text, index)) return null;
  return imeController.findRememberedHanriEntry(text, index) || dictionaryIndex.findHanriEntry(
    text,
    index,
    Math.min(
      imeController.nextRememberedHanriStart(text, index),
      imeController.nextRememberedHangulStart(text, index)
    )
  );
}

function findReadingEntry(reading) {
  return dictionaryIndex.findReadingEntry(reading);
}

function findHangulOverride(reading) {
  return dictionaryIndex.findHangulOverride(reading);
}

function findHangulOverrideAt(text, index) {
  return imeController.findRememberedHangulEntryAt(text, index) ||
    dictionaryIndex.findHangulOverrideAt(text, index, imeController.nextRememberedHangulStart(text, index));
}

function updateLomariPreview() {
  // Tone marks and Lomari follow the Taipei/Singapore preference; the typed text never changes.
  lomariRenderer.renderPreview(lomariPreview, imeText.value);
  lomariPreview.scrollTop = lomariPreview.scrollHeight;
}

function syncToneOverlayViewport() {
  if (!imeToneOverlay) return;
  if (imeText.clientWidth) imeToneOverlay.style.width = `${imeText.clientWidth}px`;
  if (imeText.clientHeight) imeToneOverlay.style.height = `${imeText.clientHeight}px`;
  const offset = `translate(${-imeText.scrollLeft}px, ${-imeText.scrollTop}px)`;
  for (const anchor of imeToneOverlay.children) anchor.style.transform = offset;
}

function updateToneOverlay() {
  if (!imeToneOverlay) return;
  const tonesByStart = new Map(
    imeController.getHangulToneReadingsForDisplay(imeText.value)
      .map((span) => [span.start, span])
  );
  for (const span of lomariRenderer.resolvedHangulToneSpans(imeText.value)) {
    tonesByStart.set(span.start, span);
  }
  imeToneOverlay.replaceChildren(
    imeCore.renderToneOverlayMarks(
      imeText.value,
      [...tonesByStart.values()],
      imeText
    )
  );
  syncToneOverlayViewport();
}

function updateImePresentation() {
  updateToneOverlay();
  updateLomariPreview();
  saveDraft(imeText.value);
}

function audioPlanFromText(text) {
  return audioPlanner.plan(text);
}

function updateAudioButton(playing) {
  audioButton.setAttribute("aria-label", siteText(playing ? "Stop audio" : "Play audio"));
  audioButton.setAttribute("title", siteText(playing ? "Stop" : "Listen"));
  audioButton.classList.toggle("playing", playing);
}

async function playPadAudio() {
  if (audioPlayer.isPlaying()) {
    audioPlayer.stop();
    updateAudioButton(false);
    return;
  }

  const content = imeText.value;
  if (!content.trim()) {
    showToast("No text to play");
    return;
  }

  const { segments, missing } = audioPlanFromText(content);
  if (!segments.length) {
    const message = missing.length ? `No audio for: ${missing.join(", ")}` : "No audible syllables to play";
    statusLine.textContent = message;
    statusLine.hidden = false;
    showToast(message);
    return;
  }

  updateAudioButton(true);
  try {
    const completed = await audioPlayer.play(segments);
    if (!completed) return;
    if (missing.length) {
      const message = `Missing audio: ${missing.join(", ")}`;
      statusLine.textContent = message;
      statusLine.hidden = false;
      showToast(message);
    }
  } catch {
    showToast("Could not play audio");
  } finally {
    if (!audioPlayer.isPlaying()) updateAudioButton(false);
  }
}

// The page's buttons set the shared preference themselves; this is for code that sets it directly.
function setSandhiMode(mode) {
  sandhiPreference.set(mode);
  updateImePresentation();
}

async function loadDictionary() {
  try {
    const [data, runtimeData] = await Promise.all([fetchDictionaryJson(DATA_URL), fetchDictionaryJson(RUNTIME_URL)]);
    const runtime = runtimeData.runtime || {};
    await imeController.preferences.ready;
    setEntries(data.entries || []);
    state.unitRoman = new Map(Object.entries(runtime.unitRoman || {}));
    state.rawHangulAudio = new Map(Object.entries(runtime.rawHangulAudio || {}));
    state.jamoLomari = new Map(Object.entries(runtime.jamoLomari || {}));
    state.jamoAudio = new Map(Object.entries(runtime.jamoAudio || {}));
    imeController.setEntries(state.entries, dictionaryIndex);
    updateImePresentation();
    // A successful load is the normal state, so keep the toolbar quiet.
    statusLine.textContent = "";
    statusLine.hidden = true;
  } catch {
    statusLine.textContent = siteText("Dictionary candidates unavailable; Hangul typing still works");
    statusLine.hidden = false;
  }
}

clearButton.addEventListener("click", () => {
  imeController.clear();
});

copyButton.addEventListener("click", async () => {
  try {
    await copyText(imeText.value);
    showToast("Copied");
  } catch {
    showToast("Could not copy");
  }
});

// Forget which candidates this browser has learned to offer first.
resetLearnedButton.addEventListener("click", () => {
  imeController.preferences.reset();
  showToast("Learned choices reset");
});

audioButton.addEventListener("click", playPadAudio);
keyboardGuideOptions.addEventListener("mousedown", (event) => {
  guideHintsRestoreFocus = document.activeElement === imeText;
  event.preventDefault();
});
keyboardRomanisationHints.addEventListener("keydown", () => { guideHintsRestoreFocus = false; });
keyboardRomanisationHints.addEventListener("change", () => {
  keyboardLayout.classList.toggle("romanisation-hints", keyboardRomanisationHints.checked);
  if (guideHintsRestoreFocus) imeText.focus({ preventScroll: true });
  guideHintsRestoreFocus = false;
});
sandhiPreference.onChange(() => updateImePresentation());

keyboardGuideButton.addEventListener("click", () => {
  if (isMobileWebIme) return;
  const opening = keyboardGuide.hidden;
  keyboardGuide.hidden = !opening;
  pad?.classList.toggle("keyboard-guide-open", opening);
  keyboardGuideButton.setAttribute("aria-expanded", String(opening));
  keyboardGuideButton.querySelector(".guide-chevron").textContent = opening ? "▲" : "▼";
  if (opening) imeText.focus();
});

imeText.addEventListener("keydown", (event) => {
  const key = physicalGuideKey(event);
  if (key) setGuidePressed(key, true);
  if (event.key === "Shift" && !guideShifted) {
    guideShifted = true;
    refreshGuideShiftState();
  }
});

imeText.addEventListener("keyup", (event) => {
  const key = physicalGuideKey(event);
  if (key) setGuidePressed(key, false);
  if (event.key === "Shift" && guideShifted) {
    guideShifted = false;
    refreshGuideShiftState();
  }
});

let toneOverlayScrollPending = false;
imeText.addEventListener("scroll", () => {
  syncToneOverlayViewport();
  if (toneOverlayScrollPending) return;
  toneOverlayScrollPending = true;
  window.requestAnimationFrame(() => {
    toneOverlayScrollPending = false;
    updateToneOverlay();
  });
});

if (typeof ResizeObserver === "function") {
  new ResizeObserver(updateToneOverlay).observe(imeText);
}

if (typeof window.addEventListener === "function") {
  window.addEventListener("blur", () => {
    guideShifted = false;
    for (const key of guideButtons.keys()) setGuidePressed(key, false);
    refreshGuideShiftState();
  });
  window.addEventListener("resize", updateToneOverlay);
}

renderKeyboardGuide();
// A link's ?text= opens with that text; otherwise the pad opens as this tab left it.
const linkedText = (new URLSearchParams(window.location?.search || "").get("text") || "").slice(0, 12000);
const initialText = linkedText || readDraft();
draftReady = true;
if (initialText) {
  imeController.composer.setText(initialText, initialText.length);
  imeController.updateControlFromComposer({ allowCandidateMenu: false });
}
// The text leaves the address once it is stored, so that a reload shows the text as edited since.
if (linkedText && saveDraft(imeText.value)) {
  const url = new URL(window.location.href);
  url.searchParams.delete("text");
  window.history.replaceState(window.history.state, "", url);
}
updateImePresentation();

loadDictionary();

// A short-lived installable version of this page registered service workers for /ime/ and
// /ime/app/. Remove them and their caches so returning visitors get the plain page again.
if (typeof navigator === "object" && "serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then(async (registrations) => {
    const stale = registrations.filter(item => new URL(item.scope).pathname.startsWith("/ime/"));
    if (!stale.length) return;
    await Promise.all(stale.map(item => item.unregister()));
    for (const name of await caches.keys()) if (name.startsWith("tli-ime-")) await caches.delete(name);
  }).catch(() => {});
}

// The Android keyboard download is only useful on Android, so other devices never see it.
if (/Android/i.test(navigator.userAgent)) {
  document.querySelector(".android-keyboard")?.removeAttribute("hidden");
}
