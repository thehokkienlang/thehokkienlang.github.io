"""Rebuild the Windows input method's checked-in assets, on a Windows 11 machine.

    python -X utf8 tools/build_windows_ime_assets.py

windows-font-coverage.json lists the Hanri that base Windows 11 fonts can draw. It depends
on Windows, not on the dictionary, so a Hanri added to the dictionary later is still checked
against it (docs/windows-pime-ime-plan.md, S8). The icons are 閩 for TLI mode and A for
English. Needs fontTools (requirements-dev.txt) and Pillow.
"""
from __future__ import annotations

import json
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


def write_icon(name: str, text: str, font_file: str, background: str) -> None:
    size = 256
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((0, 0, size - 1, size - 1), radius=48, fill=background)
    font = ImageFont.truetype(str(FONTS / font_file), 200)
    left, top, right, bottom = draw.textbbox((0, 0), text, font=font)
    draw.text(((size - right - left) / 2, (size - bottom - top) / 2), text, font=font, fill="white")
    image.save(OUTPUT / name, sizes=[(edge, edge) for edge in ICON_SIZES])
    print(name)


def main() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    write_coverage()
    write_icon("icon.ico", "閩", "msjhbd.ttc", "#9b2226")
    write_icon("mode-latin.ico", "A", "segoeuib.ttf", "#4a4a4a")


if __name__ == "__main__":
    main()
