# Raised tone before ? and !: plan

Status: draft for Haru's review (2026-11-29). Nothing is implemented yet.

## Why

An excited or emotional Hokkien speaker raises the pitch at the end of an utterance. This
partly overrides tone sandhi: a syllable that should be low tone 3 can come out as rising
tone 4, or even falling tone 2, depending on context. Audio playback currently reads every
sentence with the same flat intonation, whatever the punctuation.

## What changes

- **Audio only.** Like the Singapore sandhi preference, this changes only what a listener
  hears. Readings, the TSV, song sources and typed text keep their stored tones. The
  shown tone marks don't change either.
- **Trigger:** `?`, `!`, `？` and `！`, including runs such as `?!` and `！！`.
- **Scope:** the last pronounceable syllable before the mark, within the same phrase.
  A phrase ends at the same boundaries as `is_audio_phrase_boundary` (the apostrophe is
  not a boundary, so in 食飽’ᄅᆤ? the raised syllable is ’ᄅᆤ).
- **How:** a syllable is played from the clip of a different tone. We already record one
  clip per syllable and tone, so this is a clip swap, not pitch shifting.

## Tone mapping (Haru to decide)

Tone values: 1 high level 44, 2 falling 53, 3 low 21, 4 rising 214, 5 mid 22.

| Played tone (after sandhi) | `?` | `!` | Notes |
|---|---|---|---|
| 3 Low | 4 | 2 | the case you described |
| 5 Mid | 4? | 1? | |
| 1 High | unchanged | unchanged | already high |
| 2 Falling | unchanged | unchanged | |
| 4 Rising | unchanged | unchanged | e.g. 有影’뽀ˊ? is already 4 |
| Checked 3 / 1 | 1? | 1? | only two checked tones exist |

The table should live in one place, `shared/tli-emphasis.json`, next to
`tli-sandhi.json`. Both engines read it, and a test locks the browser copy to it.

## Where it applies

| Place | Applies |
|---|---|
| IME Pad, Translator (web audio planner in `shared/web-ime-core.js`) | yes |
| Desktop IME Pad (`desktop/tangliengim_engine.py`, `visible_text_to_audio_segments`) | yes |
| Dictionary entries, homepage listen buttons, Learn MP3s | no (no sentence punctuation) |
| Songs | no (the recording is the singer's) |

It applies after the Taipei/Singapore choice, so it raises the tone that would otherwise
have been played.

## Steps

1. Haru approves the mapping table and the scope (last syllable only, or more).
2. Add `shared/tli-emphasis.json` and a test that keeps the web copy equal to it.
3. Desktop engine: mark the syllable before `?`/`!` in `visible_text_to_audio_segments`
   and swap its tone through the table.
4. Web engine: the same change in the audio planner in `shared/web-ime-core.js`.
5. Tests for both engines with the same cases: 3→4 before `?`, 3→2 before `!`, an
   unchanged tone 1, `?!` runs, a checked syllable, ’-particles, and full-width marks.
6. An on/off setting ("Expressive intonation"), on by default, if Haru wants one.

## Open questions for Haru

- Is the mapping in the table above right? How should 5 and the checked tones behave?
- Should `?` and `!` be treated differently? (A yes/no question with a final particle may
  differ from a question-word question.)
- Is only the last syllable raised, or the last two? (What happens with 啦, 喔, 呢-type
  particles that carry the emotion themselves?)
- Is "depending on context" something a rule can follow, or should we use one default and
  allow a manual override mark later?
- Should a sentence-final `。`/`.` stay neutral (as now)?
