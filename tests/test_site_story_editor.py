"""Story save transactions, stale protection and a second manifest-driven story."""
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from website_editor_service import WebsiteEditorError, WebsiteEditorService
from story_source import check_story_sources
from site_languages import configure_story_languages, language_url


class StoryEditorTests(unittest.TestCase):
    def setUp(self):
        self.temporary=tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.repo=Path(self.temporary.name)
        (self.repo/'migration').mkdir()
        (self.repo/'migration/wordpress-map.json').write_text(json.dumps({'languages':['en','zh-Hant','zh-Hans'],'records':[]}),encoding='utf-8')
        self.service=WebsiteEditorService(self.repo)
        actual=WebsiteEditorService(ROOT)
        self.service._tone_marker=actual._tone_marker

    def draft(self):
        return {'slug':'second-story','source':{'version':1,'title':'릐호','subtitles':{'en':'Another story','zh-Hant':'另一個故事'},
                'description':{'en':'A second test story.'},'order':1,'recording':'','blocks':[{'id':'first','kind':'tli','text':'릐호','initial':True}]},
                'languages':{'en':{'title':'Second story','originalTitle':'Second','creditsHtml':'Written by: Test','footnotes':[]},
                             'zh-Hant':{'title':'另一個故事','originalTitle':'另一個故事','creditsHtml':'原著：測試','footnotes':[]}}}

    def save_new(self,draft=None):
        return self.service.save_story('',self.service.story_editor_snapshot()['fingerprints'],draft or self.draft())

    def test_new_story_writes_sources_language_records_and_unique_manifest_identities(self):
        saved=self.save_new()
        self.assertEqual(saved['slug'],'second-story')
        manifest=json.loads((self.repo/'migration/wordpress-map.json').read_text(encoding='utf-8'))
        self.assertEqual(len(manifest['records']),2)
        self.assertEqual(len({row['sourceId'] for row in manifest['records']}),2)
        self.assertTrue(all(row['sourceUrl'].startswith('https://thehokkienlang.github.io/') for row in manifest['records']))
        self.assertEqual(check_story_sources(self.repo),[])
        self.assertFalse((self.repo/'content/zh-hans/stories/second-story.json').exists())
        for row in manifest['records']:
            record=json.loads((self.repo/row['file']).read_text(encoding='utf-8'))
            self.assertEqual(record['body'].count('<!-- story:second-story -->'),1)
            self.assertEqual(record['orthography'],{'target':'3.2','review':'structured-story-editor'})
            self.assertEqual(record['sourceSha256'],hashlib.sha256(record['body'].encode('utf-8')).hexdigest())

    def test_stale_source_html_language_and_manifest_all_stop_save(self):
        saved=self.save_new()
        for relative in saved['fingerprints']:
            path=self.repo/relative
            if not path.exists():
                continue
            raw=path.read_bytes()
            path.write_bytes(raw+b' ')
            with self.assertRaises(WebsiteEditorError) as caught:
                self.service.save_story(saved['slug'],saved['fingerprints'],saved['draft'])
            self.assertEqual(caught.exception.code,'stale')
            path.write_bytes(raw)

    def test_footnotes_must_match_every_language_and_have_backlinks(self):
        draft=self.draft();draft['source']['blocks'][0]['text']+='[^1]'
        with self.assertRaisesRegex(WebsiteEditorError,'footnote references'):
            self.save_new(draft)
        for fields in draft['languages'].values():
            fields['footnotes']=[{'number':1,'termHtml':'Term','noteHtml':'Note'}]
        saved=self.save_new(draft)
        self.assertEqual(check_story_sources(self.repo),[])
        rendered=self.service.render_story_draft(saved['draft'])
        self.assertIn('zh-Hans',rendered['previews'])
        for record in rendered['records'].values():
            self.assertIn('id="_ftn1"',record['body'])
        draft=saved['draft'];draft['languages']['en']['footnotes'].append({'number':2,'termHtml':'Extra','noteHtml':'Orphan'})
        with self.assertRaisesRegex(WebsiteEditorError,'footnote references'):
            self.service.save_story(saved['slug'],saved['fingerprints'],draft)

    def test_external_file_created_after_open_is_stale(self):
        draft=self.draft();draft['languages'].pop('zh-Hant')
        saved=self.save_new(draft)
        path=self.repo/'content/zh-hant/stories/second-story.json';path.parent.mkdir(parents=True)
        path.write_text('{}',encoding='utf-8')
        with self.assertRaises(WebsiteEditorError) as caught:
            self.service.save_story(saved['slug'],saved['fingerprints'],saved['draft'])
        self.assertEqual(caught.exception.code,'stale')

    def test_failure_mid_transaction_rolls_back_every_replacement(self):
        saved=self.save_new();draft=deepcopy(saved['draft']);draft['source']['blocks'][0]['text']='릐호!'
        paths=[self.repo/p for p in saved['fingerprints'] if (self.repo/p).exists()]
        before={p:p.read_bytes() for p in paths}
        import os
        replace=os.replace;calls=0
        def fail_second(source,target):
            nonlocal calls
            calls+=1
            if calls==2:raise OSError('simulated write failure')
            return replace(source,target)
        with patch('story_editor_service.os.replace',side_effect=fail_second):
            with self.assertRaisesRegex(OSError,'simulated'):
                self.service.save_story(saved['slug'],saved['fingerprints'],draft)
        self.assertEqual({p:p.read_bytes() for p in paths},before)
        self.assertFalse(list(self.repo.rglob('.*.json.*')))

    def test_slug_collision_path_escape_and_renaming_are_rejected(self):
        saved=self.save_new()
        with self.assertRaises(WebsiteEditorError):self.save_new()
        for slug in ('../escape','Upper','a/b','a--b',''):
            draft=self.draft();draft['slug']=slug
            with self.assertRaises(WebsiteEditorError):self.save_new(draft)
        draft=saved['draft'];draft['slug']='renamed'
        with self.assertRaisesRegex(WebsiteEditorError,'cannot change'):
            self.service.save_story(saved['slug'],saved['fingerprints'],draft)

    def test_preserved_html_and_language_notes_survive_a_save(self):
        # The real Egg source opens read-only here; saves are confined to the fixture.
        opened=WebsiteEditorService(ROOT).story_editor_story('the-egg')
        html_blocks=[block for block in opened['draft']['source']['blocks'] if block['kind']=='html']
        self.assertEqual(set(opened['editorModels']),{block['id'] for block in html_blocks})
        self.assertTrue(all(model['text'] is not None for model in opened['editorModels'].values()))
        for relative in opened['fingerprints']:
            source=ROOT/relative
            if source.exists() and relative!='migration/wordpress-map.json':
                target=self.repo/relative;target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(source,target)
        real_manifest=json.loads((ROOT/'migration/wordpress-map.json').read_text(encoding='utf-8'))
        manifest={'records':[row for row in real_manifest['records'] if row['file'] in ('content/stories/the-egg.json','content/zh-hant/stories/the-egg.json')]}
        (self.repo/'migration/wordpress-map.json').write_text(json.dumps(manifest),encoding='utf-8')
        # Cover validation requires the existing image, without copying unrelated assets.
        cover=opened['draft']['source']['cover']['src'].lstrip('/')
        (self.repo/cover).parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ROOT/cover,self.repo/cover)
        loaded=self.service.story_editor_story('the-egg')
        original=(self.repo/'content/stories/the-egg.story.html').read_bytes()
        notes={lang:loaded['draft']['languages'][lang]['footnotes'] for lang in ('en','zh-Hant')}
        saved=self.service.save_story('the-egg',loaded['fingerprints'],loaded['draft'])
        self.assertEqual((self.repo/'content/stories/the-egg.story.html').read_bytes(),original)
        for lang,rows in notes.items():self.assertEqual(saved['draft']['languages'][lang]['footnotes'],rows)
        block=next(b for b in saved['draft']['source']['blocks'] if b['kind']=='html')
        block.update(kind='tli',text='릐호')
        with self.assertRaisesRegex(WebsiteEditorError,'remain HTML'):
            self.service.save_story('the-egg',saved['fingerprints'],saved['draft'])

    def test_build_includes_a_second_story_without_recording_or_home_card(self):
        # Build from real source assets while all fixture story writes stay in the temporary checkout.
        from build_content import build_content
        for folder in ('content','migration'):
            shutil.copytree(ROOT/folder,self.repo/folder,dirs_exist_ok=True)
        runtime=self.repo/'public/data/hokkien-hanri-dict.json'
        runtime.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(ROOT/'public/data/hokkien-hanri-dict.json',runtime)
        class SourceOverlay:
            # Keep fixture content/manifests isolated, and read large unchanged assets in place.
            def __fspath__(overlay):
                return str(self.repo)
            def __truediv__(overlay, relative):
                path=Path(relative)
                return (self.repo if path.parts[0] in ('content','migration') else ROOT)/path
        saved=self.save_new()
        try:
            output=self.repo/'_site'
            build_content(SourceOverlay(),output)
            for prefix in ('','zh-hant/','zh-hans/'):
                page=(output/prefix/'stories/second-story/index.html').read_text(encoding='utf-8')
                self.assertNotIn('w.soundcloud.com',page)
                stories=(output/prefix/'stories/index.html').read_text(encoding='utf-8')
                self.assertIn('second-story/',stories);self.assertIn('the-egg/',stories)
                self.assertIn('Second story' if not prefix else '另一个故事' if prefix=='zh-hans/' else '另一個故事',stories)
                home=(output/prefix/'index.html').read_text(encoding='utf-8')
                self.assertNotIn('href="/'+prefix+'stories/second-story/"',home)
            self.assertIn('繁體中文', (output/'zh-hant/stories/second-story/index.html').read_text(encoding='utf-8'))
        finally:
            manifest=json.loads((ROOT/'migration/wordpress-map.json').read_text(encoding='utf-8'))
            records=[json.loads((ROOT/row['file']).read_text(encoding='utf-8')) for row in manifest['records']]
            from story_presentations import simplified_story
            records.extend(simplified_story(r) for r in list(records) if r.get('type')=='stories' and r.get('language')=='zh-Hant')
            configure_story_languages(records)

    def test_single_language_story_has_only_its_real_language_links(self):
        draft=self.draft();draft['languages'].pop('zh-Hant')
        saved=self.save_new(draft)
        record=json.loads((self.repo/'content/stories/second-story.json').read_text(encoding='utf-8'))
        configure_story_languages([record])
        try:
            self.assertEqual(language_url(record['route'],'en'),record['route'])
            self.assertIsNone(language_url(record['route'],'zh-Hant'))
            self.assertNotIn('zh-Hans',self.service.render_story_draft(saved['draft'])['previews'])
        finally:
            import site_languages
            site_languages.STORY_LANGUAGES=None

    def test_publish_uses_saved_paths_and_preserves_the_title(self):
        sys.path.insert(0,str(ROOT/'desktop'))
        from website_editor import WebsiteEditorController
        from types import SimpleNamespace
        from unittest.mock import Mock
        draft = self.draft()
        draft['source']['recording'] = 'https://www.youtube.com/watch?v=HNYkSBkQ33Y'
        saved = self.save_new(draft)
        controller=WebsiteEditorController(SimpleNamespace(repo_root=self.repo))
        timing = 'data/lyric-timings/second-story.json'
        controller.validate=Mock(return_value={'fingerprint':'validated'})
        controller.service.changes = Mock(return_value={'files': [
            {'path': timing}, {'path': 'data/lyric-timings/another-story.json'}, {'path': 'notes.txt'}]})
        controller.service.commit=Mock(return_value={'commit':'123456789'})
        controller.service.push=Mock(return_value={'commit':'123456789'})
        title='卵 능ˉ'
        result=controller._publish_content('story',saved['publishPaths'],title,lambda *args:None)
        controller.service.commit.assert_called_once_with('Publish story: ' + title, [timing], 'validated')
        self.assertEqual(result['paths'], [timing])

    def test_youtube_recording_keeps_its_start_time(self):
        draft = self.draft()
        draft['source']['recording'] = 'https://youtu.be/HNYkSBkQ33Y?t=6m3s'
        self.save_new(draft)
        source = json.loads((self.repo/'content/stories/second-story.story.json').read_text(encoding='utf-8'))
        self.assertEqual(source['recording'], 'https://www.youtube.com/watch?v=HNYkSBkQ33Y&t=363')
        bodies = [json.loads(path.read_text(encoding='utf-8'))['body'] for path in (self.repo/'content').rglob('second-story.json')]
        self.assertTrue(bodies)
        for body in bodies:
            self.assertIn('youtube.com/embed/HNYkSBkQ33Y?', body)
            self.assertIn('&amp;start=363"', body)
        for value, seconds in (('https://www.youtube.com/watch?v=HNYkSBkQ33Y', 0), ('https://www.youtube.com/watch?v=HNYkSBkQ33Y&t=363', 363),
                               ('https://www.youtube.com/watch?v=HNYkSBkQ33Y&start=90', 90), ('https://youtu.be/HNYkSBkQ33Y?t=1h2m3s', 3723),
                               ('https://youtu.be/HNYkSBkQ33Y?t=soon', 0)):
            self.assertEqual(self.service._youtube_start(value), seconds, value)

    def test_story_api_routes_and_static_editor_are_available_locally(self):
        sys.path.insert(0,str(ROOT/'desktop'))
        from website_editor import WebsiteEditorController
        from tangliengim_web_shell import _safe_repo_file
        from types import SimpleNamespace
        controller=WebsiteEditorController(SimpleNamespace(repo_root=self.repo))
        controller.service._tone_marker=self.service._tone_marker
        self.assertTrue(controller.dispatch('story-editor-snapshot',{})['ok'])
        self.assertIn('titleHtml',controller.dispatch('render-story',{'title':'릐호'}))
        saved=controller.dispatch('save-story',{'fingerprints':self.service.story_editor_snapshot()['fingerprints'],'draft':self.draft()})
        opened=controller.dispatch('story-editor-story',{'slug':saved['slug']})
        self.assertEqual(opened['slug'],saved['slug'])
        self.assertEqual(opened['editorModels'],{})
        listed=controller.dispatch('story-editor-snapshot',{})['stories'][0]
        self.assertEqual(listed['routes']['en'],'/stories/'+saved['slug']+'/')
        self.assertTrue(listed['hasSource'] and listed['titleText'] in listed['searchText'])
        copied=controller.dispatch('copy-story-paragraphs',{'blocks':[{'kind':'html',
            'html':'<p>a<a href="#_ftn1" id="_ftnref1">¹</a></p>','visualEdit':{'text':'b[^1]'}}]})['paragraphs']
        self.assertEqual((copied[0]['html'],copied[0]['editorModel']['text']),('<p>b</p>','b'))
        with self.assertRaises(WebsiteEditorError):controller.dispatch('copy-story-paragraphs',{'blocks':[{'kind':'tli','text':'릐'}]})
        for name in ('story-editor.html','story-editor.js','story-editor.css'):
            self.assertEqual(_safe_repo_file(ROOT,'/website-editor/'+name),ROOT/'desktop/website_editor_ui'/name)
        self.assertFalse(any(row['file'].endswith('.story.json') for row in self.service.pages()))


if __name__=='__main__':unittest.main()
