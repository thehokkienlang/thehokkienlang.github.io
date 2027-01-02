"""Make the fonts of the game's world map: Caudex for the English, LXGW WenKai TC for the Hanri of the places.

    python -X utf8 tools/subset_map_fonts.py <unpacked @fontsource/caudex> <unpacked @fontsource/lxgw-wenkai-tc>

Run it again when a place on the map gets a character that isn't in the font yet (a test says so). Needs fonttools and brotli.
"""
import io
import re
import sys
from pathlib import Path

from fontTools import merge, subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
LATIN = {*range(0x20, 0x7F), *range(0xA0, 0x180), 0x2018, 0x2019, 0x201C, 0x201D, 0x2013, 0x2014, 0x2026}


def map_hanri():
    source = (ROOT / "apps/pasar/dialogue.txt").read_text(encoding="utf-8")
    lines = re.findall(r"^\[(?:place\.\w+|sign\.clinic)\].*\nHokkien: (.*)$", source, re.M)
    return {ord(letter) for line in lines for letter in line if "㐀" <= letter <= "鿿"}


def make(files, wanted, family, style, target):
    parts = []
    for path in files:
        font = TTFont(path)
        have = wanted & set(font.getBestCmap())
        if not have:
            continue
        wanted -= have
        options = subset.Options(hinting=False, layout_features=["kern", "mark", "ccmp"], name_IDs=["*"])
        tool = subset.Subsetter(options)
        tool.populate(unicodes=have)
        tool.subset(font)
        font.flavor = None
        part = io.BytesIO()
        font.save(part)
        part.seek(0)
        parts.append(part)
    font = merge.Merger().merge(parts) if len(parts) > 1 else TTFont(parts[0])
    for record in font["name"].names:
        text = {1: family, 2: style, 3: f"{family} {style} v1", 4: f"{family} {style}", 6: f"{family} {style}".replace(" ", ""), 16: family, 17: style}.get(record.nameID)
        if text:
            record.string = text
    font.flavor = "woff2"
    font.save(ROOT / "assets/fonts" / target)
    print(target, (ROOT / "assets/fonts" / target).stat().st_size, "bytes; missing:", "".join(map(chr, sorted(wanted))) or "none")


if __name__ == "__main__":
    caudex, wenkai = (Path(name) / "files" for name in sys.argv[1:3])
    for weight, style in ((400, "Regular"), (700, "Bold")):
        make(sorted(caudex.glob(f"caudex-latin*-{weight}-normal.woff2")), set(LATIN), "TLI Map Latin", style, f"tli-map-latin-{style.lower()}-v1.woff2")
    make(sorted(wenkai.glob("*-700-normal.woff2")), map_hanri(), "TLI Map Hanri", "Bold", "tli-map-hanri-v1.woff2")
