# Hanri for 애 and 매

Author-requested on 2026-12-26. Harmonisation 3.2 kept grammatical 애/매 in Hangul; this replaces that rule.

| Previous form | Hanri | Dictionary reading | Senses |
| --- | --- | --- | --- |
| 애 ai "want; need; should" | 愛 | 애 | One entry with 愛 "love": the same word, with a wider meaning |
| 매 mai "don't; shouldn't; don't want" | 勿 | 매 | New entry; chosen for its meaning, not its sound |

"Don't want; don't like" is also 無愛 (뽀애). "Don't need to" stays 免 or 毋免.

Scope: 81 places in 26 songs and 4 in The Egg. Authored readings, tone marks and Lomari are
unchanged, and no title or address changed.

- Songs and stories: `tools/harmonise_ai_mai.py`. Pages without a Song Editor source have a
  reversible ledger, `harmonisation-ai-mai-audit.json` (`--check` verifies it). Songs with one
  write `[愛애]` and `[勿매]` in it, keeping each authored tone digit.
- Dictionary: `U+C560_00` (애) is retired into `U+611B_00` (愛), and `U+B9E4_00` (매) into
  `U+52FF_00` (勿). A priority row keeps 愛, not 哀, first when 애 is typed.
- Lyric timings: fingerprints moved onto the re-spelled lines with
  `tools/refresh_lyric_timings_v35.py`; no time changed.

Left in Hangul or unchanged: the interjections 애요 and 애애요, title readings in song headings, 覓
(매5) in 看覓 and 試看覓, the pure-Hangul Lychee Mirror text and lyrics-translation table, archived
WordPress sources and earlier history records.
