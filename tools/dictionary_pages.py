"""One page per dictionary entry, at the address its stable ID names.

`entry_public_path` (tools/dictionary_schema.py) turns an ID into its address:
`U+5BB6_U+5DF1_00` is /dictionary/家己/ and `_01` is /dictionary/家己/01/. Each
page is the Dictionary's own page with the entry's ID on <body>, and
apps/dictionary/app.js shows that entry (its `entryPath` must give the same
addresses). The pages are open to everyone but stay noindex and out of the
sitemap, like /dictionary/ itself, until the search redesign ships.

An entry that is gone keeps its address as a redirect page to the entry that
replaced it (`entry_redirect_routes`). The targets come only from reviewed
data: data/dictionary_defunct.tsv (replacement_entry_id), the ID registry
(redirect_entry_id) and the headword rows of data/dictionary_redirects.tsv.
"""

from __future__ import annotations

import csv
import html
import json
from collections.abc import Callable, Iterable
from pathlib import Path
from urllib.parse import unquote

from dictionary_references import IME_ONLY_CATEGORY
from dictionary_schema import entry_id_base, entry_identity, entry_public_path

DICTIONARY_TITLE = "<title>Dictionary · HokkienLang</title>"
DICTIONARY_BODY = '<body data-site-section="dictionary">'
# Characters a Windows checkout cannot hold in a folder name.
UNSAFE_PATH_CHARACTERS = set('<>:"\\|?*') | {chr(code) for code in range(32)}


def has_entry_page(entry: dict) -> bool:
    """The entries the Dictionary lists (visibleDictionaryEntry in shared/web-dictionary-search.js)."""
    return (
        bool(entry.get("active"))
        and entry.get("kind") != "numeric_override"
        and not entry.get("correctedFrom")
        and not entry.get("autoSandhi")
        and IME_ONLY_CATEGORY not in entry.get("categories", ())
    )


def entry_page_routes(entries: Iterable[dict]) -> dict[str, str]:
    """Map each listed entry's ID to its page's route, refusing addresses that collide."""
    routes: dict[str, str] = {}
    folded: dict[str, str] = {}
    for entry in entries:
        if not has_entry_page(entry):
            continue
        entry_id = entry["id"]
        route = entry_public_path(entry_id)
        headword, _ordinal = entry_identity(entry_id)
        if UNSAFE_PATH_CHARACTERS & set(headword) or headword.strip(". ") != headword or headword in {".", ".."}:
            raise ValueError(f"{entry_id} has no safe page address: {headword!r}")
        key = unquote(route).casefold()
        if key in folded:
            raise ValueError(f"{entry_id} and {folded[key]} would share the page {unquote(route)}")
        folded[key] = entry_id
        routes[entry_id] = route
    return routes


def entry_title(entry_id: str) -> str:
    headword, _ordinal = entry_identity(entry_id)
    return f"{headword} · Dictionary"


def entry_page(page: str, entry_id: str) -> str:
    """The Dictionary page given one entry's title and ID; its meta tags are added by the caller."""
    if page.count(DICTIONARY_TITLE) != 1 or page.count(DICTIONARY_BODY) != 1:
        raise RuntimeError("apps/dictionary/index.html no longer has the title and <body> entry pages replace")
    title = html.escape(entry_title(entry_id))
    page = page.replace(DICTIONARY_TITLE, f"<title>{title} · HokkienLang</title>")
    return page.replace(DICTIONARY_BODY, DICTIONARY_BODY[:-1] + f' data-entry-id="{html.escape(entry_id, quote=True)}">')


def write_entry_pages(output: Path, routes: dict[str, str], render: Callable[[str, str], str]) -> None:
    """Write render(entry_id, route) to each route's index.html under output."""
    for entry_id, route in routes.items():
        target = output / unquote(route).lstrip("/") / "index.html"
        if target.exists():
            raise RuntimeError(f"The page for {entry_id} would replace {target.relative_to(output)}")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(render(entry_id, route), encoding="utf-8")


def write_redirect_pages(output: Path, redirects: dict[str, str]) -> None:
    """Write a redirect page at each old address; written after the entry pages, it never replaces one."""
    for old, target in redirects.items():
        page = output / unquote(old).lstrip("/") / "index.html"
        if page.exists():
            raise RuntimeError(f"The redirect {unquote(old)} would replace {page.relative_to(output)}")
        page.parent.mkdir(parents=True, exist_ok=True)
        page.write_text(redirect_page(target), encoding="utf-8")


def _rows(path: Path) -> list[dict[str, str]]:
    if not path.exists():
        return []
    with path.open(encoding="utf-8", newline="") as handle:
        return list(csv.DictReader(handle, delimiter="\t"))


def entry_redirect_routes(routes: dict[str, str], data_dir: Path) -> dict[str, str]:
    """Map each old entry address to the address of the live page that replaced it.

    A retired ID's address follows its replacement, through any chain of retired
    IDs, to a listed entry. A headword row of dictionary_redirects.tsv also sends
    the old headword's address (/dictionary/<old>/) to its target, unless that
    address already belongs to a live page or to a retired ID, which is more exact.
    A retired ID with no replacement gets no redirect.
    """
    successors: dict[str, str] = {}
    for row in _rows(data_dir / "dictionary_defunct.tsv"):
        if row["replacement_entry_id"]:
            successors[row["entry_id"]] = row["replacement_entry_id"]
    for row in _rows(data_dir / "dictionary_entry_id_registry.tsv"):
        target = row.get("redirect_entry_id", "")
        if target and successors.setdefault(row["entry_id"], target) != target:
            raise ValueError(f"{row['entry_id']} has two replacements: {successors[row['entry_id']]} and {target}")

    def resolve(entry_id: str) -> str:
        seen = [entry_id]
        while entry_id not in routes:
            if entry_id not in successors:
                raise ValueError(f"Redirect {' -> '.join(seen)} does not reach a listed entry")
            entry_id = successors[entry_id]
            if entry_id in seen:
                raise ValueError(f"Redirect loop: {' -> '.join(seen + [entry_id])}")
            seen.append(entry_id)
        return routes[entry_id]

    live = {unquote(route).casefold() for route in routes.values()}
    redirects: dict[str, str] = {}
    for old_id in successors:
        if old_id in routes:
            raise ValueError(f"{old_id} is a listed entry but also has a replacement")
        redirects[entry_public_path(old_id)] = resolve(old_id)
    for row in _rows(data_dir / "dictionary_redirects.tsv"):
        if row["kind"] != "headword":
            continue
        old = entry_public_path(f"{entry_id_base(row['source'])}_00")
        if old not in redirects and unquote(old).casefold() not in live:
            redirects[old] = resolve(row["target_entry_id"])
    for old in redirects:
        if unquote(old).casefold() in live:
            raise ValueError(f"The redirect {unquote(old)} would replace a live entry page")
    return dict(sorted(redirects.items()))


def redirect_page(target: str) -> str:
    """A page that moves the visitor on to target, keeping ?lang= and any #fragment."""
    destination = html.escape(target, quote=True)
    return ('<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex">'
            f'<meta http-equiv="refresh" content="0; url={destination}">'
            f'<link rel="canonical" href="{destination}">'
            f'<script>location.replace({json.dumps(target, ensure_ascii=True)} + location.search + location.hash)</script>'
            f'<a href="{destination}">Continue</a>')
