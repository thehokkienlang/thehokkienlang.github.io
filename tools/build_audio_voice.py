"""Find the voice periods in every recorded syllable: public/audio/<initial>/voice.json.

Joined playback shortens a syllable by leaving out whole voice periods, so the player and the
desktop Pad need to know where each period is. Finding them is too slow to do while playing.
Only new or changed recordings are analysed. The site build runs this; run it by hand after
changing a recording, or with --check to see whether anything is out of date. Needs numpy.

Each entry is [CRC-32 of the WAV, first and last voiced 10 ms frame, first mark, periods], where
the periods are characters: (code - 40) * 4 samples at 48 kHz to the next mark.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import wave
import zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AUDIO_ROOT = ROOT / "public" / "audio"
VOICE_FILE = "voice.json"
RATE = 48000
FRAME = 480  # 10 ms
# The usual pitch of each tone in the recordings, for clips too short or creaky to measure.
TONE_PITCH = {"1": 205.0, "2": 170.0, "3": 135.0, "4": 140.0, "5": 130.0}


def pitch_track(samples):
    """Pitch in Hz every 10 ms, 0 where there is no clear voice."""
    import numpy as np
    taps = np.arange(-60, 61)
    low_pass = np.sinc(taps / 6) * np.kaiser(121, 5.0)
    slow = np.convolve(samples, low_pass / low_pass.sum(), "same")[::6]
    size, step = 320, 80
    slow = np.concatenate([np.zeros(size // 2), slow, np.zeros(size + 120)])
    track = []
    for start in range(0, len(slow) - size - 120, step):
        window, stretch = slow[start:start + size], slow[start:start + size + 116]
        match = np.correlate(stretch, window, "valid")
        energy = np.concatenate([[0], np.cumsum(stretch ** 2)])
        match = (match / (np.sqrt((energy[size:] - energy[:-size]) * (window @ window)) + 1e-7))[22:]
        best = int(match.argmax())
        if match[best] <= 0.6:
            track.append(0.0)
            continue
        lag = int(np.flatnonzero(match > 0.88 * match[best])[0])
        while lag + 1 < len(match) and match[lag + 1] > match[lag]:
            lag += 1
        track.append(8000 / (22 + lag))
    return np.array(track)


def analyse(path: Path) -> list:
    import numpy as np
    data = path.read_bytes()
    with wave.open(str(path), "rb") as file:
        if (file.getnchannels(), file.getsampwidth(), file.getframerate()) != (1, 2, RATE):
            raise ValueError(f"{path}: recordings must be 48 kHz, 16-bit mono")
        x = np.frombuffer(file.readframes(file.getnframes()), "<i2").astype(float) / 32768
    count = len(x) // FRAME
    level = np.sqrt((x[:count * FRAME].reshape(count, FRAME) ** 2).mean(1))
    heard = np.flatnonzero(level > 0.05 * level.max())
    start, end = max(0, heard[0] - 1), heard[-1] + 2
    pitch = pitch_track(x)[:count]
    voiced = (pitch > 0) & (level[:len(pitch)] > 0.08 * level.max())
    voiced[:start] = False
    voiced[end:] = False
    frames = np.flatnonzero(voiced)
    runs = np.split(frames, np.flatnonzero(np.diff(frames) > 8) + 1)
    run = max(runs, key=len) if len(frames) else np.arange(start, min(end, count))
    first, last = int(run[0]), int(run[-1]) + 1
    good = np.flatnonzero(voiced[first:last]) + first
    if len(good) < 3:
        pitch = np.full(count, TONE_PITCH[re.search(r"([1-5])s?$", path.stem)[1]])
        good = np.arange(first, min(max(last, first + 2), count))
    track = np.exp(np.interp(np.arange(count), good, np.log(pitch[good])))
    track = np.array([np.median(track[max(first, i - 2):min(last, i + 3)]) if first <= i < last else track[i]
                      for i in range(count)])

    def period(sample):
        return RATE / track[min(count - 1, max(0, int(sample // FRAME)))]

    def step(mark, direction):
        """The place one period on that looks most like this one."""
        length = period(mark)
        half = int(length * 0.5)
        here = x[max(0, mark - half):mark + half]
        guess, best = mark + direction * length, None
        for place in range(int(guess - 0.2 * length), int(guess + 0.2 * length) + 1, 4):
            there = x[max(0, place - half):place + half]
            if place - half < 0 or len(there) != len(here):
                continue
            score = (there @ here) / np.sqrt((there @ there) * (here @ here) + 1e-9)
            if best is None or score > best[0]:
                best = (score, place)
        return best[1] if best else int(guess)

    loudest = int((first + np.argmax(level[first:last])) * FRAME + FRAME // 2)
    length = int(period(loudest))
    origin = max(0, loudest - length)
    marks = [origin + int(np.abs(x[origin:loudest + length]).argmax())]
    while marks[-1] < last * FRAME:
        marks.append(step(marks[-1], 1))
    while marks[0] > first * FRAME:
        marks.insert(0, step(marks[0], -1))
    # Kept to 4 samples (under 0.1 ms); each place is rounded, so the error never adds up.
    places = [round(mark / 4) for mark in marks]
    periods = "".join(chr(40 + after - before) for before, after in zip(places, places[1:]))
    return [zlib.crc32(data), first, last, places[0] * 4, periods]


def analyse_named(path: Path) -> tuple[Path, list]:
    return path, analyse(path)


def read_voice(folder: Path) -> dict:
    target = folder / VOICE_FILE
    return json.loads(target.read_text(encoding="utf-8")) if target.is_file() else {}


def stale_recordings(audio_root: Path = AUDIO_ROOT) -> tuple[list[Path], list[Path]]:
    """Recordings without a current entry, and folders listing recordings that are gone."""
    stale, extra = [], []
    for folder in sorted(path for path in audio_root.iterdir() if path.is_dir() and path.name != "phrases"):
        voice, clips = read_voice(folder), sorted(folder.glob("*.wav"))
        stale += [clip for clip in clips if voice.get(clip.stem, [None])[0] != zlib.crc32(clip.read_bytes())]
        if set(voice) - {clip.stem for clip in clips}:
            extra.append(folder)
    return stale, extra


def update_voice_files(audio_root: Path = AUDIO_ROOT) -> int:
    """Bring every voice.json up to date; return how many recordings were analysed."""
    stale, extra = stale_recordings(audio_root)
    if len(stale) > 20:
        with ProcessPoolExecutor(max(1, (os.cpu_count() or 2) // 2)) as pool:
            results = list(pool.map(analyse_named, stale, chunksize=8))
    else:
        results = [analyse_named(path) for path in stale]
    for folder in sorted({path.parent for path in stale} | set(extra)):
        clips = {clip.stem for clip in folder.glob("*.wav")}
        voice = {stem: entry for stem, entry in read_voice(folder).items() if stem in clips}
        voice.update({path.stem: entry for path, entry in results if path.parent == folder})
        lines = ",\n".join(f"{json.dumps(stem)}:{json.dumps(voice[stem], ensure_ascii=False, separators=(',', ':'))}"
                           for stem in sorted(voice))
        (folder / VOICE_FILE).write_text("{\n" + lines + "\n}\n", encoding="utf-8", newline="\n")
    return len(stale)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Only report recordings that are out of date.")
    args = parser.parse_args()
    if args.check:
        stale, extra = stale_recordings()
        if stale or extra:
            names = ", ".join(path.name for path in [*stale, *extra][:10])
            print(f"Run python tools/build_audio_voice.py: {len(stale)} recordings changed ({names})", file=sys.stderr)
            return 1
        print("OK: every recording's voice periods are up to date.")
        return 0
    print(f"Analysed {update_voice_files()} recordings.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
