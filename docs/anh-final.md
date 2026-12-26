# 않 in 按呢, 按怎 and 按怎樣

Decided 2026-12-17. 按 is written **않** (final ㄶ) in these three words.

| Word | Before | Now | Singapore shows |
|---|---|---|---|
| 按呢 | 안1네1 / 안1니1 | 않1네1 / 않1니1 | the same |
| 按怎 | 안1좔2 | 않1좔2 | the same |
| 按怎樣 | 안1좔1율5 | 않1좔1율5 | 않1좔4율5 |

## Why

按 in these words is said with a high tone in Taipei and Singapore. Written 안1, it followed the
open-syllable rule, so the Singapore setting turned it into a rising 안4, which nobody says. Written 않1,
it is in the checked tone class, which Singapore leaves alone. No exceptions list is needed.

The ㅎ is orthographic. It marks a fixed syllable that follows the checked pattern (low → high), as 徦
does in 갛1-. It is silent before another syllable and does not imply a historical stop. 按 is probably
tone 3 in origin; its regular sandhi form 안2 appears to have levelled to 안1 as the words became fixed.

## Rules

- 按 has two readings. **안** (`U+6309_00`) is the default, for "from; how". **않** (`U+6309_01`) is the
  first syllable of the three words.
- ㄶ is used nowhere else. A new word with it needs Haru's decision;
  `tests/test_dictionary_anh_final.py` enforces this.
- Lomari follows the Hangul: **ânh**, as in ânh-nê and ânh-joà̰. The -h also keeps the Singapore Lomari right.
- ㄶ sorts after ㄴ.
- 않 plays the recordings of 안, with the checked-final timing.
- Typing ㄴ then ㅎ makes ㄶ, and a following vowel takes the ㅎ back (문화).
- The old spellings 안네, 안니, 안좔 and 안좔율 still find the words, through `correction_alias` rows.
- 什物 was regular (심1밓1, Singapore 심4밓1) until 2026-12-26, when it became 싷1밓1. It is now in the
  checked class, so Singapore shows the same. 底位 (돟1위5) and 底落 (돟1롷1) changed with it.
