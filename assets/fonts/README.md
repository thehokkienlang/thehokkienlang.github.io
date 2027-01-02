# Shared Noto Sans Symbols and Branding

## Nasalised-u tone positioning

`tli-noto-sans-{regular,bold}-v3.woff2` correct the above-mark anchor of
U+1E75 (u with tilde below) to match plain u. The below-letter tilde, outlines,
advance widths and all other glyph anchors are unchanged. These are derived
from the licensed v2 subsets; reproduce with `python tools/fix_nasal_u_font.py`
using FontTools. New filenames and unique font IDs prevent stale font caches.

## Portable Traditional Chinese content

`tli-content-tc-{400,700}-v1.woff2` are static Noto Sans TC subsets of Hanri
present in `content/`, generated from the installed `NotoSansTC-VF.ttf` with
`tools/subset_site_hanri.py`. They retain the source's TC glyph outlines,
copyright and OFL metadata; the family names are changed to TLI Content TC.
The source is covered by the included SIL OFL license. This prevents Android
device locale from selecting SC/Korean outlines for ordinary content Hanri.
Existing rare-character and U+3A7C exceptions take precedence.
Regenerate these subsets when adding content characters not already covered.

`tli-menu-hanri-v1.{woff2,ttf}` is one extended TC face for Web and classic
desktop candidate menus: Noto Sans TC supplies ordinary Hanri, and the licensed
Plangothic P1 source documented below supplies codepoints absent from TC,
including U+23350. It is renamed TLI Menu Hanri; common TC outlines are retained.
Generate it with the same script and `--menu-source PlangothicP1-Regular.ttf`.
This is a combined font, not a claim that Noto's upstream font includes U+23350.

## Retired: custom U+28617 Hanri glyph

Motion tuì/uì is now written 嚉 (U+5689), which ordinary fonts cover, so the
custom 𨘗 (U+28617) glyph is no longer used. The `@font-face` rules were removed
from `apps/content-site/site.css` and `shared/web-ime-menu.css`, and `TLI Menu
Hanri` once again covers all of U+20000-2EBEF. `tli-u28617-{400,700}-v1.woff2`
stay in this directory as an unused archived prototype: a one-dot, four-stroke
walking radical from 透 with a fitted 對 component, both from the installed
`NotoSansTC-VF.ttf` (SHA-256
`c6481c5d93420aeac11087367dae56ae7492eb1989ce42f4ca5d5aa5e2db3116`), renamed TLI
Hanri Custom Prototype under SIL OFL 1.1 with original copyright records and
`OFL-NotoSansKR.txt` retained. The glyph in `tangliengim-content-hanri-v2.woff2`
is left in place for old typed text.

## v3.2.1 Hanri glyph additions

`tli-hanri-v321-tc.woff2` contains 㜁, 𡚸, 𨑨 and 迌 from the installed Noto Sans TC;
`tli-hanri-v321-sc.woff2` supplies 摕, 䆀, 䭕 and 搝 from Noto Sans SC, since the local TC
source does not cover it. CSS applies these fonts only to those characters,
on both content pages and dictionary/IME surfaces. Ordinary Hanri remain
unchanged. 𨑨 and 迌 deliberately share the same TC outlines rather than mixing
Plangothic and Noto regional radical shapes. The classic Pad privately loads
the matching TC TTF and applies it to these four characters; SC tags cover 摕/䆀/䭕/搝.
The matching `-bold` files supply real 700-weight outlines; regular files use
400-weight outlines. These are renamed, unhinted static subsets for reliable
cross-engine weight selection; embedded copyright and SIL
OFL 1.1 records are preserved. The Noto license is included in this directory.
Reproduce with `tools/subset_v321_hanri.py NotoSansTC-VF.ttf NotoSansSC-VF.ttf`.

`tli-noto-sans-{regular,bold}-v2.woff2` are renamed subsets of Noto Sans.
The shared brand template uses these same files on content pages, Dictionary
and IME. The punctuation face selects Western-width punctuation and the entire
TLI tone set, including U+A788, without borrowing CJK or Calibri tone glyphs.
Latin combining marks and nasalization are retained with their shaping tables.
Hanri and Hangul continue to use their script-specific fonts. Explicitly
fullwidth Chinese punctuation keeps its original glyph and semantics.

- Sources: installed `NotoSans-Regular.ttf` and `NotoSans-Bold.ttf`.
- SHA-256 (regular): `150d72c26777d9232384756ee88bfcac1b055eda0563c38ce2c6e1de21595de0`.
- SHA-256 (bold): `e34be52df70ee791393df83d5196bd29ce4b79e535c681a41270d6981e248cdf`.
- License: SIL OFL 1.1, in `OFL-NotoSans.txt`; embedded copyright retained.
- Modified 2026-10-24: glyph subset, hints removed, family renamed to
  **TLI Noto Sans**, encoded as WOFF2. No glyph outlines or widths changed.
  Version 2 gives Regular and Bold distinct internal PostScript identities and
  matching style names; CSS declares static 400/700 faces for WebKit portability.
  The punctuation aliases use `tli-noto-symbols-{regular,bold}-v2.woff2`, separate
  subsets with unique internal identities and the same Noto Sans glyph outlines.
  This avoids WebKit cache collisions between full Latin and Unicode-scoped faces.

