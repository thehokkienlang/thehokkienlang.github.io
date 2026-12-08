# Orthography v3.5 Hanri Assignment

Author-requested on 2026-12-08 against Tangliengim Orthography v3.5, section 4.3.1 (No. 20).

| Previous form | Hanri | Dictionary reading | Scope |
| --- | --- | --- | --- |
| 곻 koh "again; more" | 閣 | 곻 | 58 ruby uses in 19 legacy songs, 10 structured songs, 2 stories, two song titles |

Running text, display titles and song addresses use 閣. Authored readings, tone
marks and Lomari are unchanged. Two songs moved to new addresses, and their old
addresses forward to them (`SONG_REDIRECTS` in `tools/build_content.py`, which keeps
any `?lang=` query):

| Old address | New address |
| --- | --- |
| `/songs/곻愛릐一擺/` | `/songs/閣愛릐一擺/` |
| `/songs/愛情릐比꽈想에곻較偉大/` | `/songs/愛情릐比꽈想에閣較偉大/` |

The home page links, `migration/song-urls.json` and `migration/wordpress-map.json`
use the new addresses.

- Legacy pages: `tools/harmonise_content_v35.py` (ledger
  `harmonisation-3.5-audit.json`, reversible, `--check` verifies it). Bopomofo-titled
  songs are included for their lyrics; their titles are untouched.
- Structured songs: `tools/harmonise_songs_v35.py` writes `[閣곻…]` in the song
  editor source, keeping each authored tone digit, and re-renders through the song
  editor. Song 4885's page already differed from its editor source, so only its 곻
  ruby was swapped, keeping the tone the page showed.
- Stories: `tools/harmonise_stories_v35.py` (The Egg's HTML blocks, The North Wind
  and the Sun's typed text) and re-renders the shared `.story.html`.
- Dictionary: `tools/sync_dictionary_v35.py` retires `U+ACFB_00` (곻) for
  `U+95A3_00` (閣, reading 곻); report `harmonisation-3.5-dictionary.json`. The IME
  now offers 閣 first for 곻, with bare 곻 as the fallback.
- Lyric timings: `tools/refresh_lyric_timings_v35.py` moved fingerprints onto the
  re-spelled lines; no time changed.

Excluded: the pure-Hangul Lychee Mirror text, the bare-Hangul first heading of
song 5458 (used by the title-reading parser), the archived WordPress
source and earlier history records.
