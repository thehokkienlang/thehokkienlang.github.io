"""Old dictionary entry addresses redirect to the entries that replaced them (tools/dictionary_pages.py)."""

import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from dictionary_pages import entry_redirect_routes, redirect_page
from dictionary_schema import DEFUNCT_COLUMNS

# Listed entries: 公 (U+516C) twice and 家己 (U+5BB6_U+5DF1).
ROUTES = {
    "U+516C_00": "/dictionary/%E5%85%AC/",
    "U+516C_01": "/dictionary/%E5%85%AC/01/",
    "U+5BB6_U+5DF1_00": "/dictionary/%E5%AE%B6%E5%B7%B1/",
}


def write(folder: Path, defunct=(), registry=(), headwords=()):
    def table(name, header, rows):
        lines = ["\t".join(header), *("\t".join(row) for row in rows)]
        (folder / name).write_text("\r\n".join(lines) + "\r\n", encoding="utf-8", newline="")

    blank = [""] * (len(DEFUNCT_COLUMNS) - 2)
    table("dictionary_defunct.tsv", DEFUNCT_COLUMNS, [[*blank, old, new] for old, new in defunct])
    table("dictionary_entry_id_registry.tsv", ("entry_id", "canonical_headword", "redirect_entry_id"),
          [[old, "", new] for old, new in registry])
    table("dictionary_redirects.tsv", ("kind", "source", "source_reading", "target_entry_id", "reason", "sources", "date"),
          [["headword", source, "", target, "", "", ""] for source, target in headwords])


class EntryRedirectTests(unittest.TestCase):
    def redirects(self, **tables):
        with tempfile.TemporaryDirectory() as folder:
            write(Path(folder), **tables)
            return entry_redirect_routes(ROUTES, Path(folder))

    def test_a_retired_id_follows_a_chain_to_a_listed_entry(self):
        # 갈 (U+AC08_00) -> 가 (U+AC00_00, also retired) -> 公.
        self.assertEqual(self.redirects(defunct=[("U+AC08_00", "U+AC00_00"), ("U+AC00_00", "U+516C_01")]), {
            "/dictionary/%EA%B0%80/": "/dictionary/%E5%85%AC/01/",
            "/dictionary/%EA%B0%88/": "/dictionary/%E5%85%AC/01/",
        })

    def test_a_retired_id_without_a_replacement_keeps_no_page(self):
        self.assertEqual(self.redirects(defunct=[("U+AC08_00", "")]), {})

    def test_the_registry_column_redirects_too_but_may_not_disagree(self):
        self.assertEqual(self.redirects(registry=[("U+AC08_00", "U+516C_00")]),
                         {"/dictionary/%EA%B0%88/": "/dictionary/%E5%85%AC/"})
        with self.assertRaisesRegex(ValueError, "two replacements"):
            self.redirects(defunct=[("U+AC08_00", "U+516C_00")], registry=[("U+AC08_00", "U+516C_01")])

    def test_broken_chains_and_loops_fail_the_build(self):
        with self.assertRaisesRegex(ValueError, "does not reach a listed entry"):
            self.redirects(defunct=[("U+AC08_00", "U+AC00_00")])
        with self.assertRaisesRegex(ValueError, "loop"):
            self.redirects(defunct=[("U+AC08_00", "U+AC00_00"), ("U+AC00_00", "U+AC08_00")])
        with self.assertRaisesRegex(ValueError, "listed entry but also has a replacement"):
            self.redirects(registry=[("U+516C_00", "U+516C_01")])

    def test_headword_rows_yield_to_live_pages_and_exact_ids(self):
        redirects = self.redirects(
            defunct=[("U+AC08_00", "U+516C_01")],
            headwords=[("갈", "U+516C_00"), ("公", "U+5BB6_U+5DF1_00"), ("好康", "U+5BB6_U+5DF1_00")],
        )
        self.assertEqual(redirects, {
            "/dictionary/%E5%A5%BD%E5%BA%B7/": "/dictionary/%E5%AE%B6%E5%B7%B1/",  # 好康: headword row
            "/dictionary/%EA%B0%88/": "/dictionary/%E5%85%AC/01/",  # 갈: the retired ID wins
        })  # 公 is a live page, so its headword row makes no redirect

    def test_redirect_page_keeps_language_and_fragment(self):
        page = redirect_page("/dictionary/%E5%85%AC/01/")
        self.assertIn('content="0; url=/dictionary/%E5%85%AC/01/"', page)
        self.assertIn('location.replace("/dictionary/%E5%85%AC/01/" + location.search + location.hash)', page)
        self.assertIn('name="robots" content="noindex"', page)

    def test_current_data_redirects_reach_listed_entries(self):
        import json
        from dictionary_pages import entry_page_routes
        data = json.loads((ROOT / "public/data/hokkien-hanri-dict.json").read_text(encoding="utf-8"))
        routes = entry_page_routes(data["entries"])
        redirects = entry_redirect_routes(routes, ROOT / "data")
        self.assertTrue(redirects)
        self.assertLessEqual(set(redirects.values()), set(routes.values()))
        self.assertEqual(redirects["/dictionary/%E5%A5%BD%E5%BA%B7/"], "/dictionary/%E5%A5%BD%E7%A9%BA/")  # 好康 -> 好空


if __name__ == "__main__":
    unittest.main()
