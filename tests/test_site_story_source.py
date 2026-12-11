"""Shared story markup is lossless, validated and independent of language notes."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest
import tempfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from story_source import (check_story_sources, import_story_html, refresh_story_html, render_story_block,
                          render_story_source, stale_typed_paragraphs)


class StorySourceTests(unittest.TestCase):
    def test_egg_round_trip_is_byte_for_byte(self):
        source = json.loads((ROOT / 'content/stories/the-egg.story.json').read_text(encoding='utf-8'))
        raw = (ROOT / 'content/stories/the-egg.story.html').read_bytes()
        self.assertEqual(render_story_source(source).encode('utf-8'), raw)
        self.assertEqual(len([b for b in source['blocks'] if b['kind']=='html']), 68)
        self.assertEqual(len([b for b in source['blocks'] if b['kind']=='break']), 5)
        self.assertEqual(check_story_sources(ROOT), [])

    def test_import_preserves_whitespace_attributes_and_line_endings(self):
        raw = '\r\n<p class="indent-2em"><ruby title="keep">卵<rt>능ˉ</rt></ruby></p>\r\n\r\n<hr class="wp-block-separator has-alpha-channel-opacity">\r\n'
        source = {'version':1, **import_story_html(raw)}
        self.assertEqual(render_story_source(source), raw)

    def test_tli_uses_the_shared_converter_initial_class_and_footnote(self):
        rendered = render_story_block({'kind':'tli', 'text':'릐호[^1]', 'initial':True})
        self.assertIn('class="story-initial"', rendered)
        self.assertIn('<a href="#_ftn1" id="_ftnref1">¹</a>', rendered)
        self.assertNotIn('TLIStoryFootnote', rendered)
        self.assertNotIn('lyric-lomari', rendered)
        self.assertNotIn('gloss-link', rendered)

    def test_letter_layouts_keep_the_story_paragraph_class(self):
        plain = render_story_block({'kind':'tli', 'text':'릐호'})
        self.assertEqual(render_story_block({'kind':'tli', 'text':'릐호', 'layout':'paragraph'}), plain)
        self.assertTrue(plain.startswith('<p class="indent-2em">'))
        for layout, name in [('greeting', 'letter-greeting'), ('sign-off', 'letter-sign-off')]:
            rendered = render_story_block({'kind':'tli', 'text':'릐호', 'layout':layout})
            self.assertTrue(rendered.startswith(f'<p class="indent-2em {name}">'), layout)
            self.assertEqual(rendered.split('>', 1)[1], plain.split('>', 1)[1])
        with self.assertRaisesRegex(ValueError, 'layout'):
            render_story_block({'kind':'tli', 'text':'릐호', 'layout':'centre'})

    def test_invalid_taipei_digits_and_duplicate_initials_fail(self):
        with self.assertRaisesRegex(ValueError, 'Taipei'):
            render_story_block({'kind':'tli','text':'정4래5'})
        source={'version':1,'blocks':[{'kind':'tli','text':'릐호','initial':True},{'kind':'tli','text':'릐호','initial':True}]}
        with self.assertRaisesRegex(ValueError,'first paragraph'):
            render_story_source(source)

    def test_html_is_never_normalized_or_mutated(self):
        source={'version':1,'blocks':[{'kind':'html','html':'<p class="indent-2em"><span style="display:inline-block"><a title="a &amp; b" href="https://example.test/">卵</a></span></p>'}]}
        original=copy.deepcopy(source)
        self.assertEqual(render_story_source(source), source['blocks'][0]['html']+'\n')
        self.assertEqual(source, original)

    def test_hand_editing_rendered_html_reports_a_source_mismatch(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            path=root/'content/stories/example.story.html'
            path.parent.mkdir(parents=True)
            source={'version':1,'blocks':[{'kind':'html','html':'<p class="indent-2em">Before</p>'}]}
            path.with_suffix('.json').write_text(json.dumps(source),encoding='utf-8')
            path.write_text('<p class="indent-2em">Hand edit</p>',encoding='utf-8')
            self.assertIn('edit the .story.json source or re-import',check_story_sources(root)[0])
            with self.assertRaisesRegex(ValueError, 're-import'):
                refresh_story_html(root)
            self.assertEqual(path.read_text(encoding='utf-8'), '<p class="indent-2em">Hand edit</p>')

    def test_typed_paragraphs_refresh_after_a_dictionary_change(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            path = root/'content/stories/example.story.html'
            path.parent.mkdir(parents=True)
            source = {'version':1, 'blocks':[
                {'id':'kept', 'kind':'html', 'html':'<p class="indent-2em">Kept</p>'},
                {'id':'typed', 'kind':'tli', 'text':'릐호'}]}
            source_path = path.with_suffix('.json')
            current = render_story_source(source)
            # As stored before the dictionary gave the typed paragraph its present readings.
            stale = current.replace(render_story_block(source['blocks'][1]), '<p class="indent-2em">\n릐호\n</p>')
            source['renderedHtmlSha256'] = hashlib.sha256(stale.encode('utf-8')).hexdigest()
            source_path.write_text(json.dumps(source), encoding='utf-8')
            path.write_text(stale, encoding='utf-8', newline='')
            self.assertEqual(stale_typed_paragraphs(source, stale), [1])
            self.assertIn('story_source.py --refresh', check_story_sources(root)[0])
            self.assertEqual(refresh_story_html(root), {'example': 1})
            self.assertEqual(path.read_text(encoding='utf-8'), current)
            self.assertEqual(json.loads(source_path.read_bytes())['renderedHtmlSha256'],
                             hashlib.sha256(path.read_bytes()).hexdigest())
            self.assertEqual(check_story_sources(root), [])
            self.assertEqual(refresh_story_html(root), {})
            # A preserved HTML paragraph is never rewritten by a refresh.
            path.write_text(stale.replace('Kept', 'Hand edit'), encoding='utf-8', newline='')
            with self.assertRaises(ValueError):
                stale_typed_paragraphs(source, path.read_text(encoding='utf-8'))

    def test_refresh_leaves_a_hand_edit_in_a_typed_paragraph(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            path = root / 'content/stories/example.story.html'
            path.parent.mkdir(parents=True)
            source = {'version': 1, 'blocks': [{'kind': 'tli', 'text': '릐호'}]}
            generated = render_story_source(source)
            hand_edit = generated.replace('</p>', 'Manual correction</p>')
            path.write_bytes(hand_edit.encode('utf-8'))
            for fingerprint in ({}, {'renderedHtmlSha256': hashlib.sha256(generated.encode('utf-8')).hexdigest()}):
                with self.subTest(fingerprint=fingerprint):
                    path.with_suffix('.json').write_text(json.dumps({**source, **fingerprint}), encoding='utf-8')
                    with self.assertRaisesRegex(ValueError, 're-import'):
                        refresh_story_html(root)
                    self.assertEqual(path.read_bytes(), hand_edit.encode('utf-8'))


if __name__ == '__main__':
    unittest.main()