Optional reproduction with FontTools installed:

```sh
python tools/subset_western_symbols.py /path/to/NotoSans-Regular.ttf /path/to/NotoSans-Bold.ttf
```

# Hanri glyph fallback

`tangliengim-hanri-fallback-v1.woff2` and its TTF companion contain U+24EAA
(`𤺪`) and a technical space mapping required by Windows. CSS/tags apply it only
to `𤺪`; all other characters retain their existing fonts. The Web IME,
Dictionary input/menu/headword and Local shared web shell use the same WOFF2.
The Windows classic Pad privately loads the TTF into its own process and tags
only the selected character; it does not install fonts or edit the registry.

The glyph is from **Plangothic P1**, official release **V2.9.5795**,
`PlangothicP1-Regular.ttf`. Plangothic supplements Source Han Sans, making it a
closer sans-serif match to Noto Sans TC than Ming/Song-style fallback fonts.

- Source/release: https://github.com/Fitzgerald-Porthmouth-Koenigsegg/Plangothic_Project/releases/tag/V2.9.5795
- Font license: SIL Open Font License 1.1, included unmodified in `OFL.txt`.
- Copyright/attribution from the original font is retained in both font files.
- Modified 2026-10-12: subset to U+24EAA, renamed to **Tangliengim Hanri Fallback**
  to avoid upstream reserved font names, converted to WOFF2 for Web use.

Reproduction is optional maintenance, not a runtime/build dependency:

```sh
python -m pip install 'fonttools[woff]'
python tools/subset_hanri_fallback.py /path/to/PlangothicP1-Regular.ttf
```

The shared CSS `unicode-range` limits the fallback to this glyph. Keep the same
family name in the source-maintenance script and classic font tag. Original font
files are not checked in; the small derived files and license are sufficient for
ordinary site/Local operation, including without external font services.

## Hangul for content pages

`tangliengim-hangul-{regular,bold}-v3.woff2` covers all precomposed Hangul
syllables (U+AC00–D7A3) as well as conjoining jamo (U+1100–11FF, U+A960–A97F
and U+D7B0–D7FF) and compatibility jamo (U+3130–318F). Both forms therefore use the same self-hosted Noto Sans KR
outlines instead of mixing device fonts. The content site, title readings,
dictionary, and IME use this family before platform fallbacks.

The subset retains the `ljmo`, `vjmo`, `tjmo` and contextual shaping tables,
including substituted glyphs they require. Regular and bold are supplied for
lyric bodies and headings. The original Unicode text is unchanged. `ᄁᅷ`
already has an initial consonant and needs no filler; `ᅟᅷ` uses the choseong
filler because it has no initial. Adding a filler inside `ᄁᅷ` breaks the
existing cluster instead of repairing it.

- Upstream: [Noto Sans KR, Google Fonts](https://github.com/google/fonts/tree/main/ofl/notosanskr).
- Input: `NotoSansKR-VF.ttf`, Noto Sans KR Version 2.04, SHA-256 `018174e8cdd366aff67c8d366c7dc806a7babbe7f2819fc23b00d59f7b8353d0`.
- License: SIL Open Font License 1.1, copied unchanged to `OFL-NotoSansKR.txt`.
- Modified 2026-10-29: subset precomposed Hangul and conjoining jamo,
  instantiate weights 400/700, remove hints, rename to **Tangliengim Hangul**,
  encode as WOFF2. Original copyright and license records are retained.

Optional reproduction (not a build or runtime dependency):

```sh
python -m pip install 'fonttools[woff]' uharfbuzz
python tools/subset_hangul_fallback.py /path/to/NotoSansKR.ttf
```

### v3: TLI's yesieung (2026-12-12)

Version 3 redraws yesieung (ᅌ U+114C, ㆁ U+3181) with `tools/hook_yesieung_font.py`,
which the subset script now runs. Noto's small, flattened ring with a short tick reads
as plain ㅇ at text sizes. TLI's yesieung is a round ㅇ with a ㄱ-shaped hook on top,
as in the approved mockups (December 2026), which redrew Noto's precomposed 아 … 이:

- ᅌ followed by a modern vowel, with or without a modern final, becomes one glyph: a copy
  of the precomposed ㅇ syllable (아, 앙, 오 …), redrawn. A `ccmp` ligature selects it.
- The hook rises to the top of ᅡ, with an arm 8.5% of the em long to the left; its
  strokes are as thick as the top of the ring.
- Beside a vowel the ring drops 6% of the em. ᅦ and ᅨ keep their short bars clear of
  the ring, ᅨ's bars are centred on it, and their two uprights are equally thick.
- In compounds (ᅪ ᅫ ᅬ ᅯ ᅰ ᅱ ᅴ) the ring and the lower vowel give up 6% of their height;
  the right-hand vowel stays as drawn.
- Over ᅩ ᅭ ᅮ ᅲ ᅳ the syllable gives up 6% of its height and the ring drops a further
  5%, with ᅮ ᅲ ᅳ's bar moving with it.
- Every syllable is then set so the hook's top is level with ᅡ's top.
- Over a final, where the ring cannot drop as far, it also shrinks evenly (staying round,
  never below 80%) so as much of the hook shows as in the open syllable.
- ᅌ with an old vowel (ᅷ ᆤ ힻ …), or alone, uses Noto's conjoining forms: the ring is the
  conjoining ᄋ, the vowel strokes under it move down with it, and a GSUB lookup
  appended to `vjmo` selects those redrawn vowels only after ᅌ. Noto's own ligatures
  that begin with ᅌ are removed.
- Standalone ㆁ is ㅇ with its ring 6% lower and the hook's top 6% above ㅇ's top.

Every other syllable is unchanged: the script was checked against v2 on 11,702 other
syllables. The committed v3 files were made from the v2 files; their compatibility jamo
come from Google Fonts' `NotoSansKR[wght].ttf` 2.004 (SHA-256
`194018e6b2b293a7964f037b25c0249ce1418bc9ab3c971060a03aa57861e252`), instanced at the
file's weight, since v2 lacked them. The v2 files are kept for pages cached before the
change.

