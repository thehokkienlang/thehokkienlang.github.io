"""The password-gated Translator is labelled invite-only wherever it is linked (audit A4).

The Dictionary was gated too until it opened to everyone; it must stay unlabelled and unlocked.
"""

import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import build_content
from site_languages import LANGUAGES, text

NOTE = re.compile(r'<a href="(?P<href>[^"]+)"[^>]*>[^<]*<span class="invite-only-note">(?P<note>[^<]+)</span></a>')


class InviteOnlyLabelTests(unittest.TestCase):
    def test_navigation_marks_only_the_translator_in_every_language(self):
        for language in LANGUAGES:
            nav = build_content.navigation_links("/", language, variants=False)
            marked = {re.sub(r"\?.*", "", match["href"]).rstrip("/").split("/")[-1]: match["note"]
                      for match in NOTE.finditer(nav)}
            self.assertEqual(set(marked), {"translate"}, language)
            self.assertEqual(set(marked.values()), {text("Invite only", language)}, language)

    def test_translator_lock_screen_says_it_is_for_invited_visitors(self):
        page = (ROOT / "apps/translate/index.html").read_text(encoding="utf-8")
        self.assertIn("currently available to invited visitors", page)

    def test_translator_uses_the_shared_lock(self):
        page = (ROOT / "apps/translate/index.html").read_text(encoding="utf-8")
        self.assertIn('/shared/web-access-gate.js', page)
        self.assertIn('/shared/web-access-gate.css', page)
        gate = re.search(r'src="gate\.js"', page)
        self.assertIsNotNone(gate)
        self.assertLess(page.index('web-access-gate.js'), gate.start())
        self.assertIn('<body class="access-locked"', page)
        screen = re.search(r'<main id="lockScreen".*?</main>', page, re.S).group(0)
        self.assertIn('id="showPasswordInput" type="checkbox"', screen)
        gate = (ROOT / "apps/translate/gate.js").read_text(encoding="utf-8")
        self.assertIn("TliAccessGate.start", gate)
        self.assertNotIn("DIGEST", gate)
        self.assertNotIn("localStorage", gate)
        shared = (ROOT / "shared/web-access-gate.js").read_text(encoding="utf-8")
        # What once opened the tools without asking is cleared away.
        for old_key in ("tangliengim.tools.access.v1", "tangliengim.dictionary.access.v1", "tangliengim.translator.access.v1"):
            self.assertIn(old_key, shared)
        self.assertIn("OLD_KEYS.forEach(forget);", shared)

    def test_every_lock_screen_can_remember_the_password_but_waits_for_enter(self):
        for path in ("apps/translate/index.html", "apps/pasar/index.html", "apps/pasar/editor/index.html"):
            self.assertIn('id="rememberPasswordInput" type="checkbox"', (ROOT / path).read_text(encoding="utf-8"), path)
        shared = (ROOT / "shared/web-access-gate.js").read_text(encoding="utf-8")
        self.assertEqual(shared.count("openTool();"), 1)  # only from the form
        self.assertLess(shared.index('addEventListener("submit"'), shared.index("await openTool();"))

    def test_only_the_translator_is_described_as_invite_only(self):
        import build_site
        self.assertIn("Invite only", build_site.APP_DESCRIPTIONS["translate"])
        for description in (build_site.APP_DESCRIPTIONS["dictionary"], build_site.APP_DESCRIPTIONS["ime"],
                            build_site.ENTRY_DESCRIPTION):
            self.assertNotIn("Invite only", description)

    def test_dictionary_is_not_locked(self):
        page = (ROOT / "apps/dictionary/index.html").read_text(encoding="utf-8")
        self.assertNotRegex(page, r"access-gate|access-locked|lockScreen|passwordInput|invited visitors")
        self.assertIn('src="/dictionary/loader.js"', page)
        loader = (ROOT / "apps/dictionary/loader.js").read_text(encoding="utf-8")
        self.assertNotIn("TliAccessGate", loader)

    def test_built_home_page_does_not_mark_the_dictionary_link(self):
        home = ROOT / "_site/index.html"
        if not home.is_file():
            self.skipTest("needs a built site")
        tools = re.search(r'<div class="home-tools">.*?</div></div>', home.read_text(encoding="utf-8"), re.S)
        self.assertIsNotNone(tools)
        self.assertIn("Dictionary<", tools.group(0))
        self.assertNotIn("invite-only-note", tools.group(0))


if __name__ == "__main__":
    unittest.main()
