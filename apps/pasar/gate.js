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

  function loadScript(source) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `${source}?v=${ASSET_VERSIONS[source] || Date.now()}`;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Unable to load ${source}`));
      document.body.append(script);
    });
  }

  let next = 0; // a retry carries on from the script that failed
  // A cat walks to its bowl while the game loads. A browser that already has the files would be done at once, so the walk takes `WALK` ms at least.
  const WALK = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1400;
  async function openGame() {
    const lockScreen = document.querySelector("#lockScreen"), loader = document.querySelector("#loader"), began = performance.now(), from = next;
    lockScreen.hidden = true; loader.hidden = false;
    try {
      for (; next < APP_SCRIPTS.length; next++) {
        loader.style.setProperty("--done", next / (APP_SCRIPTS.length - 1));
        const early = began + WALK * (next - from) / APP_SCRIPTS.length - performance.now();
        if (early > 0) await new Promise(resolve => setTimeout(resolve, early));
        await loadScript(APP_SCRIPTS[next]);
      }
    } catch (problem) {
      loader.hidden = true; lockScreen.hidden = false;
      throw problem;
    }
    document.body.classList.remove("access-locked");
    document.querySelector("#game").hidden = false;
    await window.PASAR_READY; // game.js has read its lines and opened the title screen over the cat
    loader.hidden = true;
  }

  TliAccessGate.start({ open: openGame, failureMessage: "The game could not be opened. Please try again." });
})();
