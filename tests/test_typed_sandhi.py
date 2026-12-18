"""A typed non-final open tone 4 is read as Taipei's tone 1 (docs/sandhi-toggle-plan.md, step 7)."""

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(ROOT / "desktop"))

from dictionary_editor_service import DictionaryEditorService  # noqa: E402
from typed_sandhi import typed_sandhi_to_taipei  # noqa: E402
from tangliengim_engine import (  # noqa: E402
    reading_in_sandhi_dialect, taipei_sandhi_to_singapore, typed_sandhi_dialect,
)


class TypedSandhiTests(unittest.TestCase):
    def test_an_open_syllable_joined_to_the_next_reads_4_as_1(self):
        self.assertEqual(typed_sandhi_to_taipei("정4래5"), "정1래5")
        self.assertEqual(typed_sandhi_to_taipei("삐4훈4궤2"), "삐1훈1궤2")

    def test_a_mark_stays_a_mark_and_a_digit_stays_a_digit(self):
        self.assertEqual(typed_sandhi_to_taipei("정ˊ래ˉ"), "정ˆ래ˉ")
        self.assertEqual(typed_sandhi_to_taipei("정ˏ래ˍ"), "정ꞈ래ˍ")
        self.assertEqual(typed_sandhi_to_taipei("정4래ˉ"), "정1래ˉ")

    def test_citation_positions_keep_tone_4(self):
        for reading in ("정4", "심5래5", "정4 래5", "정4,래5", "정4’래5", "정4-래5", "정4*", ""):
            self.assertEqual(typed_sandhi_to_taipei(reading), reading, reading)

    def test_checked_syllables_keep_tone_4(self):
        # The checked finals of shared/tli-sandhi.json: ㄱ ㄷ ㅂ ㅎ ㄶ ㅀ.
        for reading in ("뎍4호1", "뎓4호1", "뎝4호1", "뎧4호1", "뎒4호1", "뎛4호1"):
            self.assertEqual(typed_sandhi_to_taipei(reading), reading, reading)

    def test_other_tones_and_text_are_unchanged(self):
        self.assertEqual(typed_sandhi_to_taipei("정1래5정2래3"), "정1래5정2래3")
        self.assertEqual(typed_sandhi_to_taipei("歹勢 4"), "歹勢 4")

    def test_reading_it_twice_gives_the_same_result(self):
        once = typed_sandhi_to_taipei("정4래5정4래5")
        self.assertEqual(once, "정1래5정1래5")
        self.assertEqual(typed_sandhi_to_taipei(once), once)

    def test_a_typed_run_is_in_the_dialect_its_open_sandhi_marks_say(self):
        # Haru, 2026-12-01: a menu follows what was typed, and a mix of the two is Taipei. The same
        # cases are in tests/check_engine_headless.cjs for the browser engine.
        for typed, expected in (
            ("겅ˊᄌᆤˊ웨ˉ", "singapore"), ("겅ˆᄌᆤˊ웨ˉ", "taipei"), ("겅ˊᄌᆤˆ웨ˉ", "taipei"),
            ("겅ˆᄌᆤˆ웨ˉ", "taipei"), ("정4래5", "singapore"), ("정4래5정1래5", "taipei"),
            ("정ˏ래ˍ", "singapore"), ("정ꞈ래ˍ", "taipei"), ("정4", "taipei"), ("정4 래5", "taipei"),
            ("정4’래5", "taipei"), ("뎍4호1", "taipei"), ("정2래5", "taipei"), ("", "taipei"),
            ("歹勢", "taipei"), ("정4래5정4래5", "singapore"),
        ):
            self.assertEqual(typed_sandhi_dialect(typed), expected, typed)

    def test_a_taipei_reading_is_shown_in_singapore_with_open_sandhi_1_as_4(self):
        for taipei, singapore in (
            ("팰ˆ세", "팰ˊ세"), ("팰ꞈ세", "팰ˏ세"), ("팰1세", "팰4세"), ("팰ˆ세ˉ", "팰ˊ세ˉ"),
            ("겅ˆᄌᆤˆ웨ˉ", "겅ˊᄌᆤˊ웨ˉ"), ("팰ˆ", "팰ˆ"), ("팰1", "팰1"), ("뎍1호1", "뎍1호1"),
            ("심5래5", "심5래5"), ("정1’래5", "정1’래5"), ("정1 래5", "정1 래5"), ("", ""),
        ):
            self.assertEqual(taipei_sandhi_to_singapore(taipei), singapore, taipei)
            self.assertEqual(reading_in_sandhi_dialect(taipei, "singapore"), singapore, taipei)
            self.assertEqual(reading_in_sandhi_dialect(taipei, "taipei"), taipei, taipei)

    def test_showing_singapore_and_reading_it_back_gives_the_taipei_reading(self):
        for taipei in ("팰ˆ세", "겅ˆᄌᆤˆ웨ˉ", "정1래5정1래5"):
            self.assertEqual(typed_sandhi_to_taipei(taipei_sandhi_to_singapore(taipei)), taipei, taipei)

    def test_the_dictionary_editor_stores_the_taipei_digit(self):
        stored = DictionaryEditorService.normalize({"hanri": "歹勢", "reading": "팰4세", "mandarin_trad": "〃"})
        self.assertEqual(stored["reading"], "팰1세")

    def test_the_dictionary_editor_keeps_a_correction_alias_as_typed(self):
        alias = DictionaryEditorService.normalize({"hanri": "먀4재", "reading": "먀4재*", "corrected": "먀1재"})
        self.assertEqual(alias["reading"], "먀4재*")
        self.assertEqual(alias["corrected"], "먀1재")


if __name__ == "__main__":
    unittest.main()
