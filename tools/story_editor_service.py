"""Story operations shared by the local website editor's HTTP controller."""
from __future__ import annotations

from copy import deepcopy
from datetime import datetime
import functools
import hashlib
import html
import json
import os
import re
import tempfile

from content_harmonisation import SourceHTML
from lyric_timing import timing_path
from song_title_readings import song_title
from story_presentations import (STORY_MARKER_RE, assemble_story, localized, simplified_story,
                                 story_presentation, story_slug, visible_story_title)
from story_source import (import_story_html, reference_numbers, render_story_block,
                          render_story_source, stale_typed_paragraphs, superscript, validate_slug)

LANGUAGES = ('en', 'zh-Hant')
PREFIX = {'en': '', 'zh-Hant': '/zh-hant'}


def editor_errors(operation):
    @functools.wraps(operation)
    def wrapped(*args, **kwargs):
        from website_editor_service import WebsiteEditorError
        try:
            return operation(*args, **kwargs)
        except WebsiteEditorError:
            raise
        except (ValueError, KeyError, TypeError) as error:
            raise WebsiteEditorError(str(error)) from error
    return wrapped


def walk(node):
    yield node
    for child in node.children:
        yield from walk(child)


def inner_html(body, node):
    start = body.index('>', node.start) + 1
    end = body.rfind('</', start, node.end)
    return body[start:end]


def footnote_rows(body):
    rows = []
    for row in walk(SourceHTML(body).root):
        if row.tag != 'tr':
            continue
        cells = [child for child in row.children if child.tag == 'td']
        if len(cells) != 2:
            continue
        term = inner_html(body, cells[0])
        match = re.search(r'\bid=["\']_ftn([1-9][0-9]*)["\']', term)
        if match:
            rows.append({'number': int(match[1]), 'termHtml': term,
                         'noteHtml': inner_html(body, cells[1])})
    return rows


def update_footnotes(footer, rows):
    existing = footnote_rows(footer)
    if existing == rows:
        return footer
    rendered = []
    for row in rows:
        number = str(row['number'])
        term = row['termHtml']
        if not re.search(r'\bid=["\']_ftn' + number + r'["\']', term):
            term = f'<a href="#_ftnref{number}" id="_ftn{number}">{superscript(number)}</a> ' + term
        rendered.append(f'<tr><td>{term}</td><td>{row["noteHtml"]}</td></tr>')
    table = '<table class="wp-block-table alignleft"><tbody>' + ''.join(rendered) + '</tbody></table>' if rows else ''
    tables = [node for node in walk(SourceHTML(footer).root) if node.tag == 'table'
              and footnote_rows(footer[node.start:node.end])]
    if len(tables) > 1:
        raise ValueError('Use one footnote table per language.')
    if tables:
        node = tables[0]
        return footer[:node.start] + table + footer[node.end:]
    return footer + ('\n\n' + table if table else '')


def language_draft(record):
    marker = list(STORY_MARKER_RE.finditer(record['body']))
    if len(marker) != 1:
        raise ValueError('Each language record must contain exactly one story marker.')
    header, footer = record['body'][:marker[0].start()], record['body'][marker[0].end():]
    credits = re.search(r'<p\b[^>]*class="story-credits"[^>]*>(.*?)</p>', header, re.S)
    return {'enabled': True, 'title': record['title'], 'originalTitle': record.get('originalTitle', ''),
            'creditsHtml': credits[1] if credits else '', 'headerHtml': header, 'footerHtml': footer,
            'footnotes': footnote_rows(footer)}


