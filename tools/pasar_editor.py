"""The game's dialogue editor (apps/pasar/editor/): what it shows, and saving its changes.

Tangliengim Editors saves straight into apps/pasar/dialogue.txt and story.json. The website has
no server, so there the page only keeps the changes in the browser, to be copied out.
"""

from __future__ import annotations

import csv
import json
import re

import build_pasar as pasar
from dictionary_editor_service import EditorError

FIELDS = ("Hokkien", "Reading", "English", "Note")


def sections(builder, data):
    """The dialogue in file order: [{title, about, draft, words, lines: [{id, who, Hokkien, …, g, a}]}]."""
    found, draft = [], False
    for part in re.split(r"^(?=# ==== )", builder.text, flags=re.M)[1:]:
        title = re.match(r"# ==== (?:\d+\. )?(.*?) ====", part)[1]
        if title == "DRAFTS":
            draft = True
            continue
        about = " ".join(line[2:] for line in part.split("\n[", 1)[0].splitlines()[1:] if line.startswith("# "))
        lines = []
        for key, who in re.findall(r"^\[([\w.]+)\] *(.*)$", part, flags=re.M):
            if key in builder.new:
                value = builder.new[key]
                line = data["words"][value["Hokkien"]]
            else:
                line = builder.draft(key) if draft else data["lines"].get(key) or data["tiles"][key]
                value = (builder.drafts if draft else builder.dialogue)[key]
            lines.append({"id": key, "who": who, **{name: value.get(name, "") for name in FIELDS}, "g": line["g"], "a": line["a"]})
        found.append({"title": title, "about": about, "draft": draft, "words": bool(lines) and all(line["id"] in builder.new for line in lines), "lines": lines})
    return found


def replace_fields(text, key, values):
    """dialogue.txt with one line's fields changed."""
    start = re.search(rf"^\[{re.escape(key)}\]", text, flags=re.M).start()
    end = re.compile(r"^(?:\[|# )", re.M).search(text, start + 1)
    end = end.start() if end else len(text)
    block = text[start:end]
    for name, value in values.items():
        block = re.sub(rf"^{name}:.*$", lambda _match: f"{name}: {value}".rstrip(), block, count=1, flags=re.M)
    return text[:start] + block + text[end:]


def dictionary_words(rest):
    """The longest dictionary words that `rest` starts with, by how the dialogue writes them."""
    found = {}
    with (pasar.ROOT / "data/hokkien_hanri_dict.tsv").open(encoding="utf-8", newline="") as file:
        for row in csv.DictReader(file, delimiter="\t"):
            hanri = row["hanri"]
            key = hanri.rstrip("ˆˋˊˉ") if pasar.HANGUL_WORD.fullmatch(hanri) else hanri
            if key and "’" not in key and rest.startswith(key):
                found.setdefault(key, {}).setdefault(row["reading"].rstrip("*"), [key, hanri, row["english"]])
    return found[max(found, key=len)] if found else {}


def missing_words(words, text, choices):
    """Dictionary words that `text` needs and the game doesn't list yet."""
    added = {}
    for chunk in text.split(" "):
        chunk = chunk.rstrip(".,?!")
        if chunk in words:
            continue
        rest = chunk.partition("’")[0]
        while rest:
            known = {**words, **added}
            word = next((rest[:end] for end in range(len(rest), 0, -1) if rest[:end] in known), None)
            if not word:
                options = dictionary_words(rest)
                if not options:
                    raise EditorError(f"“{rest}” starts with a word that isn’t in the dictionary. Add the word there first.")
                word = next(iter(options.values()))[0]
                reading = next(iter(options)) if len(options) == 1 else choices.get(word)
                if reading not in options:
                    raise EditorError(f"Which reading of {word}?", code="choose", details={
                        "word": word, "options": [{"reading": key, "english": value[2]} for key, value in options.items()]})
                added[word] = [options[reading][1], reading, "; ".join(options[reading][2].split("; ")[:2])]
            rest = rest[len(word):]
    return added


def regroup(builder, text, words, skip):
    """dialogue.txt with other lines that contain a new word written with it, if they still sound the same."""
    sounds = lambda reading: "".join(re.findall(r"\[([^\]]*)\]", reading)).replace("?", "")
    for key, value in {**builder.dialogue, **builder.drafts}.items():
        if key == skip or not any(word in value["Hokkien"] for word in words):
            continue
        line = builder.draft(key) if key in builder.drafts else builder.line(value["Hokkien"], value["English"], key.split(".")[0] in pasar.TAIPEI_SPEAKERS, silent=key.startswith("clip."))
        reading = pasar.shown_reading(line)
        if sounds(reading) != sounds(value["Reading"]):
            raise EditorError(f"Using {', '.join(words)} here would also change how [{key}] {value['Hokkien']} is read, from {value['Reading']} to {reading}.")
        text = replace_fields(text, key, {"Reading": reading})
    return text


