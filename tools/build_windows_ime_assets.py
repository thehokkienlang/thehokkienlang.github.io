"""Rebuild the Windows input method's checked-in assets, on a Windows 11 machine.

    python -X utf8 tools/build_windows_ime_assets.py [--icons-only]

windows-font-coverage.json lists the Hanri that base Windows 11 fonts can draw. It depends
on Windows, not on the dictionary, so a Hanri added to the dictionary later is still checked
against it (docs/windows-pime-ime-plan.md, S8).

The icons are 당 for TLI mode and A for English, drawn as Windows draws its Korean keyboard's
한 in the keyboard list: the letter alone in Malgun Gothic regular, by Windows' own text
renderer (GDI, smooth grey edges), at the size where 한 fills 19 of 20 pixels. Each size is
drawn at that size. Black for a light theme, white for a dark one ("-on-dark"): TLI's build of
PIME picks it on a dark taskbar (pime-fork patch 0004), and the installer registers it for the
keyboard list when Windows is dark at install time. Needs fontTools
(requirements-dev.txt) and Pillow.
"""
from __future__ import annotations

import ctypes
import json
import sys
from ctypes import wintypes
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


class _LOGFONTW(ctypes.Structure):
    _fields_ = [("lfHeight", wintypes.LONG), ("lfWidth", wintypes.LONG), ("lfEscapement", wintypes.LONG),
                ("lfOrientation", wintypes.LONG), ("lfWeight", wintypes.LONG)] +                [(name, wintypes.BYTE) for name in ("lfItalic", "lfUnderline", "lfStrikeOut", "lfCharSet",
                "lfOutPrecision", "lfClipPrecision", "lfQuality", "lfPitchAndFamily")] +                [("lfFaceName", wintypes.WCHAR * 32)]


class _BITMAPINFOHEADER(ctypes.Structure):
    _fields_ = [("biSize", wintypes.DWORD), ("biWidth", wintypes.LONG), ("biHeight", wintypes.LONG),
                ("biPlanes", wintypes.WORD), ("biBitCount", wintypes.WORD), ("biCompression", wintypes.DWORD),
                ("biSizeImage", wintypes.DWORD), ("biXPelsPerMeter", wintypes.LONG),
                ("biYPelsPerMeter", wintypes.LONG), ("biClrUsed", wintypes.DWORD), ("biClrImportant", wintypes.DWORD)]


def _gdi():
    gdi = ctypes.WinDLL("gdi32")
    void = ctypes.c_void_p
    for name, result, arguments in (
        ("CreateCompatibleDC", void, [void]),
        ("CreateDIBSection", void, [void, void, wintypes.UINT, ctypes.POINTER(void), void, wintypes.DWORD]),
        ("SelectObject", void, [void, void]), ("DeleteObject", wintypes.BOOL, [void]),
        ("DeleteDC", wintypes.BOOL, [void]), ("CreateFontIndirectW", void, [ctypes.POINTER(_LOGFONTW)]),
        ("ExtTextOutW", wintypes.BOOL, [void, ctypes.c_int, ctypes.c_int, wintypes.UINT, void,
                                        wintypes.LPCWSTR, wintypes.UINT, void]),
        ("SetTextColor", wintypes.DWORD, [void, wintypes.DWORD]), ("SetBkMode", ctypes.c_int, [void, ctypes.c_int]),
        ("GdiFlush", wintypes.BOOL, []),
    ):
        function = getattr(gdi, name)
        function.restype, function.argtypes = result, arguments
    return gdi


def glyph_mask(text: str, px: int) -> Image.Image:
    """`text` in Malgun Gothic regular at font height `px`, drawn by GDI with grey (not ClearType)
    smoothing, as a white-on-black mask."""
    gdi = _gdi()
    size = px * 2
    dc = gdi.CreateCompatibleDC(None)
    header = _BITMAPINFOHEADER(ctypes.sizeof(_BITMAPINFOHEADER), size, -size, 1, 32, 0, 0, 0, 0, 0, 0)
    bits = ctypes.c_void_p()
    bitmap = gdi.CreateDIBSection(dc, ctypes.byref(header), 0, ctypes.byref(bits), None, 0)
    gdi.SelectObject(dc, bitmap)
    spec = _LOGFONTW()
    spec.lfHeight, spec.lfWeight, spec.lfQuality, spec.lfFaceName = -px, 400, 4, "Malgun Gothic"  # ANTIALIASED_QUALITY
    font = gdi.CreateFontIndirectW(ctypes.byref(spec))
    gdi.SelectObject(dc, font)
    gdi.SetBkMode(dc, 1)
    gdi.SetTextColor(dc, 0xFFFFFF)
    gdi.ExtTextOutW(dc, px // 4, px // 4, 0, None, text, len(text), None)
    gdi.GdiFlush()
    raw = ctypes.string_at(bits, size * size * 4)
    gdi.DeleteObject(font)
    gdi.DeleteObject(bitmap)
    gdi.DeleteDC(dc)
    return Image.frombuffer("RGBA", (size, size), raw, "raw", "BGRA", 0, 1).convert("L")


def text_icon(text: str, size: int, colour: str, reference: str, fill: float) -> Image.Image:
    """`text` at the font size where `reference` fills `fill` of the square, centred on whole
    pixels."""
    px = 4
    for candidate in range(4, size * 2):
        box = glyph_mask(reference, candidate).getbbox()
        if box and max(box[2] - box[0], box[3] - box[1]) <= round(fill * size):
            px = candidate
    mask = glyph_mask(text, px)
    glyph = mask.crop(mask.getbbox())
    alpha = Image.new("L", (size, size), 0)
    alpha.paste(glyph, (round((size - glyph.width) / 2), round((size - glyph.height) / 2)))
    icon = Image.new("RGBA", (size, size), colour)
    icon.putalpha(alpha)
    return icon


def write_icon(name: str, text: str, reference: str, fill: float) -> None:
    for suffix, colour in ICON_COLOURS.items():
        images = [text_icon(text, size, colour, reference, fill) for size in ICON_SIZES]
        file = f"{name}{suffix}.ico"
        images[-1].save(OUTPUT / file, sizes=[(size, size) for size in ICON_SIZES], append_images=images[:-1])
        print(file)


def main() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    if "--icons-only" not in sys.argv[1:]:
        write_coverage()
    write_icon("icon", "당", "한", 0.95)
    write_icon("mode-latin", "A", "A", 0.85)


if __name__ == "__main__":
    main()
