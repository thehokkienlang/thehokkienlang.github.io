// Opens the game once the shared lock (shared/web-access-gate.js) lets the visitor in.
(() => {
  "use strict";
  const APP_SCRIPTS = [
    "/shared/web-audio-player.js",
    "map.js",
    "money.js",
    "airport.js",
    "hsr.js",
    "night.js",
    "temple.js",
    "morning.js",
    "opera.js",
    "gong.js",
    "train.js",
    "shuanglian.js",
    "longshan.js",
    "ximen.js",
    "escalator.js",
    "street.js",
    "mart.js",
    "bus.js",
    "platform.js",
    "plane.js",
    "changi.js",
    "clinic.js",
    "flat.js",
    "block.js",
    "transport.js",
    "music.js",
    "title.js",
    "notebook.js",
    "game.js",
  ];
  // tools/build_site.py replaces the next line with content hashes, so a deployed
  // page reuses cached scripts until they change.
  const ASSET_VERSIONS = {};

  const now = Date.now(), address = source => `${source}?v=${ASSET_VERSIONS[source] || now}`;

  function loadScript(source) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = address(source);
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Unable to load ${source}`));
      document.body.append(script);
    });
  }

  // Everything is downloaded at once, from the first letter of the password, because one file after another is slow on a first visit.
  // The scripts still run one by one, in order. `arrived` counts the files that are here.
  let arrived = 0;
  const FILES = APP_SCRIPTS.length + 1;
  function download() {
    if (window.PASAR_LINES) return;
    for (const source of APP_SCRIPTS) {
      const link = Object.assign(document.createElement("link"), { rel: "preload", as: "script", href: address(source) });
      link.onload = link.onerror = () => arrived++;
      document.head.append(link);
    }
    // game.js reads the lines from here
    window.PASAR_LINES = fetch("lines.json", { cache: "no-cache" }).then(async response => { if (!response.ok) throw new Error(`lines.json: HTTP ${response.status}`); const lines = await response.json(); arrived++; return lines; });
    window.PASAR_LINES.catch(() => { window.PASAR_LINES = null; }); // another try asks again
  }

  let next = 0; // a retry carries on from the script that failed
  // A cat walks to its bowl while the game loads. A browser that already has the files would be done at once, so the walk takes `WALK` ms at least.
  const WALK = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1400;
  async function openGame() {
    const lockScreen = document.querySelector("#lockScreen"), loader = document.querySelector("#loader"), began = performance.now();
    lockScreen.hidden = true; loader.hidden = false;
    download();
    const walk = () => loader.style.setProperty("--done", Math.min(1, arrived / FILES, WALK ? (performance.now() - began) / WALK : 1));
    const walking = setInterval(walk, 100);
    try {
      await window.PASAR_LINES;
      for (; next < APP_SCRIPTS.length - 1; next++) await loadScript(APP_SCRIPTS[next]);
      const early = began + WALK - performance.now();
      if (early > 0) await new Promise(resolve => setTimeout(resolve, early));
      document.body.classList.remove("access-locked");
      document.querySelector("#game").hidden = false; // under the cat, because game.js measures the stage
      await loadScript(APP_SCRIPTS[next]);
      await window.PASAR_READY; // the title screen is open
    } catch (problem) {
      document.body.classList.add("access-locked");
      document.querySelector("#game").hidden = true;
      loader.hidden = true; lockScreen.hidden = false;
      throw problem;
    } finally {
      clearInterval(walking);
    }
    loader.hidden = true;
  }

  TliAccessGate.start({ open: openGame, failureMessage: "The game could not be opened. Please try again." });
  const password = document.querySelector("#passwordInput");
  if (password.value) download(); else password.addEventListener("input", download, { once: true }); // a remembered password is there already
})();
