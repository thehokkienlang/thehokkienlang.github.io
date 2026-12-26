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
PAGE_FILES = ("index.html", "styles.css", "gate.js", "game.js", "map.js", "money.js", "airport.js", "night.js", "temple.js", "changi.js", "transport.js")
MARKS = {"1": "ˆ", "2": "ˋ", "3": "", "4": "ˊ", "5": "ˉ"}
# People in Taiwan speak with Taipei tones; everyone else, and the player, with Singapore ones.
TAIPEI_SPEAKERS = {"officer", "info", "mrt", "hsr", "dou", "oyster", "chicken", "kway", "street", "diner", "uncle", "granny", "helper", "staff"}
LOW_MARKS = {"1": "ꞈ", "2": "ˎ", "3": "", "4": "ˏ", "5": "ˍ"}
CHECKED_FINALS = set("ᆨᆮᆸᇂᆭᆶ")
SYLLABLE = re.compile(r"([가-힣][ᆨ-ᇿퟋ-ퟻ]*|[ᄀ-ᅟꥠ-ꥼ]+[ᅠ-ᆧힰ-ퟆ]+[ᆨ-ᇿퟋ-ퟻ]*)([1-5]?)")
HANGUL_WORD = re.compile(r"[가-힣ᄀ-ᇿ]+[ˆˋˊˉ]?")


BLOCK = re.compile(r"^\[(?P<id>[\w.]+)\]", re.M)


def read_dialogue(text):
    """{id: {"Hokkien", "Reading", "English", "Note"}} from dialogue.txt."""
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


def is_checked(unit: str) -> bool:
    last = unit[-1]
    if "가" <= last <= "힣":
        final = (ord(last) - 0xAC00) % 28
        return bool(final) and chr(0x11A7 + final) in CHECKED_FINALS
    return last in CHECKED_FINALS


