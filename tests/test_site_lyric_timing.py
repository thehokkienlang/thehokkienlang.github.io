"""Cue boundaries, lyric identity, safe local saves and build-only annotations."""
import copy
import io
import json
import math
import re
import sys
import tempfile
import subprocess
import unittest
from contextlib import redirect_stdout
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from lyric_timing import blank_timing, decorate_lyrics, reconcile_timing, song_lines, timing_path, validate_timing
from check_lyric_timings import main as check_lyric_timings, timing_problems, timing_records
from website_editor_service import WebsiteEditorError, WebsiteEditorService
from node_runtime import node_environment


def song():
    line = '<p><span style="display: block;font-size: 1em"><ruby>字<rt>지ˆ</rt></ruby></span><span style="display: block;font-size: 0.7em">ji</span></p>'
    return {'id':'song-test', 'type':'songs', 'title':'Song', 'route':'/songs/test/',
            'body':'<h2>Title</h2><iframe src="https://www.youtube.com/embed/HNYkSBkQ33Y"></iframe>' + line + '\n' + line + '<p>Not lyrics</p>'}


def decorate_lyrics_with_blank_timing(record):
    with tempfile.TemporaryDirectory() as folder:
        root = Path(folder)
        path = timing_path(root, record); path.parent.mkdir(parents=True)
        path.write_text(json.dumps(blank_timing(record)), encoding='utf-8')
        return decorate_lyrics(root, record, record['body'])


