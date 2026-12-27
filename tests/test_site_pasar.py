"""The game's dialogue resolves to dictionary words with recordings, and its page opens only through the shared lock."""

import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import build_pasar

GAME = (ROOT / "apps/pasar/game.js").read_text(encoding="utf-8")
AIRPORT = (ROOT / "apps/pasar/airport.js").read_text(encoding="utf-8")
HSR = (ROOT / "apps/pasar/hsr.js").read_text(encoding="utf-8")
NIGHT = (ROOT / "apps/pasar/night.js").read_text(encoding="utf-8")
TEMPLE = (ROOT / "apps/pasar/temple.js").read_text(encoding="utf-8")
CLINIC = (ROOT / "apps/pasar/clinic.js").read_text(encoding="utf-8")
MAP = (ROOT / "apps/pasar/map.js").read_text(encoding="utf-8")
TEMPLATES = {"order", "huh", "short", "paid"}


class PasarTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.builder = build_pasar.Builder()
        cls.data = cls.builder.build()  # raises if a word, reading or recording is missing

    def test_every_line_the_game_names_exists_and_every_line_is_used(self):
        named = set(re.findall(r'"((?:ama|boss|auntie|me|officer|info|mrt|hsr|dou|oyster|chicken|kway|street|diner|uncle|granny|helper|seller|driver|staff|checkin|gate|clinic|nurse|doctor|pharmacist)\.\w+)"', GAME))
        for who in ("boss", "auntie"):
            named |= {f"{who}.{name}" for name in TEMPLATES} | {f"{who}.price1", f"{who}.price2"}
        for clerk in ("mrt", "hsr"):
            named |= {f"{clerk}.{name}" for name in (*TEMPLATES, "price", "never", "wrong")}
        stalls = re.findall(r'\["(\w+)", \d+, "#', NIGHT)
        questions = json.loads(re.search(r"const QUESTIONS = (\[.*?\]);", GAME)[1])
        named |= {f"{stall}.{name}" for stall in stalls if stall != "kway" for name in ("hello", *questions)}
        named |= {f"me.{name}" for name in questions} | {f"{stall}.price" for stall in stalls} | {f"sign.{stall}" for stall in stalls}
        named |= {"street.short", "street.paid"}
        sellers = re.findall(r"(\w+): \{ name:", re.search(r"const GROCERIES = \{(.*?)\};", GAME, re.S)[1])
        named |= {f"{seller}.{name}" for seller in sellers for name in ("whatIs", "price", "howCook")} - {"fruiter.howCook"}
        named |= {f"sign.{name}" for name in re.findall(r'(?:sign\(|shop\(s\d, |data-sign=|counter\(\d+, |wetCounter\(\d+, )"(\w+)"', GAME + AIRPORT + HSR + TEMPLE)}
        named |= {f"sign.{name}" for name in re.findall(r'escalator\(\d+, "\w+", "[^"]+", "(\w+)"', HSR)}
        named |= {f"sign.{name}" for name in re.findall(r'\["(\w+)", \d+, "#', CLINIC)}
        named |= set(re.findall(r'"(place\.\w+)"', MAP))
        people = set(re.findall(r"^    (\w+): \{ scene:", GAME, re.M))
        names = {key for key in self.builder.dialogue if key.startswith("name.")}
        self.assertLessEqual(names, {f"name.{who}" for who in people})
        hanri = [self.builder.dialogue[key]["Hokkien"] for key in names]
        self.assertEqual(len(hanri), len(set(hanri)), "two people share a name")
        self.assertEqual(named, {key for key in self.builder.dialogue if key.split(".")[0] in ("ama", "boss", "auntie", "me", "sign", "place", "officer", "info", "mrt", "hsr", "dou", "oyster", "chicken", "kway", "street", "diner", "uncle", "granny", "helper", "seller", "driver", "staff", "checkin", "gate", "clinic", "nurse", "doctor", "pharmacist", *sellers)})

    def test_every_word_and_line_has_audio(self):
        for section in ("lines", "tiles", "words"):
            for key, line in self.data[section].items():
                used = {word.get("k") for group in line["g"] for word in group["w"]}
                if not line["a"]:  # only a new word that has never been recorded may be silent
                    self.assertIn("眩", used, key)

    def test_a_low_syllable_is_not_played_as_the_word_this(self):
        heard = [(segment["unit"], str(segment["tone"])) for segment in self.data["lines"]["me.sitWell"]["a"]]
        self.assertIn(("제", "3"), heard)

    def test_a_final_carries_over_to_a_joined_suffix_as_in_the_dictionary(self):
        heard = lambda section, key: [segment["unit"] + str(segment["tone"]) for segment in self.data[section][key]["a"]]
        self.assertEqual(heard("words", "今仔日"), ["긴5", "나4", "띧1"])
        self.assertEqual(heard("lines", "me.window"), ["호2", "탕5", "ᅌᅡ4", "빌1"])

    def test_stored_readings_use_taipei_sandhi_and_the_page_shows_singapore(self):
        line = self.data["lines"]["me.isRice"]
        self.assertEqual(line["reading"], "래4, 차1븡5.")
        self.assertEqual(line["g"][1]["w"][0]["r"], "차ˊ븡ˉ")

    def test_people_in_taiwan_use_taipei_tones_and_the_player_singapore_ones(self):
        clerk, player = (self.data["lines"][key]["g"][0]["w"][0]["r"] for key in ("hsr.time", "me.three"))
        self.assertEqual((clerk, player), ("살ˉ댬ˆ졩ˆ", "살ˉ댬ˊ졩ˆ"))

    def test_an_edited_reading_is_reported_not_ignored(self):
        builder = build_pasar.Builder()
        builder.dialogue["me.isRice"]["Reading"] += "x"
        with self.assertRaisesRegex(ValueError, "me.isRice"):
            builder.build()

    def test_drafts_are_not_built(self):
        block = "[{}]  You\nHokkien: 好.\nReading: 好[호ˋ].\nEnglish: OK.\nNote:\n"
        text = block.format("me.ok") + build_pasar.DRAFTS + block.format("me.draft")
        self.assertEqual(list(build_pasar.read_dialogue(text)), ["me.ok"])

    def test_the_version_is_the_same_on_the_lock_screen_and_in_the_game(self):
        page = (ROOT / "apps/pasar/index.html").read_text(encoding="utf-8")
        shown = re.findall(r'<span class="version">Version (.*?) beta</span>', page)
        self.assertEqual(len(shown), 2)
        self.assertEqual(shown[0], shown[1])
        self.assertRegex(shown[0], r"^\d+\.\d+(\.[1-9]\d*)?$")

    def test_the_fast_train_has_its_own_station(self):
        self.assertIn('hsr: { scene: "hsr"', GAME)
        self.assertNotIn('"hsr"', AIRPORT)
        self.assertIn('data-talk="hsr"', HSR)

    def test_the_map_is_drawn_the_same_for_every_home(self):
        self.assertNotIn("home", MAP.split("// ---- Drawing")[1])
        self.assertIn('draw(area || "world")', GAME)

    def test_the_page_loads_the_game_only_after_the_lock_opens(self):
        page = (ROOT / "apps/pasar/index.html").read_text(encoding="utf-8")
        gate = (ROOT / "apps/pasar/gate.js").read_text(encoding="utf-8")
        self.assertEqual(re.findall(r'<script src="([^"]+)"', page), ["/shared/web-access-gate.js", "gate.js"])
        self.assertIn('<body class="access-locked">', page)
        self.assertIn('<div id="game" hidden>', page)
        self.assertIn('content="noindex, nofollow"', page)
        self.assertIn("TliAccessGate.start", gate)
        for script in build_pasar.PAGE_FILES:
            if script.endswith(".js") and script != "gate.js":
                self.assertIn(f'"{script}"', gate)


if __name__ == "__main__":
    unittest.main()
