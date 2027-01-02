"""Build the TLI Windows font, the Windows input method's candidate-window font.

    python -X utf8 tools/build_windows_ime_font.py

PIME's candidate window draws with a single GDI font, so one font has to hold Taiwanese
Hanri, Hangul that joins old-style syllables, and the tone marks
(docs/windows-pime-ime-plan.md, P3 and D12):

- every Hanri of Noto Sans TC, in its Taiwanese shapes;
- the dictionary Hanri it lacks: from TLI Menu Hanri (Plangothic) where that has them, and
  from Noto Sans SC for the rest;
- Hangul syllables, conjoining and compatibility jamo, with the ljmo/vjmo/tjmo joining
  rules, from Noto Sans KR;
- Latin, the tone marks and ’ from Noto Sans;
- the Hanri whose Noto Sans JP shape is used (tools/subset_jp_hanri.py);
- then yesieung (ᅌ, ㆁ) redrawn with TLI's hook, by tools/hook_yesieung_font.py.

It is one static TrueType font, renamed, with the source copyright notices kept. Its weight is
the web candidate menu's (shared/web-ime-menu.css): choices there are 800, so Hanri and Hangul
are 800 here, and Latin is Noto Sans Bold (700). The window asks GDI for a normal weight and
gets this, the family's only face, so it never thickens it further.
Rebuild it when tests/test_dictionary_windows_font.py reports a dictionary character it
lacks. The sources are the Noto fonts installed with Windows 11; windows/fonts/README.md
records their hashes. Needs fontTools (requirements-dev.txt).
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import sys
from pathlib import Path

from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from subset_jp_hanri import CHARACTERS as JP_CHARACTERS, add_to as add_jp_glyphs  # noqa: E402
FAMILY = "TLI Windows"
OUTPUT = ROOT / "windows" / "fonts" / "tli-windows-v3.ttf"
# The web menu's weight for a choice (.candidate-hanri, 800).
WEIGHT = 800
DICTIONARY = ROOT / "public" / "data" / "hokkien-hanri-dict.json"
WINDOWS_FONTS = Path(r"C:\Windows\Fonts")

HAN_BLOCKS = ((0x2E80, 0x2FDF), (0x3005, 0x3007), (0x3400, 0x4DBF), (0x4E00, 0x9FFF),
              (0xF900, 0xFAFF), (0x20000, 0x3FFFF))
HANGUL_BLOCKS = ((0x1100, 0x11FF), (0x3130, 0x318F), (0xA960, 0xA97F), (0xAC00, 0xD7FF))
# Western text and every TLI tone mark, upper (ˆˋˊˉ) and lower (ꞈˎˏˍ).
LATIN_BLOCKS = ((0x0020, 0x007E), (0x00A0, 0x036F), (0x1E00, 0x1EFF), (0x2018, 0x2019),
                (0x201C, 0x201D), (0xA700, 0xA7FF))
# Tables GDI does not need here, and that would stop the merge or mislabel the font.
DROPPED_TABLES = ("vhea", "vmtx", "VORG", "BASE", "DSIG", "STAT", "meta", "HVAR", "MVAR", "avar")
# Windows' vertical metrics for the Noto CJK fonts, so rows fit Hanri, Hangul and marks.
ASCENT, DESCENT = 1160, 288
# OS/2 code pages: Latin 1 and Traditional Chinese Big5. Not Korean (bits 19 and 21).
CODE_PAGES = (1 << 0) | (1 << 20)


def within(code: int, blocks) -> bool:
    return any(first <= code <= last for first, last in blocks)


def cmap_of(path: Path) -> set[int]:
    with TTFont(path, lazy=True) as font:
        return set(font.getBestCmap())


def dictionary_characters(path: Path = DICTIONARY) -> set[int]:
    """Every non-ASCII character a candidate row can show."""
    if not path.is_file():
        raise SystemExit(f"Missing {path}: run tools/build_dictionary_json.py first.")
    entries = json.loads(path.read_text(encoding="utf-8"))["entries"]
    return {ord(char) for entry in entries if entry.get("active", True)
            for key in ("hanri", "reading", "readingBase")
            for char in str(entry.get(key, "")) if ord(char) > 0x7F}


def part(source: Path, points: set[int], layout_features: list[str]) -> io.BytesIO:
    """A static subset of `source` at WEIGHT, ready to merge."""
    font = TTFont(source, recalcTimestamp=False)
    if "glyf" not in font:
        raise SystemExit(f"{source.name} has no TrueType outlines, which GDI needs.")
    options = subset.Options()
    options.layout_features = layout_features
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.hinting = False
    options.recalc_timestamp = False
    options.drop_tables += list(DROPPED_TABLES)
    if not layout_features:
        options.drop_tables += ["GSUB", "GPOS", "GDEF"]
    job = subset.Subsetter(options=options)
    job.populate(unicodes=points)
    job.subset(font)
    if "fvar" in font:
        font = instantiateVariableFont(font, {"wght": WEIGHT})
    for tag in DROPPED_TABLES:
        if tag in font:
            del font[tag]
    # One OS/2 version for every part, so that the merger can combine them.
    os2 = font["OS/2"]
    os2.version = 4
    for field in ("sxHeight", "sCapHeight", "usDefaultChar", "usBreakChar", "usMaxContext",
                  "ulCodePageRange1", "ulCodePageRange2"):
        if not hasattr(os2, field):
            setattr(os2, field, 32 if field == "usBreakChar" else 0)
    stream = io.BytesIO()
    font.flavor = None
    font.save(stream)
    stream.seek(0)
    return stream


def build(arguments) -> None:
    sources = {
        "Noto Sans TC": arguments.tc,
        "TLI Menu Hanri": arguments.menu,
        "Noto Sans SC": arguments.sc,
        "Noto Sans": arguments.latin,
        "Noto Sans KR": arguments.kr,
        "Noto Sans JP": arguments.jp,
    }
    for name, path in sources.items():
        if not path.is_file():
            raise SystemExit(f"Missing the {name} source: {path}")
    needed = dictionary_characters()
    maps = {name: cmap_of(path) for name, path in sources.items()}

    latin = {code for code in maps["Noto Sans"] if within(code, LATIN_BLOCKS)}
    hangul = {code for code in maps["Noto Sans KR"] if within(code, HANGUL_BLOCKS)}
    hanri = {code for code in maps["Noto Sans TC"] if within(code, HAN_BLOCKS)}
    # Chinese punctuation and full-width forms keep their Chinese shapes.
    punctuation = {code for code in maps["Noto Sans TC"]
                   if within(code, ((0x2000, 0x206F), (0x2460, 0x24FF), (0x3000, 0x303F),
                                    (0xFF00, 0xFFEF)))} - latin - hanri
    missing = {code for code in needed if within(code, HAN_BLOCKS)} - hanri
    from_menu = missing & maps["TLI Menu Hanri"]
    from_sc = (missing - from_menu) & maps["Noto Sans SC"]
    chosen = (
        ("Noto Sans TC", hanri | punctuation, []),
        ("TLI Menu Hanri", from_menu, []),
        ("Noto Sans SC", from_sc, []),
        ("Noto Sans", latin, []),
        ("Noto Sans KR", hangul, ["ccmp", "ljmo", "vjmo", "tjmo", "calt", "clig", "liga"]),
    )
    covered = set().union(*(points for _, points, _ in chosen)) | {ord(c) for c in JP_CHARACTERS}
    uncovered = needed - covered
    if uncovered:
        raise SystemExit("No source has: " + " ".join(f"U+{code:04X}" for code in sorted(uncovered)))

    parts, notices = [], []
    for name, points, features in chosen:
        if not points:
            continue
        print(f"{name}: {len(points)} characters")
        with TTFont(sources[name], lazy=True) as font:
            notice = font["name"].getDebugName(0)
        if notice and notice not in notices:
            notices.append(notice)
        parts.append(part(sources[name], points, features))
    if from_menu:
        notices.append("Plangothic glyphs through TLI Menu Hanri; see OFL.txt.")

    font = Merger().merge(parts)
    # TLI's yesieung, with its hook (tools/hook_yesieung_font.py).
    from hook_yesieung_font import hook_font
    print("Yesieung:", hook_font(font))
    add_jp_glyphs(font, arguments.jp, WEIGHT)
    rename(font, notices)
    os2 = font["OS/2"]
    os2.usWeightClass = WEIGHT
    os2.fsSelection = (os2.fsSelection & ~0x21) | 0x40  # the family's only face, so GDI never makes it bolder
    os2.usWinAscent, os2.usWinDescent = ASCENT, DESCENT
    os2.ulCodePageRange1, os2.ulCodePageRange2 = CODE_PAGES, 0
    os2.recalcUnicodeRanges(font)
    font["hhea"].ascent, font["hhea"].descent, font["hhea"].lineGap = ASCENT, -DESCENT, 0
    font["head"].macStyle = 0
    font.recalcTimestamp = False
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    font.save(OUTPUT)

    absent = needed - cmap_of(OUTPUT)
    if absent:
        raise SystemExit("Built font lacks: " + " ".join(f"U+{code:04X}" for code in sorted(absent)))
    with TTFont(OUTPUT, lazy=True) as built:
        glyphs = built["maxp"].numGlyphs
    print(f"{OUTPUT.name}: {OUTPUT.stat().st_size / 1e6:.1f} MB, {glyphs} glyphs, "
          f"from Menu Hanri: {''.join(map(chr, sorted(from_menu)))}, "
          f"from Noto Sans SC: {''.join(map(chr, sorted(from_sc)))}")
    for name, path in sources.items():
        print(f"  {name}: {hashlib.sha256(path.read_bytes()).hexdigest()}")


def rename(font: TTFont, notices: list[str]) -> None:
    table = font["name"]
    table.names = []
    values = {
        0: " | ".join(notices),
        1: FAMILY,
        2: "Regular",
        3: "TLI Windows v3",
        4: FAMILY,
        5: "Version 3.000",
        6: "TLIWindows-Regular",
        10: "Noto Sans TC, SC, KR and Noto Sans subsets, with Plangothic glyphs, merged for the "
            "Tangliengim Windows input method. Modified from the originals and renamed.",
        13: "This Font Software is licensed under the SIL Open Font License, Version 1.1.",
        14: "https://openfontlicense.org",
    }
    for name_id, value in values.items():
        table.setName(value, name_id, 3, 1, 0x409)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tc", type=Path, default=WINDOWS_FONTS / "NotoSansTC-VF.ttf")
    parser.add_argument("--sc", type=Path, default=WINDOWS_FONTS / "NotoSansSC-VF.ttf")
    parser.add_argument("--kr", type=Path, default=WINDOWS_FONTS / "NotoSansKR-VF.ttf")
    parser.add_argument("--jp", type=Path, default=WINDOWS_FONTS / "NotoSansJP-VF.ttf")
    parser.add_argument("--latin", type=Path, default=WINDOWS_FONTS / "NotoSans-Bold.ttf")
    parser.add_argument("--menu", type=Path, default=ROOT / "assets" / "fonts" / "tli-menu-hanri-v1.ttf")
    build(parser.parse_args())


if __name__ == "__main__":
    main()