class LyricTimingTests(unittest.TestCase):
    def test_lomari_is_not_labelled_as_main_with_unclosed_nested_span(self):
        record = song()
        record['body'] = record['body'].replace('<ruby>字', '<span><ruby>字').replace('ji</span></p>', 'ji</span></span></p>')
        self.assertEqual([line['label'] for line in song_lines(record)[1]], ['字', '字'])

    def test_local_youtube_companion(self):
        try:
            node, env = node_environment()
        except FileNotFoundError:
            self.skipTest('Node is needed for companion tests.')
        subprocess.run([node, str(ROOT/'tests/check_lyric_companion.cjs')], env=env, check=True, capture_output=True)

    def test_browser_clock_and_highlight_states(self):
        try:
            node, env = node_environment()
        except FileNotFoundError:
            self.skipTest('Node is needed for browser clock tests.')
        subprocess.run([node, str(ROOT/'tests/check_lyric_clock.cjs')], env=env, check=True, capture_output=True)

    def test_extraction_keeps_repetitions_separate_and_ignores_ruby_in_label(self):
        video, lines = song_lines(song())
        self.assertEqual(video, 'HNYkSBkQ33Y')
        self.assertEqual([line['label'] for line in lines], ['字', '字'])
        self.assertEqual([line['id'] for line in lines], ['line-001', 'line-002'])
        for line in lines:
            self.assertEqual(song()['body'][line['startOffset']:line['endOffset']], line['html'])

    def test_validation_and_exact_video_and_line_identity(self):
        record = song()
        data = blank_timing(record)
        self.assertEqual(validate_timing(record, data), data)
        for key, value in [('videoId','xxxxxxxxxxx'), ('songId','other'), ('schemaVersion',2)]:
            bad = {**data, key:value}
            with self.assertRaises(ValueError): validate_timing(record, bad)
        changed = copy.deepcopy(record)
        changed['body'] = changed['body'].replace('지ˆ', '지ˉ')
        with self.assertRaisesRegex(ValueError, 'line changed'): validate_timing(changed, data)

    def test_reconciliation_preserves_existing_times_when_lyrics_change(self):
        record = song()
        data = blank_timing(record)
        data['cues'][0].update(start=1.25, end=2.75)
        data['cues'][1].update(start=3.0, end=4.5)
        changed = copy.deepcopy(record)
        changed['body'] = changed['body'].replace('지ˆ', '지ˉ', 1)

        recovered = reconcile_timing(changed, data)

        self.assertEqual([(cue['start'], cue['end']) for cue in recovered['cues']], [(1.25, 2.75), (3.0, 4.5)])
        self.assertEqual(recovered['cues'][0]['fingerprint'], song_lines(changed)[1][0]['fingerprint'])

    def test_translation_column_is_not_timed(self):
        record = json.loads((ROOT / 'content/songs/song-8597.json').read_text(encoding='utf-8'))
        lines = song_lines(record)[1]
        self.assertEqual(len(lines), 34)
        self.assertEqual([line['id'] for line in lines][-1], 'line-034')
        hokkien_only = record['body'][record['body'].index('data-no-lyric-timing'):]
        self.assertTrue(all(line['html'] not in hokkien_only for line in lines if line['html'] not in record['body'][:record['body'].index('data-no-lyric-timing')]))

    def test_hand_sized_lyric_lines_are_not_dropped(self):
        for name in ('song-727', 'song-727-fong-fei-fei'):
            record = json.loads((ROOT / 'content/songs' / f'{name}.json').read_text(encoding='utf-8'))
            lomari_lines = len(re.findall(r'class="lyric-lomari|font-family:\s*Calibri', record['body'], re.I))
            self.assertGreaterEqual(lomari_lines, 8, name)
            self.assertEqual(len(song_lines(record)[1]), lomari_lines, name)
            from song_editor_import import legacy_lyrics
            self.assertEqual(len([item for item in legacy_lyrics(record['body']) if item['kind'] == 'line']), lomari_lines, name)

    def test_ranges_missing_values_and_review_gate(self):
        record = song()
        for start, end in [(2,1), (-1,2), (True,2), (math.nan,2), (1,math.inf)]:
            data = blank_timing(record); data['cues'][0].update(start=start, end=end)
            with self.subTest(start=start, end=end), self.assertRaises(ValueError): validate_timing(record, data)
        data = blank_timing(record); data['status'] = 'reviewed'
        with self.assertRaisesRegex(ValueError, 'every lyric'): validate_timing(record, data)
        data['cues'][0].update(start=1, end=None)
        with self.assertRaisesRegex(ValueError, 'every lyric'): validate_timing(record, data)
        data['status'] = 'draft'
        data['cues'][1].update(start=None, end=4)
        self.assertEqual(validate_timing(record, data)['cues'], data['cues'])
        data['status'] = 'reviewed'
        data['cues'][0].update(start=10, end=15)
        data['cues'][1].update(start=14, end=20)
        with self.assertRaisesRegex(ValueError, 'overlapping'): validate_timing(record, data)
        data['cues'][1]['start'] = 15
        self.assertEqual(validate_timing(record, data)['status'], 'reviewed')

    def test_annotations_only_change_generated_markup(self):
        record = song(); original = copy.deepcopy(record)
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            self.assertEqual(decorate_lyrics(root, record, record['body']), record['body'])
            path = timing_path(root, record); path.parent.mkdir(parents=True)
            path.write_text(json.dumps(blank_timing(record)), encoding='utf-8')
            rendered = decorate_lyrics(root, record, record['body'])
            self.assertEqual(rendered.count('data-lyric-id='), 2)
            self.assertIn('id="lyric-timing-data"', rendered)
            self.assertIn('<ruby>字<rt>지ˆ</rt></ruby>', rendered)
            self.assertEqual(record, original)

    def test_story_paragraphs_are_timed_and_labelled_for_reading(self):
        paragraph = '<p class="indent-2em"><ruby>字<rt>지ˆ</rt></ruby>一</p>'
        record = {'id': 'story-test', 'type': 'stories', 'title': 'Story', 'route': '/stories/test/',
                  'body': '<figure class="wp-block-embed is-provider-youtube"><iframe src="https://www.youtube.com/embed/HNYkSBkQ33Y"></iframe></figure>'
                          '<p>Note, not timed</p>' + paragraph + '\n' + paragraph.replace('一', '二')}
        lines = song_lines(record)[1]
        self.assertEqual([line['label'] for line in lines], ['字一', '字二'])
        rendered = decorate_lyrics_with_blank_timing(record)
        self.assertEqual(rendered.count('data-lyric-id='), 2)
        self.assertIn('>Follow along<', rendered)
        self.assertNotIn('Follow lyrics', rendered)
        self.assertIn('>Follow lyrics<', decorate_lyrics_with_blank_timing(song()))

    def test_stale_timing_does_not_block_page_publication(self):
        record = song()
        data = blank_timing(record)
        record['body'] = record['body'].replace('지ˆ', '지ˉ')
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            path = timing_path(root, record)
            path.parent.mkdir(parents=True)
            path.write_text(json.dumps(data), encoding='utf-8')
            with self.assertWarnsRegex(UserWarning, 'synchronized lyrics omitted'):
                self.assertEqual(decorate_lyrics(root, record, record['body']), record['body'])
            self.assertEqual(json.loads(path.read_text(encoding='utf-8')), data)
        with self.assertRaisesRegex(ValueError, 'line changed'):
            validate_timing(record, data)

    def test_editor_revision_protects_both_sources_and_never_changes_body(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder); source = root/'content/songs/song-test.json'; source.parent.mkdir(parents=True)
            source.write_text(json.dumps(song(), ensure_ascii=False), encoding='utf-8')
            raw = source.read_bytes(); service = WebsiteEditorService(root)
            opened = service.lyric_timing('content/songs/song-test.json')
            saved = service.save_lyric_timing(opened['file'], opened['sourceRevision'], opened['revision'], opened['timing'])
            self.assertEqual(source.read_bytes(), raw)
            with self.assertRaisesRegex(WebsiteEditorError, 'outside'):
                service.save_lyric_timing(opened['file'], opened['sourceRevision'], opened['revision'], opened['timing'])
            source.write_text(source.read_text(encoding='utf-8')+'\n', encoding='utf-8')
            with self.assertRaisesRegex(WebsiteEditorError, 'outside'):
                service.save_lyric_timing(opened['file'], opened['sourceRevision'], saved['revision'], opened['timing'])
            with self.assertRaises(WebsiteEditorError): service.lyric_timing('../outside.json')
            record = json.loads(source.read_text(encoding='utf-8'))
            record['body'] = record['body'].replace('지ˆ', '지ˉ')
            source.write_text(json.dumps(record), encoding='utf-8')
            reloaded = service.lyric_timing(opened['file'])
            self.assertTrue(reloaded['warning'])
            self.assertEqual(reloaded['timing']['status'], 'draft')
            self.assertEqual(reloaded['timing']['cues'], reconcile_timing(record, opened['timing'])['cues'])
            service.save_lyric_timing(reloaded['file'], reloaded['sourceRevision'], reloaded['revision'], reloaded['timing'])

    def test_timing_three_way_merge_and_explicit_conflict(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder); source = root/'content/songs/song-test.json'; source.parent.mkdir(parents=True)
            source.write_text(json.dumps(song(), ensure_ascii=False), encoding='utf-8')
            service = WebsiteEditorService(root)
            opened = service.lyric_timing('content/songs/song-test.json')
            base = copy.deepcopy(opened['timing'])
            mine = copy.deepcopy(base); mine['cues'][0].update(start=1, end=2)
            theirs = copy.deepcopy(base); theirs['cues'][1].update(start=4, end=5)
            saved = service.save_lyric_timing(opened['file'], opened['sourceRevision'], opened['revision'], theirs)
            labels = [line['label'] for line in opened['lines']]
            merged = service.save_lyric_timing(opened['file'], opened['sourceRevision'], opened['revision'], mine, base, labels)
            self.assertEqual([(c['start'], c['end']) for c in merged['timing']['cues']], [(1, 2), (4, 5)])
            fresh = service.lyric_timing(opened['file']); base = copy.deepcopy(fresh['timing'])
            theirs = copy.deepcopy(base); theirs['cues'][0]['end'] = 2.5
            service.save_lyric_timing(fresh['file'], fresh['sourceRevision'], fresh['revision'], theirs)
            mine = copy.deepcopy(base); mine['cues'][0]['end'] = 3
            conflict = service.save_lyric_timing(fresh['file'], fresh['sourceRevision'], fresh['revision'], mine, base, labels)
            self.assertTrue(conflict['conflict'])
            self.assertEqual(service.lyric_timing(fresh['file'])['timing']['cues'][0]['end'], 2.5)
            result = service.save_lyric_timing(fresh['file'], fresh['sourceRevision'], fresh['revision'], mine, base, labels, conflict['revision'])
            self.assertEqual(result['timing']['cues'][0]['end'], 3)
            source.write_text(source.read_text(encoding='utf-8') + '\n', encoding='utf-8')
            self.assertTrue(service.save_lyric_timing(fresh['file'], result['sourceRevision'], result['revision'], result['timing'], result['timing'], labels)['ok'])

    def test_published_sidecars_match_authored_lyrics(self):
        for identity, count in (('song-11533', 24), ('song-8502', 24), ('song-192', 32), ('song-5643', 56), ('song-231', 40), ('song-9996', 22), ('song-10032', 41), ('song-5524', 43)):
            with self.subTest(song=identity):
                source = json.loads((ROOT/f'content/songs/{identity}.json').read_text(encoding='utf-8'))
                data = json.loads(timing_path(ROOT, source).read_text(encoding='utf-8'))
                validate_timing(source, data)
                self.assertEqual(len(data['cues']), count)
                self.assertTrue(any(cue['start'] is not None for cue in data['cues']))
                if data['status'] == 'reviewed':
                    self.assertTrue(all(cue['start'] is not None and cue['end'] is not None for cue in data['cues']))

    def test_every_sidecar_validates_or_safely_omits_synchronization(self):
        records = timing_records(ROOT)
        for path in sorted((ROOT/'data/lyric-timings').glob('*.json')):
            with self.subTest(song=path.stem):
                _, source = records[path.stem]
                data = json.loads(path.read_text(encoding='utf-8'))
                try:
                    validate_timing(source, data)
                except ValueError:
                    with self.assertWarnsRegex(UserWarning, 'synchronized lyrics omitted'):
                        rendered = decorate_lyrics(ROOT, source, source['body'])
                    self.assertEqual(rendered, source['body'])

    def test_traditional_only_story_timing_survives_ruby_changes(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            page = root / 'content/zh-hant/stories/test-story.json'
            html = root / 'content/stories/test-story.story.html'
            page.parent.mkdir(parents=True)
            html.parent.mkdir(parents=True)
            record = {'id': 'test-story', 'type': 'stories', 'route': '/zh-hant/read/stories/test-story/',
                      'body': '<iframe src="https://www.youtube.com/embed/HNYkSBkQ33Y"></iframe><!-- story:test-story -->'}
            page.write_text(json.dumps(record), encoding='utf-8')
            paragraph = '<p class="indent-2em"><ruby>字<rt>지ˆ</rt></ruby></p>'
            html.write_text(paragraph, encoding='utf-8')
            relative, source = timing_records(root)['test-story']
            self.assertEqual(relative, page.relative_to(root).as_posix())
            data = blank_timing(source)
            data['cues'][0].update(start=1, end=2)
            legacy = copy.deepcopy(data)
            legacy['cues'][0]['fingerprint'] = song_lines(source)[1][0]['legacyFingerprint']
            self.assertEqual(validate_timing(source, legacy), data)
            sidecar = timing_path(root, record)
            sidecar.parent.mkdir(parents=True)
            sidecar.write_text(json.dumps(data), encoding='utf-8')
            html.write_text(paragraph.replace('지ˆ', '지ˉ'), encoding='utf-8')
            self.assertEqual(timing_problems(root), [])
            html.write_text(paragraph.replace('字', '話'), encoding='utf-8')
            self.assertIn('first mismatched line: line-001', timing_problems(root)[0])

    def test_release_check_fails_on_timing_the_build_would_drop(self):
        record = song()
        data = blank_timing(record)
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            page = root/'content/songs/song-test.json'; page.parent.mkdir(parents=True)
            sidecar = timing_path(root, record); sidecar.parent.mkdir(parents=True)
            page.write_text(json.dumps(record), encoding='utf-8')
            sidecar.write_text(json.dumps(data), encoding='utf-8')
            self.assertEqual(timing_problems(root), [])
            with redirect_stdout(io.StringIO()):
                self.assertEqual(check_lyric_timings(root), 0)

            stale = copy.deepcopy(data); stale['cues'][1]['fingerprint'] = '0' * 64
            sidecar.write_text(json.dumps(stale), encoding='utf-8')
            output = io.StringIO()
            with redirect_stdout(output):
                self.assertEqual(check_lyric_timings(root), 1)
            for expected in ('Song (content/songs/song-test.json)', 'first mismatched line: line-002', 'Save timings locally'):
                self.assertIn(expected, output.getvalue())

            for broken, expected in (
                    ({**data, 'cues': data['cues'][:1]}, 'first mismatched line: line-002'),
                    ({**data, 'videoId': 'xxxxxxxxxxx'}, 'does not match this song/video')):
                sidecar.write_text(json.dumps(broken), encoding='utf-8')
                self.assertIn(expected, timing_problems(root)[0])
            sidecar.write_text('{', encoding='utf-8')
            self.assertEqual(len(timing_problems(root)), 1)
            sidecar.rename(sidecar.with_name('song-gone.json'))
            self.assertIn('no song or story page has the ID "song-gone"', timing_problems(root)[0])


if __name__ == '__main__': unittest.main()
