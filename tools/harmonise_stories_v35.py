"""Apply the author-requested v3.5 Hanri assignment (곻 → 閣) to story sources.

Hand-written HTML blocks swap the bare 곻 ruby for a 閣 ruby that keeps the
authored reading; typed (TLI) blocks write 閣 and take the reading from the
dictionary. The shared .story.html is then re-rendered from its source.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path

from story_source import render_story_source

ROOT = Path(__file__).resolve().parents[1]
BARE = re.compile(r"<ruby>곻<rt>ꞈ</rt></ruby>")
HANRI = "<ruby>閣<rt>곻ˆ-</rt></ruby>"  # every story use runs straight into the next word


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    report = {}
    for source_path in sorted((ROOT / "content/stories").glob("*.story.json")):
        html_path = source_path.with_suffix(".html")
        source = json.loads(source_path.read_text(encoding="utf-8"))
        stored = html_path.read_text(encoding="utf-8")
        # The dictionary sync retires the 곻 entry, so typed text with 곻 may already render
        # differently; only refuse HTML that was edited by hand after its last rendering.
        if (render_story_source(source) != stored and
                source.get("renderedHtmlSha256") != hashlib.sha256(stored.encode("utf-8")).hexdigest()):
            raise ValueError(f"{html_path.name} was edited by hand; not touching it")
        count = 0
        for block in source["blocks"]:
            if block.get("kind") == "html":
                block["html"], n = BARE.subn(HANRI, block["html"])
                count += n
            elif block.get("kind") == "tli" and "곻" in block.get("text", ""):
                count += block["text"].count("곻")
                block["text"] = block["text"].replace("곻", "閣")
        if not count:
            continue
        rendered = render_story_source(source)
        report[source_path.name] = count
        if args.apply:
            source["renderedHtmlSha256"] = hashlib.sha256(rendered.encode("utf-8")).hexdigest()
            source_path.write_text(json.dumps(source, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            html_path.write_text(rendered, encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