class Builder:
    def __init__(self):
        sys.path.insert(0, str(ROOT / "tools"))
        from build_content import lesson_engine
        from build_dictionary_json import audio_for_reading
        self.engine = lesson_engine()
        self.audio_for_reading = audio_for_reading
        self.story = json.loads((SOURCE / "story.json").read_text(encoding="utf-8"))
        self.dialogue = read_dialogue((SOURCE / "dialogue.txt").read_text(encoding="utf-8-sig"))
        with (ROOT / "data/hokkien_hanri_dict.tsv").open(encoding="utf-8", newline="") as file:
            known = {(row["hanri"], row["reading"].rstrip("*")) for row in csv.DictReader(file, delimiter="\t")}
        for key, (hanri, reading, _gloss) in self.story["words"].items():
            if (hanri, reading) not in known:
                raise ValueError(f"{key}: no dictionary entry {hanri} {reading}")

    def units(self, reading):
        """The syllables of a stored reading with their tone digits (none means 3)."""
        found = [[match[1], match[2] or "3"] for match in SYLLABLE.finditer(reading)]
        if "".join(match[0] for match in SYLLABLE.finditer(reading)) != reading:
            raise ValueError(f"Cannot split the reading {reading}")
        return found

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
            word = next((rest[:end] for end in range(len(rest), 0, -1) if rest[:end] in self.story["words"]), None)
            if not word:
                raise ValueError(f"No word in story.json starts {rest!r} (in {text!r})")
            words.append(word)
            rest = rest[len(word):]
        return words

    def group(self, text, taipei=False):
        """One tone group: its display tokens, its stored (Taipei) reading and its Singapore one."""
        body, _, tail = text.partition("’")
        neutral = ""
        if text in self.story["words"]:  # 食飽’쀄 is an entry of its own
            words = [text]
        else:
            words = self.split_words(body)
            if tail and tail not in self.story["neutral"]:
                raise ValueError(f"Unknown neutral syllable ’{tail}")
            neutral = tail
        parsed = []
        for key in words:
            reading, _, own_tail = self.story["words"][key][1].partition("’")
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
        spoken = written(shown)
        tokens, index = [], 0
        for key, units, own_tail in parsed:
            part = shown[index:index + len(units)]
            index += len(units)
            base = self.story["words"][key][0].partition("’")[0]
            if HANGUL_WORD.fullmatch(base):
                token = {"b": units[0][0], "r": LOW_MARKS[part[0][1]], "k": key}
            else:
                token = {"b": base, "r": "".join(unit + MARKS[tone] for unit, tone in part), "k": key}
            tokens.append(token)
            if own_tail:
                stored += "’" + own_tail
                spoken += "’" + own_tail
                token["t"] = "’" + self.story["words"][key][0].partition("’")[2]
        if neutral:
            stored += "’" + neutral
            spoken += "’" + neutral
            tokens.append({"b": "’" + neutral, "r": "", "n": neutral})
        return tokens, stored, spoken, shown

    def line(self, text, english, taipei=False):
        groups, stored, spoken, expected = [], [], [], []
        for chunk in text.split(" "):
            body = chunk.rstrip(".,?!")
            tokens, reading, singapore, shown = self.group(body, taipei)
            groups.append({"w": tokens, "p": chunk[len(body):]})
            stored.append(reading + chunk[len(body):])
            spoken.append(singapore + chunk[len(body):])
            expected += shown
        segments = self.audio(" ".join(spoken))
        self.check_tones(text, expected, segments)
        return {"g": groups, "en": english, "a": segments, "reading": " ".join(stored)}

    @staticmethod
    def check_tones(text, expected, segments):
        """The marks shown must be the tones heard, wherever the recording is the syllable itself."""
        remaining = iter(segments)
        for unit, tone in expected:
            if is_checked(unit) and tone == "1":
                continue  # recorded as its open tone 2 form (앟1 is played as 아2)
            # 捷運 is recorded as 졛 뚠: a final consonant may carry over to a syllable with no initial.
            heard = lambda spoken: spoken == unit or unit[0] == "ᄋ" and spoken[1:] == unit[1:]
            unit = unicodedata.normalize("NFD", unit)
            if not any(heard(unicodedata.normalize("NFD", segment["unit"])) and str(segment["tone"]) == tone for segment in remaining):
                raise ValueError(f"{text}: shows {unit}{tone}, but the audio plays "
                                 f"{[s['unit'] + str(s['tone']) for s in segments]}")

    def build(self, check_readings=True):
        lines, tiles, problems = {}, {}, []
        for key, value in self.dialogue.items():
            try:
                line = self.line(value["Hokkien"], value["English"], key.split(".")[0] in TAIPEI_SPEAKERS)
            except ValueError as error:
                problems.append(f"[{key}] {error}")
                continue
            if check_readings and shown_reading(line) != value["Reading"]:
                problems.append(f"[{key}] the file says {value['Reading']}, but the dictionary gives {shown_reading(line)}")
            (tiles if key.split(".")[0] in self.story["orders"] else lines)[key] = line
        if problems:
            raise ValueError("dialogue.txt needs attention:\n" + "\n".join(problems))
        for stall, order in self.story["orders"].items():
            text = {key.split(".")[1]: value["Hokkien"] for key, value in self.dialogue.items() if key.startswith(stall + ".")}
            name = {key.split(".")[1]: value["English"] for key, value in self.dialogue.items() if key.startswith(stall + ".")}
            for call, item, end in product(("", "call"), order["items"], ("", *order["ends"])):
                # 一包菜頭粿 is one tone group, 菜頭粿 一包 is two, and 菜頭粿 alone means one.
                for counted, gap, comma in (((item,), "", ""), (("one", item), "", " "), (("two", item), "", " "),
                                            ((item, "one"), " ", ", "), ((item, "two"), " ", ", ")):
                    if not text.keys() >= set(counted):
                        continue  # only one ticket is sold at a time
                    said = comma.join(name[part].removesuffix(" of").removesuffix(" to") if comma == ", " else name[part] for part in counted)
                    hokkien = ", ".join(filter(None, (text.get(call), gap.join(text[part] for part in counted), text.get(end)))) + "."
                    english = ", ".join(filter(None, (name.get(call), said, name.get(end)))) + "."
                    key = ",".join(filter(None, (stall, call, *counted, end)))
                    lines[key] = self.line(hokkien, english[0].upper() + english[1:])
        words = {}
        for key, (_hanri, _reading, gloss) in self.story["words"].items():
            words[key] = {**self.line(key, gloss)}
        return {"lines": lines, "tiles": tiles, "words": words, "neutral": self.story["neutral"]}

    def rewrite_readings(self):
        """Fill in every Reading line again from the Hokkien above it."""
        data = self.build(check_readings=False)
        path = SOURCE / "dialogue.txt"
        parts = re.split(r"^(?=\[[\w.]+\])", path.read_text(encoding="utf-8-sig"), flags=re.M)
        for index, part in enumerate(parts[1:], 1):
            key = BLOCK.match(part)["id"]
            reading = shown_reading(data["lines"].get(key) or data["tiles"][key])
            parts[index] = re.sub(r"^Reading:.*$", lambda _match: f"Reading: {reading}", part, count=1, flags=re.M)
        path.write_text("".join(parts), encoding="utf-8", newline="\n")


def main() -> int:
    if sys.argv[1:] == ["--readings"]:
        Builder().rewrite_readings()
        return 0
    if not (ROOT / "_site" / "shared").is_dir():
        raise SystemExit("Build the site first: python -X utf8 tools/build_site.py")
    write_game()
    return 0


def write_game():
    data = Builder().build()
    if OUTPUT.exists():
        shutil.rmtree(OUTPUT)
    OUTPUT.mkdir()
    for name in PAGE_FILES:
        shutil.copy2(SOURCE / name, OUTPUT / name)
    (OUTPUT / "lines.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Built the game: {len(data['lines'])} lines, {len(data['words'])} words.")


if __name__ == "__main__":
    raise SystemExit(main())
