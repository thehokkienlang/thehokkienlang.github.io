// Opens the Dictionary: fetches its view, then loads the app scripts in order.
// Entry pages (/dictionary/<headword>/) load this same file, so every path is absolute.
(() => {
  "use strict";
  const APP_SCRIPTS = [
    "/shared/web-hangul-ime.js",
    "/shared/web-ime-core.js",
    "/shared/web-dictionary-search.js",
    "/shared/web-phonetic-output.js",
    "/shared/web-sandhi-display.js",
    "/shared/web-audio-player.js",
    "/dictionary/app.js",
  ];
  // tools/build_site.py replaces the next line with content hashes, so a deployed
  // page reuses cached scripts until they change. An unbuilt checkout keeps the
  // timestamp fallback so local editing always loads fresh code.
  const ASSET_VERSIONS = {};

  function loadScript(source) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const separator = source.includes("?") ? "&" : "?";
      script.src = `${source}${separator}v=${ASSET_VERSIONS[source] || Date.now()}`;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Unable to load ${source}`));
      document.body.append(script);
    });
  }

  const dictionaryRoot = document.querySelector("#dictionaryRoot");

  async function openDictionary() {
    try {
      const response = await fetch("/dictionary/dictionary-view.html", { cache: "no-cache" });
      if (!response.ok) throw new Error(`Dictionary view returned ${response.status}`);
      const view = document.createElement("template");
      view.innerHTML = await response.text();
      if (document.body.dataset.entryId) {
        // Opening an entry should not focus the search field or summon a phone keyboard.
        view.content.querySelector("#searchInput").removeAttribute("autofocus");
        const main = view.content.querySelector("main");
        main.append(main.querySelector(".category-browser"), main.querySelector(".construction-notice"));
      }
      dictionaryRoot.replaceChildren(view.content);
      window.TliSiteLanguage?.apply(dictionaryRoot);
      window.TliSiteNavigation?.mountFooters(dictionaryRoot);
      for (const source of APP_SCRIPTS) await loadScript(source);
    } catch (error) {
      const message = document.createElement("p");
      message.className = "dictionary-load-error";
      message.setAttribute("role", "alert");
      message.textContent = window.TliSiteLanguage?.text?.("The dictionary could not be opened. Please try again.")
        ?? "The dictionary could not be opened. Please try again.";
      dictionaryRoot.replaceChildren(message);
      throw error;
    }
  }

  openDictionary();
})();