class StoryEditorMixin:
    def _story_paths(self, slug):
        validate_slug(slug)
        paths = {'source': self.content / 'stories' / f'{slug}.story.json',
                'html': self.content / 'stories' / f'{slug}.story.html',
                'en': self.content / 'stories' / f'{slug}.json',
                'zh-Hant': self.content / 'zh-hant/stories' / f'{slug}.json',
                'manifest': self.repo / 'migration/wordpress-map.json'}
        if any(not path.resolve().is_relative_to(self.repo) for path in paths.values()):
            raise ValueError('Story source paths must remain inside the repository.')
        return paths

    def _story_fingerprints(self, paths):
        return {path.relative_to(self.repo).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest()
                if path.exists() else None for path in paths.values()}

    def _story_editor_models(self, source):
        """Return every preserved paragraph's visual model in one response."""
        from story_visual_editor import html_editor_model
        return {block['id']: html_editor_model(block['html'])
                for block in source.get('blocks', []) if block.get('kind') == 'html'}

    def _story_listing(self, slug):
        path = self._story_paths(slug)['source']
        source = json.loads(path.read_text(encoding='utf-8')) if path.is_file() else {}
        return {'hasSource': bool(source), 'titleText': source.get('titleText', ''),
                'searchText': ' '.join(filter(None, [source.get('titleText'), source.get('title'),
                                                     *source.get('subtitles', {}).values()]))}

    @editor_errors
    def copy_story_paragraphs(self, blocks):
        """Preserved paragraphs ready to paste, with the visual model for each copy."""
        from story_visual_editor import copy_html_paragraph, html_editor_model
        if not isinstance(blocks, list) or any(not isinstance(block, dict) or block.get('kind') != 'html' for block in blocks):
            raise ValueError('Choose preserved HTML paragraphs to copy.')
        copies = [copy_html_paragraph(render_story_block(block, self._tone_marker())) for block in blocks]
        return {'ok': True, 'paragraphs': [{'html': value, 'editorModel': html_editor_model(value)} for value in copies]}

    @editor_errors
    def story_editor_snapshot(self):
        manifest = json.loads((self.repo / 'migration/wordpress-map.json').read_text(encoding='utf-8'))
        stories = {}
        for row in manifest.get('records', []):
            path = self.repo / row['file']
            record = json.loads(path.read_text(encoding='utf-8'))
            if record.get('type') != 'stories':
                continue
            slug = story_slug(record)
            entry = stories.setdefault(slug, {'slug': slug, 'titles': {}, 'languages': [],
                                              'routes': {}, **self._story_listing(slug)})
            entry['titles'][record['language']] = record['title']
            entry['routes'][record['language']] = record['route']
            entry['languages'].append(record['language'])
        return {'ok': True, 'stories': sorted(stories.values(), key=lambda row: row['slug']),
                'languages': [{'id': 'en', 'label': 'English'}, {'id': 'zh-Hant', 'label': '繁體中文'}],
                'blockKinds': ['tli', 'html', 'break'], 'breakStyles': ['plain', 'dots'],
                'fingerprints': self._story_fingerprints({'manifest': self.repo / 'migration/wordpress-map.json'})}

    @editor_errors
    def story_editor_story(self, slug):
        paths = self._story_paths(slug)
        if not paths['source'].is_file():
            raise ValueError('This story has no editor source. Import its shared HTML and settings first.')
        source = json.loads(paths['source'].read_text(encoding='utf-8'))
        records = {language: json.loads(paths[language].read_text(encoding='utf-8'))
                   for language in LANGUAGES if paths[language].is_file()}
        if not records:
            raise ValueError('The story has no language records.')
        try:
            stale = stale_typed_paragraphs(source, paths['html'].read_bytes().decode('utf-8'), self._tone_marker())
        except ValueError:
            raise ValueError('Shared story HTML was edited outside the editor. Review that edit, then re-import '
                             'the HTML (docs/story-editor.md) before editing.') from None
        # Typed paragraphs take readings from the dictionary; after a dictionary edit, saving updates them.
        refresh = (f'{len(stale)} typed paragraph(s) now read differently because the dictionary changed. '
                   'Check the preview, then Save locally to update the story.') if stale else ''
        return {'ok': True, 'slug': slug, 'refreshNotice': refresh, 'draft': {'slug': slug, 'source': source,
                'languages': {language: language_draft(record) for language, record in records.items()}},
                'editorModels': self._story_editor_models(source),
                'fingerprints': self._story_fingerprints(paths)}

    @editor_errors
    def render_story_block(self, block, *, editor=False):
        result = {'ok': True, 'html': render_story_block(block, self._tone_marker())}
        if editor and block.get('kind') == 'html':
            from story_visual_editor import html_editor_model
            result['editor'] = html_editor_model(block['html'])
        return result

    def _story_title(self, source):
        title = source.get('title')
        if not isinstance(title, str) or not title.strip() or any(c in title for c in '\r\n\0<>'):
            raise ValueError('Enter a TLI story title on one line.')
        from check_stored_sandhi_tones import non_final_open_tone4
        if non_final_open_tone4(title):
            raise ValueError('The title must keep Taipei sandhi digits.')
        converter = self._tone_marker()
        title_html = converter.convert_hangul_to_html(title, 'plain')['html']
        # Visible Hanri/Hangul is generated from the authoring source, never the reverse.
        text = visible_story_title(title, converter)
        if not text:
            raise ValueError('The story title needs visible text.')
        source['titleText'] = text
        return text, title_html

    @editor_errors
    def render_story_title(self, title):
        text, rendered = self._story_title({'title': title})
        return {'ok': True, 'title': text, 'titleHtml': rendered}

    def _validate_story_settings(self, source):
        for key in ('subtitles', 'description'):
            values = source.get(key, {})
            if not isinstance(values, dict) or any(lang not in ('en','zh-Hant','zh-Hans') or not isinstance(value, str)
                                                   for lang, value in values.items()):
                raise ValueError(f'{key} must contain per-language text.')
        if type(source.get('order', 0)) is not int:
            raise ValueError('Story order must be a whole number.')
        recording = source.get('recording') or ''
        if not isinstance(recording, str):
            raise ValueError('Use a YouTube link or a SoundCloud player URL, or leave recording empty.')
        if recording and not recording.startswith('https://w.soundcloud.com/player/'):
            # A YouTube recording is embedded as on song pages, so its paragraphs can be timed.
            video = self._youtube_id(recording)
            if not video:
                raise ValueError('Use a YouTube link or a SoundCloud player URL, or leave recording empty.')
            start = self._youtube_start(recording)
            source['recording'] = f'https://www.youtube.com/watch?v={video}' + (f'&t={start}' if start else '')
        elif recording:
            from urllib.parse import urlsplit
            if urlsplit(recording).netloc != 'w.soundcloud.com' or any(c in recording for c in '\r\n\0'):
                raise ValueError('Use a SoundCloud player URL.')
        cover = source.get('cover')
        if cover:
            if not isinstance(cover, dict) or not isinstance(cover.get('src'), str) or not cover['src'].startswith('/assets/content/'):
                raise ValueError('Choose an existing cover image under assets/content/.')
            target = self._inside(self.repo / 'assets/content', cover['src'].lstrip('/'))
            if not target.is_file():
                raise ValueError('The cover image does not exist under assets/content/.')
        home = source.get('home')
        if home and (not isinstance(home, dict) or any(not isinstance(home.get(key, {}), dict) for key in ('kind','note','title'))):
            raise ValueError('Home card kind, title and note must be per-language text.')

    def _story_language_body(self, slug, source, language, fields, title_html):
        title = self._plain(fields.get('title'), 'Language title', required=True)
        original = self._plain(fields.get('originalTitle', ''), 'Original title')
        credits = fields.get('creditsHtml', '')
        if not isinstance(credits, str):
            raise ValueError('Credits must be HTML text.')
        header = fields.get('headerHtml')
        if not isinstance(header, str):
            header = ''
        # Only replace an imported header element when its authoring setting changes.
        from song_title_readings import FirstHeading
        heading = FirstHeading(header)
        if heading.end is not None:
            old = header[heading.start:heading.end]
            old_inner = old[old.index('>')+1:old.rfind('</')]
            if old_inner != title_html:
                header = header[:heading.start] + '<h2 class="wp-block-heading">' + title_html + '</h2>' + header[heading.end:]
        else:
            header = '<h2 class="wp-block-heading">' + title_html + '</h2>\n\n' + header
        credit_match = re.search(r'(<p\b[^>]*class="story-credits"[^>]*>)(.*?)(</p>)', header, re.S)
        if credit_match:
            header = header[:credit_match.start(2)] + credits + header[credit_match.end(2):]
        elif credits:
            header += '<p class="story-credits">' + credits + '</p>\n\n'
        cover = source.get('cover') or {}
        image = re.search(r'<img\b[^>]*>', header)
        if cover.get('src'):
            alt = localized(cover.get('alt', ''), language)
            if image:
                tag = image[0]
                for attr, value in [('src',cover['src']), ('alt',alt)]:
                    pattern = r'\b' + attr + r'=("[^"]*"|\x27[^\x27]*\x27)'
                    # Empty alt in imported settings is the home-card alt; keep page-specific legacy alt.
                    if attr == 'alt' and not alt:
                        continue
                    if re.search(pattern, tag):
                        tag = re.sub(pattern, lambda _: attr+'="'+html.escape(value, quote=True)+'"', tag)
                    else:
                        tag = tag[:-1] + ' '+attr+'="'+html.escape(value, quote=True)+'">'
                header = header[:image.start()] + tag + header[image.end():]
            else:
                header += f'<img src="{html.escape(cover["src"], quote=True)}" alt="{html.escape(alt, quote=True)}" style="width:90px;height:auto;float:right">\n\n'
        elif image:
            header = header[:image.start()] + header[image.end():]
        from story_presentations import SoundCloudPlayer, shared_soundcloud
        recording = source.get('recording') or ''
        video = '' if recording.startswith('https://w.soundcloud.com/') else self._youtube_id(recording) if recording else ''
        youtube = re.compile(r'<figure class="wp-block-embed[^"]*is-provider-youtube.*?</figure>\n*', re.S)
        if video:
            # The same embed as a song page, which the lyric timing player connects to.
            header = re.sub(r'<iframe\b[^>]*src=["\']https://w\.soundcloud\.com/player/.*?</iframe>\n*', '', header, flags=re.S)
            embed = self._youtube_embed(video, self._youtube_start(recording)) + '\n\n'
            header = youtube.sub(lambda _: embed, header, count=1) if youtube.search(header) else header + embed
            players, recording = [], ''
        else:
            header = youtube.sub('', header)
            players = SoundCloudPlayer(header).players
        if len(players) > 1:
            raise ValueError('A story may have at most one recording player.')
        if video:
            pass
        elif recording and players:
            header = shared_soundcloud(header, recording)
        elif recording:
            header += ('<div class="embed-soundcloud"><iframe loading="lazy" title="Story recording" '
                       'width="500" height="400" allow="autoplay; encrypted-media" '
                       f'src="{html.escape(recording, quote=True)}"></iframe></div>\n\n')
        elif players:
            header = re.sub(r'<iframe\b[^>]*src=["\']https://w\.soundcloud\.com/player/.*?</iframe>', '', header, flags=re.S)
        footer = fields.get('footerHtml', '')
        if not isinstance(footer, str):
            raise ValueError('The preserved language footer must be HTML text.')
        rows = fields.get('footnotes', [])
        if not isinstance(rows, list):
            raise ValueError('Footnotes must be rows with number, term and note.')
        numbers = []
        for row in rows:
            number = row.get('number')
            if type(number) is not int or number < 1 or number > 9999:
                raise ValueError('Footnote numbers must be positive integers up to 9999.')
            numbers.append(str(number))
            if not isinstance(row.get('termHtml'), str) or not isinstance(row.get('noteHtml'), str) or not row['noteHtml'].strip():
                raise ValueError('Each footnote needs a term field and a note.')
        if len(numbers) != len(set(numbers)):
            raise ValueError('Footnote numbers must be unique in each language.')
        body = header + f'<!-- story:{slug} -->' + update_footnotes(footer, rows)
        if len(STORY_MARKER_RE.findall(body)) != 1 or body.count('<!-- story:') != 1:
            raise ValueError('Each language must contain exactly one story marker.')
        note_ids = re.findall(r'\bid=["\']_ftn([1-9][0-9]*)["\']', body)
        if set(note_ids) != set(numbers) or len(note_ids) != len(numbers):
            raise ValueError('Footnote rows and their anchors must agree.')
        return {'title':title, 'originalTitle':original, 'body':body}, set(numbers)

    @editor_errors
    def render_story_draft(self, draft):
        if not isinstance(draft, dict):
            raise ValueError('The story draft is missing.')
        clean = deepcopy(draft)
        slug = validate_slug(clean.get('slug'))
        source = clean.get('source')
        if not isinstance(source, dict):
            raise ValueError('The story source is missing.')
        for block in source.get('blocks', []):
            if block.get('kind') == 'html' and block.get('visualEdit') is not None:
                block['html'] = render_story_block(block, self._tone_marker())
                del block['visualEdit']
        self._validate_story_settings(source)
        title, title_html = self._story_title(source)
        story = render_story_source(source, self._tone_marker())
        references = reference_numbers(story)
        languages = clean.get('languages')
        if not isinstance(languages, dict) or any(language not in LANGUAGES for language in languages):
            raise ValueError('Use English and Traditional language records; Simplified is derived.')
        records, previews = {}, {}
        for language, fields in languages.items():
            if not fields.get('enabled', True):
                continue
            values, notes = self._story_language_body(slug, source, language, fields, title_html)
            if references != notes:
                raise ValueError(f'{language}: footnote references and notes differ (references {sorted(references)}, notes {sorted(notes)}).')
            route = PREFIX[language] + f'/stories/{slug}/'
            record = {'id': slug, 'type':'stories', 'language':language, 'route':route, **values}
            records[language] = record
            assembled = {**record, 'body': record['body'].replace(f'<!-- story:{slug} -->', story.rstrip())}
            heading, body = story_presentation(assembled, source)
            previews[language] = {'titleHtml':heading, 'body':body}
        if not records:
            raise ValueError('Enable at least one story language.')
        if 'zh-Hant' in records:
            simplified = simplified_story({**records['zh-Hant'], 'body':records['zh-Hant']['body'].replace(f'<!-- story:{slug} -->', story.rstrip())})
            heading, body = story_presentation(simplified, source)
            previews['zh-Hans'] = {'titleHtml':heading, 'body':body}
        return {'ok':True, 'draft':clean, 'title':title, 'titleHtml':title_html,
                'storyHtml':story, 'records':records, 'previews':previews}

    @editor_errors
    def save_story(self, slug, fingerprints, draft):
        from website_editor_service import WebsiteEditorError
        if not isinstance(fingerprints, dict):
            raise ValueError('Open a story or refresh the story list before saving.')
        is_new = not slug
        requested_slug = validate_slug(draft.get('slug'))
        if slug and slug != requested_slug:
            raise ValueError('A saved story slug cannot change.')
        paths = self._story_paths(requested_slug)
        before = {path:path.read_bytes() if path.exists() else None for path in paths.values()}
        current = self._story_fingerprints(paths)
        for relative, revision in current.items():
            if fingerprints.get(relative) != revision:
                raise WebsiteEditorError('A story file or the content manifest changed outside this editor. Your draft is kept; reload before saving.', code='stale')
        manifest = json.loads(before[paths['manifest']])
        if is_new and any(before[paths[key]] is not None for key in ('source','html','en','zh-Hant')):
            raise ValueError('This story slug is already in use.')
        if not is_new and before[paths['source']] is None:
            raise WebsiteEditorError('This story no longer exists. Your draft is kept.', code='stale')
        if not is_new:
            old_source = json.loads(before[paths['source']])
            protected = set(old_source.get('lockedHtmlIds', []))
            for block in draft.get('source', {}).get('blocks', []):
                if block.get('id') in protected and block.get('kind') != 'html':
                    raise ValueError('Imported paragraphs in this story must remain HTML.')
            draft = deepcopy(draft)
            draft['source']['lockedHtmlIds'] = list(old_source.get('lockedHtmlIds', []))
            draft['source']['allowRetype'] = old_source.get('allowRetype', True)
        rendered = self.render_story_draft(draft)
        route = f'/stories/{requested_slug}/'
        used_ids = []
        for row in manifest.get('records', []):
            if isinstance(row.get('sourceId'), int):
                used_ids.append(row['sourceId'])
            if is_new and row.get('route') in (route, '/zh-hant'+route, '/zh-hans'+route):
                raise ValueError('This story route is already in use.')
        # Include unmanifested source identities as the song allocator does.
        for path in self.content.rglob('*.json'):
            record = json.loads(path.read_text(encoding='utf-8'))
            if isinstance(record, dict) and isinstance(record.get('sourceId'), int):
                used_ids.append(record['sourceId'])
        identity = max(used_ids, default=9999) + 1
        html_bytes = rendered['storyHtml'].encode('utf-8')
        source = rendered['draft']['source']
        if any(block['kind'] == 'tli' for block in source['blocks']):
            source['renderedHtmlSha256'] = hashlib.sha256(html_bytes).hexdigest()
        else:
            source.pop('renderedHtmlSha256', None)
        outputs = {paths['source']:self._json_bytes(source), paths['html']:html_bytes}
        for language in LANGUAGES:
            path = paths[language]
            if language not in rendered['records']:
                if before[path] is not None:
                    raise ValueError('Existing language pages cannot be removed by this editor. Keep the language enabled.')
                continue
            values = rendered['records'][language]
            if before[path] is not None:
                record = json.loads(before[path])
                if record.get('route') != values['route']:
                    raise ValueError('The language record route does not match the story slug.')
                if not any(row.get('file') == path.relative_to(self.repo).as_posix() for row in manifest.get('records', [])):
                    raise ValueError('The story language record is missing from the manifest.')
            else:
                record = {'sourceId':identity, 'sourceUrl':'https://thehokkienlang.github.io'+values['route']}
                identity += 1
                manifest.setdefault('records', []).append({**record, 'route':values['route'], 'file':path.relative_to(self.repo).as_posix()})
            record.update(values)
            record.update(sourceModified=datetime.now().astimezone().isoformat(timespec='seconds'),
                          sourceSha256=hashlib.sha256(values['body'].encode('utf-8')).hexdigest(),
                          orthography={'target':'3.2', 'review':'structured-story-editor'})
            outputs[path] = self._json_bytes(record)
        if 'languages' in manifest:
            published_languages = set(rendered['records'])
            if 'zh-Hant' in published_languages:
                published_languages.add('zh-Hans')
            for language in ('en','zh-Hant','zh-Hans'):
                if language in published_languages and language not in manifest['languages']:
                    manifest['languages'].append(language)
        outputs[paths['manifest']] = self._json_bytes(manifest)
        changed = {path:raw for path, raw in outputs.items() if raw != before[path]}
        # Prepare every file before replacing any. Roll back all replacements on failure.
        prepared, replaced = {}, []
        try:
            for path, raw in changed.items():
                path.parent.mkdir(parents=True, exist_ok=True)
                with tempfile.NamedTemporaryFile(dir=path.parent, prefix='.'+path.name+'.', delete=False) as handle:
                    prepared[path] = handle.name
                    handle.write(raw)
                    handle.flush()
                    os.fsync(handle.fileno())
            if self._story_fingerprints(paths) != current:
                raise WebsiteEditorError('A story file changed during rendering. Your draft is kept.', code='stale')
            for path, temporary in prepared.items():
                os.replace(temporary, path)
                replaced.append(path)
        except BaseException:
            from assign_dictionary_entry_ids import _atomic_write
            for path in reversed(replaced):
                if before[path] is None:
                    path.unlink(missing_ok=True)
                else:
                    _atomic_write(path, before[path])
            raise
        finally:
            for temporary in prepared.values():
                from pathlib import Path
                Path(temporary).unlink(missing_ok=True)
        loaded = self.story_editor_story(requested_slug)
        timing = timing_path(self.repo, {'id': requested_slug})
        return {**loaded, 'changedPaths':[p.relative_to(self.repo).as_posix() for p in changed],
                'publishPaths':[p.relative_to(self.repo).as_posix() for p in (*outputs, timing)],
                'title':rendered['title'], 'message':f'Saved {rendered["title"]} locally. Nothing was pushed yet.'}
