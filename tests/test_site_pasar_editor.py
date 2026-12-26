"""The game's dialogue editor: what it lists, what it saves and what it refuses."""

import re
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import build_pasar
import pasar_editor

DIALOGUE = """# ==== 1. A stall ====
# He is brisk.

[boss.never]  頭家
Hokkien: 無要緊.
Reading: 無要緊[뽀ᄋᆤˋ긴ˋ].
English: Never mind.
Note: Is this right?

[me.ok]  You
Hokkien: 好.
Reading: 好[호ˋ].
English: OK.
Note:


# ==== New words ====

[word.clinic]  New word
Hokkien: 診所
Reading: 진ˊ서ˋ
English: clinic
Note:


# ==== 2. The bus ====

[me.goClinic]  You
Hokkien: 去診所.
Reading: 去[킈ˋ]診所[진ˊ서ˋ].
English: To the clinic.
Note:


# ==== DRAFTS ====
# Not built.


# ==== 3. Later ====

[me.later]  You
Hokkien: 診所 好.
Reading: 診所[진ˊ서ˋ?] 好[호ˋ].
English: The clinic is good.
Note:
"""


class PasarEditorTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.source = Path(folder.name)
        (self.source / "dialogue.txt").write_text(DIALOGUE, encoding="utf-8", newline="\n")
        story = (build_pasar.SOURCE / "story.json").read_text(encoding="utf-8")
        # No order pieces in this small game, and 拍 is a dictionary word it doesn't use yet.
        (self.source / "story.json").write_text(re.sub(r'"orders": \{.*\}\n\}', '"orders": {}\n}', story), encoding="utf-8", newline="\n")
        for name, value in (("SOURCE", self.source), ("OUTPUT", self.source / "none")):
            patcher = patch.object(build_pasar, name, value)
            patcher.start()
            self.addCleanup(patcher.stop)

    def text(self):
        return (self.source / "dialogue.txt").read_text(encoding="utf-8")

    def save(self, *changes, **choices):
        return pasar_editor.save_changes([{"id": key, "was": was, "now": now} for key, was, now in changes], choices)

    def test_the_editor_lists_scenes_and_drafts(self):
        shown = pasar_editor.current_sections()
        self.assertEqual([(scene["title"], scene["draft"], scene["words"], len(scene["lines"])) for scene in shown],
                         [("A stall", False, False, 2), ("New words", False, True, 1), ("The bus", False, False, 1), ("Later", True, False, 1)])
        self.assertEqual((shown[0]["about"], shown[0]["lines"][0]["who"]), ("He is brisk.", "頭家"))

    def test_saving_works_out_the_reading_and_adds_a_dictionary_word(self):
        self.assertNotIn('"拍"', (self.source / "story.json").read_text(encoding="utf-8"))
        result = self.save(("boss.never", {"Hokkien": "無要緊."}, {"Hokkien": "拍無要緊."}), ("me.ok", {"Note": ""}, {"Note": "Fine\nhere"}))
        self.assertEqual((result["saved"], result["problems"]), (["boss.never", "me.ok"], {}))
        self.assertIn("Hokkien: 拍無要緊.\nReading: 拍[팧ˆ]無要緊[뽀ᄋᆤˋ긴ˋ].\n", self.text())
        self.assertIn("English: OK.\nNote: Fine here\n", self.text())
        self.assertIn('"拍": ["拍", "팧"', (self.source / "story.json").read_text(encoding="utf-8"))
        build_pasar.Builder().build()

    def test_correcting_a_new_word_changes_every_line(self):
        self.save(("word.clinic", {}, {"Hokkien": "老君厝", "Reading": "로ˊ군ˉ추"}))
        self.assertIn("Hokkien: 去老君厝.\nReading: 去[킈ˋ]老君厝[로ˊ군ˉ추].\n", self.text())
        self.assertIn("Hokkien: 老君厝 好.\nReading: 老君厝[로ˊ군ˉ추?] 好[호ˋ].\n", self.text())
        build_pasar.Builder().build()

    def test_refreshing_the_readings_leaves_new_words_and_drafts_alone(self):
        path = self.source / "dialogue.txt"
        path.write_text(DIALOGUE.replace("Reading: 好[호ˋ].", "Reading: ?"), encoding="utf-8", newline="\n")
        build_pasar.Builder().rewrite_readings()
        self.assertEqual(self.text(), DIALOGUE)

    def test_problems_are_reported_and_the_other_lines_are_saved(self):
        result = self.save(("boss.never", {"Hokkien": "old"}, {"Hokkien": "好."}), ("me.ok", {}, {"Hokkien": "生."}),
                           ("me.goClinic", {}, {"English": "Clinic."}))
        self.assertEqual(result["saved"], ["me.goClinic"])
        self.assertEqual(result["problems"]["boss.never"]["code"], "stale")
        self.assertEqual(result["problems"]["me.ok"]["code"], "choose")
        self.assertIn("Hokkien: 無要緊.", self.text())
        chosen = result["problems"]["me.ok"]["details"]["options"][0]["reading"]
        self.assertEqual(self.save(("me.ok", {}, {"Hokkien": "生."}), 生=chosen)["saved"], ["me.ok"])

    def test_words_that_cannot_be_used_are_refused(self):
        for hokkien, message in (("好xyz.", "dictionary"), ("好’쟈.", "neutral"), ("", "empty")):
            result = self.save(("me.ok", {}, {"Hokkien": hokkien}))
            self.assertEqual(result["saved"], [], hokkien)
            self.assertIn(message, result["problems"]["me.ok"]["message"])
        self.assertEqual(self.text(), DIALOGUE)

    def test_the_page_has_a_lock_of_its_own(self):
        page = (ROOT / "apps/pasar/editor/index.html").read_text(encoding="utf-8")
        script = (ROOT / "apps/pasar/editor/editor.js").read_text(encoding="utf-8")
        shared = (ROOT / "shared/web-access-gate.js").read_text(encoding="utf-8")
        digest = re.search(r'DIGEST = "([0-9a-f]{64})"', script)[1]
        self.assertNotIn(digest, shared)
        self.assertIn('<body class="access-locked">', page)
        self.assertIn('<div id="editor" hidden>', page)
        self.assertIn('content="noindex, nofollow"', page)


class RealDraftTests(unittest.TestCase):
    def test_every_draft_reading_is_the_one_worked_out(self):
        builder = build_pasar.Builder()
        for key, value in builder.drafts.items():
            self.assertEqual(value["Reading"], build_pasar.shown_reading(builder.draft(key)), key)


if __name__ == "__main__":
    unittest.main()
