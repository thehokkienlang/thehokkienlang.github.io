# Plan: autocorrect for typing slips

Drafted 2026-12-01 against commit `e2ae548` (main). Decisions D1–D8 answered
by Haru on 2026-12-01. **Implemented (sections 6.1–6.6) and released as Android 0.72.**
Step 6.7, the checks on a phone and on the Pad, is still to do. See section 11.

Goal: typing **긴이띧** (a slip) still offers **今仔日**, which is spelled
**긴아띧**. A misspelt word is found when the difference is one keyboard slip:

- a neighbouring key (ㅣ typed for ㅏ);
- a missed Shift (ㄱ for ㄲ);
- two keys swapped.

It works in all three IMEs (web, Android, desktop Pad). It changes no
dictionary data.

## 1. What the IMEs do now

- **No word, nothing offered.** 긴이띧 finds nothing. Today the only way to
  reach a word through a misspelling is a **correction alias**: a TSV row whose
  `reading` ends in `*`, with the right spelling in `corrected`. There are 20,
  for example 明仔載 `먀4재*` → `삔아1재`. 今仔日 has none.
- **Phrases go wrong.** Inside a phrase, a slip is split into wrong words:
  킈긴이띧 gives **去今이日** today. It takes 이 as a word of its own, and that is
  the first choice, the one Space applies.
- **Twin vowels** (`docs/ime-phrase-conversion-plan.md`, section 11) are the
  nearest existing feature. They also look up a second spelling and rank it,
  and this plan follows their structure.

## 2. Why slips, and why keys

Measured on the dictionary's 3,083 rows (lexical and Hangul-override readings,
toneless):

| Kind of difference | 1 syllable | 2 syllables | 3+ syllables |
|---|---|---|---|
| Any one jamo | 99% | 43% | 3% |
| **A neighbouring key** | 98% | **15%** | **0%** |
| A missed Shift | — | 1% | 0% |
| Two keys swapped | — | 0% | 0% |

Each figure is the share of readings that have **another** reading one such
slip away, so a slip there could point to more than one word.

- **Neighbouring keys.** Treating a slip as a neighbouring key, not any letter,
  makes two-syllable words mostly safe to correct, and longer words always so.
- **One-syllable words.** These are too crowded, so they are never corrected.
- **Missed and extra keys** are also safe (2% and 4% for two syllables). They
  are left for a later step (D2, section 10), because they change syllable
  boundaries.

**Comparing keystrokes.** The comparison works on **keystrokes**, not letters.
긴이띧 is typed `r l s d l E l e`, and 긴아띧 is `r l s d k E l e`: one key
differs, and `l` and `k` are neighbours. Keystrokes handle combined letters
with no special cases:

- ㅘ is typed `h k`, so a slip on `k` reaches ㅚ (`h l`);
- the special vowels ᅷ (`k n`) and ᆤ (`i n`) split into their keys like any
  other;
- double finals split into their two keys.

Comparing key strings also needs no re-reading into syllables, because
dictionary readings are indexed by their key strings too.

## 3. Rules

### 3.1 Which slips (D2)

A **correction** is a dictionary word whose key string differs from the typed
key string by exactly **one** of these:

1. **Neighbouring key.** One key is replaced by a key that touches it on the
   keyboard in use (3.2). The apostrophe key is a key like the others.
2. **Missed Shift.** One key is replaced by its Shift form, or the reverse.
   This applies only where the keyboard has one: `r/R` ㄱ/ㄲ, `e/E` ㄷ/ㄸ,
   `q/Q` ㅂ/ㅃ, `w/W` ㅈ/ㅉ, `p/P` ㅔ/ㅖ, `d/D` ㅇ/ㆁ. These are the
   `SHIFT_PRESERVED_KEYS` in `shared/web-hangul-ime.js`. Shift on `y u i o`
   types tones, so those keys have no Shift slip.
3. **Swapped keys.** Two neighbouring keystrokes are swapped (`k l` for `l k`).

Rules for every slip:

- **One slip per word.** A twin-vowel swap is not combined with a slip.
- **Tones are not keys.** Typed tones, whether hidden digits or marks, stay as
  typed. A slip never changes one.

### 3.2 Neighbour tables, one per keyboard (D1)

