"""Keep generated audio lookup portable across fresh checkouts."""

import sys
import tempfile
import unittest
from pathlib import Path


sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from build_dictionary_json import (
    DEFAULT_AUDIO_ROOT,
    load_ime_module,
    validate_audio_filename_case,
    with_singapore_audio_when_needed,
)


class DictionaryReadingAudioTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.ime = load_ime_module()

    def test_resolved_word_tones_override_standalone_syllable_defaults(self) -> None:
        for reading, ending in (("란고", "ko3.wav"), ("란궤", "kue3.wav")):
            with self.subTest(reading=reading):
                audio = with_singapore_audio_when_needed(
                    self.ime, DEFAULT_AUDIO_ROOT, reading, hanri="難過"
                )
                for variant in (audio, audio.get("singapore", audio)):
                    self.assertEqual([s["tone"] for s in variant["segments"]], ["3", "3"])
                    self.assertTrue(variant["files"][0].endswith("/lan3.wav"))
                    self.assertTrue(variant["files"][1].endswith("/" + ending))

    def test_suffix_audio_inherits_final(self) -> None:
        for word, reading, ending in (
            ("田蛤仔", "찬갑1아2", "pa2.wav"),
            ("菝仔", "받아2", "ra2.wav"), ("姼仔", "칟1아2", "ra2.wav"),
            ("櫳仔", "렁아2", "nga2.wav"), ("魚仔", "희아2", "a2.wav"),
        ):
            with self.subTest(word=word):
                audio = with_singapore_audio_when_needed(self.ime, DEFAULT_AUDIO_ROOT, reading, hanri=word)
                for variant in (audio, audio.get("singapore", audio)):
                    self.assertEqual(variant["files"][-1].split("/")[-1], ending)
        for text, expected in (("田蛤仔", "바"), ("찬갑ˆ아ˋ", "바"), ("갑 仔", "아"), ("갑啞", "아")):
            self.assertEqual(self.ime.visible_text_to_audio_segments(text)[0][-1][0], expected, text)

    def test_d_final_suffix_uses_tta(self) -> None:
        for text in ("菝仔", "姼仔", "받아ˋ", "칟ˆ아ˋ", "[菝仔받아2]"):
            for mode in ("taipei", "singapore"):
                with self.subTest(text=text, mode=mode):
                    units, missing = self.ime.visible_text_to_audio_segments(text, mode)
                    self.assertFalse(missing)
                    self.assertEqual(units[-1][:2], ("따", "2"))

    def test_explicit_word_tones_are_preserved(self) -> None:
        audio = with_singapore_audio_when_needed(
            self.ime, DEFAULT_AUDIO_ROOT, "칟1토4", hanri="佚佗"
        )
        self.assertEqual([s["tone"] for s in audio["segments"]], ["1", "4"])


class AudioFilenameTests(unittest.TestCase):
    def test_lowercase_filenames_are_accepted(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "ㅇ"
            path.mkdir()
            (path / "il1.wav").touch()
            validate_audio_filename_case(Path(directory))

    def test_mixed_case_filenames_are_rejected_with_path(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "ㅇ"
            path.mkdir()
            (path / "Il1.wav").touch()
            with self.assertRaisesRegex(ValueError, "ㅇ/Il1.wav"):
                validate_audio_filename_case(Path(directory))


if __name__ == "__main__":
    unittest.main()
