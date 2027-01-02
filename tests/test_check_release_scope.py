"""The change-scoped release gate (`check_release.py --changed`) picks the right sections."""

import sys
import unittest
from unittest.mock import patch
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

import check_release as gate  # noqa: E402


class ScopeTests(unittest.TestCase):
    def test_website_edits(self):
        for path in ("content/songs/example.json", "apps/content-site/site.css",
                     "shared/web-site-navigation.js", "assets/images/example.webp",
                     "docs/lomari-review.json", "data/lyric-timings/song-1.json"):
            self.assertEqual(gate.profile_for_paths(["README.md", path]), "website", path)

    def test_game_edits_run_the_website_checks(self):
        for path in ("apps/pasar/game.js", "apps/pasar/dialogue.txt", "assets/fonts/tli-map-hanri-v1.woff2",
                     "tools/build_pasar.py", "tests/test_site_pasar.py"):
            self.assertEqual(gate.profile_for_paths([path, "docs/pasar-prototype.md"]), "website", path)
            self.assertEqual(gate.profile_for_paths([path, "data/hokkien_hanri_dict.tsv"]), "dictionary", path)
        selected = {s.label for s in gate.build_sections(False, website=True)}
        for path in (ROOT / "apps/pasar").rglob("*.js"):
            self.assertIn(f"JavaScript syntax: {path.relative_to(ROOT).as_posix()}", selected)
        self.assertLessEqual({"Build published site", "Site tests", "Validate published site"}, selected)

    def test_dictionary_or_unknown_edits_take_precedence(self):
        for path in ("data/hokkien_hanri_dict.tsv", "public/data/runtime.json",
                     "apps/dictionary/app.js", "desktop/dictionary_editor.py",
                     "shared/web-ime-core.js", "tools/build_redirect_log.py", "new/input"):
            for paths in ([path], [path, "content/song.json"], ["content/song.json", path]):
                self.assertEqual(gate.profile_for_paths(paths), "dictionary", paths)

    def test_windows_input_method_edits_run_its_check(self):
        for path in ("windows/pime/tli/index.js", "windows/dev-install.ps1",
                     "shared/tli-keyboard-session.js", "tests/check_windows_ime.cjs"):
            self.assertEqual(gate.profile_for_paths([path]), "dictionary", path)
        for source_only in (True, False):
            self.assertIn("Windows input method", {s.label for s in gate.build_sections(source_only)})

    def test_empty_and_documentation_changes(self):
        for paths in ([], ["README.md", "docs/notes.md", ".claude/settings.json",
                           "docs/previews/dictionary-redesign/preview.js"]):
            self.assertEqual(gate.profile_for_paths(paths), "none")

    def test_ci_reads_every_path_including_both_sides_of_moves(self):
        names = b"content/songs/a.json\0data/old.tsv\0"
        with patch.object(gate.subprocess, "run") as run:
            run.return_value.returncode = 0
            run.return_value.stdout = names
            paths = gate.changed_paths("base")
        self.assertEqual(paths, ["content/songs/a.json", "data/old.tsv"])
        self.assertEqual(gate.profile_for_paths(paths), "dictionary")
        self.assertIn("--no-renames", run.call_args.args[0])

    def test_website_sections(self):
        for source_only in (True, False):
            selected = {s.label for s in gate.build_sections(source_only, website=True)}
            self.assertIn("Stored readings keep Taipei sandhi digits", selected)
            self.assertIn("Website font coverage", selected)
            self.assertIn("Lomari follows the Hokkien text", selected)
            self.assertIn("Lyric timings match song lyrics", selected)
            self.assertIn("Lyric timings match song lyrics",
                          {s.label for s in gate.build_sections(source_only)})
            self.assertIn("JavaScript syntax: apps/content-site/site.js", selected)
            self.assertEqual("Validate published site" in selected, not source_only)
            self.assertNotIn("Build runtime dictionary data", selected)
            self.assertNotIn("Dictionary behavior and identity baseline", selected)


if __name__ == "__main__":
    unittest.main()