A key's neighbours are the keys it touches: the keys left and right of it in
its row, and the keys in the rows above and below whose span overlaps it.
Rows are staggered as on each keyboard.

| Keyboard | Rows | Stagger | Used by |
|---|---|---|---|
| **TLI Android keyboard** | `qwertyuiop`, `asdfghjkl’`, `zxcvbnm` | 0, 0, 1½ keys (the home row has ten keys; Shift and Backspace are 1½ keys wide) | Android |
| **Physical QWERTY** | `qwertyuiop`, `asdfghjkl;'`, `zxcvbnm,./` | 0, ¼, ¾ keys | Web IME, desktop Pad |

Only keys that type Hangul or ’ take part. 26 of the 27 such keys have
different neighbours on the two layouts. For example:

| Key | Android neighbours | Physical neighbours |
|---|---|---|
| `k` ㅏ | ㅓ ㅣ ㅑ ㅜ ㅡ | ㅓ ㅣ ㅑ ㅐ ㅡ |
| `l` ㅣ | ㅏ **’** ㅐ ㅡ | ㅏ ㅐ ㅔ (and `;`, which types nothing) |
| `’` | ㅣ ㅔ | — |

- **Where the tables live.** They are generated from the row strings and
  staggers, not typed out by hand. In `shared/web-ime-core.js` they are
  `TYPO_LAYOUTS.touch` and `TYPO_LAYOUTS.physical`. In
  `desktop/tangliengim_engine.py` it is `TYPO_LAYOUT_PHYSICAL`.
- **Choosing a table.** A controller option `typoLayout` selects it:
  `android/keyboard/keyboard.js` passes `"touch"`, and everything else uses
  `"physical"`.
- **A phone using the web IME** types on its own system keyboard, whose layout
  is unknown, so the web IME uses the physical table there too.
- **The desktop Pad's Lomari and other non-Hangul input modes** get no
  correction. Their keystrokes are not 2-set Hangul.

### 3.3 Which spans (D4)

- **The span.** As with twins, the menu looks at the **longest ending** of the
  typed run that has a correction. That ending is never shorter than the
  longest exact match.
- **Minimum length.** The span must be at least **two syllables**, measured on
  what was typed.
- **Hanri.** A span containing Hanri is never corrected.

### 3.4 Tones: strict (D6)

A typed tone must fit the corrected word, as with twins (`twinWordsFitTones`).
今仔日 is read 긴5아1띧1:

| Typed | Offered |
|---|---|
| 긴이띧 | 今仔日 |
| 긴5이1띧1 | 今仔日 (the tones fit) |
| 긴2이1띧1 | nothing (tone 2 does not fit 긴5) |

### 3.5 Menu order and Space (D4, D5)

The existing rule stays: **a choice covering more of the typed text comes
first**. At the same length, the order is: as typed, then twin, then
correction.

A span's corrections are **certain** when exactly one word is one slip away.
They are **uncertain** when several words are.

- **A certain correction** is ranked like any other choice, by length. If it is
  longest, it is first, so Space applies it, as Gboard does. When it is first,
  the **typed Hangul moves to second place**, so the original is one tap away
  (Gboard shows the typed word in its strip).
- **Uncertain corrections** never come first. They follow every choice spelled
  as typed and every twin, whatever their length, and Space does not apply
  them (D4).

Example menus:

| Typed | Menu |
|---|---|
| 긴이띧 | **今仔日** (certain), 긴이띧, … |
| 킈긴이띧 | **去今仔日** (phrase, 3.6), 今仔日, 긴이띧 … |
| two syllables with two nearby words | the words spelled as typed, then both corrections, then the typed Hangul |

Learning: corrections form their own class in `preferences.rank`, as twins do.
Learning reorders them only among themselves, never above a choice spelled as
typed. On the desktop Pad, a correction is a conversion, like the phrase and
twins, and teaches nothing.

### 3.6 Phrases (D7)

`phraseSpanLookup` / `phrase_span_lookup` try three things for each span, in
order:

1. the words as typed;
2. the twin spellings;
3. **certain corrections**, for spans of two or more syllables.

A correction found this way carries `corrections: 1`. Uncertain corrections are
never used inside a phrase.

The phrase cost (today: leftover syllables, twins, words, static slots) becomes:

