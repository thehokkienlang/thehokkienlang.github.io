"""Build the game into _site/game/ (docs/pasar-prototype.md).

tools/build_site.py does this for the published site. Run this alone to refresh the game in a built _site/.
The dialogue is apps/pasar/dialogue.txt, which Haru edits; its words and their citation
readings are listed in apps/pasar/story.json. This works out the tone sandhi inside each tone
group with the engine's own tables, then the Singapore marks and audio. It stops if a word or
a recording is missing, or if a Reading in the dialogue is not the one worked out here.
--readings rewrites the Reading lines instead, after the Hokkien has been changed.
"""

from __future__ import annotations

import csv
import functools
import json
import re
import shutil
import sys
import unicodedata
from itertools import product
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "apps" / "pasar"
OUTPUT = ROOT / "_site" / "game"
PAGE_FILES = ("index.html", "styles.css", "gate.js", "game.js", "map.js", "money.js", "airport.js", "hsr.js", "night.js", "temple.js", "morning.js", "opera.js", "gong.js", "train.js", "shuanglian.js", "longshan.js", "ximen.js", "escalator.js", "street.js", "mart.js", "bus.js", "platform.js", "plane.js", "changi.js", "clinic.js", "flat.js", "block.js", "transport.js", "music.js", "title.js", "notebook.js", "hsr-station.mp3", "hsr-train.mp3", "mrt-train.mp3",
              # Clips of the real train announcements: CLIPS in game.js
              "say-mrt-taipei.mp3", "say-mrt-airport.mp3", "say-mrt-doors.mp3", "say-mrt-closing.mp3",
              "say-mrt-transfer.mp3", "say-red-shuanglian.mp3", "say-red-taipei.mp3", "say-red-closing.mp3", "say-escalator.mp3",
              "say-blue-longshan.mp3", "say-blue-ximen.mp3", "say-blue-taipei.mp3", "calm-spring-breeze.mp3", "cheery-spring-breeze.mp3",
              "say-hsr-welcome.mp3", "say-hsr-taipei.mp3", "say-hsr-tainan.mp3", "say-hsr-reminder.mp3",
              "say-hsr-left.mp3", "say-hsr-right.mp3", "say-bus-bell.mp3", "say-meow.mp3")
MARKS = {"1": "ˆ", "2": "ˋ", "3": "", "4": "ˊ", "5": "ˉ"}
# People in Taiwan speak with Taipei tones; everyone else, and the player, with Singapore ones.
TAIPEI_SPEAKERS = {"atmTw", "flyer", "factTw", "escalator", "hsrTainan", "taxiStation", "taxiTemple", "departures", "officer", "info", "mrt", "hsr", "dou", "oyster", "chicken", "taro", "street", "diner", "uncle", "granny", "helper", "keeper", "veg", "farmer", "kueh", "sakya", "pupil", "fan", "actor", "taxiOpera", "gong", "mei", "staff", "rider", "elder", "train", "crew", "seat", "cart", "mate", "clip", "lost", "porter", "shuang", "chief", "folk"}
# What is written in Taiwan, and the names of places there, follow the place too. People keep their own accent wherever they go.
TAIWAN_SIGNS = {*(f"place.{name}" for name in "taipei tainan taoyuan taipeiStation tainanStation shuanglian longshan ximen ximending night opera morning temple harbour gong".split()),
                *(f"sign.{name}" for name in "passport customs luggage mrt airportMrt redLine blueLine hsr singapore shuanglian dou oyster chicken taro veg kueh wenchang opera tianchi temple post".split()),
                *(f"label.{name}" for name in ("taoyuanAirport tickets southbound northbound tainan taichung kaohsiung chiayi nangang keelung hualien taipei shuanglian longshanTemple ximenStation platform1 platform2 onTime "
                                               "tainanStationHighSpeedRail taipeiStation station taxi").split()),
                *(f"word.{name}" for name in "wenchang tianchi tann ngoo lim songshan xindian xinyi post taxiTw".split())}


def in_taiwan(key):
    """Whether a line is read with Taipei sandhi: said by someone in Taiwan, or written there."""
    return key.split(".")[0] in TAIPEI_SPEAKERS or key in TAIWAN_SIGNS or key.startswith("thing.gong")


