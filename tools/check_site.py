"""Check the combined Pages artifact before it is published."""

import csv
import hashlib
import json
import re
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from dictionary_schema import DICTIONARY_COLUMNS
from dictionary_data import load_dictionary_data, sidecar_path
from dictionary_pages import entry_page_routes, entry_redirect_routes
from dictionary_references import IME_ONLY_CATEGORY

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "_site"


class References(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []
        self.scripts = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.urls.extend(attrs[key] for key in ("src", "href") if attrs.get(key))
        if tag == "script" and attrs.get("src"):
            self.scripts.append(attrs["src"])


def local_file(url):
    path = SITE / unquote(urlsplit(url).path).lstrip("/")
    if path.is_dir():
        path /= "index.html"
    assert path.resolve().is_relative_to(SITE.resolve()), f"Path outside the site: {url}"
    assert path.is_file(), f"Missing published file: {url}"
    return path


def check_song_classification():
    """Every song page has one sound and 1-2 moods from the fixed lists, and the build reports the counts."""
    sounds = [row["id"] for row in json.loads((ROOT / "content/song-sounds.json").read_text(encoding="utf-8"))]
    moods = [row["id"] for row in json.loads((ROOT / "content/song-moods.json").read_text(encoding="utf-8"))]
    assert len(set(sounds)) == len(sounds) and len(set(moods)) == len(moods), "Duplicate sound or mood id"
    sound_counts, mood_counts, problems = Counter(), Counter(), []
    for path in sorted((ROOT / "content/songs").glob("*.json")):
        song = json.loads(path.read_text(encoding="utf-8"))
        version = song.get("songVersion")
        is_page = not version or version.get("groupRoute") == song["route"]
        name = path.name
        singer = song.get("singer")
        if singer is not None and (not isinstance(singer, str) or not singer.strip()):
            problems.append(f"{name}: singer must be non-empty text")
        if not is_page:
            if "sound" in song or "moods" in song or "dialect" in song:
                problems.append(f"{name}: a version follows its original's sound, moods and dialect")
            continue
        sound, song_moods = song.get("sound"), song.get("moods")
        if sound not in sounds:
            problems.append(f"{name}: unknown or missing sound {sound!r}")
        if not isinstance(song_moods, list) or not 1 <= len(song_moods) <= 2 or len(set(song_moods)) != len(song_moods):
            problems.append(f"{name}: moods must be 1 or 2 different ids, got {song_moods!r}")
        else:
            unknown = [mood for mood in song_moods if mood not in moods]
            if unknown:
                problems.append(f"{name}: unknown mood {unknown}")
        if song.get("dialect", "teochew") not in ("teochew", "mandarin"):
            problems.append(f"{name}: dialect must be 'teochew' or 'mandarin' when present")
        sound_counts[sound] += 1
        mood_counts.update(mood for mood in (song_moods or []) if mood in moods)
    assert not problems, "Song classification problems:\n  " + "\n  ".join(problems)
    print("Songs per sound: " + ", ".join(f"{key} {sound_counts[key]}" for key in sounds))
    print("Songs per mood: " + ", ".join(f"{key} {mood_counts[key]}" for key in moods))


def check_entry_pages(build_info, dictionary_html):
    """Every listed entry has its own open, unindexed page at the address its ID names."""
    data = json.loads(local_file("/public/data/hokkien-hanri-dict.json").read_text(encoding="utf-8"))
    routes = entry_page_routes(data["entries"])
    assert len(routes) > 2000 and build_info["entryPages"] == len(routes), "Entry page count does not match the dictionary"
    assert local_file("/sitemap.xml").read_text(encoding="utf-8").count("/dictionary/") == 0, "Dictionary pages stay out of the sitemap until they are indexed"
    shell = dictionary_html[dictionary_html.index("<body"):]
    for entry_id, route in routes.items():
        page = local_file(route).read_text(encoding="utf-8")
        assert f'data-entry-id="{entry_id}"' in page, f"{route} does not name {entry_id}"
        assert 'name="robots" content="noindex, nofollow"' in page, f"{route} must stay noindex"
        assert f'content="https://hokkienlang.org{route}"' in page, f"{route} has the wrong share address"
        # The same page as /dictionary/, which loads the dictionary view itself.
        assert "/dictionary/loader.js?v=" in page and "access-gate" not in page, route
        assert page.count('<div id="dictionaryRoot"></div>') == shell.count('<div id="dictionaryRoot"></div>') == 1, route
    # Old addresses of retired entries lead to a listed entry, from the reviewed redirect data.
    redirects = entry_redirect_routes(routes, ROOT / "data")
    assert build_info["entryRedirects"] == redirects, "Entry redirects do not match the dictionary data"
    targets = set(routes.values())
    for old, target in redirects.items():
        page = local_file(old).read_text(encoding="utf-8")
        assert target in targets, f"{old} leads to {target}, which is not an entry page"
        assert f'content="0; url={target}"' in page and 'name="robots" content="noindex"' in page, old
    print(f"Dictionary entry pages: {len(routes)}, redirects from old addresses: {len(redirects)}")


def main():
    check_song_classification()
    route_scripts = {}
    build_info = json.loads(local_file("/build-info.json").read_text(encoding="utf-8"))
    for route in sorted(set(["/", "/dictionary/", "/ime/", *build_info["routes"]])):
        parser = References()
        parser.feed(local_file(route).read_text(encoding="utf-8"))
        for reference in parser.urls:
            url = urlsplit(reference)
            if not url.scheme and not url.netloc:
                local_file(urljoin(route, reference))
        route_scripts[route] = parser.scripts

    root_html = local_file("/").read_text(encoding="utf-8")
    if (ROOT / "migration/wordpress-map.json").exists():
        assert 'class="site-header"' in root_html and 'http-equiv="refresh"' not in root_html
        content = json.loads(local_file("/content-manifest.json").read_text(encoding="utf-8"))
        assert content["language"] == "en"
        assert set(content["languages"]) == {"en", "zh-Hant", "zh-Hans"}
        for prefix in ("/zh-hant", "/zh-hans"):
            for path in ("/", "/about/", "/learn/", "/learn/introduction/", "/learn/spelling/", "/learn/tone-sandhi/", "/learn/romanisation/", "/stories/", "/songs/", "/search/"):
                assert prefix + path in content["routes"], f"Missing Chinese page: {prefix + path}"
        assert "/zh-hant/stories/the-egg/" in content["routes"]
        assert "/zh-hans/stories/the-egg/" in content["routes"]
        simplified_egg = next(page for page in content['pages'] if page['route'] == '/zh-hans/stories/the-egg/')
        assert simplified_egg['derivedFrom']['route'] == '/zh-hant/stories/the-egg/'
        deferred_ids = set(content["deferred"]["theEgg"])
        assert not deferred_ids.intersection(page["sourceId"] for page in content["pages"])
        imported_songs = {page["route"] for page in content["pages"] if page["type"] == "songs"}
        if content["deferred"]["songs"] == 0:
            choices = json.loads((ROOT / "migration/song-urls.json").read_text(encoding="utf-8"))
            assert imported_songs == {row["new_url"] for row in choices}
            assert "/stories/the-egg/" in content["routes"]
        assert not (SITE / "migration").exists(), "Migration sources and URL form must remain local"
        simplified_egg_html = local_file("/zh-hans/stories/the-egg/").read_text(encoding="utf-8")
        assert "原著" in simplified_egg_html and "原着" not in simplified_egg_html
    else:
        assert 'url=/ime/' in root_html and 'window.location.replace("/ime/")' in root_html

    search_index = json.loads(local_file("/public/data/site-search-index.json").read_text(encoding="utf-8"))
    assert search_index["schemaVersion"] == 1
    assert set(search_index["languages"]) == {"en", "zh-Hant", "zh-Hans"}
    allowed_search_fields = {"id", "title", "url", "kind", "titleSearch", "content"}
    for language, documents in search_index["languages"].items():
        assert documents and len({item["id"] for item in documents}) == len(documents)
        assert all(set(item) == allowed_search_fields for item in documents)
        assert sum(item["kind"] == "tool" for item in documents) == 2
        assert all("translation-notes" not in item["url"] for item in documents)
        assert all("lychee-mirror" not in item["url"] for item in documents)
        assert not any("entryType" in item["content"] or "sourceSha256" in item["content"] for item in documents)
    for route in ("/search/", "/zh-hant/search/", "/zh-hans/search/"):
        search_html = local_file(route).read_text(encoding="utf-8")
        assert 'id="hangulKeyboardToggle"' in search_html
        assert 'id="siteSearchCandidates"' in search_html
        assert '/shared/web-ime-menu.css' in search_html
        assert 'aria-pressed="false"' in search_html
        scripts = [urlsplit(source).path for source in route_scripts[route]]
        assert scripts.count("/assets/search/search.js") == 1
        assert scripts.count("/shared/web-hangul-ime.js") == 1
        assert scripts.count("/shared/web-ime-core.js") == 1

    dictionary_html = local_file("/dictionary/").read_text(encoding="utf-8")
    dictionary_view = local_file("/dictionary/dictionary-view.html").read_text(encoding="utf-8")
    ime_html = local_file("/ime/").read_text(encoding="utf-8")
    dictionary_loader = local_file("/dictionary/loader.js").read_text(encoding="utf-8")
    assert '<link rel="icon" type="image/png" href="favicon.png">' in ime_html
    assert local_file("/ime/favicon.png").read_bytes().startswith(b"\x89PNG\r\n\x1a\n")
    assert 'class="dictionary-link"' not in ime_html
    assert "/dictionary/loader.js?v=" in dictionary_html, "Dictionary loader script is not versioned"
    # The Dictionary is open to everyone; it stays out of search until the redesign ships.
    assert 'name="robots" content="noindex, nofollow"' in dictionary_html
    assert not re.search(r"access-gate|lockScreen|access-locked|passwordInput", dictionary_html), "The Dictionary is no longer locked"
    assert "/shared/web-hangul-ime.js" not in dictionary_html
    assert "/shared/web-ime-core.js" not in dictionary_html
    check_entry_pages(build_info, dictionary_html)
    assert "searchInput" in dictionary_view and "searchInput" not in dictionary_html
    # The dictionary's box is the shared one (search_box_html), with its existing ids.
    assert "__SEARCH_BOX__" not in dictionary_view and dictionary_view.count("data-tli-search") == 1
    assert dictionary_view.index('class="tli-search-input-wrap"') < dictionary_view.index('id="imeCandidates"')
    assert 'id="clearButton"' in dictionary_view and 'id="hangulKeyboardToggle"' in dictionary_view
    assert "/shared/web-search-box.js" in dictionary_html
    assert "/shared/web-search-box.js" not in dictionary_loader
    assert 'id="keyboardGuideButton"' in ime_html and 'id="keyboardLayout"' in ime_html
    assert 'id="imeToneOverlay"' in ime_html and 'aria-hidden="true"' in ime_html
    assert ime_html.index('class="text-wrap"') < ime_html.index('id="candidateBar"')
    ime_styles = local_file("/ime/styles.css").read_text(encoding="utf-8")
    ime_script = local_file("/ime/ime.js").read_text(encoding="utf-8")
    assert ".pad.keyboard-guide-open .ime-text" in ime_styles
    assert ".ime-tone-overlay" in ime_styles
    assert ".tone-overlay-mark" in ime_styles
    assert "transform: translateX(-50%)" in ime_styles and "width: max-content" in ime_styles
    assert "pointer-events: none" in ime_styles and "user-select: none" in ime_styles
    assert "calc(100dvh - 630px)" in ime_styles
    assert 'classList.toggle("keyboard-guide-open", opening)' in ime_script
    assert "renderToneOverlayMarks" in ime_script and "getHangulToneReadingsForDisplay" in ime_script
    assert '/shared/web-ime-menu.css?v=' in ime_html
    assert '/shared/web-ime-menu.css?v=' in dictionary_html
    assert 'hanri-candidate-menu' in ime_html and 'hanri-candidate-menu' in dictionary_view
    access_gate = local_file("/shared/web-access-gate.js").read_text(encoding="utf-8")
    assert "client-side courtesy lock" in access_gate
    assert "localStorage.setItem" in access_gate and "localStorage.removeItem" in access_gate
    ime_shared = [
        urlsplit(src).path
        for src in route_scripts["/ime/"]
        if urlsplit(src).path.startswith("/shared/")
    ]
    for source in ("/shared/web-hangul-ime.js", "/shared/web-ime-core.js", "/shared/web-phonetic-output.js", "/shared/web-audio-player.js"):
        assert ime_shared.count(source) == 1, f"Expected one shared engine script in /ime/: {source}"
    for source in ("/shared/web-hangul-ime.js", "/shared/web-ime-core.js", "/shared/web-audio-player.js"):
        assert f'"{source}"' in dictionary_loader, f"Dictionary loader does not load {source}"

    core_path = local_file("/public/data/hokkien-hanri-dict.json")
    core_keys = set(json.loads(core_path.read_text(encoding="utf-8")))
    assert not {"indexes", "runtime"} & core_keys, "The published dictionary core must not carry lookup indexes or runtime maps"
    assert not sidecar_path(core_path, "indexes").exists(), "Lookup indexes are build-only and must not be published"
    data = load_dictionary_data(core_path, parts=("runtime",))
    assert data["schemaVersion"] == 10
    assert data["columns"] == list(DICTIONARY_COLUMNS)
    assert all(
        entry["entryType"] == entry["raw"]["entry_type"]
        for entry in data["entries"]
    ), "An entry lost its TSV type during the build"
    source_entries = [entry for entry in data["entries"] if not entry.get("autoSandhi")]
    assert len({entry["id"] for entry in source_entries}) == len(source_entries)
    assert all(entry["id"] == entry["raw"]["entry_id"] for entry in source_entries)
    with (ROOT / "data/hokkien_hanri_dict.tsv").open(encoding="utf-8", newline="") as handle:
        source_types = Counter(
            row["entry_type"] for row in csv.DictReader(handle, delimiter="\t")
            if not row["reading"].startswith("#")
        )
    published_types = Counter(
        entry["entryType"] for entry in data["entries"] if not entry.get("autoSandhi")
    )
    assert published_types == source_types, "Published entry_type counts differ from the TSV"
    assert data["runtime"]["unitRoman"], "Missing Local-IME-derived unit romanisation"
    assert data["runtime"]["rawHangulAudio"], "Missing Local-IME-derived raw Hangul audio"
    assert data["runtime"]["jamoLomari"], "Missing Local-IME-derived jamo romanisation"
    assert data["runtime"]["jamoAudio"], "Missing Local-IME-derived jamo audio"
    orh_audio = data["runtime"]["rawHangulAudio"].get("엏3", {})
    assert not orh_audio.get("missing"), "Recorded keyboard unit 엏3 is absent from runtime audio"
    assert any(
        segment["file"].endswith("/orh3.wav")
        for segment in orh_audio.get("segments", [])
    ), "엏3 must resolve to orh3.wav"
    categories = {item["id"]: item for item in data["categories"]}
    assert set(categories) == {"food", "place-names", "singapore", "taiwan"}
    assert all(item["entryCount"] > 0 for item in categories.values())
    listed = entry_page_routes(data["entries"])
    ime_only = [entry for entry in data["entries"] if IME_ONLY_CATEGORY in entry["categories"]]
    assert all(entry["active"] and entry["id"] not in listed for entry in ime_only), \
        "IME-only entries must stay typeable and have no Dictionary page"
    assert any("food" in entry["categories"] for entry in data["entries"])
    assert any("place-names" in entry["categories"] for entry in data["entries"])
    digest = hashlib.sha256((ROOT / "data/hokkien_hanri_dict.tsv").read_bytes()).hexdigest()
    assert data["sourceSha256"] == digest, "Published JSON is out of sync with the TSV"
    registry_digest = hashlib.sha256((ROOT / "data/dictionary_entry_id_registry.tsv").read_bytes()).hexdigest()
    assert data["idRegistrySourceSha256"] == registry_digest, "Published JSON is out of sync with the ID registry"
    priority_digest = hashlib.sha256((ROOT / 'data/dictionary_priority.tsv').read_bytes()).hexdigest()
    assert data['prioritySourceSha256'] == priority_digest, 'Published static overrides are stale'
    assert all('priority' not in entry and 'priority' not in entry['raw'] for entry in data['entries'])
    category_digest = hashlib.sha256((ROOT / "data/dictionary_categories.tsv").read_bytes()).hexdigest()
    assert data["categorySourceSha256"] == category_digest, "Published JSON is out of sync with category data"
    assert data["entries"], "Empty dictionary"
    assert any(entry.get("autoSandhi") for entry in data["entries"]), "Missing runtime sandhi candidates"
    assert all(
        not entry.get("categories")
        for entry in data["entries"]
        if entry.get("autoSandhi")
    ), "Runtime sandhi candidates must not become public dictionary entries"
    audio_paths = set()
    for entry in data["entries"]:
        audio = entry["audio"]
        for variant in (audio, audio.get("singapore", {})):
            audio_paths.update(variant.get("files", []))
            audio_paths.update(segment["file"] for segment in variant.get("segments", []))
    for url in audio_paths:
        assert url.startswith("/public/audio/"), f"Non-shared audio URL: {url}"
        local_file(url)
    for source_folder in ("assets", "public/audio"):
        for source in (ROOT / source_folder).rglob("*"):
            if source.is_file() and source.name != "_hokkien_ime_playback.wav":
                published = SITE / source.relative_to(ROOT)
                assert published.is_file(), f"Lost asset: {source}"
                assert hashlib.sha256(source.read_bytes()).digest() == hashlib.sha256(published.read_bytes()).digest(), f"Changed asset: {source}"
    # Every public search box comes from search_box_html (tools/build_content.py): none of its parts
    # may appear in a published page, or in an app's source markup, except inside that markup.
    typing_tools = {"ime", "translate"}  # typing tools with their own candidate menus, not search boxes
    for page in SITE.rglob("*.html"):
        if page.relative_to(SITE).parts[0] in typing_tools:
            continue
        text = page.read_text(encoding="utf-8")
        boxes = text.count("data-tli-search")
        expected_toggles = boxes - text.count("tli-search--no-toggle")
        assert text.count("hangul-keyboard-toggle") == expected_toggles, f"{page.relative_to(SITE)}: unexpected keyboard toggle count"
        for part in ("hanri-candidate-menu", "tli-search-input\""):
            assert text.count(part) == boxes, f"{page.relative_to(SITE)}: a search box is not from search_box_html ({part})"
    for source in (ROOT / "apps").rglob("*.html"):
        if source.relative_to(ROOT / "apps").parts[0] in typing_tools or source.name == "song-url-form.html":  # the latter is a local migration form, never published
            continue
        text = source.read_text(encoding="utf-8")
        assert "hanri-candidate-menu" not in text and "hangul-keyboard-toggle" not in text, f"{source.relative_to(ROOT)}: hand-written search box; use search_box_html"
    assert not (SITE / "desktop").exists()
    assert not (SITE / "data").exists()
    assert not (SITE / ".git").exists()
    print(f"OK: open dictionary, public IME, {len(data['entries'])} runtime entries, {len(audio_paths)} referenced recordings, preserved assets.")


if __name__ == "__main__":
    main()