1. leftover syllables
2. twin vowels
3. **words + corrections**: a correction costs as much as one extra word
4. corrections
5. words
6. static slots

| Typed | Splits compared | Result |
|---|---|---|
| 킈긴이띧 | 去 + 今仔日\* (2 words, 1 correction: 3) vs 去 + 今 + 이 + 日 (4 words, 0 corrections: 4) | **去今仔日** |
| A run that is two words as typed or one corrected word | 2 + 0 vs 1 + 1, a tie, then fewer corrections | the words as typed |

The 1-to-1 weight means a correction only wins when it saves two or more words.

### 3.7 Undoing an autocorrection with Backspace (D3)

If the **next key after an autocorrection** is Backspace, the correction is
undone:

- **What it restores.** The typed text comes back, the space or line break
  typed with it is removed, and the composition reopens with its menu.
- **No second autocorrection.** That typed text is not autocorrected again
  until the user types something else.
- **Session only.** The undo is remembered for the session only. Making it
  persistent learning is left for later (section 10).

| IME | What counts as an autocorrection | How it is undone |
|---|---|---|
| Android | Space or Enter applying a correction (3.5) | `keyboard.js` remembers what it sent and the typed text. A new bridge call, `revertLastCommit(sentText, typedText)`, checks that the app's text before the cursor still ends with `sentText`, deletes it (`deleteSurroundingText`), and sets `typedText` composing again. |
| Web IME | Enter applying a correction | The controller keeps the last applied correction. Backspace right after restores the typed text and remembered readings. |
| Desktop Pad | Space or Enter applying a correction | Space and Enter already push an undo state (`push_undo_state`). Backspace right after an autocorrection restores that state. |

A correction the user taps in the menu is a choice, not an autocorrection, and
Backspace then works as usual.

## 4. Code changes

### 4.1 Shared engine (`shared/web-ime-core.js`, browser-free part)

- **`TYPO_LAYOUTS`** and `typoNeighbours(layout)`: the generated neighbour
  maps (3.2).
- **`readingKeys(reading)`**: a toneless reading as 2-set keystrokes, using the
  key map in `shared/web-hangul-ime.js` (`KEY_TO_JAMO`, the special vowels and
  the special initials). Readings it cannot type (non-Hangul) give `null`.
- **`createTypoIndex(entries)`**: a map from key string to entries, built once
  with the dictionary index, from the same readings `candidatesByReading`
  uses.
- **`slipVariants(keys, layout)`**: every key string one slip away (3.1), each
  slip kind once.
- **`typoWordsFor(form, layout, index)`**: the corrected words for a typed
  form, after the tone check (3.4), with `certain` set when they are one word.

### 4.2 Web controller (`TextImeController`)

- **Menu.** `findCorrectionCandidates(...)` sits beside `findTwinCandidates`
  and returns candidates marked `correction: true` and `certain`.
  `findCandidates` sorts them as in 3.5, and moves the typed Hangul to second
  place when a certain correction is first.
- **Learning.** `preferences.rank`'s `classify` gets a `correction` class.
- **Phrases.** The phrase lookup gains the third step and the new cost (3.6),
  in `phraseSpanLookup` and `segmentReadingRun`.
- **Undo.** Section 3.7 for the web IME, in `handleKeydown` and
  `commitCandidateSelection`.
- **Styling.** In `renderCandidates`, a correction's reading line shows the
  right spelling, so the user sees what changed. A class, `ime-candidate-correction`,
  allows styling it (D9).

### 4.3 Android (`android/keyboard/keyboard.js`, `TliKeyboardService.java`)

- **The layout.** `typoLayout: "touch"` is passed to the controller.
- **Undo.** After an autocorrecting Space or Enter, the page remembers
  `{ sent, typed }`. Backspace as the next key calls `revertLastCommit`.
  Any other key forgets it.
- **Java.** `Bridge.revertLastCommit(String sent, String typed)` checks
  `getTextBeforeCursor(sent.length())`, then deletes and sets composing text.
  It returns `false`, and changes nothing, if the text no longer matches.

### 4.4 Desktop (`desktop/tangliengim_engine.py`, the Pad)

The same rules, mirrored:

