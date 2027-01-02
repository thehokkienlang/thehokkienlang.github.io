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
MORNING = (ROOT / "apps/pasar/morning.js").read_text(encoding="utf-8")
OPERA = (ROOT / "apps/pasar/opera.js").read_text(encoding="utf-8")
CLINIC = (ROOT / "apps/pasar/clinic.js").read_text(encoding="utf-8")
MUSIC = (ROOT / "apps/pasar/music.js").read_text(encoding="utf-8")
NOTEBOOK = (ROOT / "apps/pasar/notebook.js").read_text(encoding="utf-8")
MAP = (ROOT / "apps/pasar/map.js").read_text(encoding="utf-8")
TEMPLATES = {"order", "huh", "short", "paid"}


class PasarTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.builder = build_pasar.Builder()
        cls.data = cls.builder.build()  # raises if a word, reading or recording is missing

    def test_every_line_the_game_names_exists_and_every_line_is_used(self):
        named = set(re.findall(r'"((?:ama|boss|auntie|me|officer|info|mrt|hsr|dou|oyster|chicken|taro|street|diner|uncle|granny|helper|keeper|veg|farmer|kueh|sakya|pupil|fan|actor|gong|mei|departures|neighA|rider|elder|train|crew|chief|folk|cart|seat|mate|clip|lost|porter|shuang|checkin|gate|clinic|nurse|doctor|pharmacist|neigh|waiting|fellow|fishmonger|grocer|atm|martFish|martStaff|selfPay|cashier|cabin|flyer|noodleman)\.\w+)"', GAME))
        for who in ("boss", "auntie"):
            named |= {f"{who}.{name}" for name in TEMPLATES} | {f"{who}.price1", f"{who}.price2"}
        for clerk in ("mrt", "hsr"):
            named |= {f"{clerk}.{name}" for name in (*TEMPLATES, "price", "never")}
        named.add("mrt.wrong")
        named |= {f"atm.{name}" for name in ("ask", "take", "done")}  # and atmTw in Taiwan
        stalls = re.findall(r'\["(\w+)", \d+, "#', NIGHT)
        questions = json.loads(re.search(r"const QUESTIONS = (\[.*?\]);", GAME)[1])
        named |= {f"{stall}.{name}" for stall in stalls if stall != "taro" for name in ("hello", *questions)}
        named |= {f"me.{name}" for name in questions} | {f"{stall}.price" for stall in stalls} | {f"sign.{stall}" for stall in stalls}
        named |= {"street.short", "street.never", "street.paid"}
        named |= {f"noodleman.{name}" for name in ("huh", "short", "soupDry", "chilli", "vinegar", "here")}
        sellers = re.findall(r"(\w+): \{ name:", re.search(r"const GROCERIES = \{(.*?)\};", GAME, re.S)[1])
        named |= {f"{seller}.{name}" for seller in sellers for name in ("whatIs", "price", "howCook")} - {"fruiter.howCook", "cashier.howCook"}
        named |= {f"sign.{name}" for name in re.findall(r'(?:sign\(|shop\(s\d, |data-sign=|counter\(\d+, |wetCounter\(\d+, )"(\w+)"', GAME + AIRPORT + HSR + TEMPLE + NIGHT + MORNING + OPERA + (ROOT / "apps/pasar/flat.js").read_text(encoding="utf-8"))}
        named |= {f"sign.{name}" for name in re.findall(r'escalator\(\d+, "?\w+"?, "[^"]+", "(\w+)"', HSR)}
        named |= {f"sign.{name}" for name in re.findall(r'\["(\w+)", \d+, "#', CLINIC)}
        named |= set(re.findall(r'"(place\.\w+)"', MAP + GAME))
        people = set(re.findall(r"^    (\w+): \{ scene:", GAME, re.M))
        named |= {f"{who}.{name}" for who in people for name in ("order", "never", "paid", "where", "on") if f"{who}.{name}" in self.builder.dialogue}
        names = {key for key in self.builder.dialogue if key.startswith("name.")}
        self.assertLessEqual(names, {f"name.{who}" for who in people})
        hanri = [self.builder.dialogue[key]["Hokkien"] for key in names]
        self.assertEqual(len(hanri), len(set(hanri)), "two people share a name")

        self.assertEqual(named, {key for key in self.builder.dialogue if key.split(".")[0] in ("ama", "boss", "auntie", "me", "sign", "place", "officer", "info", "mrt", "hsr", "dou", "oyster", "chicken", "taro", "street", "diner", "uncle", "granny", "helper", "keeper", "rider", "elder", "train", "crew", "chief", "folk", "cart", "seat", "mate", "clip", "lost", "porter", "shuang", "checkin", "gate", "clinic", "nurse", "doctor", "pharmacist", "neigh", "neighA", "departures", *sellers, *people)})

    def test_people_with_the_same_job_say_different_things(self):
        lines = self.builder.dialogue
        def said(who, voice, name):
            return lines.get(f"{who}.{name}", lines.get(f"{voice}.{name}", {})).get("Hokkien")
        groups = [("boss", ("fishmonger", "butcher", "grocer", "tofu", "fruiter"), ("order", "never", "paid")), ("street", ("dou", "oyster", "chicken", "taro", "cart"), ("never", "paid")),
            ("hsr", ("hsrTaipei", "hsrTainan"), ("order", "paid")), ("", ("busMarket", "busChangi", "busClinic", "taxiStation", "taxiTemple"), ("on",)), ("", ("taxiStation", "taxiTemple"), ("where",))]
        for voice, people, names in groups:
            for name in names:
                heard = [said(who, voice, name) for who in people]
                self.assertNotIn(None, heard, name)
                self.assertEqual(len(set(heard)), len(heard), (name, heard))

    def test_every_word_and_line_has_audio(self):
        for section in ("lines", "tiles", "words"):
            for key, line in self.data[section].items():
                used = {word.get("k") for group in line["g"] for word in group["w"]}
                if not line["a"] and not key.startswith("clip."):  # only a new word that has never been recorded may be silent
                    self.assertTrue(used & {"月台"}, key)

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
        self.assertRegex(shown[0], r"^\d+\.\d+(\.\d+)?$")

    def test_cats_live_only_where_pets_are_allowed(self):
        keys = lambda name: set(re.findall(r"^    (\w+):", re.search(rf"  const {name} = \{{\n(.*?)\n  \}};", GAME, re.S)[1], re.M))
        self.assertEqual(keys("SCENES") - keys("CATS"), {"lift", "busStop", "clinicStop", "mart", "onBus", "clinic", "changiStop", "changi", "changiGates", "airportEntry", "airportBags", "airport", "airportDepart", "airportGate", "taipeiStation", "shuanglian", "longshan", "ximen", "tainanStation", "onMrt", "onHsr", "onPlane", "platform"})

    def test_every_scene_has_a_tune_that_fits_its_chords(self):
        tunes = dict(re.findall(r'^    (\w+): (\{ bpm: .*?\n.*?) \},$', MUSIC, re.M))
        scenes = re.search(r"  const SCENES = \{\n(.*?)\n  \};", GAME, re.S)[1]
        self.assertEqual(set(tunes), {*re.findall(r'PASAR_MUSIC\.play\("(\w+)"\)', GAME), *re.findall(r"^    (\w+):", scenes, re.M)})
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
            if "kinds:" not in ride:
                continue  # a comment
            trains = set(re.findall(r'"(mrt|hsr)"', re.search(r"kinds: \[(.*?)\]", ride)[1]))
            stops = dict(re.findall(r'(\w+): "(\w+)"', (re.search(r"stops: \{(.*?)\}", ride) or [0, ""])[1]))
            self.assertEqual(set(stops), trains, ride)
            for kind, stop in stops.items():
                self.assertIn(stop, known[kind], ride)

    def test_spring_breeze_plays_on_the_title_screen_and_in_the_markets(self):
        names = dict(re.findall(r'(\w+) = \{ track: "([^"]+)"', MUSIC))
        scenes = dict(re.findall(r"(\w+): (\w+)", re.search(r"const ARRANGEMENTS = \{(.*?)\};", MUSIC)[1]))
        self.assertEqual({scene: names[name] for scene, name in scenes.items()},
                         {"title": "calm-spring-breeze.mp3", **dict.fromkeys(("market", "wet", "morning", "night"), "cheery-spring-breeze.mp3")})
        for name in names.values():
            self.assertIn(name, build_pasar.PAGE_FILES)
            self.assertGreater((ROOT / "apps/pasar" / name).stat().st_size, 100_000)
        self.assertIn("《望春風》", GAME)

    def test_blue_line_calls(self):
        calls = self.data["lines"]
        self.assertEqual(calls["clip.blueLongshan"]["en"], "Longshan Temple.")
        self.assertIn("Songshan-Xindian", calls["clip.blueXimen"]["en"])
        self.assertIn("Tamsui-Xinyi", calls["clip.blueTaipei"]["en"])
        self.assertIn("Bannan", calls["clip.redTaipei"]["en"])

    def test_the_recordings_are_built_and_credited(self):
        files = re.findall(r'file: "([^"]+)", title: "[^"]+", source: "https://archive\.org/details/\w+"', MUSIC)
        self.assertEqual(len(files), MUSIC.count("file: "))
        self.assertEqual(set(files), {name for name in build_pasar.PAGE_FILES if name.endswith(".mp3") and not name.startswith("say-") and not name.endswith("-spring-breeze.mp3")})
        for name in files:
            self.assertGreater((ROOT / "apps/pasar" / name).stat().st_size, 100_000)
        for credit in ("Wu Tsan-Cheng", "https://creativecommons.org/licenses/by/3.0/", "PASAR_MUSIC.RECORDINGS"):
            self.assertIn(credit, GAME)

    def test_every_character_has_a_home_behind_the_title(self):
        heroes = re.search(r"  const HEROES = \{.*?\n  \};", GAME, re.S)[0]
        homes = re.findall(r'home: "(\w+)"', heroes)
        self.assertEqual(len(homes), heroes.count("look: "))
        title = (ROOT / "apps/pasar/title.js").read_text(encoding="utf-8")
        for home in homes:
            self.assertIn(f"    {home}: [() => sky(", title)

    def test_a_cat_walks_while_the_game_loads(self):
        gate = (ROOT / "apps/pasar/gate.js").read_text(encoding="utf-8")
        self.assertIn('id="loader"', (ROOT / "apps/pasar/index.html").read_text(encoding="utf-8"))
        self.assertIn("await window.PASAR_READY", gate)
        self.assertIn("window.PASAR_READY = start()", GAME)
        self.assertIn("loader.hidden = true; lockScreen.hidden = false;", gate)  # a failed load goes back to the password
        css = (ROOT / "apps/pasar/styles.css").read_text(encoding="utf-8")
        layers = [int(z) for z in re.findall(r"z-index:(\d+)", css.replace(re.search(r"\.loader \{[^}]*\}", css)[0], ""))]
        self.assertGreater(int(re.search(r"\.loader \{[^}]*z-index:(\d+)", css)[1]), max(layers))  # the bare game must not show over the cat

    def test_how_to_play_is_pictures_with_a_line_each(self):
        body = re.search(r"  function howToPlay\(\).*?\n  \}", GAME, re.S)[0]
        self.assertEqual(len(re.findall(r'^      tile\("', body, re.M)), 6)
        self.assertNotIn('el("p"', body)
        self.assertNotIn("Lock game", GAME)

    def test_credits_open_from_a_button_in_settings(self):
        body = re.search(r"  function credits\(\).*?\n  \}", GAME, re.S)[0]
        self.assertIn('onclick: credits }, "Credits")', GAME)
        for name in ("Wu Tsan-Cheng", "creativecommons.org/licenses/by/3.0/", "PASAR_MUSIC.RECORDINGS", "CLIP_CREDITS", "openstreetmap.org/copyright", "OFL-Caudex.txt", "OFL-LXGWWenKaiTC.txt"):
            self.assertIn(name, body)

    def test_every_train_trip_has_a_carriage_of_its_own(self):
        train = (ROOT / "apps/pasar/train.js").read_text(encoding="utf-8")
        rides = set(re.findall(r'^    (\w+): \{ kinds: \["(?:mrt|hsr)"\]', GAME, re.M))
        carriages = re.findall(r"^    (\w+): (?:fast|metro)\(\{", train, re.M)
        self.assertEqual(len(rides), 10)
        self.assertEqual(sorted(carriages), sorted(rides))

    def test_the_story_starts_in_the_flat_and_home_means_only_the_flat(self):
        self.assertIn('scene: "flat", groceries', GAME)
        self.assertIn('state.atTable ? "market" : "flat"', GAME)  # she waits at her table until the next quest
        self.assertNotRegex(GAME + AIRPORT + MAP, r"(?i)\b(?:fly|flight|flights) home\b")
        self.assertNotIn("busWet", GAME)  # the wet market is indoors

    def test_the_tv_uses_youtubes_own_player_and_credits_the_channel(self):
        self.assertIn('const DRAMA = "Zs3MizmQD6M"', GAME)
        for part in ("https://www.youtube-nocookie.com", "govsg on YouTube", "公視台語台 on YouTube", "The TV is spoiled", "navigator.onLine"):
            self.assertIn(part, GAME)

    def test_go_is_read_the_everyday_way_outside_the_announcement(self):
        self.assertIn("行[걀ˊ]", self.builder.dialogue["cashier.never"]["Reading"])
        self.assertEqual({key for key, line in self.builder.dialogue.items() if "行文" in line["Hokkien"]}, {"clip.hsrReminder"})

    def test_singapore_says_here_differently_from_taiwan(self):
        here = {key.split(".")[0] for key, line in self.builder.dialogue.items() if "쟈" in line["Hokkien"]}
        self.assertEqual(here, {"oyster", "seat", "chief"})  # people in Taiwan; everyone else says 這兜
        there = {key.split(".")[0] for key, line in self.builder.dialogue.items() if "햐" in line["Hokkien"]}
        self.assertLessEqual(there, build_pasar.TAIPEI_SPEAKERS)  # and 彼兜

    def test_singapore_says_where_differently_from_taiwan(self):
        self.assertEqual({key for key, line in self.builder.dialogue.items() if "底落" in line["Hokkien"]}, {"ama.noFood", "ama.noTea", "ama.whereYours", "checkin.where", "doctor.where", "me.seatWhere", "neigh.where"})
        for key, line in self.builder.dialogue.items():
            if key.split(".")[0] in ("ama", "busMarket", "busChangi", "busClinic", "doctor", "nurse", "pharmacist", "clinic", "checkin", "gate", "boss", "auntie"):
                self.assertNotIn("底位", line["Hokkien"], key)

    def test_a_visit_opens_on_the_home_page_and_losing_a_save_asks_first(self):
        start = GAME[GAME.index("  async function start() {"):]
        self.assertIn("homePage();", start)
        self.assertNotIn("restore(", start)
        for question in ("Save over ${name}?", "Load ${name}?", "Delete ${name}?"):
            self.assertIn(f"warn(`{question}`", GAME)

    def test_finished_quests_come_back_only_from_their_giver(self):
        for words in ("Play again", "Start supper again", "Start the visit again", "Do the clinic visit again"):
            self.assertNotIn(words, GAME)
        gives = re.findall(r'"(\w+)"', re.search(r"const GIVES = \{(.*?)\};", GAME)[1])
        afresh = re.search(r"const AFRESH = \{(.*?)\n  \};", GAME, re.S)[1]
        for quest in gives:
            self.assertRegex(afresh, rf"\b{quest}: \(\) =>")
        quests = re.findall(r"^    (\w+): \(\) => \(\{ name:", GAME, re.M)
        parts = re.search(r"const PART = \{(.*?)\};", GAME, re.S)[1]
        self.assertLessEqual(set(re.findall(r'"(\w+)"', parts)) | set(gives), set(quests))

    def test_finished_quests_are_announced_without_a_card(self):
        for title in ("Dinner is served", "Supper at the night market\")", "A morning at the temple", "Back from the wet market"):
            self.assertNotIn(f'el("h2", {{}}, "{title}', GAME)
        quests = set(re.findall(r"^    (\w+): \(\) => \(\{ name:", GAME, re.M))
        for table in ("OUTCOME", "LEARNT"):
            body = re.search(rf"const {table} = \{{(.*?)\n  \}};", GAME, re.S)[1]
            self.assertLessEqual(set(re.findall(r"(?:^    |\], )(\w+): (?:\(|\[)", body, re.M)), quests)
        self.assertIn('id="questDone"', (ROOT / "apps/pasar/index.html").read_text(encoding="utf-8"))

    def test_the_lift_breaks_down_once_with_ah_ma_and_can_always_be_won(self):
        self.assertIn('state.clinic?.stage === "home" && !state.calmed && lift.gone > .55', GAME)
        self.assertIn("gentle *= .6", GAME)
        kinds = set(re.findall(r"^    (\w+): \{ r: ", GAME, re.M))
        for worry, answer, wave in json.loads(re.search(r"const WORRIES = (\[.*\]);", GAME)[1]):
            self.assertLessEqual({worry, answer}, set(self.data["lines"]))
            self.assertLessEqual(set(wave.split()), kinds)

    def test_each_train_quest_is_on_one_train(self):
        aboard = dict(re.findall(r'^    (\w+): \{ scene: "on(?:Mrt|Hsr)",.*?aboard: \(\) => riding\("(\w+)"\)', GAME, re.M))
        self.assertEqual({who: aboard.get(who) for who in ("rider", "elder", "crew", "mate", "cart")},
                         {"rider": "redShuanglian", "elder": "mrtAirport", "crew": "hsrTainan", "mate": "hsrTaipei", "cart": "hsrTaipei"})
        self.assertNotIn("On any", GAME)

    def test_the_announcement_clips_are_built_and_credited(self):
        clips = dict(re.findall(r'"(clip\.\w+)": "(say-[\w-]+\.mp3)"', GAME))
        self.assertTrue(all(self.data["lines"][key]["g"] for key in clips))
        self.assertEqual(set(clips), {key for key in self.data["lines"] if key.startswith("clip.")})
        self.assertEqual({*clips.values(), "say-bus-bell.mp3", "say-meow.mp3"}, {name for name in build_pasar.PAGE_FILES if name.startswith("say-")})
        for name in clips.values():
            self.assertTrue((ROOT / "apps/pasar" / name).is_file(), name)
        if clips:
            self.assertIn("https://hippoinwindow20.github.io/tymetro/", GAME)
            self.assertIn("https://hippoinwindow20.github.io/trtc/", GAME)
            self.assertIn("https://www.youtube.com/watch?v=n-Q35EAFEIo", GAME)

    def test_train_doors_match_the_arrival_platforms(self):
        train = (ROOT / "apps/pasar/train.js").read_text(encoding="utf-8")
        ways = dict(re.findall(r"^    (\w+): (?:fast|metro)\(\{ way: (-?1),", train, re.M))
        self.assertEqual(ways, {"redShuanglian": "1", "redTaipei": "1", "blueXimen": "1", "blueLongshan": "1", "blueBack": "1", "blueTaipei": "1", "mrtAirport": "-1",
                                "mrtTaipei": "-1", "hsrTainan": "1", "hsrTaipei": "-1"})
        self.assertNotIn("train.left", GAME)
        self.assertNotIn("cue:chirp", GAME)
        self.assertIn('if (line) announce(announced(null, "clip.redClosing")); // the Red and Blue Lines share Taipei Metro\'s\n    else if (!fast) announce(announced(null, "clip.mrtClosing"), "cue:airport");', GAME.replace("\r\n", "\n"))
        self.assertIn('else if (!state.trip.line) announce(announced(null, "clip.mrtDoors"))', GAME)
        self.assertTrue(self.data["lines"]["rider.two"]["a"])

    def test_every_train_leaves_from_a_platform_without_anyone_asking(self):
        places = (ROOT / "apps/pasar/platform.js").read_text(encoding="utf-8")
        rides = re.findall(r'^    (\w+): \{ station: .*?ride: "(\w+)"', places, re.M)
        trips = {"mrtTaipei", "mrtAirport", "redShuanglian", "redTaipei", "blueXimen", "blueLongshan", "blueBack", "blueTaipei", "hsrTainan", "hsrTaipei"}
        self.assertEqual({ride for _, ride in rides}, trips)
        arrive = dict(re.findall(r'(\w+): "(\w+)"', re.search(r"const ARRIVE = \{(.*?)\};", places)[1]))
        self.assertEqual(set(arrive), trips)
        self.assertEqual(set(arrive.values()), {place for place, _ in rides})
        # Only a taxi driver asks where the player is going.
        self.assertEqual(set(re.findall(r'takeTaxi\("(\w+)"', GAME)), {"taxiStation", "taxiTemple", "taxiOpera"})

    def test_every_sign_has_its_reading_above_the_hanri(self):
        self.assertIn('y="${base - px * .98}" font-size="${px * .56}"', GAME)
        for path in (ROOT / "apps/pasar").glob("*.js"):  # no Hanri typed straight into a drawing
            for text in re.findall(r"<text[^>]*>([^<]*)</text>", path.read_text(encoding="utf-8")):
                self.assertNotRegex(text, r"[\u4e00-\u9fff]", path.name)

    def test_escalators_show_the_rail_system(self):
        self.assertIn('sign("mrt", PASAR_ESCALATOR.middle("down")', AIRPORT)
        self.assertIn('"Go down to the Airport MRT", "airportMrt"', HSR)
        self.assertIn('"Go down to the Red Line", "redLine"', HSR)
        self.assertIn('"Go down to the Blue Line", "blueLine"', HSR)
        self.assertIn('"Go down to the HSR", "hsr"', HSR)

    def test_the_stations_are_laid_out_like_the_real_ones(self):
        # Taipei, from west to east: Blue Line, Airport MRT, fast trains, Red Line, all underground. Tainan's trains are upstairs, on a viaduct.
        ways = re.findall(r'escalator\((\d+), "(\w+)", "[^"]+", "\w+", "[^"]+", (true|false)', HSR)
        self.assertEqual([(who, up) for _x, who, up in ways], [("toBlueLine", "false"), ("toAirportMrt", "false"), ("platTaipei", "false"), ("toRedLine", "false"), ("platTainan", "true")])
        self.assertEqual(sorted(int(x) for x, _who, _up in ways[:4]), [int(x) for x, _who, _up in ways[:4]])
        platforms = (ROOT / "apps/pasar/platform.js").read_text(encoding="utf-8")
        for x, who, up in ways:  # the way in, the person-sized portal and the way back all agree
            self.assertRegex(GAME, rf"\b{who}: \{{ scene: \"\w+\", x: {x}, y: 540, spot: \[{x}, 562\]")
            place = re.search(rf'\b{who}: \(\) => toPlatform\("(\w+)", false, "{who}"\)', GAME)[1]
            self.assertRegex(platforms, rf"\b{place}: \{{ station: \"\w+\", at: \[{x}, 690\], up: {'false' if up == 'true' else 'true'},")

    def test_the_title_screen_shows_the_version_and_shift_goes_on(self):
        self.assertIn('document.querySelector(".version").textContent', GAME)
        self.assertNotIn("has not been reviewed", (ROOT / "apps/pasar/index.html").read_text(encoding="utf-8"))
        self.assertGreaterEqual(GAME.count('class: "main next"'), 3)

    def test_every_counter_that_sells_train_tickets_has_a_machine(self):
        sold = re.search(r"const TICKETS = \{(.*)\};", GAME)[1]
        machines = re.search(r"const MACHINES = \{(.*?)\};", GAME)[1]
        self.assertEqual(set(re.findall(r'"(\w+)"', machines)), set(re.findall(r"(\w+): \{ \w+: \[", sold)))

    def test_arriving_opens_no_card_and_each_place_has_someone_to_ask(self):
        for name in ("arriveAtClinic", "changi", "backToAirport", "taipeiStation", "shuanglian", "longshan", "tainanStation", "nightMarket", "temple", "fly", "boardTrain"):
            body = re.search(rf"\n  function {name}\(.*?\n  \}}\n", GAME, re.S)[0]
            self.assertNotRegex(body, r"(?<!\.)\bcard\(", name)
        guides = re.findall(r"^    (\w+): \{ (?:when|text):", re.search(r"const INTROS = \{\n(.*?)\n  \};", GAME, re.S)[1], re.M)
        self.assertEqual(guides, ["ama", "clinic", "checkin", "info", "guideTaipei", "gateStaff", "guideTainan", "dou", "waiting", "fellow", "fruiter", "gong", "pupil", "fan", "uncle"])

    def test_mute_and_volume_are_everywhere_and_cover_every_sound(self):
        home = re.search(r"  function homePage\(.*?\n  \}", GAME, re.S)[0]
        self.assertIn("soundControl()", home)
        self.assertIn('$("tools").append(soundControl())', GAME)
        self.assertIn('{ class: "setting" }, soundControl()', GAME)
        self.assertIn("player.setVolume(PASAR_MUSIC.loudness())", GAME)
        for line in re.findall(r".*new Audio\(.*", GAME):
            self.assertIn("PASAR_MUSIC.loudness()", line)
        self.assertIn("VOLUME * quiet() * loudness()", MUSIC)
        self.assertIn("strength * loudness()", MUSIC)

    def test_a_new_game_starts_by_choosing_a_character(self):
        self.assertIn('onclick: createCharacter }, "New game")', GAME)
        heroes = re.search(r"const HEROES = \{\n(.*?)\n  \};", GAME, re.S)[1]
        self.assertEqual(re.findall(r"^    (\w+): \{", heroes, re.M), ["boy", "girl"])
        self.assertNotIn("later:", heroes.split("    girl:")[0])  # someone can always be chosen
        self.assertIn("start.disabled = Boolean(later);", GAME)
        self.assertIn("if (HEROES[hero].later) return;", GAME)
        self.assertIn("HEROES[hero] || HEROES.boy", GAME)  # a save file shows its character, even one from before there was a choice
        scenery = (ROOT / "apps/pasar/title.js").read_text(encoding="utf-8")
        for place in {"both", *re.findall(r'home: "(\w+)"', heroes)}:  # each has a background of its own
            self.assertRegex(scenery, rf"(?m)^    {place}: \[\(\) =>")

    def test_every_notebook_fact_can_be_heard_and_found(self):
        facts = re.search(r"const FACTS = \{\n(.*?)\n  \};", NOTEBOOK, re.S)[1]
        self.assertEqual(facts.count("title:"), len(re.findall(r"^    \w+: \{", facts, re.M)))
        self.assertEqual(len(re.findall(r"\b(?:when: state|who: who) =>", facts)), facts.count("title:"))
        for say in re.findall(r"say: (\[\[.*?\]\])", facts):
            for _label, key in json.loads(say):
                self.assertTrue((self.data["words"].get(key) or self.data["lines"][key])["a"], key)

    def test_notes_and_facts_stay_out_of_the_save_files(self):
        self.assertNotIn("tli-game-notebook", GAME)
        self.assertIn('const STORE = "tli-game-notebook"', NOTEBOOK)

    def test_the_spacebar_works_every_small_game_with_a_button(self):
        self.assertEqual(GAME.count("spaceButton("), 5)  # the suitcase, the fears, cooking the soup, drinking it and bowing
        self.assertNotIn("main heave\"", GAME)
        self.assertIn('new Audio("say-meow.mp3")', re.search(r"  function petCat\(.*?\n  \}", GAME, re.S)[0])

    def test_a_wrong_answer_ends_the_conversation(self):
        self.assertNotIn(" until(", GAME)
        self.assertNotRegex(GAME, r"while \(await (?:reply|choose)\((?!\"doctor\", \"doctor\.know\"|\"ama\", \"ama\.list\")")
        self.assertIn("async function goodbye(who, id) { await say(who, id); throw new Left(); }", GAME)

    def test_nobody_offers_more_than_three_replies(self):
        for call, listed in re.findall(r"\b(reply|choose)\(([^;\n]*)", GAME):
            for replies in re.findall(r'\[((?:"me\.\w+"(?:, )?)+)\]', listed):
                most = {"reply": 3, "choose": 2}[call]  # choose adds "say it again"
                self.assertLessEqual(replies.count('"me.'), most, listed)
        asked = re.search(r"const ASKED = \{(.*?)\n  \};", GAME, re.S)[1]
        for line in asked.strip().splitlines():
            self.assertLessEqual(line.count('"me.'), 3, line)

    def test_only_petting_the_cat_saves(self):
        pet = re.search(r"  function petCat\(.*?\n  \}", GAME, re.S)[0]
        self.assertEqual((pet.count("saveFiles()"), GAME.count("saveFiles()")), (1, 1))  # nothing else opens the files
        self.assertEqual(GAME.count("writeFile("), 4)  # the function, saving, and deleting here or on the title screen
        self.assertEqual(GAME.count("writeFile(i, { at:"), 1)  # only one of them saves
        self.assertNotIn("pagehide", GAME)
        self.assertNotIn("cuddle", GAME)  # its words used to get stuck on the screen

    def test_the_fast_train_leaves_only_from_taipei_and_tainan(self):
        self.assertEqual(set(re.findall(r'clerk: "(\w+)"', HSR)), {"hsrTaipei", "hsrTainan"})
        self.assertNotIn('"hsr"', AIRPORT)

    def test_every_map_in_the_game_has_a_dot(self):
        scenes = set(re.findall(r"^    (\w+):", re.search(r"  const SCENES = \{\n(.*?)\n  \};", GAME, re.S)[1], re.M))
        spots = re.search(r"const mapSpot = \(\) => (.*)", GAME)[1]
        self.assertEqual(scenes - set(re.findall(r"(\w+): \[", spots)), set())
        dots = {name for more in re.findall(r"more: \{ (.*?) \}", MAP) for name in re.findall(r"(\w+): \[", more)}
        platforms = (ROOT / "apps/pasar/platform.js").read_text(encoding="utf-8")
        self.assertEqual(dots, {"deck", "mart", "ximending", *re.findall(r'^    (\w+): \{ station:', platforms, re.M)})

    def test_buses_take_turns_and_nobody_asks_where_you_are_going(self):
        street = (ROOT / "apps/pasar/street.js").read_text(encoding="utf-8")
        self.assertIn('to: bus.to === "clinic" ? "changi" : "clinic"', street)
        # No bus driver asks where you are going: a bus has a number and a route
        self.assertEqual([key for key in self.builder.dialogue if re.match(r"bus\w*\.where", key)], [])
        self.assertEqual([key for key, line in self.builder.dialogue.items() if key.startswith("bus") and re.search("底位|底落|[?？]", line["Hokkien"])], [])
        rides = dict(re.findall(r'^    (\w+): \{ kinds: \["singaporeBus"\], number: "(\w+)"', GAME, re.M))
        self.assertEqual(rides, {"clinic": "99", "clinicAlone": "99", "clinicHome": "99", "fromClinic": "99", "changi": "502", "changiOn": "36", "fromChangi": "36", "block505": "502"})
        self.assertIn('NUMBERS = { clinic: "99", changi: "502" }', street)
        # Every bus the game takes really stops there
        for stop, numbers in (("busMarket", {"99", "502"}), ("oppClinic", {"99"})):
            self.assertLessEqual(numbers, set(re.findall(r'"(\w+)"', re.search(rf'{stop}: \{{ name.*?numbers: \[(.*?)\]', street)[1])))
        self.assertNotIn('kinds: ["bus"]', GAME)  # Taipei has the MRT, and Tainan taxis
        self.assertIn("bank: 800", GAME)

    def test_every_thing_in_the_flat_has_a_word_and_a_story(self):
        things = set(re.findall(r'^    (\w+): \["(?:flat|bedroom|gong)", ', GAME, re.M))
        self.assertGreaterEqual(len(things), 22)
        self.assertFalse(things & {"sofa", "bed", "chair"})  # you sit on these
        self.assertEqual({key[6:] for key in self.data["lines"] if key.startswith("thing.")}, things)  # every one has its word
        self.assertNotIn("EXIT", (ROOT / "apps/pasar/block.js").read_text(encoding="utf-8"))  # nobody has one at home

    def test_an_admin_character_needs_the_password_and_keeps_the_hat(self):
        self.assertRegex(GAME, r'const ADMIN = "[0-9a-f]{64}";')  # the digest, never the password
        create = re.search(r"  function createCharacter\(\).*?\n  \}", GAME, re.S)[0]
        self.assertIn("digestOf(password.value) !== ADMIN", create)
        wardrobe = re.search(r"  function openWardrobe\(\).*?\n  \}", GAME, re.S)[0]
        self.assertIn('part !== "hat" || !admin()', wardrobe)
        self.assertIn('key !== "admin"', wardrobe)
        self.assertIn("state.ticket || admin()", GAME)
        for way in ("toTpeGate", "changiIn"):
            self.assertIn(f"{way}: () => checked() ?", GAME)
        self.assertIn("cleared() ? openBarrier()", GAME)
        self.assertNotIn("figure(LOOKS.me)", GAME)  # every drawing of the player wears the clothes

    def test_the_stone_lions_never_speak_and_only_one_has_the_key(self):
        self.assertFalse([key for key in self.data["lines"] if key.startswith("lion")])  # only a narrator does
        lions = re.search(r"  async function talkLion\(.*?\n  \}\n", GAME, re.S)[0]
        self.assertNotIn("say(", lions)
        self.assertRegex(lions, r'if \(who === "lionF"\) \{[^}]*Take the key')
        self.assertIn('state.temple.key !== "look"', lions)  # nothing to find before the keeper has asked

    def test_the_morning_market_is_in_taipei_and_the_opera_in_tainan(self):
        taipei, tainan = MAP.split("    taipei: { line:")[1].split("    tainan: { line:")
        self.assertIn('go: "morning"', taipei)
        self.assertIn('go: "opera"', tainan.split("// ---- Drawing")[0])
        self.assertIn('exitTwo: () => enter("morning")', GAME)  # the real market is by Exit 2
        self.assertLessEqual({"veg", "farmer", "kueh", "sakya", "pupil", "fan", "actor"}, build_pasar.TAIPEI_SPEAKERS)

    def test_english_uses_lomari_for_hokkien_words(self):
        hanri = re.compile(r"[\u3400-\u9fff]")
        english = re.findall(r"^English: (.*)$", (ROOT / "apps/pasar/dialogue.txt").read_text(encoding="utf-8"), re.M)
        english += [word[2] for word in json.loads((ROOT / "apps/pasar/story.json").read_text(encoding="utf-8"))["words"].values()]
        english += re.findall(r'about: "(.*?)"', MAP)
        self.assertEqual([text for text in english if hanri.search(text)], [])
        code = re.sub(r"(?m)(?<!:)//.*$", "", GAME)
        self.assertEqual(re.findall(r".{20}(?:阿媽|阿公)(?! · ).{10}", code), [])
        self.assertNotRegex(GAME + MAP + NOTEBOOK + "".join(english), "ā-(?:mà|kông)")  # names take a capital

    def test_a_kong_lives_in_wanhua_off_the_blue_line(self):
        self.assertIn('toGong: { scene: "longshan"', GAME)
        self.assertIn('fromGong: () => enter("longshan"', GAME)
        self.assertEqual(self.builder.dialogue["place.longshan"]["Reading"], "龍山寺[령산ˉ시]站[잠ˉ]")
        self.assertNotIn("toGong", HSR)

    def test_the_blue_line_stops_at_ximen_and_goes_on(self):
        onward = dict(re.findall(r'^    (\w+): \{ kinds: \["mrt"\], line: "blue", onward: "(\w+)"', GAME, re.M))
        self.assertEqual(onward, {"blueXimen": "blueLongshan", "blueBack": "blueTaipei"})
        ximen = (ROOT / "apps/pasar/ximen.js").read_text(encoding="utf-8")
        self.assertEqual(len(re.findall(r'"#\w{6}"', re.search(r"const RAINBOW = \[(.*?)\]", ximen)[1])), 6)
        self.assertEqual("".join(reversed(re.findall(r'"(\w)"', re.search(r"const letters = \[(.*?)\]", ximen)[1]))), "TAIPEI")

    def test_the_neighbours_are_silent_until_spoken_to(self):
        self.assertNotIn("speak(", re.search(r"  function runHail\(.*?\n  \}", GAME, re.S)[0])

    def test_the_duck_hat_teleports_but_never_past_the_story(self):
        body = re.search(r"  function teleport\(.*?\n  \}", GAME, re.S)[0]
        self.assertIn("visiting() || together() || shopping()", body)
        self.assertIn("admin() && chosen.go ?", GAME)

    def test_the_lift_sets_off_at_the_press_of_a_button(self):
        self.assertIn("buttons: pressButton, down:", GAME)  # a way, not a talk
        self.assertNotIn("Which floor?", GAME)

    def test_signs_in_taiwan_use_taipei_sandhi(self):
        read = lambda key: self.builder.dialogue[key]["Reading"]
        self.assertEqual((read("sign.opera"), read("place.opera")), ("歌仔戲[과ˉ아ˆ히]", "歌仔戲[과ˉ아ˆ히]"))
        self.assertEqual((read("sign.oyster"), read("place.harbour")), ("蚵仔煎[오아ˆ졘ˆ]", "碼頭[뻬ˆᄐᅷˊ]"))
        self.assertEqual(read("me.goOpera"), "去[킈ˋ]看[콸ˋ]歌仔戲[과ˉ아ˊ히].")  # the player keeps a Singapore accent
        self.assertEqual(read("place.hawker"), "小販中心[쇼ˊ환ˋ뎡ˉ심ˆ]")
        listed = set(re.findall(r"^\[([\w.]+)\]", (ROOT / "apps/pasar/dialogue.txt").read_text(encoding="utf-8"), re.M))
        self.assertEqual(build_pasar.TAIWAN_SIGNS - listed, set())

    def test_the_escalator_announcement_plays_every_other_time(self):
        self.assertIn("carriedOn = false, quiet = true;", GAME)  # so the first ride has it
        self.assertIn("quiet = !quiet;", GAME)
        self.assertIn("speed: quiet ? 2 : 1 }", GAME)
        self.assertIn('if (!quiet) announce(announced("escalator.say", "clip.escalator"));', GAME)

    def test_the_world_map_opens_a_smaller_map_at_once(self):
        self.assertIn("const pick = key => area ? worldMap(area, key) : worldMap(key);", GAME)
        self.assertNotIn("`Explore ", GAME)

    def test_the_map_font_has_every_place_name(self):
        from fontTools.ttLib import TTFont
        text = (ROOT / "apps/pasar/dialogue.txt").read_text(encoding="utf-8")
        names = re.findall(r"^\[(?:place\.\w+|sign\.clinic)\].*\nHokkien: (.*)$", text, re.M)
        font = set(TTFont(ROOT / "assets/fonts/tli-map-hanri-v1.woff2").getBestCmap())
        self.assertEqual({letter for name in names for letter in name if "\u3400" <= letter <= "\u9fff" and ord(letter) not in font}, set())

    def test_bubbles_under_a_roof_hide_until_it_fades(self):
        # Every scene with a fading roof is in `roofed`, so that no quest bubble pokes through it
        roofs = (GAME + TEMPLE).count('<g id="roof">')
        self.assertEqual(roofs, 2)
        self.assertIn("({ market: ROOM, temple: PASAR_TEMPLE.room })[state.scene]", GAME)
        self.assertIn('toggle("covered", Boolean(roofed()) && !inside)', GAME)

    def test_the_map_is_wide_and_knows_nothing_of_journeys(self):
        self.assertIn("SIZE = [1000, 560]", MAP)
        self.assertNotRegex(MAP, r"(?:about|how): \{|HOMES")
        self.assertNotRegex(GAME, r"state\.home\b|Start from")
        for x, y in re.findall(r"(?:at|scroll): \[(\d+), (\d+)\]", MAP):
            self.assertTrue(0 < int(x) < 1000 and 0 < int(y) < 560, (x, y))

    def test_only_promising_to_come_again_stops_the_cake(self):
        tea = re.search(r"  async function talkGong\(.*?\n  \}\n", GAME, re.S)[0]
        self.assertEqual(tea.count("break;"), 1)
        self.assertIn('if (answer === "me.nextTime") break;', tea)
        self.assertIn('home: { line: "place.gong"', MAP)
        self.assertLessEqual({"gong", "mei"}, build_pasar.TAIPEI_SPEAKERS)

    def test_the_opera_shows_one_act_at_a_time_and_cannot_be_failed(self):
        drawn = set(re.findall(r"^      (\d): ", OPERA, re.M))
        self.assertEqual(drawn, {"0", "1", "2", "3", "4"})
        play = re.search(r"  async function talkFan\(.*?\n  \}\n", GAME, re.S)[0]
        self.assertIn("finally { showAct(0); }", play)  # leaving halfway clears the stage
        self.assertNotIn("return say", play)  # a wrong answer goes on with the play

    def test_lunch_ends_with_returning_the_tray(self):
        self.assertIn("state.atTable = state.tray = true", GAME)
        self.assertIn("state.tray = false;", re.search(r"  function returnTray\(.*?\n  \}", GAME, re.S)[0])

    def test_the_noodle_seller_has_every_noodle_and_an_extra_fishball_for_thanks(self):
        words = [self.builder.dialogue[f"noodle.{name}"]["Hokkien"] for name in self.builder.story["orders"]["noodle"]["items"]]
        self.assertEqual(words, ["麵囝", "麵薄", "粿條", "米粉", "麵線", "黃麵", "米篩目"])
        self.assertEqual(json.loads(re.search(r"const NOODLES = (\[.*?\]);", GAME)[1]), self.builder.story["orders"]["noodle"]["items"])
        self.assertIn('if (extra) await say("noodleman", "noodleman.soft");', GAME)

    def test_the_groceries_end_with_eating_the_soup(self):
        cook = re.search(r"  async function cookWithAma\(.*?\n  \}\n", GAME, re.S)[0]
        self.assertIn('state.pasar.stage = "eat"', cook)
        self.assertNotIn('"done"', cook)
        self.assertIn('state.pasar.stage = "done"', re.search(r"  async function eatWithAma\(.*?\n  \}\n", GAME, re.S)[0])

    def test_the_soup_uses_everything_on_the_counter_once(self):
        foods = re.findall(r"^    (\w+): `<path", re.search(r"const IN_SOUP = \{(.*?)\n  \};", GAME, re.S)[1], re.M)
        recipe = json.loads(re.search(r"const RECIPE = (\[.*\]);", GAME)[1])
        self.assertEqual(sorted(foods), sorted(step[0] for step in recipe if step[0] != "boil"))

    def test_the_bus_home_from_the_clinic_is_across_the_road(self):
        street = (ROOT / "apps/pasar/street.js").read_text(encoding="utf-8")
        self.assertIn('busClinic: { scene: "clinicStop"', GAME)
        self.assertIn('code: "28499"', street)
        self.assertIn('code: "28491"', street)
        self.assertNotIn("busStop(", CLINIC)  # the clinic is indoors now

    def test_feet_on_a_seat_only_where_the_seats_face_each_other(self):
        bus = (ROOT / "apps/pasar/bus.js").read_text(encoding="utf-8")
        self.assertIn('pole(X(ENTRANCE) - 112, false, "", 1, 636); pole(X(ENTRANCE) + 112, false, "", -1, 636);', bus)
        self.assertIn('pole(x, true, who, look.stairs ? Math.sign(DOOR - x) : 0);', bus)  # two card readers at each door
        self.assertIn("put(NEAR, turned(BAY - 112, NEAR", bus)  # the wheelchair cushion is on the staircase wall
        self.assertIn("[780, 704, 628, 552].forEach((far, i) => bench(far, 592", bus)  # four between the doors
        self.assertIn("[1445, 1369, 1293].forEach((far, i) => { bench(far, 592", bus)
        self.assertIn("benchBack(far, NEAR", bus)  # three sideways seats on each side
        self.assertIn("rest: i < 2 ? 1638 : null", bus)
        self.assertIn("across(1638, { back: true, rest: LAST }", bus)
        self.assertIn("That's gross", GAME)

    def test_a_bus_stops_in_its_bay(self):
        street = (ROOT / "apps/pasar/street.js").read_text(encoding="utf-8")
        self.assertIn("rect(STAND - 220, TOP + 14, 440, 82", street)

    def test_the_supermarket_takes_vouchers_and_cash_at_both_places(self):
        self.assertIn("vouchers: { 10: 10, 5: 20 }", GAME)  # $200
        self.assertIn("card.disabled = sum + value > price", GAME)  # no change for vouchers, so never more than the price
        for who in ("cashier", "selfPay"):
            self.assertIn(f'await payAtMart("{who}", `total.${{owing()}}`, owing())', GAME)

    def test_the_till_can_say_every_total(self):
        prices = {name: int(price) for name, price in re.findall(r'(\w+): \["label\.\w+", (\d+)\]', re.search(r"const MART = \{(.*?)\};", GAME)[1])}
        self.assertEqual(len(prices), 9)
        most = sum(prices.values()) + 2  # 阿媽 wants two portions of vegetables
        self.assertEqual({key for key in self.data["lines"] if key.startswith("total.")}, {f"total.{number}" for number in range(1, most + 1)})

    def test_groceries_can_be_bought_in_either_shop(self):
        self.assertNotRegex(GAME, r"state\.pasar\.shop|wanted\(\"(?:wet|mart)\"")
        shelves = set(re.findall(r"(\w+): \[", re.search(r"const SHELVES = \{(.*?)\};", GAME)[1]))
        for shelf in shelves:  # open at any time, not only during the quest
            self.assertNotIn("when:", re.search(rf"^    {shelf}: \{{.*", GAME, re.M)[0])

    def test_singapore_and_taiwan_keep_their_own_words(self):
        line = lambda key, text: self.builder.misplaced(key, self.builder.line(text, "", silent=True))
        self.assertEqual(line("ama.x", "坐捷運"), ["捷運"])
        self.assertEqual(line("gong.x", "去巴剎"), ["巴剎"])
        self.assertEqual(line("me.x", "去巴剎"), [])
        self.assertEqual(len(line("me.x", "去巴剎 坐捷運")), 2)
        self.assertEqual(self.builder.dialogue["label.taxi"]["Hokkien"], "計程車")  # 德士 is Singapore's

    def test_two_endings_in_a_row_keep_their_tones(self):
        line = self.data["lines"]["keeper.found"]
        self.assertEqual(line["g"][0]["w"][-1], {"b": "’둏", "r": "", "n": "둏", "t": "뽀ˊ"})
        self.assertEqual([segment["unit"] + str(segment["tone"]) for segment in line["a"]][-1], "뽀4")

    def test_coming_back_with_the_money_goes_straight_to_paying(self):
        self.assertIn("sale?.conversation || TALK[who]()", GAME)
        self.assertEqual(GAME.count("await waitForMoney("), 2)  # a seller, and a ticket machine

    def test_the_suitcase_is_only_there_if_you_checked_one_in(self):
        self.assertIn('state.luggage = await choose("checkin", "checkin.luggage"', GAME)
        self.assertIn('riding("mrtTaipei") && state.luggage', GAME)

    def test_taiwan_has_post_office_cash_machines(self):
        places = re.findall(r'^    atm\w+: \{ scene: "(\w+)".*Post office', GAME, re.M)
        self.assertEqual(places, ["airport", "taipeiStation", "shuanglian", "tainanStation"])
        self.assertIn("atmTw", build_pasar.TAIPEI_SPEAKERS)

    def test_nobody_leaves_the_supermarket_without_paying(self):
        self.assertIn("fromMart: leaveMart", GAME)
        stop = re.search(r"  async function talkMartStaff\(.*?\n  \}", GAME, re.S)[0]
        self.assertIn("state.basket = []", stop)  # someone without enough money can give it back
        self.assertIn("finally { stopped = false", stop)

    def test_the_bus_stop_is_across_a_road_with_lights(self):
        street = (ROOT / "apps/pasar/street.js").read_text(encoding="utf-8")
        self.assertIn('busMarket: { scene: "busStop"', GAME)
        self.assertNotIn('busStop("busMarket"', GAME)  # the hawker centre has no bus stop
        for name, code, numbers in (("Blk 454", "28409", ["99", "157", "185", "198", "198A", "335", "502", "657"]), ("Blk 502", "28401", ["49", "99", "157", "185", "198", "334", "502", "657"])):
            self.assertIn(f'{{ name: "{name}", code: "{code}", numbers: {json.dumps(numbers)} }}', street)
        self.assertIn("if (!green()) solids.push(gate);", street)
        for step in ('toStop: () => enter("busStop")', 'toHawker: () => enter("market"', 'toMart: () => enter("mart")', 'if (!unpaid()) return enter("deck"'):
            self.assertIn(step, GAME)

    def test_the_void_deck_is_between_the_market_and_the_lift(self):
        for step in ('toDeck: () => enter("deck")', 'fromDeck: () => enter("market"', 'lift.at === 1 ? enter("deck"'):
            self.assertIn(step, GAME)

    def test_leaving_for_the_title_screen_and_deleting_a_file_ask_first(self):
        title = GAME.split("  function toTitle() {")[1].split("\n  }\n")[0]
        self.assertTrue(title.strip().startswith("warn("))
        self.assertNotIn("TliAccessGate", title)  # the game stays unlocked
        self.assertIn('state.begun ? el("button", { type: "button", onclick: toTitle }, "Title screen")', GAME)
        self.assertIn('onclick: () => deletePage(i) }, "Delete")', GAME)
        self.assertNotIn("onclick: loadPage", GAME)  # the click itself would be shown as the message
        self.assertEqual(GAME.count("writeFile(i, null)"), 2)  # beside a cat, and on the title screen

    def test_the_world_map_picks_land_and_the_closer_maps_pick_scrolls(self):
        self.assertEqual(set(re.findall(r'^    (\w+): "M|SHAPES = \{ (\w+):', MAP, re.M)), {("", "singapore"), ("taipei", ""), ("tainan", "")})
        self.assertIn('el(area ? "button" : "div", { class: `scroll', GAME)
        self.assertIn("OpenStreetMap contributors", GAME)
        self.assertIn('$("homeArt").replaceChildren()', GAME)  # two maps would share their ids

    def test_white_paths_on_the_map_are_only_inside_buildings(self):
        self.assertEqual(MAP.count(".map(passage)"), 1)
        self.assertIn("AREAS[name].inside.map(passage)", MAP)
        self.assertNotIn("M428", re.search(r'inside: \["M176.*', MAP)[0])  # the walkway from the market is outdoors

    def test_every_english_sign_has_its_hokkien(self):
        labels = {line["English"].upper() for key, line in self.builder.dialogue.items() if key.startswith("label.")}
        self.assertIn('labels[words.replace(/ \\d+$/, "")]', GAME)
        for path in (ROOT / "apps/pasar").glob("*.js"):
            for text in re.findall(r">([^<>${}`]*[A-Za-z]{2}[^<>${}`]*)</text>", path.read_text(encoding="utf-8")):
                text = re.sub("[←→↑↓▲▼]|· [A-Z]{3}$", "", text).strip().upper()
                if path.name not in ("map.js", "title.js") and "&" not in text and text not in ("HSR", "MRT"):
                    self.assertTrue({text, re.sub(r" \d+$", "", text)} & labels, (path.name, text))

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