def write_story(added):
    path = pasar.SOURCE / "story.json"
    raw = path.read_bytes().decode("utf-8")
    newline = "\r\n" if "\r\n" in raw else "\n"
    end = f'{newline}  }},{newline}  "neutral"'
    if raw.count(end) != 1:
        raise EditorError("story.json is not laid out as expected, so nothing was saved.")
    rows = "".join(f",{newline}    {json.dumps(key, ensure_ascii=False)}: {json.dumps(value, ensure_ascii=False)}" for key, value in added.items())
    path.write_bytes(raw.replace(end, rows + end).encode("utf-8"))


def tidy(change):
    values = {name: " ".join(str(change["now"][name]).split()) for name in FIELDS if name in change.get("now", {})}
    if "Hokkien" in values:
        values["Hokkien"] = values["Hokkien"].replace("'", "’").replace("‘", "’")
    for name in ("Hokkien", "English"):
        if values.get(name) == "":
            raise EditorError(f"The {name} can’t be empty.")
    return values


def save_changes(changes, choices=None):
    """Save each change that works. Returns the ids saved and what is wrong with the others."""
    path = pasar.SOURCE / "dialogue.txt"
    text = path.read_text(encoding="utf-8-sig")
    builder = pasar.Builder(text)
    saved, problems, added = [], {}, {}
    # New words first, because other lines are written with them.
    for change in sorted(changes, key=lambda change: not change["id"].startswith("word.")):
        key = change["id"]
        draft = key in builder.drafts
        is_word = key in builder.new
        before = {**builder.dialogue, **builder.drafts, **builder.new}.get(key)
        try:
            if before is None:
                raise EditorError("This line is no longer in the game.")
            if any(before.get(name, "") != value for name, value in change.get("was", {}).items() if name in FIELDS):
                raise EditorError("This line has changed since you opened the editor. Reload the page to see it.", code="stale")
            values = tidy(change)
            if not is_word:
                values.pop("Reading", None)  # always worked out
            after = {**before, **values}
            words = {} if is_word else missing_words(builder.words, after["Hokkien"], choices or {})
            trial = replace_fields(text, key, values)
            if is_word and after["Hokkien"] != before["Hokkien"]:
                trial = re.sub(r"^Hokkien: .*$", lambda line: line[0].replace(before["Hokkien"], after["Hokkien"]), trial, flags=re.M)
            story = {**builder.story, "words": {**builder.story["words"], **words}}
            attempt = pasar.Builder(trial, story)
            if words:
                trial = regroup(attempt, trial, words, key)
            if is_word:
                trial = replace_fields(trial, key, {"Reading": pasar.shown_reading(attempt.line(after["Hokkien"], "")).partition("[")[2].rstrip("]")})
                changed = [other for other, line in {**attempt.dialogue, **attempt.drafts}.items() if after["Hokkien"] in line["Hokkien"]]
            else:
                changed = [key]
            for other in changed:
                line = attempt.draft(other) if other in attempt.drafts else attempt.line(attempt.dialogue[other]["Hokkien"], "", other.split(".")[0] in pasar.TAIPEI_SPEAKERS, silent=other.startswith("clip."))
                trial = replace_fields(trial, other, {"Reading": pasar.shown_reading(line)})
            if not draft:
                for word in words:
                    attempt.line(word, "")  # a tapped word is said on its own
        except EditorError as error:
            problems[key] = {"message": str(error), "code": error.code, "details": error.details}
            continue
        except ValueError as error:
            problems[key] = {"message": str(error), "code": "validation", "details": None}
            continue
        text, builder = trial, pasar.Builder(trial, story)
        added.update(words)
        saved.append(key)
    data = builder.build()  # stops here, with nothing written, if anything else in the game would break
    if saved:
        if added:
            write_story(added)
        path.write_text(text, encoding="utf-8", newline="\n")
        if (pasar.OUTPUT / "editor").is_dir():
            pasar.write_data(builder, data)
    return {"ok": True, "saved": saved, "problems": problems, "sections": sections(builder, data)}


def current_sections():
    builder = pasar.Builder()
    return sections(builder, builder.build())