- **Engine.** `TYPO_LAYOUT_PHYSICAL`, `reading_keys`, `slip_variants`,
  `typo_words_for` and `menu_correction_match`. The phrase lookup gains its
  third step, and `segment_reading_run` the new cost.
- **Pad menu.** `with_correction_choices(candidate)`, beside
  `with_twin_choices`. Each correction is a conversion (`choice_conversions`).
  Certain ones are placed by length, and uncertain ones after the Pad's own
  choices and twins.
- **Space.** `space_conversion` takes a certain correction when it is the
  longest choice.
- **Undo.** Backspace right after an autocorrecting Space or Enter restores the
  undo state (3.7).
- **Engine names.** `ENGINE_NAMES` gains the new names.

## 5. Tests

**`tests/fixtures/phrase-conversion-cases.json` gains `corrections`.** Each case
holds the typed text, the text the correction replaces, the entry IDs in menu
order, and `certain`.

- **Shared cases.** Most cases use slips that are neighbours on **both**
  layouts, so the web and the desktop share them.
- **Layout cases.** A few cases are marked `layout: "touch"` or `"physical"`.
  An example is the ’ slip next to ㅣ, which exists only on Android.
- **Existing sections.** The `space` and `cases` sections gain the autocorrect
  and phrase cases.

Cases to cover:

1. 긴이띧 → 今仔日, certain, first, with the typed text second.
2. 긴5이1띧1 → 今仔日; 긴2이1띧1 → nothing (strict tones).
3. 킈긴이띧 → the phrase 去今仔日 (3.6).
4. A missed Shift: a word with ㄲ typed with ㄱ.
5. Swapped keys within one syllable (`k l` for `l k`).
6. A two-syllable slip with two possible words: both offered, neither first,
   and Space applies the choice spelled as typed.
7. One syllable: never corrected.
8. A span with Hanri: never corrected.
9. ’ next to ㅣ: a correction on Android, none on the physical layout.
10. Undo: Space then Backspace restores 긴이띧 composing, with no space, and
    the next Space does not autocorrect it again (Android, web with Enter, Pad).
11. Learning: picking a correction repeatedly never lifts it above a choice
    spelled as typed. On the Pad, it teaches nothing.

**Test files:**

- `tests/check_phrase_conversion.cjs` and `tests/test_phrase_conversion.py`
  run the shared cases.
- `tests/check_android_keyboard.cjs` covers Space, Enter and Backspace undo on
  the keyboard page.
- A unit test checks the neighbour tables against the examples in 3.2.

**Snapshots.** Single-word menus gain corrections where another word is one
slip away, about 15% of two-syllable words. Corrections spelled the same
length come after the exact choices. Review as for twins:

- with corrections switched off, both engines must reproduce the current
  snapshots exactly;
- with them on, every changed menu must be the old menu plus corrections.

Then recapture the three expectations under the Dictionary Update SOP, step 6.

## 6. Order of work

1. Shared engine: key strings, neighbour tables, slip variants, the typo index
   (4.1), with unit tests.
2. Web menu and phrases (4.2, 3.5, 3.6), with the shared cases.
3. Desktop engine and Pad (4.4), on the same cases.
4. Undo with Backspace on all three (3.7), with tests.
5. Android layout option and bridge (4.3).
6. Snapshot review and recapture (section 5).
7. Haru checks real typos on a phone and on the Pad. That includes the
   two-syllable cases, where an autocorrection may be unwelcome.

## 7. Checks and release

- **Gate.** `python -X utf8 tools/check_release.py --changed --quiet` after
  each step. This change touches the shared engines, so the full profile runs.
  Run the source gate to completion before pushing.
- **Android.** Release as one version (D10). The Java bridge is new, so it is
  compiled for the first time by the release workflow. Undo must be checked on
  the phone in a few apps, because some apps report their text differently.
- **Desktop.** Rebuild the Windows Pad as before.

## 8. Decisions (answered 2026-12-01)

