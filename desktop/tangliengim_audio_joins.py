"""Join recorded syllables into words and phrases, for the desktop Pad.

shared/web-audio-player.js has the same steps and must match sample for sample
(tools/check_audio_pcm.py). Plain Python, because the Pad runs without numpy.

Each clip keeps its own pace, pitch and loudness (Haru, 2027-01-02: shortening them to talking
speed "sounds like rapping"). Only the joins are made: the silence around a clip goes, a syllable
too long for its place loses whole voice periods, flowing sounds blend with their waves lined up,
and a short closure stays before a stop and after a checked syllable.

Where a whole phrase has its own clip (public/audio/phrases), that plays instead: the speaker's
recording, or for a few words an earlier join that sounded better.
"""

from __future__ import annotations

import json
import math
import sys
import wave
import zlib
from array import array
from functools import lru_cache
from pathlib import Path

LEAD_SECONDS = 0.25     # Silence first, so audio devices don't clip the first syllable.
TAIL_SECONDS = 0.10
PHRASE_PAUSE_SECONDS = 0.40
STOPS = frozenset('ㄱㄷㅂㅈㅋㅌㅍㅊ')   # Initials that begin with a closure.
HISSES = frozenset('ㅅㅎ')
MARK_RATE = 48000       # voice.json counts samples at this rate.


def percentile(values: list[float], share: float) -> float:
    ordered = sorted(values)
    place = (len(ordered) - 1) * share
    below = math.floor(place)
    above = min(below + 1, len(ordered) - 1)
    return ordered[below] + (ordered[above] - ordered[below]) * (place - below)


