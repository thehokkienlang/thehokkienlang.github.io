"""Visual edits preserve unrelated source markup and never reconstruct old citation tones."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import shutil
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from story_visual_editor import copy_html_paragraph, edit_html_paragraph, html_editor_model, utf16_length
from website_editor_service import WebsiteEditorService


class VisualStoryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.converter=WebsiteEditorService(ROOT)._tone_marker()

    def source(self):
        return ('<p class="indent-2em">\n<span class="story-initial"><ruby>릐<rt>ˎ</rt></ruby></span> '
                '<a class="gloss-link gloss-link-nowrap" href="https://example.test/egg" title="old gloss">'
                '<ruby title="keep this">卵<rt>능ˉ</rt></ruby></a><span style="display:inline-block">, '
                '<ruby>𡚸<rt>뽀</rt></ruby>.</span> <a href="#_ftn1" id="_ftnref1">¹</a>\n</p>')

    def test_every_egg_paragraph_opens_and_closes_without_changing_a_byte(self):
        source=json.loads((ROOT/'content/stories/the-egg.story.json').read_text(encoding='utf-8'))
        for block in source['blocks']:
            if block['kind']!='html':continue
            with self.subTest(block=block['id']):
                model=html_editor_model(block['html'])
                self.assertNotIn('<ruby',model['text'])
                self.assertEqual(edit_html_paragraph(block['html'],model,self.converter),block['html'])

    def test_copied_paragraph_keeps_links_and_hints_but_not_what_may_occur_once(self):
        source=self.source()
        copy=copy_html_paragraph(source)
        self.assertEqual(copy,source.replace('<span class="story-initial"><ruby>릐<rt>ˎ</rt></ruby></span>','<ruby>릐<rt>ˎ</rt></ruby>')
                         .replace('<a href="#_ftn1" id="_ftnref1">¹</a>',''))
        self.assertEqual(copy_html_paragraph(copy),copy)

    def test_punctuation_change_preserves_links_ruby_hints_and_wrapping_spans(self):
        source=self.source();draft=html_editor_model(source)
        draft['text']=draft['text'].replace('𡚸.','𡚸!')
        self.assertEqual(edit_html_paragraph(source,draft,self.converter),source.replace('𡚸<rt>뽀</rt></ruby>.','𡚸<rt>뽀</rt></ruby>!'))

    def test_reading_change_patches_only_the_selected_rt(self):
        source=self.source();draft=html_editor_model(source)
        draft['annotations'][1]['reading']='능2'
        self.assertEqual(edit_html_paragraph(source,draft,self.converter),source.replace('<rt>능ˉ</rt>','<rt>능ˋ</rt>'))

    def test_hangul_tone_edit_keeps_the_initial_markup(self):
        source=self.source();draft=html_editor_model(source)
        draft['annotations'][0]['reading']='릐5'
        self.assertEqual(edit_html_paragraph(source,draft,self.converter),source.replace('<rt>ˎ</rt>','<rt>ˍ</rt>'))

    def test_reselecting_a_word_in_the_ime_keeps_its_existing_ruby_and_link(self):
        source=self.source();draft=html_editor_model(source)
        del draft['annotations'][1]['id'];draft['annotations'][1]['reading']='능2'
        self.assertEqual(edit_html_paragraph(source,draft,self.converter),source.replace('<rt>능ˉ</rt>','<rt>능ˋ</rt>'))

    def test_ime_digit_normalization_does_not_rewrite_existing_readings(self):
        source=self.source();draft=html_editor_model(source)
        for span in draft['annotations']:
            span['reading']=span['reading'].translate(str.maketrans({'ˎ':'2','ˉ':'5'}))
        self.assertEqual(edit_html_paragraph(source,draft,self.converter),source)

    def test_paste_recovers_unchanged_words_even_without_ime_memory(self):
        source=self.source();draft=html_editor_model(source)
        draft['annotations']=[];draft['text']=draft['text'].replace(',',';')
        self.assertEqual(edit_html_paragraph(source,draft,self.converter),source.replace('</a><span style="display:inline-block">,','</a><span style="display:inline-block">;'))

    def test_new_tli_uses_explicit_ime_reading_while_existing_words_stay_exact(self):
        source=self.source();draft=html_editor_model(source)
        start=utf16_length(draft['text']);draft['text']+=' 卵'
        draft['annotations'].append({'start':start+1,'end':start+2,'base':'卵','kind':'hanri','reading':'능5'})
        result=edit_html_paragraph(source,draft,self.converter)
        self.assertRegex(result,r'<ruby[^>]*>卵<rt[^>]*>능ˉ</rt></ruby>')
        self.assertIn('<ruby title="keep this">卵<rt>능ˉ</rt></ruby>',result)
        self.assertIn('id="_ftnref1">¹</a>',result)
        self.assertEqual(result.count('gloss-link-nowrap'),1)

    def test_word_gloss_and_reading_hint_edit_does_not_rewrite_the_paragraph(self):
        source=self.source();draft=html_editor_model(source)
        selected=draft['annotations'][1]
        draft['links'][selected['linkId']]={'href':'https://example.test/new','title':'new gloss'}
        draft['hints']={selected['id']:'new reading hint'}
        self.assertEqual(edit_html_paragraph(source,draft,self.converter),source.replace('https://example.test/egg','https://example.test/new').replace('old gloss','new gloss').replace('keep this','new reading hint'))

    def test_astral_hanri_offsets_and_entity_spelling_are_preserved(self):
        source='<p class="indent-2em"><ruby>𡚸<rt>뽀</rt></ruby> &amp; &#x5361;!</p>'
        draft=html_editor_model(source)
        self.assertEqual(draft['annotations'][0]['end'],2)
        draft['text']=draft['text'].replace('!','?')
        self.assertEqual(edit_html_paragraph(source,draft,self.converter),source.replace('!','?'))

    def test_ime_apostrophe_display_keeps_the_existing_source_spelling(self):
        source='<p class="indent-2em">a\'b &amp; c!</p>'
        draft=html_editor_model(source);self.assertIn('a’b',draft['text'])
        draft['text']=draft['text'].replace('!','?')
        self.assertEqual(edit_html_paragraph(source,draft,self.converter),source.replace('!','?'))

    def test_malformed_readings_and_unsafe_link_addresses_fail(self):
        draft=html_editor_model(self.source());draft['annotations'][0]['start']=999
        with self.assertRaises(ValueError):edit_html_paragraph(self.source(),draft,self.converter)
        draft=html_editor_model(self.source());key=next(iter(draft['links']));draft['links'][key]['href']='javascript:alert(1)'
        with self.assertRaisesRegex(ValueError,'web address'):edit_html_paragraph(self.source(),draft,self.converter)

    def test_service_applies_pending_visual_edits_and_keeps_html_blocks(self):
        service=WebsiteEditorService(ROOT);opened=service.story_editor_story('the-egg');draft=deepcopy(opened['draft'])
        block=next(b for b in draft['source']['blocks'] if b['kind']=='html')
        original=block['html'];block['visualEdit']=html_editor_model(original)
        block['visualEdit']['text']=block['visualEdit']['text'].replace('.', '!')
        preview=service.render_story_block(block,editor=True)
        self.assertNotIn('<p',preview['editor']['text'])
        rendered=service.render_story_draft(draft)
        clean=next(b for b in rendered['draft']['source']['blocks'] if b['kind']=='html')
        self.assertNotIn('visualEdit',clean)
        self.assertEqual(clean['kind'],'html')
        self.assertIn('gloss-link-nowrap',clean['html'])
        self.assertEqual(block['html'],original)

    def test_visual_save_reopens_as_preserved_html_with_no_editor_only_draft(self):
        with tempfile.TemporaryDirectory() as folder:
            repo=Path(folder)
            files=['content/stories/the-egg.story.json','content/stories/the-egg.story.html',
                   'content/stories/the-egg.json','content/zh-hant/stories/the-egg.json']
            for relative in files:
                target=repo/relative;target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ROOT/relative,target)
            source=json.loads((repo/files[0]).read_text(encoding='utf-8'))
            cover=source['cover']['src'].lstrip('/');(repo/cover).parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ROOT/cover,repo/cover)
            manifest=json.loads((ROOT/'migration/wordpress-map.json').read_text(encoding='utf-8'))
            manifest['records']=[row for row in manifest['records'] if row['file'] in files]
            (repo/'migration').mkdir();(repo/'migration/wordpress-map.json').write_text(json.dumps(manifest),encoding='utf-8')
            service=WebsiteEditorService(repo);service._tone_marker=lambda:self.converter
            opened=service.story_editor_story('the-egg');draft=opened['draft']
            block=next(block for block in draft['source']['blocks'] if block['kind']=='html')
            original=block['html'];block['visualEdit']=html_editor_model(original)
            block['visualEdit']['text']=block['visualEdit']['text'].replace('.', '!')
            saved=service.save_story('the-egg',opened['fingerprints'],draft)
            rewritten=next(block for block in saved['draft']['source']['blocks'] if block['kind']=='html')
            self.assertNotIn('visualEdit',rewritten)
            self.assertEqual(rewritten['html'],original.replace('</a>.','</a>!'))
            from story_source import check_story_sources
            self.assertEqual(check_story_sources(repo),[])


if __name__=='__main__':unittest.main()
