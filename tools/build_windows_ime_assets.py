"""Rebuild the Windows input method's checked-in assets, on a Windows 11 machine.

    python -X utf8 tools/build_windows_ime_assets.py [--icons-only]

windows-font-coverage.json lists the Hanri that base Windows 11 fonts can draw. It depends
on Windows, not on the dictionary, so a Hanri added to the dictionary later is still checked
against it (docs/windows-pime-ime-plan.md, S8).

The icons are 당 for TLI mode and A for English, drawn as Windows' own Korean keyboard draws
its 한 and A: the letter alone in Malgun Gothic, black for a light taskbar and white for a dark
one ("-on-dark", which TLI's build of PIME picks on a dark taskbar: pime-fork patch 0004).
Each size is drawn at that size, so the small ones stay sharp. Needs fontTools
(requirements-dev.txt) and Pillow.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from fontTools.ttLib import TTCollection, TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "windows" / "pime" / "tli"
FONTS = Path(r"C:\Windows\Fonts")
# Installed with every Windows 11. Optional supplemental fonts (MingLiU, SimHei, Meiryo and
# the like) are left out: a user may not have them.
BASE_FONTS = (
    "msjh.ttc", "msyh.ttc", "simsun.ttc", "simsunb.ttf", "SimsunExtG.ttf", "mingliub.ttc",
    "msgothic.ttc", "YuGothR.ttc", "malgun.ttf", "segoeui.ttf", "seguisym.ttf", "seguihis.ttf",
)
HAN_BLOCKS = (
    (0x2E80, 0x2FDF), (0x3005, 0x3007), (0x3400, 0x4DBF), (0x4E00, 0x9FFF),
    (0xF900, 0xFAFF), (0x20000, 0x3FFFF),
)
ICON_SIZES = (16, 20, 24, 32, 40, 48, 64)


def covered_code_points() -> set[int]:
    covered: set[int] = set()
    for name in BASE_FONTS:
        path = FONTS / name
        if not path.is_file():
            raise SystemExit(f"Missing base Windows 11 font: {path}")
        fonts = TTCollection(path).fonts if path.suffix.lower() == ".ttc" else [TTFont(path, lazy=True)]
        for font in fonts:
            for table in font["cmap"].tables:
                if table.isUnicode():
                    covered.update(table.cmap)
    return covered


def han_ranges(covered: set[int]) -> list[list[int]]:
    ranges: list[list[int]] = []
    for code in sorted(covered):
        if not any(first <= code <= last for first, last in HAN_BLOCKS):
            continue
        if ranges and code == ranges[-1][1] + 1:
            ranges[-1][1] = code
        else:
            ranges.append([code, code])
    return ranges


def write_coverage() -> None:
    ranges = han_ranges(covered_code_points())
    payload = {"about": "Hanri drawn by base Windows 11 fonts; tools/build_windows_ime_assets.py",
               "fonts": list(BASE_FONTS), "ranges": ranges}
    (OUTPUT / "windows-font-coverage.json").write_text(
        json.dumps(payload, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    print(f"windows-font-coverage.json: {len(ranges)} ranges")


ICON_COLOURS = {"": "#1b1b1b", "-on-dark": "#ffffff"}


def text_icon(text: str, font_file: str, size: int, colour: str, ink: float) -> Image.Image:
    """The letter alone, as large as fits `ink` of the height, centred on whole pixels."""
    best = None
    for px in range(4, size * 2):
        font = ImageFont.truetype(str(FONTS / font_file), px)
        left, top, right, bottom = font.getbbox(text)
        if bottom - top <= round(size * ink) and right - left <= size:
            best = (font, (left, top, right, bottom))
    font, (left, top, right, bottom) = best
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    position = (round((size - (right - left)) / 2) - left, round((size - (bottom - top)) / 2) - top)
    ImageDraw.Draw(image).text(position, text, font=font, fill=colour)
    return image


def write_icon(name: str, text: str, font_file: str, ink: float) -> None:
    for suffix, colour in ICON_COLOURS.items():
        images = [text_icon(text, font_file, size, colour, ink) for size in ICON_SIZES]
        largest = images[-1]
        file = f"{name}{suffix}.ico"
        largest.save(OUTPUT / file, sizes=[(size, size) for size in ICON_SIZES], append_images=images[:-1])
        print(file)


def main() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    if "--icons-only" not in sys.argv[1:]:
        write_coverage()
    write_icon("icon", "당", "malgun.ttf", 0.78)
    write_icon("mode-latin", "A", "malgun.ttf", 0.70)


if __name__ == "__main__":
    main()
