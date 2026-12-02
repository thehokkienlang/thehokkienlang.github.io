"""The Windows candidate window draws with one font, so that font needs every character.

A failure after a dictionary update means the TLI Windows font must be rebuilt:
python -X utf8 tools/build_windows_ime_font.py (windows/fonts/README.md).
"""

from pathlib import Path
import sys
import unittest

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from build_windows_ime_font import FAMILY, OUTPUT, dictionary_characters  # noqa: E402


class WindowsCandidateFontTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.font = TTFont(OUTPUT, lazy=True)
        cls.cmap = set(cls.font.getBestCmap())

    @classmethod
    def tearDownClass(cls):
        cls.font.close()

    def assert_covers(self, points):
        missing = sorted(set(points) - self.cmap)
        self.assertEqual([f"U+{code:04X}" for code in missing[:20]], [], f"{len(missing)} missing")

    def test_every_dictionary_character(self):
        self.assert_covers(dictionary_characters())

    def test_every_hangul_syllable_jamo_tone_mark_and_row_number(self):
        self.assert_covers(range(0xAC00, 0xD7A4))
        self.assert_covers(range(0x1100, 0x1200))
        self.assert_covers(range(0x3131, 0x318F))
        self.assert_covers(map(ord, "ˆˋˊˉꞈˎˏˍ’123456789. "))

    def test_gdi_can_use_it_and_it_is_not_labelled_korean(self):
        self.assertIn("glyf", self.font)
        self.assertNotIn("fvar", self.font)
        self.assertNotIn("meta", self.font)
        self.assertEqual(self.font["name"].getDebugName(1), FAMILY)
        os2 = self.font["OS/2"]
        # As heavy as a choice in the web menu (.candidate-hanri, 800).
        self.assertEqual(os2.usWeightClass, 800)
        # DEFAULT_GUI_FONT, which PIME copies, asks for the Latin 1 character set.
        self.assertTrue(os2.ulCodePageRange1 & 1)
        self.assertFalse(os2.ulCodePageRange1 & (1 << 19 | 1 << 21), "a Korean code page")

    def test_old_style_syllables_can_join(self):
        features = {record.FeatureTag for record in self.font["GSUB"].table.FeatureList.FeatureRecord}
        self.assertLessEqual({"ljmo", "vjmo", "tjmo"}, features)

    def test_licences_travel_with_it(self):
        names = self.font["name"]
        self.assertIn("SIL Open Font License", names.getDebugName(13))
        self.assertIn("Adobe", names.getDebugName(0))
        self.assertIn("Noto Project Authors", names.getDebugName(0))
        build = (ROOT / "windows" / "build.ps1").read_text(encoding="utf-8")
        for name in (OUTPUT.name, "OFL.txt", "OFL-NotoSans.txt", "OFL-NotoSansKR.txt"):
            self.assertIn(name, build)


if __name__ == "__main__":
    unittest.main()
