# TLI Windows font

`tli-windows-v3.ttf` is the font of the Windows input method's candidate window.
That window draws with one GDI font, so this one holds everything a row can show
(`docs/windows-pime-ime-plan.md`, P3 and D12). It is not used by the website, and apps draw
committed text in their own fonts.

| What | From |
|---|---|
| Every Hanri of Noto Sans TC, in Taiwanese shapes, and Chinese punctuation | Noto Sans TC |
| 𠢕 𣍐 𤺪 𦤾 𫝛 𬦰 | Plangothic P1 glyphs, through `assets/fonts/tli-menu-hanri-v1.ttf` |
| 㩼 䀐 䆀 䭕 捒 摕 撨 肨 | Noto Sans SC |
| 勥, in the shape Taiwan’s MOE dictionary draws | Noto Sans JP, by `tools/subset_jp_hanri.py` |
| Latin, digits, the tone marks and ’ | Noto Sans Bold |
| Hangul syllables, conjoining and compatibility jamo, with `ljmo`, `vjmo`, `tjmo` | Noto Sans KR, with yesieung redrawn |

The two middle rows are what the dictionary needs that Noto Sans TC lacks, as of this
build. It is one static TrueType font, as heavy as the web candidate menu: Hanri and
Hangul at weight 800 (`.candidate-hanri` in `shared/web-ime-menu.css`), Latin at 700. The
six Plangothic glyphs exist only at 400. The window asks for a normal weight and gets this,
the family's only face. It is renamed **TLI Windows**, to avoid
the sources' reserved font name, and marked for the Latin 1 and Big5 code pages, not for a
Korean one.

Version 3 (2026-12-12) redraws yesieung (ᅌ, ㆁ) with TLI's ㄱ-shaped hook, as in the
website's Hangul font (`assets/fonts/README.md`, v3). It was made from version 2 by
`tools/hook_yesieung_font.py`, which the build script now runs; nothing else changed.
Installers remove the version 2 file.

## Rebuild

On Windows 11, with FontTools (`requirements-dev.txt`) and the dictionary JSON built:

```
python -X utf8 tools/build_windows_ime_font.py
```

`tests/test_dictionary_windows_font.py`, part of the release gate, fails when a dictionary
character has no glyph here. When the font changes after a release, give the file a new
version number: apps keep an installed font file open. The name is also in
`build.ps1`, `install-font.ps1` and `pime/tli/index.js`.

## Sources and licences

SIL Open Font License 1.1. The sources' copyright records are kept in the font, and
`build.ps1` ships `OFL.txt`, `OFL-NotoSans.txt` and `OFL-NotoSansKR.txt` from
`assets/fonts/` with it. Plangothic is documented in `assets/fonts/README.md`.

Inputs of version 2, built 2026-12-01, and so of version 3 (SHA-256):

| File | SHA-256 |
|---|---|
| `NotoSansTC-VF.ttf` 2.04 | `c6481c5d93420aeac11087367dae56ae7492eb1989ce42f4ca5d5aa5e2db3116` |
| `NotoSansSC-VF.ttf` 2.04 | `763146584cf0710223441356b4395e279021b0806c196614377a7a0174ae074a` |
| `NotoSansJP[wght].ttf` (the 勥 glyph only) | `c2f3b4d463500a2ddcd3849cded1fceeb9fd6d1c32e6cbecd568453ba50fc68f` |
| `NotoSansKR-VF.ttf` 2.04 | `018174e8cdd366aff67c8d366c7dc806a7babbe7f2819fc23b00d59f7b8353d0` |
| `NotoSans-Bold.ttf` | `e34be52df70ee791393df83d5196bd29ce4b79e535c681a41270d6981e248cdf` |
| `tli-menu-hanri-v1.ttf` | `dce30b5a99d341a0d6694d20cf2188ec464142567fbc3820072e6923811cc759` |