def levels(x, start: int, end: int, frame: int) -> list[float]:
    result = []
    for at in range(start, start + (end - start) // frame * frame, frame):
        total = 0.0
        for index in range(at, at + frame):
            total += x[index] * x[index]
        result.append(math.sqrt(total / frame + 1e-12))
    return result


def sped_length(length: int, speed: float, rate: int) -> int:
    """How long the earlier speed-up left a clip. The pace of joined words still follows it."""
    if speed <= 1 or length <= rate // 20:
        return length
    keep = int(rate * 0.1)
    remove = max(1, int(keep * (speed - 1)))
    fade = int(rate * 0.01)
    made = place = 0
    while place < length:
        end = min(place + keep, length)
        made += end - place
        place = end
        if place >= length:
            break
        skip = min(place + remove, length)
        place = skip + fade if made >= fade and skip + fade < length else skip
    return made


def prepare(segment: dict, rate: int) -> dict:
    """Where the sound of a clip starts and ends, its loudness, and its voice periods."""
    x = segment['samples']
    frame = int(rate * 0.01)
    coarse = levels(x, 0, len(x), frame) or [0.0]
    floor = 0.05 * max(coarse)
    heard = [index for index, level in enumerate(coarse) if level > floor] or [0]
    start = max(0, heard[0] - 1) * frame
    end = min(len(x), (heard[-1] + 2) * frame)
    fine = int(rate * 0.005)
    voice = segment.get('voice')
    marks: list[int] = []
    voice_start, voice_end = start, end
    if voice:
        scale = rate / MARK_RATE
        voice_start = min(end, max(start, int(voice[1] * 480 * scale)))
        voice_end = min(end, max(voice_start, int(voice[2] * 480 * scale)))
        place = voice[3]
        marks.append(int(place * scale))
        for character in voice[4]:
            place += (ord(character) - 40) * 4
            marks.append(int(place * scale))
    return {**segment, 'x': x, 'start': start, 'end': end, 'voiceStart': voice_start, 'voiceEnd': voice_end,
            'marks': marks, 'fine': fine, 'levels': levels(x, start, end, fine) or [0.0]}


def ending(clip: dict, share: float, loudness: float) -> int:
    """Where a clip's own last sound, a weak -m as much as a full vowel, starts to fade out."""
    values = clip['levels']
    floor = 0.08 * max(values)
    last = max(index for index, level in enumerate(values) if level >= floor) + 1
    first = (clip['voiceStart'] - clip['start']) // clip['fine']
    span = max(4, int((last - first) * 0.4))
    usual = percentile(values[max(0, last - span):max(1, last - 3)], 0.5)
    floor = max(share * usual, 0.04 * loudness)
    kept = [index for index, level in enumerate(values) if level > floor]
    return min(clip['end'], clip['start'] + (kept[-1] + 1) * clip['fine']) if kept else clip['end']


def quiet_start(clip: dict, loudness: float) -> float:
    """Seconds before a clip can be heard beside the rest of the word."""
    for index, level in enumerate(clip['levels']):
        if level > 0.04 * loudness:
            return index * 0.005
    return 0.0


def murmur_seconds(clip: dict) -> float:
    """How long the voice murmurs behind closed lips before ㅃ opens, beyond a usual onset.

    It lasts up to a tenth of a second and is far quieter than ㅁ or ㄹ. That time is not the vowel's,
    so it doesn't count towards the syllable's length, or the vowel sounds rushed.
    """
    if clip['initial'] != 'ㅃ':
        return 0.0
    loud = 0.25 * max(clip['levels'])
    onset = next((index for index, level in enumerate(clip['levels']) if level > loud), -1)
    return max(0.0, onset * 0.005 - 0.03)


def has_weak_ending(clip: dict) -> bool:
    """A clip whose voice turns creaky and quiet, as low tone 3 often does (老 in 老師)."""
    values = clip['levels']
    voiced = (clip['voiceEnd'] - clip['voiceStart']) // clip['fine']
    return (voiced < 0.6 * len(values)
            and percentile(values[int(len(values) * 0.65):], 0.5) < 0.355 * percentile(values, 0.85))


def resize(clip: dict, seconds: float, cut: int, rate: int) -> list[float]:
    """The clip up to `cut` in about `seconds`: whole voice periods are left out of the vowel.
    The consonant is never changed."""
    x, start = clip['x'], clip['start']
    voice_start, voice_end = clip['voiceStart'], min(clip['voiceEnd'], cut)
    marks = clip['marks']
    full = (cut - start) / rate
    voiced = (voice_end - voice_start) / rate
    if seconds >= 0.97 * full or voiced < 0.06 or len(marks) < 3:
        y = [float(sample) for sample in x[start:cut]]
    else:
        target = max(0.06, voiced * (0.45 if voiced > 0.6 * full else 0.7), voiced - (full - seconds))
        length = int(target * rate)
        room = length + int(rate * 0.05)
        made, weight = [0.0] * room, [0.0] * room
        head, tail = min(0.06, target * 0.3), min(0.08, target * 0.35)
        at, nearest = 0.0, 0
        while at < length + rate * 0.01:
            now = at / rate
            if now < head:
                source = now
            elif now > target - tail:
                source = voiced - (target - now)
            else:
                source = head + (now - head) / max(1e-6, target - head - tail) * (voiced - head - tail)
            place = voice_start + source * rate
            while nearest > 0 and abs(marks[nearest - 1] - place) <= abs(marks[nearest] - place):
                nearest -= 1
            while nearest + 1 < len(marks) and abs(marks[nearest + 1] - place) < abs(marks[nearest] - place):
                nearest += 1
            before, after = max(nearest - 1, 0), min(nearest + 1, len(marks) - 1)
            period = (marks[after] - marks[before]) / max(1, after - before)
            half = int(period)
            left = marks[nearest] - half
            if left >= 0 and marks[nearest] + half <= len(x):
                offset = int(at) - half
                turn = 2 * math.pi / (2 * half - 1)
                for index in range(max(0, -offset), min(2 * half, room - offset)):
                    share = 0.5 - 0.5 * math.cos(turn * index)
                    made[offset + index] += x[left + index] * share
                    weight[offset + index] += share
            at += period
        vowel = [made[index] / max(weight[index], 0.4) for index in range(length)]
        y = [float(sample) for sample in x[start:voice_start]]
        blend_onto(y, vowel, min(int(rate * 0.004), len(y), length // 4))
        rest = [float(sample) for sample in x[voice_end:cut]]
        blend_onto(y, rest, min(int(rate * 0.004), len(rest), len(y)))
    soft = min(int(rate * 0.002), len(y) // 8)
    for index in range(soft):
        y[index] *= index / max(1, soft - 1)
    return y


def blend_onto(out: list[float], y: list[float], length: int, smooth: bool = False) -> None:
    """Append y to out, crossfading the last `length` samples."""
    start = len(out) - length
    for index in range(length):
        share = index / max(1, length - 1)
        if smooth:
            share = math.sin(share * math.pi / 2) ** 2
        out[start + index] = out[start + index] * (1 - share) + y[index] * share
    out.extend(y[length:])


def fade_out(out: list[float], length: int) -> None:
    length = min(length, len(out))
    for index in range(length):
        out[len(out) - length + index] *= math.cos(index / max(1, length - 1) * math.pi / 2) ** 2


def best_overlap(out: list[float], y: list[float], length: int, rate: int) -> int:
    """How far into y its wave lines up with the end of out."""
    best, score = 0, None
    base = len(out) - length
    step = max(1, rate // 8000)
    for offset in range(0, min(int(rate * 0.01), len(y) // 6), step):
        product = energy = 0.0
        for index in range(length):
            sample = y[offset + index]
            product += out[base + index] * sample
            energy += sample * sample
        match = product / math.sqrt(energy + 1e-9)
        if score is None or match > score:
            best, score = offset, match
    return best


def joined_speed(segment: dict) -> float:
    if segment['tone'] == '4':
        return 1.20 if segment['trimEnd'] else 1.03
    return 1.10


def paced_length(clip: dict, rate: int) -> int:
    start = int(rate * 0.2) if clip['trimStart'] else 0
    end = clip['end'] if clip['tone'] == '4' and clip['trimEnd'] else (
        len(clip['x']) - (int(rate * 0.15) if clip['trimEnd'] else 0))
    return sped_length(max(1, end - start), joined_speed(clip), rate)


def beat_seconds(clip: dict, following: dict, rate: int) -> float:
    """The time a syllable gets before the next one starts, at the pace of the recordings."""
    length, next_length = paced_length(clip, rate), paced_length(following, rate)
    overlap = 0.06 if clip['checked'] else 0.05 if clip['tone'] == '4' else 0.12
    beat = (length - min(int(rate * overlap), int(min(length, next_length) * 0.25))) / rate
    return beat


def cluster_helper(clip: dict, rate: int) -> list[float]:
    """The ㅡ syllable inside an English cluster (브 in 브레): its consonant and a trace of vowel."""
    start = min(int(rate * 0.24), max(0, len(clip['x']) - 1))
    y = [float(sample) for sample in clip['x'][start:start + int(rate * 0.24)]]
    length = min(len(y), int(rate * 0.015))
    for index in range(length):
        y[len(y) - length + index] *= (length - index - 1) / max(1, length - 1)
    return y


def join_syllables(segments: list[dict], rate: int) -> list[float]:
    """Join clips. Each segment has samples, initial, tone, checked, trimStart, trimEnd, cluster, voice."""
    clips = [prepare(segment, rate) for segment in segments]
    loudness = max([percentile(clip['levels'], 0.85) for clip in clips if not clip['cluster']] or [1e-6])
    out: list[float] = []
    began = 0
    was_held = False
    for position, clip in enumerate(clips):
        previous = clips[position - 1] if position else None
        following = clips[position + 1] if position + 1 < len(clips) else None
        opens, closes = not clip['trimStart'], not clip['trimEnd'] or following is None
        held = False
        if clip['cluster']:
            y = cluster_helper(clip, rate)
        else:
            cut = clip['end']
            if not closes:
                flowing = not following['cluster'] and following['initial'] not in STOPS | HISSES
                cut = ending(clip, 0.25 if clip['checked'] else 0.6 if flowing else 0.35, loudness)
                if not clip['checked'] and cut - clip['start'] < 0.32 * rate:
                    cut = max(cut, ending(clip, 0.25, loudness))
                if opens and clip['tone'] == '3' and not clip['checked']:
                    # A weak or short low tone 3 that opens a phrase keeps its whole ending (老師, 萬一).
                    held = has_weak_ending(clip)
                    if held or cut - clip['start'] < 0.32 * rate:
                        cut = clip['end']
            seconds = (cut - clip['start']) / rate
            if not closes and not clip['checked'] and not following['cluster']:
                beat = beat_seconds(clip, following, rate)
                if position:
                    beat -= (max(0.0, clip['start'] / rate - 0.2) - max(0.0, following['start'] / rate - 0.2)) / 1.1
                seconds = min(seconds, beat + murmur_seconds(clip))
            y = resize(clip, seconds, cut, rate)
            if closes:
                fade_out(y, int(rate * 0.02))
        if previous is None:
            began = len(out)
            out.extend(y)
        elif opens:
            out.extend([0.0] * int(rate * PHRASE_PAUSE_SECONDS))
            began = len(out)
            out.extend(y)
        elif clip['cluster'] or previous['cluster']:
            length = min(int(rate * 0.04), len(y) // 4, (len(out) - began) // 4)
            start = len(out) - length
            blend_onto(out, y, length)
            began = start
        elif clip['initial'] in STOPS or previous['checked']:
            stop = clip['initial'] in STOPS
            checked = previous['checked']
            quiet = quiet_start(clip, loudness)
            wanted = (0.085 if stop else 0.035) if checked else 0.045
            sound = len(out) - began
            fade = min(sound, int(rate * (0.012 if checked else 0.06 if was_held else 0.035)))
            fade_out(out, fade)
            gap = max(0.0, wanted - quiet - (0 if checked else 0.012))
            if checked:
                # A checked syllable takes about 55% as long as an open one, mostly by its closure.
                gap = max(gap, min((0.14 if stop else 0.09) - quiet, 0.30 - sound / rate))
            y = y[int(rate * min(0.03, max(0.0, quiet - wanted))):]
            out.extend([0.0] * int(rate * gap))
            began = len(out)
            out.extend(y)
        else:
            hiss = clip['initial'] in HISSES
            length = min(int(rate * (0.10 if was_held else 0.02 if hiss else 0.045)),
                         len(y) // 3, (len(out) - began) // 3)
            if not hiss and not was_held:
                y = y[best_overlap(out, y, length, rate):]
            start = len(out) - length
            blend_onto(out, y, length, smooth=True)
            began = start
        was_held = held
    return out


@lru_cache(maxsize=32)
def folder_voice(folder: Path, _modified: float) -> dict:
    return json.loads((folder / 'voice.json').read_text(encoding='utf-8'))


def clip_voice(path: Path) -> list | None:
    """This recording's voice periods, or None if they are missing or from an older recording."""
    source = path.parent / 'voice.json'
    try:
        voice = folder_voice(path.parent, source.stat().st_mtime).get(path.stem)
        return voice if voice and voice[0] == zlib.crc32(path.read_bytes()) else None
    except (OSError, ValueError):
        return None


def read_samples(path: Path) -> tuple[tuple[int, int, int], array]:
    with wave.open(str(path), 'rb') as file:
        layout = (file.getnchannels(), file.getsampwidth(), file.getframerate())
        if layout[1] != 2:
            raise ValueError('Recordings must be 16-bit')
        pcm = array('h')
        pcm.frombytes(file.readframes(file.getnframes()))
    if sys.byteorder != 'little':
        pcm.byteswap()
    channels = layout[0]
    if channels == 1:
        return layout, array('d', [sample / 32768 for sample in pcm])
    return layout, array('d', [sum(pcm[index:index + channels]) / channels / 32768
                               for index in range(0, len(pcm) - channels + 1, channels)])


@lru_cache(maxsize=4)
def recorded_phrases(folder: Path, _modified: float) -> dict[str, str]:
    return json.loads((folder / 'phrases.json').read_text(encoding='utf-8'))


def split_recorded_phrases(segments: list[dict], phrases: dict[str, str]) -> list:
    """Segments as parts: the file of a recorded phrase, or a list of segments to join.

    Only whole phrases count, from a phrase's first syllable to the last one of the same or a later
    phrase, and the longest wins. Words inside a recorded sentence are still joined.
    """
    starts = [index for index, segment in enumerate(segments) if index == 0 or not segment['trimStart']]
    bounds = [*starts, len(segments)]
    parts: list = []
    at = 0
    while at < len(starts):
        for to in range(len(starts), at, -1):
            key = ', '.join(' '.join(segment['stem'] for segment in segments[bounds[index]:bounds[index + 1]])
                            for index in range(at, to))
            if key in phrases:
                parts.append(phrases[key])
                at = to
                break
        else:
            phrase = segments[bounds[at]:bounds[at + 1]]
            if parts and isinstance(parts[-1], list):
                parts[-1].extend(phrase)
            else:
                parts.append(list(phrase))
            at += 1
    return parts


def write_joined_wav(segments: list[dict], output: Path) -> bool:
    """Join the clips at each segment's `path` into a WAV. False if their formats differ."""
    layouts, joined, rate = set(), [], MARK_RATE
    folder = segments[0]['path'].parent.parent / 'phrases'
    source = folder / 'phrases.json'
    phrases = recorded_phrases(folder, source.stat().st_mtime) if source.is_file() else {}
    parts = split_recorded_phrases([{**segment, 'stem': segment['path'].stem} for segment in segments], phrases)
    for part in parts:
        loaded = []
        for segment in [{'path': folder / part}] if isinstance(part, str) else part:
            layout, samples = read_samples(segment['path'])
            layouts.add(layout)
            rate = layout[2]
            loaded.append({**segment, 'samples': samples})
        if len(layouts) != 1:
            return False
        if joined:
            joined.extend([0.0] * int(rate * PHRASE_PAUSE_SECONDS))
        if len(loaded) == 1:    # A recorded phrase or a lone syllable plays exactly as recorded.
            joined.extend(loaded[0]['samples'])
        else:
            joined.extend(join_syllables([{**segment, 'voice': clip_voice(segment['path']),
                                           'initial': segment['path'].parent.name} for segment in loaded], rate))
    joined = [0.0] * int(rate * LEAD_SECONDS) + joined + [0.0] * int(rate * TAIL_SECONDS)
    pcm = array('h', [max(-32768, min(32767, round(sample * 32768))) for sample in joined])
    if sys.byteorder != 'little':
        pcm.byteswap()
    with wave.open(str(output), 'wb') as file:
        file.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
        file.writeframes(pcm.tobytes())
    return True