## Nasalized Latin and 𣍐 in content pages

`tangliengim-nasal-latin-v1.woff2` is a renamed Noto Sans subset with the
Latin, combining-mark and dotted-circle glyphs needed for `◌̰`, `â̰`, `ḭ́`,
and related Lomari text. It retains `ccmp`, `mark`, and `mkmk` positioning and
the variable weight axis, so regular and bold stacked marks work together.
The content renderer assigns a font to the **whole marked grapheme**, not
just U+0330: a mark and its base letter must shape in the same font. Only
nasalized graphemes receive this font; the original text and other letters'
font selection remain unchanged. Attributes and source JSON are unchanged.

- Upstream: [Noto Sans, Google Fonts](https://github.com/google/fonts/tree/8b0a1d0f5983c89bc2b93f1b5fb55f9e252744b5/ofl/notosans).
- Source: `NotoSans[wdth,wght].ttf`, SHA-256 `bfb7bb691513f12e734dc346c03a03f784912432d7e3fa8e56efcf906fe86b3d`.
- License: unchanged `OFL-NotoSans.txt` (SIL OFL 1.1).

`tangliengim-content-hanri-v2.woff2` supplies `𣍐`, `𤺪`, `𠢕`, `𨑨`, `𨘗`, and
`𬦰` to the content site. Its 𨘗 glyph is kept only for old typed text; new
content writes motion tuì/uì as 嚉. Harmonisation 3.2 adds the last four glyphs for
cross-platform rendering without relying on device fonts. It is derived from the
same Plangothic P1 V2.9.5795 release and license documented above, renamed
**Tangliengim Content Hanri v2**, and restricted to those characters by CSS.
The dictionary and classic Pad's existing single-glyph font is unchanged.

The dictionary and Web IME now reuse the v2 WOFF2 through a Unicode-scoped
fallback face for its additional glyphs. The classic Windows Pad privately
loads the matching `tangliengim-content-hanri-v2.ttf` and tags only these six
supplementary characters. The original single-glyph files remain available;
ordinary Hanri retain Noto Sans TC and 㩼 retains Noto Sans SC.

Modified 2026-10-25; the previous v1 asset is retained. Optional reproduction:

```sh
python -m pip install 'fonttools[woff]'
python tools/subset_content_fallbacks.py /path/to/NotoSans.ttf /path/to/PlangothicP1-Regular.ttf
```

## Characters taken from Noto Sans JP

`tli-hanri-jp-v1{,-bold}.woff2` and the TTF hold only 勥 (U+52E5), which Noto Sans TC lacks.
Noto Sans SC has it with 强 (口) on top; Noto Sans JP draws 強 (厶), as Taiwan's MOE
dictionary does. Static 400 and 700 subsets, renamed **TLI Hanri JP v1**, under the SIL
OFL 1.1 with the embedded copyright kept. Source: `NotoSansJP[wght].ttf` from
`google/fonts` (`ofl/notosansjp`), SHA-256
`c2f3b4d463500a2ddcd3849cded1fceeb9fd6d1c32e6cbecd568453ba50fc68f`.
Reproduce, the TLI Windows font's glyph included, with
`python -I tools/subset_jp_hanri.py NotoSansJP-VF.ttf`.

## World map of the game

`tli-map-latin-{regular,bold}-v1.woff2` are subsets of Caudex (`OFL-Caudex.txt`), and
`tli-map-hanri-v1.woff2` is a subset of LXGW WenKai TC Bold (`OFL-LXGWWenKaiTC.txt`)
with only the Hanri in the names of places. Both are renamed, and keep their copyright
records. Make them with `tools/subset_map_fonts.py` from the npm packages
`@fontsource/caudex` 6.0.3 and `@fontsource/lxgw-wenkai-tc` 6.0.1.
