"""않 (final ㄶ), written only in 按呢, 按怎 and 按怎樣 (docs/anh-final.md)."""
import csv
import sys
import unicodedata
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "desktop"))

import hokkien_tone_marker_gui as lyrics  # noqa: E402
import tangliengim_engine as engine  # noqa: E402

WORDS = {"않1네1": "않1네1", "않1니1": "않1니1", "않1좔2": "않1좔2", "않1좔1율5": "않1좔4율5"}


class AnhFinalTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        with (ROOT / "data/hokkien_hanri_dict.tsv").open(encoding="utf-8", newline="") as source:
            cls.rows = {row["entry_id"]: row for row in csv.DictReader(source, delimiter="\t")}

    def test_singapore_keeps_the_high_tone(self) -> None:
        for taipei, singapore in WORDS.items():
            self.assertEqual(engine.taipei_sandhi_to_singapore(taipei), singapore, taipei)

    def test_it_romanises_as_nh_in_every_converter(self) -> None:
        self.assertEqual(engine.hangul_unit_to_lomari("않"), "anh")
        self.assertEqual(engine.LOMARI_SYLLABLE_MAP["anh"], "않")
        line = unicodedata.normalize("NFC", lyrics.auto_lomari_from_hangul("않1네1"))
        self.assertEqual(line, unicodedata.normalize("NFC", "ânh-nê"))

    def test_it_plays_the_recording_of_an(self) -> None:
        folder = ROOT / "public/audio"
        for tone in "12345":
            self.assertEqual(engine.find_audio_file(folder, "않", tone), engine.find_audio_file(folder, "안", tone))
            self.assertIsNotNone(engine.find_audio_file(folder, "않", tone))

    def test_singapore_audio_keeps_tone_1(self) -> None:
        # The audio planner decides the tone class itself, so it is checked apart from the text.
        for word, tones in (("按呢", "11"), ("按怎", "12"), ("按怎樣", "145"), ("않1네1", "11")):
            for mode, expected in (("singapore", tones), ("taipei", tones.replace("4", "1"))):
                segments = engine.visible_text_to_audio_segments(word, audio_mode=mode)[0]
                self.assertEqual("".join(str(part[1]) for part in segments), expected, (word, mode))

    def test_citation_low_becomes_high_before_another_syllable(self) -> None:
        self.assertEqual(engine.audio_sandhi_unit("않", "3"), ("않", "1"))
        self.assertEqual(engine.audio_sandhi_unit("안", "3"), ("안", "2"))

    def test_only_the_fixed_words_use_it(self) -> None:
        self.assertEqual({row["hanri"] for row in self.rows.values() if "않" in row["reading"]},
                         {"按", "按呢", "按怎", "按怎樣"})
        self.assertFalse([row for row in self.rows.values() for char in row["reading"]
                          if "가" <= char <= "힣" and (ord(char) - 0xAC00) % 28 == 6 and char != "않"])

    def test_an_is_the_default_reading_of_the_character(self) -> None:
        self.assertEqual(self.rows["U+6309_00"]["reading"], "안")
        self.assertEqual(self.rows["U+6309_01"]["reading"], "않")


if __name__ == "__main__":
    unittest.main()
