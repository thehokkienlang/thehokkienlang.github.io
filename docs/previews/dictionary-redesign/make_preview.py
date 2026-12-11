"""Put the Dictionary redesign preview into the built site: _site/dictionary-preview/.

It is the built Dictionary page without its lock screen, with the dictionary view inline and
preview.js and preview.css loaded after the real app. Run it after tools/build_site.py; the
next build removes it. Local only: never published.

    python -X utf8 docs/previews/dictionary-redesign/make_preview.py
"""

import re
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[2] / "_site"


def replace_once(text: str, old: str, new: str) -> str:
    assert text.count(old) == 1, old
    return text.replace(old, new)


page = (SITE / "dictionary" / "index.html").read_text(encoding="utf-8")
view = (SITE / "dictionary" / "dictionary-view.html").read_text(encoding="utf-8")
page, locks = re.subn(r'\s*<main id="lockScreen".*?</main>', "", page, flags=re.S)
page, gates = re.subn(r'\s*<script src="/dictionary/gate\.js[^"]*" defer></script>', "", page)
assert locks == 1 and gates == 1
page = replace_once(page, "<title>Dictionary · HokkienLang</title>", "<title>Dictionary redesign preview · HokkienLang</title>")
page = replace_once(page, '<body class="access-locked"', "<body")
page = replace_once(page, '<div id="dictionaryRoot" hidden></div>',
                    '<div id="dictionaryRoot">\n<p class="pv-banner">Redesign preview, not the live Dictionary: '
                    "compact results, and audio and details on each entry's page.</p>\n" + view + "\n</div>")
scripts = ["/shared/web-hangul-ime.js", "/shared/web-ime-core.js", "/shared/web-phonetic-output.js",
           "/shared/web-sandhi-display.js", "/shared/web-audio-player.js", "/dictionary/app.js", "preview.js"]
tags = "".join(f'    <script src="{src}" defer></script>\n' for src in scripts)
page = replace_once(page, "  </head>", '    <link rel="stylesheet" href="preview.css">\n' + tags + "  </head>")
out = SITE / "dictionary-preview"
out.mkdir(exist_ok=True)
(out / "index.html").write_text(page, encoding="utf-8")
for name in ("preview.js", "preview.css"):
    shutil.copy2(HERE / name, out / name)
print(f"Preview written to {out}")
