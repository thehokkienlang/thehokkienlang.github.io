"""Keep generated audio lookup portable across fresh checkouts."""

import re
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

    def test_e_suffix_keeps_the_final_and_its_own_tone(self) -> None:
        for text, expected in (
            ("갑1’에", "갑1베3"), ("갑1'에", "갑1베3"), ("짇1’에", "짇1떼3"),
            ("함5’에", "함5메3"), ("가1’에", "가1에3"), ("탕5’에", "탕5에3"), ("탕5个", "탕5ᅌᅦ4"), ("갑1 ’에", "갑1에3"),
            ("갑1个", "갑1베4"), ("갑1에4", "갑1베4"), ("갑1에5", "갑1에5"),
            ("[兩个능에4]", "능3ᅌᅦ4"), ("兩个人", "능3ᅌᅦ3랑4"),
            ("三个", "살5에4"), ("살5아2", "살5아2"), ("살5’에", "살5에3"), ("[一個짇고]", "짇3고3"),
        ):
            for mode in ("taipei", "singapore"):
                with self.subTest(text=text, mode=mode):
                    units, missing = self.ime.visible_text_to_audio_segments(text, mode)
                    self.assertFalse(missing)
                    self.assertEqual("".join(u + t for u, t, *_ in units), expected)

    def played(self, text: str, mode: str = "taipei") -> list[str]:
        audio = with_singapore_audio_when_needed(self.ime, DEFAULT_AUDIO_ROOT, text)
        variant = audio.get("singapore", audio) if mode == "singapore" else audio
        self.assertFalse(variant["missing"], text)
        return [segment["file"].split("/")[-1].removesuffix(".wav") for segment in variant["segments"]]

    def test_final_h_tone_1_plays_open_tone_2_before_a_connected_syllable(self) -> None:
        # 읗ˆ- plays 으ˋ (which has no sound). Tone 3 and a final -읗 keep their ㅎ.
        for text, expected in (
            ("둏3", "tioh3"), ("둏3뻬5", "tioh3 be5"), ("뻬5둏3", "be5 tioh3"),
            ("[著迷둏뻬4]", "tioh3 be4"), ("著迷", "tioh3 be4"),
            ("둏3 뻬5", "tioh3 be5"), ("둏3,뻬5", "tioh3 be5"), ("둏3’뽀", "tioh3 bo4"),
            ("둏1-", "tio2"), ("둏1-뻬5", "tio2 be5"), ("갛1仔", "ka2 a2"), ("둏3아2", "tioh3 a2"), ("沓沓仔", "tauh3 tauh3 a2"),
            ("둏3’에", "tioh3 e3"), ("둏3个", "tioh3 e4"), ("둏1个", "tio2 e4"), ("桌頂", "to2 tieng2"), ("둏1", "tioh1"),
            ("읗3", "h3"), ("읗3가1", "h3 ka1"), ("읗1가1", "ka1"), ("뻬5읗3", "be5 h3"),
        ):
            for mode in ("taipei", "singapore"):
                with self.subTest(text=text, mode=mode):
                    self.assertEqual(" ".join(self.played(text, mode)), expected)

    def test_grammar_words_play_a_short_flat_tone_1(self) -> None:
        for text, expected in (
            ("什物", "si1s mih1"), ("為什物", "wi3 si1s mih1"), ("위싷1밓1", "wi3 si1s mih1"), ("듸돟1위랑4", "ti3 to1s wi3 lang4"), ("底位", "to1s wi5"), ("底落", "to1s loh1"),
            ("돟1위3", "to1s wi3"), ("遮邇", "jia1s ni5"), ("遐邇", "hia1s ni5"), ("閣再", "ko1s jai3"),
            ("猶未", "ya1s bue5"), ("較好", "kha1s ho2"), ("佮伊", "ka1s i1"), ("렣1쟣1", "le1s jiah1"),
            ("뼇1쟣1", "be1s jiah1"), ("시3쟣1호2", "si3 jia1s ho2"),
            # Ordinary words with the same syllables.
            ("桌頂", "to2 tieng2"), ("佮意", "ka2 i3"), ("胛脊", "ka2 jiah3"), ("싷1싷3", "si2 sih3"),
            ("짇3쟣1가2", "jit3 jia2 ka2"), ("시2쟣1가2", "si2 jia2 ka2"),
        ):
            for mode in ("taipei", "singapore"):
                with self.subTest(text=text, mode=mode):
                    self.assertEqual(" ".join(self.played(text, mode)), expected)

    def test_the_website_has_the_same_grammar_word_lists(self) -> None:
        script = (Path(__file__).resolve().parents[1] / "shared/web-phonetic-output.js").read_text(encoding="utf-8")
        listed = re.search(r'GRAMMAR_FINAL_H = new Set\("(.+?)"\)', script)[1]
        before = re.search(r"GRAMMAR_FINAL_H_BEFORE = \{(.+?)\};", script)[1]
        classifier = re.search(r"CLASSIFIER_BEFORE = new Set\(\[(.+?)\]\)", script, re.S)[1]
        self.assertEqual(set(listed), self.ime.AUDIO_GRAMMAR_FINAL_H)
        self.assertEqual({key: set(re.findall(r'"(.+?)"', words)) for key, words in re.findall(r"(\w): \[(.+?)\]", before)},
                         self.ime.AUDIO_GRAMMAR_FINAL_H_BEFORE)
        self.assertEqual(set(re.findall(r'"(.+?)"', classifier)), self.ime.AUDIO_CLASSIFIER_BEFORE)

    def test_final_h_is_kept_only_where_the_open_form_is_not_recorded(self) -> None:
        self.assertEqual(self.played("月娘")[0], "gueh3")
        self.assertEqual(self.played("뱧1뎽2"), ["piah1", "tieng2"])
        unrecorded = set()
        for code in range(0xAC00, 0xD7A4):
            initial, medial, final = self.ime.decompose_precomposed_syllable(chr(code))
            opened = self.ime.compose_syllable(initial, medial, "")
            # Vowels outside the orthography share the file name of a bare consonant.
            if final != "ᇂ" or opened == "으" or medial in "ᅤᅯ" or initial == "ᄊ":
                continue
            if (self.ime.find_audio_file(DEFAULT_AUDIO_ROOT, chr(code), "1")
                    and not self.ime.find_audio_file(DEFAULT_AUDIO_ROOT, opened, "2")):
                unrecorded.add(opened)
        self.assertEqual(unrecorded, set(self.ime.AUDIO_OPEN_SYLLABLES_NOT_RECORDED))

    def test_classifier_spellings_select_distinct_recordings(self) -> None:
        for text, reading, ending in (("一个", "짇에4", "re4.wav"), ("一個", "짇고", "ko3.wav")):
            with self.subTest(text=text):
                self.assertEqual(self.ime.static_audio_hanri_match(text, 0), (text, reading))
                audio = with_singapore_audio_when_needed(self.ime, DEFAULT_AUDIO_ROOT, text)
                self.assertFalse(audio["missing"])
                self.assertTrue(audio["files"][-1].endswith("/" + ending))

    def test_other_characters_do_not_take_over_the_final(self) -> None:
        for text, expected in (
            ("捷運", "졛3운5"), ("做一下", "죄2짇3에5"), ("白賊話", "벻3찯3웨5"),
            ("孽緣", "꼗3옌4"), ("日日夜夜", "띧3띧3야3야5"), ("짇1이5", "짇1이5"),
            ("這个", "짇1떼4"), ("菝仔", "받3따2"),
        ):
            for mode in ("taipei", "singapore"):
                with self.subTest(text=text, mode=mode):
                    units, missing = self.ime.visible_text_to_audio_segments(text, mode)
                    self.assertFalse(missing)
                    self.assertEqual("".join(
                        part + (tone if last else "3")
                        for unit, tone, *_ in units
                        for parts in [self.ime.split_untoned_hangul_units(unit)]
                        for last, part in [(i == len(parts) - 1, p) for i, p in enumerate(parts)]
                    ), expected)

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