LOW_MARKS = {"1": "ꞈ", "2": "ˎ", "3": "", "4": "ˏ", "5": "ˍ"}
CHECKED_FINALS = set("ᆨᆮᆸᇂᆭᆶ")
SYLLABLE = re.compile(r"([가-힣][ᆨ-ᇿퟋ-ퟻ]*|[ᄀ-ᅟꥠ-ꥼ]+[ᅠ-ᆧힰ-ퟆ]+[ᆨ-ᇿퟋ-ퟻ]*)([1-5]?)")
HANGUL_WORD = re.compile(r"[가-힣ᄀ-ᇿ]+[ˆˋˊˉ]?")


# Scenes still being vetted sit below this line in dialogue.txt, and are not built.
DRAFTS = "\n# ==== DRAFTS ====\n"
BLOCK = re.compile(r"^\[(?P<id>[\w.]+)\]", re.M)


def read_dialogue(text):
    """{id: {"Hokkien", "Reading", "English", "Note"}} from dialogue.txt, up to the drafts."""
    return read_blocks(text.partition(DRAFTS)[0])


def read_blocks(text):
    lines = {}
    for part in re.split(r"^(?=\[[\w.]+\])", text, flags=re.M)[1:]:
        key = BLOCK.match(part)["id"]
        if key in lines:
            raise ValueError(f"[{key}] appears twice")
        lines[key] = {name: value.strip() for name, value in
                      re.findall(r"^(Hokkien|Reading|English|Note):(.*)$", part, flags=re.M)}
        for name in ("Hokkien", "Reading", "English"):
            if name not in lines[key]:
                raise ValueError(f"[{key}] has no {name} line")
        lines[key]["Hokkien"] = lines[key]["Hokkien"].replace("'", "’").replace("‘", "’")
    return lines


def shown_reading(line):
    return " ".join("".join(word["b"] + (f"[{word['r']}]" if word["r"] else "") + word.get("t", "")
                            for word in group["w"]) + group["p"] for group in line["g"])


def citation(reading):
    """A new word's Reading, written as the game shows it, as a dictionary reading: 진ˊ서ˋ is 진1서2."""
    digits = re.sub("[ˆˋˊˉ]", lambda mark: next(tone for tone, sign in MARKS.items() if sign == mark[0]), reading)
    parts = [[match[1], match[2]] for match in SYLLABLE.finditer(digits)]
    if not parts or "".join(unit + tone for unit, tone in parts) != digits:
        raise ValueError(f"{reading} is not a Hangul reading with tone marks")
    for part in parts[:-1]:
        if part[1] == "4" and not is_checked(part[0]):
            part[1] = "1"  # the Singapore rise, which group() puts back
    return "".join(unit + tone for unit, tone in parts)


def is_checked(unit: str) -> bool:
    last = unit[-1]
    if "가" <= last <= "힣":
        final = (ord(last) - 0xAC00) % 28
        return bool(final) and chr(0x11A7 + final) in CHECKED_FINALS
    return last in CHECKED_FINALS


