"""Apply the author-requested Hanri for 애 ai and 매 mai (애 → 愛, 매 → 勿) to songs and stories.

애 "want; need; should" is the same word as 愛 "love", so it takes that Hanri; prohibitive 매
"don't; shouldn't; don't want" takes 勿. Authored readings, tone marks and Lomari stay as they
are. Interjections (애요, 애애요), the title readings in song headings, text after an apostrophe
and pure-Hangul texts are left alone. Record: docs/history/harmonisation-ai-mai.md.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

from content_harmonisation import HANGUL, PROTECTED, UPPER, apply_edits, atoms_for, digest, reading_ruby, word_at
from harmonise_content_v32 import active_records
from song_title_readings import phonetics
from story_source import render_story_source
from website_editor_service import WebsiteEditorService, digest as file_digest

ROOT = Path(__file__).resolve().parents[1]
LEDGER = "docs/history/harmonisation-ai-mai-audit.json"
SPELLINGS = {"애": "愛", "매": "勿"}
SOURCE = re.compile(r"(\[[^\]]*\])|(?<![가-힣])([애매])(?![가-힣])([0-9ˆˋˊˉꞈˎˏˍ`\-]*)")
STORY_RUBY = re.compile(r"<ruby>([애매])<rt>([ꞈˎˏˍ])</rt></ruby>")


def convert_source(text: str) -> str:
    """Write bare 애/매 (with its tone) as [愛애…]/[勿매…]; bracketed Hanri is left alone."""
    return SOURCE.sub(lambda m: m.group(1) or f"[{SPELLINGS[m.group(2)]}{m.group(2)}{m.group(3)}]", text)


def propose(record):
    if record["type"] not in {"songs", "stories"} or record.get("titleRuby"):
        return []
    atoms, protected, edits = atoms_for(record), set(), []
    for index, _ in enumerate(atoms):
        for word in PROTECTED:
            if end := word_at(atoms, index, word):
                protected.update(range(index, end))
    for index, atom in enumerate(atoms):
        if (index in protected or atom.base not in SPELLINGS or atom.kind != "hangul" or atom.neutral
                or atom.block is None or atom.block.tag in {"td", "th", "figcaption"}):
            continue
        following = atoms[index + 1] if index + 1 < len(atoms) else None
        connected = bool(following and following.block is atom.block and following.base and
                         (HANGUL.search(following.base[0]) or phonetics().is_cjk_char(following.base[0])))
        hanri = SPELLINGS[atom.base]
        edits.append({"start": atom.start, "end": atom.end, "before": record["body"][atom.start:atom.end],
                      "after": reading_ruby(hanri, atom.reading, connected),
                      "base": atom.base, "hanri": hanri, "reading": atom.reading, "rule": "ai-mai"})
    return edits


def legacy_pages(apply):
    """Pages without a Song Editor source: edit the ruby in place and keep a reversible ledger."""
    records, totals = {}, Counter()
    for item, record in active_records(ROOT):
        if isinstance(record.get("songEditor"), dict):
            continue
        edits = propose(record)
        if not edits:
            continue
        after = apply_edits(record["body"], edits)
        records[item["file"]] = {"file": item["file"], "route": record["route"],
                                 "beforeSha256": digest(record["body"]), "afterSha256": digest(after), "edits": edits}
        totals.update((edit["base"], edit["hanri"]) for edit in edits)
        if apply:
            record["body"] = after
            record.setdefault("orthography", {})["aiMaiAudit"] = LEDGER
            (ROOT / item["file"]).write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    ledger = {"project": "Hanri for 애 and 매 (애 → 愛, 매 → 勿)", "date": "2026-12-26", "spellings": SPELLINGS,
              "scope": "Songs and stories in mixed writing; readings, neutral domains, headings and pure-Hangul texts preserved",
              "changes": [{"base": base, "hanri": hanri, "count": count} for (base, hanri), count in totals.items()],
              "records": records}
    if apply:
        (ROOT / LEDGER).write_text(json.dumps(ledger, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return ledger


def structured_songs(apply):
    """Songs with a Song Editor source: convert the source and re-render through the editor."""
    service, report = WebsiteEditorService(ROOT), []
    for path in sorted((service.content / "songs").glob("*.json")):
        record = json.loads(path.read_text(encoding="utf-8"))
        editor = record.get("songEditor")
        if not isinstance(editor, dict):
            continue
        if not any(convert_source(item.get("text") or "") != (item.get("text") or "") for item in editor["lyrics"]):
            continue
        relative = path.relative_to(ROOT).as_posix()
        loaded = service.song_editor_song(relative)
        draft = loaded["draft"]
        unchanged = service.render_song_draft(dict(draft), existing_route=record["route"])["body"]
        new = dict(draft)
        new["lyrics"] = [dict(item, text=convert_source(item["text"])) if item.get("text") else item
                         for item in draft["lyrics"]]
        rendered = service.render_song_draft(dict(new), existing_route=record["route"])
        report.append({"file": relative,
                       "places": sum(a["text"].count("[愛애") + a["text"].count("[勿매") -
                                     b["text"].count("[愛애") - b["text"].count("[勿매")
                                     for a, b in zip(new["lyrics"], draft["lyrics"]) if a.get("text")),
                       "rendererDrift": unchanged.rstrip() != record["body"].rstrip(),
                       "routeKept": rendered["route"] == record["route"],
                       "lomariKept": lomari(rendered["body"]) == lomari(unchanged)})
        if apply and report[-1]["rendererDrift"]:
            # The stored page only differs from its editor source in how accents are encoded.
            # Change just the lines with 애/매, so nothing else on the page moves.
            stored, before, after = (text.splitlines() for text in (record["body"], unchanged, rendered["body"]))
            same = [unicodedata.normalize("NFC", line) for line in stored] == [unicodedata.normalize("NFC", line) for line in before]
            if not same or len(before) != len(after):
                raise ValueError(f"{relative}: the page differs from its editor source; convert it by hand")
            tail = record["body"][len(record["body"].rstrip("\n")):]
            record["body"] = "\n".join(kept if was == now else now
                                       for kept, was, now in zip(stored, before, after)).rstrip("\n") + tail
            editor["lyrics"] = [dict(item, text=convert_source(item["text"])) if item.get("text") else item
                                for item in editor["lyrics"]]
            record["sourceSha256"] = hashlib.sha256(record["body"].encode("utf-8")).hexdigest()
            path.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        elif apply:
            urls, manifest = service._song_support_files()
            service.save_song(relative, loaded["revision"], file_digest(urls.read_bytes()),
                              file_digest(manifest.read_bytes()), new)
    return report


def lomari(body):
    return re.findall(r'<span class="lyric-lomari[^"]*">(.*?)</span>', body, re.S)


def stories(apply):
    report = {}
    for source_path in sorted((ROOT / "content/stories").glob("*.story.json")):
        html_path = source_path.with_suffix(".html")
        source = json.loads(source_path.read_text(encoding="utf-8"))
        stored = html_path.read_text(encoding="utf-8")
        if (render_story_source(source) != stored and
                source.get("renderedHtmlSha256") != hashlib.sha256(stored.encode("utf-8")).hexdigest()):
            raise ValueError(f"{html_path.name} was edited by hand; not touching it")
        count = 0
        for block in source["blocks"]:
            if block.get("kind") == "html":
                # Every story use runs straight into the next word, so the reading takes a hyphen.
                block["html"], n = STORY_RUBY.subn(
                    lambda m: f"<ruby>{SPELLINGS[m[1]]}<rt>{m[1]}{m[2].translate(UPPER)}-</rt></ruby>", block["html"])
                count += n
            elif block.get("kind") == "tli" and re.search("[애매]", block.get("text", "")):
                raise ValueError(f"{source_path.name}: typed 애/매 needs review")
        if not count:
            continue
        rendered = render_story_source(source)
        report[source_path.name] = count
        if apply:
            source["renderedHtmlSha256"] = hashlib.sha256(rendered.encode("utf-8")).hexdigest()
            source_path.write_text(json.dumps(source, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            html_path.write_text(rendered, encoding="utf-8")
    return report


def check():
    ledger = json.loads((ROOT / LEDGER).read_text(encoding="utf-8"))
    for file, entry in ledger["records"].items():
        body = json.loads((ROOT / file).read_text(encoding="utf-8"))["body"]
        if digest(body) != entry["afterSha256"]:
            raise ValueError("Content differs from the reviewed patch: " + file)
        inverse, shift = [], 0
        for edit in entry["edits"]:
            start = edit["start"] + shift
            inverse.append({"start": start, "end": start + len(edit["after"]), "before": edit["after"], "after": edit["before"]})
            shift += len(edit["after"]) - len(edit["before"])
        if digest(apply_edits(body, inverse)) != entry["beforeSha256"]:
            raise ValueError("Cannot recover the earlier text: " + file)
    print("Verified", len(ledger["records"]), "reversible page patches")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if args.check:
        return check()
    if args.apply and (ROOT / LEDGER).exists():
        raise ValueError("Refusing to overwrite the reviewed ledger")
    ledger = legacy_pages(args.apply)
    result = {"legacy": {file: len(entry["edits"]) for file, entry in ledger["records"].items()},
              "changes": ledger["changes"], "structured": structured_songs(args.apply), "stories": stories(args.apply)}
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
