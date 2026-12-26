"""Make the short tone 1 recordings of the grammar words (底位, 什物, 欲, 閣 …): to1.wav -> to1s.wav.

The consonant is kept whole and the vowel is cut to VOWEL_SECONDS. Run it again after changing one of
the tone 1 recordings it reads. Needs numpy.
"""

import sys
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
VOWEL_SECONDS = 0.28
FADE_SECONDS = 0.04
# Longer than the player's 0.15 s end trim, so only silence is trimmed.
SILENCE_SECONDS = 0.21


def frames(samples, rate):
    """(centre in seconds, level, periodicity) every 5 ms; a voiced vowel has a periodicity near 1."""
    size, step, low, high = int(0.03 * rate), int(0.005 * rate), rate // 400, rate // 80
    for start in range(0, len(samples) - size - high, step):
        first = samples[start:start + size]
        level = np.sqrt(np.mean(first ** 2))
        lags = np.lib.stride_tricks.sliding_window_view(samples[start + low:start + size + high], size)
        norms = np.sqrt((lags ** 2).sum(axis=1) * (first ** 2).sum()) + 1
        yield (start + size / 2) / rate, level, float((lags @ first / norms).max())


def shorten(source, target):
    with wave.open(str(source), "rb") as file:
        rate = file.getframerate()
        assert file.getnchannels() == 1 and file.getsampwidth() == 2, source
        samples = np.frombuffer(file.readframes(file.getnframes()), dtype="<i2").astype(float)
    found = list(frames(samples, rate))
    peak = max(level for _time, level, _voice in found)
    onset = next(time for time, level, voice in found if voice > 0.6 and level > 0.3 * peak)
    cut = samples[:int((onset + VOWEL_SECONDS) * rate)].copy()
    fade = int(FADE_SECONDS * rate)
    cut[-fade:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(1, fade + 1) / fade)
    cut = np.concatenate([cut, np.zeros(int(SILENCE_SECONDS * rate))]).round().astype("<i2")
    with wave.open(str(target), "wb") as file:
        file.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        file.writeframes(cut.tobytes())
    return onset


def main():
    from build_dictionary_json import DEFAULT_AUDIO_ROOT, load_engine_module
    engine = load_engine_module()
    for unit in sorted(engine.AUDIO_GRAMMAR_FINAL_H):
        initial, medial, _final = engine.audio_unit_initial_medial_final(unit)
        source = engine.find_audio_file(DEFAULT_AUDIO_ROOT, engine.compose_syllable(initial, medial, ""), "1")
        onset = shorten(source, source.with_name(source.stem + "s.wav"))
        print(f"{source.stem}s.wav: vowel from {onset:.2f} s")


if __name__ == "__main__":
    main()
