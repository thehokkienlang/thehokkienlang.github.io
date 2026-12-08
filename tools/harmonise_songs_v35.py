"""Apply the author-requested v3.5 Hanri assignment (곻 → 閣) to structured songs.

Structured songs keep their source in songEditor; the body is re-rendered from it
through the song editor, so readings, tone marks and routes stay as authored.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path

from website_editor_service import WebsiteEditorService, digest

ROOT = Path(__file__).resolve().parents[1]
TOKEN = re.compile(r"(\[[^\]]*\])|곻([0-9ˆˋˊˉꞈˎˏˍ`\-]*)")


def convert_source(text: str) -> str:
    """Write bare 곻 (with its tone) as [閣곻…]; bracketed Hanri is left alone."""
    return TOKEN.sub(lambda m: m.group(1) or f"[閣곻{m.group(2)}]", text)


def convert_title(text: str) -> str:
    return re.sub(r"곻[ˆˋˊˉꞈˎˏˍ`]?", "閣", text)


def targets(service):
    for path in sorted((service.content / "songs").glob("*.json")):
        record = json.loads(path.read_text(encoding="utf-8"))
        editor = record.get("songEditor")
        if isinstance(editor, dict) and "곻" in json.dumps(editor, ensure_ascii=False):
            yield path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    service = WebsiteEditorService(ROOT)
    report = []
    for path in targets(service):
        relative = path.relative_to(ROOT).as_posix()
        loaded = service.song_editor_song(relative)
        record = json.loads(path.read_text(encoding="utf-8"))
        draft = loaded["draft"]
        unchanged = service.render_song_draft(dict(draft), existing_route=record["route"])["body"]
        drift = unchanged.rstrip() != record["body"].rstrip()
        new = dict(draft)
        new["title"] = convert_title(draft["title"])
        new["titleSource"] = convert_source(draft.get("titleSource", ""))
        new["titleTliRuby"] = ""
        new["lyrics"] = [dict(item, text=convert_source(item["text"])) if item.get("text") else item
                         for item in draft["lyrics"]]
        rendered = service.render_song_draft(dict(new), existing_route=record["route"])
        count = sum(item.get("text", "").count("곻") for item in draft["lyrics"])
        report.append({"file": relative, "lines": count, "title": [draft["title"], new["title"]],
                       "rendererDrift": drift, "routeKept": rendered["route"] == record["route"]})
        if args.apply and drift:
            # The stored page already differs from what its editor source renders, so a full
            # re-render would change more than 곻. Swap only the 곻 ruby for the 閣 ruby the
            # editor renders, and update the editor source to match.
            converter = service._tone_marker()
            old_ruby = re.compile(r"<ruby>곻<rt>[^<]*</rt></ruby>")
            body = record["body"]
            for item, changed in zip(draft["lyrics"], new["lyrics"]):
                if "곻" not in item.get("text", ""):
                    continue
                markup = converter.convert_hangul_to_html(changed["text"], "song", song_grey=changed["grey"])["html"]
                for ruby in re.findall(r"<ruby\b[^>]*>閣<rt\b[^>]*>[^<]*</rt></ruby>", markup):
                    # Keep the tone the page already shows (ꞈ above bare 곻 is ˆ in a reading).
                    shown = re.sub(r">곻[^<]*</rt>", ">곻ˆ-</rt>", ruby)
                    body, n = old_ruby.subn(lambda _m: shown, body, count=1)
                    assert n == 1, relative
            record["body"] = body
            record["title"] = new["title"]
            editor = dict(record["songEditor"])
            editor["title"], editor["titleSource"] = new["title"], new["titleSource"]
            editor["lyrics"] = [dict(item, text=convert_source(item["text"])) if item.get("text") else item
                                for item in editor["lyrics"]]
            record["songEditor"] = editor
            record["sourceSha256"] = hashlib.sha256(body.encode("utf-8")).hexdigest()
            path.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        elif args.apply:
            urls, manifest = service._song_support_files()
            service.save_song(relative, loaded["revision"], digest(urls.read_bytes()),
                              digest(manifest.read_bytes()), new)
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
