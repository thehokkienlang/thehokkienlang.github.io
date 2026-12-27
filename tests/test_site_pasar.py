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
MUSIC = (ROOT / "apps/pasar/music.js").read_text(encoding="utf-8")
MAP = (ROOT / "apps/pasar/map.js").read_text(encoding="utf-8")
TEMPLATES = {"order", "huh", "short", "paid"}


class PasarTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.builder = build_pasar.Builder()
        cls.data = cls.builder.build()  # raises if a word, reading or recording is missing

    def test_every_line_the_game_names_exists_and_every_line_is_used(self):
        named = set(re.findall(r'"((?:ama|boss|auntie|me|officer|info|mrt|hsr|dou|oyster|chicken|kway|street|diner|uncle|granny|helper|seller|driver|staff|rider|elder|train|crew|cart|seat|mate|clip|checkin|gate|clinic|nurse|doctor|pharmacist)\.\w+)"', GAME))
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
        self.assertEqual(named, {key for key in self.builder.dialogue if key.split(".")[0] in ("ama", "boss", "auntie", "me", "sign", "place", "officer", "info", "mrt", "hsr", "dou", "oyster", "chicken", "kway", "street", "diner", "uncle", "granny", "helper", "seller", "driver", "staff", "rider", "elder", "train", "crew", "cart", "seat", "mate", "clip", "checkin", "gate", "clinic", "nurse", "doctor", "pharmacist", *sellers)})

    def test_every_word_and_line_has_audio(self):
        for section in ("lines", "tiles", "words"):
            for key, line in self.data[section].items():
                used = {word.get("k") for group in line["g"] for word in group["w"]}
                if not line["a"] and not key.startswith("clip."):  # only a new word that has never been recorded may be silent
                    self.assertTrue(used & {"眩", "紮", "航廈"}, key)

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

    def test_cats_live_only_where_pets_are_allowed(self):
        keys = lambda name: set(re.findall(r"^    (\w+):", re.search(rf"  const {name} = \{{\n(.*?)\n  \}};", GAME, re.S)[1], re.M))
        self.assertEqual(keys("SCENES") - keys("CATS"), {"clinic", "changi", "airport", "hsr", "onMrt", "onHsr"})

    def test_every_scene_has_a_tune_that_fits_its_chords(self):
        tunes = dict(re.findall(r'^    (\w+): (\{ bpm: .*?\n.*?) \},$', MUSIC, re.M))
        scenes = re.search(r"  const SCENES = \{\n(.*?)\n  \};", GAME, re.S)[1]
        self.assertEqual(set(tunes), set(re.findall(r"^    (\w+):", scenes, re.M)))
        for scene, tune in tunes.items():
            chords = re.search(r'chords: "([12456]+)"', tune)[1]
            drums = re.search(r'drums: "([khw.]*)"', tune)[1]
            bars = re.search(r'tune: "([-.\d ]+)"', tune)[1].split(" ")
            self.assertEqual(len(bars), len(chords), scene)
            self.assertEqual(len({len(bar) for bar in bars}), 1, scene)
            self.assertIn(len(drums), (0, len(bars[0])), scene)

    def test_every_train_ride_says_where_to_get_off(self):
        places = {"mrt": "MRT_STOPS", "hsr": "HSR_STOPS"}
        known = {kind: set(re.findall(r"(\w+): \[", re.search(rf"const {name} = \{{(.*?)\}};", GAME)[1])) for kind, name in places.items()}
        rides = re.search(r"  const RIDES = \{\n(.*?)\n  \};", GAME, re.S)[1].splitlines()
        self.assertGreater(len(rides), 10)
        for ride in rides:
            trains = set(re.findall(r'"(mrt|hsr)"', re.search(r"kinds: \[(.*?)\]", ride)[1]))
            stops = dict(re.findall(r'(\w+): "(\w+)"', (re.search(r"stops: \{(.*?)\}", ride) or [0, ""])[1]))
            self.assertEqual(set(stops), trains, ride)
            for kind, stop in stops.items():
                self.assertIn(stop, known[kind], ride)

    def test_the_recordings_are_built_and_credited(self):
        files = re.findall(r'file: "([^"]+)", title: "[^"]+", source: "https://archive\.org/details/\w+"', MUSIC)
        self.assertEqual(len(files), MUSIC.count("file: "))
        self.assertEqual(set(files), {name for name in build_pasar.PAGE_FILES if name.endswith(".mp3") and not name.startswith("say-")})
        for name in files:
            self.assertGreater((ROOT / "apps/pasar" / name).stat().st_size, 100_000)
        for credit in ("Wu Tsan-Cheng", "https://creativecommons.org/licenses/by/3.0/", "PASAR_MUSIC.RECORDINGS"):
            self.assertIn(credit, GAME)

    def test_the_announcement_clips_are_built_and_credited(self):
        clips = dict(re.findall(r'"(clip\.\w+)": "(say-[\w-]+\.mp3)"', GAME))
        self.assertEqual(set(clips), {key for key in self.data["lines"] if key.startswith("clip.")})
        self.assertEqual(set(clips.values()), {name for name in build_pasar.PAGE_FILES if name.startswith("say-")})
        for name in clips.values():
            self.assertTrue((ROOT / "apps/pasar" / name).is_file(), name)
        if clips:
            self.assertIn("https://hippoinwindow20.github.io/tymetro/", GAME)
            self.assertIn("https://www.youtube.com/watch?v=n-Q35EAFEIo", GAME)

    def test_only_petting_the_cat_saves(self):
        pet = re.search(r"  function petCat\(.*?\n  \}", GAME, re.S)[0]
        self.assertEqual((pet.count("save()"), GAME.count("save()")), (1, 1))
        self.assertNotIn("pagehide", GAME)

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