class Builder:
    def __init__(self, text=None, story=None):
        sys.path.insert(0, str(ROOT / "tools"))
        from build_content import lesson_engine
        from build_dictionary_json import audio_for_reading
        self.engine = lesson_engine()
        self.audio_for_reading = audio_for_reading
        self.story = story or json.loads((SOURCE / "story.json").read_text(encoding="utf-8"))
        self.text = text or (SOURCE / "dialogue.txt").read_text(encoding="utf-8-sig")
        self.dialogue = read_dialogue(self.text)
        self.drafts = read_blocks(self.text.partition(DRAFTS)[2])
        # Words waiting to be checked: used in the game, but not in the dictionary yet.
        self.new = {key: self.dialogue.pop(key) for key in [*self.dialogue] if key.startswith("word.")}
        self.guesses = {line["Hokkien"]: [line["Hokkien"], citation(line["Reading"]), line["English"]] for line in self.new.values()}
        self.words = {**self.guesses, **self.story["words"]}
        with (ROOT / "data/hokkien_hanri_dict.tsv").open(encoding="utf-8", newline="") as file:
            entries = {row["entry_id"]: (row["hanri"].rstrip("ˆˋˊˉ"), row["reading"].rstrip("*")) for row in csv.DictReader(file, delimiter="\t")}
        known = {(hanri, reading) for hanri, reading in entries.values()}
        # The dictionary marks the words that are only said in Singapore (and mostly Malaysia too), or only in Taiwan.
        with (ROOT / "data/dictionary_categories.tsv").open(encoding="utf-8", newline="") as file:
            self.regional = {entries[row["entry_id"]]: row["category"] for row in csv.DictReader(file, delimiter="\t") if row["category"] in ("singapore", "taiwan")}
        for key, (hanri, reading, _gloss) in self.story["words"].items():
            if (hanri.rstrip("ˆˋˊˉ"), reading) not in known:
                raise ValueError(f"{key}: no dictionary entry {hanri} {reading}")

    def draft(self, key):
        """A draft's line. A ? marks a guessed word, and there is no audio if a recording is missing."""
        value = self.drafts[key]
        line = self.line(value["Hokkien"], value["English"], silent=True)
        for group in line["g"]:
            for word in group["w"]:
                if word.get("k") in self.guesses:
                    word["r"] += "?"
        return line

    def units(self, reading):
        """The syllables of a stored reading with their tone digits (none means 3)."""
        found = [[match[1], match[2] or "3"] for match in SYLLABLE.finditer(reading)]
        if "".join(match[0] for match in SYLLABLE.finditer(reading)) != reading:
            raise ValueError(f"Cannot split the reading {reading}")
        return found

    @functools.lru_cache(maxsize=None)  # the editor builds the game again at every save
    def audio(self, reading):
        """Recordings for a reading whose Singapore tones are already written out."""
        result = self.audio_for_reading(self.engine, ROOT / "public/audio", reading, "taipei")
        if result["missing"] or not result["segments"]:
            raise ValueError(f"No complete recording for {reading}: {result['missing']}")
        return result["segments"]

    def split_words(self, text):
        """The longest listed word at each place: 想欲食菜頭粿 is 想欲, 食 and 菜頭粿."""
        words, rest = [], text
        while rest:
            word = next((rest[:end] for end in range(len(rest), 0, -1) if rest[:end] in self.words), None)
            if not word:
                raise ValueError(f"No word in story.json starts {rest!r} (in {text!r})")
            words.append(word)
            rest = rest[len(word):]
        return words

    def group(self, text, taipei=False):
        """One tone group: its display tokens, its stored (Taipei) reading and its Singapore one."""
        body, _, tail = text.partition("’")
        neutral = first = ""
        if text in self.words:  # 食飽’쀄 is an entry of its own
            words = [text]
        else:
            words = self.split_words(body)
            known = self.story["neutral"]
            first = next((tail[:end] for end in range(1, len(tail)) if tail[:end] in known and tail[end:] in known), "") if tail not in known else ""  # two endings, like ’둏뽀ˊ
            if tail and tail not in known and not first:
                raise ValueError(f"Unknown neutral syllable ’{tail}")
            neutral = tail
        parsed = []
        for key in words:
            reading, _, own_tail = self.words[key][1].partition("’")
            parsed.append((key, self.units(reading), own_tail))
        for _key, units, _tail in parsed[:-1]:
            unit, tone = units[-1]
            table = self.engine.CHECKED_TONE_SANDHI_MAP if is_checked(unit) else self.engine.TONE_SANDHI_MAP
            units[-1][1] = table.get(tone, tone)
        flat = [unit for _key, units, _tail in parsed for unit in units]
        written = lambda pairs: "".join(unit + (tone if tone != "3" else "") for unit, tone in pairs)
        stored = written(flat)
        # Singapore: an open syllable said with tone 1 before another in its group rises (tone 4).
        # Taipei speakers keep the stored tones.
        shown = [[unit, "4" if not taipei and tone == "1" and index < len(flat) - 1 and not is_checked(unit) else tone]
                 for index, (unit, tone) in enumerate(flat)]
        tokens, spoken, index = [], "", 0
        for key, units, own_tail in parsed:
            part = shown[index:index + len(units)]
            index += len(units)
            base = self.words[key][0].partition("’")[0]
            # The engine needs the Hanri to know 仔 and 个 once their tone has changed: 今仔日 plays 긴5나4띧1.
            sounds = "".join(unit + tone for unit, tone in part)
            spoken += sounds if HANGUL_WORD.fullmatch(base) else f"[{base}{sounds}]"
            if HANGUL_WORD.fullmatch(base):
                token = {"b": units[0][0], "r": LOW_MARKS[part[0][1]], "k": key}
            else:
                token = {"b": base, "r": "".join(unit + MARKS[tone] for unit, tone in part), "k": key}
            tokens.append(token)
            if own_tail:
                stored += "’" + own_tail
                spoken += "’" + own_tail
                token["t"] = "’" + self.words[key][0].partition("’")[2]
        if neutral:
            digits = re.sub("[ˆˋˊˉ]", lambda mark: next(tone for tone, sign in MARKS.items() if sign == mark[0]), neutral)
            stored += "’" + digits
            spoken += "’" + (f"{first}’{digits[len(first):]}" if first else digits)  # so that the second keeps its tone in the audio
            if first:
                tokens.append({"b": "’" + first, "r": "", "n": first, "t": neutral[len(first):]})
            elif digits != neutral:  # like 食飽’ᄅᆤˋ: the game puts the mark above it
                tokens[-1]["t"] = "’" + neutral
            else:
                tokens.append({"b": "’" + neutral, "r": "", "n": neutral})
        return tokens, stored, spoken, shown

    def line(self, text, english, taipei=False, silent=False):
        groups, stored, spoken, expected = [], [], [], []
        for chunk in text.split(" "):
            body = chunk.rstrip(".,?!:")
            tokens, reading, singapore, shown = self.group(body, taipei)
            groups.append({"w": tokens, "p": chunk[len(body):]})
            stored.append(reading + chunk[len(body):])
            spoken.append(singapore + chunk[len(body):])
            expected += shown
        try:
            segments = self.audio(" ".join(spoken))
            self.check_tones(text, expected, segments)
        except ValueError:
            # A new word's syllable may not be recorded yet.
            if not silent and not any(word.get("k") in self.guesses for group in groups for word in group["w"]):
                raise
            segments = []
        return {"g": groups, "en": english, "a": segments, "reading": " ".join(stored)}

    @staticmethod
    def check_tones(text, expected, segments):
        """The marks shown must be the tones heard, wherever the recording is the syllable itself."""
        remaining = iter(segments)
        for unit, tone in expected:
            if is_checked(unit) and tone == "1":
                continue  # recorded as its open tone 2 form (앟1 is played as 아2)
            # 菝仔 is recorded as 받 따: a final consonant carries over to 仔, 个 and ’에.
            heard = lambda spoken: spoken == unit or unit[0] == "ᄋ" and spoken[1:] == unit[1:]
            unit = unicodedata.normalize("NFD", unit)
            if not any(heard(unicodedata.normalize("NFD", segment["unit"])) and str(segment["tone"]) == tone for segment in remaining):
                raise ValueError(f"{text}: shows {unit}{tone}, but the audio plays "
                                 f"{[s['unit'] + str(s['tone']) for s in segments]}")

    def misplaced(self, key, line):
        """Words in a line that people don't say where it is said. The player is Singaporean, but picks up words in Taiwan, so they only can't mix the two in one line."""
        heard = {}
        for group in line["g"]:
            for word in group["w"]:
                if word.get("k"):
                    hanri, reading, _gloss = self.words[word["k"]]
                    region = self.regional.get((hanri.rstrip("ˆˋˊˉ"), reading))
                    if region:
                        heard.setdefault(region, []).append(word["k"])
        if key.startswith("me."):
            return [word for words in heard.values() for word in words] if len(heard) > 1 else []
        return heard.get("singapore" if in_taiwan(key) or key.startswith("clip.") else "taiwan", [])

    def build(self, check_readings=True):
        lines, tiles, problems = {}, {}, []
        for key, value in self.dialogue.items():
            try:
                line = self.line(value["Hokkien"], value["English"], in_taiwan(key), silent=key.startswith(("clip.", "label.")))  # a clip has its own recording, and 月台 on a sign has none
            except ValueError as error:
                problems.append(f"[{key}] {error}")
                continue
            if wrong := self.misplaced(key, line):
                problems.append(f"[{key}] {', '.join(wrong)} is only said in {'Singapore' if in_taiwan(key) else 'Taiwan'}")
            if check_readings and shown_reading(line) != value["Reading"]:
                problems.append(f"[{key}] the file says {value['Reading']}, but the dictionary gives {shown_reading(line)}")
            (tiles if key.split(".")[0] in self.story["orders"] else lines)[key] = line
        if problems:
            raise ValueError("dialogue.txt needs attention:\n" + "\n".join(problems))
        for stall, order in self.story["orders"].items():
            text = {key.split(".")[1]: value["Hokkien"] for key, value in self.dialogue.items() if key.startswith(stall + ".")}
            name = {key.split(".")[1]: value["English"] for key, value in self.dialogue.items() if key.startswith(stall + ".")}
            # A stall with `dishes` sells each of them with any of its items, and a dish can be named alone: 魚圓麵, 麵薄, 焦’에.
            dishes = ("", *order.get("dishes", ()))
            for dish, call, end in product(dishes[1:], ("", "call"), ("", *order["ends"])):
                named = [part for part in (call, dish, end) if part]
                english = ", ".join(name[part] for part in named) + "."
                lines[",".join((stall, *named))] = self.line(", ".join(text[part] for part in named) + ".", english[0].upper() + english[1:])
            for call, dish, item, end in product(("", "call"), dishes, order["items"], ("", *order["ends"])):
                # 一个菜頭粿 is one tone group, 菜頭粿 一个 is two, and 菜頭粿 alone means one.
                for counted, gap, comma in (((item,), "", ""), *(((count, item), "", " ") for count in ("one", "two")),
                                            *(((item, count), " ", ", ") for count in ("one", "two"))):
                    if not text.keys() >= set(counted):
                        continue  # only one ticket is sold at a time
                    said = comma.join(name[part].removesuffix(" of").removesuffix(" to") if comma == ", " else name[part] for part in counted)
                    hokkien = ", ".join(filter(None, (text.get(call), text.get(dish), gap.join(text[part] for part in counted), text.get(end)))) + "."
                    english = ", ".join(filter(None, (name.get(call), name.get(dish), said, name.get(end)))) + "."
                    key = ",".join(filter(None, (stall, call, dish, *counted, end)))
                    lines[key] = self.line(hokkien, english[0].upper() + english[1:])
        words = {}
        for key, (_hanri, _reading, gloss) in self.words.items():
            words[key] = self.line(key, gloss, silent=key == "月台")  # 꽏3 is only heard in the HSR recording
        return {"lines": lines, "tiles": tiles, "words": words, "neutral": self.story["neutral"]}

    def rewrite_readings(self):
        """Fill in every Reading line again from the Hokkien above it."""
        data = self.build(check_readings=False)
        path = SOURCE / "dialogue.txt"
        text, marker, drafts = path.read_text(encoding="utf-8-sig").partition(DRAFTS)
        parts = re.split(r"^(?=\[[\w.]+\])", text, flags=re.M)
        for index, part in enumerate(parts[1:], 1):
            key = BLOCK.match(part)["id"]
            if key.startswith("word."):
                continue  # a new word's Reading is typed in, not worked out
            reading = shown_reading(data["lines"].get(key) or data["tiles"][key])
            parts[index] = re.sub(r"^Reading:.*$", lambda _match: f"Reading: {reading}", part, count=1, flags=re.M)
        path.write_text("".join(parts) + marker + drafts, encoding="utf-8", newline="\n")


def main() -> int:
    if sys.argv[1:] == ["--readings"]:
        Builder().rewrite_readings()
        return 0
    if not (ROOT / "_site" / "shared").is_dir():
        raise SystemExit("Build the site first: python -X utf8 tools/build_site.py")
    write_game()
    return 0


def write_data(builder, data):
    from pasar_editor import sections
    for path, content in (("lines.json", data), ("editor/dialogue.json", sections(builder, data))):
        (OUTPUT / path).write_text(json.dumps(content, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def write_game():
    builder = Builder()
    data = builder.build()
    if OUTPUT.exists():
        shutil.rmtree(OUTPUT)
    OUTPUT.mkdir()
    for name in PAGE_FILES:
        shutil.copy2(SOURCE / name, OUTPUT / name)
    shutil.copytree(SOURCE / "editor", OUTPUT / "editor")
    write_data(builder, data)
    print(f"Built the game: {len(data['lines'])} lines, {len(data['words'])} words.")


if __name__ == "__main__":
    raise SystemExit(main())