| # | Question | Answer |
|---|---|---|
| D1 | One neighbour table, or one per keyboard? | **One per keyboard**: the TLI layout on Android, physical QWERTY on the web IME and Pad. On Android, ’ is a neighbouring key. |
| D2 | Which slips in this update? | **A neighbouring key, a missed Shift, two keys swapped.** Missed and extra keys come later. |
| D3 | Gboard's Backspace undo after an autocorrection? | **Yes** (3.7). |
| D4 | Shortest word to correct? | **Two syllables.** When several words fit, offer them as later choices, never as a replacement. |
| D5 | Space and Enter? | **As Gboard**: a certain correction that is the longest choice is applied. |
| D6 | Typed tones? | **Strict**: a typed tone must fit the corrected word. |
| D7 | Corrections inside phrases? | **Yes**: 킈긴이띧 → 去今仔日. Only certain corrections are used. |
| D8 | Which IMEs? | **All three.** |

## 9. Open decisions

| # | Question | Default in this plan |
|---|---|---|
| D9 | Mark a correction in the menu (for example, underline the changed letter in its reading)? | Show the right spelling in the reading line only, with no extra mark. |
| D10 | Version number for the release. | Android **0.8** (a new feature). |
| D11 | Weight of a correction in a phrase (3.6). | 1, the same as one extra word. |
| D12 | After an undo, how long the typed text is spared from autocorrection. | Until anything else is typed, session only. |

## 10. Later

- **Missed and extra keys.** These need the keystrokes re-read into syllables:
  an extra key can split a syllable. The ambiguity is low (2% and 4% for two
  syllables).
- **Learning from undo.** Remember undone autocorrections in the preference
  store, so a word the user keeps undoing stops being autocorrected.
- **Correction aliases.** Keep adding these for misspellings that are not keyboard
  slips (spelling habits, older orthography), through the Dictionary Editor and
  Haru's review.

## 11. Implementation notes

**Changed from the draft (confirmed in review)**

- **Android stagger (3.2).** The draft gave the home row a ½ key offset. On the
  real keyboard it has **0**: with `’` it has ten full-width keys, so `a` sits
  directly under `q`. The table above and `TYPO_LAYOUTS.touch` now match the
  keyboard. Measured the section 2 way, 11% of two-syllable readings have another
  one neighbouring key away on the real keyboard (14.6% on the draft table), and no
  longer reading does.

**Local editors (decided after 0.72).** Autocorrect is off (`typoLayout: null`) in the
Dictionary Editor's headword and reading fields and in the Song Editor's text
fields, where a new spelling is not a slip. Their search boxes keep it. This
follows Android's convention that each field says whether typing in it should be
corrected ([InputType](https://developer.android.com/reference/android/text/InputType)).

**To confirm**

- **Space after an undo (3.7).** The restored text is spared from autocorrection,
  not from conversion. For 긴이띧 the next Space writes **今이日**, as it did before
  autocorrect, not the bare Hangul.

**Rules added where the plan did not say**

- With nothing spelled as typed, several corrections follow the typed Hangul, so
  an uncertain one is never first (D4).
- A correction never reaches back over a word already chosen in Hangul.
- When a correction reaches further back than any ordinary match, the typed Hangul
  for all of it stays a choice, even if no correction comes first (after an undo,
  for example).
- A correction may reach back over a typed `’`, which may itself be the slip.
  Ordinary lookup still stops at `’`, so a correctly spelled word with one is
  explicitly left alone (otherwise 메4’시 became 미4’시). Phrases do not cross `’`.
- A typed tone is matched to the corrected word by keystroke position, so it still
  lines up when a slip changes how the keys group into syllables.

**Snapshot review (section 5)**

- With corrections off, all three old snapshots matched exactly.
- With them on, 542 of 8,028 web menus and 461 of 7,748 Pad menus changed. Each is
  the old menu plus corrections (and the typed Hangul), and none has a new first
  choice. The nine-row dictionary baseline changed 281 of 2,522 menus.
- In 6,000 random runs of two or three correctly spelled words, on both layouts,
  autocorrect never changed the first choice.
- Space now converts three number phrases it left as typed before (쳰5커5 and the
  ones for 一千 and 兩千), each one slip from 千箍.

**Known difference between the engines (older than this change).** The Pad does
not read a final ㅈ after ㅏ or ㅑ as a special vowel inside a phrase, as the web
does.

**Release.** Android **0.72**, not the 0.8 of D10. The same release centres the
keyboard toolbar and gives the clipboard panel a back button. A debug APK builds
locally, so the new Java bridge compiles. Undo still has to be checked on a
phone. The desktop Pad was not rebuilt.
