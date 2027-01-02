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
  async function openGame() {
    for (; next < APP_SCRIPTS.length; next++) await loadScript(APP_SCRIPTS[next]);
    document.querySelector("#lockScreen").hidden = true;
    document.body.classList.remove("access-locked");
    document.querySelector("#game").hidden = false;
  }

  TliAccessGate.start({ open: openGame, failureMessage: "The game could not be opened. Please try again." });
})();
