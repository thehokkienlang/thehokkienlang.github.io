"""Build the character-scoped Noto Sans JP subset for Hanri that Noto Sans TC lacks and
whose Japanese shape matches Taiwan's MOE dictionary (assets/fonts/README.md).

    python -I tools/subset_jp_hanri.py NotoSansJP-VF.ttf

Writes the web and desktop fonts, and adds the same glyphs to the TLI Windows font.
"""
import argparse
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
from subset_content_fallbacks import subset_font  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
FONTS = ROOT / "assets" / "fonts"
WINDOWS_FONT = ROOT / "windows" / "fonts" / "tli-windows-v3.ttf"
CHARACTERS = "勥"
FAMILY = "TLI Hanri JP v1"


def add_to(font: TTFont, source_path: Path, weight: int) -> None:
    """Put the glyphs, at the candidate window's weight, into the Windows font."""
    source = instantiateVariableFont(TTFont(source_path), {"wght": weight})
    order = font.getGlyphOrder()
    for character in CHARACTERS:
        code = ord(character)
        name = source.getBestCmap()[code]
        target = font.getBestCmap().get(code, f"jp.uni{code:04X}")
        glyph = source["glyf"][name]
        if glyph.isComposite():
            raise SystemExit(f"U+{code:04X} is a composite glyph, which is not handled.")
        if hasattr(glyph, "program"):
            glyph.removeHinting()
        font["glyf"][target] = glyph
        font["hmtx"][target] = source["hmtx"][name]
        if target not in order:
            order = [*order, target]
            font.setGlyphOrder(order)
            font["glyf"].glyphOrder = order
        for table in font["cmap"].tables:
            if table.isUnicode() and (code <= 0xFFFF or table.format == 12):
                table.cmap[code] = target
    notice = source["name"].getDebugName(0)
    for record in font["name"].names:
        if record.nameID == 0 and notice not in record.toUnicode():
            record.string = record.toUnicode() + " | " + notice


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("jp_source", type=Path)
    source = parser.parse_args().jp_source
    points = {0x20, *map(ord, CHARACTERS)}
    for weight, suffix in ((400, ""), (700, "-bold")):
        subset_font(source, points, FAMILY + suffix, FONTS / f"tli-hanri-jp-v1{suffix}.woff2", {"wght": weight})
    desktop = TTFont(FONTS / "tli-hanri-jp-v1.woff2", recalcTimestamp=False)
    desktop.flavor = None
    desktop.save(FONTS / "tli-hanri-jp-v1.ttf")
    windows = TTFont(WINDOWS_FONT, recalcTimestamp=False)
    add_to(windows, source, windows["OS/2"].usWeightClass)
    windows.save(WINDOWS_FONT)


if __name__ == "__main__":
    main()
